import { BgiColor, getSceneLocalProgress } from '../animation/timeline';
import { BgiBuffer, BgiFillPattern } from './BgiBuffer';

const SW = 640;
const SH = 480;
const GY = 360;
const NSTAR = 84;
const BAYER_4X4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5] as const;

export const ENHANCED_SCENE_DURATIONS = [240, 180, 180, 220, 240, 200, 120] as const;
export const ENHANCED_TOTAL_FRAMES = ENHANCED_SCENE_DURATIONS.reduce((a, b) => a + b, 0);

interface StarSpec { x: number; y: number; cy: number; ap: number; die: number; br: boolean; }
interface TreeSpec { x: number; y: number; h: number; lean: number; }
interface CueSpec { until: number; col: BgiColor; lbl: string; l1: string; l2: string; }

const STARS: readonly StarSpec[] = (() => {
  let seed = 1993;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed; };
  const list: StarSpec[] = [];
  for (let i = 0; i < NSTAR; i++) {
    list.push({
      x: 18 + (rnd() % 604), y: 18 + (rnd() % 210), cy: 36 + (rnd() % 334),
      ap: 22 + ((i * 7) % 48), die: 86 + ((i * 13) % 66), br: i % 3 === 0,
    });
  }
  list[0] = { x: 320, y: 148, cy: 148, ap: 24, die: 9999, br: true };
  return list;
})();

const TREES: readonly TreeSpec[] = [46, 108, 178, 244, 396, 462, 522, 590, 76, 558].map((x, i) => ({
  x, y: GY,
  h: [148, 184, 132, 164, 168, 140, 186, 150, 108, 118][i],
  lean: i & 1 ? 12 : -10,
}));

function fCross(buf: BgiBuffer, x: number, y: number, r: number, c: BgiColor): void {
  buf.line(x - r, y, x + r, y, c); buf.line(x, y - r, x, y + r, c);
}

function fRings3(buf: BgiBuffer, x: number, y: number, r1: number, c1: BgiColor, r2: number, c2: BgiColor, r3: number, c3: BgiColor): void {
  buf.circle(x, y, r1, c1); buf.circle(x, y, r2, c2); buf.circle(x, y, r3, c3);
}

function fPoly(buf: BgiBuffer, ox: number, oy: number, rel: readonly number[], fill: BgiColor, edge: BgiColor, pattern: BgiFillPattern = BgiFillPattern.SOLID_FILL): void {
  const pts: number[] = [];
  for (let i = 0; i < rel.length; i += 2) { pts.push(ox + rel[i], oy + rel[i + 1]); }
  buf.fillpoly(pts, fill, edge, pattern);
}

function fDith(buf: BgiBuffer, l: number, t: number, r: number, b: number, c1: BgiColor, c2: BgiColor, lv: number, step: number): void {
  for (let y = t; y <= b; y += step) {
    for (let x = l; x <= r; x += step) {
      buf.putpixel(x, y, BAYER_4X4[((y & 3) << 2) + (x & 3)] < lv ? c1 : c2);
    }
  }
}

function fTxtSh(buf: BgiBuffer, x: number, y: number, s: string, c: BgiColor): void {
  buf.outtextxy(x + 2, y + 2, s, BgiColor.BLACK, 2);
  buf.outtextxy(x, y, s, c, 2);
}

function drawMist(buf: BgiBuffer, f: number, rad: boolean): void {
  const c = rad ? BgiColor.CYAN : BgiColor.DARKGRAY;
  for (let i = 0; i < 7; i++) {
    const mx = ((i * 96 + f * (i & 1 ? 1 : 2)) % 680) - 40;
    const my = GY - 42 + (i % 3) * 14 + Math.trunc(Math.sin((f + i * 9) * 0.08) * 2);
    const w = 64 + (i % 3) * 18;
    fDith(buf, mx, my, mx + w, my + 2, c, BgiColor.BLUE, 7, 2);
  }
}

function drawBackdrop(buf: BgiBuffer, f: number, rad: boolean, sn: number, sm: number): void {
  const mtn1 = [0, GY, 74, 254, 152, 298, 240, 236, 336, 292, 434, 242, 540, 286, 639, GY];
  const mtn2 = [0, GY, 118, 288, 210, 318, 304, 268, 412, 312, 518, 274, 639, GY];
  buf.bar(0, 108, SW - 1, 216, BgiColor.BLUE, BgiFillPattern.WIDE_DOT_FILL, BgiColor.BLACK);
  buf.bar(0, 217, SW - 1, GY, rad ? BgiColor.DARKGRAY : BgiColor.BLUE, BgiFillPattern.CLOSE_DOT_FILL, BgiColor.BLACK);

  fRings3(
    buf, 548, 66,
    42 + (f % 18 >= 9 ? 1 : 0), rad ? BgiColor.LIGHTBLUE : BgiColor.BLUE,
    31, rad ? BgiColor.LIGHTCYAN : BgiColor.DARKGRAY,
    22, BgiColor.LIGHTBLUE
  );
  buf.fillellipse(548, 66, 13, 13, BgiColor.WHITE, BgiColor.LIGHTCYAN);
  buf.fillellipse(543, 64, 10, 11, BgiColor.BLUE, BgiColor.BLUE);

  for (let i = 0; i < sn; i++) {
    const col = sm === 0 ? (i & 1 ? BgiColor.LIGHTGRAY : BgiColor.LIGHTCYAN)
      : sm === 1 ? BgiColor.LIGHTBLUE
      : sm === 2 ? (i % 3 === 0 ? BgiColor.YELLOW : BgiColor.LIGHTCYAN)
      : sm === 3 ? BgiColor.LIGHTGRAY
      : sm === 4 ? (i & 1 ? BgiColor.DARKGRAY : BgiColor.LIGHTBLUE)
      : sm === 5 ? (i & 1 ? BgiColor.YELLOW : BgiColor.LIGHTCYAN)
      : ((i + Math.floor(f / 6)) & 1 ? BgiColor.LIGHTBLUE : (i % 3 === 0 ? BgiColor.YELLOW : BgiColor.LIGHTCYAN));
    buf.putpixel(STARS[i].x, STARS[i].y, col);
    if (STARS[i].br && (f + i) % 16 < 4) fCross(buf, STARS[i].x, STARS[i].y, 1, BgiColor.WHITE);
  }

  if (rad) {
    for (let i = 0; i < 4; i++) {
      const off = Math.trunc(Math.sin((f + i * 14) * 0.08) * 18);
      buf.arc(220 + i * 55 + off, 136 + i * 16, 55, 125, 118, i & 1 ? BgiColor.CYAN : BgiColor.BLUE);
      buf.arc(220 + i * 55 + off, 140 + i * 16, 62, 118, 112, BgiColor.LIGHTBLUE);
    }
  }

  buf.fillpoly(mtn1, BgiColor.BLACK, BgiColor.DARKGRAY);
  buf.fillpoly(mtn1, BgiColor.BLUE, BgiColor.DARKGRAY, BgiFillPattern.CLOSE_DOT_FILL);
  buf.fillpoly(mtn2, BgiColor.BLACK, rad ? BgiColor.CYAN : BgiColor.DARKGRAY);
  buf.fillpoly(mtn2, BgiColor.BLUE, rad ? BgiColor.CYAN : BgiColor.DARKGRAY, BgiFillPattern.SLASH_FILL);
  for (let i = 1; i < 8; i += 2) {
    buf.line(mtn1[i * 2 - 2], mtn1[i * 2 - 1], mtn1[i * 2], mtn1[i * 2 + 1], rad ? BgiColor.LIGHTBLUE : BgiColor.DARKGRAY);
  }
  drawMist(buf, f, rad);
}

