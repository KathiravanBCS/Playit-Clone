/**
 * Pure queue logic for the music player. No React or native imports, so it
 * can be unit tested with `node --test`.
 */

export type RepeatMode = 'off' | 'all' | 'one';

export type QueueState = {
  /** Track ids in the order the user picked them. */
  original: string[];
  /** Track ids in play order (equal to `original` unless shuffled). */
  order: string[];
  /** Index into `order` of the track that is playing. */
  index: number;
  shuffle: boolean;
  repeat: RepeatMode;
};

export function createQueue(ids: string[], startIndex = 0, shuffle = false, repeat: RepeatMode = 'off'): QueueState {
  const safeStart = clamp(startIndex, 0, Math.max(0, ids.length - 1));
  const base: QueueState = { original: [...ids], order: [...ids], index: safeStart, shuffle: false, repeat };
  return shuffle ? setShuffle(base, true) : base;
}

export function currentId(q: QueueState): string | undefined {
  return q.order[q.index];
}

/**
 * Turns shuffle on or off without interrupting the current track: the track
 * that is playing stays first, and the rest of the queue is reordered.
 */
export function setShuffle(q: QueueState, on: boolean, random: () => number = Math.random): QueueState {
  const current = currentId(q);
  if (on) {
    const rest = q.original.filter((id, i) => !(id === current && i === q.original.indexOf(current)));
    const shuffled = fisherYates(rest, random);
    const order = current === undefined ? shuffled : [current, ...shuffled];
    return { ...q, order, index: 0, shuffle: true };
  }
  const index = current === undefined ? 0 : Math.max(0, q.original.indexOf(current));
  return { ...q, order: [...q.original], index, shuffle: false };
}

export function cycleRepeat(mode: RepeatMode): RepeatMode {
  return mode === 'off' ? 'all' : mode === 'all' ? 'one' : 'off';
}

/**
 * Index to move to when the current track finishes by itself, or `null` when
 * playback should stop.
 */
export function nextIndexOnEnd(q: QueueState): number | null {
  if (q.order.length === 0) return null;
  if (q.repeat === 'one') return q.index;
  if (q.index + 1 < q.order.length) return q.index + 1;
  return q.repeat === 'all' ? 0 : null;
}

/** Index for the "next" button. It always moves, wrapping at the end. */
export function nextIndexManual(q: QueueState): number {
  if (q.order.length === 0) return 0;
  return (q.index + 1) % q.order.length;
}

/**
 * Index for the "previous" button. Like most players, it restarts the track
 * when more than 3 seconds have played.
 */
export function previousIndexManual(q: QueueState, positionSeconds: number): number {
  if (q.order.length === 0) return 0;
  if (positionSeconds > 3) return q.index;
  return (q.index - 1 + q.order.length) % q.order.length;
}

/** Inserts tracks right after the current one ("Play next"). */
export function playNext(q: QueueState, ids: string[]): QueueState {
  const at = q.index + 1;
  const order = [...q.order.slice(0, at), ...ids, ...q.order.slice(at)];
  const currentOriginal = q.original.indexOf(currentId(q) ?? '');
  const oAt = currentOriginal + 1;
  const original = [...q.original.slice(0, oAt), ...ids, ...q.original.slice(oAt)];
  return { ...q, order, original };
}

/** Appends tracks to the end of the queue. */
export function addToQueue(q: QueueState, ids: string[]): QueueState {
  return { ...q, order: [...q.order, ...ids], original: [...q.original, ...ids] };
}

/** Removes the track at `orderIndex`, keeping the current track playing. */
export function removeAt(q: QueueState, orderIndex: number): QueueState {
  if (orderIndex < 0 || orderIndex >= q.order.length) return q;
  const removed = q.order[orderIndex];
  const order = q.order.filter((_, i) => i !== orderIndex);
  const oi = q.original.indexOf(removed);
  const original = oi === -1 ? q.original : q.original.filter((_, i) => i !== oi);
  let index = q.index;
  if (orderIndex < q.index) index -= 1;
  index = clamp(index, 0, Math.max(0, order.length - 1));
  return { ...q, order, original, index };
}

function fisherYates<T>(items: T[], random: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}
