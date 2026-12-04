import { BgiColor } from '../animation/timeline';
import { BgiBuffer } from './BgiBuffer';

// Compact C uses 640x350 VGAMED. The browser keeps the same composition,
// centered in its 640x480 display surface.
const TOP = 65;
const WIDTH = 640;
const HEIGHT = 350;
const HORIZON = 158;
const STAR_COUNT = 72;
const TREE_LAYOUT = [
  [-390, 560, 160, 0], [-300, 440, 135, 1], [-190, 620, 180, 2],
  [-85, 510, 145, 0], [60, 680, 170, 1], [175, 470, 150, 2],
  [300, 610, 185, 0], [410, 540, 140, 1], [-455, 780, 115, 2],
  [-245, 820, 125, 0], [245, 860, 118, 1], [455, 760, 132, 2],
] as const;

export const COMPACT_SCENE_DURATIONS = [240, 180, 180, 220, 240, 200, 120] as const;
export const COMPACT_TOTAL_FRAMES = COMPACT_SCENE_DURATIONS.reduce((sum, value) => sum + value, 0);

const py = (y: number): number => y + TOP;
const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
const wave = (frame: number, speed: number, span: number): number =>
  Math.sin(frame * speed * 0.01) * span;

function noise2(x: number, y: number, seed: number): number {
  let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1442695041);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return (n ^ (n >>> 16)) & 32767;
}

function line(buf: BgiBuffer, x1: number, y1: number, x2: number, y2: number, color: BgiColor): void {
  buf.line(x1, py(y1), x2, py(y2), color);
}

function rect(buf: BgiBuffer, x1: number, y1: number, x2: number, y2: number, color: BgiColor): void {
  buf.bar(x1, py(y1), x2, py(y2), color);
}

function filledCircle(buf: BgiBuffer, x: number, y: number, r: number, color: BgiColor): void {
  buf.fillellipse(x, py(y), Math.max(1, r), Math.max(1, r), color, color);
}

function ellipseFill(
  buf: BgiBuffer, x: number, y: number, rx: number, ry: number,
  fill: BgiColor, edge: BgiColor = fill
): void {
  buf.fillellipse(x, py(y), Math.max(1, rx), Math.max(1, ry), fill, edge);
}

function ellipseLine(buf: BgiBuffer, x: number, y: number, rx: number, ry: number, color: BgiColor): void {
  const steps = Math.max(24, Math.ceil((rx + ry) * 1.5));
  let ox = x + rx;
  let oy = y;
  for (let i = 1; i <= steps; i++) {
    const angle = (i / steps) * Math.PI * 2;
    const nx = x + Math.cos(angle) * rx;
    const ny = y + Math.sin(angle) * ry;
    line(buf, ox, oy, nx, ny, color);
    ox = nx;
    oy = ny;
  }
}

function polygon(buf: BgiBuffer, points: readonly number[], fill: BgiColor, edge: BgiColor): void {
  const shifted = points.map((value, index) => index % 2 === 0 ? value : py(value));
  buf.fillpoly(shifted, fill, edge);
}

function quad(
  buf: BgiBuffer,
  x1: number, y1: number, x2: number, y2: number,
  x3: number, y3: number, x4: number, y4: number,
  fill: BgiColor, edge: BgiColor
): void {
  polygon(buf, [x1, y1, x2, y2, x3, y3, x4, y4], fill, edge);
}

function project3D(wx: number, wy: number, wz: number): { x: number; y: number; scale: number } {
  const z = clamp(wz, 0, 900);
  const scale = 50000 / (500 + z);
  return {
    x: 320 + (wx * scale) / 100,
    y: HORIZON + ((900 - z) * 210) / 1000 - (wy * scale) / 100,
    scale,
  };
}

function star(buf: BgiBuffer, x: number, y: number, size: number, color: BgiColor): void {
  line(buf, x - size, y, x + size, y, color);
  line(buf, x, y - size, x, y + size, color);
  if (size > 2) {
    line(buf, x - size + 2, y - size + 2, x + size - 2, y + size - 2, color);
    line(buf, x - size + 2, y + size - 2, x + size - 2, y - size + 2, color);
  }
  if (size > 4) filledCircle(buf, x, y, 1, BgiColor.WHITE);
}

function particle(buf: BgiBuffer, x: number, y: number, frame: number, color: BgiColor): void {
  star(buf, x, y, 1 + ((Math.floor(frame / 3) % 3)), color);
}

