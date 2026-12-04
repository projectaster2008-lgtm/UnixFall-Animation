import { BgiColor, getSceneLocalProgress } from '../animation/timeline';
import { BgiBuffer, BgiFillPattern } from './BgiBuffer';

const GROUND_Y = 360;
const STAR_COUNT = 112;

interface StarSpec {
  x: number;
  y: number;
  cosmicY: number;
  wx: number;
  wy: number;
  wz: number;
  appearFrame: number;
  dieFrame: number;
  bright: boolean;
}

interface TreeSpec {
  x: number;
  height: number;
  lean: number;
}

type GirlPose = 'standing' | 'lookingUp' | 'lying';

const STARS: readonly StarSpec[] = (() => {
  const list: StarSpec[] = [];
  let seed = 1993;
  const nextRand = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed;
  };
  for (let i = 0; i < STAR_COUNT; i++) {
    list.push({
      x: 18 + (nextRand() % 604),
      y: 18 + (nextRand() % 210),
      cosmicY: 36 + (nextRand() % 310),
      wx: -420 + (nextRand() % 840),
      wy: -230 + (nextRand() % 330),
      wz: 160 + (nextRand() % 680),
      appearFrame: 22 + ((i * 7) % 48),
      dieFrame: 86 + ((i * 13) % 66),
      bright: i % 3 === 0,
    });
  }
  list[0] = {
    x: 320,
    y: 148,
    cosmicY: 148,
    wx: 0,
    wy: -24,
    wz: 360,
    appearFrame: 24,
    dieFrame: 9999,
    bright: true,
  };
  return list;
})();

const TREES: readonly TreeSpec[] = [
  { x: 46, height: 148, lean: -10 },
  { x: 108, height: 184, lean: 12 },
  { x: 178, height: 132, lean: -8 },
  { x: 244, height: 164, lean: 10 },
  { x: 396, height: 168, lean: -12 },
  { x: 462, height: 140, lean: 9 },
  { x: 522, height: 186, lean: -10 },
  { x: 590, height: 150, lean: 11 },
  { x: 76, height: 108, lean: 6 },
  { x: 558, height: 118, lean: -7 },
];

const BAYER_4X4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5] as const;

function proj3D(
  wx: number,
  wy: number,
  wz: number,
  camZ: number
): { sx: number; sy: number; scale: number } | null {
  const dz = wz - camZ;
  if (dz < 24) return null;
  const scale = 280 / dz;
  const sx = 320 + Math.trunc(wx * scale);
  const sy = 178 + Math.trunc((wy + 36) * scale);
  if (sx < 2 || sx >= 638 || sy < 2 || sy >= 478) return null;
  return { sx, sy, scale };
}

function drawBayerRect(
  buf: BgiBuffer,
  left: number,
  top: number,
  right: number,
  bottom: number,
  c1: BgiColor,
  c2: BgiColor,
  level: number,
  step: number
): void {
  const l = Math.max(0, left);
  const t = Math.max(0, top);
  const r = Math.min(639, right);
  const b = Math.min(479, bottom);
  for (let y = t; y <= b; y += step) {
    for (let x = l; x <= r; x += step) {
      const idx = ((y & 3) << 2) + (x & 3);
      buf.putpixel(x, y, BAYER_4X4[idx] < level ? c1 : c2);
    }
  }
}

function drawStarCross(buf: BgiBuffer, x: number, y: number, r: number, col: BgiColor): void {
  buf.line(x - r, y, x + r, y, col);
  buf.line(x, y - r, x, y + r, col);
}

function drawMountainLayer(buf: BgiBuffer, radiant: boolean): void {
  const mtnFar = [
    0, GROUND_Y, 54, 248, 132, 294, 218, 224, 308, 286,
    396, 232, 492, 282, 578, 244, 639, GROUND_Y,
  ];
  const mtnMid = [
    0, GROUND_Y, 108, 284, 206, 316, 308, 262, 418, 310, 524, 272, 639, GROUND_Y,
  ];

  buf.fillpoly(mtnFar, BgiColor.BLACK, BgiColor.DARKGRAY);
  buf.fillpoly(mtnFar, BgiColor.BLUE, BgiColor.DARKGRAY, BgiFillPattern.CLOSE_DOT_FILL);
  buf.fillpoly(mtnMid, BgiColor.BLACK, radiant ? BgiColor.CYAN : BgiColor.DARKGRAY);
  buf.fillpoly(mtnMid, BgiColor.BLUE, radiant ? BgiColor.CYAN : BgiColor.DARKGRAY, BgiFillPattern.SLASH_FILL);

  const ridgeCol = radiant ? BgiColor.LIGHTBLUE : BgiColor.DARKGRAY;
  for (let i = 1; i < 8; i++) {
    buf.line(mtnFar[i * 2 - 2], mtnFar[i * 2 - 1], mtnFar[i * 2], mtnFar[i * 2 + 1], ridgeCol);
  }
  for (let i = 0; i < 5; i++) {
    const p = proj3D(-320 + i * 165, 112, 520, 0);
    if (p && p.sy > 220 && p.sy < GROUND_Y - 12) {
      buf.putpixel(p.sx, p.sy, radiant ? BgiColor.LIGHTCYAN : BgiColor.DARKGRAY);
    }
  }
}

function drawDriftingMist(buf: BgiBuffer, localFrame: number, radiant: boolean): void {
  const c = radiant ? BgiColor.CYAN : BgiColor.DARKGRAY;
  for (let i = 0; i < 7; i++) {
    const mx = ((i * 96 + localFrame * (i & 1 ? 1 : 2)) % 680) - 40;
    const my = GROUND_Y - 40 + (i % 3) * 14 + Math.trunc(Math.sin((localFrame + i * 9) * 0.08) * 2);
    const mw = 62 + (i % 3) * 20;
    drawBayerRect(buf, mx, my, mx + mw, my + 2, c, BgiColor.BLUE, 7, 2);
  }
}

function drawMoonlightSky(buf: BgiBuffer, localFrame: number, radiant: boolean = false): void {
  const mx = 548;
  const my = 66;
  const pulse = localFrame % 18 < 9 ? 0 : 1;

  // Dithered atmospheric twilight bands kept below y=108
  buf.bar(0, 108, 639, 214, BgiColor.BLUE, BgiFillPattern.WIDE_DOT_FILL, BgiColor.BLACK);
  buf.bar(0, 215, 639, GROUND_Y, radiant ? BgiColor.DARKGRAY : BgiColor.BLUE, BgiFillPattern.CLOSE_DOT_FILL, BgiColor.BLACK);

  // Soft indigo moonlight rings & serene moon crescent
  buf.circle(mx, my, 42 + pulse, radiant ? BgiColor.LIGHTBLUE : BgiColor.BLUE);
  buf.circle(mx, my, 31, radiant ? BgiColor.LIGHTCYAN : BgiColor.DARKGRAY);
  buf.circle(mx, my, 22, BgiColor.LIGHTBLUE);
  buf.fillellipse(mx, my, 13, 13, BgiColor.WHITE, BgiColor.LIGHTCYAN);
  buf.fillellipse(mx - 5, my - 2, 10, 11, BgiColor.BLUE, BgiColor.BLUE);

  if (radiant) {
    for (let i = 0; i < 4; i++) {
      const ay = 46 + i * 16;
      const offset = Math.trunc(Math.sin((localFrame + i * 14) * 0.08) * 18);
      buf.arc(220 + i * 55 + offset, ay + 90, 55, 125, 118, i % 2 === 0 ? BgiColor.BLUE : BgiColor.CYAN);
      buf.arc(220 + i * 55 + offset, ay + 94, 62, 118, 112, BgiColor.LIGHTBLUE);
    }
  }

  drawMountainLayer(buf, radiant);
  drawDriftingMist(buf, localFrame, radiant);
}

