import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { LAST_STAR_C_SOURCE } from './lastStarCSource';

const COMPRESSED_SOURCE = fs.readFileSync(
  new URL('./LASTMIN.C', import.meta.url),
  'utf8'
);

const COMPACT_SOURCE = fs.readFileSync(
  new URL('./LASTSTAR_COMPACT.C', import.meta.url),
  'utf8'
);

test('compressed source maximizes reusability and sharply reduces line count vs original and compact', () => {
  const originalLines = LAST_STAR_C_SOURCE.split('\n').length;
  const compactLines = COMPACT_SOURCE.split('\n').length;
  const compressedLines = COMPRESSED_SOURCE.split('\n').length;

  assert.ok(compressedLines < 350, `Expected LASTMIN.C under 350 lines, got ${compressedLines}`);
  assert.ok(compressedLines < originalLines * 0.25, `Expected >75% reduction vs Original (${compressedLines} vs ${originalLines})`);
  assert.ok(compressedLines < compactLines, `Expected LASTMIN.C (${compressedLines}) shorter than LASTSTAR_COMPACT.C (${compactLines})`);
});

test('compressed source retains full Original BGI output features', () => {
  assert.ok(COMPRESSED_SOURCE.includes('#define NSTAR 84'));
  assert.ok(COMPRESSED_SOURCE.includes('#define DELAY2X(ms) ((ms) * 2)'));
  assert.ok(COMPRESSED_SOURCE.includes('gm = VGAMED'));
  assert.ok(COMPRESSED_SOURCE.includes('setviewport(86, 0, 553, 349, 1)'));
  assert.ok(COMPRESSED_SOURCE.includes('setactivepage(p)'));
  assert.ok(COMPRESSED_SOURCE.includes('setvisualpage(p)'));
  assert.ok(COMPRESSED_SOURCE.includes('runScene(240, 42, 1, s1)'));
  assert.ok(COMPRESSED_SOURCE.includes('runScene(180, 42, 0, s2)'));
  assert.ok(COMPRESSED_SOURCE.includes('runScene(180, 42, 0, s3)'));
  assert.ok(COMPRESSED_SOURCE.includes('runScene(220, 44, 0, s4)'));
  assert.ok(COMPRESSED_SOURCE.includes('runScene(240, 42, 0, s5)'));
  assert.ok(COMPRESSED_SOURCE.includes('runScene(200, 42, 0, s6)'));
  assert.ok(COMPRESSED_SOURCE.includes('runScene(120, 42, 0, sEnd)'));
  assert.ok(COMPRESSED_SOURCE.includes('drawDeer('));
  assert.ok(COMPRESSED_SOURCE.includes('drawRabbit('));
  assert.ok(COMPRESSED_SOURCE.includes('sx = x - 31; sy = yp - 56;'));
  assert.ok(COMPRESSED_SOURCE.includes('settextstyle(DEFAULT_FONT, HORIZ_DIR, 2)'));
  assert.ok(COMPRESSED_SOURCE.includes('"THE END"'));
  assert.ok(COMPRESSED_SOURCE.includes('"The forest lives on."'));
  assert.equal(COMPRESSED_SOURCE.toLowerCase().includes('youtu'), false);
  assert.equal(COMPRESSED_SOURCE.includes('WNcsUNKlAKw'), false);
});

test('compressed source uses strict C89 comments without // lines', () => {
  for (const line of COMPRESSED_SOURCE.split('\n')) {
    assert.equal(line.trim().startsWith('//'), false);
  }
});

test('compressed source compiles cleanly under strict ANSI C89 (-Werror) and C++ (-Werror)', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'laststar-min-'));
  try {
    fs.writeFileSync(path.join(tmpDir, 'graphics.h'), `
#define far
#define VGA 9
#define VGAMED 1
#define grOk 0
#define SOLID_FILL 1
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

    const cPath = path.join(tmpDir, 'LASTMIN.C');
    fs.writeFileSync(cPath, COMPRESSED_SOURCE);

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