function drawSky(buf: BgiBuffer, frame: number, radiant: boolean): void {
  const sky = [
    BgiColor.BLACK, BgiColor.BLUE, BgiColor.BLUE, BgiColor.DARKGRAY,
    BgiColor.BLUE, BgiColor.DARKGRAY, BgiColor.BLUE, BgiColor.BLACK,
  ];
  sky.forEach((color, band) => {
    const shade = radiant && band > 3 ? (band % 2 ? BgiColor.BLUE : BgiColor.DARKGRAY) : color;
    rect(buf, 0, band * 21, WIDTH - 1, band * 21 + 21, shade);
  });

  for (let i = 0; i < 4; i++) {
    const base = 32 + i * 19;
    let lastX = 0;
    let lastY = base + wave(frame + i * 17, 7, 7);
    for (let x = 8; x <= 632; x += 16) {
      const y = base + wave(frame + x / 3 + i * 21, 5 + i, 8 + i * 2);
      line(buf, lastX, lastY, x, y, radiant
        ? (i % 2 ? BgiColor.LIGHTGREEN : BgiColor.LIGHTCYAN)
        : (i % 2 ? BgiColor.DARKGRAY : BgiColor.BLUE));
      lastX = x;
      lastY = y;
    }
  }

  ellipseLine(buf, 520, 62, 49, 49, radiant ? BgiColor.LIGHTCYAN : BgiColor.DARKGRAY);
  ellipseLine(buf, 520, 62, 42, 42, BgiColor.LIGHTBLUE);
  filledCircle(buf, 520, 62, 34, BgiColor.LIGHTGRAY);
  filledCircle(buf, 532, 54, 30, BgiColor.BLUE);
  ellipseLine(buf, 520, 62, 23, 23, BgiColor.LIGHTCYAN);
  filledCircle(buf, 520, 62, 3, BgiColor.WHITE);

  for (let i = 0; i < STAR_COUNT; i++) {
    const x = 12 + noise2(i * 13, i * 7, 1993) % 616;
    const y = 8 + noise2(i * 19, i * 3, 1993) % 145;
    const size = 1 + i % 3;
    const twinkle = (frame + i * 7) % 24;
    const color = twinkle < 4 ? BgiColor.WHITE : twinkle < 12 ? BgiColor.LIGHTCYAN : BgiColor.LIGHTGRAY;
    if ((i + Math.floor(frame / 7)) % 5 !== 0) star(buf, x, y, size + (twinkle < 3 ? 1 : 0), color);
  }

  if (radiant) {
    for (let i = 0; i < 16; i++) {
      const x = (i * 43 + ((Math.floor(frame / 5) % 20) * (i % 3 + 1))) % 640;
      const y = 110 + (i * 17) % 44;
      star(buf, x, y, 1 + i % 2, i % 2 ? BgiColor.YELLOW : BgiColor.LIGHTCYAN);
    }
  }
}

function drawMountains(buf: BgiBuffer, frame: number, radiant: boolean): void {
  polygon(buf, [
    0, 162, 88, 106 + wave(frame, 3, 2), 170, 146, 260, 112,
    350, 150, 455, 102 + wave(frame + 13, 2, 2), 540, 145, 639, 125,
  ], BgiColor.BLUE, BgiColor.DARKGRAY);
  polygon(buf, [
    0, 174, 130, 135, 235, 166, 365, 128, 480, 170,
    570, 133, 639, 164, 639, 185,
  ], radiant ? BgiColor.GREEN : BgiColor.DARKGRAY, BgiColor.BLUE);
  line(buf, 88, 106, 112, 126, BgiColor.LIGHTGRAY);
  line(buf, 455, 102, 477, 127, BgiColor.LIGHTGRAY);
  for (let i = 0; i < 22; i++) {
    const x = (i * 31 + Math.floor(frame / 3)) % 640;
    const y = 145 + (i * 7) % 25;
    buf.putpixel(x, py(y), radiant ? BgiColor.LIGHTGREEN : BgiColor.DARKGRAY);
  }
}

function drawGround(buf: BgiBuffer, frame: number, restored: boolean): void {
  polygon(buf, [0, 158, 639, 158, 639, 349, 0, 349],
    restored ? BgiColor.GREEN : BgiColor.BLACK,
    restored ? BgiColor.LIGHTGREEN : BgiColor.DARKGRAY);

  for (let i = 0; i < 7; i++) {
    const y = 166 + i * 25;
    line(buf, 0, y, 639, y + i * 2,
      restored ? (i % 2 ? BgiColor.LIGHTGREEN : BgiColor.GREEN)
        : (i % 2 ? BgiColor.DARKGRAY : BgiColor.BLUE));
  }

  quad(buf, 292, 158, 346, 158, 535, 349, 105, 349,
    restored ? BgiColor.BROWN : BgiColor.DARKGRAY,
    restored ? BgiColor.LIGHTRED : BgiColor.DARKGRAY);
  line(buf, 319, 165, 220, 349, restored ? BgiColor.LIGHTRED : BgiColor.BLUE);
  line(buf, 324, 165, 420, 349, restored ? BgiColor.LIGHTRED : BgiColor.BLUE);

  for (let i = 0; i < 15; i++) {
    const z = 880 - i * 40;
    const left = project3D(-420, 0, z);
    const right = project3D(420, 0, z);
    line(buf, left.x, left.y, right.x, right.y,
      restored ? (i % 2 ? BgiColor.LIGHTGREEN : BgiColor.GREEN)
        : (i % 2 ? BgiColor.DARKGRAY : BgiColor.BLUE));
  }

  for (let i = 0; i < 105; i++) {
    const wx = (noise2(i * 13, i * 7, 71) % 820) - 410;
    const z = 70 + noise2(i * 19, i * 3, 13) % 760;
    const point = project3D(wx, 0, z);
    if (point.x > 2 && point.x < 637 && point.y > 164 && point.y < 347) {
      const color = restored
        ? (i % 4 === 0 ? BgiColor.LIGHTGREEN : i % 3 === 0 ? BgiColor.LIGHTCYAN : BgiColor.GREEN)
        : (i % 3 === 0 ? BgiColor.DARKGRAY : BgiColor.BROWN);
      buf.putpixel(point.x, py(point.y), color);
      if (point.scale > 60 && i % 7 === 0) buf.putpixel(point.x + 1, py(point.y + 1), color);
    }
  }

  for (let i = 0; i < 8; i++) {
    const point = project3D((i % 2 ? 1 : -1) * (35 + i * 8), 0, 130 + i * 62);
    if (point.y < 344) {
      ellipseFill(buf, point.x, point.y, 2 + point.scale / 24, 1 + point.scale / 35,
        restored ? BgiColor.DARKGRAY : BgiColor.BROWN,
        restored ? BgiColor.LIGHTGRAY : BgiColor.DARKGRAY);
    }
  }
  void frame;
}