function drawPond(
  buf: BgiBuffer,
  localFrame: number,
  aliveLevel: 0 | 1 | 2,
  ax1: number,
  ac1: BgiColor | 0,
  ax2: number,
  ac2: BgiColor | 0
): void {
  buf.fillellipse(
    320,
    GROUND_Y + 11,
    210,
    9,
    aliveLevel > 0 ? BgiColor.BLUE : BgiColor.BLACK,
    aliveLevel >= 2 ? BgiColor.LIGHTBLUE : BgiColor.CYAN
  );
  for (let y = GROUND_Y + 5; y <= GROUND_Y + 17; y += 2) {
    const dy = y - (GROUND_Y + 11);
    const hw = 202 - dy * dy * 3;
    if (hw < 24) continue;
    const sh = Math.trunc(Math.sin(localFrame * 0.16 + y * 0.7) * 4);
    const w = 8 + Math.trunc((y - GROUND_Y) / 2);
    const lx = 468 + sh - w;
    const rx = 468 + sh + w;
    if (lx >= 320 - hw && rx <= 320 + hw) {
      buf.line(lx, y, rx, y, y % 4 === 1 ? BgiColor.LIGHTCYAN : BgiColor.LIGHTBLUE);
    }
    if (aliveLevel >= 1 && hw > 40) {
      const spx = 140 + ((y * 37 + localFrame * 3) % (hw * 2 - 50));
      if (spx > 320 - hw && spx + 18 < 320 + hw) {
        buf.line(spx, y, spx + 12 + (y & 3) * 2, y, y % 6 === 0 ? BgiColor.YELLOW : BgiColor.LIGHTBLUE);
      }
    }
    if (ac1 !== 0 && ax1 > 320 - hw + 18 && ax1 < 320 + hw - 18) {
      buf.line(ax1 + sh - 10, y, ax1 + sh + 10, y, ac1);
    }
    if (ac2 !== 0 && ax2 > 320 - hw + 18 && ax2 < 320 + hw - 18) {
      buf.line(ax2 - sh - 10, y, ax2 - sh + 10, y, ac2);
    }
  }
}

function drawGround(
  buf: BgiBuffer,
  aliveLevel: 0 | 1 | 2,
  localFrame: number = 0,
  ax1: number = 0,
  ac1: BgiColor | 0 = 0,
  ax2: number = 0,
  ac2: BgiColor | 0 = 0
): void {
  const fillCol = aliveLevel === 0 ? BgiColor.BLACK : BgiColor.GREEN;
  const lineCol =
    aliveLevel === 0
      ? BgiColor.DARKGRAY
      : aliveLevel === 1
      ? BgiColor.CYAN
      : BgiColor.LIGHTGREEN;

  buf.bar(0, GROUND_Y + 2, 639, 479, fillCol);

  if (aliveLevel > 0) {
    const stipCol = aliveLevel >= 2 ? BgiColor.LIGHTGREEN : BgiColor.CYAN;
    drawBayerRect(buf, 0, GROUND_Y + 3, 108, GROUND_Y + 19, stipCol, BgiColor.GREEN, 3, 3);
    drawBayerRect(buf, 532, GROUND_Y + 3, 639, GROUND_Y + 19, stipCol, BgiColor.GREEN, 3, 3);
    drawBayerRect(buf, 0, GROUND_Y + 100, 639, 479, stipCol, BgiColor.GREEN, 3, 3);
  }

  buf.line(0, GROUND_Y, 639, GROUND_Y, lineCol);
  buf.arc(165, GROUND_Y + 200, 68, 112, 214, lineCol);
  buf.arc(475, GROUND_Y + 210, 68, 112, 224, lineCol);

  if (aliveLevel === 0) {
    buf.line(0, GROUND_Y + 1, 639, GROUND_Y + 1, BgiColor.BLUE);
    for (let x = 24; x < 620; x += 64) {
      buf.line(x, GROUND_Y + 14, x + 10, GROUND_Y + 14, BgiColor.DARKGRAY);
      buf.putpixel(x + 28, GROUND_Y + 26, BgiColor.BLUE);
    }
  } else {
    for (let x = 14; x < 626; x += 28) {
      buf.line(x, GROUND_Y + 24, x + 8, GROUND_Y + 24, BgiColor.LIGHTGREEN);
      if (aliveLevel >= 2 && x % 56 === 14) {
        buf.putpixel(x + 16, GROUND_Y + 31, BgiColor.LIGHTCYAN);
      }
    }
  }

  drawPond(buf, localFrame, aliveLevel, ax1, ac1, ax2, ac2);
}

function drawTree(buf: BgiBuffer, tree: TreeSpec, lifePhase: 0 | 1 | 2, frameSeed: number = 0): void {
  const topY = GROUND_Y - tree.height;
  const branchY = GROUND_Y - Math.trunc((tree.height * 2) / 3);
  const trunkFill = lifePhase > 0 ? BgiColor.BROWN : BgiColor.DARKGRAY;
  const trunkEdge = lifePhase > 0 ? BgiColor.LIGHTGRAY : BgiColor.DARKGRAY;
  const sway = Math.trunc(Math.sin((frameSeed + tree.x) * 0.05) * 2);

  // Flared root base + tapered bark trunk
  buf.fillpoly(
    [
      tree.x - 10,
      GROUND_Y,
      tree.x - 7,
      GROUND_Y - 12,
      tree.x - 3,
      topY + 26,
      tree.x + 3,
      topY + 26,
      tree.x + 7,
      GROUND_Y - 12,
      tree.x + 10,
      GROUND_Y,
    ],
    trunkFill,
    trunkEdge
  );

  // Bark fissures & moonlit edge grain
  buf.line(tree.x - 4, GROUND_Y - 4, tree.x - 1, topY + 34, BgiColor.DARKGRAY);
  buf.line(tree.x - 1, GROUND_Y - Math.trunc(tree.height / 2), tree.x + 2, GROUND_Y - Math.trunc(tree.height / 2) + 8, BgiColor.DARKGRAY);
  buf.line(tree.x + 2, GROUND_Y - 6, tree.x + 1, topY + 40, lifePhase > 0 ? BgiColor.LIGHTGRAY : BgiColor.BLUE);

  const branchCol = lifePhase > 0 ? BgiColor.BROWN : BgiColor.DARKGRAY;
  buf.line(tree.x, branchY, tree.x - 30 + tree.lean, branchY - 28, branchCol);
  buf.line(tree.x, branchY - 10, tree.x + 30 + tree.lean, branchY - 36, branchCol);
  buf.line(tree.x, topY + 34, tree.x - 19, topY + 11, branchCol);
  buf.line(tree.x, topY + 34, tree.x + 21, topY + 13, branchCol);

  if (lifePhase >= 1) {
    const crownCol = lifePhase >= 2 ? BgiColor.LIGHTGREEN : BgiColor.GREEN;
    buf.fillellipse(tree.x - 24 + sway, topY + 31, 22, 16, BgiColor.GREEN, BgiColor.CYAN);
    buf.fillellipse(tree.x + 24 + sway, topY + 29, 22, 16, BgiColor.GREEN, BgiColor.CYAN);
    buf.fillellipse(tree.x + sway, topY + 16, 30, 22, crownCol, BgiColor.LIGHTCYAN);
    buf.fillellipse(
      tree.x + sway,
      topY + 14,
      22,
      15,
      lifePhase >= 2 ? BgiColor.YELLOW : BgiColor.LIGHTGREEN,
      lifePhase >= 2 ? BgiColor.LIGHTGREEN : BgiColor.GREEN,
      BgiFillPattern.CLOSE_DOT_FILL
    );
  }
  if (lifePhase >= 2) {
    drawStarCross(buf, tree.x - 14 + sway, topY + 22, 2, BgiColor.YELLOW);
    buf.putpixel(tree.x + 14 + sway, topY + 18, BgiColor.LIGHTCYAN);
    buf.putpixel(tree.x + 2 + sway, topY + 8, BgiColor.WHITE);
  }
}

