import type { AudioTrack, SubtitleTrack, VideoPlayer } from 'expo-video';

/**
 * expo-video is driven by assigning properties on the player object. These
 * helpers keep those writes in one place, outside component render scope,
 * which keeps the React Compiler's immutability checks happy.
 */
export function setTime(p: VideoPlayer, seconds: number) {
  p.currentTime = Math.max(0, seconds);
}
export function setVolume(p: VideoPlayer, volume: number) {
  p.volume = Math.min(1, Math.max(0, volume));
}
export function setRate(p: VideoPlayer, rate: number) {
  p.playbackRate = rate;
}
export function setAudioTrack(p: VideoPlayer, t: AudioTrack) {
  p.audioTrack = t;
}
export function setSubtitleTrack(p: VideoPlayer, t: SubtitleTrack | null) {
  p.subtitleTrack = t;
}
export function togglePlayback(p: VideoPlayer) {
  if (p.playing) p.pause();
  else p.play();
}
