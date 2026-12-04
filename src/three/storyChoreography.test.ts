import test from 'node:test';
import assert from 'node:assert/strict';
import { getSceneStartFrame, getTotalFrames } from '../animation/timeline';
import {
  HERO_TREES,
  MEADOW_FLOWERS,
  SKY_STARS_3D,
  evaluateStoryAtFrame,
  groundHeightAt,
  isInsidePond,
} from './storyChoreography';

test('world layout places trees outside the pond and flowers on meadow ground', () => {
  assert.equal(HERO_TREES.length, 10);
  for (const tree of HERO_TREES) {
    assert.equal(isInsidePond(tree.x, tree.z, 0.2), false, `${tree.name} must not stand inside pond`);
  }
  for (const flower of MEADOW_FLOWERS) {
    assert.equal(isInsidePond(flower.x, flower.z, 0.1), false);
  }
  assert.ok(SKY_STARS_3D.length >= 120);
  assert.ok(groundHeightAt(0, -2.8) < 0, 'Pond basin should sit slightly below meadow floor');
  assert.ok(groundHeightAt(18, -10) > 0.5, 'Outer terrain perimeter should rise into natural hills');
});

test('Scene 1 star impact transitions smoothly into Scene 2 boy materialization without blackouts or jumps', () => {
  const s2Start = getSceneStartFrame('scene2');
  const endS1 = evaluateStoryAtFrame(s2Start - 1);
  const startS2 = evaluateStoryAtFrame(s2Start);

  assert.equal(endS1.backdropReveal, 1, 'Scene 1 end should leave forest illuminated');
  assert.equal(startS2.backdropReveal, 1, 'Scene 2 start must stay illuminated without black shutter cut');
  assert.ok(Math.abs(endS1.star.x - startS2.star.x) < 0.05);
  assert.ok(Math.abs(endS1.star.z - startS2.star.z) < 0.05);

  const midSpawn = evaluateStoryAtFrame(s2Start + 30);
  assert.equal(midSpawn.boy.visible, true);
  assert.ok(midSpawn.boy.alpha > 0.2 && midSpawn.boy.alpha < 1);
  assert.ok(midSpawn.star.beamStrength > 0.5);
});

test('all subsequent cross-scene boundaries preserve continuous actor positions', () => {
  const s3Start = getSceneStartFrame('scene3');
  const endS2 = evaluateStoryAtFrame(s3Start - 1);
  const startS3 = evaluateStoryAtFrame(s3Start);
  assert.ok(Math.abs(endS2.boy.x - startS3.boy.x) < 0.15);
  assert.ok(Math.abs(endS2.boy.z - startS3.boy.z) < 0.15);

  const s4Start = getSceneStartFrame('scene4');
  const endS3 = evaluateStoryAtFrame(s4Start - 1);
  const startS4 = evaluateStoryAtFrame(s4Start);
  assert.ok(Math.abs(endS3.boy.x - startS4.boy.x) < 0.15);
  assert.ok(Math.abs(endS3.girl.x - startS4.girl.x) < 0.15);

  const s5Start = getSceneStartFrame('scene5');
  const endS4 = evaluateStoryAtFrame(s5Start - 1);
  const startS5 = evaluateStoryAtFrame(s5Start);
  assert.ok(Math.abs(endS4.boy.x - startS5.boy.x) < 0.15);
  assert.ok(Math.abs(endS4.girl.x - startS5.girl.x) < 0.15);

  const s6Start = getSceneStartFrame('scene6');
  const endS5 = evaluateStoryAtFrame(s6Start - 1);
  const startS6 = evaluateStoryAtFrame(s6Start);
  assert.equal(endS5.girl.pose, 'reclining');
  assert.equal(startS6.girl.pose, 'reclining');

  const endFrame = evaluateStoryAtFrame(getTotalFrames() - 1);
  assert.equal(endFrame.sceneId, 'end');
  assert.equal(endFrame.wildlifeProgress, 1);
  assert.equal(endFrame.natureRadiance, 1);
});
