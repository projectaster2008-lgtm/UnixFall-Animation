import compactSource from './LASTSTAR_COMPACT.C?raw';
import { LAST_STAR_C_FILENAME, LAST_STAR_C_SOURCE } from './lastStarCSource';

export type CSourceId = 'original' | 'compact';

export interface CSourceSection {
  label: string;
  anchor: string;
}

export interface CSourceDefinition {
  id: CSourceId;
  label: string;
  filename: string;
  source: string;
  description: string;
  sections: readonly CSourceSection[];
}

export const LAST_STAR_C_SOURCES: Record<CSourceId, CSourceDefinition> = {
  original: {
    id: 'original',
    label: 'Original / Full Detail',
    filename: LAST_STAR_C_FILENAME,
    source: LAST_STAR_C_SOURCE,
    description: 'The complete version with detailed scenery and character drawing.',
    sections: [
      { label: 'Frame Buffer', anchor: 'void beginFrame(void)' },
      { label: 'BGI Driver', anchor: 'int findBGIPath(char *path)' },
      { label: 'Moonlight Palette', anchor: 'void initMoonlightPalette(void)' },
      { label: 'World Setup', anchor: 'void initWorldData(void)' },
      { label: 'Scene 1', anchor: 'void drawScene1(void)' },
      { label: 'Scene 2', anchor: 'void drawScene2(void)' },
      { label: 'Scene 3', anchor: 'void drawScene3(void)' },
      { label: 'Scene 4', anchor: 'void drawScene4(void)' },
      { label: 'Scene 5', anchor: 'void drawScene5(void)' },
      { label: 'Scene 6', anchor: 'void drawScene6(void)' },
      { label: 'Final Scene', anchor: 'void drawEndScreen(void)' },
      { label: 'Main', anchor: 'int main(void)' },
    ],
  },
  compact: {
    id: 'compact',
    label: 'Compact / Simplified',
    filename: 'LASTSTAR_COMPACT.C',
    source: compactSource,
    description: 'A shorter edition that shares frame handling and scene playback.',
    sections: [
      { label: 'BGI Driver', anchor: 'int findBGIPath(char *path)' },
      { label: 'Palette', anchor: 'void initializePalette(void)' },
      { label: 'World Setup', anchor: 'void initializeWorld(void)' },
      { label: 'Forest Drawing', anchor: 'void drawForest(int frame, int restored)' },
      { label: 'Boy Character', anchor: 'void drawBoy(int x, int y, int frame, int fading)' },
      { label: 'Girl Character', anchor: 'void drawGirl(int x, int y, int frame, int raised, int nature)' },
      { label: 'Shared Scene Runner', anchor: 'void playScene(int frames, SceneFrame drawFrame)' },
      { label: 'Scene 1', anchor: 'void sceneOne(int frame)' },
      { label: 'Scene 2', anchor: 'void sceneTwo(int frame)' },
      { label: 'Scene 3', anchor: 'void sceneThree(int frame)' },
      { label: 'Scene 4', anchor: 'void sceneFour(int frame)' },
      { label: 'Scene 5', anchor: 'void sceneFive(int frame)' },
      { label: 'Scene 6', anchor: 'void sceneSix(int frame)' },
      { label: 'Final Scene', anchor: 'void sceneSeven(int frame)' },
      { label: 'Main', anchor: 'int main(void)' },
    ],
  },
};