function drawTree(
  buf: BgiBuffer, wx: number, wz: number, height: number,
  kind: number, alive: boolean, frame: number
): void {
  const base = project3D(wx, 0, wz);
  if (base.scale < 28 || base.y > 352 || base.x < -100 || base.x > 740) return;
  const topX = base.x + wave(frame + wx, 2, base.scale / 16);
  const topY = base.y - (height * base.scale) / 100;
  const trunkW = clamp(base.scale / 15, 2, 9);
  const crown = clamp(base.scale / 3, 7, 31);
  const side = kind === 1 ? -1 : 1;

  polygon(buf, [
    base.x - trunkW, base.y, base.x + trunkW, base.y,
    topX + trunkW / 2, topY + crown / 2, topX - trunkW / 2, topY + crown / 2,
  ], BgiColor.BROWN, BgiColor.DARKGRAY);
  line(buf, base.x - trunkW / 2, base.y - 2, topX - trunkW / 3, topY + crown / 2, BgiColor.LIGHTRED);
  line(buf, base.x + trunkW / 2, base.y - 2, topX + trunkW / 3, topY + crown / 2, BgiColor.DARKGRAY);
  line(buf, topX, topY + crown, topX - side * crown, topY + crown * 2, BgiColor.BROWN);
  line(buf, topX, topY + crown * 2, topX + side * crown, topY + crown * 3, BgiColor.BROWN);

  if (alive) {
    if (kind === 2) {
      polygon(buf, [
        topX - crown, topY + crown, topX, topY - crown * 2,
        topX + crown, topY + crown, topX, topY + crown * 2,
      ], BgiColor.LIGHTGREEN, BgiColor.LIGHTGREEN);
    } else {
      filledCircle(buf, topX - crown / 2, topY + crown / 2, crown, BgiColor.GREEN);
      filledCircle(buf, topX + crown / 2, topY + crown / 2, crown, BgiColor.LIGHTGREEN);
      filledCircle(buf, topX, topY - crown / 3, crown, BgiColor.LIGHTGREEN);
      filledCircle(buf, topX - crown / 3, topY + crown / 3, crown / 2, BgiColor.LIGHTCYAN);
      ellipseLine(buf, topX, topY + crown / 3, crown, crown, BgiColor.DARKGRAY);
    }
    line(buf, topX - crown / 2, topY, topX - crown, topY + crown, BgiColor.LIGHTCYAN);
    if (base.scale > 48) {
      buf.putpixel(topX - crown / 2, py(topY + crown), BgiColor.YELLOW);
      buf.putpixel(topX + crown / 2, py(topY + crown / 2), BgiColor.LIGHTGREEN);
    }
  } else {
    line(buf, topX - crown, topY + crown, topX - crown * 2, topY + crown / 2, BgiColor.DARKGRAY);
    line(buf, topX + crown / 2, topY + crown, topX + crown * 2, topY + crown / 3, BgiColor.DARKGRAY);
    line(buf, topX, topY + crown, topX + crown / 3, topY - crown, BgiColor.LIGHTGRAY);
    line(buf, topX - crown / 2, topY + crown / 2, topX - crown * 2, topY - crown / 3, BgiColor.BROWN);
  }
}

