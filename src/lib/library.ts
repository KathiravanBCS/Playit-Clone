import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as MediaLibrary from 'expo-media-library/legacy';
import { Platform } from 'react-native';

import { getDb } from './db';
import { folderFromUri, guessArtistAndTitle, titleFromFilename } from './format';
import { createStore } from './store';

export type MediaKind = 'audio' | 'video';

export type MediaItem = {
  id: string;
  uri: string;
  kind: MediaKind;
  filename: string;
  title: string;
  artist: string | null;
  album: string | null;
  folder: string;
  duration: number;
  width: number;
  height: number;
  modified: number;
  hidden: number;
  source: 'library' | 'imported';
};

export type Playlist = { id: number; name: string; created: number; count: number };

/** Bumped after every change so screens know when to re-query. */
export const libraryVersion = createStore({ version: 0, scanning: false, lastError: null as string | null });

function bump() {
  libraryVersion.set((s) => ({ ...s, version: s.version + 1 }));
}

const PAGE = 300;

/**
 * Asks only for the media permissions the app needs (audio + video), never
 * photos, location, camera or microphone.
 */
export async function requestMediaPermission(): Promise<boolean> {
  const granular: MediaLibrary.GranularPermission[] = ['audio', 'video'];
  const res = await MediaLibrary.requestPermissionsAsync(false, Platform.OS === 'android' ? granular : undefined);
  return res.granted || res.accessPrivileges === 'limited';
}

export async function hasMediaPermission(): Promise<boolean> {
  const granular: MediaLibrary.GranularPermission[] = ['audio', 'video'];
  const res = await MediaLibrary.getPermissionsAsync(false, Platform.OS === 'android' ? granular : undefined);
  return res.granted || res.accessPrivileges === 'limited';
}

/**
 * Indexes audio and video from the device media store in pages, so large
 * libraries do not freeze the UI. It only reads: the app never deletes or
 * moves the user's files.
 */
export async function scanLibrary(): Promise<{ added: number; removed: number }> {
  if (libraryVersion.get().scanning) return { added: 0, removed: 0 };
  libraryVersion.set((s) => ({ ...s, scanning: true, lastError: null }));
  const db = await getDb();
  const seen = new Set<string>();
  let added = 0;
  try {
    for (const mediaType of [MediaLibrary.MediaType.audio, MediaLibrary.MediaType.video]) {
      // iOS keeps music in the Apple Music library, which the media store does not expose.
      if (Platform.OS === 'ios' && mediaType === MediaLibrary.MediaType.audio) continue;
      let after: string | undefined;
      let hasNext = true;
      while (hasNext) {
        const page = await MediaLibrary.getAssetsAsync({
          first: PAGE,
          after,
          mediaType,
          sortBy: [[MediaLibrary.SortBy.modificationTime, false]],
        });
        await db.withTransactionAsync(async () => {
          for (const a of page.assets) {
            seen.add(a.id);
            const kind: MediaKind = a.mediaType === MediaLibrary.MediaType.audio ? 'audio' : 'video';
            const guess = kind === 'audio' ? guessArtistAndTitle(a.filename) : { title: titleFromFilename(a.filename) };
            const res = await db.runAsync(
              `INSERT INTO media (id, uri, kind, filename, title, artist, album, folder, duration, width, height, modified, source)
               VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, 'library')
               ON CONFLICT(id) DO UPDATE SET uri = excluded.uri, filename = excluded.filename, folder = excluded.folder,
                 duration = excluded.duration, width = excluded.width, height = excluded.height, modified = excluded.modified
               WHERE media.modified <> excluded.modified OR media.uri <> excluded.uri`,
              a.id,
              a.uri,
              kind,
              a.filename,
              guess.title,
              guess.artist ?? null,
              folderFromUri(a.uri),
              a.duration,
              a.width,
              a.height,
              Math.round(a.modificationTime),
            );
            if (res.changes > 0) added += 1;
          }
        });
        hasNext = page.hasNextPage;
        after = page.endCursor;
      }
    }
    // Forget entries whose file is gone from the media store. Playlists keep
    // their rows, so a file that comes back (SD card re-inserted) reappears.
    const rows = await db.getAllAsync<{ id: string }>("SELECT id FROM media WHERE source = 'library'");
    const stale = rows.filter((r) => !seen.has(r.id)).map((r) => r.id);
    await db.withTransactionAsync(async () => {
      for (const id of stale) await db.runAsync('DELETE FROM media WHERE id = ?', id);
    });
    return { added, removed: stale.length };
  } catch (e) {
    libraryVersion.set((s) => ({ ...s, lastError: e instanceof Error ? e.message : String(e) }));
    throw e;
  } finally {
    libraryVersion.set((s) => ({ ...s, scanning: false }));
    bump();
  }
}

