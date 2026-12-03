import test from 'node:test';
import assert from 'node:assert/strict';
import { BgiBuffer } from './BgiBuffer';
import { renderBgiFrame } from './renderScenes';
import { BGI_HEIGHT, BGI_WIDTH, BgiColor, getSceneStartFrame, SCENES } from '../animation/timeline';

test('BgiBuffer initializes a 640x480 RGBA buffer and supports fillpoly', () => {
  const buf = new BgiBuffer();
  assert.equal(buf.width, BGI_WIDTH);
  assert.equal(buf.height, BGI_HEIGHT);
  assert.equal(buf.pixels.length, 640 * 480 * 4);
  assert.equal(buf.pixels[3], 255);

  buf.fillpoly([10, 10, 30, 10, 20, 30], BgiColor.YELLOW, BgiColor.WHITE);
  const idx = (15 * BGI_WIDTH + 20) * 4;
  assert.equal(buf.pixels[idx], 242);
  assert.equal(buf.pixels[idx + 1], 228);
  assert.equal(buf.pixels[idx + 2], 172);
});

test('renderBgiFrame renders every scene mid-frame without throwing and writes non-black pixels', () => {
  const buf = new BgiBuffer();
  for (const scene of SCENES) {
    const start = getSceneStartFrame(scene.id);
    renderBgiFrame(buf, start + 60);
    let nonBlackCount = 0;
    for (let i = 0; i < buf.pixels.length; i += 4) {
      if (buf.pixels[i] !== 0 || buf.pixels[i + 1] !== 0 || buf.pixels[i + 2] !== 0) {
        nonBlackCount++;
      }
    }
    assert.ok(nonBlackCount > 80, `Scene ${scene.id} produced too few lit pixels`);
  }
});

test('Scene 1 starts complete black, awakens stars, and keeps forest hidden while only the last star remains', () => {
  const buf = new BgiBuffer();
  const s1Start = getSceneStartFrame('scene1');
  assert.equal(s1Start, 0);

  // Frame 0: completely black void
  renderBgiFrame(buf, 0);
  let litAtStart = 0;
  for (let i = 0; i < buf.pixels.length; i += 4) {
    if (buf.pixels[i] !== 0 || buf.pixels[i + 1] !== 0 || buf.pixels[i + 2] !== 0) {
      litAtStart++;
    }
  }
  assert.equal(litAtStart, 0, 'Expected Frame 0 to be completely black');

  // Frame 50: stars have begun appearing in the dark cosmos
  renderBgiFrame(buf, 50);
  let litStars = 0;
  for (let i = 0; i < buf.pixels.length; i += 4) {
    if (buf.pixels[i] !== 0 || buf.pixels[i + 1] !== 0 || buf.pixels[i + 2] !== 0) {
      litStars++;
    }
  }
  assert.ok(litStars > 30, 'Expected stars to shine after black opening');

  // Frame 170: lone star beat - ground line at y=360 should remain black (no forest yet)
  renderBgiFrame(buf, s1Start + 170);
  let litOnGroundLine = 0;
  for (let x = 0; x < BGI_WIDTH; x++) {
    const idx = (360 * BGI_WIDTH + x) * 4;
    if (buf.pixels[idx] !== 0 || buf.pixels[idx + 1] !== 0 || buf.pixels[idx + 2] !== 0) {
      litOnGroundLine++;
    }
  }
  assert.ok(litOnGroundLine < 20, `Expected no forest horizon at lone star beat, found ${litOnGroundLine} lit pixels`);

  // Frame 100 & 200 of Scene 5 render looking-up and lying poses cleanly
  const s5Start = getSceneStartFrame('scene5');
  renderBgiFrame(buf, s5Start + 100);
  const lookUpSnapshot = new Uint8ClampedArray(buf.pixels);
  renderBgiFrame(buf, s5Start + 200);
  let diffPixels = 0;
  for (let i = 0; i < lookUpSnapshot.length; i += 4) {
    if (lookUpSnapshot[i] !== buf.pixels[i] || lookUpSnapshot[i + 1] !== buf.pixels[i + 1]) {
      diffPixels++;
    }
  }
  assert.ok(diffPixels > 300, 'Expected Scene 5 looking-up and lying beats to differ visibly');
});

