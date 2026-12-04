/* ==========================================================================
 * THE LAST STAR - Enhanced Compressed Edition (Borland Turbo C++ 3.0)
 * Adds BGI Bayer dithered sky, mountain silhouettes, bark & foliage texture,
 * drifting mist, moonlit pond reflection, 4-phase motion & emerald star rays
 * using compact reusable helpers under 430 lines.
 * Compile: Alt+F9 (enable Graphics Library) | Run: Ctrl+F9 | SPACE/ESC control
 * ========================================================================== */
#include <graphics.h>
#include <conio.h>
#include <dos.h>
#include <stdlib.h>
#include <math.h>
#include <stdio.h>
#include <string.h>

#define SW 640
#define SH 480
#define GY 360
#define NSTAR 84
#define DELAY2X(ms) ((ms) * 2)
#define FX(x) ((int)(((long)(x) * 350L) / 480L))

typedef struct { int x, y, cy, ap, die, br; } Star;
typedef struct { int x, y, h, lean; } Tree;
typedef struct { int until, col; const char *lbl, *l1, *l2; } Cue;
typedef void (*SceneFn)(int f, int dur);

static Star gS[NSTAR];
static Tree gT[10];
static int gVis = 0, gQuit = 0;
static const int gBay[16] = { 0,8,2,10, 12,4,14,6, 3,11,1,9, 15,7,13,5 };

static int fitR(int r) { int v = (int)(((long)r * 350L + 240L) / 480L); return (r > 0 && v < 1) ? 1 : v; }
static void fDot(int x, int y, int c) { putpixel(FX(x), FX(y), c); }
static void fLn(int x1, int y1, int x2, int y2, int c) { setcolor(c); line(FX(x1), FX(y1), FX(x2), FX(y2)); }
static void fCirc(int x, int y, int r, int c) { int v = fitR(r); setcolor(c); ellipse(FX(x), FX(y), 0, 360, v, v); }
static void fArc(int x, int y, int a1, int a2, int r, int c) { int v = fitR(r); setcolor(c); ellipse(FX(x), FX(y), a1, a2, v, v); }
static void fEllP(int x, int y, int rx, int ry, int f, int e, int pat) { setcolor(e); setfillstyle(pat, f); fillellipse(FX(x), FX(y), fitR(rx), fitR(ry)); }
static void fEll(int x, int y, int rx, int ry, int f, int e) { fEllP(x, y, rx, ry, f, e, SOLID_FILL); }
static void fBarP(int l, int t, int r, int b, int c, int pat) { setfillstyle(pat, c); bar(FX(l), FX(t), FX(r), FX(b)); }
static void fBar(int l, int t, int r, int b, int c) { fBarP(l, t, r, b, c, SOLID_FILL); }
static void fCross(int x, int y, int r, int c) { fLn(x - r, y, x + r, y, c); fLn(x, y - r, x, y + r, c); }
static void fRings3(int x, int y, int r1, int c1, int r2, int c2, int r3, int c3) { fCirc(x, y, r1, c1); fCirc(x, y, r2, c2); fCirc(x, y, r3, c3); }
static void fTxtSh(int x, int y, const char *s, int c) { setcolor(BLACK); outtextxy(FX(x + 2), FX(y + 2), (char *)s); setcolor(c); outtextxy(FX(x), FX(y), (char *)s); }
static void fPolyP(int ox, int oy, int n, const int *p, int f, int e, int pat) {
    static int far fp[20];
    int i;
    for (i = 0; i < n * 2; i += 2) { fp[i] = FX(ox + p[i]); fp[i + 1] = FX(oy + p[i + 1]); }
    setcolor(e); setfillstyle(pat, f); fillpoly(n, fp);
}
static void fPoly(int ox, int oy, int n, const int *p, int f, int e) { fPolyP(ox, oy, n, p, f, e, SOLID_FILL); }
static void fQuad(int x0, int y0, int x1, int y1, int x2, int y2, int x3, int y3, int f, int e) {
    int p[8]; p[0] = x0; p[1] = y0; p[2] = x1; p[3] = y1; p[4] = x2; p[5] = y2; p[6] = x3; p[7] = y3;
    fPoly(0, 0, 4, p, f, e);
}
static void fDith(int l, int t, int r, int b, int c1, int c2, int lv, int step) {
    int x, y;
    for (y = t; y <= b; y += step) for (x = l; x <= r; x += step) fDot(x, y, gBay[((y & 3) << 2) + (x & 3)] < lv ? c1 : c2);
}

static int findBGI(char *out) {
    static const char *dirs[6] = { "C:\\TURBOC3\\BGI", "C:\\BGI", "C:\\TC\\BGI", "BGI", "..\\BGI", "" };
    char fn[80]; FILE *fp; int i;
    for (i = 0; i < 6; i++) {
        if (dirs[i][0]) sprintf(fn, "%s\\EGAVGA.BGI", dirs[i]); else strcpy(fn, "EGAVGA.BGI");
        fp = fopen(fn, "rb"); if (fp) { fclose(fp); strcpy(out, dirs[i]); return 1; }
    }
    out[0] = '\0'; return 0;
}

