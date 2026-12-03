import { BgiColor } from '../animation/timeline';
import { BgiBuffer } from './BgiBuffer';

// The C program draws in 640x350 VGAMED. The browser stage is 640x480,
// so this renderer centers the C composition vertically without stretching it.
const VIEW_TOP = 65;
const VIEW_WIDTH = 640;
const VIEW_HEIGHT = 350;
const GROUND_Y = 270;

export const COMPACT_SCENE_DURATIONS = [240, 180, 180, 220, 240, 200, 120] as const;
export const COMPACT_TOTAL_FRAMES = COMPACT_SCENE_DURATIONS.reduce((sum, frames) => sum + frames, 0);

const COLORS = [
  BgiColor.LIGHTGREEN,
  BgiColor.LIGHTMAGENTA,
  BgiColor.LIGHTCYAN,
  BgiColor.YELLOW,
  BgiColor.LIGHTRED,
] as const;

function py(y: number): number {
  return y + VIEW_TOP;
}

function line(
  buf: BgiBuffer,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: BgiColor
): void {
  buf.line(x1, py(y1), x2, py(y2), color);
}

function bar(
  buf: BgiBuffer,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: BgiColor
): void {
  buf.bar(x1, py(y1), x2, py(y2), color);
}

function ellipse(
  buf: BgiBuffer,
  x: number,
  y: number,
  rx: number,
  ry: number,
  color: BgiColor,
  startAngle: number = 0,
  endAngle: number = 360
): void {
  const steps = Math.max(24, Math.ceil((rx + ry) * 1.6));
  let previousX = x + Math.cos((startAngle * Math.PI) / 180) * rx;
  let previousY = y - Math.sin((startAngle * Math.PI) / 180) * ry;

  for (let i = 1; i <= steps; i++) {
    const angle = (startAngle + ((endAngle - startAngle) * i) / steps) * Math.PI / 180;
    const nextX = x + Math.cos(angle) * rx;
    const nextY = y - Math.sin(angle) * ry;
    line(buf, previousX, previousY, nextX, nextY, color);
    previousX = nextX;
    previousY = nextY;
  }
}

function filledEllipse(
  buf: BgiBuffer,
  x: number,
  y: number,
  rx: number,
  ry: number,
  fill: BgiColor,
  border: BgiColor = fill
): void {
  buf.fillellipse(x, py(y), rx, ry, fill, border);
}

function polygon(
  buf: BgiBuffer,
  points: readonly number[],
  fill: BgiColor,
  border: BgiColor
): void {
  const shifted = points.map((value, index) => index % 2 === 0 ? value : py(value));
  buf.fillpoly(shifted, fill, border);
}

function caption(buf: BgiBuffer, message: string): void {
  buf.outtextxy(18, py(334), message, BgiColor.WHITE, 1);
}

function drawStar(buf: BgiBuffer, x: number, y: number, size: number, color: BgiColor): void {
  line(buf, x - size, y, x + size, y, color);
  line(buf, x, y - size, x, y + size, color);
  if (size > 2) {
    line(buf, x - size + 2, y - size + 2, x + size - 2, y + size - 2, color);
    line(buf, x - size + 2, y + size - 2, x + size - 2, y - size + 2, color);
  }
}

function drawSparkle(buf: BgiBuffer, x: number, y: number, frame: number, color: BgiColor): void {
  drawStar(buf, x, y, 2 + frame % 5, color);
}

