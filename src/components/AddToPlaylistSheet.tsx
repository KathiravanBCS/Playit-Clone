import { useState } from 'react';

import { addToPlaylist, createPlaylist, listPlaylists, type Playlist } from '@/lib/library';

import { NamePrompt } from './NamePrompt';
import { OptionsSheet } from './OptionsSheet';

type Props = { mediaIds: string[] | null; onClose: () => void };

export function AddToPlaylistSheet({ mediaIds, onClose }: Props) {
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [loadedFor, setLoadedFor] = useState<string[] | null>(null);
  const [naming, setNaming] = useState(false);

  if (mediaIds && loadedFor !== mediaIds) {
    setLoadedFor(mediaIds);
    listPlaylists().then(setPlaylists).catch(() => {});
  }

  return (
    <>
      <OptionsSheet
        visible={!!mediaIds && !naming}
        title="Add to playlist"
        onClose={onClose}
        options={[
          { label: '+ New playlist', onPress: () => setNaming(true) },
          ...playlists.map((p) => ({
            label: `${p.name} (${p.count})`,
            onPress: () => mediaIds && addToPlaylist(p.id, mediaIds),
          })),
        ]}
      />
      <NamePrompt
        visible={naming}
        title="New playlist"
        onClose={() => {
          setNaming(false);
          onClose();
        }}
        onSubmit={async (name) => {
          const id = await createPlaylist(name);
          if (mediaIds) await addToPlaylist(id, mediaIds);
        }}
      />
    </>
  );
}