static void initWorld(void) {
    static const int moon[48] = { 0,0,0, 5,8,19, 8,23,22, 14,31,38, 29,15,23, 24,19,34, 16,14,19, 39,43,50, 14,17,25, 24,34,54, 26,44,39, 41,54,61, 49,34,43, 44,40,58, 60,56,43, 60,61,63 };
    static const int tx[10] = { 46, 108, 178, 244, 396, 462, 522, 590, 76, 558 }, th[10] = { 148, 184, 132, 164, 168, 140, 186, 150, 108, 118 };
    struct palettetype pal; int i;
    getpalette(&pal);
    if (pal.size >= 16) for (i = 0; i < 16; i++) setrgbpalette((int)pal.colors[i], moon[i * 3], moon[i * 3 + 1], moon[i * 3 + 2]);
    srand(1993);
    for (i = 0; i < NSTAR; i++) { gS[i].x = 18 + rand() % 604; gS[i].y = 18 + rand() % 210; gS[i].cy = 36 + rand() % 334; gS[i].ap = 22 + (i * 7) % 48; gS[i].die = 86 + (i * 13) % 66; gS[i].br = (i % 3 == 0); }
    gS[0].x = 320; gS[0].y = 148; gS[0].cy = 148; gS[0].ap = 24; gS[0].die = 9999;
    for (i = 0; i < 10; i++) { gT[i].x = tx[i]; gT[i].y = GY; gT[i].h = th[i]; gT[i].lean = (i & 1) ? 12 : -10; }
}

static void drawMist(int f, int rad) {
    int i, mx, my, w, c = rad ? CYAN : DARKGRAY;
    for (i = 0; i < 7; i++) {
        mx = ((i * 96 + f * (i & 1 ? 1 : 2)) % 680) - 40;
        my = GY - 42 + (i % 3) * 14 + (int)(sin((f + i * 9) * 0.08) * 2);
        w = 64 + (i % 3) * 18;
        fDith(mx, my, mx + w, my + 2, c, BLUE, 7, 2);
    }
}

static void drawBackdrop(int f, int rad, int sn, int sm) {
    static const int mtn1[16] = { 0,GY, 74,254, 152,298, 240,236, 336,292, 434,242, 540,286, 639,GY };
    static const int mtn2[14] = { 0,GY, 118,288, 210,318, 304,268, 412,312, 518,274, 639,GY };
    int i, col;
    fBarP(0, 108, SW - 1, 216, BLUE, WIDE_DOT_FILL);
    fBarP(0, 217, SW - 1, GY, rad ? DARKGRAY : BLUE, CLOSE_DOT_FILL);
    fRings3(548, 66, 42 + ((f % 18) >= 9), rad ? LIGHTBLUE : BLUE, 31, rad ? LIGHTCYAN : DARKGRAY, 22, LIGHTBLUE);
    fEll(548, 66, 13, 13, WHITE, LIGHTCYAN); fEll(543, 64, 10, 11, BLUE, BLUE);
    for (i = 0; i < sn; i++) {
        col = sm == 0 ? ((i & 1) ? LIGHTGRAY : LIGHTCYAN) : sm == 1 ? LIGHTBLUE : sm == 2 ? ((i % 3 == 0) ? YELLOW : LIGHTCYAN)
            : sm == 3 ? LIGHTGRAY : sm == 4 ? ((i & 1) ? DARKGRAY : LIGHTBLUE) : sm == 5 ? ((i & 1) ? YELLOW : LIGHTCYAN)
            : (((i + f / 6) & 1) ? LIGHTBLUE : ((i % 3 == 0) ? YELLOW : LIGHTCYAN));
        fDot(gS[i].x, gS[i].y, col);
        if (gS[i].br && ((f + i) % 16) < 4) fCross(gS[i].x, gS[i].y, 1, WHITE);
    }
    if (rad) for (i = 0; i < 4; i++) {
        fArc(220 + i * 55 + (int)(sin((f + i * 14) * 0.08) * 18), 136 + i * 16, 55, 125, 118, (i & 1) ? CYAN : BLUE);
        fArc(220 + i * 55 + (int)(sin((f + i * 14) * 0.08) * 18), 140 + i * 16, 62, 118, 112, LIGHTBLUE);
    }
    fPolyP(0, 0, 8, mtn1, BLUE, DARKGRAY, CLOSE_DOT_FILL);
    fPolyP(0, 0, 7, mtn2, BLUE, rad ? CYAN : DARKGRAY, SLASH_FILL);
    for (i = 1; i < 8; i += 2) fLn(mtn1[i * 2 - 2], mtn1[i * 2 - 1], mtn1[i * 2], mtn1[i * 2 + 1], rad ? LIGHTBLUE : DARKGRAY);
    drawMist(f, rad);
}

static void drawPond(int f, int lvl, int ax1, int ac1, int ax2, int ac2) {
    int y, w, rx, sh, dy, hw, lx, rx2;
    fEll(320, GY + 11, 210, 9, lvl ? BLUE : BLACK, lvl >= 2 ? LIGHTBLUE : CYAN);
    for (y = GY + 5; y <= GY + 17; y += 2) {
        dy = y - (GY + 11); hw = 202 - dy * dy * 3;
        sh = (int)(sin(f * 0.16 + y * 0.7) * 4);
        w = 8 + (y - GY) / 2;
        lx = 468 + sh - w; rx2 = 468 + sh + w;
        if (lx >= 320 - hw && rx2 <= 320 + hw) fLn(lx, y, rx2, y, (y % 4 == 1) ? LIGHTCYAN : LIGHTBLUE);
        if (lvl >= 1 && hw > 40) { rx = 140 + ((y * 37 + f * 3) % (hw * 2 - 50)); if (rx > 320 - hw && rx + 18 < 320 + hw) fLn(rx, y, rx + 12 + (y & 3) * 2, y, (y % 6 == 0) ? YELLOW : LIGHTBLUE); }
        if (ax1 > 320 - hw + 18 && ax1 < 320 + hw - 18 && ac1 > 0) fLn(ax1 + sh - 10, y, ax1 + sh + 10, y, ac1);
        if (ax2 > 320 - hw + 18 && ax2 < 320 + hw - 18 && ac2 > 0) fLn(ax2 - sh - 10, y, ax2 - sh + 10, y, ac2);
    }
}