function drawFlower(buf: BgiBuffer, wx: number, wz: number, frame: number, color: BgiColor): void {
  const point = project3D(wx, 0, wz);
  if (point.x < 0 || point.x > 639 || point.y < 170 || point.y > 345) return;
  const r = clamp(point.scale / 18, 1, 5);
  line(buf, point.x, point.y, point.x, point.y - r * 3, BgiColor.LIGHTGREEN);
  filledCircle(buf, point.x, point.y - r * 4, r, color);
  filledCircle(buf, point.x - r, point.y - r * 5, r, color);
  filledCircle(buf, point.x + r, point.y - r * 5, r, color);
  filledCircle(buf, point.x, point.y - r * 6, r, BgiColor.LIGHTMAGENTA);
  filledCircle(buf, point.x, point.y - r * 5, 1, BgiColor.YELLOW);
  if ((frame + wx) % 17 < 3) star(buf, point.x + r * 2, point.y - r * 7, 2, BgiColor.WHITE);
}

function drawForest(buf: BgiBuffer, frame: number, restored: boolean, radiant: boolean): void {
  drawSky(buf, frame, radiant);
  drawMountains(buf, frame, radiant);
  drawGround(buf, frame, restored);

  const treeOrder = [10, 9, 8, 11, 4, 2, 6, 0, 7, 3, 5, 1];
  for (const index of treeOrder) {
    const [x, z, height, kind] = TREE_LAYOUT[index];
    drawTree(buf, x, z, height, kind, restored, frame);
  }

  if (restored) {
    for (let i = 0; i < 28; i++) {
      const wx = (noise2(i, 19, 29) % 760) - 380;
      const wz = 170 + noise2(i * 7, 11, 81) % 650;
      const color = i % 4 === 0 ? BgiColor.YELLOW : i % 3 === 0 ? BgiColor.LIGHTMAGENTA : BgiColor.LIGHTCYAN;
      drawFlower(buf, wx, wz, frame, color);
    }
  } else {
    for (let i = 0; i < 30; i++) {
      const wx = (noise2(i, 7, 11) % 760) - 380;
      const wz = 170 + noise2(i * 11, 23, 51) % 650;
      const point = project3D(wx, 0, wz);
      if (point.x > 0 && point.x < 640 && point.y > 165 && point.y < 346) {
        line(buf, point.x, point.y, point.x + point.scale / 35, point.y - point.scale / 25, BgiColor.DARKGRAY);
      }
    }
  }

  for (let i = 0; i < 34; i++) {
    const wx = (noise2(i, 31, 7) % 680) - 340;
    const wz = 120 + noise2(i * 5, 17, 91) % 620;
    const point = project3D(wx + wave(frame + i * 9, 5, 12), 25 + (i % 5) * 9, wz);
    const y = point.y + wave(frame + i * 13, 8, 3);
    if (point.x > 2 && point.x < 638 && y > 10 && y < 344) {
      const color = restored
        ? (i % 2 ? BgiColor.LIGHTCYAN : BgiColor.YELLOW)
        : (i % 2 ? BgiColor.LIGHTBLUE : BgiColor.LIGHTGRAY);
      buf.putpixel(point.x, py(y), color);
      if (point.scale > 55 && i % 4 === 0) filledCircle(buf, point.x, y, 1, color);
    }
  }
}

function lightBeam(buf: BgiBuffer, x: number, top: number, bottom: number, width: number, color: BgiColor, frame: number): void {
  const drift = wave(frame, 4, width / 4);
  polygon(buf, [
    x - width / 5 + drift, top, x + width / 5 + drift, top,
    x + width + drift, bottom, x - width + drift, bottom,
  ], color, color);
  line(buf, x + drift, top, x + width / 2 + drift, bottom, BgiColor.LIGHTCYAN);
}

