import test from 'node:test';
import assert from 'node:assert/strict';
import { BGI_WIDTH, BgiColor, getSceneStartFrame } from '../animation/timeline';
import { BgiBuffer, BgiFillPattern } from './BgiBuffer';
import {
  ENHANCED_SCENE_DURATIONS,
  ENHANCED_TOTAL_FRAMES,
  renderEnhancedBgiFrame,
} from './renderEnhancedScenes';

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

test('BgiBuffer supports BGI fill patterns and ordered Bayer dithering', () => {
  const buf = new BgiBuffer();
  buf.bar(0, 0, 15, 15, BgiColor.LIGHTCYAN, BgiFillPattern.CLOSE_DOT_FILL, BgiColor.BLACK);
  let lit = 0;
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const idx = (y * BGI_WIDTH + x) * 4;
      if (buf.pixels[idx] > 0) lit++;
    }
  }
  assert.equal(lit, 128, 'CLOSE_DOT_FILL should illuminate exactly half of pixels in a 16x16 bar');

  buf.ditherRect(20, 20, 27, 27, BgiColor.BLUE, BgiColor.BLACK, 8);
  let ditherLit = 0;
  for (let y = 20; y < 28; y++) {
    for (let x = 20; x < 28; x++) {
      const idx = (y * BGI_WIDTH + x) * 4;
      if (buf.pixels[idx + 2] > 0) ditherLit++;
    }
  }
  assert.equal(ditherLit, 32, 'Threshold 8 Bayer 4x4 dither should illuminate half of pixels');
});

test('enhanced browser timeline matches all seven LASTENH.C scene durations', () => {
  assert.deepEqual(ENHANCED_SCENE_DURATIONS, [240, 180, 180, 220, 240, 200, 120]);
  assert.equal(ENHANCED_TOTAL_FRAMES, 1380);
});

test('enhanced renderer starts in darkness, renders every scene deterministically, and draws pond reflections and emerald star rays', () => {
  const buf = new BgiBuffer();

  renderEnhancedBgiFrame(buf, 0);
  assert.equal(countNonBlackPixels(buf), 0, 'Frame 0 should start in complete darkness');

  let prevHash = -1;
  let start = 0;
  for (const dur of ENHANCED_SCENE_DURATIONS) {
    const sampleFrame = start + Math.floor(dur / 2);
    renderEnhancedBgiFrame(buf, sampleFrame);
    const hash = checksum(buf.pixels);
    assert.ok(countNonBlackPixels(buf) > 500, `Scene mid-frame ${sampleFrame} should draw rich textured pixels`);

    renderEnhancedBgiFrame(buf, sampleFrame);
    assert.equal(checksum(buf.pixels), hash, 'Rendering the same frame must be deterministic');
    assert.notEqual(hash, prevHash, 'Each scene mid-frame should produce a distinct frame');
    prevHash = hash;
    start += dur;
  }

  // Verify Scene 3 textured sky gradient and moonlit pond reflection
  renderEnhancedBgiFrame(buf, getSceneStartFrame('scene3') + 110);
  let skyBlueDots = 0;
  for (let y = 110; y < 210; y++) {
    for (let x = 100; x < 300; x++) {
      const idx = (y * BGI_WIDTH + x) * 4;
      if (buf.pixels[idx + 2] > buf.pixels[idx]) skyBlueDots++;
    }
  }
  assert.ok(skyBlueDots > 400, `Expected dithered sky gradient pixels, found ${skyBlueDots}`);

  let pondReflectionPixels = 0;
  for (let y = 365; y <= 377; y++) {
    for (let x = 200; x <= 480; x++) {
      const idx = (y * BGI_WIDTH + x) * 4;
      if (buf.pixels[idx + 2] > buf.pixels[idx + 1] && buf.pixels[idx + 2] >= 78) pondReflectionPixels++;
    }
  }
  assert.ok(pondReflectionPixels > 300, `Expected moonlit pond water & reflection pixels, found ${pondReflectionPixels}`);

  // Verify Scene 5 glowing green star + rays at (313, 304)
  renderEnhancedBgiFrame(buf, getSceneStartFrame('scene5') + 100);
  let emeraldRayPixels = 0;
  for (let y = 290; y <= 318; y++) {
    for (let x = 299; x <= 327; x++) {
      const idx = (y * BGI_WIDTH + x) * 4;
      if (buf.pixels[idx + 1] > buf.pixels[idx] && buf.pixels[idx + 1] >= 88) emeraldRayPixels++;
    }
  }
  assert.ok(emeraldRayPixels > 50, `Expected radiating emerald green star pixels in Scene 5, found ${emeraldRayPixels}`);

  renderEnhancedBgiFrame(buf, -50);
  const first = checksum(buf.pixels);
  renderEnhancedBgiFrame(buf, Number.NaN);
  assert.equal(checksum(buf.pixels), first);

  renderEnhancedBgiFrame(buf, ENHANCED_TOTAL_FRAMES + 50);
  const last = checksum(buf.pixels);
  renderEnhancedBgiFrame(buf, ENHANCED_TOTAL_FRAMES - 1);
  assert.equal(checksum(buf.pixels), last);
});

test('enhanced renderer flows from Scene 1 star impact into Scene 2 boy materialization without black shutter cut', () => {
  const buf = new BgiBuffer();
  const s2Start = getSceneStartFrame('scene2');

  // Last frame of Scene 1 (239) and first frame of Scene 2 (240) must remain illuminated (no black shutter bars)
  for (const frame of [s2Start - 1, s2Start]) {
    renderEnhancedBgiFrame(buf, frame);
    let topSkyBlue = 0;
    for (let y = 120; y < 180; y++) {
      for (let x = 260; x < 380; x++) {
        const idx = (y * BGI_WIDTH + x) * 4;
        if (buf.pixels[idx + 2] > 0) topSkyBlue++;
      }
    }
    assert.ok(topSkyBlue > 200, `Frame ${frame} at S1->S2 boundary should keep sky illuminated without black shutter, found ${topSkyBlue}`);
  }

  // Scene 2 mid-materialization (local f = 30 -> frame 270) shows boy silhouette around x = 180
  renderEnhancedBgiFrame(buf, s2Start + 30);
  let boySilhouetteLit = 0;
  for (let y = 308; y <= 354; y++) {
    for (let x = 166; x <= 194; x++) {
      const idx = (y * BGI_WIDTH + x) * 4;
      if (buf.pixels[idx] + buf.pixels[idx + 1] + buf.pixels[idx + 2] > 240) boySilhouetteLit++;
    }
  }
  assert.ok(boySilhouetteLit > 60, `Expected materializing boy spirit at x=180 on frame ${s2Start + 30}, found ${boySilhouetteLit}`);
});