static void drawGround(int lvl, int f, int ax1, int ac1, int ax2, int ac2) {
    int lc = lvl == 0 ? DARKGRAY : (lvl == 1 ? CYAN : LIGHTGREEN), x;
    fBar(0, GY + 2, SW - 1, SH - 1, lvl ? GREEN : BLACK);
    if (lvl) {
        fDith(0, GY + 3, 108, GY + 19, lvl >= 2 ? LIGHTGREEN : CYAN, GREEN, 3, 3);
        fDith(532, GY + 3, SW - 1, GY + 19, lvl >= 2 ? LIGHTGREEN : CYAN, GREEN, 3, 3);
        fDith(0, GY + 100, SW - 1, SH - 1, lvl >= 2 ? LIGHTGREEN : CYAN, GREEN, 3, 3);
    }
    fLn(0, GY, SW - 1, GY, lc);
    fArc(165, GY + 200, 68, 112, 214, lc); fArc(475, GY + 210, 68, 112, 224, lc);
    if (!lvl) { fLn(0, GY + 1, SW - 1, GY + 1, BLUE); for (x = 24; x < 620; x += 64) { fLn(x, GY + 14, x + 10, GY + 14, DARKGRAY); fDot(x + 28, GY + 26, BLUE); } }
    else for (x = 14; x < 626; x += 28) { fLn(x, GY + 24, x + 8, GY + 24, LIGHTGREEN); if (lvl >= 2 && (x % 56) == 14) fDot(x + 16, GY + 31, LIGHTCYAN); }
    drawPond(f, lvl, ax1, ac1, ax2, ac2);
}

static void drawTree(Tree t, int ph, int f) {
    int top = t.y - t.h, br = t.y - (t.h * 2) / 3, bc = ph ? BROWN : DARKGRAY, sw = (int)(sin((f + t.x) * 0.05) * 2);
    fQuad(t.x - 8, t.y, t.x - 3, top + 26, t.x + 3, top + 26, t.x + 8, t.y, bc, ph ? LIGHTGRAY : DARKGRAY);
    fLn(t.x - 4, t.y - 4, t.x - 1, top + 34, DARKGRAY);
    fLn(t.x + 2, t.y - 6, t.x + 1, top + 40, ph ? LIGHTGRAY : BLUE);
    fLn(t.x - 1, t.y - t.h / 2, t.x + 2, t.y - t.h / 2 + 8, DARKGRAY);
    fLn(t.x, br, t.x - 30 + t.lean, br - 28, bc); fLn(t.x, br - 10, t.x + 30 + t.lean, br - 36, bc);
    fLn(t.x, top + 34, t.x - 19, top + 11, bc); fLn(t.x, top + 34, t.x + 21, top + 13, bc);
    if (ph >= 1) {
        fEll(t.x - 24 + sw, top + 31, 22, 16, GREEN, CYAN);
        fEll(t.x + 24 + sw, top + 29, 22, 16, GREEN, CYAN);
        fEll(t.x + sw, top + 16, 30, 22, ph >= 2 ? LIGHTGREEN : GREEN, LIGHTCYAN);
        fEllP(t.x + sw, top + 14, 23, 15, ph >= 2 ? YELLOW : LIGHTGREEN, ph >= 2 ? LIGHTGREEN : GREEN, CLOSE_DOT_FILL);
    }
    if (ph >= 2) { fCross(t.x - 14 + sw, top + 22, 2, YELLOW); fDot(t.x + 14 + sw, top + 18, LIGHTCYAN); fDot(t.x + 2 + sw, top + 8, WHITE); }
}

static void drawLand(int gl, int tp, int f, int ax1, int ac1, int ax2, int ac2) {
    int i; drawGround(gl, f, ax1, ac1, ax2, ac2); if (tp >= 0) for (i = 0; i < 10; i++) drawTree(gT[i], tp, f);
}
static void drawGrass(int x, int y, int g, int c, int sw) { if (g > 0) { fLn(x, y, x - 4 + sw, y - g, c); fLn(x, y, x + sw / 2, y - g - 3, c); fLn(x, y, x + 4 + sw, y - g, c); } }
static void drawFlower(int x, int y, int bl, int pc) {
    int sh = 9 + bl * 3;
    if (bl <= 0) return;
    fLn(x, y, x, y - sh, LIGHTGREEN); fLn(x, y - 5, x - 4, y - 9, CYAN); fLn(x, y - 6, x + 4, y - 10, CYAN);
    if (bl >= 2) { fEll(x - 4, y - sh, 3, 3, pc, pc); fEll(x + 4, y - sh, 3, 3, pc, pc); fEll(x, y - sh - 4, 3, 3, pc, pc); fEll(x, y - sh + 3, 3, 3, pc, pc); fEll(x, y - sh, 2, 2, YELLOW, WHITE); }
}
static void drawLushMeadow(int f) {
    int i, sw = (int)(sin(f * 0.1) * 2);
    for (i = 0; i < 14; i++) { drawGrass(36 + i * 44, GY, 12, LIGHTGREEN, sw); drawFlower(44 + i * 44, GY, 3, i % 3 == 0 ? YELLOW : (i % 3 == 1 ? LIGHTMAGENTA : LIGHTCYAN)); }
}
static void drawButterfly(int x, int y, int up, int c) { int dy = up ? -3 : 2; fLn(x, y - 2, x, y + 2, WHITE); fEll(x - 3, y + dy, 3, 2, c, WHITE); fEll(x + 3, y + dy, 3, 2, c, WHITE); }
static void drawBird(int x, int y, int up, int c) { int wy = up ? -4 : 3; fLn(x, y, x - 6, y + wy, c); fLn(x, y, x + 6, y + wy, c); fDot(x, y + 1, WHITE); }
static void drawRabbit(int x, int y, int hop) {
    int ry = y - hop;
    fEll(x - 7, ry - 4, 2, 2, WHITE, WHITE); fEll(x, ry - 5, 6, 4, LIGHTGRAY, WHITE); fEll(x + 6, ry - 9, 4, 3, WHITE, LIGHTCYAN);
    fLn(x + 5, ry - 12, x + 4, ry - 18, WHITE); fLn(x + 7, ry - 12, x + 8, ry - 17, LIGHTGRAY); fDot(x + 8, ry - 10, BLUE);
}
static void drawDeer(int x, int y, int bob) {
    int hy = y - 27 + bob;
    fLn(x - 9, y - 10, x - 11, y, LIGHTGRAY); fLn(x - 5, y - 10, x - 6, y, LIGHTGRAY); fLn(x + 7, y - 10, x + 6, y, LIGHTGRAY); fLn(x + 11, y - 10, x + 12, y, LIGHTGRAY);
    fEll(x, y - 14, 13, 6, LIGHTGRAY, WHITE); fEll(x + 13, y - 16, 2, 2, WHITE, WHITE); fQuad(x - 13, y - 14, x - 8, y - 17, x - 12, hy + 2, x - 16, hy + 2, LIGHTGRAY, WHITE);
    fEll(x - 15, hy, 5, 3, WHITE, LIGHTCYAN); fLn(x - 13, hy - 3, x - 10, hy - 8, LIGHTGRAY); fLn(x - 14, hy - 3, x - 16, hy - 11, YELLOW); fLn(x - 15, hy - 7, x - 19, hy - 10, YELLOW); fDot(x - 17, hy - 1, BLUE);
}

