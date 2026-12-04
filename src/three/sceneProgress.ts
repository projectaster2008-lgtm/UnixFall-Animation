import { getSceneLocalProgress } from '../animation/timeline';

export function getCinematicSceneState(frame: number) {
  return getSceneLocalProgress(frame);
}