function drawSky(buf: BgiBuffer, frame: number): void {
  bar(buf, 0, 0, VIEW_WIDTH - 1, GROUND_Y, BgiColor.BLUE);

  // The C source stores a deterministic star field and twinkles it over time.
  for (let i = 0; i < 48; i++) {
    const x = 8 + ((i * 137 + 19) % (VIEW_WIDTH - 16));
    const y = 8 + ((i * 71 + 31) % 166);
    const size = 1 + (i % 3);
    if ((i + Math.floor(frame / 5)) % 4 !== 0) {
      drawStar(buf, x, y, size, BgiColor.LIGHTGRAY);
    }
  }

  ellipse(buf, 505, 56, 34, 34, BgiColor.LIGHTBLUE);
  filledEllipse(buf, 505, 56, 25, 25, BgiColor.LIGHTGRAY);
  filledEllipse(buf, 516, 47, 22, 23, BgiColor.BLUE);
  ellipse(buf, 120, 190, 100, 18, BgiColor.DARKGRAY);
  ellipse(buf, 420, 205, 145, 21, BgiColor.DARKGRAY);
}

function drawTree(buf: BgiBuffer, x: number, y: number, scale: number, alive: boolean): void {
  line(buf, x, y, x - 3 * scale, y - 35 * scale, BgiColor.BROWN);
  line(buf, x - 3 * scale, y - 35 * scale, x - 17 * scale, y - 51 * scale, BgiColor.BROWN);
  line(buf, x - 2 * scale, y - 29 * scale, x + 13 * scale, y - 47 * scale, BgiColor.BROWN);
  line(buf, x - 9 * scale, y - 43 * scale, x - 22 * scale, y - 52 * scale, BgiColor.BROWN);

  if (alive) {
    filledEllipse(buf, x - 16 * scale, y - 51 * scale, 15 * scale, 12 * scale, BgiColor.GREEN);
    filledEllipse(buf, x + 12 * scale, y - 48 * scale, 16 * scale, 13 * scale, BgiColor.GREEN);
    filledEllipse(buf, x - 2 * scale, y - 66 * scale, 19 * scale, 16 * scale, BgiColor.GREEN);
    filledEllipse(buf, x - 4 * scale, y - 58 * scale, 11 * scale, 8 * scale, BgiColor.LIGHTGREEN);
  } else {
    line(buf, x - 18 * scale, y - 54 * scale, x - 24 * scale, y - 61 * scale, BgiColor.DARKGRAY);
    line(buf, x + 10 * scale, y - 49 * scale, x + 20 * scale, y - 57 * scale, BgiColor.DARKGRAY);
    line(buf, x - 3 * scale, y - 39 * scale, x + 3 * scale, y - 72 * scale, BgiColor.DARKGRAY);
  }
}

function drawFlower(buf: BgiBuffer, x: number, y: number, color: BgiColor): void {
  line(buf, x, y + 5, x, y + 15, BgiColor.LIGHTGREEN);
  filledEllipse(buf, x, y - 5, 3, 5, color);
  filledEllipse(buf, x + 5, y, 5, 3, color);
  filledEllipse(buf, x, y + 5, 3, 5, color);
  filledEllipse(buf, x - 5, y, 5, 3, color);
  filledEllipse(buf, x, y, 2, 2, BgiColor.YELLOW);
}

function drawForest(buf: BgiBuffer, frame: number, restored: boolean): void {
  drawSky(buf, frame);
  bar(buf, 0, 210, VIEW_WIDTH - 1, GROUND_Y, BgiColor.DARKGRAY);
  line(buf, 0, 242, 640, 224, BgiColor.BLUE);
  line(buf, 0, 257, 640, 242, BgiColor.BLUE);
  bar(buf, 0, GROUND_Y, VIEW_WIDTH - 1, VIEW_HEIGHT - 1, restored ? BgiColor.GREEN : BgiColor.BLACK);

  drawTree(buf, 65, 278, 2, restored);
  drawTree(buf, 176, 265, 1, restored);
  drawTree(buf, 285, 278, 1, restored);
  drawTree(buf, 470, 270, 1, restored);
  drawTree(buf, 575, 280, 2, restored);

  if (restored) {
    for (let i = 0; i < COLORS.length; i++) {
      drawFlower(buf, 35 + i * 108, 311 + (i % 2) * 10, COLORS[i]);
    }
  } else {
    for (let i = 0; i < 9; i++) {
      line(buf, 18 + i * 74, 306, 22 + i * 74, 296 - (i % 3) * 4, BgiColor.DARKGRAY);
    }
  }

  for (let i = 0; i < 15; i++) {
    line(buf, i * 45, 330, i * 45 + 4, 320 - (i % 4) * 3, restored ? BgiColor.LIGHTGREEN : BgiColor.DARKGRAY);
  }
}