static void drawBoy(int x, int y, int al, int reach, int walk, int seed) {
    static const int lx[4] = { -5, 0, 5, 0 }, bob[4] = { 0, 2, 0, 1 }, hair[10] = { -8,-45, -5,-53, 0,-50, 5,-54, 8,-45 };
    int core = al >= 3 ? WHITE : (al == 2 ? LIGHTCYAN : LIGHTGRAY), clk = al >= 3 ? LIGHTCYAN : (al == 2 ? LIGHTBLUE : BLUE), edge = al >= 3 ? WHITE : (al == 2 ? LIGHTCYAN : LIGHTBLUE);
    int ph = walk & 3, leg = lx[ph], by = y - bob[ph], sw = (int)(sin(seed * 0.14) * 3), blink = (seed % 72) > 68;
    int cloak[14];
    if (al <= 0) return;
    cloak[0] = -6; cloak[1] = -34; cloak[2] = 6; cloak[3] = -34; cloak[4] = 13 + sw; cloak[5] = -7; cloak[6] = 5; cloak[7] = -10;
    cloak[8] = 0; cloak[9] = -6; cloak[10] = -5; cloak[11] = -10; cloak[12] = -13 + sw; cloak[13] = -7;
    if (al >= 2) { fCirc(x, by - 30, 24, clk); if (al == 3) { fCirc(x, by - 30, 31, LIGHTBLUE); fCross(x + (int)(cos(seed * 0.16) * 26), by - 30 + (int)(sin(seed * 0.16) * 18), 2, YELLOW); } }
    else { fArc(x, by - 30, 20, 165, 22, LIGHTBLUE); fArc(x, by - 30, 200, 335, 22, DARKGRAY); }
    fPoly(x, by, 7, cloak, clk, edge); fLn(x - 4, by - 7, x - 4 + leg, by, edge); fLn(x + 4, by - 7, x + 4 - leg, by, edge);
    fEll(x, by - 43, 8, 8, core, edge); fPoly(x, by, 5, hair, LIGHTBLUE, core);
    if (!blink) { fDot(x - 3, by - 43, BLUE); fDot(x + 3, by - 43, BLUE); }
    fLn(x - 8, by - 30, x - 16 - sw / 2, by - 19, core);
    if (reach) { fLn(x + 8, by - 30, x + 29, by - 34, core); fCross(x + 31, by - 34, 3, YELLOW); }
    else fLn(x + 8, by - 30, x + 16 + sw / 2, by - 19, core);
}

