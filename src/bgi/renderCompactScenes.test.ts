import test from 'node:test';
import assert from 'node:assert/strict';
import { BgiBuffer } from './BgiBuffer';
import {
  COMPACT_SCENE_DURATIONS,
  COMPACT_TOTAL_FRAMES,
  renderCompactBgiFrame,
} from './renderCompactScenes';

function checksum(pixels: Uint8ClampedArray): number {
  let hash = 2166136261;
  for (let i = 0; i < pixels.length; i += 4) {
    hash ^= pixels[i] + pixels[i + 1] * 3 + pixels[i + 2] * 7;
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

test('compact browser timeline follows the seven Turbo C scene lengths', () => {
  assert.deepEqual(COMPACT_SCENE_DURATIONS, [240, 180, 180, 220, 240, 200, 120]);
  assert.equal(COMPACT_TOTAL_FRAMES, 1380);
});

test('compact renderer draws stable, non-empty frames at every scene boundary', () => {
  const buffer = new BgiBuffer();
  let previousHash = -1;

  let start = 0;
  for (const duration of COMPACT_SCENE_DURATIONS) {
    renderCompactBgiFrame(buffer, start);
    const firstHash = checksum(buffer.pixels);
    assert.notEqual(firstHash, 0, `Scene beginning at frame ${start} should draw visible pixels`);

    renderCompactBgiFrame(buffer, start);
    assert.equal(checksum(buffer.pixels), firstHash, 'The same frame should render deterministically');
    assert.notEqual(firstHash, previousHash, 'Each scene boundary should produce a distinct composition');

    previousHash = firstHash;
    start += duration;
  }
});

test('compact renderer clamps invalid and out-of-range frame values safely', () => {
  const buffer = new BgiBuffer();

  renderCompactBgiFrame(buffer, -100);
  const firstFrame = checksum(buffer.pixels);
  renderCompactBgiFrame(buffer, Number.NaN);
  assert.equal(checksum(buffer.pixels), firstFrame);

  renderCompactBgiFrame(buffer, COMPACT_TOTAL_FRAMES + 100);
  const lastFrame = checksum(buffer.pixels);
  renderCompactBgiFrame(buffer, COMPACT_TOTAL_FRAMES - 1);
  assert.equal(checksum(buffer.pixels), lastFrame);
});
