export const LAST_STAR_C_FILENAME = 'LASTSTAR.C';

export const LAST_STAR_C_SOURCE = String.raw`/* ==========================================================================
 * THE LAST STAR - DosBox / Borland Turbo C 3.0 BGI Graphics Animation
 * Extended Art Direction & 3D Perspective Edition
 *
 * Mode: VGAMED (640 x 350, 16 colors, 2 video pages)
 * Rendering: page-flipped double buffering with a melancholy moonlight
 * color palette, 3D perspective starfield and meteor projection, Bayer 4x4
 * atmospheric dithering, layered mountain silhouettes, bark-textured
 * multi-canopy trees, moonlit pond reflections, 4-phase character motion,
 * and continuous star-to-spirit metamorphosis.
 *
 * Compile & Run in DOSBox (Turbo C++ 3.0):
 *   1. Ensure Graphics Library is enabled:
 *      Options -> Linker -> Libraries -> [X] Graphics Library
 *   2. Searches common DOSBox/Turbo C BGI folders for EGAVGA.BGI.
 *   3. Compile: Alt+F9  |  Run: Ctrl+F9
 *   4. Controls while playing: SPACE = Next Scene, ESC = Quit
 * ========================================================================== */

#include <graphics.h>
#include <conio.h>
#include <dos.h>
#include <stdlib.h>
#include <math.h>
#include <stdio.h>
#include <string.h>

#ifndef SLASH_FILL
#define SLASH_FILL 4
#endif
#ifndef WIDE_DOT_FILL
#define WIDE_DOT_FILL 10
#endif
#ifndef CLOSE_DOT_FILL
#define CLOSE_DOT_FILL 11
#endif

#define SCREEN_W 640
#define SCREEN_H 480
#define GROUND_Y 360
#define STAR_COUNT 112
#define FRAME_DELAY(ms) ((ms) * 2) /* 0.5x default playback pace */

typedef struct {
    int x;
    int y;
    int cosmicY;
    float wx;
    float wy;
    float wz;
    int appearFrame;
    int dieFrame;
    int bright;
} Star;

typedef struct {
    int x;
    int y;
    int height;
    int lean;
} Tree;

typedef struct {
    float cx;
    float cy;
    float cz;
    float focal;
    int horizonY;
} Cam3D;

static Star gStars[STAR_COUNT];
static Tree gTrees[10];
static Cam3D gCam;
static int gQuit = 0;
static int gFrameSeed = 0;

static const int gBayer4x4[16] = {
     0,  8,  2, 10,
    12,  4, 14,  6,
     3, 11,  1,  9,
    15,  7, 13,  5
};

#define VIEW_LEFT   86
#define VIEW_TOP     0
#define VIEW_RIGHT 553
#define VIEW_BOTTOM 349
#define FIT_NUM    350L
#define FIT_DEN    480L

static int gVisualPage = 0;
static int gDrawPage = 1;

int fitX(int x) {
    return (int)(((long)x * FIT_NUM) / FIT_DEN);
}

int fitY(int y) {
    return (int)(((long)y * FIT_NUM) / FIT_DEN);
}

int fitRadius(int r) {
    int value;
    value = (int)(((long)r * FIT_NUM + (FIT_DEN / 2)) / FIT_DEN);
    if (r > 0 && value < 1) value = 1;
    return value;
}

void fitLine(int x1, int y1, int x2, int y2) {
    (line)(fitX(x1), fitY(y1), fitX(x2), fitY(y2));
}

void fitCircle(int x, int y, int radius) {
    int r;
    r = fitRadius(radius);
    (ellipse)(fitX(x), fitY(y), 0, 360, r, r);
}

void fitArc(int x, int y, int startAngle, int endAngle, int radius) {
    int r;
    r = fitRadius(radius);
    (ellipse)(fitX(x), fitY(y), startAngle, endAngle, r, r);
}

void fitEllipseFill(int x, int y, int xRadius, int yRadius) {
    (fillellipse)(fitX(x), fitY(y), fitRadius(xRadius), fitRadius(yRadius));
}

void fitBar(int left, int top, int right, int bottom) {
    (bar)(fitX(left), fitY(top), fitX(right), fitY(bottom));
}

void fitRectangle(int left, int top, int right, int bottom) {
    (rectangle)(fitX(left), fitY(top), fitX(right), fitY(bottom));
}

void fitPixel(int x, int y, int color) {
    (putpixel)(fitX(x), fitY(y), color);
}

void fitText(int x, int y, char *text) {
    (outtextxy)(fitX(x), fitY(y), text);
}

void fitFillPoly(int pointCount, const int *sourcePoints) {
    static int far fittedPoints[64];
    int i;

    if (pointCount < 1 || pointCount > 32) return;

    for (i = 0; i < pointCount * 2; i += 2) {
        fittedPoints[i] = fitX(sourcePoints[i]);
        fittedPoints[i + 1] = fitY(sourcePoints[i + 1]);
    }

    (fillpoly)(pointCount, fittedPoints);
}

void beginFrame(void) {
    gDrawPage = 1 - gVisualPage;
    setactivepage(gDrawPage);

    setviewport(0, 0, SCREEN_W - 1, 349, 1);
    cleardevice();

    setviewport(VIEW_LEFT, VIEW_TOP, VIEW_RIGHT, VIEW_BOTTOM, 1);
}

void endFrame(void) {
    setvisualpage(gDrawPage);
    gVisualPage = gDrawPage;
}

#define line(x1, y1, x2, y2) fitLine((x1), (y1), (x2), (y2))
#define circle(x, y, r) fitCircle((x), (y), (r))
#define arc(x, y, a1, a2, r) fitArc((x), (y), (a1), (a2), (r))
#define fillellipse(x, y, xr, yr) fitEllipseFill((x), (y), (xr), (yr))
#define bar(l, t, r, b) fitBar((l), (t), (r), (b))
#define rectangle(l, t, r, b) fitRectangle((l), (t), (r), (b))
#define putpixel(x, y, c) fitPixel((x), (y), (c))
#define outtextxy(x, y, text) fitText((x), (y), (text))
#define fillpoly(n, points) fitFillPoly((n), (points))

/* Forward declarations */
void initMoonlightPalette(void);
void initWorldData(void);
int  findBGIPath(char *path);
int  checkInput(void);
int  proj3D(float wx, float wy, float wz, int *sx, int *sy, float *scale);
void drawBayerRect(int left, int top, int right, int bottom, int c1, int c2, int level, int step);
void drawStarCross(int x, int y, int r, int col);
void drawMountainLayer(int localFrame, int radiant);
void drawDriftingMist(int localFrame, int radiant);
void drawMoonlightSky(int localFrame, int radiant);
void drawPond(int localFrame, int aliveLevel, int ax1, int ac1, int ax2, int ac2);
void drawGround(int aliveLevel);
void drawGroundReflect(int aliveLevel, int localFrame, int ax1, int ac1, int ax2, int ac2);
void drawDeadOrAliveTree(Tree t, int lifePhase);
void drawFlower(int x, int y, int bloom, int petalColor);
void drawGrassTuft(int x, int y, int growth, int col);
void drawButterfly(int x, int y, int wingUp, int col);
void drawBird(int x, int y, int flapUp, int col);
void drawRabbit(int x, int y, int hopY);
void drawDeer(int x, int y, int headBob);
void drawBoySpirit(int x, int y, int alphaLevel, int reachRight, int walkStep, int frameSeed);
void drawGirlSpirit(int x, int y, int glowLevel, int pose, int levitate, int walkStep, int outstretched);
void drawText(int x, int y, const char *text);
void drawSubtitles(const char *label, const char *line1, const char *line2, int labelColor);
void drawSceneTransition(int localFrame, int totalFrames, int skipIntro);
void drawSceneTransitionEx(int localFrame, int totalFrames, int skipIntro, int skipOutro);
void drawScene1(void);
void drawScene2(void);
void drawScene3(void);
void drawScene4(void);
void drawScene5(void);
void drawScene6(void);
void drawEndScreen(void);

int findBGIPath(char *path) {
    static const char *candidates[] = {
        "C:\\TURBOC3\\BGI",
        "C:\\BGI",
        "C:\\TC\\BGI",
        "BGI",
        "..\\BGI",
        ""
    };
    char fileName[80];
    FILE *driverFile;
    int i;

    for (i = 0; i < 6; i++) {
        if (candidates[i][0] == '\0') {
            strcpy(fileName, "EGAVGA.BGI");
            path[0] = '\0';
        } else {
            strcpy(fileName, candidates[i]);
            strcat(fileName, "\\EGAVGA.BGI");
            strcpy(path, candidates[i]);
        }

        driverFile = fopen(fileName, "rb");
        if (driverFile != NULL) {
            fclose(driverFile);
            return 1;
        }
    }

    path[0] = '\0';
    return 0;
}

/* Soft melancholy moonlight DAC palette (6-bit RGB 0..63) */
void initMoonlightPalette(void) {
    static int moonRGB[16][3] = {
        { 0,  0,  0 },  /* 0:  BLACK        - deep void */
        { 5,  8, 19 },  /* 1:  BLUE         - nocturnal indigo */
        { 8, 23, 22 },  /* 2:  GREEN        - misty teal pine */
        {14, 31, 38 },  /* 3:  CYAN         - quiet lake teal */
        {29, 15, 23 },  /* 4:  RED          - twilight rose-plum */
        {24, 19, 34 },  /* 5:  MAGENTA      - twilight violet */
        {16, 14, 19 },  /* 6:  BROWN        - moon-shadowed bark */
        {39, 43, 50 },  /* 7:  LIGHTGRAY    - silver mist */
        {14, 17, 25 },  /* 8:  DARKGRAY     - indigo dusk */
        {24, 34, 54 },  /* 9:  LIGHTBLUE    - periwinkle moonlight */
        {26, 44, 39 },  /* 10: LIGHTGREEN   - moonlit celadon */
        {41, 54, 61 },  /* 11: LIGHTCYAN    - ice-silver starlight */
        {49, 34, 43 },  /* 12: LIGHTRED     - pale nocturnal blossom */
        {44, 40, 58 },  /* 13: LIGHTMAGENTA - soft wisteria */
        {60, 56, 43 },  /* 14: YELLOW       - pale moonbeam gold */
        {60, 61, 63 }   /* 15: WHITE        - pure pearl moonlight */
    };
    struct palettetype pal;
    int i;

    getpalette(&pal);
    if (pal.size >= 16) {
        for (i = 0; i < 16; i++) {
            setrgbpalette((int)pal.colors[i], moonRGB[i][0], moonRGB[i][1], moonRGB[i][2]);
        }
    }
}

void initWorldData(void) {
    static int treePositions[10] = { 46, 108, 178, 244, 396, 462, 522, 590, 76, 558 };
    static int treeHeights[10]   = { 148, 184, 132, 164, 168, 140, 186, 150, 108, 118 };
    int i;

    gCam.cx = 0.0f;
    gCam.cy = -36.0f;
    gCam.cz = 0.0f;
    gCam.focal = 280.0f;
    gCam.horizonY = 178;

    srand(1993);
    for (i = 0; i < STAR_COUNT; i++) {
        gStars[i].x = 18 + (rand() % 604);
        gStars[i].y = 18 + (rand() % 210);
        gStars[i].cosmicY = 36 + (rand() % 310);
        gStars[i].wx = (float)(-420 + (rand() % 840));
        gStars[i].wy = (float)(-230 + (rand() % 330));
        gStars[i].wz = (float)(160 + (rand() % 680));
        gStars[i].appearFrame = 22 + ((i * 7) % 48);
        gStars[i].dieFrame = 86 + ((i * 13) % 66);
        gStars[i].bright = (i % 3 == 0);
    }
    /* Index 0 is the Last Star */
    gStars[0].x = 320;
    gStars[0].y = 148;
    gStars[0].cosmicY = 148;
    gStars[0].wx = 0.0f;
    gStars[0].wy = -24.0f;
    gStars[0].wz = 360.0f;
    gStars[0].appearFrame = 24;
    gStars[0].dieFrame = 9999;

    for (i = 0; i < 10; i++) {
        gTrees[i].x = treePositions[i];
        gTrees[i].y = GROUND_Y;
        gTrees[i].height = treeHeights[i];
        gTrees[i].lean = (i % 2 == 0) ? -10 : 12;
    }
}

/* Perspective 3D projection: maps (wx, wy, wz) relative to gCam onto screen (sx, sy) */
int proj3D(float wx, float wy, float wz, int *sx, int *sy, float *scale) {
    float dz;
    float s;

    dz = wz - gCam.cz;
    if (dz < 24.0f) return 0;

    s = gCam.focal / dz;
    *sx = 320 + (int)((wx - gCam.cx) * s);
    *sy = gCam.horizonY + (int)((wy - gCam.cy) * s);
    *scale = s;
    return (*sx >= 2 && *sx < SCREEN_W - 2 && *sy >= 2 && *sy < SCREEN_H - 2);
}

void drawBayerRect(int left, int top, int right, int bottom, int c1, int c2, int level, int step) {
    int x, y, idx, col;

    if (left < 0) left = 0;
    if (top < 0) top = 0;
    if (right >= SCREEN_W) right = SCREEN_W - 1;
    if (bottom >= SCREEN_H) bottom = SCREEN_H - 1;

    for (y = top; y <= bottom; y += step) {
        for (x = left; x <= right; x += step) {
            idx = ((y & 3) << 2) + (x & 3);
            col = (gBayer4x4[idx] < level) ? c1 : c2;
            putpixel(x, y, col);
        }
    }
}

/* Returns 1 to skip scene, 2 to quit program, 0 to continue */
int checkInput(void) {
    int ch;
    if (kbhit()) {
        ch = getch();
        if (ch == 27) {
            gQuit = 1;
            return 2;
        }
        if (ch == ' ' || ch == 13) {
            return 1;
        }
    }
    return 0;
}

void drawStarCross(int x, int y, int r, int col) {
    setcolor(col);
    line(x - r, y, x + r, y);
    line(x, y - r, x, y + r);
}

void drawMountainLayer(int localFrame, int radiant) {
    static const int mtnFar[18] = {
        0, GROUND_Y, 54, 248, 132, 294, 218, 224, 308, 286,
        396, 232, 492, 282, 578, 244, 639, GROUND_Y
    };
    static const int mtnMid[14] = {
        0, GROUND_Y, 108, 284, 206, 316, 308, 262, 418, 310, 524, 272, 639, GROUND_Y
    };
    int ridgeCol, i, px, py;
    float pScale;
    (void)localFrame;

    ridgeCol = radiant ? LIGHTBLUE : DARKGRAY;
    setcolor(DARKGRAY);
    setfillstyle(SOLID_FILL, BLACK);
    fillpoly(9, mtnFar);
    setfillstyle(CLOSE_DOT_FILL, BLUE);
    fillpoly(9, mtnFar);

    setcolor(radiant ? CYAN : DARKGRAY);
    setfillstyle(SOLID_FILL, BLACK);
    fillpoly(7, mtnMid);
    setfillstyle(SLASH_FILL, BLUE);
    fillpoly(7, mtnMid);

    /* Moonlight rim highlights along distant 3D ridge crests */
    setcolor(ridgeCol);
    for (i = 1; i < 8; i++) {
        line(mtnFar[i * 2 - 2], mtnFar[i * 2 - 1], mtnFar[i * 2], mtnFar[i * 2 + 1]);
    }
    for (i = 0; i < 5; i++) {
        if (proj3D((float)(-320 + i * 165), 112.0f, 520.0f, &px, &py, &pScale)) {
            if (py > 220 && py < GROUND_Y - 12) {
                putpixel(px, py, radiant ? LIGHTCYAN : DARKGRAY);
            }
        }
    }
}

void drawDriftingMist(int localFrame, int radiant) {
    int i, mx, my, mw, col;
    col = radiant ? CYAN : DARKGRAY;
    for (i = 0; i < 7; i++) {
        mx = ((i * 96 + localFrame * ((i & 1) ? 1 : 2)) % 680) - 40;
        my = GROUND_Y - 40 + (i % 3) * 14 + (int)(sin((localFrame + i * 9) * 0.08) * 2);
        mw = 62 + (i % 3) * 20;
        drawBayerRect(mx, my, mx + mw, my + 2, col, BLUE, 7, 2);
    }
}

void drawMoonlightSky(int localFrame, int radiant) {
    int mx, my, pulse, i, ay, offset;
    mx = 548;
    my = 66;
    pulse = ((localFrame % 18) < 9) ? 0 : 1;

    /* Dithered indigo-to-twilight atmospheric bands kept below y=108 */
    setfillstyle(WIDE_DOT_FILL, BLUE);
    bar(0, 108, SCREEN_W - 1, 214);
    setfillstyle(CLOSE_DOT_FILL, radiant ? DARKGRAY : BLUE);
    bar(0, 215, SCREEN_W - 1, GROUND_Y);

    setcolor(radiant ? LIGHTBLUE : BLUE);
    circle(mx, my, 42 + pulse);
    setcolor(radiant ? LIGHTCYAN : DARKGRAY);
    circle(mx, my, 31);
    setcolor(LIGHTBLUE);
    circle(mx, my, 22);

    setcolor(LIGHTCYAN);
    setfillstyle(SOLID_FILL, WHITE);
    fillellipse(mx, my, 13, 13);

    setcolor(BLUE);
    setfillstyle(SOLID_FILL, BLUE);
    fillellipse(mx - 5, my - 2, 10, 11);

    if (radiant) {
        for (i = 0; i < 4; i++) {
            ay = 46 + i * 16;
            offset = (int)(sin((localFrame + i * 14) * 0.08) * 18);
            setcolor((i % 2 == 0) ? BLUE : CYAN);
            arc(220 + i * 55 + offset, ay + 90, 55, 125, 118);
            setcolor(LIGHTBLUE);
            arc(220 + i * 55 + offset, ay + 94, 62, 118, 112);
        }
    }

    drawMountainLayer(localFrame, radiant);
    drawDriftingMist(localFrame, radiant);
}

void drawPond(int localFrame, int aliveLevel, int ax1, int ac1, int ax2, int ac2) {
    int y, dy, hw, sh, w, lx, rx, spx;

    setcolor(aliveLevel >= 2 ? LIGHTBLUE : CYAN);
    setfillstyle(SOLID_FILL, aliveLevel > 0 ? BLUE : BLACK);
    fillellipse(320, GROUND_Y + 11, 210, 9);

    for (y = GROUND_Y + 5; y <= GROUND_Y + 17; y += 2) {
        dy = y - (GROUND_Y + 11);
        hw = 202 - dy * dy * 3;
        if (hw < 24) continue;
        sh = (int)(sin(localFrame * 0.16 + y * 0.7) * 4);
        w = 8 + (y - GROUND_Y) / 2;
        lx = 468 + sh - w;
        rx = 468 + sh + w;
        if (lx >= 320 - hw && rx <= 320 + hw) {
            setcolor((y % 4 == 1) ? LIGHTCYAN : LIGHTBLUE);
            line(lx, y, rx, y);
        }
        if (aliveLevel >= 1 && hw > 40) {
            spx = 140 + ((y * 37 + localFrame * 3) % (hw * 2 - 50));
            if (spx > 320 - hw && spx + 18 < 320 + hw) {
                setcolor((y % 6 == 0) ? YELLOW : LIGHTBLUE);
                line(spx, y, spx + 12 + (y & 3) * 2, y);
            }
        }
        if (ac1 > 0 && ax1 > 320 - hw + 18 && ax1 < 320 + hw - 18) {
            setcolor(ac1);
            line(ax1 + sh - 10, y, ax1 + sh + 10, y);
        }
        if (ac2 > 0 && ax2 > 320 - hw + 18 && ax2 < 320 + hw - 18) {
            setcolor(ac2);
            line(ax2 - sh - 10, y, ax2 - sh + 10, y);
        }
    }
}

void drawGroundReflect(int aliveLevel, int localFrame, int ax1, int ac1, int ax2, int ac2) {
    int fillCol;
    int lineCol;
    int x;

    if (aliveLevel == 0) {
        fillCol = BLACK;
        lineCol = DARKGRAY;
    } else if (aliveLevel == 1) {
        fillCol = GREEN;
        lineCol = CYAN;
    } else {
        fillCol = GREEN;
        lineCol = LIGHTGREEN;
    }

    setfillstyle(SOLID_FILL, fillCol);
    bar(0, GROUND_Y + 2, SCREEN_W - 1, SCREEN_H - 1);

    if (aliveLevel > 0) {
        drawBayerRect(0, GROUND_Y + 3, 108, GROUND_Y + 19,
                      aliveLevel >= 2 ? LIGHTGREEN : CYAN, GREEN, 3, 3);
        drawBayerRect(532, GROUND_Y + 3, SCREEN_W - 1, GROUND_Y + 19,
                      aliveLevel >= 2 ? LIGHTGREEN : CYAN, GREEN, 3, 3);
        drawBayerRect(0, GROUND_Y + 100, SCREEN_W - 1, SCREEN_H - 1,
                      aliveLevel >= 2 ? LIGHTGREEN : CYAN, GREEN, 3, 3);
    }

    setcolor(lineCol);
    line(0, GROUND_Y, SCREEN_W - 1, GROUND_Y);
    arc(165, GROUND_Y + 200, 68, 112, 214);
    arc(475, GROUND_Y + 210, 68, 112, 224);

    if (aliveLevel == 0) {
        setcolor(BLUE);
        line(0, GROUND_Y + 1, SCREEN_W - 1, GROUND_Y + 1);
        for (x = 24; x < 620; x += 64) {
            setcolor(DARKGRAY);
            line(x, GROUND_Y + 14, x + 10, GROUND_Y + 14);
            putpixel(x + 28, GROUND_Y + 26, BLUE);
        }
    } else {
        setcolor(LIGHTGREEN);
        for (x = 14; x < 626; x += 28) {
            line(x, GROUND_Y + 24, x + 8, GROUND_Y + 24);
            if (aliveLevel >= 2 && (x % 56) == 14) {
                putpixel(x + 16, GROUND_Y + 31, LIGHTCYAN);
            }
        }
    }

    drawPond(localFrame, aliveLevel, ax1, ac1, ax2, ac2);
}

void drawGround(int aliveLevel) {
    drawGroundReflect(aliveLevel, gFrameSeed, 0, 0, 0, 0);
}

void drawDeadOrAliveTree(Tree t, int lifePhase) {
    int topY;
    int branchY;
    int trunkPts[12];
    int trunkFill;
    int trunkEdge;
    int branchCol;
    int leafCol;
    int sway;

    topY = t.y - t.height;
    branchY = t.y - (t.height * 2) / 3;
    trunkFill = (lifePhase > 0) ? BROWN : DARKGRAY;
    trunkEdge = (lifePhase > 0) ? LIGHTGRAY : DARKGRAY;
    branchCol = (lifePhase > 0) ? BROWN : DARKGRAY;
    sway = (int)(sin((gFrameSeed + t.x) * 0.05) * 2);

    /* Flared root base + tapered bark trunk */
    trunkPts[0]  = t.x - 10; trunkPts[1]  = t.y;
    trunkPts[2]  = t.x - 7;  trunkPts[3]  = t.y - 12;
    trunkPts[4]  = t.x - 3;  trunkPts[5]  = topY + 26;
    trunkPts[6]  = t.x + 3;  trunkPts[7]  = topY + 26;
    trunkPts[8]  = t.x + 7;  trunkPts[9]  = t.y - 12;
    trunkPts[10] = t.x + 10; trunkPts[11] = t.y;
    setcolor(trunkEdge);
    setfillstyle(SOLID_FILL, trunkFill);
    fillpoly(6, trunkPts);

    /* Procedural bark fissures and moonlit edge grain */
    setcolor(DARKGRAY);
    line(t.x - 4, t.y - 4, t.x - 1, topY + 34);
    line(t.x - 1, t.y - t.height / 2, t.x + 2, t.y - t.height / 2 + 8);
    setcolor(lifePhase > 0 ? LIGHTGRAY : BLUE);
    line(t.x + 2, t.y - 6, t.x + 1, topY + 40);

    setcolor(branchCol);
    line(t.x, branchY, t.x - 30 + t.lean, branchY - 28);
    line(t.x, branchY - 10, t.x + 30 + t.lean, branchY - 36);
    line(t.x, topY + 34, t.x - 19, topY + 11);
    line(t.x, topY + 34, t.x + 21, topY + 13);

    if (lifePhase >= 1) {
        leafCol = (lifePhase >= 2) ? LIGHTGREEN : GREEN;
        setcolor(CYAN);
        setfillstyle(SOLID_FILL, GREEN);
        fillellipse(t.x - 24 + sway, topY + 31, 22, 16);
        fillellipse(t.x + 24 + sway, topY + 29, 22, 16);
        setcolor(LIGHTCYAN);
        setfillstyle(SOLID_FILL, leafCol);
        fillellipse(t.x + sway, topY + 16, 30, 22);
        setcolor(lifePhase >= 2 ? LIGHTGREEN : GREEN);
        setfillstyle(CLOSE_DOT_FILL, lifePhase >= 2 ? YELLOW : LIGHTGREEN);
        fillellipse(t.x + sway, topY + 14, 22, 15);
    }
    if (lifePhase >= 2) {
        drawStarCross(t.x - 14 + sway, topY + 22, 2, YELLOW);
        putpixel(t.x + 14 + sway, topY + 18, LIGHTCYAN);
        putpixel(t.x + 2 + sway, topY + 8, WHITE);
    }
}

void drawFlower(int x, int y, int bloom, int petalColor) {
    int stemH;
    if (bloom <= 0) return;
    stemH = 9 + bloom * 3;
    setcolor(LIGHTGREEN);
    line(x, y, x, y - stemH);
    setcolor(CYAN);
    line(x, y - 5, x - 4, y - 9);
    line(x, y - 6, x + 4, y - 10);
    if (bloom >= 2) {
        setcolor(petalColor);
        setfillstyle(SOLID_FILL, petalColor);
        fillellipse(x - 4, y - stemH, 3, 3);
        fillellipse(x + 4, y - stemH, 3, 3);
        fillellipse(x, y - stemH - 4, 3, 3);
        fillellipse(x, y - stemH + 3, 3, 3);
        setcolor(WHITE);
        setfillstyle(SOLID_FILL, YELLOW);
        fillellipse(x, y - stemH, 2, 2);
    }
}

void drawGrassTuft(int x, int y, int growth, int col) {
    int sw;
    if (growth <= 0) return;
    sw = (int)(sin((gFrameSeed + x) * 0.1) * 2);
    setcolor(col);
    line(x, y, x - 4 + sw, y - growth);
    line(x, y, x + sw / 2, y - growth - 3);
    line(x, y, x + 4 + sw, y - growth);
}

void drawButterfly(int x, int y, int wingUp, int col) {
    int dy;
    dy = wingUp ? -3 : 2;
    setcolor(WHITE);
    line(x, y - 2, x, y + 2);
    setfillstyle(SOLID_FILL, col);
    fillellipse(x - 3, y + dy, 3, 2);
    fillellipse(x + 3, y + dy, 3, 2);
}

void drawBird(int x, int y, int flapUp, int col) {
    int wy;
    wy = flapUp ? -4 : 3;
    setcolor(col);
    line(x, y, x - 6, y + wy);
    line(x, y, x + 6, y + wy);
    putpixel(x, y + 1, WHITE);
}

void drawRabbit(int x, int y, int hopY) {
    int ry;
    ry = y - hopY;

    setcolor(WHITE);
    setfillstyle(SOLID_FILL, WHITE);
    fillellipse(x - 7, ry - 4, 2, 2);

    setcolor(WHITE);
    setfillstyle(SOLID_FILL, LIGHTGRAY);
    fillellipse(x, ry - 5, 6, 4);

    setcolor(LIGHTCYAN);
    setfillstyle(SOLID_FILL, WHITE);
    fillellipse(x + 6, ry - 9, 4, 3);

    setcolor(WHITE);
    line(x + 5, ry - 12, x + 4, ry - 18);
    setcolor(LIGHTGRAY);
    line(x + 7, ry - 12, x + 8, ry - 17);
    putpixel(x + 8, ry - 10, BLUE);
}

void drawDeer(int x, int y, int headBob) {
    int hy;
    int neckPts[8];

    setcolor(LIGHTGRAY);
    line(x - 9, y - 10, x - 11, y);
    line(x - 5, y - 10, x - 6, y);
    line(x + 7, y - 10, x + 6, y);
    line(x + 11, y - 10, x + 12, y);

    setcolor(WHITE);
    setfillstyle(SOLID_FILL, LIGHTGRAY);
    fillellipse(x, y - 14, 13, 6);
    setfillstyle(SOLID_FILL, WHITE);
    fillellipse(x + 13, y - 16, 2, 2);

    hy = y - 27 + headBob;
    neckPts[0] = x - 13; neckPts[1] = y - 14;
    neckPts[2] = x - 8;  neckPts[3] = y - 17;
    neckPts[4] = x - 12; neckPts[5] = hy + 2;
    neckPts[6] = x - 16; neckPts[7] = hy + 2;
    setcolor(WHITE);
    setfillstyle(SOLID_FILL, LIGHTGRAY);
    fillpoly(4, neckPts);

    setcolor(LIGHTCYAN);
    setfillstyle(SOLID_FILL, WHITE);
    fillellipse(x - 15, hy, 5, 3);

    setcolor(LIGHTGRAY);
    line(x - 13, hy - 3, x - 10, hy - 8);
    setcolor(YELLOW);
    line(x - 14, hy - 3, x - 16, hy - 11);
    line(x - 15, hy - 7, x - 19, hy - 10);
    putpixel(x - 17, hy - 1, BLUE);
}

void drawBoySpirit(int x, int y, int alphaLevel, int reachRight, int walkStep, int frameSeed) {
    static const int lx[4]  = { -5, 0, 5, 0 };
    static const int bob[4] = { 0, 2, 0, 1 };
    int coreCol, cloakCol, edgeCol, ph, legOffset, by, sway, blink, orbX, orbY;
    int cloakPts[14], hairPts[10];

    if (alphaLevel <= 0) return;
    coreCol = (alphaLevel >= 3) ? WHITE : (alphaLevel == 2 ? LIGHTCYAN : LIGHTGRAY);
    cloakCol = (alphaLevel >= 3) ? LIGHTCYAN : (alphaLevel == 2 ? LIGHTBLUE : BLUE);
    edgeCol = (alphaLevel >= 3) ? WHITE : (alphaLevel == 2 ? LIGHTCYAN : LIGHTBLUE);
    ph = walkStep & 3;
    legOffset = lx[ph];
    by = y - bob[ph];
    sway = (int)(sin(frameSeed * 0.14) * 3);
    blink = (frameSeed % 72) > 68;

    if (alphaLevel >= 2) {
        setcolor(cloakCol);
        circle(x, by - 30, 24);
        if (alphaLevel == 3) {
            setcolor(LIGHTBLUE);
            circle(x, by - 30, 31);
            orbX = x + (int)(cos(frameSeed * 0.16) * 26);
            orbY = by - 30 + (int)(sin(frameSeed * 0.16) * 18);
            drawStarCross(orbX, orbY, 2, YELLOW);
        }
    } else {
        setcolor(LIGHTBLUE);
        arc(x, by - 30, 20, 165, 22);
        setcolor(DARKGRAY);
        arc(x, by - 30, 200, 335, 22);
    }

    cloakPts[0]  = x - 6;        cloakPts[1]  = by - 34;
    cloakPts[2]  = x + 6;        cloakPts[3]  = by - 34;
    cloakPts[4]  = x + 13 + sway; cloakPts[5] = by - 7;
    cloakPts[6]  = x + 5;        cloakPts[7]  = by - 10;
    cloakPts[8]  = x;            cloakPts[9]  = by - 6;
    cloakPts[10] = x - 5;        cloakPts[11] = by - 10;
    cloakPts[12] = x - 13 + sway; cloakPts[13] = by - 7;
    setcolor(edgeCol);
    setfillstyle(SOLID_FILL, cloakCol);
    fillpoly(7, cloakPts);

    line(x - 4, by - 7, x - 4 + legOffset, by);
    line(x + 4, by - 7, x + 4 - legOffset, by);

    setcolor(edgeCol);
    setfillstyle(SOLID_FILL, coreCol);
    fillellipse(x, by - 43, 8, 8);

    hairPts[0] = x - 8; hairPts[1] = by - 45;
    hairPts[2] = x - 5; hairPts[3] = by - 53;
    hairPts[4] = x;     hairPts[5] = by - 50;
    hairPts[6] = x + 5; hairPts[7] = by - 54;
    hairPts[8] = x + 8; hairPts[9] = by - 45;
    setcolor(coreCol);
    setfillstyle(SOLID_FILL, LIGHTBLUE);
    fillpoly(5, hairPts);

    if (!blink) {
        putpixel(x - 3, by - 43, BLUE);
        putpixel(x + 3, by - 43, BLUE);
    }

    setcolor(coreCol);
    line(x - 8, by - 30, x - 16 - sway / 2, by - 19);
    if (reachRight) {
        line(x + 8, by - 30, x + 29, by - 34);
        drawStarCross(x + 31, by - 34, 3, YELLOW);
    } else {
        line(x + 8, by - 30, x + 16 + sway / 2, by - 19);
    }
}

/* pose: 0 = standing, 1 = lookingUp, 2 = lying */
void drawGirlSpirit(int x, int y, int glowLevel, int pose, int levitate, int walkStep, int outstretched) {
    static const int lx[4]  = { -4, 0, 4, 0 };
    static const int bob[4] = { 0, 2, 0, 1 };
    int skinCol, hairCol, auraCol, yPos, ph, legOffset, headY, starX, starY, sway, rayI, rayLen;
    int lieGownPts[10], lieHairPts[8], hairPts[10], gownPts[14];

    ph = walkStep & 3;
    yPos = y - levitate - (pose == 0 ? bob[ph] : 0);
    skinCol = (glowLevel >= 2) ? WHITE : LIGHTGRAY;
    hairCol = (glowLevel >= 2) ? LIGHTGREEN : GREEN;
    auraCol = (glowLevel >= 2) ? LIGHTCYAN : CYAN;
    legOffset = lx[ph];
    sway = (int)(sin(gFrameSeed * 0.14) * 3);

    if (pose == 2) {
        if (glowLevel >= 2) {
            setcolor(auraCol);
            circle(x - 2, yPos - 8, 28);
            setcolor(LIGHTGREEN);
            circle(x - 2, yPos - 8, 38);
        } else {
            setcolor(LIGHTBLUE);
            arc(x - 2, yPos - 6, 15, 165, 28);
            setcolor(CYAN);
            arc(x - 2, yPos - 6, 30, 150, 22);
        }
        if (glowLevel >= 3) {
            setcolor(YELLOW);
            circle(x - 2, yPos - 8, 48);
        }

        lieGownPts[0] = x - 12; lieGownPts[1] = yPos - 11;
        lieGownPts[2] = x + 8;  lieGownPts[3] = yPos - 10;
        lieGownPts[4] = x + 28; lieGownPts[5] = yPos - 2;
        lieGownPts[6] = x + 22; lieGownPts[7] = yPos;
        lieGownPts[8] = x - 10; lieGownPts[9] = yPos;
        setcolor(LIGHTGREEN);
        setfillstyle(SOLID_FILL, GREEN);
        fillpoly(5, lieGownPts);

        lieHairPts[0] = x - 26; lieHairPts[1] = yPos - 3;
        lieHairPts[2] = x - 22; lieHairPts[3] = yPos - 13;
        lieHairPts[4] = x - 10; lieHairPts[5] = yPos - 13;
        lieHairPts[6] = x - 8;  lieHairPts[7] = yPos - 2;
        setcolor(LIGHTGREEN);
        setfillstyle(SOLID_FILL, hairCol);
        fillpoly(4, lieHairPts);

        setcolor(LIGHTCYAN);
        setfillstyle(SOLID_FILL, skinCol);
        fillellipse(x - 17, yPos - 9, 6, 5);
        setcolor(skinCol);
        line(x - 24, yPos - 4, x - 14, yPos - 6);
        line(x - 12, yPos - 7, x - 4, yPos - 2);
        putpixel(x - 19, yPos - 8, CYAN);
        if (outstretched) {
            drawStarCross(x - 2, yPos - 22, 3, YELLOW);
            drawStarCross(x + 20, yPos - 14, 2, LIGHTCYAN);
        }
        return;
    }

    setcolor(auraCol);
    circle(x, yPos - 28, 21 + glowLevel * 4);
    if (glowLevel >= 2) {
        setcolor(LIGHTGREEN);
        circle(x, yPos - 28, 29 + glowLevel * 4);
    }
    if (glowLevel >= 3) {
        setcolor(YELLOW);
        circle(x, yPos - 28, 44);
    }

    hairPts[0] = x - 11 + sway; hairPts[1] = yPos - 22;
    hairPts[2] = x - 9;         hairPts[3] = yPos - 44;
    hairPts[4] = x;             hairPts[5] = yPos - 50;
    hairPts[6] = x + 9;         hairPts[7] = yPos - 44;
    hairPts[8] = x + 11 + sway; hairPts[9] = yPos - 22;
    setcolor(LIGHTGREEN);
    setfillstyle(SOLID_FILL, hairCol);
    fillpoly(5, hairPts);

    gownPts[0]  = x - 6;        gownPts[1]  = yPos - 33;
    gownPts[2]  = x + 6;        gownPts[3]  = yPos - 33;
    gownPts[4]  = x + 14 + sway; gownPts[5] = yPos - 5;
    gownPts[6]  = x + 5;        gownPts[7]  = yPos - 7;
    gownPts[8]  = x;            gownPts[9]  = yPos - 4;
    gownPts[10] = x - 5;        gownPts[11] = yPos - 7;
    gownPts[12] = x - 14 + sway; gownPts[13] = yPos - 5;
    setcolor(LIGHTGREEN);
    setfillstyle(SOLID_FILL, GREEN);
    fillpoly(7, gownPts);

    setcolor(YELLOW);
    line(x - 7, yPos - 22, x + 7, yPos - 22);

    if (levitate == 0) {
        setcolor(LIGHTGREEN);
        line(x - 4, yPos - 5, x - 4 + legOffset, yPos);
        line(x + 4, yPos - 5, x + 4 - legOffset, yPos);
    }

    headY = (pose == 1) ? (yPos - 43) : (yPos - 41);
    setcolor(LIGHTCYAN);
    setfillstyle(SOLID_FILL, skinCol);
    fillellipse(x, headY, 7, 7);
    setcolor(LIGHTGREEN);
    line(x - 5, headY - 8, x, headY - 12);
    line(x + 5, headY - 8, x, headY - 12);
    putpixel(x, headY - 11, YELLOW);

    if (pose == 1) {
        putpixel(x - 3, headY - 3, BLUE);
        putpixel(x + 3, headY - 3, BLUE);
        setcolor(skinCol);
        line(x - 7, yPos - 30, x - 26, yPos - 51);
        line(x - 6, yPos - 30, x - 25, yPos - 51);
        line(x - 26, yPos - 51, x - 29, yPos - 54);
        starX = x - 31;
        starY = yPos - 56;
        setcolor(GREEN);
        circle(starX, starY, 10 + (gFrameSeed % 5));
        circle(starX, starY, 7);
        setcolor(LIGHTGREEN);
        circle(starX, starY, 4);
        drawStarCross(starX, starY, 4, LIGHTGREEN);
        for (rayI = 0; rayI < 8; rayI++) {
            rayLen = (rayI & 1) ? 7 : 12 + (gFrameSeed % 4);
            setcolor((rayI & 1) ? GREEN : LIGHTGREEN);
            line(starX, starY,
                 starX + (int)(cos(rayI * 0.785) * rayLen),
                 starY + (int)(sin(rayI * 0.785) * rayLen));
        }
        line(starX - 2, starY - 2, starX + 2, starY + 2);
        line(starX - 2, starY + 2, starX + 2, starY - 2);
        putpixel(starX, starY, WHITE);
        setcolor(skinCol);
        line(x + 7, yPos - 30, x + 13, yPos - 18);
        return;
    }

    putpixel(x - 3, headY, GREEN);
    putpixel(x + 3, headY, GREEN);

    setcolor(skinCol);
    if (outstretched) {
        line(x - 7, yPos - 30, x - 24, yPos - 38);
        line(x + 7, yPos - 30, x + 24, yPos - 38);
        drawStarCross(x - 25, yPos - 39, 2, YELLOW);
        drawStarCross(x + 25, yPos - 39, 2, YELLOW);
    } else {
        line(x - 7, yPos - 30, x - 16, yPos - 20);
        line(x + 7, yPos - 30, x + 16, yPos - 20);
    }
}

void drawText(int x, int y, const char *text) {
    outtextxy(x, y, (char *)text);
}

/* Enlarged borderless subtitles floating cleanly over the meadow (no box or border) */
void drawSubtitles(const char *label, const char *line1, const char *line2, int labelColor) {
    settextstyle(DEFAULT_FONT, HORIZ_DIR, 2);

    setcolor(BLACK);
    drawText(42, 386, label);
    setcolor(labelColor);
    drawText(40, 384, label);

    setcolor(BLACK);
    drawText(42, 414, line1);
    setcolor(WHITE);
    drawText(40, 412, line1);

    if (line2[0] != '\0') {
        setcolor(BLACK);
        drawText(42, 440, line2);
        setcolor(WHITE);
        drawText(40, 438, line2);
    }
}

void drawSceneTransitionEx(int localFrame, int totalFrames, int skipIntro, int skipOutro) {
    int fadeFrames;
    int coverRows;

    fadeFrames = 12;
    coverRows = 0;

    if (!skipIntro && localFrame < fadeFrames) {
        coverRows = ((fadeFrames - localFrame) * 240) / fadeFrames;
    } else if (!skipOutro && localFrame > totalFrames - fadeFrames) {
        coverRows = ((localFrame - (totalFrames - fadeFrames)) * 240) / fadeFrames;
    }

    if (coverRows > 0) {
        setfillstyle(SOLID_FILL, BLACK);
        bar(0, 0, SCREEN_W - 1, coverRows);
        bar(0, SCREEN_H - 1 - coverRows, SCREEN_W - 1, SCREEN_H - 1);
        setcolor(BLUE);
        line(0, coverRows, SCREEN_W - 1, coverRows);
        line(0, SCREEN_H - 1 - coverRows, SCREEN_W - 1, SCREEN_H - 1 - coverRows);
    }
}

void drawSceneTransition(int localFrame, int totalFrames, int skipIntro) {
    drawSceneTransitionEx(localFrame, totalFrames, skipIntro, 0);
}

/* Scene 1: Complete Black -> 3D Stars -> Fade Out -> One Last Star -> 3D Fall */
void drawScene1(void) {
    int f, i, a;
    int age, lifeLeft, starCol;
    int lonePhase, r, starX, starY, impactR, impactY, sx, sy;
    int totalDur;
    float pScale, mt, mxW, myW, mzW;
    totalDur = 240;

    for (f = 0; f < totalDur; f++) {
        if (checkInput() != 0) return;
        gFrameSeed = f;
        beginFrame();

        if (f < 14) {
            endFrame();
            delay(FRAME_DELAY(42));
            continue;
        }

        gCam.cz = (float)f * 0.45f;
        if (f >= 226) {
            drawMoonlightSky(f, 0);
            for (i = 0; i < 20; i++) {
                putpixel(gStars[i].x, gStars[i].y, (i % 2 == 0) ? LIGHTCYAN : LIGHTGRAY);
            }
        } else {
            for (i = 1; i < STAR_COUNT; i++) {
                if (f >= gStars[i].appearFrame && f < gStars[i].dieFrame) {
                    age = f - gStars[i].appearFrame;
                    lifeLeft = gStars[i].dieFrame - f;
                    if (!proj3D(gStars[i].wx, gStars[i].wy, gStars[i].wz, &sx, &sy, &pScale)) {
                        continue;
                    }
                    starCol = (pScale > 0.72f || gStars[i].bright) ? WHITE : LIGHTCYAN;
                    if (pScale < 0.45f) starCol = LIGHTBLUE;

                    if (lifeLeft <= 6) {
                        starCol = BLUE;
                    } else if (lifeLeft <= 14) {
                        starCol = DARKGRAY;
                    } else if (lifeLeft <= 22) {
                        starCol = LIGHTBLUE;
                    } else if (age < 5 && gStars[i].bright) {
                        drawStarCross(sx, sy, 2, LIGHTCYAN);
                    }

                    if (f < 192 ? (sy != GROUND_Y) : (sy < GROUND_Y - 12)) {
                        putpixel(sx, sy, starCol);
                    }
                }
            }
        }

        if (f >= 192) {
            drawGroundReflect(0, f, (f >= 219) ? 180 : 0, LIGHTCYAN, 0, 0);
            for (i = 0; i < 10; i++) {
                drawDeadOrAliveTree(gTrees[i], 0);
            }
        }

        if (f >= 24 && f < 192) {
            lonePhase = (f >= 156);
            r = lonePhase ? (7 + (f % 10)) : (4 + (f % 6));
            if (lonePhase) {
                setcolor(BLUE);
                circle(gStars[0].x, gStars[0].cosmicY, r + 11);
                setcolor(LIGHTBLUE);
                circle(gStars[0].x, gStars[0].cosmicY, r + 5);
            }
            setcolor(LIGHTCYAN);
            circle(gStars[0].x, gStars[0].cosmicY, r);
            drawStarCross(gStars[0].x, gStars[0].cosmicY, r + 6, YELLOW);
            setcolor(LIGHTCYAN);
            setfillstyle(SOLID_FILL, WHITE);
            fillellipse(gStars[0].x, gStars[0].cosmicY, lonePhase ? 5 : 4, lonePhase ? 5 : 4);
        } else if (f >= 192 && f < 219) {
            mt = (float)(f - 192) / 27.0f;
            mxW = 0.0f - mt * 125.0f;
            myW = -52.0f + mt * 195.0f;
            mzW = 460.0f - mt * 210.0f;
            if (proj3D(mxW, myW, mzW, &starX, &starY, &pScale)) {
                /* Keep clean diagonal sweep ending at clearing (180, GROUND_Y-6) */
                starX = 320 - (int)(mt * 140.0f);
                starY = 148 + (int)(mt * (float)(GROUND_Y - 154));
            } else {
                starX = 320 - (int)(mt * 140.0f);
                starY = 148 + (int)(mt * (float)(GROUND_Y - 154));
            }
            setcolor(LIGHTCYAN);
            line(starX, starY, starX - 10, starY - 46);
            setcolor(LIGHTBLUE);
            line(starX, starY, starX + 14, starY - 34);
            setcolor(YELLOW);
            line(starX, starY, starX + 8, starY - 64);
            for (i = 0; i < 12; i++) {
                putpixel(starX + i * 3 + ((f + i * 5) % 9) - 4,
                         starY - 8 - i * 5,
                         (i & 1) ? YELLOW : LIGHTCYAN);
            }
            setcolor(LIGHTCYAN);
            setfillstyle(SOLID_FILL, WHITE);
            fillellipse(starX, starY, 7, 7);
        } else if (f >= 219) {
            impactR = (f - 219) * 14;
            impactY = GROUND_Y - 6 - ((f > 228) ? ((f - 228) * 8) / 11 : 0);
            setcolor(LIGHTBLUE);
            circle(180, impactY, impactR);
            setcolor(LIGHTCYAN);
            circle(180, impactY, (impactR * 65) / 100);
            setcolor(WHITE);
            circle(180, impactY, (impactR * 35) / 100);
            for (a = 0; a < 14; a++) {
                putpixel(150 + ((a * 19 + f * 3) % 60),
                         GROUND_Y - 10 - (((f - 219) * 4 + a * 5) % 48),
                         (a & 1) ? YELLOW : WHITE);
            }
            drawStarCross(180, impactY, 10 + (f % 5), YELLOW);
            setcolor(LIGHTCYAN);
            setfillstyle(SOLID_FILL, WHITE);
            fillellipse(180, impactY, 9, 9);
        }

        if (f < 24) {
            drawSubtitles("Narrator",
                "At first, only darkness.",
                "",
                LIGHTCYAN);
        } else if (f < 80) {
            drawSubtitles("Narrator",
                "Stars awaken the dark sky",
                "with silver moonlight.",
                LIGHTCYAN);
        } else if (f < 156) {
            drawSubtitles("Narrator",
                "One by one, their light",
                "fades into the night.",
                LIGHTCYAN);
        } else if (f < 192) {
            drawSubtitles("Narrator",
                "Only the last star shines",
                "alone in the sky.",
                YELLOW);
        } else {
            drawSubtitles("Narrator",
                "It falls to a dark forest",
                "in a burst of starlight.",
                YELLOW);
        }

        /* Skip closing shutter so Scene 1 flows seamlessly into Scene 2 */
        drawSceneTransitionEx(f, totalDur, 1, 1);
        endFrame();
        delay(FRAME_DELAY(42));
    }
    gCam.cz = 0.0f;
}

/* Scene 2: Seamless Star-to-Boy Metamorphosis & Birth of a Ghost */
void drawScene2(void) {
    static int flowerX[8] = { 180, 220, 260, 300, 340, 380, 420, 456 };
    int f, i, boyX, bloomPhase, coreY, ringR, starR, boyAlpha, lit;
    int totalDur;
    totalDur = 180;

    for (f = 0; f < totalDur; f++) {
        if (checkInput() != 0) return;
        gFrameSeed = f + 240;
        beginFrame();

        drawMoonlightSky(gFrameSeed, 0);
        for (i = 0; i < 20; i++) {
            putpixel(gStars[i].x, gStars[i].y, (i % 2 == 0) ? LIGHTCYAN : LIGHTGRAY);
        }

        boyX = (f < 52) ? 180 : 180 + ((f - 52) * 280) / (totalDur - 52);
        drawGroundReflect(f > 62 ? 1 : 0, gFrameSeed, boyX, LIGHTCYAN, 0, 0);

        for (i = 0; i < 10; i++) {
            lit = (f >= 52)
                ? ((boyX > gTrees[i].x - 30) ? 1 : 0)
                : ((f >= 38 && abs(gTrees[i].x - 180) < (f - 36) * 12) ? 1 : 0);
            drawDeadOrAliveTree(gTrees[i], lit);
        }

        for (i = 0; i < 8; i++) {
            if (f >= 44 && boyX >= flowerX[i]) {
                bloomPhase = (f < 52)
                    ? ((f - 44) / 3 + 1)
                    : ((boyX - flowerX[i]) / 14 + 1);
                if (bloomPhase > 3) bloomPhase = 3;
                drawGrassTuft(flowerX[i] - 12, GROUND_Y, 9, LIGHTGREEN);
                drawGrassTuft(flowerX[i] + 13, GROUND_Y, 7, CYAN);
                drawFlower(flowerX[i], GROUND_Y, bloomPhase,
                           (i % 3 == 0) ? LIGHTMAGENTA : (i % 3 == 1 ? YELLOW : LIGHTRED));
            }
        }

        if (f < 52) {
            coreY = GROUND_Y - 14 - ((f < 24) ? (f * 14) / 24 : 14);
            ringR = 34 - (f * 20) / 52;
            setcolor(LIGHTBLUE);
            line(180, GROUND_Y, 180, GROUND_Y - 64);
            setcolor(CYAN);
            line(174, GROUND_Y, 174, GROUND_Y - 48);
            line(186, GROUND_Y, 186, GROUND_Y - 48);
            setcolor(YELLOW);
            circle(180, coreY, ringR);
            setcolor(LIGHTCYAN);
            circle(180, coreY, (ringR * 7) / 10);
            setcolor(WHITE);
            circle(180, coreY, ringR / 2);
            for (i = 0; i < 10; i++) {
                putpixel(180 + (int)(cos(f * 0.25 + i * 0.63) * (ringR + 4)),
                         coreY + (int)(sin(f * 0.25 + i * 0.63) * (ringR / 2)),
                         (i & 1) ? YELLOW : WHITE);
            }
            if (f < 26) {
                starR = 8 - f / 5;
                setcolor(LIGHTCYAN);
                setfillstyle(SOLID_FILL, WHITE);
                fillellipse(180, coreY, starR, starR);
            }
            if (f >= 12) {
                boyAlpha = (f < 25) ? 1 : (f < 39 ? 2 : 3);
                drawBoySpirit(180, GROUND_Y, boyAlpha, 0, 0, gFrameSeed);
            }
            if (f >= 38) {
                setcolor(LIGHTCYAN);
                circle(180, GROUND_Y - 24, (f - 38) * 12);
            }
        } else {
            setcolor(LIGHTCYAN);
            circle(boyX, GROUND_Y, 8 + (f % 10));
            drawBoySpirit(boyX, GROUND_Y, 3, 0, (f - 52) / 5, gFrameSeed);
        }

        if (f < 90) {
            drawSubtitles("Narrator",
                "From the star, a boy spirit",
                "rises under pale moonlight.",
                YELLOW);
        } else {
            drawSubtitles("Narrator",
                "Each step blooms flowers",
                "and wakes the silent woods.",
                YELLOW);
        }

        /* Skip opening shutter so Scene 2 receives the continuous burst from Scene 1 */
        drawSceneTransitionEx(f, totalDur, 1, 0);
        endFrame();
        delay(FRAME_DELAY(42));
    }
}

/* Scene 3: A Companion - uplifting moonlight transformation */
void drawScene3(void) {
    int f, i, b, m, boyX, girlX, midX, united, waveDist, dist, phase, fx, bloomed, bx, by, mx, my;
    int totalDur;
    totalDur = 180;

    for (f = 0; f < totalDur; f++) {
        if (checkInput() != 0) return;
        gFrameSeed = f;
        beginFrame();

        united = (f >= 65);
        waveDist = united ? ((f - 65) * 9) : 0;

        if (f < 75) {
            boyX = 180 + (f * 95) / 75;
            girlX = 460 - (f * 95) / 75;
        } else {
            boyX = 275 + (int)(sin(((f - 75) / 105.0) * 4.71) * 60);
            girlX = 365 + (int)(sin(((f - 75) / 105.0) * 4.71) * 42);
        }
        midX = (boyX + girlX) / 2;

        drawMoonlightSky(f, united);
        for (i = 0; i < (united ? 44 : 24); i++) {
            putpixel(gStars[i].x, gStars[i].y,
                     united ? ((i % 3 == 0) ? YELLOW : LIGHTCYAN) : LIGHTBLUE);
        }

        drawGroundReflect(united ? 2 : 1, f, boyX, LIGHTCYAN, girlX, united ? YELLOW : LIGHTGREEN);
        for (i = 0; i < 10; i++) {
            dist = abs(gTrees[i].x - 320);
            phase = (united && waveDist >= dist) ? 2 : 1;
            drawDeadOrAliveTree(gTrees[i], phase);
        }

        for (i = 0; i < 13; i++) {
            fx = 56 + i * 46;
            dist = abs(fx - 320);
            bloomed = (united && waveDist >= dist);
            drawGrassTuft(fx - 12, GROUND_Y, bloomed ? 11 : 6, bloomed ? LIGHTGREEN : CYAN);
            drawFlower(fx, GROUND_Y, bloomed ? 3 : 2,
                       bloomed ? ((i % 3 == 0) ? LIGHTMAGENTA : (i % 3 == 1 ? YELLOW : LIGHTCYAN)) : BLUE);
        }

        if (united) {
            if (waveDist < 360) {
                setcolor(LIGHTCYAN);
                circle(midX, GROUND_Y - 28, waveDist);
                setcolor(YELLOW);
                circle(midX, GROUND_Y - 28, (waveDist * 7) / 10);
            }
            for (b = 0; b < 4; b++) {
                bx = 120 + b * 130 + (int)(sin((f + b * 12) * 0.12) * 24);
                by = GROUND_Y - 46 - ((b * 17 + f) % 45);
                drawButterfly(bx, by, ((f + b * 3) / 4) % 2 == 0,
                              (b % 2 == 0) ? YELLOW : LIGHTMAGENTA);
            }
            for (m = 0; m < 16; m++) {
                mx = midX - 110 + ((m * 31 + f * 2) % 220);
                my = GROUND_Y - 14 - ((m * 19 + f) % 120);
                drawStarCross(mx, my, 1, (m % 2 == 0) ? YELLOW : LIGHTCYAN);
            }
        }

        setcolor(united ? YELLOW : LIGHTBLUE);
        line(boyX, GROUND_Y - 28, girlX, GROUND_Y - 28);
        setcolor(united ? LIGHTGREEN : LIGHTBLUE);
        circle(midX, GROUND_Y - 28, 12 + (f % 12));

        drawBoySpirit(boyX, GROUND_Y, 3, 0, f / 5, f);
        drawGirlSpirit(girlX, GROUND_Y, united ? 3 : 2, 0, 0, f / 5, 0);

        if (f < 75) {
            drawSubtitles("Narrator",
                "He meets a nature spirit.",
                "Their shared light grows.",
                LIGHTCYAN);
        } else {
            drawSubtitles("Narrator",
                "Together they fill the",
                "woods with radiant life.",
                YELLOW);
        }

        drawSceneTransition(f, totalDur, 0);
        endFrame();
        delay(FRAME_DELAY(42));
    }
}

/* Scene 4: The Fading Light - emotional nocturnal moonlight mood */
void drawScene4(void) {
    int f, i, d, alpha, px, py, dx, dy, solemn;
    int totalDur;
    totalDur = 220;

    for (f = 0; f < totalDur; f++) {
        if (checkInput() != 0) return;
        gFrameSeed = f;
        beginFrame();

        solemn = (f >= 90);
        drawMoonlightSky(f, 0);
        for (i = 0; i < 24; i++) {
            putpixel(gStars[i].x, gStars[i].y,
                     solemn ? ((i % 2 == 0) ? LIGHTBLUE : DARKGRAY) : LIGHTGRAY);
        }

        setcolor(BLUE);
        circle(315, GROUND_Y - 30, 68 + (f % 12));
        setcolor(DARKGRAY);
        arc(315, GROUND_Y - 30, 15, 165, 86);

        drawGroundReflect(solemn ? 1 : 2, f, 270, LIGHTBLUE, 360, CYAN);
        for (i = 0; i < 10; i++) {
            drawDeadOrAliveTree(gTrees[i], solemn ? 1 : 2);
        }
        for (i = 0; i < 11; i++) {
            drawFlower(64 + i * 50, GROUND_Y, solemn ? 2 : 3,
                       solemn ? ((i % 2 == 0) ? MAGENTA : LIGHTBLUE) : ((i % 2 == 0) ? LIGHTMAGENTA : YELLOW));
        }

        for (d = 0; d < 18; d++) {
            dx = 40 + ((d * 37 + (int)(sin((f + d * 5) * 0.08) * 14)) % 560);
            dy = 70 + ((f + d * 19) % 280);
            putpixel(dx, dy, (d % 3 == 0) ? LIGHTMAGENTA : ((d % 3 == 1) ? LIGHTCYAN : LIGHTBLUE));
        }

        if (f < 55) {
            alpha = 2;
        } else if (f < 140) {
            alpha = (f % 8 < 4) ? 2 : 1;
        } else {
            alpha = (f % 5 == 0) ? 2 : 1;
        }

        for (i = 0; i < 10; i++) {
            py = GROUND_Y - 12 - ((f * 2 + i * 11) % 72);
            px = 262 + ((i * 7) % 18);
            putpixel(px, py, (i % 2 == 0) ? LIGHTBLUE : DARKGRAY);
        }

        if (f % 3 != 0) {
            setcolor(BLUE);
            line(284, GROUND_Y - 26, 346, GROUND_Y - 26);
        }

        drawBoySpirit(270, GROUND_Y, alpha, 0, 0, f);
        drawGirlSpirit(360, GROUND_Y, solemn ? 1 : 2, 0, 0, 0, 0);

        if (f < 62) {
            drawSubtitles("Narrator",
                "Slowly, his light fades.",
                "Last of an unstable kind.",
                YELLOW);
        } else if (f < 116) {
            drawSubtitles("Narrator",
                "The woods dim under quiet",
                "moonlight as she worries.",
                LIGHTCYAN);
        } else if (f < 166) {
            drawSubtitles("Girl:", "\"Are you okay?\"", "", LIGHTGREEN);
        } else {
            drawSubtitles("Boy:", "\"I'm running out of time.\"", "", LIGHTCYAN);
        }

        drawSceneTransition(f, totalDur, 0);
        endFrame();
        delay(FRAME_DELAY(44));
    }
}

/* Scene 5: Vanishes -> Girl Stands Looking Up -> Lies Down in Tears */
void drawScene5(void) {
    int f, i, boyAlpha, tearX, tearY, totalDur;
    totalDur = 240;

    for (f = 0; f < totalDur; f++) {
        if (checkInput() != 0) return;
        gFrameSeed = f;
        beginFrame();

        drawMoonlightSky(f, 0);
        for (i = 0; i < 18; i++) {
            putpixel(gStars[i].x, gStars[i].y, LIGHTGRAY);
        }

        drawGroundReflect(1, f, f < 65 ? 272 + f / 3 : 0, LIGHTBLUE, 344, LIGHTGREEN);
        for (i = 0; i < 10; i++) {
            drawDeadOrAliveTree(gTrees[i], 1);
        }
        for (i = 0; i < 10; i++) {
            drawFlower(70 + i * 54, GROUND_Y, 2, LIGHTMAGENTA);
        }

        if (f < 65) {
            boyAlpha = (f < 36) ? 2 : ((f % 2 == 0) ? 1 : 0);
            drawBoySpirit(272 + f / 3, GROUND_Y, boyAlpha, 1, 0, f);
            if (f > 36) {
                for (i = 0; i < 24; i++) {
                    putpixel(280 + ((i * 9) % 30),
                             GROUND_Y - 10 - (((f - 36) * 3 + i * 7) % 105),
                             (i % 2 == 0) ? LIGHTCYAN : WHITE);
                }
            }
            drawGirlSpirit(366 - f / 3, GROUND_Y, 1, 0, 0, 0, 0);
        } else if (f < 150) {
            for (i = 0; i < 16; i++) {
                putpixel(288 + ((i * 11) % 42),
                         GROUND_Y - 60 - (((f - 65) * 2 + i * 14) % 145),
                         (i % 2 == 0) ? LIGHTCYAN : LIGHTGREEN);
            }
            drawGirlSpirit(344, GROUND_Y, 1, 1, 0, 0, 0);
        } else {
            drawGirlSpirit(336, GROUND_Y, 1, 2, 0, 0, 0);
            for (i = 0; i < 24; i++) {
                tearX = 282 + ((i * 17 + (int)(sin((f + i) * 0.2) * 8)) % 112);
                tearY = (GROUND_Y - 36) + ((f - 150 + i * 7) % 38);
                setcolor((i % 2 == 0) ? YELLOW : LIGHTCYAN);
                putpixel(tearX, tearY, (i % 2 == 0) ? YELLOW : LIGHTCYAN);
                circle(tearX, tearY, 1);
            }
        }

        if (f < 65) {
            drawSubtitles("Narrator",
                "He reaches out to her,",
                "then vanishes into thin air.",
                YELLOW);
        } else if (f < 150) {
            drawSubtitles("Narrator",
                "Alone, she gazes upward",
                "toward his fading star.",
                LIGHTCYAN);
        } else {
            drawSubtitles("Narrator",
                "She sinks to the ground,",
                "weeping glowing tears.",
                YELLOW);
        }

        drawSceneTransition(f, totalDur, 0);
        endFrame();
        delay(FRAME_DELAY(42));
    }
}

/* Scene 6: Becoming One With Nature - positive rebirth & animals */
void drawScene6(void) {
    int f, i, b, k, lift, waveR, bx, by, birdX, birdY, hop1, hop2, totalDur;
    totalDur = 200;

    for (f = 0; f < totalDur; f++) {
        if (checkInput() != 0) return;
        gFrameSeed = f;
        beginFrame();

        drawMoonlightSky(f, 1);
        for (i = 0; i < 48; i++) {
            putpixel(gStars[i].x, gStars[i].y, (i % 2 == 0) ? LIGHTCYAN : YELLOW);
        }

        drawGroundReflect(2, f, 320, YELLOW, 0, 0);
        for (i = 0; i < 10; i++) {
            drawDeadOrAliveTree(gTrees[i], 2);
        }
        for (i = 0; i < 14; i++) {
            drawGrassTuft(36 + i * 44, GROUND_Y, 12, LIGHTGREEN);
            drawFlower(44 + i * 44, GROUND_Y, 3,
                       (i % 3 == 0) ? YELLOW : (i % 3 == 1 ? LIGHTMAGENTA : LIGHTCYAN));
        }

        lift = (f < 115) ? (f * 76) / 115 : 76;
        waveR = (f * 5) % 360;

        setcolor(LIGHTGREEN);
        circle(320, GROUND_Y - 10 - lift, waveR);
        setcolor(LIGHTCYAN);
        circle(320, GROUND_Y - 10 - lift, (waveR * 65) / 100);
        setcolor(YELLOW);
        circle(320, GROUND_Y - 10 - lift, (waveR * 35) / 100);

        for (i = 0; i < 28; i++) {
            drawStarCross(40 + ((i * 43 + f) % 560),
                          GROUND_Y - ((f * 2 + i * 19) % 250),
                          2, (i % 2 == 0) ? LIGHTCYAN : YELLOW);
        }

        if (f >= 55) {
            for (b = 0; b < 5; b++) {
                bx = 85 + b * 110 + (int)(sin((f + b * 11) * 0.1) * 20);
                by = GROUND_Y - 38 - ((b * 19 + f) % 55);
                drawButterfly(bx, by, ((f + b * 2) / 4) % 2 == 0,
                              (b % 2 == 0) ? YELLOW : LIGHTMAGENTA);
            }
            for (k = 0; k < 3; k++) {
                birdX = ((f * 2 + k * 190) % 620) + 10;
                birdY = 92 + k * 28 + (int)(sin((f + k * 8) * 0.15) * 6);
                drawBird(birdX, birdY, ((f + k * 3) / 6) % 2 == 0, LIGHTCYAN);
            }
        }
        if (f >= 85) {
            hop1 = (int)(sin(f * 0.22) * 5);
            if (hop1 < 0) hop1 = 0;
            hop2 = (int)(cos(f * 0.18) * 4);
            if (hop2 < 0) hop2 = 0;
            drawRabbit(206, GROUND_Y, hop1);
            drawRabbit(412, GROUND_Y, hop2);
        }
        if (f >= 110) {
            drawDeer(488, GROUND_Y, (f % 28 < 14) ? 0 : 1);
        }

        if (f < 165) {
            drawGirlSpirit(320, GROUND_Y, 3, 2, lift, 0, 1);
        }

        if (f < 70) {
            drawSubtitles("Narrator",
                "Suddenly she glows and",
                "rises into the moonlight.",
                YELLOW);
        } else if (f < 135) {
            drawSubtitles("Narrator",
                "She becomes one with nature",
                "and awakens woodland life.",
                YELLOW);
        } else {
            drawSubtitles("Narrator",
                "He is gone, yet their",
                "living forest shines on.",
                YELLOW);
        }

        drawSceneTransition(f, totalDur, 0);
        endFrame();
        delay(FRAME_DELAY(42));
    }
}

/* Finale: The End beneath the living moonlit forest */
void drawEndScreen(void) {
    int f, i, totalDur;
    totalDur = 120;

    for (f = 0; f < totalDur; f++) {
        if (checkInput() != 0) return;
        gFrameSeed = f;
        beginFrame();

        drawMoonlightSky(f, 1);
        for (i = 0; i < STAR_COUNT; i++) {
            if ((i + (f / 6)) % 2 == 0) {
                putpixel(gStars[i].x, gStars[i].y, (i % 3 == 0) ? YELLOW : LIGHTCYAN);
            } else {
                putpixel(gStars[i].x, gStars[i].y, LIGHTBLUE);
            }
        }

        drawGroundReflect(2, f, 0, 0, 0, 0);
        for (i = 0; i < 10; i++) {
            drawDeadOrAliveTree(gTrees[i], 2);
        }
        for (i = 0; i < 14; i++) {
            drawGrassTuft(36 + i * 44, GROUND_Y, 12, LIGHTGREEN);
            drawFlower(44 + i * 44, GROUND_Y, 3,
                       (i % 3 == 0) ? YELLOW : (i % 3 == 1 ? LIGHTMAGENTA : LIGHTCYAN));
        }

        for (i = 0; i < 16; i++) {
            drawStarCross(64 + ((i * 53 + f) % 512),
                          GROUND_Y - 26 - ((f + i * 23) % 210),
                          2, (i % 2 == 0) ? LIGHTCYAN : YELLOW);
        }
        drawBird(140 + (f * 7) / 5,
                 96 + (int)(sin(f * 0.14) * 5),
                 (f / 6) % 2 == 0,
                 LIGHTCYAN);
        drawDeer(488, GROUND_Y, (f % 32 < 16) ? 0 : 1);

        drawStarCross(206, 128, 4, LIGHTCYAN);
        drawStarCross(434, 128, 4, LIGHTCYAN);
        settextstyle(DEFAULT_FONT, HORIZ_DIR, 2);
        setcolor(BLACK);
        drawText(246, 120, "THE END");
        setcolor(YELLOW);
        drawText(244, 118, "THE END");

        settextstyle(DEFAULT_FONT, HORIZ_DIR, 2);
        setcolor(BLACK);
        drawText(122, 416, "The forest lives on.");
        setcolor(WHITE);
        drawText(120, 414, "The forest lives on.");

        drawSceneTransition(f, totalDur, 0);
        endFrame();
        delay(FRAME_DELAY(42));
    }
}

int main(void) {
    int gd = VGA, gm = VGAMED;
    int err;
    char bgiPath[80];

    if (!findBGIPath(bgiPath)) {
        clrscr();
        cprintf("EGAVGA.BGI was not found.\r\n");
        cprintf("Checked C:\\TURBOC3\\BGI, C:\\BGI, C:\\TC\\BGI,\r\n");
        cprintf("BGI, ..\\BGI, and the current directory.\r\n");
        cprintf("Check the DOSBox C: drive mount and BGI folder.\r\n");
        getch();
        return 1;
    }

    initgraph(&gd, &gm, bgiPath);
    err = graphresult();
    if (err != grOk) {
        clrscr();
        cprintf("BGI Graphics Error: %s\r\n", grapherrormsg(err));
        cprintf("Driver folder found: %s\r\n", bgiPath);
        cprintf("Requested mode: VGA VGAMED (640x350, two pages).\r\n");
        cprintf("Check that Graphics Library is linked.\r\n");
        getch();
        return 1;
    }

    initMoonlightPalette();
    setbkcolor(BLACK);
    gVisualPage = 0;
    gDrawPage = 1;
    setvisualpage(gVisualPage);
    setactivepage(gDrawPage);
    setviewport(0, 0, SCREEN_W - 1, 349, 1);
    cleardevice();

    initWorldData();
    if (!gQuit) drawScene1();
    if (!gQuit) drawScene2();
    if (!gQuit) drawScene3();
    if (!gQuit) drawScene4();
    if (!gQuit) drawScene5();
    if (!gQuit) drawScene6();
    if (!gQuit) drawEndScreen();

    if (!gQuit) getch();
    closegraph();
    return 0;
}
`;
