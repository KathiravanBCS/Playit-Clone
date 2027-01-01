import * as SQLite from 'expo-sqlite';

/**
 * One local database for the library index, playlists, resume positions and
 * settings. Nothing here leaves the device.
 *
 * Migrations are numbered with PRAGMA user_version so upgrades never drop
 * user playlists (a common complaint about players that "lose" data).
 */
let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

const MIGRATIONS: string[] = [
  `CREATE TABLE IF NOT EXISTS media (
     id TEXT PRIMARY KEY NOT NULL,
     uri TEXT NOT NULL,
     kind TEXT NOT NULL CHECK (kind IN ('audio','video')),
     filename TEXT NOT NULL,
     title TEXT NOT NULL,
     artist TEXT,
     album TEXT,
     folder TEXT NOT NULL,
     duration REAL NOT NULL DEFAULT 0,
     width INTEGER NOT NULL DEFAULT 0,
     height INTEGER NOT NULL DEFAULT 0,
     modified INTEGER NOT NULL DEFAULT 0,
     hidden INTEGER NOT NULL DEFAULT 0,
     source TEXT NOT NULL DEFAULT 'library'
   );
   CREATE INDEX IF NOT EXISTS media_kind ON media(kind, hidden);
   CREATE INDEX IF NOT EXISTS media_folder ON media(folder);
   CREATE TABLE IF NOT EXISTS playlists (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     name TEXT NOT NULL,
     created INTEGER NOT NULL
   );
   CREATE TABLE IF NOT EXISTS playlist_items (
     playlist_id INTEGER NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
     media_id TEXT NOT NULL,
     position INTEGER NOT NULL,
     PRIMARY KEY (playlist_id, position)
   );
   CREATE TABLE IF NOT EXISTS positions (
     media_id TEXT PRIMARY KEY NOT NULL,
     seconds REAL NOT NULL,
     updated INTEGER NOT NULL
   );
   CREATE TABLE IF NOT EXISTS settings (
     key TEXT PRIMARY KEY NOT NULL,
     value TEXT NOT NULL
   );
   CREATE TABLE IF NOT EXISTS history (
     media_id TEXT PRIMARY KEY NOT NULL,
     played INTEGER NOT NULL,
     count INTEGER NOT NULL DEFAULT 1
   );`,
];

async function migrate(db: SQLite.SQLiteDatabase) {
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;
  while (version < MIGRATIONS.length) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(MIGRATIONS[version]);
    });
    version += 1;
    await db.execAsync(`PRAGMA user_version = ${version}`);
  }
}

export function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = SQLite.openDatabaseAsync('library.db').then(async (db) => {
      await migrate(db);
      return db;
    });
  }
  return dbPromise;
}

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', key);
  if (!row) return fallback;
  try {
    return JSON.parse(row.value) as T;
  } catch {
    return fallback;
  }
}

export async function setSetting(key: string, value: unknown) {
  const db = await getDb();
  await db.runAsync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    key,
    JSON.stringify(value),
  );
}

export async function savePosition(mediaId: string, seconds: number) {
  const db = await getDb();
  await db.runAsync(
    'INSERT INTO positions (media_id, seconds, updated) VALUES (?, ?, ?) ON CONFLICT(media_id) DO UPDATE SET seconds = excluded.seconds, updated = excluded.updated',
    mediaId,
    seconds,
    Date.now(),
  );
}

export async function getPosition(mediaId: string): Promise<number> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ seconds: number }>('SELECT seconds FROM positions WHERE media_id = ?', mediaId);
  return row?.seconds ?? 0;
}

export async function clearPosition(mediaId: string) {
  const db = await getDb();
  await db.runAsync('DELETE FROM positions WHERE media_id = ?', mediaId);
}

export async function recordPlay(mediaId: string) {
  const db = await getDb();
  await db.runAsync(
    'INSERT INTO history (media_id, played, count) VALUES (?, ?, 1) ON CONFLICT(media_id) DO UPDATE SET played = excluded.played, count = count + 1',
    mediaId,
    Date.now(),
  );
}
