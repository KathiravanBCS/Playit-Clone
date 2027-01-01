import { Ionicons } from '@expo/vector-icons';
import { router, Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { AddToPlaylistSheet } from '@/components/AddToPlaylistSheet';
import { Chips } from '@/components/Chips';
import { EmptyState } from '@/components/EmptyState';
import { MediaRow } from '@/components/MediaRow';
import { OptionsSheet } from '@/components/OptionsSheet';
import { SearchBox } from '@/components/SearchBox';
import { colors, spacing } from '@/constants/theme';
import { getDb } from '@/lib/db';
import {
  importFiles,
  libraryVersion,
  listFolders,
  listMedia,
  recentlyPlayed,
  scanLibrary,
  setHidden,
  type MediaItem,
  type SortKey,
} from '@/lib/library';
import { useStore } from '@/lib/store';
import { useLibraryQuery } from '@/lib/useAsync';
import { playTracks } from '@/player/music';

const SORTS: { value: SortKey; label: string }[] = [
  { value: 'modified', label: 'Newest' },
  { value: 'title', label: 'Name' },
  { value: 'duration', label: 'Longest' },
];

export default function VideosScreen() {
  const [search, setSearch] = useState('');
  const [folder, setFolder] = useState('__all');
  const [sort, setSort] = useState<SortKey>('modified');
  const [menuFor, setMenuFor] = useState<MediaItem | null>(null);
  const [addIds, setAddIds] = useState<string[] | null>(null);
  const scanning = useStore(libraryVersion, (s) => s.scanning);

  const { data: folders } = useLibraryQuery(() => listFolders('video'), [], []);
  const { data: videos, loading } = useLibraryQuery(
    () => listMedia('video', { search: search.trim() || undefined, folder: folder === '__all' ? undefined : folder, sort }),
    [search, folder, sort],
    [],
  );
  const { data: recent } = useLibraryQuery(() => recentlyPlayed('video', 10), [], []);
  const { data: positions } = useLibraryQuery(
    async () => {
      const db = await getDb();
      const rows = await db.getAllAsync<{ media_id: string; seconds: number }>('SELECT media_id, seconds FROM positions');
      return Object.fromEntries(rows.map((r) => [r.media_id, r.seconds]));
    },
    [],
    {} as Record<string, number>,
  );

  const folderOptions = useMemo(
    () => [{ value: '__all', label: 'All' }, ...folders.map((f) => ({ value: f.folder, label: `${f.folder} (${f.count})` }))],
    [folders],
  );
  const continueWatching = recent.filter((r) => r.seconds && r.seconds > 5 && r.seconds < r.duration - 5);

  const open = (item: MediaItem) => router.push({ pathname: '/video/[id]', params: { id: item.id } });

  return (
    <View style={styles.screen}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable
              hitSlop={10}
              style={{ paddingHorizontal: spacing.lg }}
              onPress={() => importFiles().catch((e) => Alert.alert('Import failed', String(e)))}
              accessibilityLabel="Import files">
              <Ionicons name="add-circle-outline" size={24} color={colors.text} />
            </Pressable>
          ),
        }}
      />
      <FlatList
        data={videos}
        keyExtractor={(v) => v.id}
        refreshControl={<RefreshControl refreshing={scanning} onRefresh={() => void scanLibrary().catch(() => {})} tintColor={colors.accent} />}
        ListHeaderComponent={
          <>
            <SearchBox value={search} onChange={setSearch} placeholder="Search videos" />
            {continueWatching.length > 0 && !search ? (
              <View>
                <Text style={styles.section}>Continue watching</Text>
                {continueWatching.slice(0, 3).map((v) => (
                  <MediaRow key={`c-${v.id}`} item={v} progress={(v.seconds ?? 0) / (v.duration || 1)} onPress={() => open(v)} />
                ))}
              </View>
            ) : null}
            <Chips options={folderOptions} value={folder} onChange={setFolder} />
            <Chips options={SORTS} value={sort} onChange={setSort} />
          </>
        }
        renderItem={({ item }) => (
          <MediaRow
            item={item}
            progress={positions[item.id] ? positions[item.id] / (item.duration || 1) : undefined}
            onPress={() => open(item)}
            onMore={() => setMenuFor(item)}
          />
        )}
        ListEmptyComponent={
          loading ? undefined : (
            <EmptyState
              icon="film-outline"
              title={search ? 'No videos match your search' : 'No videos yet'}
              body={search ? undefined : 'Pull down to rescan, or import files from your device.'}
              action={search ? undefined : { label: 'Import files', onPress: () => importFiles().catch(() => {}) }}
            />
          )
        }
        contentContainerStyle={{ paddingBottom: spacing.xl }}
      />
      <OptionsSheet
        visible={!!menuFor}
        title={menuFor?.title}
        onClose={() => setMenuFor(null)}
        options={
          menuFor
            ? [
                { label: 'Play', onPress: () => open(menuFor) },
                { label: 'Play as audio (background)', onPress: () => playTracks([{ ...menuFor, kind: 'audio' }]) },
                { label: 'Add to playlist', onPress: () => setAddIds([menuFor.id]) },
                { label: 'Hide from library', onPress: () => setHidden(menuFor.id, true) },
              ]
            : []
        }
      />
      <AddToPlaylistSheet mediaIds={addIds} onClose={() => setAddIds(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  section: { color: colors.textDim, fontSize: 13, fontWeight: '600', paddingHorizontal: spacing.lg, paddingTop: spacing.md },
});
