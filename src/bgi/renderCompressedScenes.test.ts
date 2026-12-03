import test from 'node:test';
import assert from 'node:assert/strict';
import { BgiBuffer } from './BgiBuffer';
import {
  COMPRESSED_SCENE_DURATIONS,
  COMPRESSED_TOTAL_FRAMES,
  renderCompressedBgiFrame,
} from './renderCompressedScenes';

function checksum(pixels: Uint8ClampedArray): number {
  let hash = 2166136261;
  for (let i = 0; i < pixels.length; i += 4) {
    hash ^= pixels[i] + pixels[i + 1] * 3 + pixels[i + 2] * 7;
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function countNonBlackPixels(buf: BgiBuffer): number {
  let count = 0;
  for (let i = 0; i < buf.pixels.length; i += 4) {
    if (buf.pixels[i] !== 0 || buf.pixels[i + 1] !== 0 || buf.pixels[i + 2] !== 0) count++;
  }
  return count;
}

test('compressed browser timeline matches all seven LASTMIN.C scene durations', () => {
  assert.deepEqual(COMPRESSED_SCENE_DURATIONS, [240, 180, 180, 220, 240, 200, 120]);
  assert.equal(COMPRESSED_TOTAL_FRAMES, 1380);
});

test('compressed renderer starts in complete darkness, draws every scene deterministically, and clamps invalid frames', () => {
  const buf = new BgiBuffer();

  renderCompressedBgiFrame(buf, 0);
  assert.equal(countNonBlackPixels(buf), 0, 'Frame 0 should start in complete darkness');

  let prevHash = -1;
  let start = 0;
  for (const dur of COMPRESSED_SCENE_DURATIONS) {
    const sampleFrame = start + Math.floor(dur / 2);
    renderCompressedBgiFrame(buf, sampleFrame);
    const hash = checksum(buf.pixels);
    assert.ok(countNonBlackPixels(buf) > 50, `Scene mid-frame ${sampleFrame} should draw visible pixels`);

    renderCompressedBgiFrame(buf, sampleFrame);
    assert.equal(checksum(buf.pixels), hash, 'Rendering the same frame must be deterministic');
    assert.notEqual(hash, prevHash, 'Each scene mid-frame should produce a distinct frame');
    prevHash = hash;
    start += dur;
  }

  renderCompressedBgiFrame(buf, -50);
  const first = checksum(buf.pixels);
  renderCompressedBgiFrame(buf, Number.NaN);
  assert.equal(checksum(buf.pixels), first);

  renderCompressedBgiFrame(buf, COMPRESSED_TOTAL_FRAMES + 50);
  const last = checksum(buf.pixels);
  renderCompressedBgiFrame(buf, COMPRESSED_TOTAL_FRAMES - 1);
  assert.equal(checksum(buf.pixels), last);
});
