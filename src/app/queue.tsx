import { Ionicons } from '@expo/vector-icons';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, spacing } from '@/constants/theme';
import { formatDuration } from '@/lib/format';
import { useStore } from '@/lib/store';
import { music, removeFromQueue, skipTo } from '@/player/music';

export default function QueueScreen() {
  const order = useStore(music, (s) => s.queue.order);
  const index = useStore(music, (s) => s.queue.index);
  const tracks = useStore(music, (s) => s.tracks);
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <FlatList
        data={order}
        keyExtractor={(id, i) => `${id}-${i}`}
        initialScrollIndex={order.length > index ? index : undefined}
        getItemLayout={(_, i) => ({ length: 60, offset: 60 * i, index: i })}
        renderItem={({ item, index: i }) => {
          const t = tracks[item];
          const active = i === index;
          return (
            <Pressable style={[styles.row, active && { backgroundColor: colors.surface }]} onPress={() => skipTo(i)}>
              <Ionicons name={active ? 'volume-high' : 'musical-note'} size={18} color={active ? colors.accent : colors.textDim} />
              <View style={{ flex: 1 }}>
                <Text numberOfLines={1} style={[styles.title, active && { color: colors.accent }]}>
                  {t?.title ?? 'Unavailable'}
                </Text>
                <Text numberOfLines={1} style={styles.sub}>
                  {t?.artist ?? 'Unknown artist'} · {formatDuration(t?.duration ?? 0)}
                </Text>
              </View>
              {!active ? (
                <Pressable hitSlop={10} onPress={() => removeFromQueue(i)} accessibilityLabel={`Remove ${t?.title} from queue`}>
                  <Ionicons name="close" size={18} color={colors.textDim} />
                </Pressable>
              ) : null}
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { height: 60, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg },
  title: { color: colors.text, fontSize: 15 },
  sub: { color: colors.textDim, fontSize: 12 },
});
