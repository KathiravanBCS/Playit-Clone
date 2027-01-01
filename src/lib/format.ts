export function formatDuration(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return '0:00';
  const s = Math.floor(totalSeconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}

/** Strips the extension and common separators from a file name for display. */
export function titleFromFilename(filename: string): string {
  const base = filename.replace(/\.[^./]+$/, '');
  return base.replace(/[_]+/g, ' ').trim() || filename;
}

/**
 * Best-effort "Artist - Title" split for files without tags. Returns
 * undefined artist when the name does not look like that pattern.
 */
export function guessArtistAndTitle(filename: string): { title: string; artist?: string } {
  const name = titleFromFilename(filename);
  const parts = name.split(/\s+-\s+/);
  if (parts.length >= 2 && parts[0].length > 0 && parts[0].length < 60) {
    return { artist: parts[0].trim(), title: parts.slice(1).join(' - ').trim() };
  }
  return { title: name };
}

/** Folder name from a file:// or content:// uri. */
export function folderFromUri(uri: string): string {
  const clean = decodeURIComponent(uri.split('?')[0]);
  const parts = clean.split('/').filter(Boolean);
  return parts.length >= 2 ? parts[parts.length - 2] : 'Other';
}