function drawButterfly(buf: BgiBuffer, x: number, y: number, frame: number): void {
  const lift = frame % 2;
  filledEllipse(buf, x - 7, y - lift, 7, 5 + lift, BgiColor.LIGHTMAGENTA);
  filledEllipse(buf, x + 7, y - (1 - lift), 7, 5 + (1 - lift), BgiColor.LIGHTMAGENTA);
  line(buf, x, y - 5, x, y + 6, BgiColor.YELLOW);
  line(buf, x, y - 4, x - 4, y - 9, BgiColor.YELLOW);
  line(buf, x, y - 4, x + 4, y - 9, BgiColor.YELLOW);
}

function drawBird(buf: BgiBuffer, x: number, y: number): void {
  line(buf, x - 8, y, x, y - 5, BgiColor.LIGHTGRAY);
  line(buf, x, y - 5, x + 8, y, BgiColor.LIGHTGRAY);
  line(buf, x + 8, y, x + 15, y - 4, BgiColor.LIGHTGRAY);
  line(buf, x + 15, y - 4, x + 21, y, BgiColor.LIGHTGRAY);
}

function drawRabbit(buf: BgiBuffer, x: number, y: number): void {
  filledEllipse(buf, x, y, 12, 8, BgiColor.LIGHTGRAY);
  filledEllipse(buf, x + 9, y - 8, 7, 7, BgiColor.LIGHTGRAY);
  filledEllipse(buf, x + 5, y - 20, 3, 11, BgiColor.LIGHTGRAY);
  filledEllipse(buf, x + 13, y - 20, 3, 10, BgiColor.LIGHTGRAY);
  buf.putpixel(x + 11, py(y - 9), BgiColor.BLACK);
}

function drawAnimals(buf: BgiBuffer, frame: number): void {
  drawRabbit(buf, 105, 285);
  drawBird(buf, 180 + frame % 100, 105);
  drawButterfly(buf, 455 - frame % 120, 210 + Math.floor(frame / 8) % 12, frame);
}

function drawBoy(buf: BgiBuffer, x: number, y: number, frame: number, fading: boolean): void {
  const wave = Math.floor(frame / 4) % 7 - 3;
  const bodyColor = fading ? BgiColor.LIGHTGRAY : BgiColor.LIGHTCYAN;

  ellipse(buf, x, y - 24, 31, 47, fading ? BgiColor.DARKGRAY : BgiColor.LIGHTBLUE);
  ellipse(buf, x, y - 24, 37, 53, BgiColor.LIGHTBLUE);
  filledEllipse(buf, x, y - 48, 18, 18, bodyColor);

  polygon(buf, [
    x - 18, y - 35,
    x + 18, y - 35,
    x + 16, y + 11,
    x + 7, y + 5 + wave,
    x - 2, y + 13,
    x - 18, y + 6,
  ], bodyColor, bodyColor);

  line(buf, x - 12, y - 20, x - 25, y - 9 + wave, BgiColor.LIGHTBLUE);
  line(buf, x + 12, y - 20, x + 27, y - 12 - wave, BgiColor.LIGHTBLUE);
  filledEllipse(buf, x - 7, y - 51, 2, 3, BgiColor.BLACK);
  filledEllipse(buf, x + 7, y - 51, 2, 3, BgiColor.BLACK);

  if (!fading) {
    drawSparkle(buf, x - 28, y - 2, frame, BgiColor.LIGHTCYAN);
    drawSparkle(buf, x + 31, y - 34, frame + 2, BgiColor.LIGHTBLUE);
  }
}