static void drawGirl(int x, int y, int gl, int pose, int lift, int walk, int out, int seed) {
    static const int lieGown[10] = { -12,-11, 8,-10, 28,-2, 22,0, -10,0 }, lieHair[8] = { -26,-3, -22,-13, -10,-13, -8,-2 }, lx[4] = { -4, 0, 4, 0 }, bob[4] = { 0, 2, 0, 1 };
    int yp = y - lift - (pose == 0 ? bob[walk & 3] : 0), sk = gl >= 2 ? WHITE : LIGHTGRAY, hr = gl >= 2 ? LIGHTGREEN : GREEN, au = gl >= 2 ? LIGHTCYAN : CYAN;
    int leg = lx[walk & 3], sw = (int)(sin(seed * 0.14) * 3), hy, sx, sy, i, rl;
    int hair[10], gown[14];
    if (pose == 2) {
        if (gl >= 2) { fCirc(x - 2, yp - 8, 28, au); fCirc(x - 2, yp - 8, 38, LIGHTGREEN); } else { fArc(x - 2, yp - 6, 15, 165, 28, LIGHTBLUE); fArc(x - 2, yp - 6, 30, 150, 22, CYAN); }
        if (gl >= 3) fCirc(x - 2, yp - 8, 48, YELLOW);
        fPoly(x, yp, 5, lieGown, GREEN, LIGHTGREEN); fPoly(x, yp, 4, lieHair, hr, LIGHTGREEN);
        fEll(x - 17, yp - 9, 6, 5, sk, LIGHTCYAN); fLn(x - 24, yp - 4, x - 14, yp - 6, sk); fLn(x - 12, yp - 7, x - 4, yp - 2, sk); fDot(x - 19, yp - 8, CYAN);
        if (out) { fCross(x - 2, yp - 22, 3, YELLOW); fCross(x + 20, yp - 14, 2, LIGHTCYAN); }
        return;
    }
    hair[0] = -11 + sw; hair[1] = -22; hair[2] = -9; hair[3] = -44; hair[4] = 0; hair[5] = -50; hair[6] = 9; hair[7] = -44; hair[8] = 11 + sw; hair[9] = -22;
    gown[0] = -6; gown[1] = -33; gown[2] = 6; gown[3] = -33; gown[4] = 14 + sw; gown[5] = -5; gown[6] = 5; gown[7] = -7; gown[8] = 0; gown[9] = -4; gown[10] = -5; gown[11] = -7; gown[12] = -14 + sw; gown[13] = -5;
    fCirc(x, yp - 28, 21 + gl * 4, au); if (gl >= 2) fCirc(x, yp - 28, 29 + gl * 4, LIGHTGREEN); if (gl >= 3) fCirc(x, yp - 28, 44, YELLOW);
    fPoly(x, yp, 5, hair, hr, LIGHTGREEN); fPoly(x, yp, 7, gown, GREEN, LIGHTGREEN); fLn(x - 7, yp - 22, x + 7, yp - 22, YELLOW);
    if (!lift) { fLn(x - 4, yp - 5, x - 4 + leg, yp, LIGHTGREEN); fLn(x + 4, yp - 5, x + 4 - leg, yp, LIGHTGREEN); }
    hy = (pose == 1) ? yp - 43 : yp - 41;
    fEll(x, hy, 7, 7, sk, LIGHTCYAN); fLn(x - 5, hy - 8, x, hy - 12, LIGHTGREEN); fLn(x + 5, hy - 8, x, hy - 12, LIGHTGREEN); fDot(x, hy - 11, YELLOW);
    if (pose == 1) {
        fDot(x - 3, hy - 3, BLUE); fDot(x + 3, hy - 3, BLUE);
        fLn(x - 7, yp - 30, x - 26, yp - 51, sk); fLn(x - 6, yp - 30, x - 25, yp - 51, sk); fLn(x - 26, yp - 51, x - 29, yp - 54, sk);
        sx = x - 31; sy = yp - 56;
        fCirc(sx, sy, 10 + (seed % 5), GREEN); fCirc(sx, sy, 6, LIGHTGREEN);
        for (i = 0; i < 8; i++) { rl = (i & 1) ? 7 : 12 + (seed % 4); fLn(sx, sy, sx + (int)(cos(i * 0.785) * rl), sy + (int)(sin(i * 0.785) * rl), (i & 1) ? GREEN : LIGHTGREEN); }
        fDot(sx, sy, WHITE); fLn(x + 7, yp - 30, x + 13, yp - 18, sk);
        return;
    }
    fDot(x - 3, hy, GREEN); fDot(x + 3, hy, GREEN);
    if (out) { fLn(x - 7, yp - 30, x - 24, yp - 38, sk); fLn(x + 7, yp - 30, x + 24, yp - 38, sk); fCross(x - 25, yp - 39, 2, YELLOW); fCross(x + 25, yp - 39, 2, YELLOW); }
    else { fLn(x - 7, yp - 30, x - 16, yp - 20, sk); fLn(x + 7, yp - 30, x + 16, yp - 20, sk); }
}

static void drawCues(int f, const Cue *c, int n) {
    int i;
    settextstyle(DEFAULT_FONT, HORIZ_DIR, 2);
    for (i = 0; i < n; i++) if (f < c[i].until || i == n - 1) {
        fTxtSh(24, 384, c[i].lbl, c[i].col); fTxtSh(24, 412, c[i].l1, WHITE);
        if (c[i].l2[0]) fTxtSh(24, 438, c[i].l2, WHITE);
        break;
    }
}

static void runScene(int dur, int ms, int skip, SceneFn fn) {
    int f, cr, ch, p, skipIn = skip & 1, skipOut = skip & 2;
    for (f = 0; f < dur && !gQuit; f++) {
        if (kbhit()) { ch = getch(); if (ch == 27) { gQuit = 1; return; } if (ch == ' ' || ch == 13) return; }
        p = 1 - gVis; setactivepage(p); setviewport(0, 0, SW - 1, 349, 1); cleardevice(); setviewport(86, 0, 553, 349, 1);
        fn(f, dur);
        cr = (!skipIn && f < 12) ? ((12 - f) * 240) / 12 : (!skipOut && f > dur - 12 ? ((f - (dur - 12)) * 240) / 12 : 0);
        if (cr > 0) { fBar(0, 0, SW - 1, cr, BLACK); fBar(0, SH - 1 - cr, SW - 1, SH - 1, BLACK); fLn(0, cr, SW - 1, cr, BLUE); fLn(0, SH - 1 - cr, SW - 1, SH - 1 - cr, BLUE); }
        setvisualpage(p); gVis = p; delay(DELAY2X(ms));
    }
}

