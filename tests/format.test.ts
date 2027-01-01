import assert from 'node:assert/strict';
import { test } from 'node:test';

import { folderFromUri, formatDuration, guessArtistAndTitle } from '../src/lib/format.ts';

test('formatDuration', () => {
  assert.equal(formatDuration(0), '0:00');
  assert.equal(formatDuration(65), '1:05');
  assert.equal(formatDuration(3725), '1:02:05');
  assert.equal(formatDuration(Number.NaN), '0:00');
});

test('guessArtistAndTitle', () => {
  assert.deepEqual(guessArtistAndTitle('Artist Name - Song_Title.mp3'), { artist: 'Artist Name', title: 'Song Title' });
  assert.deepEqual(guessArtistAndTitle('track01.flac'), { title: 'track01' });
});

test('folderFromUri', () => {
  assert.equal(folderFromUri('file:///storage/emulated/0/Movies/Trip%20Videos/a.mp4'), 'Trip Videos');
});
