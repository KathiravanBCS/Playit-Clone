/* eslint-disable react-hooks/refs, react-hooks/purity -- PanResponder callbacks run in event handlers, never during render; the latest handlers are read through a ref on purpose. */
import { useMemo, useRef } from 'react';
import { PanResponder, type GestureResponderEvent, type PanResponderGestureState } from 'react-native';

type Handlers = {
  width: () => number;
  height: () => number;
  onTap: () => void;
  onDoubleTap: (side: 'left' | 'right' | 'center') => void;
  /** Horizontal drag: seconds to seek relative to where the drag started. */
  onSeekDrag: (deltaSeconds: number, phase: 'move' | 'commit' | 'cancel') => void;
  /** Vertical drag on the left half: change in brightness (0..1 scale). */
  onBrightnessDrag: (delta: number, done: boolean) => void;
  /** Vertical drag on the right half: change in volume (0..1 scale). */
  onVolumeDrag: (delta: number, done: boolean) => void;
  disabled: () => boolean;
};

const DOUBLE_TAP_MS = 260;
const SLOP = 12;

/**
 * Player gestures built on PanResponder (no extra native dependency):
 * tap toggles controls, double-tap left/right seeks, horizontal drag scrubs,
 * vertical drag changes brightness (left) or volume (right).
 */
export function useVideoGestures(h: Handlers) {
  const ref = useRef(h);
  ref.current = h;
  const mode = useRef<'none' | 'seek' | 'brightness' | 'volume'>('none');
  const startX = useRef(0);
  const lastDy = useRef(0);
  const lastTap = useRef(0);
  const tapTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  return useMemo(() => {
    const side = (x: number): 'left' | 'right' | 'center' => {
      const w = ref.current.width();
      if (x < w * 0.38) return 'left';
      if (x > w * 0.62) return 'right';
      return 'center';
    };
    const end = (g: PanResponderGestureState, e: GestureResponderEvent, commit: boolean) => {
      const m = mode.current;
      mode.current = 'none';
      if (m === 'seek') ref.current.onSeekDrag(seekSeconds(g), commit ? 'commit' : 'cancel');
      else if (m === 'brightness') ref.current.onBrightnessDrag(0, true);
      else if (m === 'volume') ref.current.onVolumeDrag(0, true);
      else if (commit) {
        const now = Date.now();
        const x = e.nativeEvent.locationX;
        if (now - lastTap.current < DOUBLE_TAP_MS) {
          clearTimeout(tapTimer.current);
          lastTap.current = 0;
          ref.current.onDoubleTap(side(x));
        } else {
          lastTap.current = now;
          tapTimer.current = setTimeout(() => ref.current.onTap(), DOUBLE_TAP_MS);
        }
      }
    };
    // ~90 seconds across the full width, finer for short moves.
    const seekSeconds = (g: PanResponderGestureState) => (g.dx / Math.max(1, ref.current.width())) * 90;

    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (e) => {
        startX.current = e.nativeEvent.locationX;
        lastDy.current = 0;
        mode.current = 'none';
      },
      onPanResponderMove: (_, g) => {
        if (ref.current.disabled()) return;
        if (mode.current === 'none') {
          if (Math.abs(g.dx) > SLOP && Math.abs(g.dx) > Math.abs(g.dy)) mode.current = 'seek';
          else if (Math.abs(g.dy) > SLOP) mode.current = startX.current < ref.current.width() / 2 ? 'brightness' : 'volume';
          else return;
        }
        // Incremental change since the last move, as a fraction of screen height.
        const dy = -(g.dy - lastDy.current) / Math.max(1, ref.current.height());
        lastDy.current = g.dy;
        if (mode.current === 'seek') ref.current.onSeekDrag(seekSeconds(g), 'move');
        else if (mode.current === 'brightness') ref.current.onBrightnessDrag(dy, false);
        else if (mode.current === 'volume') ref.current.onVolumeDrag(dy, false);
      },
      onPanResponderRelease: (e, g) => end(g, e, true),
      onPanResponderTerminate: (e, g) => end(g, e, false),
    });
  }, []);
}