function boy(buf: BgiBuffer, x: number, y: number, frame: number, fading: boolean, reaching: boolean): void {
  const bob = wave(frame, 9, 3);
  const headY = y - 51 + bob;
  const aura = 28 + frame % 8;
  const alpha = fading ? BgiColor.DARKGRAY : BgiColor.LIGHTCYAN;
  const armLift = reaching ? -20 : wave(frame, 6, 5);

  ellipseLine(buf, x, y + 3, 24, 5, BgiColor.DARKGRAY);
  ellipseLine(buf, x, y - 23, aura + 10, 42 + aura / 2, fading ? BgiColor.DARKGRAY : BgiColor.BLUE);
  ellipseLine(buf, x, y - 23, aura, 34 + aura / 2, fading ? BgiColor.LIGHTGRAY : BgiColor.LIGHTBLUE);
  if (!fading) {
    ellipseLine(buf, x, y - 23, aura - 8, 27 + aura / 2, BgiColor.LIGHTCYAN);
    particle(buf, x - 30, y - 16, frame, BgiColor.LIGHTCYAN);
    particle(buf, x + 29, y - 40, frame + 5, BgiColor.LIGHTBLUE);
  }

  filledCircle(buf, x, headY, 17, fading ? BgiColor.LIGHTGRAY : BgiColor.LIGHTBLUE);
  filledCircle(buf, x - 2, headY - 4, 14, fading ? BgiColor.LIGHTGRAY : BgiColor.WHITE);
  filledCircle(buf, x + 3, headY - 12, 11, fading ? BgiColor.DARKGRAY : BgiColor.LIGHTCYAN);
  filledCircle(buf, x - 6, headY + 1, 2, BgiColor.BLACK);
  filledCircle(buf, x + 5, headY + 1, 2, BgiColor.BLACK);
  line(buf, x - 7, headY - 10, x + 3, headY - 15, fading ? BgiColor.DARKGRAY : BgiColor.WHITE);

  polygon(buf, [
    x - 13, headY + 12, x + 13, headY + 12, x + 20, y - 5,
    x + 9, y - 1 + bob, x, y + 9 + bob, x - 18, y - 3,
  ], alpha, fading ? BgiColor.DARKGRAY : BgiColor.LIGHTBLUE);
  quad(buf, x - 12, headY + 16, x - 1, headY + 13, x - 2, y + 1, x - 17, y - 3,
    fading ? BgiColor.LIGHTGRAY : BgiColor.LIGHTCYAN, fading ? BgiColor.DARKGRAY : BgiColor.WHITE);
  quad(buf, x - 1, headY + 13, x + 12, headY + 15, x + 19, y - 5, x - 2, y + 1,
    fading ? BgiColor.DARKGRAY : BgiColor.LIGHTBLUE, fading ? BgiColor.DARKGRAY : BgiColor.LIGHTCYAN);

  line(buf, x - 10, headY + 18, x - 24, y - 12 + armLift, BgiColor.LIGHTBLUE);
  line(buf, x - 24, y - 12 + armLift, x - 30, y - 7 + armLift, BgiColor.LIGHTCYAN);
  line(buf, x + 10, headY + 18, x + (reaching ? 32 : 23), y - 15 - armLift, BgiColor.LIGHTBLUE);
  line(buf, x + (reaching ? 32 : 23), y - 15 - armLift,
    x + (reaching ? 38 : 28), y - 17 - armLift, BgiColor.LIGHTCYAN);

  if (fading) {
    for (let i = 0; i < 14; i++) {
      const px = x - 24 + (i * 11 + frame * 2) % 50;
      const pyLocal = y - 12 - ((frame * 3 + i * 19) % 85);
      buf.putpixel(px, py(pyLocal), i % 2 ? BgiColor.LIGHTCYAN : BgiColor.WHITE);
    }
  }
}

function girl(
  buf: BgiBuffer, x: number, y: number, frame: number,
  raised: boolean, nature: boolean, kneeling: boolean
): void {
  const bob = nature ? wave(frame, 5, 2) : wave(frame, 8, 1);
  const headY = y - 54 + bob;
  const armY = raised ? y - 58 : kneeling ? y - 2 : y - 15;
  const skirtY = kneeling ? y + 5 : y + 18;

  ellipseLine(buf, x, y + 5, 22, 5, BgiColor.DARKGRAY);
  if (nature) {
    ellipseLine(buf, x, y - 28, 37 + frame % 7, 58, BgiColor.LIGHTGREEN);
    ellipseLine(buf, x, y - 28, 29 + frame % 5, 49, BgiColor.LIGHTCYAN);
  }

  filledCircle(buf, x, headY - 2, 18, nature ? BgiColor.GREEN : BgiColor.BROWN);
  filledCircle(buf, x - 12, headY + 5, 9, nature ? BgiColor.LIGHTGREEN : BgiColor.BROWN);
  filledCircle(buf, x + 12, headY + 5, 9, nature ? BgiColor.LIGHTGREEN : BgiColor.BROWN);
  filledCircle(buf, x, headY + 1, 13, BgiColor.LIGHTRED);
  filledCircle(buf, x - 4, headY, 2, BgiColor.BLACK);
  filledCircle(buf, x + 5, headY, 2, BgiColor.BLACK);
  line(buf, x - 3, headY + 8, x + 4, headY + 8, BgiColor.RED);
  line(buf, x - 9, headY - 13, x + 2, headY - 17, BgiColor.LIGHTRED);

  polygon(buf, [
    x - 10, headY + 14, x + 10, headY + 14,
    x + 24, skirtY, x - 23, skirtY,
  ], nature ? BgiColor.GREEN : BgiColor.MAGENTA, nature ? BgiColor.LIGHTGREEN : BgiColor.LIGHTRED);
  quad(buf, x - 8, headY + 17, x + 2, headY + 17, x + 8, skirtY - 2, x - 13, skirtY - 2,
    nature ? BgiColor.LIGHTGREEN : BgiColor.LIGHTRED,
    nature ? BgiColor.LIGHTCYAN : BgiColor.LIGHTMAGENTA);
  line(buf, x + 10, headY + 20, x + 18, skirtY - 3, nature ? BgiColor.GREEN : BgiColor.RED);

  line(buf, x - 9, headY + 20, x - 19, armY, BgiColor.LIGHTRED);
  line(buf, x - 19, armY, x - 22, armY - 4, BgiColor.LIGHTRED);
  line(buf, x + 9, headY + 20, x + 18, raised ? armY + 8 : armY, BgiColor.LIGHTRED);
  line(buf, x + 18, raised ? armY + 8 : armY, x + 23, raised ? armY + 2 : armY - 2, BgiColor.LIGHTRED);
  if (!kneeling) {
    line(buf, x - 8, skirtY - 1, x - 11, y + 30, BgiColor.BROWN);
    line(buf, x + 8, skirtY - 1, x + 11, y + 30, BgiColor.BROWN);
    line(buf, x - 11, y + 30, x - 2, y + 31, BgiColor.LIGHTRED);
    line(buf, x + 11, y + 30, x + 20, y + 31, BgiColor.LIGHTRED);
  } else {
    line(buf, x - 9, skirtY - 1, x - 25, y + 12, BgiColor.BROWN);
    line(buf, x + 8, skirtY - 1, x + 25, y + 12, BgiColor.BROWN);
  }

  if (nature) {
    line(buf, x - 14, headY - 12, x - 23, headY - 25, BgiColor.LIGHTGREEN);
    line(buf, x, headY - 17, x, headY - 32, BgiColor.LIGHTGREEN);
    line(buf, x + 14, headY - 12, x + 23, headY - 25, BgiColor.LIGHTGREEN);
    star(buf, x, headY - 33, 5, BgiColor.YELLOW);
    particle(buf, x - 28, headY - 20, frame, BgiColor.LIGHTCYAN);
    particle(buf, x + 30, headY - 9, frame + 4, BgiColor.YELLOW);
  }
}

