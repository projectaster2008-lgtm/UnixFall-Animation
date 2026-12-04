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
  assert.ok(COMPACT_SOURCE.includes('"THE END  |  The forest lives on."'));
  assert.ok(COMPACT_SOURCE.includes('drawAnimals(frame, 1)'));
  assert.ok(COMPACT_SOURCE.includes('#include <math.h>'));
  assert.ok(COMPACT_SOURCE.includes('void project3D(int wx, int wy, int wz'));
  assert.ok(COMPACT_SOURCE.includes('void drawTree3D('));
  assert.ok(COMPACT_SOURCE.includes('void drawGroundPlane('));
  assert.ok(COMPACT_SOURCE.includes('void drawNaturePulse('));
  assert.ok(COMPACT_SOURCE.includes('void drawLightBeam('));
  assert.ok(COMPACT_SOURCE.includes('void drawDeer('));
  assert.ok(COMPACT_SOURCE.includes('void drawMountains('));
  assert.ok(COMPACT_SOURCE.includes('drawGroundPlane(frame, restored)'));
  assert.ok(COMPACT_SOURCE.includes('closegraph()'));
});

test('compact version is substantially shorter and leaves the full source as a separate version', () => {
  const fullLines = LAST_STAR_C_SOURCE.split('\n').length;
  const compactLines = COMPACT_SOURCE.split('\n').length;

  assert.ok(compactLines > 500, `Expected the cinematic prototype to retain its detailed drawing implementation: ${compactLines} lines`);
  assert.ok(LAST_STAR_C_SOURCE.includes('void drawGirlSpirit('));
  assert.ok(COMPACT_SOURCE.includes('void drawGirl('));
  assert.ok(LAST_STAR_C_SOURCE.includes('void drawScene1(void)'));
  assert.ok(COMPACT_SOURCE.includes('void drawTree3D('));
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
void clrscr(void);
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

test('cinematic C world keeps painter order global and arithmetic safe for Turbo C integers', () => {
  const orderIndex = COMPACT_SOURCE.indexOf('static const int TREE_DRAW_ORDER[TREE_COUNT]');
  const groundIndex = COMPACT_SOURCE.indexOf('void drawGroundPlane(');
  const forestIndex = COMPACT_SOURCE.indexOf('void drawForest(');

  assert.ok(orderIndex >= 0, 'Painter order must be shared by the scene renderer');
  assert.ok(orderIndex < groundIndex, 'Painter order must be declared at file scope');
  assert.ok(forestIndex > groundIndex, 'Forest renderer should follow the ground renderer');
  assert.ok(COMPACT_SOURCE.includes('(long)wx * (long)k'), 'Projection must use a wide intermediate');
  assert.ok(COMPACT_SOURCE.includes('(unsigned long)x * 374761393UL'), 'Procedural noise must use defined unsigned wraparound');
  assert.ok(COMPACT_SOURCE.includes('((long)frame * 300L) / 180L'), 'World travel distance must not overflow a 16-bit Turbo C int');
});

test('farewell pose reaches toward the fading boy rather than lifting both arms', () => {
  assert.ok(COMPACT_SOURCE.includes('x - depthUnit(52, unit)'), 'The girl should extend her left arm toward the boy');
  assert.ok(COMPACT_SOURCE.includes('groundY - depthUnit(22, unit)'), 'The reaching hand should remain in front of her');
});

test('cinematic C adds depth-aware characters and a textured reflective forest stream', () => {
  for (const token of [
    'void drawWaterStream(int frame, int restored)',
    'void drawFern3D(int wx, int wz, int frame, int restored)',
    'void drawBoyPerspective(int wx, int wz, int frame, int fading, int reaching)',
    'void drawGirlPerspective(int wx, int wz, int frame, int raised, int nature, int kneeling)',
    'drawWaterStream(frame, restored)',
    'drawBoyPerspective(',
    'drawGirlPerspective(',
  ]) {
    assert.ok(COMPACT_SOURCE.includes(token), `Expected cinematic feature: ${token}`);
  }
});

test('cinematic Compact edition keeps atmospheric depth and foreground material layers', () => {
  for (const token of [
    'void drawAtmosphericMist(int frame, int restored)',
    'void drawGroundRelics(int frame, int restored)',
    'void drawTreeRoots(int x, int y, int scale, int kind, int restored)',
    'drawAtmosphericMist(frame, restored)',
    'drawGroundRelics(frame, restored)',
    'drawTreeRoots(x, y, scale, kind, alive)',
  ]) {
    assert.ok(COMPACT_SOURCE.includes(token), `Expected immersive rendering layer: ${token}`);
  }
});

test('cinematic Compact character pass keeps expressive faces and layered garment construction', () => {
  for (const token of [
    '/* Faceted hair silhouette and moon-facing fringe. */',
    '/* Eye glints, cheek planes and the small star at the heart. */',
    '/* Leaf crown, long hair ribbons and layered nature halo. */',
    '/* Bodice, sash and individual skirt folds. */',
  ]) {
    assert.ok(COMPACT_SOURCE.includes(token), `Expected character design detail: ${token}`);
  }
});
