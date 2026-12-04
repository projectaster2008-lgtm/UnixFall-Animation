import test from 'node:test';
import assert from 'node:assert/strict';
import { getCinematicSceneState } from './sceneProgress';

test('cinematic scene state follows every shared timeline segment', () => {
  const first = getCinematicSceneState(0);
  assert.equal(first.entry.scene.id, 'scene1');
  assert.equal(first.progress, 0);

  const sceneTwo = getCinematicSceneState(240);
  assert.equal(sceneTwo.entry.scene.id, 'scene2');
  assert.equal(sceneTwo.progress, 0);

  const finale = getCinematicSceneState(1260);
  assert.equal(finale.entry.scene.id, 'end');
  assert.equal(finale.progress, 0);
});

test('cinematic scene state clamps invalid and out-of-range frames', () => {
  assert.equal(getCinematicSceneState(-20).entry.scene.id, 'scene1');
  assert.equal(getCinematicSceneState(Number.NaN).entry.scene.id, 'scene1');
  assert.equal(getCinematicSceneState(99999).entry.scene.id, 'end');
});