function butterfly(buf: BgiBuffer, x: number, y: number, frame: number, color: BgiColor): void {
  const flap = Math.floor(frame / 3) % 2;
  filledCircle(buf, x - 7, y - flap * 3, 6, color);
  filledCircle(buf, x + 7, y - (1 - flap) * 3, 6, color);
  filledCircle(buf, x, y, 2, BgiColor.YELLOW);
  line(buf, x, y - 2, x - 4, y - 8, BgiColor.LIGHTCYAN);
  line(buf, x, y - 2, x + 4, y - 8, BgiColor.LIGHTCYAN);
  line(buf, x, y - 1, x, y + 7, BgiColor.BROWN);
}

function rabbit(buf: BgiBuffer, x: number, y: number, hop: number): void {
  const yy = y - hop;
  ellipseLine(buf, x, yy, 12, 8, BgiColor.LIGHTGRAY);
  filledCircle(buf, x, yy - 1, 9, BgiColor.LIGHTGRAY);
  filledCircle(buf, x + 9, yy - 8, 7, BgiColor.WHITE);
  filledCircle(buf, x + 6, yy - 20, 3, BgiColor.LIGHTGRAY);
  filledCircle(buf, x + 13, yy - 19, 3, BgiColor.LIGHTGRAY);
  filledCircle(buf, x + 11, yy - 9, 1, BgiColor.BLACK);
  line(buf, x - 8, yy + 6, x - 15, yy + 10, BgiColor.DARKGRAY);
}

function deer(buf: BgiBuffer, x: number, y: number, frame: number): void {
  const step = Math.floor(frame / 8) % 2;
  filledCircle(buf, x, y - 16, 13, BgiColor.BROWN);
  filledCircle(buf, x + 12, y - 29, 8, BgiColor.LIGHTRED);
  filledCircle(buf, x + 18, y - 27, 3, BgiColor.WHITE);
  line(buf, x + 8, y - 36, x + 1, y - 52, BgiColor.BROWN);
  line(buf, x + 1, y - 52, x - 8, y - 58, BgiColor.BROWN);
  line(buf, x + 1, y - 52, x + 9, y - 62, BgiColor.BROWN);
  line(buf, x + 1, y - 52, x + 3, y - 65, BgiColor.BROWN);
  line(buf, x - 4, y - 8, x - 6, y + 8 + step * 2, BgiColor.BROWN);
  line(buf, x + 5, y - 8, x + 8, y + 8 - step * 2, BgiColor.BROWN);
  line(buf, x + 13, y - 8, x + 16, y + 8 + step * 2, BgiColor.BROWN);
  line(buf, x - 12, y - 16, x - 22, y - 23, BgiColor.BROWN);
}

function animals(buf: BgiBuffer, frame: number, finale: boolean): void {
  rabbit(buf, (finale ? 150 : 120) + wave(frame, 4, 5), 292, Math.floor(frame / 5) % 5);
  rabbit(buf, 470 + wave(frame + 13, 5, 4), 306, Math.floor(frame / 6) % 4);
  deer(buf, 535, 300, frame);
  butterfly(buf, 420 + wave(frame, 7, 24), 214 + wave(frame + 8, 5, 9), frame, BgiColor.LIGHTMAGENTA);
  butterfly(buf, 185 + wave(frame + 15, 6, 18), 238, frame + 4, BgiColor.YELLOW);
  if (finale) {
    for (let i = 0; i < 4; i++) {
      const x = (i * 137 + frame * 2) % 620 + 10;
      const y = 90 + i * 18 + wave(frame + i * 9, 8, 6);
      line(buf, x - 8, y, x, y - 5, BgiColor.LIGHTCYAN);
      line(buf, x, y - 5, x + 8, y, BgiColor.LIGHTCYAN);
    }
  }
}