let watching = false;
let debounce: ReturnType<typeof setTimeout> | undefined;
/** Rescans shortly after the media store reports a change (new download, deleted file). */
export function watchLibrary() {
  if (watching) return;
  watching = true;
  MediaLibrary.addListener(() => {
    clearTimeout(debounce);
    debounce = setTimeout(() => {
      scanLibrary().catch(() => {});
    }, 1500);
  });
}

/**
 * Lets the user add files from the system file picker. On iOS this is the
 * main way to bring in music. Files are copied into the app's own folder so
 * they keep working after the picker's temporary copy is cleaned up.
 */
export async function importFiles(): Promise<number> {
  const res = await DocumentPicker.getDocumentAsync({
    type: ['audio/*', 'video/*'],
    multiple: true,
    copyToCacheDirectory: true,
  });
  if (res.canceled) return 0;
  const dir = new Directory(Paths.document, 'imported');
  if (!dir.exists) dir.create({ idempotent: true, intermediates: true });
  const db = await getDb();
  let count = 0;
  for (const asset of res.assets) {
    const kind: MediaKind = asset.mimeType?.startsWith('video') ? 'video' : 'audio';
    const safeName = `${Date.now()}-${asset.name.replace(/[^\w.\- ]+/g, '_')}`;
    const target = new File(dir, safeName);
    new File(asset.uri).copy(target);
    const guess = kind === 'audio' ? guessArtistAndTitle(asset.name) : { title: titleFromFilename(asset.name) };
    await db.runAsync(
      `INSERT OR REPLACE INTO media (id, uri, kind, filename, title, artist, album, folder, duration, modified, source)
       VALUES (?, ?, ?, ?, ?, ?, NULL, 'Imported', 0, ?, 'imported')`,
      `imported:${safeName}`,
      target.uri,
      kind,
      asset.name,
      guess.title,
      guess.artist ?? null,
      Date.now(),
    );
    count += 1;
  }
  bump();
  return count;
}

export type SortKey = 'title' | 'modified' | 'duration';

export async function listMedia(kind: MediaKind, opts: { folder?: string; search?: string; sort?: SortKey } = {}) {
  const db = await getDb();
  const where = ['kind = ?', 'hidden = 0'];
  const params: (string | number)[] = [kind];
  if (opts.folder) {
    where.push('folder = ?');
    params.push(opts.folder);
  }
  if (opts.search) {
    where.push('(title LIKE ? OR artist LIKE ? OR filename LIKE ?)');
    const like = `%${opts.search}%`;
    params.push(like, like, like);
  }
  const order =
    opts.sort === 'modified' ? 'modified DESC' : opts.sort === 'duration' ? 'duration DESC' : 'title COLLATE NOCASE';
  return db.getAllAsync<MediaItem>(`SELECT * FROM media WHERE ${where.join(' AND ')} ORDER BY ${order}`, params);
}

export async function listFolders(kind: MediaKind) {
  const db = await getDb();
  return db.getAllAsync<{ folder: string; count: number }>(
    'SELECT folder, COUNT(*) AS count FROM media WHERE kind = ? AND hidden = 0 GROUP BY folder ORDER BY folder COLLATE NOCASE',
    kind,
  );
}

export async function listArtists() {
  const db = await getDb();
  return db.getAllAsync<{ artist: string; count: number }>(
    "SELECT COALESCE(artist, 'Unknown artist') AS artist, COUNT(*) AS count FROM media WHERE kind = 'audio' AND hidden = 0 GROUP BY 1 ORDER BY 1 COLLATE NOCASE",
  );
}