function drawFlower(buf: BgiBuffer, x: number, y: number, bloom: number, petalColor: BgiColor): void {
  if (bloom <= 0) return;
  const stemH = 9 + bloom * 3;
  buf.line(x, y, x, y - stemH, BgiColor.LIGHTGREEN);
  buf.line(x, y - 5, x - 4, y - 9, BgiColor.CYAN);
  buf.line(x, y - 6, x + 4, y - 10, BgiColor.CYAN);
  if (bloom >= 2) {
    buf.fillellipse(x - 4, y - stemH, 3, 3, petalColor, petalColor);
    buf.fillellipse(x + 4, y - stemH, 3, 3, petalColor, petalColor);
    buf.fillellipse(x, y - stemH - 4, 3, 3, petalColor, petalColor);
    buf.fillellipse(x, y - stemH + 3, 3, 3, petalColor, petalColor);
    buf.fillellipse(x, y - stemH, 2, 2, BgiColor.YELLOW, BgiColor.WHITE);
  }
}

function drawGrassTuft(buf: BgiBuffer, x: number, y: number, growth: number, col: BgiColor, sw: number = 0): void {
  if (growth <= 0) return;
  buf.line(x, y, x - 4 + sw, y - growth, col);
  buf.line(x, y, x + Math.trunc(sw / 2), y - growth - 3, col);
  buf.line(x, y, x + 4 + sw, y - growth, col);
}

function drawButterfly(buf: BgiBuffer, x: number, y: number, wingUp: boolean, col: BgiColor): void {
  const dy = wingUp ? -3 : 2;
  buf.line(x, y - 2, x, y + 2, BgiColor.WHITE);
  buf.fillellipse(x - 3, y + dy, 3, 2, col, BgiColor.WHITE);
  buf.fillellipse(x + 3, y + dy, 3, 2, col, BgiColor.WHITE);
}

function drawBird(buf: BgiBuffer, x: number, y: number, flapUp: boolean, col: BgiColor): void {
  const wy = flapUp ? -4 : 3;
  buf.line(x, y, x - 6, y + wy, col);
  buf.line(x, y, x + 6, y + wy, col);
  buf.putpixel(x, y + 1, BgiColor.WHITE);
}

function drawRabbit(buf: BgiBuffer, x: number, y: number, hopY: number): void {
  const ry = y - hopY;
  buf.fillellipse(x - 7, ry - 4, 2, 2, BgiColor.WHITE, BgiColor.WHITE);
  buf.fillellipse(x, ry - 5, 6, 4, BgiColor.LIGHTGRAY, BgiColor.WHITE);
  buf.fillellipse(x + 6, ry - 9, 4, 3, BgiColor.WHITE, BgiColor.LIGHTCYAN);
  buf.line(x + 5, ry - 12, x + 4, ry - 18, BgiColor.WHITE);
  buf.line(x + 7, ry - 12, x + 8, ry - 17, BgiColor.LIGHTGRAY);
  buf.putpixel(x + 8, ry - 10, BgiColor.BLUE);
}

function drawDeer(buf: BgiBuffer, x: number, y: number, headBob: number): void {
  buf.line(x - 9, y - 10, x - 11, y, BgiColor.LIGHTGRAY);
  buf.line(x - 5, y - 10, x - 6, y, BgiColor.LIGHTGRAY);
  buf.line(x + 7, y - 10, x + 6, y, BgiColor.LIGHTGRAY);
  buf.line(x + 11, y - 10, x + 12, y, BgiColor.LIGHTGRAY);

  buf.fillellipse(x, y - 14, 13, 6, BgiColor.LIGHTGRAY, BgiColor.WHITE);
  buf.fillellipse(x + 13, y - 16, 2, 2, BgiColor.WHITE, BgiColor.WHITE);

  const hy = y - 27 + headBob;
  buf.fillpoly(
    [x - 13, y - 14, x - 8, y - 17, x - 12, hy + 2, x - 16, hy + 2],
    BgiColor.LIGHTGRAY,
    BgiColor.WHITE
  );
  buf.fillellipse(x - 15, hy, 5, 3, BgiColor.WHITE, BgiColor.LIGHTCYAN);
  buf.line(x - 13, hy - 3, x - 10, hy - 8, BgiColor.LIGHTGRAY);
  buf.line(x - 14, hy - 3, x - 16, hy - 11, BgiColor.YELLOW);
  buf.line(x - 15, hy - 7, x - 19, hy - 10, BgiColor.YELLOW);
  buf.putpixel(x - 17, hy - 1, BgiColor.BLUE);
}

function drawBoySpirit(
  buf: BgiBuffer,
  x: number,
  y: number,
  alphaLevel: 0 | 1 | 2 | 3,
  reachRight: boolean,
  walkStep: number,
  frameSeed: number
): void {
  if (alphaLevel <= 0) return;
  const lx = [-5, 0, 5, 0] as const;
  const bobTable = [0, 2, 0, 1] as const;
  const ph = walkStep & 3;
  const legOffset = lx[ph];
  const by = y - bobTable[ph];
  const sway = Math.trunc(Math.sin(frameSeed * 0.14) * 3);
  const blink = (frameSeed % 72) > 68;

  const coreCol =
    alphaLevel >= 3 ? BgiColor.WHITE : alphaLevel === 2 ? BgiColor.LIGHTCYAN : BgiColor.LIGHTGRAY;
  const cloakCol =
    alphaLevel >= 3 ? BgiColor.LIGHTCYAN : alphaLevel === 2 ? BgiColor.LIGHTBLUE : BgiColor.BLUE;
  const edgeCol =
    alphaLevel >= 3 ? BgiColor.WHITE : alphaLevel === 2 ? BgiColor.LIGHTCYAN : BgiColor.LIGHTBLUE;

  if (alphaLevel >= 2) {
    buf.circle(x, by - 30, 24, cloakCol);
    if (alphaLevel === 3) {
      buf.circle(x, by - 30, 31, BgiColor.LIGHTBLUE);
      const orbX = x + Math.trunc(Math.cos(frameSeed * 0.16) * 26);
      const orbY = by - 30 + Math.trunc(Math.sin(frameSeed * 0.16) * 18);
      drawStarCross(buf, orbX, orbY, 2, BgiColor.YELLOW);
    }
  } else {
    buf.arc(x, by - 30, 20, 165, 22, BgiColor.LIGHTBLUE);
    buf.arc(x, by - 30, 200, 335, 22, BgiColor.DARKGRAY);
  }

  buf.fillpoly(
    [
      x - 6, by - 34,
      x + 6, by - 34,
      x + 13 + sway, by - 7,
      x + 5, by - 10,
      x, by - 6,
      x - 5, by - 10,
      x - 13 + sway, by - 7,
    ],
    cloakCol,
    edgeCol
  );

  buf.line(x - 4, by - 7, x - 4 + legOffset, by, edgeCol);
  buf.line(x + 4, by - 7, x + 4 - legOffset, by, edgeCol);

  buf.fillellipse(x, by - 43, 8, 8, coreCol, edgeCol);
  buf.fillpoly(
    [
      x - 8, by - 45,
      x - 5, by - 53,
      x, by - 50,
      x + 5, by - 54,
      x + 8, by - 45,
    ],
    BgiColor.LIGHTBLUE,
    coreCol
  );

  if (!blink) {
    buf.putpixel(x - 3, by - 43, BgiColor.BLUE);
    buf.putpixel(x + 3, by - 43, BgiColor.BLUE);
  }

  buf.line(x - 8, by - 30, x - 16 - Math.trunc(sway / 2), by - 19, coreCol);
  if (reachRight) {
    buf.line(x + 8, by - 30, x + 29, by - 34, coreCol);
    drawStarCross(buf, x + 31, by - 34, 3, BgiColor.YELLOW);
  } else {
    buf.line(x + 8, by - 30, x + 16 + Math.trunc(sway / 2), by - 19, coreCol);
  }
}

