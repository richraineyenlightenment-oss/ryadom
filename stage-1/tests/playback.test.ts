import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatTime, leadIn, mapPosition } from '../shared/playback.ts';

test('метка 0:06 начинает с 0:04, у начала файла — с нуля', () => {
  assert.equal(leadIn({ durationMs: 10_000, anchorMs: 6000 }), 4000);
  assert.equal(leadIn({ durationMs: 10_000, anchorMs: 500 }), 0);
  assert.equal(leadIn({ durationMs: 10_000, anchorMs: 0 }), 0);
  assert.equal(leadIn({ durationMs: 10_000, anchorMs: null }), 0);
});

test('переключение держит смещение от своей метки и не выходит за файл', () => {
  const a = { durationMs: 10_000, anchorMs: 6000 };
  assert.equal(mapPosition(4500, a, { durationMs: 10_000, anchorMs: 6000 }), 4500);
  assert.equal(mapPosition(4500, a, { durationMs: 10_000, anchorMs: 3000 }), 1500);
  assert.equal(mapPosition(1000, a, { durationMs: 10_000, anchorMs: 3000 }), 0);
  assert.equal(mapPosition(9000, a, { durationMs: 5000, anchorMs: 4000 }), 5000);
  assert.equal(mapPosition(4500, a, { durationMs: 10_000, anchorMs: null }), 4500);
});

test('время', () => {
  assert.equal(formatTime(6000), '0:06');
  assert.equal(formatTime(5999), '0:05');
  assert.equal(formatTime(60_000), '1:00');
});