function drawPond(buf: BgiBuffer, f: number, lvl: 0 | 1 | 2, ax1: number, ac1: BgiColor | 0, ax2: number, ac2: BgiColor | 0): void {
  buf.fillellipse(320, GY + 11, 210, 9, lvl ? BgiColor.BLUE : BgiColor.BLACK, lvl >= 2 ? BgiColor.LIGHTBLUE : BgiColor.CYAN);
  for (let y = GY + 5; y <= GY + 17; y += 2) {
    const dy = y - (GY + 11);
    const hw = 202 - dy * dy * 3;
    const sh = Math.trunc(Math.sin(f * 0.16 + y * 0.7) * 4);
    const w = 8 + Math.trunc((y - GY) / 2);
    const lx = 468 + sh - w;
    const rx2 = 468 + sh + w;
    if (lx >= 320 - hw && rx2 <= 320 + hw) {
      buf.line(lx, y, rx2, y, y % 4 === 1 ? BgiColor.LIGHTCYAN : BgiColor.LIGHTBLUE);
    }
    if (lvl >= 1 && hw > 40) {
      const rx = 140 + ((y * 37 + f * 3) % (hw * 2 - 50));
      if (rx > 320 - hw && rx + 18 < 320 + hw) {
        buf.line(rx, y, rx + 12 + (y & 3) * 2, y, y % 6 === 0 ? BgiColor.YELLOW : BgiColor.LIGHTBLUE);
      }
    }
    if (ax1 > 320 - hw + 18 && ax1 < 320 + hw - 18 && ac1 !== 0) buf.line(ax1 + sh - 10, y, ax1 + sh + 10, y, ac1);
    if (ax2 > 320 - hw + 18 && ax2 < 320 + hw - 18 && ac2 !== 0) buf.line(ax2 - sh - 10, y, ax2 - sh + 10, y, ac2);
  }
}

function drawGround(buf: BgiBuffer, lvl: 0 | 1 | 2, f: number, ax1: number, ac1: BgiColor | 0, ax2: number, ac2: BgiColor | 0): void {
  const lc = lvl === 0 ? BgiColor.DARKGRAY : lvl === 1 ? BgiColor.CYAN : BgiColor.LIGHTGREEN;
  buf.bar(0, GY + 2, SW - 1, SH - 1, lvl ? BgiColor.GREEN : BgiColor.BLACK);
  if (lvl) {
    fDith(buf, 0, GY + 3, 108, GY + 19, lvl >= 2 ? BgiColor.LIGHTGREEN : BgiColor.CYAN, BgiColor.GREEN, 3, 3);
    fDith(buf, 532, GY + 3, SW - 1, GY + 19, lvl >= 2 ? BgiColor.LIGHTGREEN : BgiColor.CYAN, BgiColor.GREEN, 3, 3);
    fDith(buf, 0, GY + 100, SW - 1, SH - 1, lvl >= 2 ? BgiColor.LIGHTGREEN : BgiColor.CYAN, BgiColor.GREEN, 3, 3);
  }
  buf.line(0, GY, SW - 1, GY, lc);
  buf.arc(165, GY + 200, 68, 112, 214, lc);
  buf.arc(475, GY + 210, 68, 112, 224, lc);
  if (!lvl) {
    buf.line(0, GY + 1, SW - 1, GY + 1, BgiColor.BLUE);
    for (let x = 24; x < 620; x += 64) {
      buf.line(x, GY + 14, x + 10, GY + 14, BgiColor.DARKGRAY);
      buf.putpixel(x + 28, GY + 26, BgiColor.BLUE);
    }
  } else {
    for (let x = 14; x < 626; x += 28) {
      buf.line(x, GY + 24, x + 8, GY + 24, BgiColor.LIGHTGREEN);
      if (lvl >= 2 && x % 56 === 14) buf.putpixel(x + 16, GY + 31, BgiColor.LIGHTCYAN);
    }
  }
  drawPond(buf, f, lvl, ax1, ac1, ax2, ac2);
}

