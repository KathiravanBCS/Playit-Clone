import assert from 'node:assert/strict';
import { test } from 'node:test';

import { cueAt, parseSubtitles, parseTimestamp } from '../src/lib/subtitles.ts';

const srt = `\uFEFF1
00:00:01,000 --> 00:00:04,000
<i>Hello</i> there

2
00:00:05,500 --> 00:00:07,250
Second line
two

broken block without time

3
00:01:00,000 --> 00:00:59,000
end before start is skipped
`;

const vtt = `WEBVTT

00:01.000 --> 00:02.500
<v Narrator>Short form
`;

test('parses timestamps in both formats', () => {
  assert.equal(parseTimestamp('00:00:01,000'), 1);
  assert.equal(parseTimestamp('01:02:03.5'), 3723.5);
  assert.equal(parseTimestamp('00:01.000'), 1);
  assert.equal(parseTimestamp('nope'), null);
});

test('parses SRT, strips tags and skips bad blocks', () => {
  const cues = parseSubtitles(srt.replace(/\n/g, '\r\n'));
  assert.equal(cues.length, 2);
  assert.equal(cues[0].text, 'Hello there');
  assert.equal(cues[1].text, 'Second line\ntwo');
});

test('parses VTT', () => {
  const cues = parseSubtitles(vtt);
  assert.equal(cues.length, 1);
  assert.equal(cues[0].text, 'Short form');
});

test('cueAt finds the showing cue and applies offset', () => {
  const cues = parseSubtitles(srt);
  assert.equal(cueAt(cues, 2), 'Hello there');
  assert.equal(cueAt(cues, 4.5), null);
  assert.equal(cueAt(cues, 6), 'Second line\ntwo');
  assert.equal(cueAt(cues, 2, 1.5), null);
  assert.equal(cueAt(cues, 3, 1.5), 'Hello there');
  assert.equal(cueAt(cues, 0.5, -1), 'Hello there');
});
