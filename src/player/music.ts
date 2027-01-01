import {
  createAudioPlaylist,
  requestNotificationPermissionsAsync,
  setAudioModeAsync,
  type AudioPlaylist,
  type AudioPlaylistLoopMode,
} from 'expo-audio';
import { Platform } from 'react-native';

import { getSetting, recordPlay, setSetting } from '@/lib/db';
import { getMediaMany, type MediaItem } from '@/lib/library';
import {
  createQueue,
  cycleRepeat,
  removeAt,
  setShuffle,
  type QueueState,
  type RepeatMode,
} from '@/lib/queue';
import { createStore } from '@/lib/store';

/**
 * The music engine: one native playlist shared by the whole app.
 *
 * expo-audio's AudioPlaylist gives background playback, the lock screen /
 * notification controls (including next and previous), audio focus handling
 * and pause-on-headphone-unplug on Android. This module keeps our own queue
 * (shuffle order, repeat, "play next") and pushes it to the native playlist.
 */

export type SleepTimer = { endsAt: number } | { endOfTrack: true } | null;

export type MusicState = {
  queue: QueueState;
  tracks: Record<string, MediaItem>;
  playing: boolean;
  buffering: boolean;
  position: number;
  duration: number;
  rate: number;
  sleep: SleepTimer;
  ready: boolean;
};

export const music = createStore<MusicState>({
  queue: createQueue([]),
  tracks: {},
  playing: false,
  buffering: false,
  position: 0,
  duration: 0,
  rate: 1,
  sleep: null,
  ready: false,
});

let playlist: AudioPlaylist | null = null;
let sleepTimeout: ReturnType<typeof setTimeout> | undefined;
let lastPersist = 0;

const LOOP: Record<RepeatMode, AudioPlaylistLoopMode> = { off: 'none', all: 'all', one: 'single' };

export function currentTrack(s: MusicState = music.get()): MediaItem | undefined {
  const id = s.queue.order[s.queue.index];
  return id ? s.tracks[id] : undefined;
}

export async function initMusic() {
  if (playlist) return;
  await setAudioModeAsync({
    playsInSilentMode: true,
    shouldPlayInBackground: true,
    // Required for lock screen controls; also pauses other apps' audio.
    interruptionMode: 'doNotMix',
  });
  if (Platform.OS === 'android') {
    // Android 13+ needs this to show the media notification.
    await requestNotificationPermissionsAsync().catch(() => undefined);
  }
  playlist = createAudioPlaylist({ sources: [], updateInterval: 500, loop: 'none' });

  playlist.addListener('playlistStatusUpdate', (st) => {
    const s = music.get();
    music.set({
      playing: st.playing,
      buffering: st.isBuffering,
      position: st.currentTime,
      duration: st.duration || currentTrack(s)?.duration || 0,
      rate: st.playbackRate,
    });
    if (Date.now() - lastPersist > 10_000) persist();
    if (st.didJustFinish && st.currentIndex === st.trackCount - 1 && s.queue.repeat === 'off') {
      music.set({ playing: false });
    }
  });

  playlist.addListener('trackChanged', ({ currentIndex }) => {
    const s = music.get();
    if (s.sleep && 'endOfTrack' in s.sleep) {
      playlist?.pause();
      music.set({ sleep: null });
    }
    music.set({ queue: { ...s.queue, index: currentIndex }, position: 0 });
    onTrackStarted();
  });

  await restoreLastQueue();
  music.set({ ready: true });
}

function onTrackStarted() {
  const t = currentTrack();
  if (!t || !playlist) return;
  playlist.updateLockScreenMetadata({ title: t.title, artist: t.artist ?? undefined, albumTitle: t.album ?? undefined });
  recordPlay(t.id).catch(() => {});
  persist();
}

function loadIntoNative(q: QueueState, tracks: Record<string, MediaItem>, startAt = 0) {
  if (!playlist) return;
  playlist.clear();
  for (const id of q.order) {
    const t = tracks[id];
    playlist.add({ uri: t?.uri, name: t?.title });
  }
  playlist.loop = LOOP[q.repeat];
  if (q.order.length) {
    playlist.skipTo(q.index);
    if (startAt > 0) playlist.seekTo(startAt).catch(() => {});
  }
  const t = tracks[q.order[q.index]];
  playlist.setActiveForLockScreen(
    true,
    t ? { title: t.title, artist: t.artist ?? undefined } : undefined,
    { showNextTrack: true, showPreviousTrack: true, showSeekForward: false, showSeekBackward: false },
  );
}

/** Plays `items`, starting at `startIndex`. This replaces the queue. */
export async function playTracks(items: MediaItem[], startIndex = 0, opts: { shuffle?: boolean } = {}) {
  await initMusic();
  const playable = items.filter((i) => i.kind === 'audio');
  if (!playable.length || !playlist) return;
  const tracks = Object.fromEntries(playable.map((t) => [t.id, t]));
  const prev = music.get().queue;
  const startId = items[startIndex]?.id;
  const idx = Math.max(0, playable.findIndex((p) => p.id === startId));
  const queue = createQueue(
    playable.map((p) => p.id),
    idx,
    opts.shuffle ?? prev.shuffle,
    prev.repeat,
  );
  music.set({ queue, tracks, position: 0 });
  loadIntoNative(queue, tracks);
  playlist.play();
  onTrackStarted();
}

