import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SCENES,
  TIMELINE,
  BGI_PALETTE_RGB,
  BgiColor,
  getTotalFrames,
  clampFrame,
  getTimelineEntryAtFrame,
  getSceneLocalProgress,
  getSceneStartFrame,
  formatTimecode,
} from './timeline';

test('all 7 storyline chapters including Finale are defined with 16 BGI colors', () => {
  assert.equal(SCENES.length, 7);
  assert.equal(SCENES[0].id, 'scene1');
  assert.equal(SCENES[SCENES.length - 1].id, 'end');
  assert.equal(Object.keys(BGI_PALETTE_RGB).length, 16);
  assert.deepEqual(BGI_PALETTE_RGB[BgiColor.YELLOW], [242, 228, 172]);
  assert.deepEqual(BGI_PALETTE_RGB[BgiColor.LIGHTCYAN], [164, 220, 248]);
});

test('timeline frames are contiguous and sum to total frames', () => {
  let expectedStart = 0;
  for (const item of TIMELINE) {
    assert.equal(item.startFrame, expectedStart);
    assert.ok(item.endFrame > item.startFrame);
    expectedStart = item.endFrame;
  }
  assert.equal(getTotalFrames(), expectedStart);
});

test('clampFrame handles negative, NaN, and out-of-range frames', () => {
  const total = getTotalFrames();
  assert.equal(clampFrame(-10), 0);
  assert.equal(clampFrame(Number.NaN), 0);
  assert.equal(clampFrame(total + 500), total - 1);
  assert.equal(clampFrame(42.9), 42);
});

test('getTimelineEntryAtFrame and getSceneStartFrame map scenes accurately', () => {
  const s4Start = getSceneStartFrame('scene4');
  const entry = getTimelineEntryAtFrame(s4Start + 10);
  assert.equal(entry.scene.id, 'scene4');
  assert.equal(entry.scene.title, 'The Fading Light');

  const local = getSceneLocalProgress(s4Start);
  assert.equal(local.localFrame, 0);
  assert.equal(local.progress, 0);
});

test('formatTimecode formats MM:SS cleanly', () => {
  assert.equal(formatTimecode(0, 24), '00:00');
  assert.equal(formatTimecode(24 * 65, 24), '01:05');
});
