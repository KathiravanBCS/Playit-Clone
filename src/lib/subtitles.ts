/**
 * Parser for external subtitle files (SubRip .srt and WebVTT .vtt).
 * Pure TypeScript so it can be unit tested with `node --test`.
 */

export type Cue = { start: number; end: number; text: string };

const TIME = /(?:(\d+):)?(\d{1,2}):(\d{2})[,.](\d{1,3})/;

export function parseTimestamp(value: string): number | null {
  const m = TIME.exec(value.trim());
  if (!m) return null;
  const [, h, min, s, ms] = m;
  return Number(h ?? 0) * 3600 + Number(min) * 60 + Number(s) + Number(ms.padEnd(3, '0')) / 1000;
}

/** Parses SRT or VTT text into cues sorted by start time. Bad blocks are skipped, not fatal. */
export function parseSubtitles(raw: string): Cue[] {
  const text = raw.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const blocks = text.split(/\n{2,}/);
  const cues: Cue[] = [];
  for (const block of blocks) {
    const lines = block.split('\n').filter((l) => l.trim() !== '');
    const timeLineIdx = lines.findIndex((l) => l.includes('-->'));
    if (timeLineIdx === -1) continue;
    const [a, b] = lines[timeLineIdx].split('-->');
    const start = parseTimestamp(a);
    const end = parseTimestamp(b ?? '');
    if (start === null || end === null || end < start) continue;
    const body = lines
      .slice(timeLineIdx + 1)
      .join('\n')
      .replace(/<[^>]+>/g, '') // strip <i>, <b>, <font> and VTT voice tags
      .replace(/\{\\[^}]*\}/g, '') // strip ASS-style overrides some SRTs carry
      .trim();
    if (body) cues.push({ start, end, text: body });
  }
  return cues.sort((x, y) => x.start - y.start);
}

/**
 * Returns the text showing at `time` (seconds), after applying `offset`
 * (positive offset shows subtitles later). Uses binary search, so it is cheap
 * to call on every time update.
 */
export function cueAt(cues: Cue[], time: number, offset = 0): string | null {
  const t = time - offset;
  let lo = 0;
  let hi = cues.length - 1;
  let found = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (cues[mid].start <= t) {
      found = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  // Overlapping cues: walk back to collect every cue still showing.
  const showing: string[] = [];
  for (let i = found; i >= 0 && i > found - 5; i--) {
    if (cues[i].start <= t && t < cues[i].end) showing.unshift(cues[i].text);
  }
  return showing.length ? showing.join('\n') : null;
}
