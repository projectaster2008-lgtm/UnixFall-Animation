import { createContext, useContext } from 'react';
import type { MutableRefObject } from 'react';
import type { ProceduralTextureSet } from '../proceduralTextures';
import type { StorySnapshot } from '../storyChoreography';

export type CameraMode = 'auto' | 'orbit' | 'explore';

export interface ForestStageContextValue {
  textures: ProceduralTextureSet;
  storyRef: MutableRefObject<StorySnapshot>;
  frameRef: MutableRefObject<number>;
  cameraModeRef: MutableRefObject<CameraMode>;
  isSoftwareGl: boolean;
  wasmRevision: number;
}

export const ForestStageContext = createContext<ForestStageContextValue | null>(null);

export function useForestStage(): ForestStageContextValue {
  const ctx = useContext(ForestStageContext);
  if (!ctx) {
    throw new Error('useForestStage must be used inside ForestStageContext.Provider');
  }
  return ctx;
}