function caption(buf: BgiBuffer, message: string): void {
  rect(buf, 0, 326, WIDTH - 1, HEIGHT - 1, BgiColor.BLACK);
  line(buf, 0, 326, WIDTH - 1, 326, BgiColor.DARKGRAY);
  buf.outtextxy(21, py(337), message, BgiColor.DARKGRAY, 1);
  buf.outtextxy(19, py(335), message, BgiColor.WHITE, 1);
}

function drawStarfall(buf: BgiBuffer, frame: number): void {
  const y = Math.min(258, 20 + frame * 2);
  for (let tail = 1; tail <= 7; tail++) {
    const x = 320 - wave(frame + tail * 4, 5, tail * 2);
    line(buf, x, y - tail * 5, x, y - (tail - 1) * 5,
      tail < 3 ? BgiColor.WHITE : tail < 5 ? BgiColor.YELLOW : BgiColor.LIGHTRED);
  }
  star(buf, 320, y, 9 + frame % 3, BgiColor.YELLOW);
  filledCircle(buf, 320, y, 3, BgiColor.WHITE);
  if (frame > 95) {
    const radius = (frame - 95) * 2;
    ellipseLine(buf, 320, 272, radius, radius / 3 + 1, BgiColor.LIGHTCYAN);
    ellipseLine(buf, 320, 272, radius / 2, radius / 6 + 1, BgiColor.YELLOW);
  }
}

function impact(buf: BgiBuffer, frame: number): void {
  const radius = 12 + frame * 3;
  for (let i = 0; i < 4; i++) {
    const r = radius + i * 15;
    ellipseLine(buf, 320, 274, r, r / 4 + 1, i % 2 ? BgiColor.LIGHTCYAN : BgiColor.YELLOW);
  }
  for (let i = 0; i < 18; i++) {
    const angle = i * Math.PI / 9;
    const x = 320 + Math.cos(angle) * (radius + 18);
    const y = 270 + Math.sin(angle) * ((radius + 18) / 3);
    particle(buf, x, y, frame + i, i % 2 ? BgiColor.WHITE : BgiColor.LIGHTCYAN);
  }
}

function naturePulse(buf: BgiBuffer, frame: number): void {
  const radius = 10 + (frame * 5) % 145;
  const lift = frame < 115 ? frame * 2 / 3 : 76;
  for (let i = 0; i < 5; i++) {
    const r = radius + i * 17;
    ellipseLine(buf, 320, 270 - lift, r, r / 3 + 2, i % 2 ? BgiColor.LIGHTGREEN : BgiColor.LIGHTCYAN);
  }
  for (let i = 0; i < 32; i++) {
    const angle = i * Math.PI / 16;
    const x = 320 + Math.cos(angle) * (radius + 8);
    const y = 270 - lift + Math.sin(angle) * ((radius + 8) / 3);
    particle(buf, x, y, frame + i, i % 2 ? BgiColor.YELLOW : BgiColor.LIGHTGREEN);
  }
}

function sceneOne(buf: BgiBuffer, frame: number): void {
  drawForest(buf, frame, false, false);
  lightBeam(buf, 320, 12, 275, 44, BgiColor.BLUE, frame);
  drawStarfall(buf, frame);
  if (frame > 100) impact(buf, frame - 100);
  caption(buf, frame < 55 ? 'THE LAST STAR  |  One light remains in the endless night.'
    : frame < 150 ? 'It descends through the silent sky...' : 'A forgotten forest receives its final star.');
}

function sceneTwo(buf: BgiBuffer, frame: number): void {
  const size = clamp(8 + Math.floor(frame / 3), 8, 62);
  drawForest(buf, frame, false, false);
  impact(buf, 15 + Math.floor(frame / 2));
  ellipseLine(buf, 320, 260, size + 12, size / 2 + 8, BgiColor.LIGHTCYAN);
  ellipseLine(buf, 320, 260, size, size / 2, BgiColor.YELLOW);
  filledCircle(buf, 320, 260, size / 3, BgiColor.WHITE);
  for (let i = 0; i < 22; i++) {
    const x = 320 + wave(frame + i * 11, 7, 48 + i);
    const y = 260 + wave(frame + i * 17, 5, 38 + i);
    particle(buf, x, y, frame + i, i % 2 ? BgiColor.LIGHTCYAN : BgiColor.YELLOW);
  }
  if (frame > 24) boy(buf, 320, 267, frame, false, false);
  caption(buf, frame < 70 ? 'A shape gathers inside the fallen light...' : 'A little ghost awakens beneath the moon.');
}