static void s1(int f, int d) {
    static const Cue cues[5] = {
        { 24, LIGHTCYAN, "Narrator", "At first, only darkness.", "" }, { 80, LIGHTCYAN, "Narrator", "Stars awaken the dark sky", "with silver moonlight." },
        { 156, LIGHTCYAN, "Narrator", "One by one, their light", "fades into the night." }, { 192, YELLOW, "Narrator", "Only the last star shines", "alone in the sky." },
        { 999, YELLOW, "Narrator", "It falls to a dark forest", "in a burst of starlight." }
    };
    int i, age, left, col, lone, r, sx, sy, ir, ex, ey; (void)d;
    if (f >= 226) drawBackdrop(f, 0, 20, 0);
    else for (i = 1; i < NSTAR; i++) if (f >= gS[i].ap && f < gS[i].die) {
        age = f - gS[i].ap; left = gS[i].die - f;
        col = left <= 6 ? BLUE : (left <= 14 ? DARKGRAY : (left <= 22 ? LIGHTBLUE : (gS[i].br ? WHITE : LIGHTCYAN)));
        if (left > 22 && age < 5 && gS[i].br) fCross(gS[i].x, gS[i].cy, 2, LIGHTCYAN);
        if (f < 192 || gS[i].cy < GY - 12) fDot(gS[i].x, gS[i].cy, col);
    }
    if (f >= 192) drawLand(0, 0, f, f >= 219 ? 180 : 0, LIGHTCYAN, 0, 0);
    if (f >= 24 && f < 192) {
        lone = f >= 156; r = lone ? 7 + (f % 10) : 4 + (f % 6);
        if (lone) { fCirc(320, 148, r + 11, BLUE); fCirc(320, 148, r + 5, LIGHTBLUE); }
        fCirc(320, 148, r, LIGHTCYAN); fCross(320, 148, r + 6, YELLOW); fEll(320, 148, lone ? 5 : 4, lone ? 5 : 4, WHITE, LIGHTCYAN);
    } else if (f >= 192 && f < 219) {
        sx = 320 - ((f - 192) * 140) / 27; sy = 148 + ((f - 192) * (GY - 154)) / 27;
        fLn(sx, sy, sx - 10, sy - 46, LIGHTCYAN); fLn(sx, sy, sx + 14, sy - 34, LIGHTBLUE); fLn(sx, sy, sx + 8, sy - 64, YELLOW);
        for (i = 0; i < 12; i++) { ex = sx + i * 3 + ((f + i * 5) % 9) - 4; ey = sy - 8 - i * 5; fDot(ex, ey, (i & 1) ? YELLOW : LIGHTCYAN); }
        fEll(sx, sy, 7, 7, WHITE, LIGHTCYAN);
    } else if (f >= 219) {
        ir = (f - 219) * 14; sy = GY - 6 - (f > 228 ? ((f - 228) * 8) / 11 : 0);
        fRings3(180, sy, ir, LIGHTBLUE, (ir * 65) / 100, LIGHTCYAN, (ir * 35) / 100, WHITE);
        for (i = 0; i < 14; i++) fDot(150 + ((i * 19 + f * 3) % 60), GY - 10 - (((f - 219) * 4 + i * 5) % 48), (i & 1) ? YELLOW : WHITE);
        fCross(180, sy, 10 + (f % 5), YELLOW); fEll(180, sy, 9, 9, WHITE, LIGHTCYAN);
    }
    if (f >= 14) drawCues(f, cues, 5);
}

static void s2(int f, int d) {
    static const int fx[8] = { 180, 220, 260, 300, 340, 380, 420, 456 };
    static const Cue cues[2] = { { 90, YELLOW, "Narrator", "From the star, a boy spirit", "rises under pale moonlight." }, { 999, YELLOW, "Narrator", "Each step blooms flowers", "and wakes the silent woods." } };
    int i, bx = f < 52 ? 180 : 180 + ((f - 52) * 280) / (d - 52), bl, sw = (int)(sin(f * 0.1) * 2), cy, rr, al;
    drawBackdrop(f + 240, 0, 20, 0); drawLand(f > 62, -1, f + 240, bx, LIGHTCYAN, 0, 0);
    for (i = 0; i < 10; i++) drawTree(gT[i], f >= 52 ? (bx > gT[i].x - 30) : (f >= 38 && abs(gT[i].x - 180) < (f - 36) * 12), f + 240);
    for (i = 0; i < 8; i++) if (f >= 44 && bx >= fx[i]) {
        bl = (f < 52 ? (f - 44) / 3 : (bx - fx[i]) / 14) + 1; if (bl > 3) bl = 3;
        drawGrass(fx[i] - 12, GY, 9, LIGHTGREEN, sw); drawGrass(fx[i] + 13, GY, 7, CYAN, sw); drawFlower(fx[i], GY, bl, (i % 3 == 0) ? LIGHTMAGENTA : (i % 3 == 1 ? YELLOW : LIGHTRED));
    }
    if (f < 52) {
        cy = GY - 14 - (f < 24 ? (f * 14) / 24 : 14); rr = 34 - (f * 20) / 52;
        fLn(180, GY, 180, GY - 64, LIGHTBLUE); fLn(174, GY, 174, GY - 48, CYAN); fLn(186, GY, 186, GY - 48, CYAN);
        fRings3(180, cy, rr, YELLOW, (rr * 7) / 10, LIGHTCYAN, rr / 2, WHITE);
        for (i = 0; i < 10; i++) fDot(180 + (int)(cos(f * 0.25 + i * 0.63) * (rr + 4)), cy + (int)(sin(f * 0.25 + i * 0.63) * (rr / 2)), (i & 1) ? YELLOW : WHITE);
        if (f < 26) fEll(180, cy, 8 - f / 5, 8 - f / 5, WHITE, LIGHTCYAN);
        if (f >= 12) { al = f < 25 ? 1 : (f < 39 ? 2 : 3); drawBoy(180, GY, al, 0, 0, f); }
        if (f >= 38) fCirc(180, GY - 24, (f - 38) * 12, LIGHTCYAN);
    } else {
        fCirc(bx, GY, 8 + (f % 10), LIGHTCYAN); drawBoy(bx, GY, 3, 0, (f - 52) / 5, f);
    }
    drawCues(f, cues, 2);
}