function drawGirlSpirit(
  buf: BgiBuffer,
  x: number,
  y: number,
  glowLevel: 1 | 2 | 3,
  pose: GirlPose,
  levitate: number,
  walkStep: number,
  outstretched: boolean,
  frameSeed: number = 0
): void {
  const lx = [-4, 0, 4, 0] as const;
  const bobTable = [0, 2, 0, 1] as const;
  const ph = walkStep & 3;
  const yPos = y - levitate - (pose === 'standing' ? bobTable[ph] : 0);
  const skinCol = glowLevel >= 2 ? BgiColor.WHITE : BgiColor.LIGHTGRAY;
  const hairCol = glowLevel >= 2 ? BgiColor.LIGHTGREEN : BgiColor.GREEN;
  const auraCol = glowLevel >= 2 ? BgiColor.LIGHTCYAN : BgiColor.CYAN;
  const legOffset = lx[ph];
  const sway = Math.trunc(Math.sin(frameSeed * 0.14) * 3);

  if (pose === 'lying') {
    if (glowLevel >= 2) {
      buf.circle(x - 2, yPos - 8, 28, auraCol);
      buf.circle(x - 2, yPos - 8, 38, BgiColor.LIGHTGREEN);
    } else {
      buf.arc(x - 2, yPos - 6, 15, 165, 28, BgiColor.LIGHTBLUE);
      buf.arc(x - 2, yPos - 6, 30, 150, 22, BgiColor.CYAN);
    }
    if (glowLevel >= 3) {
      buf.circle(x - 2, yPos - 8, 48, BgiColor.YELLOW);
    }

    buf.fillpoly(
      [x - 12, yPos - 11, x + 8, yPos - 10, x + 28, yPos - 2, x + 22, yPos, x - 10, yPos],
      BgiColor.GREEN,
      BgiColor.LIGHTGREEN
    );
    buf.fillpoly(
      [x - 26, yPos - 3, x - 22, yPos - 13, x - 10, yPos - 13, x - 8, yPos - 2],
      hairCol,
      BgiColor.LIGHTGREEN
    );

    buf.fillellipse(x - 17, yPos - 9, 6, 5, skinCol, BgiColor.LIGHTCYAN);
    buf.line(x - 24, yPos - 4, x - 14, yPos - 6, skinCol);
    buf.line(x - 12, yPos - 7, x - 4, yPos - 2, skinCol);
    buf.putpixel(x - 19, yPos - 8, BgiColor.CYAN);
    if (outstretched) {
      drawStarCross(buf, x - 2, yPos - 22, 3, BgiColor.YELLOW);
      drawStarCross(buf, x + 20, yPos - 14, 2, BgiColor.LIGHTCYAN);
    }
    return;
  }

  buf.circle(x, yPos - 28, 21 + glowLevel * 4, auraCol);
  if (glowLevel >= 2) {
    buf.circle(x, yPos - 28, 29 + glowLevel * 4, BgiColor.LIGHTGREEN);
  }
  if (glowLevel >= 3) {
    buf.circle(x, yPos - 28, 44, BgiColor.YELLOW);
  }

  buf.fillpoly(
    [
      x - 11 + sway, yPos - 22,
      x - 9, yPos - 44,
      x, yPos - 50,
      x + 9, yPos - 44,
      x + 11 + sway, yPos - 22,
    ],
    hairCol,
    BgiColor.LIGHTGREEN
  );

  buf.fillpoly(
    [
      x - 6, yPos - 33,
      x + 6, yPos - 33,
      x + 14 + sway, yPos - 5,
      x + 5, yPos - 7,
      x, yPos - 4,
      x - 5, yPos - 7,
      x - 14 + sway, yPos - 5,
    ],
    BgiColor.GREEN,
    BgiColor.LIGHTGREEN
  );
  buf.line(x - 7, yPos - 22, x + 7, yPos - 22, BgiColor.YELLOW);

  if (levitate === 0) {
    buf.line(x - 4, yPos - 5, x - 4 + legOffset, yPos, BgiColor.LIGHTGREEN);
    buf.line(x + 4, yPos - 5, x + 4 - legOffset, yPos, BgiColor.LIGHTGREEN);
  }

  const headY = pose === 'lookingUp' ? yPos - 43 : yPos - 41;
  buf.fillellipse(x, headY, 7, 7, skinCol, BgiColor.LIGHTCYAN);
  buf.line(x - 5, headY - 8, x, headY - 12, BgiColor.LIGHTGREEN);
  buf.line(x + 5, headY - 8, x, headY - 12, BgiColor.LIGHTGREEN);
  buf.putpixel(x, headY - 11, BgiColor.YELLOW);

  if (pose === 'lookingUp') {
    buf.putpixel(x - 3, headY - 3, BgiColor.BLUE);
    buf.putpixel(x + 3, headY - 3, BgiColor.BLUE);
    buf.line(x - 7, yPos - 30, x - 26, yPos - 51, skinCol);
    buf.line(x - 6, yPos - 30, x - 25, yPos - 51, skinCol);
    buf.line(x - 26, yPos - 51, x - 29, yPos - 54, skinCol);
    const starX = x - 31;
    const starY = yPos - 56;
    buf.circle(starX, starY, 10 + (frameSeed % 5), BgiColor.GREEN);
    buf.circle(starX, starY, 7, BgiColor.GREEN);
    buf.circle(starX, starY, 4, BgiColor.LIGHTGREEN);
    drawStarCross(buf, starX, starY, 4, BgiColor.LIGHTGREEN);
    for (let i = 0; i < 8; i++) {
      const rl = (i & 1) ? 7 : 12 + (frameSeed % 4);
      buf.line(
        starX,
        starY,
        starX + Math.trunc(Math.cos(i * 0.785) * rl),
        starY + Math.trunc(Math.sin(i * 0.785) * rl),
        (i & 1) ? BgiColor.GREEN : BgiColor.LIGHTGREEN
      );
    }
    buf.line(starX - 2, starY - 2, starX + 2, starY + 2, BgiColor.LIGHTGREEN);
    buf.line(starX - 2, starY + 2, starX + 2, starY - 2, BgiColor.LIGHTGREEN);
    buf.putpixel(starX, starY, BgiColor.WHITE);
    buf.line(x + 7, yPos - 30, x + 13, yPos - 18, skinCol);
    return;
  }

  buf.putpixel(x - 3, headY, BgiColor.GREEN);
  buf.putpixel(x + 3, headY, BgiColor.GREEN);

  if (outstretched) {
    buf.line(x - 7, yPos - 30, x - 24, yPos - 38, skinCol);
    buf.line(x + 7, yPos - 30, x + 24, yPos - 38, skinCol);
    drawStarCross(buf, x - 25, yPos - 39, 2, BgiColor.YELLOW);
    drawStarCross(buf, x + 25, yPos - 39, 2, BgiColor.YELLOW);
  } else {
    buf.line(x - 7, yPos - 30, x - 16, yPos - 20, skinCol);
    buf.line(x + 7, yPos - 30, x + 16, yPos - 20, skinCol);
  }
}

