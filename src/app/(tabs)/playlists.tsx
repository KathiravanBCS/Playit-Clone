import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { EmptyState } from '@/components/EmptyState';
import { NamePrompt } from '@/components/NamePrompt';
import { colors, radius, spacing } from '@/constants/theme';
import { createPlaylist, listPlaylists } from '@/lib/library';
import { useLibraryQuery } from '@/lib/useAsync';

export default function PlaylistsScreen() {
  const [naming, setNaming] = useState(false);
  const { data: playlists, loading } = useLibraryQuery(listPlaylists, [], []);
  return (
    <View style={styles.screen}>
      <FlatList
        data={playlists}
        keyExtractor={(p) => String(p.id)}
        ListHeaderComponent={
          <Pressable style={styles.newRow} onPress={() => setNaming(true)}>
            <View style={[styles.art, { backgroundColor: colors.accentDim }]}>
              <Ionicons name="add" size={26} color={colors.text} />
            </View>
            <Text style={styles.title}>New playlist</Text>
          </Pressable>
        }
        renderItem={({ item }) => (
          <Pressable
            style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surface }]}
            onPress={() => router.push({ pathname: '/playlist/[id]', params: { id: String(item.id) } })}>
            <View style={styles.art}>
              <Ionicons name="musical-notes" size={22} color={colors.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.title} numberOfLines={1}>
                {item.name}
              </Text>
              <Text style={styles.sub}>{item.count} items</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textDim} />
          </Pressable>
        )}
        ListEmptyComponent={loading ? undefined : <EmptyState icon="list-outline" title="No playlists yet" body="Create one, or use “Add to playlist” on any song." />}
      />
      <NamePrompt visible={naming} title="New playlist" onClose={() => setNaming(false)} onSubmit={(n) => createPlaylist(n)} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  newRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  art: { width: 52, height: 52, borderRadius: radius.md, backgroundColor: colors.surfaceHigh, alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.text, fontSize: 15, fontWeight: '500' },
  sub: { color: colors.textDim, fontSize: 12, marginTop: 2 },
});