export async function getMedia(id: string) {
  const db = await getDb();
  return db.getFirstAsync<MediaItem>('SELECT * FROM media WHERE id = ?', id);
}

export async function getMediaMany(ids: string[]): Promise<MediaItem[]> {
  if (ids.length === 0) return [];
  const db = await getDb();
  const rows = await db.getAllAsync<MediaItem>(
    `SELECT * FROM media WHERE id IN (${ids.map(() => '?').join(',')})`,
    ids,
  );
  const byId = new Map(rows.map((r) => [r.id, r]));
  return ids.map((id) => byId.get(id)).filter((m): m is MediaItem => !!m);
}

export async function recentlyPlayed(kind: MediaKind, limit = 20) {
  const db = await getDb();
  return db.getAllAsync<MediaItem & { seconds: number | null }>(
    `SELECT m.*, p.seconds FROM history h JOIN media m ON m.id = h.media_id
     LEFT JOIN positions p ON p.media_id = m.id
     WHERE m.kind = ? AND m.hidden = 0 ORDER BY h.played DESC LIMIT ?`,
    kind,
    limit,
  );
}

/** Hides an item from the library. It does not touch the file on disk. */
export async function setHidden(id: string, hidden: boolean) {
  const db = await getDb();
  await db.runAsync('UPDATE media SET hidden = ? WHERE id = ?', hidden ? 1 : 0, id);
  bump();
}

export async function listHidden() {
  const db = await getDb();
  return db.getAllAsync<MediaItem>('SELECT * FROM media WHERE hidden = 1 ORDER BY title COLLATE NOCASE');
}

// Playlists ----------------------------------------------------------------

export async function listPlaylists() {
  const db = await getDb();
  return db.getAllAsync<Playlist>(
    `SELECT p.id, p.name, p.created, COUNT(i.media_id) AS count FROM playlists p
     LEFT JOIN playlist_items i ON i.playlist_id = p.id GROUP BY p.id ORDER BY p.created DESC`,
  );
}

export async function createPlaylist(name: string) {
  const db = await getDb();
  const res = await db.runAsync('INSERT INTO playlists (name, created) VALUES (?, ?)', name.trim() || 'New playlist', Date.now());
  bump();
  return res.lastInsertRowId;
}

export async function renamePlaylist(id: number, name: string) {
  const db = await getDb();
  await db.runAsync('UPDATE playlists SET name = ? WHERE id = ?', name.trim(), id);
  bump();
}

export async function deletePlaylist(id: number) {
  const db = await getDb();
  await db.runAsync('DELETE FROM playlists WHERE id = ?', id);
  bump();
}

export async function addToPlaylist(playlistId: number, mediaIds: string[]) {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    const row = await db.getFirstAsync<{ max: number | null }>(
      'SELECT MAX(position) AS max FROM playlist_items WHERE playlist_id = ?',
      playlistId,
    );
    let pos = (row?.max ?? -1) + 1;
    for (const id of mediaIds) {
      await db.runAsync('INSERT INTO playlist_items (playlist_id, media_id, position) VALUES (?, ?, ?)', playlistId, id, pos++);
    }
  });
  bump();
}

export async function removeFromPlaylist(playlistId: number, position: number) {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM playlist_items WHERE playlist_id = ? AND position = ?', playlistId, position);
    // Keep positions dense so reordering stays simple.
    const items = await db.getAllAsync<{ position: number }>(
      'SELECT position FROM playlist_items WHERE playlist_id = ? ORDER BY position',
      playlistId,
    );
    for (let i = 0; i < items.length; i++) {
      if (items[i].position !== i) {
        await db.runAsync('UPDATE playlist_items SET position = ? WHERE playlist_id = ? AND position = ?', i, playlistId, items[i].position);
      }
    }
  });
  bump();
}

export async function getPlaylist(id: number) {
  const db = await getDb();
  const playlist = await db.getFirstAsync<{ id: number; name: string }>('SELECT id, name FROM playlists WHERE id = ?', id);
  const items = await db.getAllAsync<MediaItem & { position: number }>(
    `SELECT m.*, i.position FROM playlist_items i JOIN media m ON m.id = i.media_id
     WHERE i.playlist_id = ? ORDER BY i.position`,
    id,
  );
  return { playlist, items };
}
