import { Ionicons } from '@expo/vector-icons';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { Alert, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { AddToPlaylistSheet } from '@/components/AddToPlaylistSheet';
import { Chips } from '@/components/Chips';
import { EmptyState } from '@/components/EmptyState';
import { MediaRow } from '@/components/MediaRow';
import { OptionsSheet } from '@/components/OptionsSheet';
import { SearchBox } from '@/components/SearchBox';
import { colors, radius, spacing } from '@/constants/theme';
import {
  importFiles,
  libraryVersion,
  listArtists,
  listFolders,
  listMedia,
  scanLibrary,
  setHidden,
  type MediaItem,
} from '@/lib/library';
import { useStore } from '@/lib/store';
import { useLibraryQuery } from '@/lib/useAsync';
import { addToQueueEnd, currentTrack, music, playNextInQueue, playTracks } from '@/player/music';

type View_ = 'songs' | 'artists' | 'folders';

export default function MusicScreen() {
  const [tab, setTab] = useState<View_>('songs');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<{ artist?: string; folder?: string }>({});
  const [menuFor, setMenuFor] = useState<MediaItem | null>(null);
  const [addIds, setAddIds] = useState<string[] | null>(null);
  const scanning = useStore(libraryVersion, (s) => s.scanning);
  const activeId = useStore(music, (s) => currentTrack(s)?.id);

  const { data: songs, loading } = useLibraryQuery(
    async () => {
      const all = await listMedia('audio', { search: search.trim() || undefined, folder: filter.folder });
      return filter.artist ? all.filter((s) => (s.artist ?? 'Unknown artist') === filter.artist) : all;
    },
    [search, filter],
    [],
  );
  const { data: artists } = useLibraryQuery(listArtists, [], []);
  const { data: folders } = useLibraryQuery(() => listFolders('audio'), [], []);

  const header = (
    <>
      <SearchBox value={search} onChange={setSearch} placeholder="Search songs and artists" />
      <Chips
        options={[
          { value: 'songs', label: 'Songs' },
          { value: 'artists', label: 'Artists' },
          { value: 'folders', label: 'Folders' },
        ]}
        value={tab}
        onChange={(v) => {
          setTab(v);
          setFilter({});
        }}
      />
      {tab === 'songs' && songs.length > 0 ? (
        <View style={styles.actions}>
          {filter.artist || filter.folder ? (
            <Pressable onPress={() => setFilter({})} style={styles.filterTag}>
              <Text style={styles.filterText}>{filter.artist ?? filter.folder}</Text>
              <Ionicons name="close" size={14} color={colors.text} />
            </Pressable>
          ) : (
            <Text style={styles.count}>{songs.length} songs</Text>
          )}
          <Pressable style={styles.shuffle} onPress={() => playTracks(songs, Math.floor(Math.random() * songs.length), { shuffle: true })}>
            <Ionicons name="shuffle" size={16} color="#04130D" />
            <Text style={styles.shuffleText}>Shuffle</Text>
          </Pressable>
        </View>
      ) : null}
    </>
  );

  const refresh = <RefreshControl refreshing={scanning} onRefresh={() => void scanLibrary().catch(() => {})} tintColor={colors.accent} />;

  return (
    <View style={styles.screen}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable
              hitSlop={10}
              style={{ paddingHorizontal: spacing.lg }}
              onPress={() => importFiles().catch((e) => Alert.alert('Import failed', String(e)))}
              accessibilityLabel="Import music files">
              <Ionicons name="add-circle-outline" size={24} color={colors.text} />
            </Pressable>
          ),
        }}
      />
      {tab === 'songs' ? (
        <FlatList
          data={songs}
          keyExtractor={(s) => s.id}
          refreshControl={refresh}
          ListHeaderComponent={header}
          renderItem={({ item, index }) => (
            <MediaRow item={item} active={item.id === activeId} onPress={() => playTracks(songs, index)} onMore={() => setMenuFor(item)} />
          )}
          ListEmptyComponent={
            loading ? undefined : (
              <EmptyState
                icon="musical-notes-outline"
                title={search ? 'No songs match your search' : 'No music found'}
                body={search ? undefined : 'Pull down to rescan. On iPhone, use Import to add songs from Files.'}
                action={search ? undefined : { label: 'Import files', onPress: () => importFiles().catch(() => {}) }}
              />
            )
          }
          initialNumToRender={20}
          windowSize={11}
        />
      ) : (
        <FlatList
          data={tab === 'artists' ? artists.map((a) => ({ key: a.artist, count: a.count })) : folders.map((f) => ({ key: f.folder, count: f.count }))}
          keyExtractor={(g) => g.key}
          refreshControl={refresh}
          ListHeaderComponent={header}
          renderItem={({ item }) => (
            <Pressable
              style={({ pressed }) => [styles.group, pressed && { backgroundColor: colors.surface }]}
              onPress={() => {
                setFilter(tab === 'artists' ? { artist: item.key } : { folder: item.key });
                setTab('songs');
              }}>
              <Ionicons name={tab === 'artists' ? 'person-circle-outline' : 'folder-outline'} size={28} color={colors.textDim} />
              <View style={{ flex: 1 }}>
                <Text style={styles.groupTitle} numberOfLines={1}>
                  {item.key}
                </Text>
                <Text style={styles.count}>{item.count} songs</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textDim} />
            </Pressable>
          )}
        />
      )}
      <OptionsSheet
        visible={!!menuFor}
        title={menuFor?.title}
        onClose={() => setMenuFor(null)}
        options={
          menuFor
            ? [
                { label: 'Play next', onPress: () => playNextInQueue([menuFor]) },
                { label: 'Add to queue', onPress: () => addToQueueEnd([menuFor]) },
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
  actions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  count: { color: colors.textDim, fontSize: 12 },
  shuffle: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.accent, paddingHorizontal: spacing.md, paddingVertical: 6, borderRadius: radius.pill },
  shuffleText: { color: '#04130D', fontWeight: '700' },
  filterTag: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.surfaceHigh, paddingHorizontal: spacing.md, paddingVertical: 4, borderRadius: radius.pill },
  filterText: { color: colors.text, fontSize: 13 },
  group: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  groupTitle: { color: colors.text, fontSize: 15 },
});
