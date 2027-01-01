import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  addToQueue,
  createQueue,
  currentId,
  cycleRepeat,
  nextIndexManual,
  nextIndexOnEnd,
  playNext,
  previousIndexManual,
  removeAt,
  setShuffle,
} from '../src/lib/queue.ts';

const ids = ['a', 'b', 'c', 'd', 'e'];

test('shuffle keeps the current track playing and first', () => {
  const q = createQueue(ids, 2);
  const s = setShuffle(q, true, () => 0.3);
  assert.equal(currentId(s), 'c');
  assert.equal(s.index, 0);
  assert.deepEqual([...s.order].sort(), [...ids].sort());
});

test('turning shuffle off returns to original order at the same track', () => {
  const s = setShuffle(createQueue(ids, 0), true, () => 0.9);
  const moved = { ...s, index: 3 };
  const playing = currentId(moved);
  const off = setShuffle(moved, false);
  assert.deepEqual(off.order, ids);
  assert.equal(currentId(off), playing);
});

test('end of queue stops unless repeat is on', () => {
  const q = createQueue(ids, 4);
  assert.equal(nextIndexOnEnd(q), null);
  assert.equal(nextIndexOnEnd({ ...q, repeat: 'all' }), 0);
  assert.equal(nextIndexOnEnd({ ...q, repeat: 'one' }), 4);
});

test('next button wraps, previous restarts after 3 seconds', () => {
  const q = createQueue(ids, 4);
  assert.equal(nextIndexManual(q), 0);
  assert.equal(previousIndexManual(q, 10), 4);
  assert.equal(previousIndexManual(q, 1), 3);
  assert.equal(previousIndexManual(createQueue(ids, 0), 0), 4);
});

test('play next inserts after the current track', () => {
  const q = playNext(createQueue(ids, 1), ['x']);
  assert.deepEqual(q.order, ['a', 'b', 'x', 'c', 'd', 'e']);
  assert.equal(currentId(q), 'b');
});

test('remove keeps the current track', () => {
  const q = removeAt(createQueue(ids, 3), 1);
  assert.equal(currentId(q), 'd');
  assert.deepEqual(q.order, ['a', 'c', 'd', 'e']);
  assert.deepEqual(addToQueue(q, ['z']).order.at(-1), 'z');
});

test('repeat cycles off → all → one → off', () => {
  assert.equal(cycleRepeat('off'), 'all');
  assert.equal(cycleRepeat('all'), 'one');
  assert.equal(cycleRepeat('one'), 'off');
});

test('empty queue is safe', () => {
  const q = createQueue([]);
  assert.equal(currentId(q), undefined);
  assert.equal(nextIndexOnEnd(q), null);
  assert.equal(setShuffle(q, true).order.length, 0);
});