function drawTree(buf: BgiBuffer, t: TreeSpec, ph: 0 | 1 | 2, f: number): void {
  const top = t.y - t.h;
  const br = t.y - Math.trunc((t.h * 2) / 3);
  const bc = ph ? BgiColor.BROWN : BgiColor.DARKGRAY;
  const sw = Math.trunc(Math.sin((f + t.x) * 0.05) * 2);
  buf.fillpoly([t.x - 8, t.y, t.x - 3, top + 26, t.x + 3, top + 26, t.x + 8, t.y], bc, ph ? BgiColor.LIGHTGRAY : BgiColor.DARKGRAY);
  buf.line(t.x - 4, t.y - 4, t.x - 1, top + 34, BgiColor.DARKGRAY);
  buf.line(t.x + 2, t.y - 6, t.x + 1, top + 40, ph ? BgiColor.LIGHTGRAY : BgiColor.BLUE);
  buf.line(t.x - 1, t.y - Math.trunc(t.h / 2), t.x + 2, t.y - Math.trunc(t.h / 2) + 8, BgiColor.DARKGRAY);
  buf.line(t.x, br, t.x - 30 + t.lean, br - 28, bc);
  buf.line(t.x, br - 10, t.x + 30 + t.lean, br - 36, bc);
  buf.line(t.x, top + 34, t.x - 19, top + 11, bc);
  buf.line(t.x, top + 34, t.x + 21, top + 13, bc);
  if (ph >= 1) {
    buf.fillellipse(t.x - 24 + sw, top + 31, 22, 16, BgiColor.GREEN, BgiColor.CYAN);
    buf.fillellipse(t.x + 24 + sw, top + 29, 22, 16, BgiColor.GREEN, BgiColor.CYAN);
    buf.fillellipse(t.x + sw, top + 16, 30, 22, ph >= 2 ? BgiColor.LIGHTGREEN : BgiColor.GREEN, BgiColor.LIGHTCYAN);
    buf.fillellipse(t.x + sw, top + 14, 23, 15, ph >= 2 ? BgiColor.YELLOW : BgiColor.LIGHTGREEN, ph >= 2 ? BgiColor.LIGHTGREEN : BgiColor.GREEN, BgiFillPattern.CLOSE_DOT_FILL);
  }
  if (ph >= 2) {
    fCross(buf, t.x - 14 + sw, top + 22, 2, BgiColor.YELLOW);
    buf.putpixel(t.x + 14 + sw, top + 18, BgiColor.LIGHTCYAN);
    buf.putpixel(t.x + 2 + sw, top + 8, BgiColor.WHITE);
  }
}

function drawLand(buf: BgiBuffer, gl: 0 | 1 | 2, tp: -1 | 0 | 1 | 2, f: number, ax1: number, ac1: BgiColor | 0, ax2: number, ac2: BgiColor | 0): void {
  drawGround(buf, gl, f, ax1, ac1, ax2, ac2);
  if (tp !== -1) for (const t of TREES) drawTree(buf, t, tp, f);
}

function drawGrass(buf: BgiBuffer, x: number, y: number, g: number, c: BgiColor, sw: number): void {
  if (g > 0) {
    buf.line(x, y, x - 4 + sw, y - g, c);
    buf.line(x, y, x + Math.trunc(sw / 2), y - g - 3, c);
    buf.line(x, y, x + 4 + sw, y - g, c);
  }
}

function drawFlower(buf: BgiBuffer, x: number, y: number, bl: number, pc: BgiColor): void {
  const sh = 9 + bl * 3;
  if (bl <= 0) return;
  buf.line(x, y, x, y - sh, BgiColor.LIGHTGREEN);
  buf.line(x, y - 5, x - 4, y - 9, BgiColor.CYAN);
  buf.line(x, y - 6, x + 4, y - 10, BgiColor.CYAN);
  if (bl >= 2) {
    buf.fillellipse(x - 4, y - sh, 3, 3, pc, pc); buf.fillellipse(x + 4, y - sh, 3, 3, pc, pc);
    buf.fillellipse(x, y - sh - 4, 3, 3, pc, pc); buf.fillellipse(x, y - sh + 3, 3, 3, pc, pc);
    buf.fillellipse(x, y - sh, 2, 2, BgiColor.YELLOW, BgiColor.WHITE);
  }
}

function drawLushMeadow(buf: BgiBuffer, f: number): void {
  const sw = Math.trunc(Math.sin(f * 0.1) * 2);
  for (let i = 0; i < 14; i++) {
    drawGrass(buf, 36 + i * 44, GY, 12, BgiColor.LIGHTGREEN, sw);
    drawFlower(buf, 44 + i * 44, GY, 3, i % 3 === 0 ? BgiColor.YELLOW : i % 3 === 1 ? BgiColor.LIGHTMAGENTA : BgiColor.LIGHTCYAN);
  }
}

function drawButterfly(buf: BgiBuffer, x: number, y: number, up: boolean, c: BgiColor): void {
  const dy = up ? -3 : 2;
  buf.line(x, y - 2, x, y + 2, BgiColor.WHITE);
  buf.fillellipse(x - 3, y + dy, 3, 2, c, BgiColor.WHITE);
  buf.fillellipse(x + 3, y + dy, 3, 2, c, BgiColor.WHITE);
}

function drawBird(buf: BgiBuffer, x: number, y: number, up: boolean, c: BgiColor): void {
  const wy = up ? -4 : 3;
  buf.line(x, y, x - 6, y + wy, c); buf.line(x, y, x + 6, y + wy, c);
  buf.putpixel(x, y + 1, BgiColor.WHITE);
}

function drawRabbit(buf: BgiBuffer, x: number, y: number, hop: number): void {
  const ry = y - hop;
  buf.fillellipse(x - 7, ry - 4, 2, 2, BgiColor.WHITE, BgiColor.WHITE);
  buf.fillellipse(x, ry - 5, 6, 4, BgiColor.LIGHTGRAY, BgiColor.WHITE);
  buf.fillellipse(x + 6, ry - 9, 4, 3, BgiColor.WHITE, BgiColor.LIGHTCYAN);
  buf.line(x + 5, ry - 12, x + 4, ry - 18, BgiColor.WHITE);
  buf.line(x + 7, ry - 12, x + 8, ry - 17, BgiColor.LIGHTGRAY);
  buf.putpixel(x + 8, ry - 10, BgiColor.BLUE);
}

function drawDeer(buf: BgiBuffer, x: number, y: number, bob: number): void {
  const hy = y - 27 + bob;
  buf.line(x - 9, y - 10, x - 11, y, BgiColor.LIGHTGRAY); buf.line(x - 5, y - 10, x - 6, y, BgiColor.LIGHTGRAY);
  buf.line(x + 7, y - 10, x + 6, y, BgiColor.LIGHTGRAY); buf.line(x + 11, y - 10, x + 12, y, BgiColor.LIGHTGRAY);
  buf.fillellipse(x, y - 14, 13, 6, BgiColor.LIGHTGRAY, BgiColor.WHITE);
  buf.fillellipse(x + 13, y - 16, 2, 2, BgiColor.WHITE, BgiColor.WHITE);
  buf.fillpoly([x - 13, y - 14, x - 8, y - 17, x - 12, hy + 2, x - 16, hy + 2], BgiColor.LIGHTGRAY, BgiColor.WHITE);
  buf.fillellipse(x - 15, hy, 5, 3, BgiColor.WHITE, BgiColor.LIGHTCYAN);
  buf.line(x - 13, hy - 3, x - 10, hy - 8, BgiColor.LIGHTGRAY);
  buf.line(x - 14, hy - 3, x - 16, hy - 11, BgiColor.YELLOW);
  buf.line(x - 15, hy - 7, x - 19, hy - 10, BgiColor.YELLOW);
  buf.putpixel(x - 17, hy - 1, BgiColor.BLUE);
}

