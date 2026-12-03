import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { LAST_STAR_C_SOURCE } from './lastStarCSource';

test('Turbo C source uses VGAMED double buffering, moonlight palette, and all 6 scenes', () => {
  assert.ok(LAST_STAR_C_SOURCE.includes('#include <graphics.h>'));
  assert.ok(LAST_STAR_C_SOURCE.includes('int gd = VGA, gm = VGAMED;'));
  assert.ok(LAST_STAR_C_SOURCE.includes('findBGIPath(bgiPath)'));
  assert.ok(LAST_STAR_C_SOURCE.includes('initMoonlightPalette()'));
  assert.ok(LAST_STAR_C_SOURCE.includes('setactivepage(gDrawPage)'));
  assert.ok(LAST_STAR_C_SOURCE.includes('setvisualpage(gDrawPage)'));
  assert.ok(LAST_STAR_C_SOURCE.includes('initgraph(&gd, &gm, bgiPath)'));
  assert.ok(LAST_STAR_C_SOURCE.includes('closegraph()'));
  assert.ok(LAST_STAR_C_SOURCE.includes('#define FRAME_DELAY(ms) ((ms) * 2)'));
  assert.ok(LAST_STAR_C_SOURCE.includes('drawGirlSpirit(320, GROUND_Y, 3, 2, lift, 0, 1);'));

  for (let i = 1; i <= 6; i++) {
    assert.ok(LAST_STAR_C_SOURCE.includes(`void drawScene${i}(void)`));
    assert.equal(LAST_STAR_C_SOURCE.includes(`drawText(16, 16, "Scene ${i}:`), false);
  }
  assert.ok(LAST_STAR_C_SOURCE.includes('void drawButterfly('));
  assert.ok(LAST_STAR_C_SOURCE.includes('void drawBird('));
  assert.ok(LAST_STAR_C_SOURCE.includes('void drawRabbit('));
  assert.ok(LAST_STAR_C_SOURCE.includes('void drawDeer('));
});

test('Turbo C source keeps background music separate, keeps borderless subtitles without box, includes end scene, and draws diagonal arm with green star tip', () => {
  assert.equal(LAST_STAR_C_SOURCE.toLowerCase().includes('youtu'), false);
  assert.equal(LAST_STAR_C_SOURCE.includes('WNcsUNKlAKw'), false);
  assert.equal(LAST_STAR_C_SOURCE.includes('drawTitle('), false);
  assert.ok(LAST_STAR_C_SOURCE.includes('void drawEndScreen(void)'));
  assert.ok(LAST_STAR_C_SOURCE.includes('if (!gQuit) drawEndScreen();'));
  assert.equal(LAST_STAR_C_SOURCE.includes('bar(32, 396, 608, 466)'), false);
  assert.equal(LAST_STAR_C_SOURCE.includes('rectangle(32, 396, 608, 466)'), false);
  assert.ok(LAST_STAR_C_SOURCE.includes('void drawSubtitles('));
  assert.ok(LAST_STAR_C_SOURCE.includes('"\\"Are you okay?\\""'));
  assert.ok(LAST_STAR_C_SOURCE.includes('"\\"I\'m running out of time.\\""'));
  assert.equal(LAST_STAR_C_SOURCE.includes('"THE LAST STAR"'), false);
  assert.ok(LAST_STAR_C_SOURCE.includes('"THE END"'));
  assert.ok(LAST_STAR_C_SOURCE.includes('line(x - 7, yPos - 30, x - 26, yPos - 51);'));
  assert.ok(LAST_STAR_C_SOURCE.includes('starX = x - 31;'));
  assert.ok(LAST_STAR_C_SOURCE.includes('starY = yPos - 56;'));
  assert.ok(LAST_STAR_C_SOURCE.includes('drawStarCross(starX, starY, 4, LIGHTGREEN);'));
});

test('Turbo C source has no unescaped double-double quotes or C99 // comments', () => {
  assert.equal(LAST_STAR_C_SOURCE.includes('""Are you okay?""'), false);
  const lines = LAST_STAR_C_SOURCE.split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    assert.equal(trimmed.startsWith('//'), false, `Found C++ comment: ${trimmed}`);
  }
});

test('Turbo C source compiles cleanly under strict ANSI C89 (-x c) and C++ (-x c++)', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'laststar-c89-'));
  try {
    fs.writeFileSync(
      path.join(tmpDir, 'graphics.h'),
      `
#define far
#define DETECT 0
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
void rectangle(int l, int t, int r, int b);
void bar(int l, int t, int r, int b);
void circle(int x, int y, int r);
void arc(int x, int y, int sa, int ea, int r);
void ellipse(int x, int y, int sa, int ea, int xr, int yr);
void fillellipse(int x, int y, int rx, int ry);
void fillpoly(int n, int far *pts);
void outtextxy(int x, int y, char *str);
`
    );
    fs.writeFileSync(
      path.join(tmpDir, 'conio.h'),
      `
int kbhit(void);
int getch(void);
void clrscr(void);
int cprintf(const char *fmt, ...);
`
    );
    fs.writeFileSync(
      path.join(tmpDir, 'dos.h'),
      `
void delay(unsigned ms);
`
    );
    const cPath = path.join(tmpDir, 'LASTSTAR.C');
    fs.writeFileSync(cPath, LAST_STAR_C_SOURCE);

    execFileSync(
      'gcc',
      ['-x', 'c', '-std=c89', '-pedantic-errors', '-Wall', '-Wextra', '-fsyntax-only', '-I', tmpDir, cPath],
      { encoding: 'utf8' }
    );
    execFileSync(
      'gcc',
      ['-x', 'c++', '-Wall', '-Wextra', '-fsyntax-only', '-I', tmpDir, cPath],
      { encoding: 'utf8' }
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