function drawGirl(
  buf: BgiBuffer,
  x: number,
  y: number,
  frame: number,
  raised: boolean,
  nature: boolean
): void {
  const armY = raised ? y - 45 : y - 12;
  const hair = nature ? BgiColor.LIGHTGREEN : BgiColor.BROWN;

  filledEllipse(buf, x, y - 47, 18, 19, hair);
  filledEllipse(buf, x - 13, y - 35, 8, 18, hair);
  filledEllipse(buf, x + 13, y - 35, 8, 18, hair);
  filledEllipse(buf, x, y - 45, 12, 13, BgiColor.LIGHTRED);
  buf.putpixel(x - 4, py(y - 47), BgiColor.BLACK);
  buf.putpixel(x + 4, py(y - 47), BgiColor.BLACK);
  ellipse(buf, x, y - 40, 4, 4, BgiColor.LIGHTRED, 205, 335);

  polygon(buf, [
    x - 8, y - 29,
    x + 8, y - 29,
    x + 22, y + 12,
    x - 22, y + 12,
  ], nature ? BgiColor.GREEN : BgiColor.MAGENTA, nature ? BgiColor.GREEN : BgiColor.MAGENTA);

  line(buf, x - 8, y - 25, x - 17, armY, BgiColor.LIGHTRED);
  line(buf, x + 8, y - 25, x + 17, armY, BgiColor.LIGHTRED);
  line(buf, x - 7, y + 12, x - 10, y + 23, BgiColor.LIGHTRED);
  line(buf, x + 7, y + 12, x + 10, y + 23, BgiColor.LIGHTRED);

  if (nature) {
    line(buf, x - 15, y - 63, x - 22, y - 74, BgiColor.LIGHTGREEN);
    line(buf, x, y - 65, x, y - 79, BgiColor.LIGHTGREEN);
    line(buf, x + 15, y - 63, x + 22, y - 74, BgiColor.LIGHTGREEN);
    drawStar(buf, x, y - 76, 4, BgiColor.YELLOW);
  }

  if (frame % 16 < 8) {
    drawSparkle(buf, x + 24, y - 30, frame, BgiColor.LIGHTGREEN);
  }
}

function drawGreenWave(buf: BgiBuffer, frame: number): void {
  const radius = 18 + frame % 44;
  ellipse(buf, 320, 247, radius, radius / 3, BgiColor.LIGHTGREEN);
  ellipse(buf, 320, 247, radius + 18, radius / 3 + 8, BgiColor.LIGHTGREEN);
  drawSparkle(buf, 320 - radius, 247, frame, BgiColor.LIGHTGREEN);
  drawSparkle(buf, 320 + radius, 247, frame + 3, BgiColor.LIGHTCYAN);
}

function drawSceneOne(buf: BgiBuffer, frame: number): void {
  let starY = Math.min(260, 25 + frame * 2);
  const glow = 18 + frame % 26;
  drawForest(buf, frame, false);
  starY = Math.max(25, starY);
  line(buf, 320, starY - 23, 320, starY - 3, BgiColor.YELLOW);
  line(buf, 316, starY - 15, 324, starY - 2, BgiColor.YELLOW);
  drawStar(buf, 320, starY, 8, BgiColor.YELLOW);

  if (frame > 112) {
    ellipse(buf, 320, 272, glow, glow / 3, BgiColor.LIGHTCYAN);
    drawSparkle(buf, 320, 263, frame, BgiColor.WHITE);
  }
  caption(buf, frame < 30 ? 'One last light remains...' : 'It falls into the sleeping forest.');
}

function drawSceneTwo(buf: BgiBuffer, frame: number): void {
  const size = Math.min(45, 10 + Math.floor(frame / 5));
  drawForest(buf, frame, false);
  ellipse(buf, 320, 260, size, size / 2, BgiColor.YELLOW);
  drawSparkle(buf, 320 - size, 250, frame, BgiColor.LIGHTCYAN);
  drawSparkle(buf, 320 + size, 260, frame + 3, BgiColor.YELLOW);
  if (frame > 12) drawBoy(buf, 320, 260, frame, false);
  caption(buf, 'A small spirit wakes inside the light.');
}