function drawBoy(buf: BgiBuffer, x: number, y: number, al: number, reach: boolean, walk: number, seed: number): void {
  const lx = [-5, 0, 5, 0] as const;
  const bob = [0, 2, 0, 1] as const;
  const hair = [-8, -45, -5, -53, 0, -50, 5, -54, 8, -45];
  if (al <= 0) return;
  const core = al >= 3 ? BgiColor.WHITE : al === 2 ? BgiColor.LIGHTCYAN : BgiColor.LIGHTGRAY;
  const clk = al >= 3 ? BgiColor.LIGHTCYAN : al === 2 ? BgiColor.LIGHTBLUE : BgiColor.BLUE;
  const edge = al >= 3 ? BgiColor.WHITE : al === 2 ? BgiColor.LIGHTCYAN : BgiColor.LIGHTBLUE;
  const ph = walk & 3;
  const leg = lx[ph];
  const by = y - bob[ph];
  const sw = Math.trunc(Math.sin(seed * 0.14) * 3);
  const blink = (seed % 72) > 68;
  const cloak = [-6, -34, 6, -34, 13 + sw, -7, 5, -10, 0, -6, -5, -10, -13 + sw, -7];

  if (al >= 2) {
    buf.circle(x, by - 30, 24, clk);
    if (al === 3) {
      buf.circle(x, by - 30, 31, BgiColor.LIGHTBLUE);
      fCross(buf, x + Math.trunc(Math.cos(seed * 0.16) * 26), by - 30 + Math.trunc(Math.sin(seed * 0.16) * 18), 2, BgiColor.YELLOW);
    }
  } else {
    buf.arc(x, by - 30, 20, 165, 22, BgiColor.LIGHTBLUE);
    buf.arc(x, by - 30, 200, 335, 22, BgiColor.DARKGRAY);
  }
  fPoly(buf, x, by, cloak, clk, edge);
  buf.line(x - 4, by - 7, x - 4 + leg, by, edge); buf.line(x + 4, by - 7, x + 4 - leg, by, edge);
  buf.fillellipse(x, by - 43, 8, 8, core, edge);
  fPoly(buf, x, by, hair, BgiColor.LIGHTBLUE, core);
  if (!blink) {
    buf.putpixel(x - 3, by - 43, BgiColor.BLUE); buf.putpixel(x + 3, by - 43, BgiColor.BLUE);
  }
  buf.line(x - 8, by - 30, x - 16 - Math.trunc(sw / 2), by - 19, core);
  if (reach) {
    buf.line(x + 8, by - 30, x + 29, by - 34, core);
    fCross(buf, x + 31, by - 34, 3, BgiColor.YELLOW);
  } else {
    buf.line(x + 8, by - 30, x + 16 + Math.trunc(sw / 2), by - 19, core);
  }
}

function drawGirl(buf: BgiBuffer, x: number, y: number, gl: number, pose: 0 | 1 | 2, lift: number, walk: number, out: boolean, seed: number): void {
  const lieGown = [-12, -11, 8, -10, 28, -2, 22, 0, -10, 0];
  const lieHair = [-26, -3, -22, -13, -10, -13, -8, -2];
  const lx = [-4, 0, 4, 0] as const;
  const bob = [0, 2, 0, 1] as const;
  const yp = y - lift - (pose === 0 ? bob[walk & 3] : 0);
  const sk = gl >= 2 ? BgiColor.WHITE : BgiColor.LIGHTGRAY;
  const hr = gl >= 2 ? BgiColor.LIGHTGREEN : BgiColor.GREEN;
  const au = gl >= 2 ? BgiColor.LIGHTCYAN : BgiColor.CYAN;
  const leg = lx[walk & 3];
  const sw = Math.trunc(Math.sin(seed * 0.14) * 3);

  if (pose === 2) {
    if (gl >= 2) { buf.circle(x - 2, yp - 8, 28, au); buf.circle(x - 2, yp - 8, 38, BgiColor.LIGHTGREEN); }
    else { buf.arc(x - 2, yp - 6, 15, 165, 28, BgiColor.LIGHTBLUE); buf.arc(x - 2, yp - 6, 30, 150, 22, BgiColor.CYAN); }
    if (gl >= 3) buf.circle(x - 2, yp - 8, 48, BgiColor.YELLOW);
    fPoly(buf, x, yp, lieGown, BgiColor.GREEN, BgiColor.LIGHTGREEN);
    fPoly(buf, x, yp, lieHair, hr, BgiColor.LIGHTGREEN);
    buf.fillellipse(x - 17, yp - 9, 6, 5, sk, BgiColor.LIGHTCYAN);
    buf.line(x - 24, yp - 4, x - 14, yp - 6, sk); buf.line(x - 12, yp - 7, x - 4, yp - 2, sk);
    buf.putpixel(x - 19, yp - 8, BgiColor.CYAN);
    if (out) { fCross(buf, x - 2, yp - 22, 3, BgiColor.YELLOW); fCross(buf, x + 20, yp - 14, 2, BgiColor.LIGHTCYAN); }
    return;
  }

  const hair = [-11 + sw, -22, -9, -44, 0, -50, 9, -44, 11 + sw, -22];
  const gown = [-6, -33, 6, -33, 14 + sw, -5, 5, -7, 0, -4, -5, -7, -14 + sw, -5];
  buf.circle(x, yp - 28, 21 + gl * 4, au);
  if (gl >= 2) buf.circle(x, yp - 28, 29 + gl * 4, BgiColor.LIGHTGREEN);
  if (gl >= 3) buf.circle(x, yp - 28, 44, BgiColor.YELLOW);
  fPoly(buf, x, yp, hair, hr, BgiColor.LIGHTGREEN);
  fPoly(buf, x, yp, gown, BgiColor.GREEN, BgiColor.LIGHTGREEN);
  buf.line(x - 7, yp - 22, x + 7, yp - 22, BgiColor.YELLOW);
  if (!lift) { buf.line(x - 4, yp - 5, x - 4 + leg, yp, BgiColor.LIGHTGREEN); buf.line(x + 4, yp - 5, x + 4 - leg, yp, BgiColor.LIGHTGREEN); }
  const hy = pose === 1 ? yp - 43 : yp - 41;
  buf.fillellipse(x, hy, 7, 7, sk, BgiColor.LIGHTCYAN);
  buf.line(x - 5, hy - 8, x, hy - 12, BgiColor.LIGHTGREEN);
  buf.line(x + 5, hy - 8, x, hy - 12, BgiColor.LIGHTGREEN);
  buf.putpixel(x, hy - 11, BgiColor.YELLOW);
  if (pose === 1) {
    buf.putpixel(x - 3, hy - 3, BgiColor.BLUE); buf.putpixel(x + 3, hy - 3, BgiColor.BLUE);
    buf.line(x - 7, yp - 30, x - 26, yp - 51, sk);
    buf.line(x - 6, yp - 30, x - 25, yp - 51, sk);
    buf.line(x - 26, yp - 51, x - 29, yp - 54, sk);
    const sx = x - 31; const sy = yp - 56;
    buf.circle(sx, sy, 10 + (seed % 5), BgiColor.GREEN);
    buf.circle(sx, sy, 6, BgiColor.LIGHTGREEN);
    for (let i = 0; i < 8; i++) {
      const rl = (i & 1) ? 7 : 12 + (seed % 4);
      buf.line(sx, sy, sx + Math.trunc(Math.cos(i * 0.785) * rl), sy + Math.trunc(Math.sin(i * 0.785) * rl), (i & 1) ? BgiColor.GREEN : BgiColor.LIGHTGREEN);
    }
    buf.putpixel(sx, sy, BgiColor.WHITE);
    buf.line(x + 7, yp - 30, x + 13, yp - 18, sk);
    return;
  }
  buf.putpixel(x - 3, hy, BgiColor.GREEN); buf.putpixel(x + 3, hy, BgiColor.GREEN);
  if (out) {
    buf.line(x - 7, yp - 30, x - 24, yp - 38, sk); buf.line(x + 7, yp - 30, x + 24, yp - 38, sk);
    fCross(buf, x - 25, yp - 39, 2, BgiColor.YELLOW); fCross(buf, x + 25, yp - 39, 2, BgiColor.YELLOW);
  } else {
    buf.line(x - 7, yp - 30, x - 16, yp - 20, sk); buf.line(x + 7, yp - 30, x + 16, yp - 20, sk);
  }
}

