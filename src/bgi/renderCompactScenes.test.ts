import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BgiBuffer } from './BgiBuffer';
import { BGI_PALETTE_RGB, BgiColor } from '../animation/timeline';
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

test('cinematic compact scenes render layered color and textured detail', () => {
  const buffer = new BgiBuffer();
  const sampleFrames = [0, 240, 420, 600, 840, 1080, 1260];

  for (const frame of sampleFrames) {
    renderCompactBgiFrame(buffer, frame);
    const colors = new Set<string>();
    let litPixels = 0;
    for (let i = 0; i < buffer.pixels.length; i += 4) {
      const r = buffer.pixels[i];
      const g = buffer.pixels[i + 1];
      const b = buffer.pixels[i + 2];
      colors.add(`${r},${g},${b}`);
      if (r + g + b > 45) litPixels++;
    }
    assert.ok(colors.size >= 8, `Frame ${frame} should use layered scene colors, got ${colors.size}`);
    assert.ok(litPixels > 3000, `Frame ${frame} should contain a substantial rendered environment, got ${litPixels} lit pixels`);
  }
});


test('compact finale exposes the reflective stream in the lower forest composition', () => {
  const buffer = new BgiBuffer();
  renderCompactBgiFrame(buffer, 1260);

  const streamColors = [
    BGI_PALETTE_RGB[BgiColor.CYAN],
    BGI_PALETTE_RGB[BgiColor.LIGHTBLUE],
    BGI_PALETTE_RGB[BgiColor.LIGHTCYAN],
  ];
  let reflectivePixels = 0;

  for (let y = 235; y < 390; y++) {
    for (let x = 215; x < 370; x++) {
      const offset = (y * buffer.width + x) * 4;
      const r = buffer.pixels[offset];
      const g = buffer.pixels[offset + 1];
      const b = buffer.pixels[offset + 2];
      if (streamColors.some(([sr, sg, sb]) => r === sr && g === sg && b === sb)) {
        reflectivePixels++;
      }
    }
  }

  assert.ok(
    reflectivePixels > 20,
    `The finale should show a visible moonlit stream, found ${reflectivePixels} reflective pixels`
  );
});

const COMPACT_RENDERER_SOURCE = readFileSync(
  new URL('./renderCompactScenes.ts', import.meta.url),
  'utf8'
);

test('browser Compact renderer mirrors the cinematic C atmosphere and material passes', () => {
  for (const token of [
    'function drawAtmosphericMist(',
    'function drawGroundRelics(',
    'function drawTreeRoots(',
    'drawAtmosphericMist(buf, frame, restored)',
    'drawGroundRelics(buf, frame, restored)',
    'drawTreeRoots(buf, base.x, base.y, base.scale, kind, alive)',
    '/* Faceted hair silhouette and moon-facing fringe. */',
    '/* Eye glints, cheek planes and the small star at the heart. */',
    '/* Leaf crown, long hair ribbons and layered nature halo. */',
    '/* Bodice, sash and individual skirt folds. */',
    'Math.trunc(50000 / (500 + z))',
    '^ Math.imul(y | 0, 668265263)',
    'Math.trunc(spread / 2)',
    'Math.trunc(r / 2)',
    'Math.trunc(r / 3)',
    'Math.trunc((r * 2) / 3)',
  ]) {
    assert.ok(COMPACT_RENDERER_SOURCE.includes(token), `Expected browser parity feature: ${token}`);
  }
});
