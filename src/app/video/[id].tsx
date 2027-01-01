import { Ionicons } from '@expo/vector-icons';
import { useEvent, useEventListener } from 'expo';
import * as Brightness from 'expo-brightness';
import { router, useLocalSearchParams } from 'expo-router';
import * as ScreenOrientation from 'expo-screen-orientation';
import { StatusBar } from 'expo-status-bar';
import { useVideoPlayer, VideoView, type VideoContentFit } from 'expo-video';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { OptionsSheet, type SheetOption } from '@/components/OptionsSheet';
import { SeekBar } from '@/components/SeekBar';
import { colors, radius, spacing } from '@/constants/theme';
import { clearPosition, getPosition, recordPlay, savePosition } from '@/lib/db';
import { formatDuration } from '@/lib/format';
import { getMedia, listMedia, type MediaItem } from '@/lib/library';
import { settings } from '@/lib/settings';
import { useStore } from '@/lib/store';
import { cueAt } from '@/lib/subtitles';
import { pauseMusic, playTracks, seekTo as seekMusic } from '@/player/music';
import { useExternalSubtitles } from '@/player/useSubtitles';
import { useVideoGestures } from '@/player/useVideoGestures';
import { setAudioTrack, setRate as setPlayerRate, setSubtitleTrack, setTime, setVolume, togglePlayback } from '@/player/videoControl';

const RATES = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 3];
const FITS: { value: VideoContentFit; label: string }[] = [
  { value: 'contain', label: 'Fit' },
  { value: 'cover', label: 'Crop' },
  { value: 'fill', label: 'Stretch' },
];
const HIDE_AFTER_MS = 3500;

export default function VideoScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [item, setItem] = useState<MediaItem | null>(null);
  const [siblings, setSiblings] = useState<MediaItem[]>([]);
  const prefs = useStore(settings, (s) => s);

  useEffect(() => {
    let alive = true;
    getMedia(id).then(async (m) => {
      if (!alive || !m) return;
      setItem(m);
      setSiblings(await listMedia('video', { folder: m.folder, sort: 'title' }));
    });
    return () => {
      alive = false;
    };
  }, [id]);

  if (!item) return <View style={styles.screen} />;
  return <Player key={item.id} item={item} siblings={siblings} prefs={prefs} />;
}