function sceneThree(buf: BgiBuffer, frame: number): void {
  const x = 245 + wave(frame, 3, 80);
  drawForest(buf, frame, false, false);
  for (let z = 0; z < 3; z++) lightBeam(buf, 120 + z * 190, 150, 294, 35, BgiColor.DARKGRAY, frame + z * 12);
  animals(buf, frame, false);
  boy(buf, x, 286 + wave(frame, 7, 3), frame, false, false);
  particle(buf, x - 45, 252, frame, BgiColor.LIGHTCYAN);
  particle(buf, x + 43, 224, frame + 7, BgiColor.LIGHTBLUE);
  caption(buf, 'He wanders through a world that has forgotten how to bloom.');
}

function sceneFour(buf: BgiBuffer, frame: number): void {
  const girlX = 470 - frame / 2;
  drawForest(buf, frame, false, false);
  boy(buf, 245, 287, frame, false, true);
  girl(buf, girlX, 290, frame, false, false, false);
  butterfly(buf, 335 + wave(frame, 6, 28), 220, frame, BgiColor.LIGHTMAGENTA);
  lightBeam(buf, 455, 155, 287, 24, BgiColor.BLUE, frame);
  caption(buf, frame < 65 ? 'A second presence enters the moonlit clearing.' : 'GIRL:  Are you okay?');
}

function sceneFive(buf: BgiBuffer, frame: number): void {
  drawForest(buf, frame, false, false);
  if (frame < 145) boy(buf, 260, 287, frame, frame > 42, true);
  girl(buf, 390, 290, frame, false, false, frame > 155);
  if (frame > 50) {
    for (let i = 0; i < 28; i++) {
      const x = 260 + wave(frame + i * 7, 9, 40 + i);
      const y = 260 - ((frame - 50) * 2 + i * 13) % 110;
      particle(buf, x, y, frame + i, i % 2 ? BgiColor.WHITE : BgiColor.LIGHTCYAN);
    }
  }
  caption(buf, frame < 65 ? 'His light begins to fracture into the night.'
    : frame < 150 ? 'BOY:  I\'m running out of time.' : 'She reaches for him, but the light slips away.');
}

function sceneSix(buf: BgiBuffer, frame: number): void {
  const lift = frame < 115 ? frame * 2 / 3 : 76;
  drawForest(buf, frame, frame > 62, true);
  naturePulse(buf, frame);
  lightBeam(buf, 320, 80, 295, 70, frame > 80 ? BgiColor.LIGHTGREEN : BgiColor.LIGHTCYAN, frame);
  girl(buf, 320, 286 - lift, frame, true, frame > 55, false);
  if (frame < 80) boy(buf, 250, 287, frame, true, false);
  if (frame > 85) animals(buf, frame, true);
  caption(buf, frame < 75 ? 'Her grief becomes a pulse of living light.'
    : frame < 145 ? 'Roots awaken. The forest remembers its life.' : 'She becomes part of the world he saved.');
}

function sceneSeven(buf: BgiBuffer, frame: number): void {
  drawForest(buf, frame, true, true);
  lightBeam(buf, 160, 50, 310, 48, BgiColor.LIGHTCYAN, frame);
  lightBeam(buf, 475, 62, 310, 42, BgiColor.LIGHTGREEN, frame + 17);
  animals(buf, frame, true);
  for (let i = 0; i < 14; i++) {
    const x = 25 + (i * 47 + frame) % 590;
    const y = 175 + (i * 19 + Math.floor(frame / 2)) % 135;
    particle(buf, x, y, frame + i, i % 2 ? BgiColor.YELLOW : BgiColor.LIGHTCYAN);
  }
  star(buf, 205, 115, 5, BgiColor.LIGHTCYAN);
  star(buf, 434, 115, 5, BgiColor.YELLOW);
  caption(buf, frame < 65 ? 'The forest breathes again. Life moves beneath the moon.'
    : 'THE END  |  The forest lives on.');
}

export function renderCompactBgiFrame(buf: BgiBuffer, frame: number): void {
  const safeFrame = Number.isFinite(frame)
    ? clamp(Math.floor(frame), 0, COMPACT_TOTAL_FRAMES - 1)
    : 0;
  buf.cleardevice(BgiColor.BLACK);

  let local = safeFrame;
  if (local < COMPACT_SCENE_DURATIONS[0]) return sceneOne(buf, local);
  local -= COMPACT_SCENE_DURATIONS[0];
  if (local < COMPACT_SCENE_DURATIONS[1]) return sceneTwo(buf, local);
  local -= COMPACT_SCENE_DURATIONS[1];
  if (local < COMPACT_SCENE_DURATIONS[2]) return sceneThree(buf, local);
  local -= COMPACT_SCENE_DURATIONS[2];
  if (local < COMPACT_SCENE_DURATIONS[3]) return sceneFour(buf, local);
  local -= COMPACT_SCENE_DURATIONS[3];
  if (local < COMPACT_SCENE_DURATIONS[4]) return sceneFive(buf, local);
  local -= COMPACT_SCENE_DURATIONS[4];
  if (local < COMPACT_SCENE_DURATIONS[5]) return sceneSix(buf, local);
  local -= COMPACT_SCENE_DURATIONS[5];
  sceneSeven(buf, local);
}