test('Top-left scene detail labels are removed, Scene 6 spawns woodland animals, and End scene renders finale', () => {
  const buf = new BgiBuffer();
  for (const id of ['scene1', 'scene2', 'scene3', 'scene4', 'scene5', 'scene6', 'end'] as const) {
    renderBgiFrame(buf, getSceneStartFrame(id) + 40);
    let topLeftTextPixels = 0;
    for (let y = 16; y < 24; y++) {
      for (let x = 16; x < 90; x++) {
        const idx = (y * BGI_WIDTH + x) * 4;
        if (buf.pixels[idx] !== 0 || buf.pixels[idx + 1] !== 0 || buf.pixels[idx + 2] !== 0) {
          topLeftTextPixels++;
        }
      }
    }
    assert.ok(
      topLeftTextPixels < 10,
      `Expected no top-left Scene label text in ${id}, found ${topLeftTextPixels} pixels`
    );
  }

  // Scene 6 f=130 has deer near x=488, y=346 and unbroken green ground at (320, 420) (no subtitle box)
  const s6Start = getSceneStartFrame('scene6');
  renderBgiFrame(buf, s6Start + 130);
  let deerPixels = 0;
  for (let y = 325; y <= 360; y++) {
    for (let x = 470; x <= 505; x++) {
      const idx = (y * BGI_WIDTH + x) * 4;
      if (buf.pixels[idx] > 150 && buf.pixels[idx + 1] > 150 && buf.pixels[idx + 2] > 150) {
        deerPixels++;
      }
    }
  }
  assert.ok(deerPixels > 35, `Expected spawned deer silhouette in Scene 6, found ${deerPixels} bright pixels`);

  // Verify no black box behind subtitles ((36, 402) stays green), while enlarged 2x subtitle pixels appear at y=412..428
  const boxCornerIdx = (402 * BGI_WIDTH + 36) * 4;
  assert.equal(buf.pixels[boxCornerIdx], 32);
  assert.equal(buf.pixels[boxCornerIdx + 1], 92);
  assert.equal(buf.pixels[boxCornerIdx + 2], 88);

  let subtitleTextPixels = 0;
  for (let y = 412; y <= 428; y++) {
    for (let x = 40; x < 220; x++) {
      const idx = (y * BGI_WIDTH + x) * 4;
      if (buf.pixels[idx] > 200 && buf.pixels[idx + 1] > 200 && buf.pixels[idx + 2] > 200) {
        subtitleTextPixels++;
      }
    }
  }
  assert.ok(subtitleTextPixels > 120, `Expected enlarged floating subtitle text pixels, found ${subtitleTextPixels}`);

  // Scene 5 f=100 has girl's shortened arm pointing diagonally up-left with a glowing green star at its tip (313, 304)
  const s5Start = getSceneStartFrame('scene5');
  renderBgiFrame(buf, s5Start + 100);
  let diagonalArmPixels = 0;
  for (let y = 309; y <= 330; y++) {
    for (let x = 318; x <= 337; x++) {
      const idx = (y * BGI_WIDTH + x) * 4;
      if (buf.pixels[idx] > 140 && buf.pixels[idx + 1] > 150) {
        diagonalArmPixels++;
      }
    }
  }
  assert.ok(diagonalArmPixels >= 10, `Expected shortened diagonal arm in Scene 5, found ${diagonalArmPixels} pixels`);

  let greenStarPixels = 0;
  for (let y = 297; y <= 311; y++) {
    for (let x = 306; x <= 320; x++) {
      const idx = (y * BGI_WIDTH + x) * 4;
      const r = buf.pixels[idx];
      const g = buf.pixels[idx + 1];
      if (g > r && g >= 88) {
        greenStarPixels++;
      }
    }
  }
  assert.ok(greenStarPixels > 20, `Expected glowing green star at hand tip in Scene 5, found ${greenStarPixels} green pixels`);

  // End scene f=60 renders centered yellow "THE END" typography at (236..404, 118..142)
  const endStart = getSceneStartFrame('end');
  renderBgiFrame(buf, endStart + 60);
  let endTextPixels = 0;
  for (let y = 118; y <= 142; y++) {
    for (let x = 236; x <= 404; x++) {
      const idx = (y * BGI_WIDTH + x) * 4;
      if (buf.pixels[idx] > 220 && buf.pixels[idx + 1] > 210 && buf.pixels[idx + 2] < 200) {
        endTextPixels++;
      }
    }
  }
  assert.ok(endTextPixels > 120, `Expected centered yellow THE END typography in Finale, found ${endTextPixels} pixels`);
});
