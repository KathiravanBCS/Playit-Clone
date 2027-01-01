import { useRef, useState } from 'react';
import { StyleSheet, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';

import { colors } from '@/constants/theme';

type Props = {
  value: number;
  max: number;
  onSeek: (value: number) => void;
  /** Called while dragging, so the time label can follow the thumb. */
  onScrub?: (value: number | null) => void;
};

/** A dependency-free seek bar. It seeks once on release, not on every move. */
export function SeekBar({ value, max, onSeek, onScrub }: Props) {
  const width = useRef(1);
  const [drag, setDrag] = useState<number | null>(null);
  const shown = drag ?? value;
  const pct = max > 0 ? Math.min(1, Math.max(0, shown / max)) : 0;

  const at = (e: GestureResponderEvent) => Math.min(1, Math.max(0, e.nativeEvent.locationX / width.current)) * max;

  return (
    <View
      style={styles.hit}
      onLayout={(e: LayoutChangeEvent) => (width.current = Math.max(1, e.nativeEvent.layout.width))}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => {
        const v = at(e);
        setDrag(v);
        onScrub?.(v);
      }}
      onResponderMove={(e) => {
        const v = at(e);
        setDrag(v);
        onScrub?.(v);
      }}
      onResponderRelease={(e) => {
        const v = at(e);
        setDrag(null);
        onScrub?.(null);
        onSeek(v);
      }}
      accessibilityRole="adjustable"
      accessibilityValue={{ min: 0, max: Math.round(max), now: Math.round(shown) }}>
      <View style={styles.track} pointerEvents="none">
        <View style={[styles.fill, { width: `${pct * 100}%` }]} />
      </View>
      <View style={[styles.thumb, { left: `${pct * 100}%` }]} pointerEvents="none" />
    </View>
  );
}

const styles = StyleSheet.create({
  hit: { height: 32, justifyContent: 'center' },
  track: { height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.2)', overflow: 'hidden' },
  fill: { height: 4, backgroundColor: colors.accent },
  thumb: {
    position: 'absolute',
    width: 14,
    height: 14,
    marginLeft: -7,
    borderRadius: 7,
    backgroundColor: colors.accent,
  },
});