export function togglePlay() {
  if (!playlist) return;
  if (music.get().playing) playlist.pause();
  else playlist.play();
}

export function pauseMusic() {
  playlist?.pause();
}

export function next() {
  playlist?.next();
}

export function previous() {
  if (!playlist) return;
  if (music.get().position > 3) playlist.seekTo(0).catch(() => {});
  else playlist.previous();
}

export function seekTo(seconds: number) {
  playlist?.seekTo(Math.max(0, seconds)).catch(() => {});
  music.set({ position: seconds });
}

export function skipTo(orderIndex: number) {
  playlist?.skipTo(orderIndex);
  playlist?.play();
}

export function setRate(rate: number) {
  if (playlist) playlist.playbackRate = rate;
  music.set({ rate });
  setSetting('music.rate', rate).catch(() => {});
}

export function toggleShuffle() {
  const s = music.get();
  const queue = setShuffle(s.queue, !s.queue.shuffle);
  const wasPlaying = s.playing;
  music.set({ queue });
  loadIntoNative(queue, s.tracks, s.position);
  if (wasPlaying) playlist?.play();
  setSetting('music.shuffle', queue.shuffle).catch(() => {});
}

export function toggleRepeat() {
  const s = music.get();
  const repeat = cycleRepeat(s.queue.repeat);
  music.set({ queue: { ...s.queue, repeat } });
  if (playlist) playlist.loop = LOOP[repeat];
  setSetting('music.repeat', repeat).catch(() => {});
}

export function playNextInQueue(items: MediaItem[]) {
  const s = music.get();
  if (!s.queue.order.length) {
    playTracks(items).catch(() => {});
    return;
  }
  const at = s.queue.index + 1;
  const tracks = { ...s.tracks };
  items.forEach((t, i) => {
    tracks[t.id] = t;
    playlist?.insert({ uri: t.uri, name: t.title }, at + i);
  });
  const order = [...s.queue.order.slice(0, at), ...items.map((i) => i.id), ...s.queue.order.slice(at)];
  music.set({ tracks, queue: { ...s.queue, order, original: [...s.queue.original, ...items.map((i) => i.id)] } });
}

export function addToQueueEnd(items: MediaItem[]) {
  const s = music.get();
  if (!s.queue.order.length) {
    playTracks(items).catch(() => {});
    return;
  }
  const tracks = { ...s.tracks };
  items.forEach((t) => {
    tracks[t.id] = t;
    playlist?.add({ uri: t.uri, name: t.title });
  });
  const ids = items.map((i) => i.id);
  music.set({ tracks, queue: { ...s.queue, order: [...s.queue.order, ...ids], original: [...s.queue.original, ...ids] } });
}

export function removeFromQueue(orderIndex: number) {
  const s = music.get();
  if (orderIndex === s.queue.index) return; // keep the playing track; skip it instead
  playlist?.remove(orderIndex);
  music.set({ queue: removeAt(s.queue, orderIndex) });
}

/** Sleep timer: minutes from now, "end of track", or null to cancel. */
export function setSleepTimer(value: number | 'endOfTrack' | null) {
  clearTimeout(sleepTimeout);
  if (value === null) {
    music.set({ sleep: null });
    return;
  }
  if (value === 'endOfTrack') {
    music.set({ sleep: { endOfTrack: true } });
    return;
  }
  const endsAt = Date.now() + value * 60_000;
  music.set({ sleep: { endsAt } });
  sleepTimeout = setTimeout(() => {
    playlist?.pause();
    music.set({ sleep: null });
  }, value * 60_000);
}

function persist() {
  lastPersist = Date.now();
  const s = music.get();
  setSetting('music.last', { ids: s.queue.order, index: s.queue.index, position: s.position }).catch(() => {});
}

/** Restores the last queue paused at the same spot, so the app resumes where the user left off. */
async function restoreLastQueue() {
  const [last, rate, shuffle, repeat] = await Promise.all([
    getSetting<{ ids: string[]; index: number; position: number } | null>('music.last', null),
    getSetting('music.rate', 1),
    getSetting('music.shuffle', false),
    getSetting<RepeatMode>('music.repeat', 'off'),
  ]);
  if (playlist) playlist.playbackRate = rate;
  music.set({ rate });
  if (!last?.ids.length) {
    music.set({ queue: { ...createQueue([]), shuffle, repeat } });
    return;
  }
  const items = await getMediaMany(last.ids);
  if (!items.length) return;
  const tracks = Object.fromEntries(items.map((t) => [t.id, t]));
  const order = last.ids.filter((id) => tracks[id]);
  const index = Math.min(Math.max(0, order.indexOf(last.ids[last.index])), order.length - 1);
  const queue: QueueState = { original: order, order, index, shuffle, repeat };
  music.set({ queue, tracks, position: last.position });
  loadIntoNative(queue, tracks, last.position);
}