static void s3(int f, int d) {
    static const Cue cues[2] = { { 75, LIGHTCYAN, "Narrator", "He meets a nature spirit.", "Their shared light grows." }, { 999, YELLOW, "Narrator", "Together they fill the", "woods with radiant life." } };
    int i, u = f >= 65, wd = u ? (f - 65) * 9 : 0, bx, gx, mx, fx, bl, sw = (int)(sin(f * 0.1) * 2); (void)d;
    bx = f < 75 ? 180 + (f * 95) / 75 : 275 + (int)(sin(((f - 75) / 105.0) * 4.71) * 60);
    gx = f < 75 ? 460 - (f * 95) / 75 : 365 + (int)(sin(((f - 75) / 105.0) * 4.71) * 42);
    mx = (bx + gx) / 2;
    drawBackdrop(f, u, u ? 44 : 24, u ? 2 : 1); drawLand(u ? 2 : 1, -1, f, bx, LIGHTCYAN, gx, u ? YELLOW : LIGHTGREEN);
    for (i = 0; i < 10; i++) drawTree(gT[i], (u && wd >= abs(gT[i].x - 320)) ? 2 : 1, f);
    for (i = 0; i < 13; i++) {
        fx = 56 + i * 46; bl = u && wd >= abs(fx - 320);
        drawGrass(fx - 12, GY, bl ? 11 : 6, bl ? LIGHTGREEN : CYAN, sw); drawFlower(fx, GY, bl ? 3 : 2, bl ? ((i % 3 == 0) ? LIGHTMAGENTA : (i % 3 == 1 ? YELLOW : LIGHTCYAN)) : BLUE);
    }
    if (u) {
        if (wd < 360) { fCirc(mx, GY - 28, wd, LIGHTCYAN); fCirc(mx, GY - 28, (wd * 7) / 10, YELLOW); }
        for (i = 0; i < 4; i++) drawButterfly(120 + i * 130 + (int)(sin((f + i * 12) * 0.12) * 24), GY - 46 - ((i * 17 + f) % 45), ((f + i * 3) / 4) % 2 == 0, (i & 1) ? LIGHTMAGENTA : YELLOW);
        for (i = 0; i < 16; i++) fCross(mx - 110 + ((i * 31 + f * 2) % 220), GY - 14 - ((i * 19 + f) % 120), 1, (i & 1) ? LIGHTCYAN : YELLOW);
    }
    fLn(bx, GY - 28, gx, GY - 28, u ? YELLOW : LIGHTBLUE); fCirc(mx, GY - 28, 12 + (f % 12), u ? LIGHTGREEN : LIGHTBLUE);
    drawBoy(bx, GY, 3, 0, f / 5, f); drawGirl(gx, GY, u ? 3 : 2, 0, 0, f / 5, 0, f); drawCues(f, cues, 2);
}

static void s4(int f, int d) {
    static const Cue cues[4] = {
        { 62, YELLOW, "Narrator", "Slowly, his light fades.", "Last of an unstable kind." },
        { 116, LIGHTCYAN, "Narrator", "The woods dim under quiet", "moonlight as she worries." },
        { 166, LIGHTGREEN, "Girl:", "\"Are you okay?\"", "" }, { 999, LIGHTCYAN, "Boy:", "\"I'm running out of time.\"", "" }
    };
    int i, sol = f >= 90, al = f < 55 ? 2 : (f < 140 ? (f % 8 < 4 ? 2 : 1) : (f % 5 == 0 ? 2 : 1)); (void)d;
    drawBackdrop(f, 0, 24, sol ? 4 : 3); fCirc(315, GY - 30, 68 + (f % 12), BLUE); fArc(315, GY - 30, 15, 165, 86, DARKGRAY);
    drawLand(sol ? 1 : 2, sol ? 1 : 2, f, 270, LIGHTBLUE, 360, CYAN);
    for (i = 0; i < 11; i++) drawFlower(64 + i * 50, GY, sol ? 2 : 3, sol ? ((i & 1) ? LIGHTBLUE : MAGENTA) : ((i & 1) ? YELLOW : LIGHTMAGENTA));
    for (i = 0; i < 18; i++) fDot(40 + ((i * 37 + (int)(sin((f + i * 5) * 0.08) * 14)) % 560), 70 + ((f + i * 19) % 280), i % 3 == 0 ? LIGHTMAGENTA : (i % 3 == 1 ? LIGHTCYAN : LIGHTBLUE));
    for (i = 0; i < 10; i++) fDot(262 + ((i * 7) % 18), GY - 12 - ((f * 2 + i * 11) % 72), (i & 1) ? DARKGRAY : LIGHTBLUE);
    if (f % 3 != 0) fLn(284, GY - 26, 346, GY - 26, BLUE);
    drawBoy(270, GY, al, 0, 0, f); drawGirl(360, GY, sol ? 1 : 2, 0, 0, 0, 0, f); drawCues(f, cues, 4);
}

