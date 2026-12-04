import compactSource from './LASTSTAR_COMPACT.C?raw';
import compressedSource from './LASTMIN.C?raw';
import { LAST_STAR_C_FILENAME, LAST_STAR_C_SOURCE } from './lastStarCSource';

export type CSourceId = 'original' | 'compact' | 'compressed';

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
    label: 'Compact / Cinematic 3D',
    filename: 'LASTSTAR_COMPACT.C',
    source: compactSource,
    description: 'The showcase pseudo-3D BGI edition, with parallax mist, procedural ground detail, exposed roots, faceted spirit characters, layered costume design and a living-world finale.',
    sections: [
      { label: 'BGI Driver', anchor: 'int findBGIPath(char *path)' },
      { label: 'Moonlight Palette', anchor: 'void initializePalette(void)' },
      { label: '3D Projection', anchor: 'void project3D(int wx, int wy, int wz' },
      { label: 'World & Starfield', anchor: 'void initializeWorld(void)' },
      { label: 'Sky & Mountains', anchor: 'void drawMountains(int frame, int radiant)' },
      { label: 'Textured Ground', anchor: 'void drawGroundPlane(int frame, int restored)' },
      { label: 'Reflective Water', anchor: 'void drawWaterStream(int frame, int restored)' },
      { label: 'Atmospheric Mist', anchor: 'void drawAtmosphericMist(int frame, int restored)' },
      { label: 'Ground Relics & Fungi', anchor: 'void drawGroundRelics(int frame, int restored)' },
      { label: '3D Ferns & Undergrowth', anchor: 'void drawFern3D(int wx, int wz, int frame, int restored)' },
      { label: 'Exposed Tree Roots', anchor: 'void drawTreeRoots(int x, int y, int scale, int kind, int restored)' },
      { label: 'Depth-Layered Trees', anchor: 'void drawTree3D(' },
      { label: 'Foreground Canopy', anchor: 'void drawForegroundCanopy(int frame, int restored)' },
      { label: 'Forest Renderer', anchor: 'void drawForest(int frame, int restored, int radiant)' },
      { label: 'Atmospheric Light', anchor: 'void drawLightBeam(int x, int top, int bottom, int width, int color, int frame)' },
      { label: 'Boy Spirit', anchor: 'void drawBoy(int x, int y, int frame, int fading, int reaching)' },
      { label: 'Girl Spirit', anchor: 'void drawGirl(int x, int y, int frame, int raised, int nature, int kneeling)' },
      { label: 'Perspective Boy', anchor: 'void drawBoyPerspective(int wx, int wz, int frame, int fading, int reaching)' },
      { label: 'Perspective Girl', anchor: 'void drawGirlPerspective(int wx, int wz, int frame, int raised, int nature, int kneeling)' },
      { label: 'Energy & Particles', anchor: 'void drawNaturePulse(int frame)' },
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
  compressed: {
    id: 'compressed',
    label: 'Compressed Original / Reusable',
    filename: 'LASTMIN.C',
    source: compressedSource,
    description: 'Exact Original output compressed with reusable primitives, data tables, and a shared scene runner.',
    sections: [
      { label: 'Reusable Primitives', anchor: 'static int fitR(int r)' },
      { label: 'BGI Driver', anchor: 'static int findBGI(char *out)' },
      { label: 'Palette & World', anchor: 'static void initWorld(void)' },
      { label: 'Shared Backdrop', anchor: 'static void drawBackdrop(int f, int rad, int sn, int sm)' },
      { label: 'Boy Spirit', anchor: 'static void drawBoy(int x, int y, int al, int reach, int walk, int seed)' },
      { label: 'Girl Spirit', anchor: 'static void drawGirl(int x, int y, int gl, int pose, int lift, int walk, int out)' },
      { label: 'Data Subtitles', anchor: 'static void drawCues(int f, const Cue *c, int n)' },
      { label: 'Shared Scene Runner', anchor: 'static void runScene(int dur, int ms, int skipIn, SceneFn fn)' },
      { label: 'Scene 1', anchor: 'static void s1(int f, int d)' },
      { label: 'Scene 2', anchor: 'static void s2(int f, int d)' },
      { label: 'Scene 3', anchor: 'static void s3(int f, int d)' },
      { label: 'Scene 4', anchor: 'static void s4(int f, int d)' },
      { label: 'Scene 5', anchor: 'static void s5(int f, int d)' },
      { label: 'Scene 6', anchor: 'static void s6(int f, int d)' },
      { label: 'Final Scene', anchor: 'static void sEnd(int f, int d)' },
      { label: 'Main', anchor: 'int main(void)' },
    ],
  },
};
