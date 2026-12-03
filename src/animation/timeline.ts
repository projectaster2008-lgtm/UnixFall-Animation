export enum BgiColor {
  BLACK = 0,
  BLUE = 1,
  GREEN = 2,
  CYAN = 3,
  RED = 4,
  MAGENTA = 5,
  BROWN = 6,
  LIGHTGRAY = 7,
  DARKGRAY = 8,
  LIGHTBLUE = 9,
  LIGHTGREEN = 10,
  LIGHTCYAN = 11,
  LIGHTRED = 12,
  LIGHTMAGENTA = 13,
  YELLOW = 14,
  WHITE = 15,
}

export const BGI_PALETTE_RGB: Record<BgiColor, readonly [number, number, number]> = {
  [BgiColor.BLACK]: [0, 0, 0],
  [BgiColor.BLUE]: [20, 32, 78],
  [BgiColor.GREEN]: [32, 92, 88],
  [BgiColor.CYAN]: [56, 124, 152],
  [BgiColor.RED]: [116, 60, 92],
  [BgiColor.MAGENTA]: [96, 76, 138],
  [BgiColor.BROWN]: [64, 58, 78],
  [BgiColor.LIGHTGRAY]: [156, 174, 204],
  [BgiColor.DARKGRAY]: [56, 70, 100],
  [BgiColor.LIGHTBLUE]: [96, 138, 220],
  [BgiColor.LIGHTGREEN]: [106, 178, 156],
  [BgiColor.LIGHTCYAN]: [164, 220, 248],
  [BgiColor.LIGHTRED]: [196, 138, 172],
  [BgiColor.LIGHTMAGENTA]: [178, 160, 236],
  [BgiColor.YELLOW]: [242, 228, 172],
  [BgiColor.WHITE]: [244, 248, 255],
};

export type SceneId =
  | 'scene1'
  | 'scene2'
  | 'scene3'
  | 'scene4'
  | 'scene5'
  | 'scene6'
  | 'end';

export interface SceneDefinition {
  id: SceneId;
  numberLabel: string;
  title: string;
  cFunctionName: string;
  durationFrames: number;
  summary: string;
  bgiTechniques: string;
}

export const BGI_WIDTH = 640;
export const BGI_HEIGHT = 480;
export const BASE_FPS = 24;

export const SCENES: readonly SceneDefinition[] = [
  {
    id: 'scene1',
    numberLabel: 'Scene 1',
    title: 'The Last Falling Star',
    cFunctionName: 'drawScene1',
    durationFrames: 240,
    summary:
      'Out of complete darkness, countless stars shine into view across the cosmos, then slowly fade out one by one until only the last star remains before falling into a silent forest.',
    bgiTechniques: 'Black void opening, fading starlight, lone star descent',
  },
  {
    id: 'scene2',
    numberLabel: 'Scene 2',
    title: 'The Birth of a Ghost',
    cFunctionName: 'drawScene2',
    durationFrames: 180,
    summary:
      'From the fallen star, a celestial spirit takes the form of a boy. As he wanders through the forest, his footsteps bring life to the surroundings. Flowers bloom, plants grow, and darkness turns into light.',
    bgiTechniques: 'fillpoly() spirit cloak, fillellipse(), blooming flora',
  },
  {
    id: 'scene3',
    numberLabel: 'Scene 3',
    title: 'A Companion',
    cFunctionName: 'drawScene3',
    durationFrames: 180,
    summary:
      'The boy encounters another celestial spirit, a girl with a similar appearance but an embodiment of nature. They become companions, exploring the forest together. Their combined energy transforms the once lifeless environment into a vibrant, colorful world.',
    bgiTechniques: 'Dual spirit walk cycle, nature crown, glowing motes',
  },
  {
    id: 'scene4',
    numberLabel: 'Scene 4',
    title: 'The Fading Light',
    cFunctionName: 'drawScene4',
    durationFrames: 220,
    summary:
      'Unnoticed at first, the boy\'s light slowly fades. He is the last surviving member of an ancient, extinct celestial kind, considered defective. The girl notices and whispers, "Are you okay?" He replies sadly, "I\'m running out of time."',
    bgiTechniques: 'Flickering aura palette swap, narrative & dialogue frames',
  },
  {
    id: 'scene5',
    numberLabel: 'Scene 5',
    title: 'The Disappearance',
    cFunctionName: 'drawScene5',
    durationFrames: 240,
    summary:
      'The boy reaches for the girl, but suddenly vanishes into thin air. After he is gone, she stands alone looking up at the fading sky before collapsing onto the forest floor in sparkling tears.',
    bgiTechniques: 'Outstretched reach, upward gaze, reclining grief pose',
  },
  {
    id: 'scene6',
    numberLabel: 'Scene 6',
    title: 'Becoming One With Nature',
    cFunctionName: 'drawScene6',
    durationFrames: 200,
    summary:
      'Suddenly, the girl begins to glow and levitate. Instead of disappearing, she transforms and becomes one with nature. Her energy spreads throughout the forest, bringing life and woodland animals back around her. Though the boy is gone, the world they brought to life remains.',
    bgiTechniques: 'Levitation arc, expanding radial energy rings, woodland life',
  },
  {
    id: 'end',
    numberLabel: 'Finale',
    title: 'The End',
    cFunctionName: 'drawEndScreen',
    durationFrames: 120,
    summary:
      'Though the star faded, the living forest they woke together glows beneath the quiet moonlight — The End.',
    bgiTechniques: 'Moonlit starfield, flourishing trees, centered finale typography',
  },
] as const;

export interface TimelineEntry {
  scene: SceneDefinition;
  startFrame: number;
  endFrame: number;
}

export const TIMELINE: readonly TimelineEntry[] = (() => {
  let cursor = 0;
  return SCENES.map((scene) => {
    const startFrame = cursor;
    const endFrame = cursor + scene.durationFrames;
    cursor = endFrame;
    return { scene, startFrame, endFrame };
  });
})();

export function getTotalFrames(): number {
  const last = TIMELINE[TIMELINE.length - 1];
  return last ? last.endFrame : 0;
}

export function clampFrame(frame: number): number {
  const total = getTotalFrames();
  if (total <= 0) return 0;
  if (!Number.isFinite(frame) || frame < 0) return 0;
  if (frame >= total) return total - 1;
  return Math.floor(frame);
}

export function getTimelineEntryAtFrame(frame: number): TimelineEntry {
  const clamped = clampFrame(frame);
  for (const entry of TIMELINE) {
    if (clamped >= entry.startFrame && clamped < entry.endFrame) {
      return entry;
    }
  }
  return TIMELINE[TIMELINE.length - 1];
}

export function getSceneLocalProgress(frame: number): {
  entry: TimelineEntry;
  localFrame: number;
  progress: number;
} {
  const clamped = clampFrame(frame);
  const entry = getTimelineEntryAtFrame(clamped);
  const localFrame = clamped - entry.startFrame;
  const maxLocal = Math.max(1, entry.scene.durationFrames - 1);
  return {
    entry,
    localFrame,
    progress: Math.min(1, Math.max(0, localFrame / maxLocal)),
  };
}

export function getSceneStartFrame(sceneId: SceneId): number {
  const found = TIMELINE.find((item) => item.scene.id === sceneId);
  return found ? found.startFrame : 0;
}

export function formatTimecode(frame: number, fps: number = BASE_FPS): string {
  const safeFrame = Math.max(0, Math.floor(frame));
  const totalSeconds = safeFrame / fps;
  const mins = Math.floor(totalSeconds / 60);
  const secs = Math.floor(totalSeconds % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