function drawCues(buf: BgiBuffer, f: number, cues: readonly CueSpec[]): void {
  for (let i = 0; i < cues.length; i++) {
    if (f < cues[i].until || i === cues.length - 1) {
      fTxtSh(buf, 24, 384, cues[i].lbl, cues[i].col);
      fTxtSh(buf, 24, 412, cues[i].l1, BgiColor.WHITE);
      if (cues[i].l2.length > 0) fTxtSh(buf, 24, 438, cues[i].l2, BgiColor.WHITE);
      break;
    }
  }
}

function drawShutter(buf: BgiBuffer, f: number, dur: number, skipIn: boolean, skipOut: boolean = false): void {
  const cr = !skipIn && f < 12 ? Math.trunc(((12 - f) * 240) / 12) : !skipOut && f > dur - 12 ? Math.trunc(((f - (dur - 12)) * 240) / 12) : 0;
  if (cr > 0) {
    buf.bar(0, 0, SW - 1, cr, BgiColor.BLACK); buf.bar(0, SH - 1 - cr, SW - 1, SH - 1, BgiColor.BLACK);
    buf.line(0, cr, SW - 1, cr, BgiColor.BLUE); buf.line(0, SH - 1 - cr, SW - 1, SH - 1 - cr, BgiColor.BLUE);
  }
}