function drawSubtitles(
  buf: BgiBuffer,
  label: string,
  line1: string,
  line2: string,
  labelColor: BgiColor
): void {
  buf.outtextxy(42, 386, label, BgiColor.BLACK, 2);
  buf.outtextxy(40, 384, label, labelColor, 2);

  buf.outtextxy(42, 414, line1, BgiColor.BLACK, 2);
  buf.outtextxy(40, 412, line1, BgiColor.WHITE, 2);

  if (line2.length > 0) {
    buf.outtextxy(42, 440, line2, BgiColor.BLACK, 2);
    buf.outtextxy(40, 438, line2, BgiColor.WHITE, 2);
  }
}

function drawSceneTransition(
  buf: BgiBuffer,
  localFrame: number,
  totalFrames: number,
  skipIntro: boolean = false,
  skipOutro: boolean = false
): void {
  const fadeFrames = 12;
  let coverRows = 0;

  if (!skipIntro && localFrame < fadeFrames) {
    coverRows = Math.round(((fadeFrames - localFrame) * 240) / fadeFrames);
  } else if (!skipOutro && localFrame > totalFrames - fadeFrames) {
    coverRows = Math.round(((localFrame - (totalFrames - fadeFrames)) * 240) / fadeFrames);
  }

  if (coverRows > 0) {
    buf.bar(0, 0, 639, coverRows, BgiColor.BLACK);
    buf.bar(0, 479 - coverRows, 639, 479, BgiColor.BLACK);
    buf.line(0, coverRows, 639, coverRows, BgiColor.BLUE);
    buf.line(0, 479 - coverRows, 639, 479 - coverRows, BgiColor.BLUE);
  }
}