static void s5(int f, int d) {
    static const Cue cues[3] = {
        { 65, YELLOW, "Narrator", "He reaches out to her,", "then vanishes into thin air." },
        { 150, LIGHTCYAN, "Narrator", "Alone, she gazes upward", "toward his fading star." },
        { 999, YELLOW, "Narrator", "She sinks to the ground,", "weeping glowing tears." }
    };
    int i, tx, ty; (void)d;
    drawBackdrop(f, 0, 18, 3); drawLand(1, 1, f, f < 65 ? 272 + f / 3 : 0, LIGHTBLUE, 344, LIGHTGREEN);
    for (i = 0; i < 10; i++) drawFlower(70 + i * 54, GY, 2, LIGHTMAGENTA);
    if (f < 65) {
        drawBoy(272 + f / 3, GY, f < 36 ? 2 : ((f & 1) ? 0 : 1), 1, 0, f);
        if (f > 36) for (i = 0; i < 24; i++) fDot(280 + ((i * 9) % 30), GY - 10 - (((f - 36) * 3 + i * 7) % 105), (i & 1) ? WHITE : LIGHTCYAN);
        drawGirl(366 - f / 3, GY, 1, 0, 0, 0, 0, f);
    } else if (f < 150) {
        for (i = 0; i < 16; i++) fDot(288 + ((i * 11) % 42), GY - 60 - (((f - 65) * 2 + i * 14) % 145), (i & 1) ? LIGHTGREEN : LIGHTCYAN);
        drawGirl(344, GY, 1, 1, 0, 0, 0, f);
    } else {
        drawGirl(336, GY, 1, 2, 0, 0, 0, f);
        for (i = 0; i < 24; i++) {
            tx = 282 + ((i * 17 + (int)(sin((f + i) * 0.2) * 8)) % 112); ty = (GY - 36) + ((f - 150 + i * 7) % 38);
            fDot(tx, ty, (i & 1) ? LIGHTCYAN : YELLOW); fCirc(tx, ty, 1, (i & 1) ? LIGHTCYAN : YELLOW);
        }
    }
    drawCues(f, cues, 3);
}

static void s6(int f, int d) {
    static const Cue cues[3] = {
        { 70, YELLOW, "Narrator", "Suddenly she glows and", "rises into the moonlight." },
        { 135, YELLOW, "Narrator", "She becomes one with nature", "and awakens woodland life." },
        { 999, YELLOW, "Narrator", "He is gone, yet their", "living forest shines on." }
    };
    int i, lift = f < 115 ? (f * 76) / 115 : 76, wr = (f * 5) % 360, h1, h2; (void)d;
    drawBackdrop(f, 1, 48, 5); drawLand(2, 2, f, 320, YELLOW, 0, 0); drawLushMeadow(f);
    fRings3(320, GY - 10 - lift, wr, LIGHTGREEN, (wr * 65) / 100, LIGHTCYAN, (wr * 35) / 100, YELLOW);
    for (i = 0; i < 28; i++) fCross(40 + ((i * 43 + f) % 560), GY - ((f * 2 + i * 19) % 250), 2, (i & 1) ? YELLOW : LIGHTCYAN);
    if (f >= 55) {
        for (i = 0; i < 5; i++) drawButterfly(85 + i * 110 + (int)(sin((f + i * 11) * 0.1) * 20), GY - 38 - ((i * 19 + f) % 55), ((f + i * 2) / 4) % 2 == 0, (i & 1) ? LIGHTMAGENTA : YELLOW);
        for (i = 0; i < 3; i++) drawBird(((f * 2 + i * 190) % 620) + 10, 92 + i * 28 + (int)(sin((f + i * 8) * 0.15) * 6), ((f + i * 3) / 6) % 2 == 0, LIGHTCYAN);
    }
    if (f >= 85) { h1 = (int)(sin(f * 0.22) * 5); h2 = (int)(cos(f * 0.18) * 4); drawRabbit(206, GY, h1 < 0 ? 0 : h1); drawRabbit(412, GY, h2 < 0 ? 0 : h2); }
    if (f >= 110) drawDeer(488, GY, (f % 28) >= 14);
    if (f < 165) drawGirl(320, GY, 3, 2, lift, 0, 1, f);
    drawCues(f, cues, 3);
}

static void sEnd(int f, int d) {
    int i; (void)d;
    drawBackdrop(f, 1, NSTAR, 6); drawLand(2, 2, f, 0, 0, 0, 0); drawLushMeadow(f);
    for (i = 0; i < 16; i++) fCross(64 + ((i * 53 + f) % 512), GY - 26 - ((f + i * 23) % 210), 2, (i & 1) ? YELLOW : LIGHTCYAN);
    drawBird(140 + (f * 7) / 5, 96 + (int)(sin(f * 0.14) * 5), (f / 6) % 2 == 0, LIGHTCYAN);
    drawDeer(488, GY, (f % 32) >= 16); fCross(206, 128, 4, LIGHTCYAN); fCross(434, 128, 4, LIGHTCYAN);
    settextstyle(DEFAULT_FONT, HORIZ_DIR, 2); fTxtSh(244, 118, "THE END", YELLOW); fTxtSh(120, 414, "The forest lives on.", WHITE);
}

int main(void) {
    int gd = VGA, gm = VGAMED, err; char path[80];
    if (!findBGI(path)) { clrscr(); cprintf("EGAVGA.BGI not found.\r\n"); getch(); return 1; }
    initgraph(&gd, &gm, path); err = graphresult();
    if (err != grOk) { clrscr(); cprintf("BGI Error: %s\r\n", grapherrormsg(err)); getch(); return 1; }
    setbkcolor(BLACK); setvisualpage(0); setactivepage(1); setviewport(0, 0, SW - 1, 349, 1); cleardevice(); initWorld();
    runScene(240, 42, 3, s1); runScene(180, 42, 1, s2); runScene(180, 42, 0, s3);
    runScene(220, 44, 0, s4); runScene(240, 42, 0, s5); runScene(200, 42, 0, s6); runScene(120, 42, 0, sEnd);
    if (!gQuit) getch();
    closegraph(); return 0;
}
