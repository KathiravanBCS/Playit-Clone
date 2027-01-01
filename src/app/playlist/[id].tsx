import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { EmptyState } from '@/components/EmptyState';
import { MediaRow } from '@/components/MediaRow';
import { NamePrompt } from '@/components/NamePrompt';
import { OptionsSheet } from '@/components/OptionsSheet';
import { colors, radius, spacing } from '@/constants/theme';
import { deletePlaylist, getPlaylist, removeFromPlaylist, renamePlaylist, type MediaItem } from '@/lib/library';
import { useLibraryQuery } from '@/lib/useAsync';
import { playTracks } from '@/player/music';

export default function PlaylistScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const pid = Number(id);
  const { data } = useLibraryQuery(() => getPlaylist(pid), [pid], { playlist: null, items: [] });
  const [menu, setMenu] = useState(false);
  const [itemMenu, setItemMenu] = useState<(MediaItem & { position: number }) | null>(null);
  const [renaming, setRenaming] = useState(false);

  const play = (index: number, shuffle = false) => {
    const item = data.items[index];
    if (item?.kind === 'video') {
      router.push({ pathname: '/video/[id]', params: { id: item.id } });
      return;
    }
    playTracks(data.items, index, { shuffle });
  };

  return (
    <View style={styles.screen}>
      <Stack.Screen
        options={{
          title: data.playlist?.name ?? 'Playlist',
          headerRight: () => (
            <Pressable hitSlop={10} onPress={() => setMenu(true)} accessibilityLabel="Playlist options">
              <Ionicons name="ellipsis-horizontal" size={22} color={colors.text} />
            </Pressable>
          ),
        }}
      />
      <FlatList
        data={data.items}
        keyExtractor={(i) => `${i.position}`}
        ListHeaderComponent={
          data.items.length > 0 ? (
            <View style={styles.actions}>
              <Pressable style={styles.btn} onPress={() => play(0)}>
                <Ionicons name="play" size={16} color="#04130D" />
                <Text style={styles.btnText}>Play</Text>
              </Pressable>
              <Pressable style={[styles.btn, styles.btnAlt]} onPress={() => play(Math.floor(Math.random() * data.items.length), true)}>
                <Ionicons name="shuffle" size={16} color={colors.text} />
                <Text style={[styles.btnText, { color: colors.text }]}>Shuffle</Text>
              </Pressable>
            </View>
          ) : undefined
        }
        renderItem={({ item, index }) => <MediaRow item={item} onPress={() => play(index)} onMore={() => setItemMenu(item)} />}
        ListEmptyComponent={<EmptyState icon="musical-notes-outline" title="This playlist is empty" body="Use “Add to playlist” from the Music or Videos tab." />}
      />
      <OptionsSheet
        visible={menu}
        onClose={() => setMenu(false)}
        options={[
          { label: 'Rename', onPress: () => setRenaming(true) },
          {
            label: 'Delete playlist',
            destructive: true,
            onPress: () =>
              Alert.alert('Delete playlist?', 'The songs stay on your device.', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Delete', style: 'destructive', onPress: () => deletePlaylist(pid).then(() => router.back()) },
              ]),
          },
        ]}
      />
      <OptionsSheet
        visible={!!itemMenu}
        title={itemMenu?.title}
        onClose={() => setItemMenu(null)}
        options={itemMenu ? [{ label: 'Remove from playlist', destructive: true, onPress: () => removeFromPlaylist(pid, itemMenu.position) }] : []}
      />
      <NamePrompt
        visible={renaming}
        title="Rename playlist"
        initial={data.playlist?.name}
        onClose={() => setRenaming(false)}
        onSubmit={(n) => renamePlaylist(pid, n)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  actions: { flexDirection: 'row', gap: spacing.md, padding: spacing.lg },
  btn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.accent, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, borderRadius: radius.pill },
  btnAlt: { backgroundColor: colors.surfaceHigh },
  btnText: { color: '#04130D', fontWeight: '700' },
});