export function renderBgiFrame(buf: BgiBuffer, globalFrame: number): void {
  const { entry, localFrame } = getSceneLocalProgress(globalFrame);
  const sceneId = entry.scene.id;
  const totalDur = entry.scene.durationFrames;
  buf.cleardevice(BgiColor.BLACK);

  if (sceneId === 'scene1') {
    if (localFrame < 14) {
      return;
    }

    const camZ = localFrame * 0.45;
    if (localFrame >= 226) {
      drawMoonlightSky(buf, localFrame, false);
      for (let i = 0; i < 20; i++) {
        buf.putpixel(STARS[i].x, STARS[i].y, i % 2 === 0 ? BgiColor.LIGHTCYAN : BgiColor.LIGHTGRAY);
      }
    } else {
      for (let i = 1; i < STARS.length; i++) {
        const s = STARS[i];
        if (localFrame >= s.appearFrame && localFrame < s.dieFrame) {
          const age = localFrame - s.appearFrame;
          const lifeLeft = s.dieFrame - localFrame;
          const proj = proj3D(s.wx, s.wy, s.wz, camZ);
          if (!proj) continue;
          let starCol = proj.scale > 0.72 || s.bright ? BgiColor.WHITE : BgiColor.LIGHTCYAN;
          if (proj.scale < 0.45) starCol = BgiColor.LIGHTBLUE;

          if (lifeLeft <= 6) {
            starCol = BgiColor.BLUE;
          } else if (lifeLeft <= 14) {
            starCol = BgiColor.DARKGRAY;
          } else if (lifeLeft <= 22) {
            starCol = BgiColor.LIGHTBLUE;
          } else if (age < 5 && s.bright) {
            drawStarCross(buf, proj.sx, proj.sy, 2, BgiColor.LIGHTCYAN);
          }

          if (localFrame < 192 ? proj.sy !== GROUND_Y : proj.sy < GROUND_Y - 12) {
            buf.putpixel(proj.sx, proj.sy, starCol);
          }
        }
      }
    }

    if (localFrame >= 192) {
      drawGround(buf, 0, localFrame, localFrame >= 219 ? 180 : 0, BgiColor.LIGHTCYAN, 0, 0);
      for (const t of TREES) drawTree(buf, t, 0, localFrame);
    }

    if (localFrame >= 24 && localFrame < 192) {
      const lonePhase = localFrame >= 156;
      const r = lonePhase ? 7 + (localFrame % 10) : 4 + (localFrame % 6);
      const starY = 148;
      if (lonePhase) {
        buf.circle(320, starY, r + 11, BgiColor.BLUE);
        buf.circle(320, starY, r + 5, BgiColor.LIGHTBLUE);
      }
      buf.circle(320, starY, r, BgiColor.LIGHTCYAN);
      drawStarCross(buf, 320, starY, r + 6, BgiColor.YELLOW);
      buf.fillellipse(320, starY, lonePhase ? 5 : 4, lonePhase ? 5 : 4, BgiColor.WHITE, BgiColor.LIGHTCYAN);
    } else if (localFrame >= 192 && localFrame < 219) {
      const t = (localFrame - 192) / 27;
      const sx = 320 - Math.trunc(t * 140);
      const sy = 148 + Math.trunc(t * (GROUND_Y - 154));
      buf.line(sx, sy, sx - 10, sy - 46, BgiColor.LIGHTCYAN);
      buf.line(sx, sy, sx + 14, sy - 34, BgiColor.LIGHTBLUE);
      buf.line(sx, sy, sx + 8, sy - 64, BgiColor.YELLOW);
      for (let i = 0; i < 12; i++) {
        const ex = sx + i * 3 + ((localFrame + i * 5) % 9) - 4;
        const ey = sy - 8 - i * 5;
        buf.putpixel(ex, ey, i & 1 ? BgiColor.YELLOW : BgiColor.LIGHTCYAN);
      }
      buf.fillellipse(sx, sy, 7, 7, BgiColor.WHITE, BgiColor.LIGHTCYAN);
    } else if (localFrame >= 219) {
      const burst = localFrame - 219;
      const radius = burst * 14;
      const impactY = GROUND_Y - 6 - (localFrame > 228 ? Math.trunc(((localFrame - 228) * 8) / 11) : 0);
      buf.circle(180, impactY, radius, BgiColor.LIGHTBLUE);
      buf.circle(180, impactY, Math.trunc(radius * 0.65), BgiColor.LIGHTCYAN);
      buf.circle(180, impactY, Math.trunc(radius * 0.35), BgiColor.WHITE);
      for (let i = 0; i < 14; i++) {
        buf.putpixel(
          150 + ((i * 19 + localFrame * 3) % 60),
          GROUND_Y - 10 - (((localFrame - 219) * 4 + i * 5) % 48),
          i & 1 ? BgiColor.YELLOW : BgiColor.WHITE
        );
      }
      drawStarCross(buf, 180, impactY, 10 + (localFrame % 5), BgiColor.YELLOW);
      buf.fillellipse(180, impactY, 9, 9, BgiColor.WHITE, BgiColor.LIGHTCYAN);
    }

    if (localFrame < 24) {
      drawSubtitles(buf, 'Narrator', 'At first, only darkness.', '', BgiColor.LIGHTCYAN);
    } else if (localFrame < 80) {
      drawSubtitles(buf, 'Narrator', 'Stars awaken the dark sky', 'with silver moonlight.', BgiColor.LIGHTCYAN);
    } else if (localFrame < 156) {
      drawSubtitles(buf, 'Narrator', 'One by one, their light', 'fades into the night.', BgiColor.LIGHTCYAN);
    } else if (localFrame < 192) {
      drawSubtitles(buf, 'Narrator', 'Only the last star shines', 'alone in the sky.', BgiColor.YELLOW);
    } else {
      drawSubtitles(buf, 'Narrator', 'It falls to a dark forest', 'in a burst of starlight.', BgiColor.YELLOW);
    }

    // Continuous star-to-boy flow: skip Scene 1 closing shutter
    drawSceneTransition(buf, localFrame, totalDur, true, true);
    return;
  }

  if (sceneId === 'scene2') {
    const fSeed = localFrame + 240;
    const sw = Math.trunc(Math.sin(fSeed * 0.1) * 2);
    drawMoonlightSky(buf, fSeed, false);
    for (let i = 0; i < 20; i++) {
      buf.putpixel(STARS[i].x, STARS[i].y, i % 2 === 0 ? BgiColor.LIGHTCYAN : BgiColor.LIGHTGRAY);
    }

    const boyX =
      localFrame < 52
        ? 180
        : Math.round(180 + ((localFrame - 52) * 280) / (totalDur - 52));

    drawGround(buf, localFrame > 62 ? 1 : 0, fSeed, boyX, BgiColor.LIGHTCYAN, 0, 0);
    for (let i = 0; i < TREES.length; i++) {
      const awaken: 0 | 1 =
        localFrame >= 52
          ? boyX > TREES[i].x - 30
            ? 1
            : 0
          : localFrame >= 38 && Math.abs(TREES[i].x - 180) < (localFrame - 36) * 12
          ? 1
          : 0;
      drawTree(buf, TREES[i], awaken, fSeed);
    }

    const flowerX = [180, 220, 260, 300, 340, 380, 420, 456];
    for (let i = 0; i < flowerX.length; i++) {
      if (localFrame >= 44 && boyX >= flowerX[i]) {
        const bloom = Math.min(
          3,
          (localFrame < 52
            ? Math.trunc((localFrame - 44) / 3)
            : Math.trunc((boyX - flowerX[i]) / 14)) + 1
        );
        drawGrassTuft(buf, flowerX[i] - 12, GROUND_Y, 9, BgiColor.LIGHTGREEN, sw);
        drawGrassTuft(buf, flowerX[i] + 13, GROUND_Y, 7, BgiColor.CYAN, sw);
        drawFlower(
          buf,
          flowerX[i],
          GROUND_Y,
          bloom,
          i % 3 === 0 ? BgiColor.LIGHTMAGENTA : i % 3 === 1 ? BgiColor.YELLOW : BgiColor.LIGHTRED
        );
      }
    }

    if (localFrame < 52) {
      const cy = GROUND_Y - 14 - (localFrame < 24 ? Math.trunc((localFrame * 14) / 24) : 14);
      const rr = 34 - Math.trunc((localFrame * 20) / 52);
      buf.line(180, GROUND_Y, 180, GROUND_Y - 64, BgiColor.LIGHTBLUE);
      buf.line(174, GROUND_Y, 174, GROUND_Y - 48, BgiColor.CYAN);
      buf.line(186, GROUND_Y, 186, GROUND_Y - 48, BgiColor.CYAN);
      buf.circle(180, cy, rr, BgiColor.YELLOW);
      buf.circle(180, cy, Math.trunc((rr * 7) / 10), BgiColor.LIGHTCYAN);
      buf.circle(180, cy, Math.trunc(rr / 2), BgiColor.WHITE);
      for (let i = 0; i < 10; i++) {
        buf.putpixel(
          180 + Math.trunc(Math.cos(localFrame * 0.25 + i * 0.63) * (rr + 4)),
          cy + Math.trunc(Math.sin(localFrame * 0.25 + i * 0.63) * (rr / 2)),
          i & 1 ? BgiColor.YELLOW : BgiColor.WHITE
        );
      }
      if (localFrame < 26) {
        const sr = 8 - Math.trunc(localFrame / 5);
        buf.fillellipse(180, cy, sr, sr, BgiColor.WHITE, BgiColor.LIGHTCYAN);
      }
      if (localFrame >= 12) {
        const al: 1 | 2 | 3 = localFrame < 25 ? 1 : localFrame < 39 ? 2 : 3;
        drawBoySpirit(buf, 180, GROUND_Y, al, false, 0, fSeed);
      }
      if (localFrame >= 38) {
        buf.circle(180, GROUND_Y - 24, (localFrame - 38) * 12, BgiColor.LIGHTCYAN);
      }
    } else {
      buf.circle(boyX, GROUND_Y, 8 + (localFrame % 10), BgiColor.LIGHTCYAN);
      drawBoySpirit(buf, boyX, GROUND_Y, 3, false, Math.trunc((localFrame - 52) / 5), fSeed);
    }

    if (localFrame < 90) {
      drawSubtitles(buf, 'Narrator', 'From the star, a boy spirit', 'rises under pale moonlight.', BgiColor.YELLOW);
    } else {
      drawSubtitles(buf, 'Narrator', 'Each step blooms flowers', 'and wakes the silent woods.', BgiColor.YELLOW);
    }

    // Continuous star-to-boy flow: skip Scene 2 opening shutter
    drawSceneTransition(buf, localFrame, totalDur, true, false);
    return;
  }

  if (sceneId === 'scene3') {
    const united = localFrame >= 65;
    const waveDist = united ? (localFrame - 65) * 9 : 0;
    const sw = Math.trunc(Math.sin(localFrame * 0.1) * 2);

    let boyX = 180;
    let girlX = 460;
    if (localFrame < 75) {
      boyX = 180 + Math.round((localFrame * 95) / 75);
      girlX = 460 - Math.round((localFrame * 95) / 75);
    } else {
      const wander = Math.sin(((localFrame - 75) / 105) * Math.PI * 1.5) * 60;
      boyX = Math.round(275 + wander);
      girlX = Math.round(365 + wander * 0.7);
    }
    const midX = Math.round((boyX + girlX) / 2);

    drawMoonlightSky(buf, localFrame, united);
    for (let i = 0; i < (united ? 44 : 24); i++) {
      buf.putpixel(
        STARS[i].x,
        STARS[i].y,
        united ? (i % 3 === 0 ? BgiColor.YELLOW : BgiColor.LIGHTCYAN) : BgiColor.LIGHTBLUE
      );
    }

    drawGround(buf, united ? 2 : 1, localFrame, boyX, BgiColor.LIGHTCYAN, girlX, united ? BgiColor.YELLOW : BgiColor.LIGHTGREEN);
    for (const t of TREES) {
      const dist = Math.abs(t.x - 320);
      const phase: 1 | 2 = united && waveDist >= dist ? 2 : 1;
      drawTree(buf, t, phase, localFrame);
    }

    for (let i = 0; i < 13; i++) {
      const fx = 56 + i * 46;
      const dist = Math.abs(fx - 320);
      const bloomed = united && waveDist >= dist;
      drawGrassTuft(buf, fx - 12, GROUND_Y, bloomed ? 11 : 6, bloomed ? BgiColor.LIGHTGREEN : BgiColor.CYAN, sw);
      drawFlower(
        buf,
        fx,
        GROUND_Y,
        bloomed ? 3 : 2,
        bloomed
          ? i % 3 === 0
            ? BgiColor.LIGHTMAGENTA
            : i % 3 === 1
            ? BgiColor.YELLOW
            : BgiColor.LIGHTCYAN
          : BgiColor.BLUE
      );
    }

    if (united) {
      if (waveDist < 360) {
        buf.circle(midX, GROUND_Y - 28, waveDist, BgiColor.LIGHTCYAN);
        buf.circle(midX, GROUND_Y - 28, Math.round(waveDist * 0.7), BgiColor.YELLOW);
      }
      for (let b = 0; b < 4; b++) {
        const bx = 120 + b * 130 + Math.round(Math.sin((localFrame + b * 12) * 0.12) * 24);
        const by = GROUND_Y - 46 - ((b * 17 + localFrame) % 45);
        drawButterfly(
          buf,
          bx,
          by,
          Math.floor((localFrame + b * 3) / 4) % 2 === 0,
          b % 2 === 0 ? BgiColor.YELLOW : BgiColor.LIGHTMAGENTA
        );
      }
      for (let m = 0; m < 16; m++) {
        const mx = midX - 110 + ((m * 31 + localFrame * 2) % 220);
        const my = GROUND_Y - 14 - ((m * 19 + localFrame) % 120);
        drawStarCross(buf, mx, my, 1, m % 2 === 0 ? BgiColor.YELLOW : BgiColor.LIGHTCYAN);
      }
    }

    buf.line(boyX, GROUND_Y - 28, girlX, GROUND_Y - 28, united ? BgiColor.YELLOW : BgiColor.LIGHTBLUE);
    buf.circle(midX, GROUND_Y - 28, 12 + (localFrame % 12), united ? BgiColor.LIGHTGREEN : BgiColor.LIGHTBLUE);

    drawBoySpirit(buf, boyX, GROUND_Y, 3, false, Math.floor(localFrame / 5), localFrame);
    drawGirlSpirit(buf, girlX, GROUND_Y, united ? 3 : 2, 'standing', 0, Math.floor(localFrame / 5), false, localFrame);

    if (localFrame < 75) {
      drawSubtitles(buf, 'Narrator', 'He meets a nature spirit.', 'Their shared light grows.', BgiColor.LIGHTCYAN);
    } else {
      drawSubtitles(buf, 'Narrator', 'Together they fill the', 'woods with radiant life.', BgiColor.YELLOW);
    }

    drawSceneTransition(buf, localFrame, totalDur);
    return;
  }

  if (sceneId === 'scene4') {
    const solemn = localFrame >= 90;
    drawMoonlightSky(buf, localFrame, false);

    for (let i = 0; i < 24; i++) {
      buf.putpixel(
        STARS[i].x,
        STARS[i].y,
        solemn ? (i % 2 === 0 ? BgiColor.LIGHTBLUE : BgiColor.DARKGRAY) : BgiColor.LIGHTGRAY
      );
    }

    buf.circle(315, GROUND_Y - 30, 68 + (localFrame % 12), BgiColor.BLUE);
    buf.arc(315, GROUND_Y - 30, 15, 165, 86, BgiColor.DARKGRAY);

    drawGround(buf, solemn ? 1 : 2, localFrame, 270, BgiColor.LIGHTBLUE, 360, BgiColor.CYAN);
    for (const t of TREES) drawTree(buf, t, solemn ? 1 : 2, localFrame);
    for (let i = 0; i < 11; i++) {
      drawFlower(
        buf,
        64 + i * 50,
        GROUND_Y,
        solemn ? 2 : 3,
        solemn ? (i % 2 === 0 ? BgiColor.MAGENTA : BgiColor.LIGHTBLUE) : i % 2 === 0 ? BgiColor.LIGHTMAGENTA : BgiColor.YELLOW
      );
    }

    for (let d = 0; d < 18; d++) {
      const dx = 40 + ((d * 37 + Math.round(Math.sin((localFrame + d * 5) * 0.08) * 14)) % 560);
      const dy = 70 + ((localFrame + d * 19) % 280);
      buf.putpixel(dx, dy, d % 3 === 0 ? BgiColor.LIGHTMAGENTA : d % 3 === 1 ? BgiColor.LIGHTCYAN : BgiColor.LIGHTBLUE);
    }

    let boyAlpha: 1 | 2 = 2;
    if (localFrame < 55) {
      boyAlpha = 2;
    } else if (localFrame < 140) {
      boyAlpha = localFrame % 8 < 4 ? 2 : 1;
    } else {
      boyAlpha = localFrame % 5 === 0 ? 2 : 1;
    }

    for (let p = 0; p < 10; p++) {
      const py = GROUND_Y - 12 - ((localFrame * 2 + p * 11) % 72);
      const px = 262 + ((p * 7) % 18);
      buf.putpixel(px, py, p % 2 === 0 ? BgiColor.LIGHTBLUE : BgiColor.DARKGRAY);
    }

    if (localFrame % 3 !== 0) {
      buf.line(284, GROUND_Y - 26, 346, GROUND_Y - 26, BgiColor.BLUE);
    }

    drawBoySpirit(buf, 270, GROUND_Y, boyAlpha, false, 0, localFrame);
    drawGirlSpirit(buf, 360, GROUND_Y, solemn ? 1 : 2, 'standing', 0, 0, false, localFrame);

    if (localFrame < 62) {
      drawSubtitles(buf, 'Narrator', 'Slowly, his light fades.', 'Last of an unstable kind.', BgiColor.YELLOW);
    } else if (localFrame < 116) {
      drawSubtitles(buf, 'Narrator', 'The woods dim under quiet', 'moonlight as she worries.', BgiColor.LIGHTCYAN);
    } else if (localFrame < 166) {
      drawSubtitles(buf, 'Girl:', '"Are you okay?"', '', BgiColor.LIGHTGREEN);
    } else {
      drawSubtitles(buf, 'Boy:', '"I\'m running out of time."', '', BgiColor.LIGHTCYAN);
    }

    drawSceneTransition(buf, localFrame, totalDur);
    return;
  }

  if (sceneId === 'scene5') {
    drawMoonlightSky(buf, localFrame, false);
    for (let i = 0; i < 18; i++) {
      buf.putpixel(STARS[i].x, STARS[i].y, BgiColor.LIGHTGRAY);
    }

    drawGround(
      buf,
      1,
      localFrame,
      localFrame < 65 ? 272 + Math.floor(localFrame / 3) : 0,
      BgiColor.LIGHTBLUE,
      344,
      BgiColor.LIGHTGREEN
    );
    for (const t of TREES) drawTree(buf, t, 1, localFrame);
    for (let i = 0; i < 10; i++) {
      drawFlower(buf, 70 + i * 54, GROUND_Y, 2, BgiColor.LIGHTMAGENTA);
    }

    if (localFrame < 65) {
      const vanishing = localFrame > 36;
      const showBoy = !vanishing || localFrame % 2 === 0;
      if (showBoy) {
        drawBoySpirit(
          buf,
          272 + Math.floor(localFrame / 3),
          GROUND_Y,
          vanishing ? 1 : 2,
          true,
          0,
          localFrame
        );
      }
      if (vanishing) {
        for (let p = 0; p < 24; p++) {
          buf.putpixel(
            280 + ((p * 9) % 30),
            GROUND_Y - 10 - (((localFrame - 36) * 3 + p * 7) % 105),
            p % 2 === 0 ? BgiColor.LIGHTCYAN : BgiColor.WHITE
          );
        }
      }
      drawGirlSpirit(buf, 366 - Math.floor(localFrame / 3), GROUND_Y, 1, 'standing', 0, 0, false, localFrame);
    } else if (localFrame < 150) {
      for (let p = 0; p < 16; p++) {
        const py = GROUND_Y - 60 - (((localFrame - 65) * 2 + p * 14) % 145);
        const px = 288 + ((p * 11) % 42);
        buf.putpixel(px, py, p % 2 === 0 ? BgiColor.LIGHTCYAN : BgiColor.LIGHTGREEN);
      }
      drawGirlSpirit(buf, 344, GROUND_Y, 1, 'lookingUp', 0, 0, false, localFrame);
    } else {
      drawGirlSpirit(buf, 336, GROUND_Y, 1, 'lying', 0, 0, false, localFrame);
      for (let i = 0; i < 24; i++) {
        const fx = 282 + ((i * 17 + Math.round(Math.sin((localFrame + i) * 0.2) * 8)) % 112);
        const fy = GROUND_Y - 36 + ((localFrame - 150 + i * 7) % 38);
        const fCol = i % 2 === 0 ? BgiColor.YELLOW : BgiColor.LIGHTCYAN;
        buf.putpixel(fx, fy, fCol);
        buf.circle(fx, fy, 1, fCol);
      }
    }

    if (localFrame < 65) {
      drawSubtitles(buf, 'Narrator', 'He reaches out to her,', 'then vanishes into thin air.', BgiColor.YELLOW);
    } else if (localFrame < 150) {
      drawSubtitles(buf, 'Narrator', 'Alone, she gazes upward', 'toward his fading star.', BgiColor.LIGHTCYAN);
    } else {
      drawSubtitles(buf, 'Narrator', 'She sinks to the ground,', 'weeping glowing tears.', BgiColor.YELLOW);
    }

    drawSceneTransition(buf, localFrame, totalDur);
    return;
  }

  if (sceneId === 'scene6') {
    const sw = Math.trunc(Math.sin(localFrame * 0.1) * 2);
    drawMoonlightSky(buf, localFrame, true);
    for (let i = 0; i < 48; i++) {
      buf.putpixel(STARS[i].x, STARS[i].y, i % 2 === 0 ? BgiColor.LIGHTCYAN : BgiColor.YELLOW);
    }

    drawGround(buf, 2, localFrame, 320, BgiColor.YELLOW, 0, 0);
    for (const t of TREES) drawTree(buf, t, 2, localFrame);
    for (let i = 0; i < 14; i++) {
      drawGrassTuft(buf, 36 + i * 44, GROUND_Y, 12, BgiColor.LIGHTGREEN, sw);
      drawFlower(
        buf,
        44 + i * 44,
        GROUND_Y,
        3,
        i % 3 === 0 ? BgiColor.YELLOW : i % 3 === 1 ? BgiColor.LIGHTMAGENTA : BgiColor.LIGHTCYAN
      );
    }

    const lift = localFrame < 115 ? Math.round((localFrame * 76) / 115) : 76;
    const waveR = (localFrame * 5) % 360;

    buf.circle(320, GROUND_Y - 10 - lift, waveR, BgiColor.LIGHTGREEN);
    buf.circle(320, GROUND_Y - 10 - lift, Math.round(waveR * 0.65), BgiColor.LIGHTCYAN);
    buf.circle(320, GROUND_Y - 10 - lift, Math.round(waveR * 0.35), BgiColor.YELLOW);

    for (let m = 0; m < 28; m++) {
      const mx = 40 + ((m * 43 + localFrame) % 560);
      const my = GROUND_Y - ((localFrame * 2 + m * 19) % 250);
      drawStarCross(buf, mx, my, 2, m % 2 === 0 ? BgiColor.LIGHTCYAN : BgiColor.YELLOW);
    }

    if (localFrame >= 55) {
      for (let b = 0; b < 5; b++) {
        const bx = 85 + b * 110 + Math.round(Math.sin((localFrame + b * 11) * 0.1) * 20);
        const by = GROUND_Y - 38 - ((b * 19 + localFrame) % 55);
        drawButterfly(
          buf,
          bx,
          by,
          Math.floor((localFrame + b * 2) / 4) % 2 === 0,
          b % 2 === 0 ? BgiColor.YELLOW : BgiColor.LIGHTMAGENTA
        );
      }
      for (let k = 0; k < 3; k++) {
        const birdX = ((localFrame * 2 + k * 190) % 620) + 10;
        const birdY = 92 + k * 28 + Math.round(Math.sin((localFrame + k * 8) * 0.15) * 6);
        drawBird(buf, birdX, birdY, Math.floor((localFrame + k * 3) / 6) % 2 === 0, BgiColor.LIGHTCYAN);
      }
    }
    if (localFrame >= 85) {
      const hop1 = Math.max(0, Math.round(Math.sin(localFrame * 0.22) * 5));
      const hop2 = Math.max(0, Math.round(Math.cos(localFrame * 0.18) * 4));
      drawRabbit(buf, 206, GROUND_Y, hop1);
      drawRabbit(buf, 412, GROUND_Y, hop2);
    }
    if (localFrame >= 110) {
      drawDeer(buf, 488, GROUND_Y, localFrame % 28 < 14 ? 0 : 1);
    }

    if (localFrame < 165) {
      drawGirlSpirit(buf, 320, GROUND_Y, 3, 'lying', lift, 0, true, localFrame);
    }

    if (localFrame < 70) {
      drawSubtitles(buf, 'Narrator', 'Suddenly she glows and', 'rises into the moonlight.', BgiColor.YELLOW);
    } else if (localFrame < 135) {
      drawSubtitles(buf, 'Narrator', 'She becomes one with nature', 'and awakens woodland life.', BgiColor.YELLOW);
    } else {
      drawSubtitles(buf, 'Narrator', 'He is gone, yet their', 'living forest shines on.', BgiColor.YELLOW);
    }

    drawSceneTransition(buf, localFrame, totalDur);
    return;
  }

  if (sceneId === 'end') {
    const sw = Math.trunc(Math.sin(localFrame * 0.1) * 2);
    drawMoonlightSky(buf, localFrame, true);
    for (let i = 0; i < STARS.length; i++) {
      const s = STARS[i];
      if ((i + Math.floor(localFrame / 6)) % 2 === 0) {
        buf.putpixel(s.x, s.y, i % 3 === 0 ? BgiColor.YELLOW : BgiColor.LIGHTCYAN);
      } else {
        buf.putpixel(s.x, s.y, BgiColor.LIGHTBLUE);
      }
    }

    drawGround(buf, 2, localFrame, 0, 0, 0, 0);
    for (const t of TREES) drawTree(buf, t, 2, localFrame);
    for (let i = 0; i < 14; i++) {
      drawGrassTuft(buf, 36 + i * 44, GROUND_Y, 12, BgiColor.LIGHTGREEN, sw);
      drawFlower(
        buf,
        44 + i * 44,
        GROUND_Y,
        3,
        i % 3 === 0 ? BgiColor.YELLOW : i % 3 === 1 ? BgiColor.LIGHTMAGENTA : BgiColor.LIGHTCYAN
      );
    }

    for (let m = 0; m < 16; m++) {
      const mx = 64 + ((m * 53 + localFrame) % 512);
      const my = GROUND_Y - 26 - ((localFrame + m * 23) % 210);
      drawStarCross(buf, mx, my, 2, m % 2 === 0 ? BgiColor.LIGHTCYAN : BgiColor.YELLOW);
    }
    drawBird(
      buf,
      140 + Math.round(localFrame * 1.4),
      96 + Math.round(Math.sin(localFrame * 0.14) * 5),
      Math.floor(localFrame / 6) % 2 === 0,
      BgiColor.LIGHTCYAN
    );
    drawDeer(buf, 488, GROUND_Y, localFrame % 32 < 16 ? 0 : 1);

    drawStarCross(buf, 206, 128, 4, BgiColor.LIGHTCYAN);
    drawStarCross(buf, 434, 128, 4, BgiColor.LIGHTCYAN);
    buf.outtextxy(238, 120, 'THE END', BgiColor.BLACK, 3);
    buf.outtextxy(236, 118, 'THE END', BgiColor.YELLOW, 3);

    buf.outtextxy(162, 416, 'The forest lives on.', BgiColor.BLACK, 2);
    buf.outtextxy(160, 414, 'The forest lives on.', BgiColor.WHITE, 2);

    drawSceneTransition(buf, localFrame, totalDur);
    return;
  }
}