function Player({ item, siblings, prefs }: { item: MediaItem; siblings: MediaItem[]; prefs: ReturnType<typeof settings.get> }) {
  const insets = useSafeAreaInsets();
  const viewRef = useRef<VideoView>(null);
  const size = useRef({ w: 1, h: 1 });

  const player = useVideoPlayer({ uri: item.uri, metadata: { title: item.title } }, (p) => {
    p.timeUpdateEventInterval = 0.5;
    p.keepScreenOnWhilePlaying = true;
    p.playbackRate = prefs.defaultVideoRate;
    p.staysActiveInBackground = prefs.videoBackgroundPlay;
    p.showNowPlayingNotification = prefs.videoBackgroundPlay;
  });

  const { isPlaying } = useEvent(player, 'playingChange', { isPlaying: player.playing });
  const { status, error } = useEvent(player, 'statusChange', { status: player.status });
  const { currentTime } = useEvent(player, 'timeUpdate', { currentTime: 0, currentLiveTimestamp: null, currentOffsetFromLive: null, bufferedPosition: 0 });
  const duration = player.duration || item.duration;

  const [controls, setControls] = useState(true);
  const [locked, setLocked] = useState(false);
  const [fit, setFit] = useState<VideoContentFit>('contain');
  const [rate, setRate] = useState(prefs.defaultVideoRate);
  const [loop, setLoop] = useState(false);
  const [landscape, setLandscape] = useState(false);
  const [hud, setHud] = useState<string | null>(null);
  const [seekPreview, setSeekPreview] = useState<number | null>(null);
  const [resumeFrom, setResumeFrom] = useState<number | null>(null);
  const [sheet, setSheet] = useState<{ title: string; options: SheetOption[] } | null>(null);
  const subs = useExternalSubtitles();
  const brightness = useRef(0.5);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const hudTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const dragStart = useRef<number | null>(null);

  // Enter: stop music, allow rotation, resume, start playback.
  useEffect(() => {
    pauseMusic();
    ScreenOrientation.unlockAsync().catch(() => {});
    Brightness.getBrightnessAsync().then((b) => (brightness.current = b)).catch(() => {});
    recordPlay(item.id).catch(() => {});
    (async () => {
      if (prefs.resumeVideos) {
        const saved = await getPosition(item.id);
        if (saved > 5 && saved < (item.duration || Infinity) - 5) {
          setTime(player, saved);
          setResumeFrom(saved);
          setTimeout(() => setResumeFrom(null), 5000);
        }
      }
      player.play();
    })();
    return () => {
      ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
      Brightness.restoreSystemBrightnessAsync().catch(() => {});
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Save the position every ~5 seconds and when leaving.
  const lastSaved = useRef(0);
  useEffect(() => {
    if (Math.abs(currentTime - lastSaved.current) < 5) return;
    lastSaved.current = currentTime;
    if (duration && currentTime > duration - 5) clearPosition(item.id).catch(() => {});
    else if (currentTime > 5) savePosition(item.id, currentTime).catch(() => {});
  }, [currentTime, duration, item.id]);
  useEffect(
    () => () => {
      const t = lastSaved.current;
      if (t > 5) savePosition(item.id, t).catch(() => {});
    },
    [item.id],
  );

  const index = siblings.findIndex((s) => s.id === item.id);
  const prevItem = index > 0 ? siblings[index - 1] : undefined;
  const nextItem = index >= 0 && index < siblings.length - 1 ? siblings[index + 1] : undefined;
  const goTo = (m?: MediaItem) => m && router.replace({ pathname: '/video/[id]', params: { id: m.id } });

  useEventListener(player, 'playToEnd', () => {
    clearPosition(item.id).catch(() => {});
    if (loop) {
      player.replay();
    } else if (nextItem) {
      goTo(nextItem);
    } else {
      setControls(true);
    }
  });

  const bumpControls = () => {
    clearTimeout(hideTimer.current);
    setControls(true);
    hideTimer.current = setTimeout(() => setControls(false), HIDE_AFTER_MS);
  };
  useEventListener(player, 'playingChange', ({ isPlaying: playingNow }) => {
    clearTimeout(hideTimer.current);
    setControls(true);
    // Auto-hide only while playing; a paused video keeps its controls.
    if (playingNow) hideTimer.current = setTimeout(() => setControls(false), HIDE_AFTER_MS);
  });
  useEffect(() => () => clearTimeout(hideTimer.current), []);

  const flash = (text: string) => {
    clearTimeout(hudTimer.current);
    setHud(text);
    hudTimer.current = setTimeout(() => setHud(null), 700);
  };

  const gestures = useVideoGestures({
    width: () => size.current.w,
    height: () => size.current.h,
    disabled: () => locked,
    onTap: () => (controls ? setControls(false) : bumpControls()),
    onDoubleTap: (side) => {
      if (locked) {
        bumpControls();
        return;
      }
      const step = prefs.seekStepSeconds;
      if (side === 'left') {
        player.seekBy(-step);
        flash(`⏪ ${step}s`);
      } else if (side === 'right') {
        player.seekBy(step);
        flash(`${step}s ⏩`);
      } else {
        togglePlayback(player);
      }
    },
    onSeekDrag: (delta, phase) => {
      if (dragStart.current === null) dragStart.current = player.currentTime;
      const target = Math.min(Math.max(0, dragStart.current + delta), duration || Number.MAX_SAFE_INTEGER);
      if (phase === 'move') {
        setSeekPreview(target);
        return;
      }
      if (phase === 'commit') setTime(player, target);
      dragStart.current = null;
      setSeekPreview(null);
    },
    onBrightnessDrag: (d, done) => {
      if (done) return;
      brightness.current = Math.min(1, Math.max(0.02, brightness.current + d));
      Brightness.setBrightnessAsync(brightness.current).catch(() => {});
      flash(`☀ ${Math.round(brightness.current * 100)}%`);
    },
    onVolumeDrag: (d, done) => {
      if (done) return;
      setVolume(player, player.volume + d);
      flash(`🔊 ${Math.round(player.volume * 100)}%`);
    },
  });

  const subtitleText = subs.cues ? cueAt(subs.cues, currentTime, subs.offset) : null;

  const openMore = () =>
    setSheet({
      title: item.title,
      options: [
        { label: `Speed: ${rate}×`, onPress: openSpeed },
        { label: `Aspect: ${FITS.find((f) => f.value === fit)?.label}`, onPress: openFit },
        { label: 'Subtitles', onPress: openSubtitles },
        ...(player.availableAudioTracks.length > 1 ? [{ label: 'Audio track', onPress: openAudioTracks }] : []),
        { label: loop ? 'Loop: on' : 'Loop: off', onPress: () => setLoop((l) => !l) },
        { label: 'Picture-in-picture', onPress: () => viewRef.current?.startPictureInPicture().catch(() => flash('PiP not available')) },
        {
          label: 'Play as audio in background',
          onPress: () => {
            const at = player.currentTime;
            player.pause();
            playTracks([{ ...item, kind: 'audio' }]).then(() => seekMusic(at));
            router.back();
          },
        },
      ],
    });
  const openSpeed = () =>
    setSheet({
      title: 'Playback speed',
      options: RATES.map((r) => ({
        label: `${r}×`,
        selected: r === rate,
        onPress: () => {
          setPlayerRate(player, r);
          setRate(r);
        },
      })),
    });
  const openFit = () => setSheet({ title: 'Aspect', options: FITS.map((f) => ({ label: f.label, selected: f.value === fit, onPress: () => setFit(f.value) })) });
  const openAudioTracks = () =>
    setSheet({
      title: 'Audio track',
      options: player.availableAudioTracks.map((t) => ({
        label: t.label || t.language || 'Track',
        selected: player.audioTrack?.id === t.id,
        onPress: () => setAudioTrack(player, t),
      })),
    });
  const openSubtitles = () =>
    setSheet({
      title: 'Subtitles',
      options: [
        { label: 'Off', selected: !player.subtitleTrack && !subs.cues, onPress: () => ((setSubtitleTrack(player, null)), subs.clear()) },
        ...player.availableSubtitleTracks.map((t) => ({
          label: t.label || t.language || 'Embedded track',
          selected: player.subtitleTrack?.id === t.id,
          onPress: () => {
            subs.clear();
            setSubtitleTrack(player, t);
          },
        })),
        { label: subs.name ? `File: ${subs.name}` : 'Load subtitle file (.srt, .vtt)…', selected: !!subs.cues, onPress: () => ((setSubtitleTrack(player, null)), subs.pick().catch(() => {})) },
        ...(subs.cues
          ? [
              { label: `Delay +0.5s (now ${subs.offset.toFixed(1)}s)`, onPress: () => subs.setOffset((o) => o + 0.5) },
              { label: `Delay −0.5s (now ${subs.offset.toFixed(1)}s)`, onPress: () => subs.setOffset((o) => o - 0.5) },
            ]
          : []),
      ],
    });

  const toggleRotate = () => {
    const next = !landscape;
    setLandscape(next);
    ScreenOrientation.lockAsync(next ? ScreenOrientation.OrientationLock.LANDSCAPE : ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
  };

  return (
    <View
      style={styles.screen}
      onLayout={(e: LayoutChangeEvent) => (size.current = { w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      <StatusBar hidden={!controls || locked} style="light" />
      <VideoView
        ref={viewRef}
        player={player}
        style={StyleSheet.absoluteFill}
        contentFit={fit}
        nativeControls={false}
        allowsPictureInPicture
        startsPictureInPictureAutomatically={!prefs.videoBackgroundPlay}
        fullscreenOptions={{ enable: false }}
      />

      {/* Gesture layer sits above the video and below the controls. */}
      <View style={StyleSheet.absoluteFill} {...gestures.panHandlers} />

      {subtitleText ? (
        <View pointerEvents="none" style={[styles.subWrap, { bottom: controls ? 110 + insets.bottom : 30 + insets.bottom }]}>
          <Text style={[styles.subText, { fontSize: prefs.subtitleSize }]}>{subtitleText}</Text>
        </View>
      ) : null}

      {hud || seekPreview !== null ? (
        <View pointerEvents="none" style={styles.hud}>
          <Text style={styles.hudText}>{seekPreview !== null ? `${formatDuration(seekPreview)} / ${formatDuration(duration)}` : hud}</Text>
        </View>
      ) : null}

      {resumeFrom !== null ? (
        <Pressable
          style={[styles.resume, { top: insets.top + 60 }]}
          onPress={() => {
            setTime(player, 0);
            setResumeFrom(null);
          }}>
          <Text style={styles.resumeText}>Resumed at {formatDuration(resumeFrom)} · Start over</Text>
        </Pressable>
      ) : null}

      {locked ? (
        controls ? (
          <Pressable style={[styles.unlock, { bottom: insets.bottom + 40 }]} onPress={() => (setLocked(false), bumpControls())} accessibilityLabel="Unlock controls">
            <Ionicons name="lock-closed" size={22} color={colors.text} />
            <Text style={{ color: colors.text }}>Tap to unlock</Text>
          </Pressable>
        ) : null
      ) : controls ? (
        <>
          <View style={[styles.top, { paddingTop: insets.top + spacing.sm, paddingLeft: insets.left + spacing.lg, paddingRight: insets.right + spacing.lg }]}>
            <Pressable hitSlop={10} onPress={() => router.back()} accessibilityLabel="Back">
              <Ionicons name="arrow-back" size={24} color={colors.text} />
            </Pressable>
            <Text style={styles.title} numberOfLines={1}>
              {item.title}
            </Text>
            <Pressable hitSlop={10} onPress={openSubtitles} accessibilityLabel="Subtitles">
              <Ionicons name="text-outline" size={22} color={subs.cues || player.subtitleTrack ? colors.accent : colors.text} />
            </Pressable>
            <Pressable hitSlop={10} onPress={openMore} accessibilityLabel="More options">
              <Ionicons name="ellipsis-vertical" size={22} color={colors.text} />
            </Pressable>
          </View>

          <View style={styles.center} pointerEvents="box-none">
            <Pressable hitSlop={16} onPress={() => goTo(prevItem)} disabled={!prevItem} accessibilityLabel="Previous video">
              <Ionicons name="play-skip-back" size={32} color={prevItem ? colors.text : 'rgba(255,255,255,0.25)'} />
            </Pressable>
            <Pressable style={styles.bigPlay} onPress={() => togglePlayback(player)} accessibilityLabel={isPlaying ? 'Pause' : 'Play'}>
              <Ionicons name={isPlaying ? 'pause' : 'play'} size={40} color={colors.text} />
            </Pressable>
            <Pressable hitSlop={16} onPress={() => goTo(nextItem)} disabled={!nextItem} accessibilityLabel="Next video">
              <Ionicons name="play-skip-forward" size={32} color={nextItem ? colors.text : 'rgba(255,255,255,0.25)'} />
            </Pressable>
          </View>

          <View style={[styles.bottom, { paddingBottom: insets.bottom + spacing.sm, paddingLeft: insets.left + spacing.lg, paddingRight: insets.right + spacing.lg }]}>
            <View style={styles.timeRow}>
              <Text style={styles.time}>{formatDuration(seekPreview ?? currentTime)}</Text>
              <View style={{ flex: 1, marginHorizontal: spacing.md }}>
                <SeekBar
                  value={currentTime}
                  max={duration}
                  onScrub={(v) => {
                    setSeekPreview(v);
                    bumpControls();
                  }}
                  onSeek={(v) => setTime(player, v)}
                />
              </View>
              <Text style={styles.time}>{formatDuration(duration)}</Text>
            </View>
            <View style={styles.toolRow}>
              <Pressable hitSlop={8} onPress={() => (setLocked(true), bumpControls())} accessibilityLabel="Lock controls">
                <Ionicons name="lock-open-outline" size={22} color={colors.text} />
              </Pressable>
              <Pressable hitSlop={8} onPress={openSpeed} accessibilityLabel="Playback speed">
                <Text style={[styles.tool, rate !== 1 && { color: colors.accent }]}>{rate}×</Text>
              </Pressable>
              <Pressable hitSlop={8} onPress={openFit} accessibilityLabel="Aspect ratio">
                <Ionicons name="scan-outline" size={22} color={colors.text} />
              </Pressable>
              <Pressable hitSlop={8} onPress={() => viewRef.current?.startPictureInPicture().catch(() => flash('PiP not available'))} accessibilityLabel="Picture in picture">
                <Ionicons name="albums-outline" size={22} color={colors.text} />
              </Pressable>
              <Pressable hitSlop={8} onPress={toggleRotate} accessibilityLabel="Rotate">
                <Ionicons name="phone-landscape-outline" size={22} color={colors.text} />
              </Pressable>
            </View>
          </View>
        </>
      ) : null}

      {subs.error ? (
        <View style={[styles.resume, { top: insets.top + 100 }]}>
          <Text style={styles.resumeText}>{subs.error}</Text>
        </View>
      ) : null}

      {/* Drawn last so the error sits above the controls. */}
      {status === 'error' ? (
        <View style={styles.errorBox}>
          <Ionicons name="alert-circle-outline" size={36} color={colors.danger} />
          <Text style={styles.errorText}>This file can’t be played on this device.</Text>
          <Text style={styles.errorDetail}>{error?.message ?? 'Unsupported codec or damaged file.'}</Text>
          <Pressable onPress={() => router.back()} style={styles.errorBtn}>
            <Text style={{ color: colors.text }}>Go back</Text>
          </Pressable>
        </View>
      ) : null}

      <OptionsSheet visible={!!sheet} title={sheet?.title} options={sheet?.options ?? []} onClose={() => setSheet(null)} />
    </View>
  );
}

const shade = 'rgba(0,0,0,0.45)';
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000' },
  top: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', gap: spacing.lg, paddingBottom: spacing.md, backgroundColor: shade },
  title: { flex: 1, color: colors.text, fontSize: 16, fontWeight: '600' },
  center: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 56 },
  bigPlay: { width: 76, height: 76, borderRadius: 38, backgroundColor: shade, alignItems: 'center', justifyContent: 'center' },
  bottom: { position: 'absolute', bottom: 0, left: 0, right: 0, paddingTop: spacing.sm, backgroundColor: shade },
  timeRow: { flexDirection: 'row', alignItems: 'center' },
  time: { color: colors.text, fontSize: 12, fontVariant: ['tabular-nums'], minWidth: 44, textAlign: 'center' },
  toolRow: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', paddingTop: spacing.xs },
  tool: { color: colors.text, fontSize: 15, fontWeight: '600' },
  hud: { position: 'absolute', alignSelf: 'center', top: '40%', backgroundColor: shade, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, borderRadius: radius.md },
  hudText: { color: colors.text, fontSize: 18, fontWeight: '700', fontVariant: ['tabular-nums'] },
  subWrap: { position: 'absolute', left: spacing.xl, right: spacing.xl, alignItems: 'center' },
  subText: { color: '#fff', textAlign: 'center', backgroundColor: 'rgba(0,0,0,0.55)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4, overflow: 'hidden' },
  resume: { position: 'absolute', alignSelf: 'center', backgroundColor: colors.surfaceHigh, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, borderRadius: radius.pill },
  resumeText: { color: colors.text, fontSize: 13 },
  unlock: { position: 'absolute', alignSelf: 'center', flexDirection: 'row', gap: spacing.sm, alignItems: 'center', backgroundColor: shade, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderRadius: radius.pill },
  errorBox: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', gap: spacing.sm, padding: spacing.xl, backgroundColor: 'rgba(0,0,0,0.8)' },
  errorText: { color: colors.text, fontSize: 16, fontWeight: '600', textAlign: 'center' },
  errorDetail: { color: colors.textDim, fontSize: 12, textAlign: 'center' },
  errorBtn: { marginTop: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, borderRadius: radius.pill, backgroundColor: colors.surfaceHigh },
});
