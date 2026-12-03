import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { LAST_STAR_C_SOURCE } from './lastStarCSource';

const COMPACT_SOURCE = fs.readFileSync(
  new URL('./LASTSTAR_COMPACT.C', import.meta.url),
  'utf8'
);

test('compact source keeps the seven-scene story and shared frame runner', () => {
  assert.ok(COMPACT_SOURCE.includes('#include <graphics.h>'));
  assert.ok(COMPACT_SOURCE.includes('int gm = VGAMED;'));
  assert.ok(COMPACT_SOURCE.includes('setactivepage(drawPage)'));
  assert.ok(COMPACT_SOURCE.includes('setvisualpage(drawPage)'));
  assert.ok(COMPACT_SOURCE.includes('void playScene(int frames, SceneFrame drawFrame)'));
  assert.ok(COMPACT_SOURCE.includes('void sceneSeven(int frame)'));
  assert.ok(COMPACT_SOURCE.includes('playScene(240, sceneOne);'));
  assert.ok(COMPACT_SOURCE.includes('playScene(180, sceneTwo);'));
  assert.ok(COMPACT_SOURCE.includes('playScene(220, sceneFour);'));
  assert.ok(COMPACT_SOURCE.includes('playScene(120, sceneSeven);'));
  assert.ok(COMPACT_SOURCE.includes('caption("THE END")') || COMPACT_SOURCE.includes('"THE END"'));
  assert.ok(COMPACT_SOURCE.includes('drawAnimals(frame)'));
  assert.ok(COMPACT_SOURCE.includes('closegraph()'));
});

test('compact version is substantially shorter and leaves the full source as a separate version', () => {
  const fullLines = LAST_STAR_C_SOURCE.split('\n').length;
  const compactLines = COMPACT_SOURCE.split('\n').length;

  assert.ok(compactLines < fullLines * 0.5, `Expected compact source to be under half the full source: ${compactLines} vs ${fullLines}`);
  assert.ok(LAST_STAR_C_SOURCE.includes('void drawGirlSpirit('));
  assert.ok(COMPACT_SOURCE.includes('void drawGirl('));
});

test('compact source uses C89-compatible comments and declarations', () => {
  for (const line of COMPACT_SOURCE.split('\n')) {
    assert.equal(line.trim().startsWith('//'), false);
  }
});

test('compact Turbo C source compiles as strict ANSI C89 and C++ against BGI stubs', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'laststar-compact-'));
  try {
    fs.writeFileSync(path.join(tempDir, 'graphics.h'), `
#define far
#define VGA 9
#define VGAMED 1
#define grOk 0
#define SOLID_FILL 1
#define DEFAULT_FONT 0
#define HORIZ_DIR 0
enum COLORS {
  BLACK, BLUE, GREEN, CYAN, RED, MAGENTA, BROWN, LIGHTGRAY,
  DARKGRAY, LIGHTBLUE, LIGHTGREEN, LIGHTCYAN, LIGHTRED,
  LIGHTMAGENTA, YELLOW, WHITE
};
void initgraph(int *gd, int *gm, const char *path);
int graphresult(void);
char *grapherrormsg(int err);
void closegraph(void);
void cleardevice(void);
void setrgbpalette(int c, int r, int g, int b);
void setbkcolor(int c);
void setcolor(int c);
void setfillstyle(int p, int c);
void settextstyle(int f, int d, int s);
void setactivepage(int p);
void setvisualpage(int p);
void setviewport(int l, int t, int r, int b, int clip);
void putpixel(int x, int y, int c);
void line(int x1, int y1, int x2, int y2);
void rectangle(int l, int t, int r, int b);
void bar(int l, int t, int r, int b);
void circle(int x, int y, int r);
void arc(int x, int y, int sa, int ea, int r);
void ellipse(int x, int y, int sa, int ea, int xr, int yr);
void fillellipse(int x, int y, int rx, int ry);
void fillpoly(int n, int far *pts);
void outtextxy(int x, int y, char *message);
`);
    fs.writeFileSync(path.join(tempDir, 'conio.h'), `
int kbhit(void);
int getch(void);
int cprintf(const char *format, ...);
`);
    fs.writeFileSync(path.join(tempDir, 'dos.h'), 'void delay(unsigned ms);\n');

    const sourcePath = path.join(tempDir, 'LASTSTAR_COMPACT.C');
    fs.writeFileSync(sourcePath, COMPACT_SOURCE);

    execFileSync('gcc', [
      '-x', 'c', '-std=c89', '-pedantic-errors', '-Wall', '-Wextra',
      '-Werror', '-fsyntax-only', '-I', tempDir, sourcePath
    ], { encoding: 'utf8' });
    execFileSync('gcc', [
      '-x', 'c++', '-Wall', '-Wextra', '-Werror',
      '-fsyntax-only', '-I', tempDir, sourcePath
    ], { encoding: 'utf8' });
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
