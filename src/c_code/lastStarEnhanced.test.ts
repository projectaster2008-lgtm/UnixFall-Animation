import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { LAST_STAR_C_SOURCE } from './lastStarCSource';

const ENHANCED_SOURCE = fs.readFileSync(
  new URL('./LASTENH.C', import.meta.url),
  'utf8'
);

const COMPACT_SOURCE = fs.readFileSync(
  new URL('./LASTSTAR_COMPACT.C', import.meta.url),
  'utf8'
);

test('enhanced compressed source stays compact under 430 lines while adding reusable texture helpers', () => {
  const originalLines = LAST_STAR_C_SOURCE.split('\n').length;
  const compactLines = COMPACT_SOURCE.split('\n').length;
  const enhancedLines = ENHANCED_SOURCE.split('\n').length;

  assert.ok(enhancedLines <= 430, `Expected LASTENH.C <= 430 lines, got ${enhancedLines}`);
  assert.ok(enhancedLines < compactLines, `Expected LASTENH.C (${enhancedLines}) shorter than LASTSTAR_COMPACT.C (${compactLines})`);
  assert.ok(enhancedLines < originalLines * 0.35, `Expected major reduction vs Original (${enhancedLines} vs ${originalLines})`);
});

test('enhanced compressed source includes BGI textures, mountain ridges, mist, pond reflections, 4-phase walk, and emerald rays', () => {
  assert.ok(ENHANCED_SOURCE.includes('gBay[16]'));
  assert.ok(ENHANCED_SOURCE.includes('fDith('));
  assert.ok(ENHANCED_SOURCE.includes('CLOSE_DOT_FILL'));
  assert.ok(ENHANCED_SOURCE.includes('WIDE_DOT_FILL'));
  assert.ok(ENHANCED_SOURCE.includes('SLASH_FILL'));
  assert.ok(ENHANCED_SOURCE.includes('drawMist('));
  assert.ok(ENHANCED_SOURCE.includes('drawPond('));
  assert.ok(ENHANCED_SOURCE.includes('mtn1[16]'));
  assert.ok(ENHANCED_SOURCE.includes('lx[4] = { -5, 0, 5, 0 }'));
  assert.ok(ENHANCED_SOURCE.includes('sx = x - 31; sy = yp - 56;'));
  assert.ok(ENHANCED_SOURCE.includes('runScene(240, 42, 3, s1);'));
  assert.ok(ENHANCED_SOURCE.includes('runScene(180, 42, 1, s2);'));
  assert.ok(ENHANCED_SOURCE.includes('"THE END"'));
  assert.ok(ENHANCED_SOURCE.includes('"The forest lives on."'));
  assert.equal(ENHANCED_SOURCE.toLowerCase().includes('youtu'), false);
});

test('enhanced compressed source uses strict C89 comments without // lines', () => {
  for (const line of ENHANCED_SOURCE.split('\n')) {
    assert.equal(line.trim().startsWith('//'), false);
  }
});

test('enhanced compressed source compiles cleanly under strict ANSI C89 (-Werror) and C++ (-Werror)', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'laststar-enh-'));
  try {
    fs.writeFileSync(path.join(tmpDir, 'graphics.h'), `
#define far
#define VGA 9
#define VGAMED 1
#define grOk 0
#define SOLID_FILL 1
#define SLASH_FILL 4
#define WIDE_DOT_FILL 10
#define CLOSE_DOT_FILL 11
#define DEFAULT_FONT 0
#define HORIZ_DIR 0
#define MAXCOLORS 15
enum COLORS {
  BLACK, BLUE, GREEN, CYAN, RED, MAGENTA, BROWN, LIGHTGRAY,
  DARKGRAY, LIGHTBLUE, LIGHTGREEN, LIGHTCYAN, LIGHTRED, LIGHTMAGENTA, YELLOW, WHITE
};
struct palettetype {
  unsigned char size;
  signed char colors[MAXCOLORS + 1];
};
void initgraph(int *gd, int *gm, const char *path);
int graphresult(void);
char *grapherrormsg(int err);
void closegraph(void);
void cleardevice(void);
void getpalette(struct palettetype far *palette);
void setrgbpalette(int colornum, int red, int green, int blue);
void setbkcolor(int col);
void setcolor(int col);
void setfillstyle(int pat, int col);
void settextstyle(int font, int dir, int charsize);
void setactivepage(int page);
void setvisualpage(int page);
void setviewport(int l, int t, int r, int b, int clip);
void putpixel(int x, int y, int col);
void line(int x1, int y1, int x2, int y2);
void bar(int l, int t, int r, int b);
void ellipse(int x, int y, int sa, int ea, int xr, int yr);
void fillellipse(int x, int y, int rx, int ry);
void fillpoly(int n, int far *pts);
void outtextxy(int x, int y, char *str);
`);
    fs.writeFileSync(path.join(tmpDir, 'conio.h'), `
int kbhit(void);
int getch(void);
void clrscr(void);
int cprintf(const char *fmt, ...);
`);
    fs.writeFileSync(path.join(tmpDir, 'dos.h'), 'void delay(unsigned ms);\n');

    const cPath = path.join(tmpDir, 'LASTENH.C');
    fs.writeFileSync(cPath, ENHANCED_SOURCE);

    execFileSync('gcc', [
      '-x', 'c', '-std=c89', '-pedantic-errors', '-Wall', '-Wextra',
      '-Werror', '-fsyntax-only', '-I', tmpDir, cPath
    ], { encoding: 'utf8' });
    execFileSync('gcc', [
      '-x', 'c++', '-Wall', '-Wextra', '-Werror',
      '-fsyntax-only', '-I', tmpDir, cPath
    ], { encoding: 'utf8' });
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