export function renderEnhancedBgiFrame(buf: BgiBuffer, frame: number): void {
  const safeFrame = Number.isFinite(frame)
    ? Math.max(0, Math.min(ENHANCED_TOTAL_FRAMES - 1, Math.floor(frame)))
    : 0;
  const { entry, localFrame: f } = getSceneLocalProgress(safeFrame);
  const dur = entry.scene.durationFrames;
  const id = entry.scene.id;
  buf.cleardevice(BgiColor.BLACK);

  if (id === 'scene1') {
    if (f >= 226) {
      drawBackdrop(buf, f, false, 20, 0);
    } else {
      for (let i = 1; i < NSTAR; i++) if (f >= STARS[i].ap && f < STARS[i].die) {
        const age = f - STARS[i].ap; const left = STARS[i].die - f;
        const col = left <= 6 ? BgiColor.BLUE : left <= 14 ? BgiColor.DARKGRAY : left <= 22 ? BgiColor.LIGHTBLUE : STARS[i].br ? BgiColor.WHITE : BgiColor.LIGHTCYAN;
        if (left > 22 && age < 5 && STARS[i].br) fCross(buf, STARS[i].x, STARS[i].cy, 2, BgiColor.LIGHTCYAN);
        if (f < 192 || STARS[i].cy < GY - 12) buf.putpixel(STARS[i].x, STARS[i].cy, col);
      }
    }
    if (f >= 192) drawLand(buf, 0, 0, f, f >= 219 ? 180 : 0, BgiColor.LIGHTCYAN, 0, 0);
    if (f >= 24 && f < 192) {
      const lone = f >= 156; const r = lone ? 7 + (f % 10) : 4 + (f % 6);
      if (lone) { buf.circle(320, 148, r + 11, BgiColor.BLUE); buf.circle(320, 148, r + 5, BgiColor.LIGHTBLUE); }
      buf.circle(320, 148, r, BgiColor.LIGHTCYAN); fCross(buf, 320, 148, r + 6, BgiColor.YELLOW);
      buf.fillellipse(320, 148, lone ? 5 : 4, lone ? 5 : 4, BgiColor.WHITE, BgiColor.LIGHTCYAN);
    } else if (f >= 192 && f < 219) {
      const sx = 320 - Math.trunc(((f - 192) * 140) / 27);
      const sy = 148 + Math.trunc(((f - 192) * (GY - 154)) / 27);
      buf.line(sx, sy, sx - 10, sy - 46, BgiColor.LIGHTCYAN); buf.line(sx, sy, sx + 14, sy - 34, BgiColor.LIGHTBLUE);
      buf.line(sx, sy, sx + 8, sy - 64, BgiColor.YELLOW);
      for (let i = 0; i < 12; i++) {
        const ex = sx + i * 3 + ((f + i * 5) % 9) - 4;
        const ey = sy - 8 - i * 5;
        buf.putpixel(ex, ey, i & 1 ? BgiColor.YELLOW : BgiColor.LIGHTCYAN);
      }
      buf.fillellipse(sx, sy, 7, 7, BgiColor.WHITE, BgiColor.LIGHTCYAN);
    } else if (f >= 219) {
      const ir = (f - 219) * 14;
      const sy = GY - 6 - (f > 228 ? Math.trunc(((f - 228) * 8) / 11) : 0);
      fRings3(buf, 180, sy, ir, BgiColor.LIGHTBLUE, Math.trunc((ir * 65) / 100), BgiColor.LIGHTCYAN, Math.trunc((ir * 35) / 100), BgiColor.WHITE);
      for (let i = 0; i < 14; i++) {
        buf.putpixel(150 + ((i * 19 + f * 3) % 60), GY - 10 - (((f - 219) * 4 + i * 5) % 48), i & 1 ? BgiColor.YELLOW : BgiColor.WHITE);
      }
      fCross(buf, 180, sy, 10 + (f % 5), BgiColor.YELLOW);
      buf.fillellipse(180, sy, 9, 9, BgiColor.WHITE, BgiColor.LIGHTCYAN);
    }
    if (f >= 14) {
      drawCues(buf, f, [
        { until: 24, col: BgiColor.LIGHTCYAN, lbl: 'Narrator', l1: 'At first, only darkness.', l2: '' },
        { until: 80, col: BgiColor.LIGHTCYAN, lbl: 'Narrator', l1: 'Stars awaken the dark sky', l2: 'with silver moonlight.' },
        { until: 156, col: BgiColor.LIGHTCYAN, lbl: 'Narrator', l1: 'One by one, their light', l2: 'fades into the night.' },
        { until: 192, col: BgiColor.YELLOW, lbl: 'Narrator', l1: 'Only the last star shines', l2: 'alone in the sky.' },
        { until: 999, col: BgiColor.YELLOW, lbl: 'Narrator', l1: 'It falls to a dark forest', l2: 'in a burst of starlight.' },
      ]);
    }
    drawShutter(buf, f, dur, true, true); return;
  }

  if (id === 'scene2') {
    const fxList = [180, 220, 260, 300, 340, 380, 420, 456];
    const bx = f < 52 ? 180 : 180 + Math.trunc(((f - 52) * 280) / (dur - 52));
    const sw = Math.trunc(Math.sin(f * 0.1) * 2);
    drawBackdrop(buf, f + 240, false, 20, 0);
    drawLand(buf, f > 62 ? 1 : 0, -1, f + 240, bx, BgiColor.LIGHTCYAN, 0, 0);
    for (const t of TREES) {
      const lit = f >= 52 ? (bx > t.x - 30 ? 1 : 0) : (f >= 38 && Math.abs(t.x - 180) < (f - 36) * 12 ? 1 : 0);
      drawTree(buf, t, lit, f + 240);
    }
    for (let i = 0; i < 8; i++) if (f >= 44 && bx >= fxList[i]) {
      const bl = Math.min(3, (f < 52 ? Math.trunc((f - 44) / 3) : Math.trunc((bx - fxList[i]) / 14)) + 1);
      drawGrass(buf, fxList[i] - 12, GY, 9, BgiColor.LIGHTGREEN, sw);
      drawGrass(buf, fxList[i] + 13, GY, 7, BgiColor.CYAN, sw);
      drawFlower(buf, fxList[i], GY, bl, i % 3 === 0 ? BgiColor.LIGHTMAGENTA : i % 3 === 1 ? BgiColor.YELLOW : BgiColor.LIGHTRED);
    }
    if (f < 52) {
      const cy = GY - 14 - (f < 24 ? Math.trunc((f * 14) / 24) : 14);
      const rr = 34 - Math.trunc((f * 20) / 52);
      buf.line(180, GY, 180, GY - 64, BgiColor.LIGHTBLUE);
      buf.line(174, GY, 174, GY - 48, BgiColor.CYAN);
      buf.line(186, GY, 186, GY - 48, BgiColor.CYAN);
      fRings3(buf, 180, cy, rr, BgiColor.YELLOW, Math.trunc((rr * 7) / 10), BgiColor.LIGHTCYAN, Math.trunc(rr / 2), BgiColor.WHITE);
      for (let i = 0; i < 10; i++) {
        buf.putpixel(180 + Math.trunc(Math.cos(f * 0.25 + i * 0.63) * (rr + 4)), cy + Math.trunc(Math.sin(f * 0.25 + i * 0.63) * (rr / 2)), i & 1 ? BgiColor.YELLOW : BgiColor.WHITE);
      }
      if (f < 26) {
        const sr = 8 - Math.trunc(f / 5);
        buf.fillellipse(180, cy, sr, sr, BgiColor.WHITE, BgiColor.LIGHTCYAN);
      }
      if (f >= 12) {
        const al = f < 25 ? 1 : f < 39 ? 2 : 3;
        drawBoy(buf, 180, GY, al, false, 0, f);
      }
      if (f >= 38) buf.circle(180, GY - 24, (f - 38) * 12, BgiColor.LIGHTCYAN);
    } else {
      buf.circle(bx, GY, 8 + (f % 10), BgiColor.LIGHTCYAN);
      drawBoy(buf, bx, GY, 3, false, Math.trunc((f - 52) / 5), f);
    }
    drawCues(buf, f, [
      { until: 90, col: BgiColor.YELLOW, lbl: 'Narrator', l1: 'From the star, a boy spirit', l2: 'rises under pale moonlight.' },
      { until: 999, col: BgiColor.YELLOW, lbl: 'Narrator', l1: 'Each step blooms flowers', l2: 'and wakes the silent woods.' },
    ]);
    drawShutter(buf, f, dur, true, false); return;
  }

  if (id === 'scene3') {
    const u = f >= 65; const wd = u ? (f - 65) * 9 : 0;
    const sw = Math.trunc(Math.sin(f * 0.1) * 2);
    const bx = f < 75 ? 180 + Math.trunc((f * 95) / 75) : 275 + Math.trunc(Math.sin(((f - 75) / 105) * 4.71) * 60);
    const gx = f < 75 ? 460 - Math.trunc((f * 95) / 75) : 365 + Math.trunc(Math.sin(((f - 75) / 105) * 4.71) * 42);
    const mx = Math.trunc((bx + gx) / 2);
    drawBackdrop(buf, f, u, u ? 44 : 24, u ? 2 : 1);
    drawLand(buf, u ? 2 : 1, -1, f, bx, BgiColor.LIGHTCYAN, gx, u ? BgiColor.YELLOW : BgiColor.LIGHTGREEN);
    for (const t of TREES) drawTree(buf, t, u && wd >= Math.abs(t.x - 320) ? 2 : 1, f);
    for (let i = 0; i < 13; i++) {
      const fx = 56 + i * 46; const bl = u && wd >= Math.abs(fx - 320);
      drawGrass(buf, fx - 12, GY, bl ? 11 : 6, bl ? BgiColor.LIGHTGREEN : BgiColor.CYAN, sw);
      drawFlower(buf, fx, GY, bl ? 3 : 2, bl ? (i % 3 === 0 ? BgiColor.LIGHTMAGENTA : i % 3 === 1 ? BgiColor.YELLOW : BgiColor.LIGHTCYAN) : BgiColor.BLUE);
    }
    if (u) {
      if (wd < 360) { buf.circle(mx, GY - 28, wd, BgiColor.LIGHTCYAN); buf.circle(mx, GY - 28, Math.trunc((wd * 7) / 10), BgiColor.YELLOW); }
      for (let i = 0; i < 4; i++) {
        drawButterfly(buf, 120 + i * 130 + Math.trunc(Math.sin((f + i * 12) * 0.12) * 24), GY - 46 - ((i * 17 + f) % 45), Math.trunc((f + i * 3) / 4) % 2 === 0, i & 1 ? BgiColor.LIGHTMAGENTA : BgiColor.YELLOW);
      }
      for (let i = 0; i < 16; i++) fCross(buf, mx - 110 + ((i * 31 + f * 2) % 220), GY - 14 - ((i * 19 + f) % 120), 1, i & 1 ? BgiColor.LIGHTCYAN : BgiColor.YELLOW);
    }
    buf.line(bx, GY - 28, gx, GY - 28, u ? BgiColor.YELLOW : BgiColor.LIGHTBLUE);
    buf.circle(mx, GY - 28, 12 + (f % 12), u ? BgiColor.LIGHTGREEN : BgiColor.LIGHTBLUE);
    drawBoy(buf, bx, GY, 3, false, Math.trunc(f / 5), f);
    drawGirl(buf, gx, GY, u ? 3 : 2, 0, 0, Math.trunc(f / 5), false, f);
    drawCues(buf, f, [
      { until: 75, col: BgiColor.LIGHTCYAN, lbl: 'Narrator', l1: 'He meets a nature spirit.', l2: 'Their shared light grows.' },
      { until: 999, col: BgiColor.YELLOW, lbl: 'Narrator', l1: 'Together they fill the', l2: 'woods with radiant life.' },
    ]);
    drawShutter(buf, f, dur, false); return;
  }

  if (id === 'scene4') {
    const sol = f >= 90; const al = f < 55 ? 2 : f < 140 ? (f % 8 < 4 ? 2 : 1) : (f % 5 === 0 ? 2 : 1);
    drawBackdrop(buf, f, false, 24, sol ? 4 : 3);
    buf.circle(315, GY - 30, 68 + (f % 12), BgiColor.BLUE);
    buf.arc(315, GY - 30, 15, 165, 86, BgiColor.DARKGRAY);
    drawLand(buf, sol ? 1 : 2, sol ? 1 : 2, f, 270, BgiColor.LIGHTBLUE, 360, BgiColor.CYAN);
    for (let i = 0; i < 11; i++) drawFlower(buf, 64 + i * 50, GY, sol ? 2 : 3, sol ? (i & 1 ? BgiColor.LIGHTBLUE : BgiColor.MAGENTA) : (i & 1 ? BgiColor.YELLOW : BgiColor.LIGHTMAGENTA));
    for (let i = 0; i < 18; i++) buf.putpixel(40 + ((i * 37 + Math.trunc(Math.sin((f + i * 5) * 0.08) * 14)) % 560), 70 + ((f + i * 19) % 280), i % 3 === 0 ? BgiColor.LIGHTMAGENTA : i % 3 === 1 ? BgiColor.LIGHTCYAN : BgiColor.LIGHTBLUE);
    for (let i = 0; i < 10; i++) buf.putpixel(262 + ((i * 7) % 18), GY - 12 - ((f * 2 + i * 11) % 72), i & 1 ? BgiColor.DARKGRAY : BgiColor.LIGHTBLUE);
    if (f % 3 !== 0) buf.line(284, GY - 26, 346, GY - 26, BgiColor.BLUE);
    drawBoy(buf, 270, GY, al, false, 0, f);
    drawGirl(buf, 360, GY, sol ? 1 : 2, 0, 0, 0, false, f);
    drawCues(buf, f, [
      { until: 62, col: BgiColor.YELLOW, lbl: 'Narrator', l1: 'Slowly, his light fades.', l2: 'Last of an unstable kind.' },
      { until: 116, col: BgiColor.LIGHTCYAN, lbl: 'Narrator', l1: 'The woods dim under quiet', l2: 'moonlight as she worries.' },
      { until: 166, col: BgiColor.LIGHTGREEN, lbl: 'Girl:', l1: '"Are you okay?"', l2: '' },
      { until: 999, col: BgiColor.LIGHTCYAN, lbl: 'Boy:', l1: '"I\'m running out of time."', l2: '' },
    ]);
    drawShutter(buf, f, dur, false); return;
  }

  if (id === 'scene5') {
    drawBackdrop(buf, f, false, 18, 3);
    drawLand(buf, 1, 1, f, f < 65 ? 272 + Math.trunc(f / 3) : 0, BgiColor.LIGHTBLUE, 344, BgiColor.LIGHTGREEN);
    for (let i = 0; i < 10; i++) drawFlower(buf, 70 + i * 54, GY, 2, BgiColor.LIGHTMAGENTA);
    if (f < 65) {
      drawBoy(buf, 272 + Math.trunc(f / 3), GY, f < 36 ? 2 : f & 1 ? 0 : 1, true, 0, f);
      if (f > 36) for (let i = 0; i < 24; i++) buf.putpixel(280 + ((i * 9) % 30), GY - 10 - (((f - 36) * 3 + i * 7) % 105), i & 1 ? BgiColor.WHITE : BgiColor.LIGHTCYAN);
      drawGirl(buf, 366 - Math.trunc(f / 3), GY, 1, 0, 0, 0, false, f);
    } else if (f < 150) {
      for (let i = 0; i < 16; i++) buf.putpixel(288 + ((i * 11) % 42), GY - 60 - (((f - 65) * 2 + i * 14) % 145), i & 1 ? BgiColor.LIGHTGREEN : BgiColor.LIGHTCYAN);
      drawGirl(buf, 344, GY, 1, 1, 0, 0, false, f);
    } else {
      drawGirl(buf, 336, GY, 1, 2, 0, 0, false, f);
      for (let i = 0; i < 24; i++) {
        const tx = 282 + ((i * 17 + Math.trunc(Math.sin((f + i) * 0.2) * 8)) % 112);
        const ty = GY - 36 + ((f - 150 + i * 7) % 38);
        const tc = i & 1 ? BgiColor.LIGHTCYAN : BgiColor.YELLOW;
        buf.putpixel(tx, ty, tc); buf.circle(tx, ty, 1, tc);
      }
    }
    drawCues(buf, f, [
      { until: 65, col: BgiColor.YELLOW, lbl: 'Narrator', l1: 'He reaches out to her,', l2: 'then vanishes into thin air.' },
      { until: 150, col: BgiColor.LIGHTCYAN, lbl: 'Narrator', l1: 'Alone, she gazes upward', l2: 'toward his fading star.' },
      { until: 999, col: BgiColor.YELLOW, lbl: 'Narrator', l1: 'She sinks to the ground,', l2: 'weeping glowing tears.' },
    ]);
    drawShutter(buf, f, dur, false); return;
  }

  if (id === 'scene6') {
    const lift = f < 115 ? Math.trunc((f * 76) / 115) : 76;
    const wr = (f * 5) % 360;
    drawBackdrop(buf, f, true, 48, 5);
    drawLand(buf, 2, 2, f, 320, BgiColor.YELLOW, 0, 0);
    drawLushMeadow(buf, f);
    fRings3(buf, 320, GY - 10 - lift, wr, BgiColor.LIGHTGREEN, Math.trunc((wr * 65) / 100), BgiColor.LIGHTCYAN, Math.trunc((wr * 35) / 100), BgiColor.YELLOW);
    for (let i = 0; i < 28; i++) fCross(buf, 40 + ((i * 43 + f) % 560), GY - ((f * 2 + i * 19) % 250), 2, i & 1 ? BgiColor.YELLOW : BgiColor.LIGHTCYAN);
    if (f >= 55) {
      for (let i = 0; i < 5; i++) drawButterfly(buf, 85 + i * 110 + Math.trunc(Math.sin((f + i * 11) * 0.1) * 20), GY - 38 - ((i * 19 + f) % 55), Math.trunc((f + i * 2) / 4) % 2 === 0, i & 1 ? BgiColor.LIGHTMAGENTA : BgiColor.YELLOW);
      for (let i = 0; i < 3; i++) drawBird(buf, ((f * 2 + i * 190) % 620) + 10, 92 + i * 28 + Math.trunc(Math.sin((f + i * 8) * 0.15) * 6), Math.trunc((f + i * 3) / 6) % 2 === 0, BgiColor.LIGHTCYAN);
    }
    if (f >= 85) {
      drawRabbit(buf, 206, GY, Math.max(0, Math.trunc(Math.sin(f * 0.22) * 5)));
      drawRabbit(buf, 412, GY, Math.max(0, Math.trunc(Math.cos(f * 0.18) * 4)));
    }
    if (f >= 110) drawDeer(buf, 488, GY, f % 28 >= 14 ? 1 : 0);
    if (f < 165) drawGirl(buf, 320, GY, 3, 2, lift, 0, true, f);
    drawCues(buf, f, [
      { until: 70, col: BgiColor.YELLOW, lbl: 'Narrator', l1: 'Suddenly she glows and', l2: 'rises into the moonlight.' },
      { until: 135, col: BgiColor.YELLOW, lbl: 'Narrator', l1: 'She becomes one with nature', l2: 'and awakens woodland life.' },
      { until: 999, col: BgiColor.YELLOW, lbl: 'Narrator', l1: 'He is gone, yet their', l2: 'living forest shines on.' },
    ]);
    drawShutter(buf, f, dur, false); return;
  }

  drawBackdrop(buf, f, true, NSTAR, 6);
  drawLand(buf, 2, 2, f, 0, 0, 0, 0);
  drawLushMeadow(buf, f);
  for (let i = 0; i < 16; i++) fCross(buf, 64 + ((i * 53 + f) % 512), GY - 26 - ((f + i * 23) % 210), 2, i & 1 ? BgiColor.YELLOW : BgiColor.LIGHTCYAN);
  drawBird(buf, 140 + Math.trunc((f * 7) / 5), 96 + Math.trunc(Math.sin(f * 0.14) * 5), Math.trunc(f / 6) % 2 === 0, BgiColor.LIGHTCYAN);
  drawDeer(buf, 488, GY, f % 32 >= 16 ? 1 : 0);
  fCross(buf, 206, 128, 4, BgiColor.LIGHTCYAN); fCross(buf, 434, 128, 4, BgiColor.LIGHTCYAN);
  fTxtSh(buf, 244, 118, 'THE END', BgiColor.YELLOW);
  fTxtSh(buf, 120, 414, 'The forest lives on.', BgiColor.WHITE);
  drawShutter(buf, f, dur, false);
}