function drawSceneThree(buf: BgiBuffer, frame: number): void {
  const x = 230 + Math.floor(frame / 3) % 150;
  drawForest(buf, frame, false);
  drawAnimals(buf, frame);
  drawBoy(buf, x, 254 - Math.floor(frame / 5) % 7, frame, false);
  caption(buf, 'He wanders, searching for a place to belong.');
}

function drawSceneFour(buf: BgiBuffer, frame: number): void {
  const girlX = Math.max(365, 445 - Math.floor(frame / 3));
  drawForest(buf, frame, false);
  drawBoy(buf, 245, 255, frame, false);
  drawGirl(buf, girlX, 259, frame, false, false);
  drawButterfly(buf, 320 + frame % 70, 205, frame);
  caption(buf, frame < 55 ? 'A quiet light appears among the trees.' : '"Are you okay?"');
}

function drawSceneFive(buf: BgiBuffer, frame: number): void {
  drawForest(buf, frame, false);
  drawBoy(buf, 258, 255, frame, frame > 45);
  drawGirl(buf, 375, 259, frame, false, false);
  drawSparkle(buf, 250, 185 - Math.floor(frame / 4), frame, BgiColor.LIGHTGRAY);
  drawSparkle(buf, 270, 176 - Math.floor(frame / 5), frame + 2, BgiColor.LIGHTBLUE);
  caption(buf, '"I\'m running out of time."');
}

function drawSceneSix(buf: BgiBuffer, frame: number): void {
  drawForest(buf, frame, frame > 78);
  drawGreenWave(buf, frame);
  drawGirl(buf, 320, 260, frame, true, frame > 60);
  if (frame < 80) drawBoy(buf, 255, 255, frame, true);
  caption(buf, 'Her tears awaken the sleeping roots.');
}

function drawSceneSeven(buf: BgiBuffer, frame: number): void {
  drawForest(buf, frame, true);
  drawGirl(buf, 320, 260, frame, false, true);
  drawAnimals(buf, frame);
  drawSparkle(buf, 320, 170, frame, BgiColor.YELLOW);
  caption(buf, frame < 75 ? 'Life returns to the forest.' : 'THE END');
}

export function renderCompactBgiFrame(buf: BgiBuffer, frame: number): void {
  const safeFrame = Number.isFinite(frame)
    ? Math.max(0, Math.min(COMPACT_TOTAL_FRAMES - 1, Math.floor(frame)))
    : 0;

  buf.cleardevice(BgiColor.BLACK);

  let localFrame = safeFrame;
  if (localFrame < COMPACT_SCENE_DURATIONS[0]) {
    drawSceneOne(buf, localFrame);
    return;
  }
  localFrame -= COMPACT_SCENE_DURATIONS[0];

  if (localFrame < COMPACT_SCENE_DURATIONS[1]) {
    drawSceneTwo(buf, localFrame);
    return;
  }
  localFrame -= COMPACT_SCENE_DURATIONS[1];

  if (localFrame < COMPACT_SCENE_DURATIONS[2]) {
    drawSceneThree(buf, localFrame);
    return;
  }
  localFrame -= COMPACT_SCENE_DURATIONS[2];

  if (localFrame < COMPACT_SCENE_DURATIONS[3]) {
    drawSceneFour(buf, localFrame);
    return;
  }
  localFrame -= COMPACT_SCENE_DURATIONS[3];

  if (localFrame < COMPACT_SCENE_DURATIONS[4]) {
    drawSceneFive(buf, localFrame);
    return;
  }
  localFrame -= COMPACT_SCENE_DURATIONS[4];

  if (localFrame < COMPACT_SCENE_DURATIONS[5]) {
    drawSceneSix(buf, localFrame);
    return;
  }
  localFrame -= COMPACT_SCENE_DURATIONS[5];
  drawSceneSeven(buf, localFrame);
}
