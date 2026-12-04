/*
 * THE LAST STAR - CINEMATIC COMPACT EDITION
 * Turbo C 3.0 / Borland BGI / DOSBox
 *
 * 640x350 VGA medium-resolution, 16-color DAC palette, two-page animation.
 * A pseudo-3D scene is projected into BGI using perspective, depth scaling,
 * layered geometry, faceted silhouettes, stippled textures and light particles.
 *
 * Controls: SPACE/ENTER = skip scene, ESC = exit.
 * Build: Turbo C 3.0, Graphics Library enabled, EGAVGA.BGI available.
 */
#include <graphics.h>
#include <conio.h>
#include <dos.h>
#include <stdlib.h>
#include <stdio.h>
#include <string.h>
#include <math.h>

#define W 640
#define H 350
#define HORIZON 158
#define STAR_COUNT 72
#define TREE_COUNT 12
#define FRAME_DELAY 40
#define PI 3.14159265

typedef struct { int x, y, size, phase; } Star;
typedef struct { int x, z, height, kind; } Tree3D;
typedef void (*SceneFrame)(int);

static Star stars[STAR_COUNT];
static Tree3D trees[TREE_COUNT];
static int drawPage = 0;
static int quitAnimation = 0;
static int worldSeed = 1993;
static const int TREE_DRAW_ORDER[TREE_COUNT] = {
    10, 9, 8, 11, 4, 2, 6, 0, 7, 3, 5, 1
};

int findBGIPath(char *path);
void initializePalette(void);
void initializeWorld(void);
void beginFrame(void);
void endFrame(void);
void polygon(int count, int *points, int fillColor, int edgeColor);
void project3D(int wx, int wy, int wz, int *sx, int *sy, int *scale);
void drawStar(int x, int y, int size, int color);
void drawSky(int frame, int radiant);
void drawMountains(int frame, int radiant);
void drawGroundPlane(int frame, int restored);
void drawWaterStream(int frame, int restored);
void drawFern3D(int wx, int wz, int frame, int restored);
void drawForegroundCanopy(int frame, int restored);
void drawTree3D(int wx, int wz, int height, int kind, int alive, int frame);
void drawTreeRoots(int x, int y, int scale, int kind, int restored);
void drawAtmosphericMist(int frame, int restored);
void drawGroundRelics(int frame, int restored);
void drawForest(int frame, int restored, int radiant);
void drawFlower3D(int wx, int wz, int frame, int color);
void drawParticle(int x, int y, int frame, int color);
void drawLightBeam(int x, int top, int bottom, int width, int color, int frame);
void drawBoy(int x, int y, int frame, int fading, int reaching);
void drawGirl(int x, int y, int frame, int raised, int nature, int kneeling);
void drawBoyPerspective(int wx, int wz, int frame, int fading, int reaching);
void drawGirlPerspective(int wx, int wz, int frame, int raised, int nature, int kneeling);
void drawButterfly(int x, int y, int frame, int color);
void drawRabbit(int x, int y, int hop);
void drawDeer(int x, int y, int frame);
void drawAnimals(int frame, int finale);
void drawStarfall(int frame);
void drawImpact(int frame);
void drawNaturePulse(int frame);
void drawCaption(const char *message);
void playScene(int frames, SceneFrame drawFrame);
void sceneOne(int frame);
void sceneTwo(int frame);
void sceneThree(int frame);
void sceneFour(int frame);
void sceneFive(int frame);
void sceneSix(int frame);
void sceneSeven(int frame);

static int clampi(int value, int low, int high)
{
    if (value < low) return low;
    if (value > high) return high;
    return value;
}

static int wave(int frame, int speed, int span)
{
    if (span <= 0) return 0;
    return (int)(sin((double)frame * speed * 0.01) * span);
}

static int noise2(int x, int y, int seed)
{
    unsigned long n;
    n = ((unsigned long)x * 374761393UL) ^
        ((unsigned long)y * 668265263UL) ^
        ((unsigned long)seed * 1442695041UL);
    n = (n ^ (n >> 13)) * 1274126177UL;
    return (int)((n ^ (n >> 16)) & 32767);
}

static void filledRect(int x1, int y1, int x2, int y2, int color)
{
    setfillstyle(SOLID_FILL, color);
    bar(x1, y1, x2, y2);
}

static void filledCircle(int x, int y, int radius, int color)
{
    if (radius < 1) radius = 1;
    setfillstyle(SOLID_FILL, color);
    fillellipse(x, y, radius, radius);
}

static void ellipseLine(int x, int y, int rx, int ry, int color)
{
    setcolor(color);
    ellipse(x, y, 0, 360, rx < 1 ? 1 : rx, ry < 1 ? 1 : ry);
}

static void lineColor(int x1, int y1, int x2, int y2, int color)
{
    setcolor(color);
    line(x1, y1, x2, y2);
}

static void quad(int x1, int y1, int x2, int y2,
                 int x3, int y3, int x4, int y4,
                 int fillColor, int edgeColor)
{
    int p[8];
    p[0] = x1; p[1] = y1;
    p[2] = x2; p[3] = y2;
    p[4] = x3; p[5] = y3;
    p[6] = x4; p[7] = y4;
    polygon(4, p, fillColor, edgeColor);
}

void polygon(int count, int *points, int fillColor, int edgeColor)
{
    int far p[32];
    int i;
    if (count < 3 || count > 16) return;
    for (i = 0; i < count * 2; ++i) p[i] = points[i];
    setcolor(edgeColor);
    setfillstyle(SOLID_FILL, fillColor);
    fillpoly(count, p);
}

void project3D(int wx, int wy, int wz, int *sx, int *sy, int *scale)
{
    int k;
    if (wz < 0) wz = 0;
    if (wz > 900) wz = 900;
    k = 50000 / (500 + wz);
    *scale = k;
    *sx = 320 + (int)(((long)wx * (long)k) / 100L);
    *sy = HORIZON + (int)(((long)(900 - wz) * 210L) / 1000L)
        - (int)(((long)wy * (long)k) / 100L);
}

int findBGIPath(char *path)
{
    static const char *folders[6] = {
        "C:\\TURBOC3\\BGI", "C:\\TC\\BGI", "C:\\BGI",
        "BGI", "..\\BGI", ""
    };
    char testFile[96];
    FILE *file;
    int i;
    for (i = 0; i < 6; ++i) {
        if (folders[i][0] == '\0') strcpy(testFile, "EGAVGA.BGI");
        else sprintf(testFile, "%s\\EGAVGA.BGI", folders[i]);
        file = fopen(testFile, "rb");
        if (file != NULL) {
            fclose(file);
            strcpy(path, folders[i]);
            return 1;
        }
    }
    path[0] = '\0';
    return 0;
}

void initializePalette(void)
{
    setrgbpalette(BLACK,       1,  2,  9);
    setrgbpalette(BLUE,        3,  7, 22);
    setrgbpalette(GREEN,       4, 18, 16);
    setrgbpalette(CYAN,        8, 27, 37);
    setrgbpalette(RED,        30, 10, 18);
    setrgbpalette(MAGENTA,    25, 13, 36);
    setrgbpalette(BROWN,      24, 16, 13);
    setrgbpalette(LIGHTGRAY,  34, 39, 53);
    setrgbpalette(DARKGRAY,   12, 17, 29);
    setrgbpalette(LIGHTBLUE,  23, 35, 58);
    setrgbpalette(LIGHTGREEN, 27, 48, 34);
    setrgbpalette(LIGHTCYAN,  36, 53, 60);
    setrgbpalette(LIGHTRED,   51, 29, 36);
    setrgbpalette(LIGHTMAGENTA, 49, 34, 58);
    setrgbpalette(YELLOW,     62, 51, 30);
    setrgbpalette(WHITE,      63, 63, 63);
}

void initializeWorld(void)
{
    static int tx[TREE_COUNT] = {
        -390, -300, -190, -85, 60, 175, 300, 410, -455, -245, 245, 455
    };
    static int tz[TREE_COUNT] = {
        560, 440, 620, 510, 680, 470, 610, 540, 780, 820, 860, 760
    };
    static int th[TREE_COUNT] = {
        160, 135, 180, 145, 170, 150, 185, 140, 115, 125, 118, 132
    };
    int i;
    srand(worldSeed);
    for (i = 0; i < STAR_COUNT; ++i) {
        stars[i].x = 12 + rand() % 616;
        stars[i].y = 8 + rand() % 145;
        stars[i].size = 1 + rand() % 3;
        stars[i].phase = rand() % 40;
    }
    for (i = 0; i < TREE_COUNT; ++i) {
        trees[i].x = tx[i];
        trees[i].z = tz[i];
        trees[i].height = th[i];
        trees[i].kind = i % 3;
    }
    stars[0].x = 320;
    stars[0].y = 35;
    stars[0].size = 4;
}

void beginFrame(void)
{
    drawPage = 1 - drawPage;
    setactivepage(drawPage);
    cleardevice();
}

void endFrame(void)
{
    setvisualpage(drawPage);
}

void drawStar(int x, int y, int size, int color)
{
    lineColor(x - size, y, x + size, y, color);
    lineColor(x, y - size, x, y + size, color);
    if (size > 2) {
        lineColor(x - size + 2, y - size + 2,
                  x + size - 2, y + size - 2, color);
        lineColor(x - size + 2, y + size - 2,
                  x + size - 2, y - size + 2, color);
    }
    if (size > 4) filledCircle(x, y, 1, WHITE);
}

void drawSky(int frame, int radiant)
{
    int i, band, x, y, color, shift;
    static int skyColors[8] = {
        BLACK, BLUE, BLUE, DARKGRAY, BLUE, DARKGRAY, BLUE, BLACK
    };
    for (band = 0; band < 8; ++band) {
        int top = band * 21;
        int bottom = top + 21;
        color = skyColors[band];
        if (radiant && band > 3) color = (band & 1) ? BLUE : DARKGRAY;
        filledRect(0, top, W - 1, bottom, color);
    }

    /* Distant aurora ribbons: layered, low-resolution volumetric bands. */
    for (i = 0; i < 4; ++i) {
        int base = 32 + i * 19;
        int lastX = 0;
        int lastY = base + wave(frame + i * 17, 7, 7);
        for (x = 8; x <= 632; x += 16) {
            y = base + wave(frame + x / 3 + i * 21, 5 + i, 8 + i * 2);
            lineColor(lastX, lastY, x, y,
                      radiant ? ((i & 1) ? LIGHTGREEN : LIGHTCYAN) :
                      ((i & 1) ? DARKGRAY : BLUE));
            lastX = x;
            lastY = y;
        }
    }

    /* Moon disc with crescent shadow, rim light and a soft halo. */
    ellipseLine(520, 62, 49, 49, radiant ? LIGHTCYAN : DARKGRAY);
    ellipseLine(520, 62, 42, 42, LIGHTBLUE);
    filledCircle(520, 62, 34, LIGHTGRAY);
    filledCircle(532, 54, 30, BLUE);
    ellipseLine(520, 62, 23, 23, LIGHTCYAN);
    /* Small crater faces and reflected rims give the moon a stone-like surface. */
    filledCircle(504, 53, 5, LIGHTBLUE);
    filledCircle(503, 52, 3, DARKGRAY);
    filledCircle(515, 72, 4, LIGHTBLUE);
    filledCircle(514, 71, 2, DARKGRAY);
    ellipseLine(528, 43, 4, 3, WHITE);
    filledCircle(520, 62, 3, WHITE);

    for (i = 0; i < STAR_COUNT; ++i) {
        int twinkle = (frame + stars[i].phase) % 24;
        color = twinkle < 4 ? WHITE :
                (twinkle < 12 ? LIGHTCYAN : LIGHTGRAY);
        if ((i + frame / 7) % 5 != 0) {
            drawStar(stars[i].x, stars[i].y,
                     stars[i].size + (twinkle < 3 ? 1 : 0), color);
        }
    }

    shift = (frame / 5) % 20;
    for (i = 0; i < 16; ++i) {
        x = (i * 43 + shift * (i % 3 + 1)) % 640;
        y = 110 + (i * 17) % 44;
        if (radiant) drawStar(x, y, 1 + i % 2, (i & 1) ? YELLOW : LIGHTCYAN);
    }
}

void drawMountains(int frame, int radiant)
{
    int ridgeFar[16], ridgeNear[16], i;
    ridgeFar[0] = 0; ridgeFar[1] = 162;
    ridgeFar[2] = 88; ridgeFar[3] = 106 + wave(frame, 3, 2);
    ridgeFar[4] = 170; ridgeFar[5] = 146;
    ridgeFar[6] = 260; ridgeFar[7] = 112;
    ridgeFar[8] = 350; ridgeFar[9] = 150;
    ridgeFar[10] = 455; ridgeFar[11] = 102 + wave(frame + 13, 2, 2);
    ridgeFar[12] = 540; ridgeFar[13] = 145;
    ridgeFar[14] = 639; ridgeFar[15] = 125;
    polygon(8, ridgeFar, BLUE, DARKGRAY);

    ridgeNear[0] = 0; ridgeNear[1] = 174;
    ridgeNear[2] = 130; ridgeNear[3] = 135;
    ridgeNear[4] = 235; ridgeNear[5] = 166;
    ridgeNear[6] = 365; ridgeNear[7] = 128;
    ridgeNear[8] = 480; ridgeNear[9] = 170;
    ridgeNear[10] = 570; ridgeNear[11] = 133;
    ridgeNear[12] = 639; ridgeNear[13] = 164;
    ridgeNear[14] = 639; ridgeNear[15] = 185;
    polygon(8, ridgeNear, radiant ? GREEN : DARKGRAY, BLUE);

    lineColor(88, 106, 112, 126, LIGHTGRAY);
    lineColor(455, 102, 477, 127, LIGHTGRAY);
    /* Snow and mineral faces catch the moonlight on the far ridge. */
    {
        int snowLeft[8] = { 88, 108, 99, 115, 112, 126, 103, 119 };
        int snowRight[8] = { 455, 104, 466, 113, 477, 127, 466, 118 };
        polygon(4, snowLeft, LIGHTGRAY, LIGHTBLUE);
        polygon(4, snowRight, LIGHTGRAY, LIGHTBLUE);
    }
    for (i = 0; i < 22; ++i) {
        int x = (i * 31 + frame / 3) % 640;
        int y = 145 + (i * 7) % 25;
        putpixel(x, y, radiant ? LIGHTGREEN : DARKGRAY);
    }
}

void drawGroundPlane(int frame, int restored)
{
    int i, x, y, z, sx, sy, scale, ex, ey;
    int ground[8] = { 0, 158, 639, 158, 639, 349, 0, 349 };
    polygon(4, ground, restored ? GREEN : BLACK, restored ? GREEN : DARKGRAY);

    /* Depth bands create a layered forest floor instead of a flat rectangle. */
    for (i = 0; i < 7; ++i) {
        int y = 166 + i * 25;
        lineColor(0, y, 639, y + (i * 2), (i & 1) ?
                  (restored ? LIGHTGREEN : DARKGRAY) :
                  (restored ? GREEN : BLUE));
    }

    /* Perspective roots / trail converge at the vanishing point. */
    quad(292, 158, 346, 158, 535, 349, 105, 349,
         restored ? BROWN : DARKGRAY, restored ? LIGHTRED : DARKGRAY);
    lineColor(319, 165, 220, 349, restored ? LIGHTRED : BLUE);
    lineColor(324, 165, 420, 349, restored ? LIGHTRED : BLUE);

    for (i = 0; i < 15; ++i) {
        z = 880 - i * 40;
        project3D(-420, 0, z, &sx, &sy, &scale);
        project3D(420, 0, z, &ex, &ey, &scale);
        lineColor(sx, sy, ex, ey, (i & 1) ?
                  (restored ? LIGHTGREEN : DARKGRAY) :
                  (restored ? GREEN : BLUE));
    }

    /* Moss, stones and ground grain are deterministic so frames do not flicker. */
    for (i = 0; i < 105; ++i) {
        int nx = noise2(i * 13, i * 7, 71);
        int nz = 70 + (noise2(i * 19, i * 3, 13) % 760);
        int wx = (nx % 820) - 410;
        project3D(wx, 0, nz, &x, &y, &scale);
        if (x > 2 && x < 637 && y > 164 && y < 347) {
            int grain = restored ?
                ((i % 4 == 0) ? LIGHTGREEN : ((i % 3 == 0) ? LIGHTCYAN : GREEN)) :
                ((i % 3 == 0) ? DARKGRAY : BROWN);
            putpixel(x, y, grain);
            if (scale > 60 && i % 7 == 0)
                putpixel(x + 1, y + 1, grain);
        }
    }

    /* Embedded stones along the trail. */
    for (i = 0; i < 8; ++i) {
        z = 130 + i * 62;
        project3D((i % 2 ? 1 : -1) * (35 + i * 8), 0, z, &sx, &sy, &scale);
        if (sy < 344) {
            setfillstyle(SOLID_FILL, restored ? DARKGRAY : BROWN);
            fillellipse(sx, sy, 2 + scale / 24, 1 + scale / 35);
            ellipseLine(sx, sy, 2 + scale / 24, 1 + scale / 35,
                        restored ? LIGHTGRAY : DARKGRAY);
        }
    }
    drawWaterStream(frame, restored);
    (void)frame;
}

void drawWaterStream(int frame, int restored)
{
    int i, j, y1, y2, c1, c2, w1, w2, p[8], shimmer, sx;

    /* A winding ribbon of moonlit water gives the ground a readable 3D path. */
    for (i = 0; i < 7; ++i) {
        y1 = 166 + i * 25;
        y2 = y1 + 27;
        c1 = 320 - i * 11 + wave(frame + i * 13, 2, 2 + i);
        c2 = 320 - (i + 1) * 11 + wave(frame + (i + 1) * 13, 2, 3 + i);
        w1 = 4 + i * 4;
        w2 = 4 + (i + 1) * 4;
        p[0] = c1 - w1; p[1] = y1;
        p[2] = c1 + w1; p[3] = y1;
        p[4] = c2 + w2; p[5] = y2;
        p[6] = c2 - w2; p[7] = y2;
        polygon(4, p, restored ? CYAN : BLUE,
                restored ? LIGHTBLUE : DARKGRAY);
        lineColor(c1 - w1, y1, c2 - w2, y2,
                  restored ? LIGHTCYAN : LIGHTBLUE);
        lineColor(c1 + w1, y1, c2 + w2, y2,
                  restored ? LIGHTGREEN : DARKGRAY);

        for (j = 0; j < 4; ++j) {
            shimmer = (frame + i * 11 + j * 7) % 19;
            if (shimmer < 14) {
                sx = c1 - w1 + 2 + ((j * 3 + frame / 4 + i) % (w1 * 2 - 3));
                lineColor(sx, y1 + 4 + j * 4,
                          sx + 2 + (j % 3), y1 + 4 + j * 4,
                          restored ? ((j & 1) ? WHITE : LIGHTCYAN)
                                   : ((j & 1) ? LIGHTBLUE : CYAN));
            }
        }
    }

    for (i = 0; i < 5; ++i) {
        int x = 250 + i * 7 + wave(frame + i * 9, 5, 3);
        int y = 285 + i * 7;
        ellipseLine(x, y, 8 + i * 3, 2 + i, restored ? LIGHTCYAN : LIGHTBLUE);
    }
}


void drawTreeRoots(int x, int y, int scale, int kind, int restored)
{
    int reach, spread, rootColor, tipColor;
    if (scale < 28) return;
    reach = clampi(scale / 8, 3, 12);
    spread = clampi(scale / 6, 4, 18);
    rootColor = restored ? BROWN : DARKGRAY;
    tipColor = restored ? LIGHTGREEN : DARKGRAY;

    /* Exposed roots branch across the soil and taper with perspective. */
    lineColor(x - 1, y - reach, x - spread, y + reach, rootColor);
    lineColor(x - spread, y + reach, x - spread - reach, y + reach * 2, rootColor);
    lineColor(x + 1, y - reach, x + spread, y + reach, rootColor);
    lineColor(x + spread, y + reach, x + spread + reach, y + reach * 2, rootColor);
    lineColor(x, y, x + (kind == 1 ? -reach : reach), y + reach * 2, BROWN);
    lineColor(x - reach / 2, y + reach, x - reach, y + reach * 2,
              restored ? LIGHTRED : BROWN);
    lineColor(x + reach / 2, y + reach, x + reach, y + reach * 2,
              restored ? LIGHTRED : BROWN);

    if (restored) {
        filledCircle(x - spread / 2, y + reach, 1 + reach / 5, tipColor);
        filledCircle(x + spread / 2, y + reach, 1 + reach / 5, GREEN);
        putpixel(x - spread, y + reach, YELLOW);
        putpixel(x + spread, y + reach, LIGHTCYAN);
    } else {
        lineColor(x - spread / 2, y + reach, x - spread, y + reach * 2, BROWN);
        lineColor(x + spread / 2, y + reach, x + spread, y + reach * 2, BROWN);
    }
}

void drawTree3D(int wx, int wz, int height, int kind, int alive, int frame)
{
    int x, y, scale, topX, topY, trunkW, crown, p[8], side;
    project3D(wx, 0, wz, &x, &y, &scale);
    if (scale < 28 || y > 352 || x < -100 || x > 740) return;
    topX = x + wave(frame + wx, 2, scale / 16);
    topY = y - (height * scale) / 100;
    trunkW = clampi(scale / 15, 2, 9);
    crown = clampi(scale / 3, 7, 31);
    side = (kind == 1) ? -1 : 1;

    /* Long tapered trunk, with lit edge and dark side for volume. */
    p[0] = x - trunkW; p[1] = y;
    p[2] = x + trunkW; p[3] = y;
    p[4] = topX + trunkW / 2; p[5] = topY + crown / 2;
    p[6] = topX - trunkW / 2; p[7] = topY + crown / 2;
    polygon(4, p, BROWN, DARKGRAY);
    lineColor(x - trunkW / 2, y - 2, topX - trunkW / 3,
              topY + crown / 2, LIGHTRED);
    lineColor(x + trunkW / 2, y - 2, topX + trunkW / 3,
              topY + crown / 2, DARKGRAY);
    /* Bark striations scale with depth, like a restrained material texture. */
    if (scale > 34) {
        int bark;
        for (bark = 0; bark < 4; ++bark) {
            int by = y - 8 - bark * (height / 11);
            int bx = x - trunkW / 2 + (bark % 2) * trunkW;
            lineColor(bx, by, bx + (kind == 1 ? 2 : -2), by - 5,
                      (bark & 1) ? BROWN : LIGHTRED);
        }
    }

    drawTreeRoots(x, y, scale, kind, alive);

    /* Branches grow out of the trunk, not just a flat stick silhouette. */
    lineColor(topX, topY + crown, topX - side * crown, topY + crown * 2, BROWN);
    lineColor(topX, topY + crown * 2, topX + side * crown, topY + crown * 3, BROWN);

    if (alive) {
        int leaf = (kind == 2) ? LIGHTGREEN : GREEN;
        if (kind == 2) {
            p[0] = topX - crown; p[1] = topY + crown;
            p[2] = topX; p[3] = topY - crown * 2;
            p[4] = topX + crown; p[5] = topY + crown;
            p[6] = topX; p[7] = topY + crown * 2;
            polygon(4, p, leaf, LIGHTGREEN);
        } else {
            filledCircle(topX - crown / 2, topY + crown / 2, crown, GREEN);
            filledCircle(topX + crown / 2, topY + crown / 2, crown, leaf);
            filledCircle(topX, topY - crown / 3, crown, LIGHTGREEN);
            filledCircle(topX - crown / 3, topY + crown / 3, crown / 2, LIGHTCYAN);
            filledCircle(topX - crown / 4, topY + crown / 5, crown / 2, LIGHTGREEN);
            ellipseLine(topX, topY + crown / 3, crown, crown, GREEN);
            lineColor(topX - crown / 2, topY + crown / 2,
                      topX + crown / 2, topY + crown, DARKGRAY);
        }
        lineColor(topX - crown / 2, topY, topX - crown, topY + crown,
                  LIGHTCYAN);
        if (scale > 48) {
            putpixel(topX - crown / 2, topY + crown, YELLOW);
            putpixel(topX + crown / 2, topY + crown / 2, LIGHTGREEN);
        }
    } else {
        lineColor(topX - crown, topY + crown, topX - crown * 2,
                  topY + crown / 2, DARKGRAY);
        lineColor(topX + crown / 2, topY + crown, topX + crown * 2,
                  topY + crown / 3, DARKGRAY);
        lineColor(topX, topY + crown, topX + crown / 3,
                  topY - crown, LIGHTGRAY);
        lineColor(topX - crown / 2, topY + crown / 2,
                  topX - crown * 2, topY - crown / 3, BROWN);
    }
}

void drawFlower3D(int wx, int wz, int frame, int color)
{
    int x, y, scale, r;
    project3D(wx, 0, wz, &x, &y, &scale);
    if (x < 0 || x > 639 || y < 170 || y > 345) return;
    r = clampi(scale / 18, 1, 5);
    lineColor(x, y, x, y - r * 3, LIGHTGREEN);
    filledCircle(x, y - r * 4, r, color);
    filledCircle(x - r, y - r * 5, r, color);
    filledCircle(x + r, y - r * 5, r, color);
    filledCircle(x, y - r * 6, r, LIGHTMAGENTA);
    filledCircle(x, y - r * 5, 1, YELLOW);
    if ((frame + wx) % 17 < 3) drawStar(x + r * 2, y - r * 7, 2, WHITE);
}

void drawFern3D(int wx, int wz, int frame, int restored)
{
    int x, y, scale, sway, stem, i, spread, lift, leafColor;
    project3D(wx, 0, wz, &x, &y, &scale);
    if (x < 4 || x > 636 || y < 166 || y > 348) return;
    stem = clampi(scale / 4, 4, 15);
    sway = wave(frame + wx, 5, 2 + stem / 6);
    leafColor = restored ? LIGHTGREEN : DARKGRAY;
    lineColor(x, y, x + sway, y - stem, restored ? GREEN : BROWN);
    for (i = 0; i < 4; ++i) {
        lift = stem * (i + 1) / 4;
        spread = stem * (4 - i) / 5;
        lineColor(x + sway * i / 4, y - lift,
                  x - spread + sway, y - lift - spread / 2, leafColor);
        lineColor(x + sway * i / 4, y - lift,
                  x + spread + sway, y - lift - spread / 2, leafColor);
        if (scale > 34) {
            filledCircle(x - spread + sway, y - lift - spread / 2,
                         clampi(scale / 36, 1, 2),
                         restored ? LIGHTCYAN : BROWN);
            filledCircle(x + spread + sway, y - lift - spread / 2,
                         clampi(scale / 36, 1, 2), leafColor);
        }
    }
    drawStar(x + sway, y - stem - 2, 1, restored ? YELLOW : DARKGRAY);
}


void drawAtmosphericMist(int frame, int restored)
{
    int layer, x, y, lastX, lastY, color, segment;
    /* Three parallax mist shelves soften the hard horizon into forest depth. */
    for (layer = 0; layer < 3; ++layer) {
        int baseY = 166 + layer * 22;
        int speed = 3 + layer * 2;
        int span = 3 + layer * 2;
        color = restored ?
            ((layer == 0) ? GREEN : (layer == 1) ? LIGHTGREEN : LIGHTCYAN) :
            ((layer == 0) ? BLUE : (layer == 1) ? DARKGRAY : LIGHTBLUE);
        lastX = 0;
        lastY = baseY + wave(frame + layer * 17, speed, span);
        for (x = 16, segment = 0; x <= 640; x += 16, ++segment) {
            y = baseY + wave(frame + x / 4 + layer * 19, speed, span);
            lineColor(lastX, lastY, x, y, color);
            if ((segment + layer) % 3 == 0) {
                lineColor(lastX, lastY + 2, x, y + 2,
                          restored ? LIGHTCYAN : DARKGRAY);
            }
            lastX = x;
            lastY = y;
        }
    }
    /* Low drifting wisps give the clearing a cool, damp atmosphere. */
    for (layer = 0; layer < 6; ++layer) {
        int drift = (frame / 3 + layer * 97) % 690 - 25;
        int yy = 194 + layer * 17 + wave(frame + layer * 13, 3, 3);
        lineColor(drift, yy, drift + 24, yy - 2,
                  restored ? LIGHTGREEN : DARKGRAY);
        lineColor(drift + 5, yy + 3, drift + 29, yy + 1,
                  restored ? GREEN : BLUE);
    }
}

void drawGroundRelics(int frame, int restored)
{
    int i, wx, wz, x, y, scale, r, p[10], stoneColor;
    /* Deterministic stones, leaf litter and tiny fungi add a readable material pass. */
    for (i = 0; i < 24; ++i) {
        wx = (noise2(i * 23, i * 7, 207) % 760) - 380;
        wz = 120 + noise2(i * 17, i * 11, 53) % 760;
        project3D(wx, 0, wz, &x, &y, &scale);
        if (x < 4 || x > 636 || y < 172 || y > 322) continue;
        r = clampi(scale / 14, 1, 7);
        p[0] = x - r; p[1] = y;
        p[2] = x - r / 2; p[3] = y - r / 2;
        p[4] = x + r; p[5] = y - r / 3;
        p[6] = x + r * 2 / 3; p[7] = y + r / 2;
        p[8] = x - r / 2; p[9] = y + r / 2;
        stoneColor = restored ?
            ((i % 3 == 0) ? LIGHTGRAY : BROWN) :
            ((i % 3 == 0) ? DARKGRAY : BROWN);
        polygon(5, p, stoneColor, restored ? LIGHTRED : DARKGRAY);
        if (r > 3) {
            lineColor(x - r / 2, y - 1, x + r / 2, y - 2,
                      restored ? LIGHTGRAY : LIGHTRED);
        }
        if (i % 4 == 0) {
            putpixel(x - r, y - r, restored ? LIGHTGREEN : DARKGRAY);
            putpixel(x + r, y + r / 2, restored ? YELLOW : BROWN);
        }
    }

    /* Tiny mushroom caps are placed at several depth planes. */
    for (i = 0; i < 6; ++i) {
        wx = (i % 2 ? 1 : -1) * (46 + i * 31);
        wz = 190 + i * 91;
        project3D(wx, 0, wz, &x, &y, &scale);
        if (x < 4 || x > 636 || y < 175 || y > 320) continue;
        r = clampi(scale / 30, 1, 3);
        lineColor(x, y, x, y - r * 3, LIGHTGRAY);
        filledCircle(x, y - r * 3, r * 2, restored ? LIGHTRED : BROWN);
        lineColor(x - r, y - r * 3, x + r, y - r * 3,
                  restored ? LIGHTMAGENTA : LIGHTRED);
        if (i % 2 == 0) putpixel(x, y - r * 4, WHITE);
    }

    /* Moving glints are sparse, so the textured floor does not become noise. */
    for (i = 0; i < 8; ++i) {
        int x2 = 35 + (i * 79 + frame / 2) % 565;
        int y2 = 238 + (i * 13) % 74;
        if ((frame + i * 7) % 18 < 5) {
            putpixel(x2, y2, restored ? LIGHTCYAN : LIGHTBLUE);
        }
    }
}

void drawForest(int frame, int restored, int radiant)
{
    int i;
    drawSky(frame, radiant);
    drawMountains(frame, radiant);
    drawGroundPlane(frame, restored);
    drawAtmosphericMist(frame, restored);

    /* Far silhouettes first, foreground trees last: actual depth layering. */
    for (i = 0; i < TREE_COUNT; ++i) {
        int idx = TREE_DRAW_ORDER[i];
        drawTree3D(trees[idx].x, trees[idx].z, trees[idx].height,
                   trees[idx].kind, restored, frame);
    }

    if (restored) {
        for (i = 0; i < 28; ++i) {
            int wx = (noise2(i, 19, 29) % 760) - 380;
            int wz = 170 + noise2(i * 7, 11, 81) % 650;
            int col = (i % 4 == 0) ? YELLOW :
                      (i % 3 == 0) ? LIGHTMAGENTA : LIGHTCYAN;
            drawFlower3D(wx, wz, frame, col);
        }
    } else {
        for (i = 0; i < 30; ++i) {
            int wx = (noise2(i, 7, 11) % 760) - 380;
            int wz = 170 + noise2(i * 11, 23, 51) % 650;
            int x, y, scale;
            project3D(wx, 0, wz, &x, &y, &scale);
            if (x > 0 && x < 640 && y > 165 && y < 346)
                lineColor(x, y, x + scale / 35, y - scale / 25, DARKGRAY);
        }
    }

    /* Ferns and low plants establish foreground scale beside the stream. */
    for (i = 0; i < 10; ++i) {
        int side = (i & 1) ? 1 : -1;
        drawFern3D(side * (92 + i * 15), 160 + i * 66, frame, restored);
    }

    /* Floating pollen / fireflies, with depth-dependent size. */
    for (i = 0; i < 34; ++i) {
        int wx = (noise2(i, 31, 7) % 680) - 340;
        int wz = 120 + noise2(i * 5, 17, 91) % 620;
        int x, y, scale;
        project3D(wx + wave(frame + i * 9, 5, 12), 25 + (i % 5) * 9,
                  wz, &x, &y, &scale);
        y += wave(frame + i * 13, 8, 3);
        if (x > 2 && x < 638 && y > 10 && y < 344) {
            int col = restored ? ((i & 1) ? LIGHTCYAN : YELLOW) :
                                 ((i & 1) ? LIGHTBLUE : LIGHTGRAY);
            putpixel(x, y, col);
            if (scale > 55 && i % 4 == 0) filledCircle(x, y, 1, col);
        }
    }
    drawGroundRelics(frame, restored);
    drawForegroundCanopy(frame, restored);
}

void drawForegroundCanopy(int frame, int restored)
{
    int left[12], right[12], i, x, y, leaf;
    left[0] = 0; left[1] = 142;
    left[2] = 18; left[3] = 154;
    left[4] = 34; left[5] = 202;
    left[6] = 53; left[7] = 258;
    left[8] = 27; left[9] = 316;
    left[10] = 0; left[11] = 337;
    right[0] = 640; right[1] = 136;
    right[2] = 622; right[3] = 153;
    right[4] = 604; right[5] = 207;
    right[6] = 586; right[7] = 264;
    right[8] = 615; right[9] = 318;
    right[10] = 640; right[11] = 338;
    polygon(6, left, BLACK, DARKGRAY);
    polygon(6, right, BLACK, DARKGRAY);

    /* Heavy roots and branches frame the scene without flattening its center. */
    lineColor(2, 322, 44, 278, BROWN);
    lineColor(18, 300, 71, 286, DARKGRAY);
    lineColor(638, 323, 598, 277, BROWN);
    lineColor(620, 301, 571, 286, DARKGRAY);
    lineColor(20, 184, 88 + wave(frame, 3, 4), 150, DARKGRAY);
    lineColor(620, 188, 548 + wave(frame + 11, 3, 4), 151, DARKGRAY);

    for (i = 0; i < 7; ++i) {
        x = 18 + i * 8;
        y = 168 + i * 13;
        lineColor(x, y, x + 34 + i * 2, y - 22, DARKGRAY);
        lineColor(622 - x, y + 4, 588 - i * 2, y - 20, DARKGRAY);
        if (restored) {
            leaf = (i & 1) ? LIGHTGREEN : GREEN;
            filledCircle(x + 28 + i * 2, y - 24, 4 + (i % 3), leaf);
            filledCircle(592 - i * 2, y - 22, 4 + (i % 3), LIGHTGREEN);
            lineColor(x + 23 + i * 2, y - 20, x + 34 + i * 2, y - 28, LIGHTCYAN);
        } else {
            lineColor(x + 30 + i * 2, y - 28, x + 38 + i * 2, y - 36, DARKGRAY);
            lineColor(590 - i * 2, y - 24, 582 - i * 2, y - 34, DARKGRAY);
        }
    }
    /* Tiny glints make the living canopy respond to the restored light. */
    if (restored) {
        for (i = 0; i < 6; ++i) {
            drawParticle(28 + i * 11, 218 + (i % 3) * 22, frame + i, YELLOW);
            drawParticle(612 - i * 11, 220 + (i % 3) * 20, frame + i + 4, LIGHTCYAN);
        }
    }
}

void drawParticle(int x, int y, int frame, int color)
{
    int pulse = 1 + ((frame / 3) % 3);
    drawStar(x, y, pulse, color);
}

void drawLightBeam(int x, int top, int bottom, int width, int color, int frame)
{
    int drift = wave(frame, 4, width / 4);
    int p[8], inner[8], core[8], midColor;
    midColor = (color == LIGHTGREEN) ? GREEN :
               (color == LIGHTCYAN) ? LIGHTBLUE : DARKGRAY;
    p[0] = x - width / 5 + drift; p[1] = top;
    p[2] = x + width / 5 + drift; p[3] = top;
    p[4] = x + width + drift; p[5] = bottom;
    p[6] = x - width + drift; p[7] = bottom;
    polygon(4, p, color, color);
    inner[0] = x - width / 9 + drift; inner[1] = top;
    inner[2] = x + width / 9 + drift; inner[3] = top;
    inner[4] = x + (width * 2) / 3 + drift; inner[5] = bottom;
    inner[6] = x - (width * 2) / 3 + drift; inner[7] = bottom;
    polygon(4, inner, midColor, midColor);
    core[0] = x - 1 + drift; core[1] = top;
    core[2] = x + 1 + drift; core[3] = top;
    core[4] = x + width / 4 + drift; core[5] = bottom;
    core[6] = x - width / 4 + drift; core[7] = bottom;
    polygon(4, core, LIGHTCYAN, LIGHTCYAN);
    lineColor(x + drift, top, x + width / 2 + drift, bottom, WHITE);
}

void drawBoy(int x, int y, int frame, int fading, int reaching)
{
    int bob = wave(frame, 9, 3);
    int headY = y - 51 + bob;
    int alpha = fading ? DARKGRAY : LIGHTCYAN;
    int cloak[12], fringe[10];
    int armLift = reaching ? -20 : wave(frame, 6, 5);
    int aura = 28 + (frame % 8);

    /* Contact shadow and layered spectral aura. */
    ellipseLine(x, y + 3, 24, 5, DARKGRAY);
    ellipseLine(x, y - 23, aura + 10, 42 + aura / 2,
                fading ? DARKGRAY : BLUE);
    ellipseLine(x, y - 23, aura, 34 + aura / 2,
                fading ? LIGHTGRAY : LIGHTBLUE);
    if (!fading) {
        ellipseLine(x, y - 23, aura - 8, 27 + aura / 2, LIGHTCYAN);
        drawParticle(x - 30, y - 16, frame, LIGHTCYAN);
        drawParticle(x + 29, y - 40, frame + 5, LIGHTBLUE);
    }

    /* Hair silhouette, face planes, eyes and a soft rim highlight. */
    filledCircle(x, headY, 17, fading ? LIGHTGRAY : LIGHTBLUE);
    filledCircle(x - 2, headY - 4, 14, fading ? LIGHTGRAY : WHITE);
    filledCircle(x + 3, headY - 12, 11, fading ? DARKGRAY : LIGHTCYAN);
    filledCircle(x - 6, headY + 1, 2, BLACK);
    filledCircle(x + 5, headY + 1, 2, BLACK);
    lineColor(x - 7, headY - 10, x + 3, headY - 15, fading ? DARKGRAY : WHITE);
    /* Faceted hair silhouette and moon-facing fringe. */
    fringe[0] = x - 15; fringe[1] = headY - 7;
    fringe[2] = x - 11; fringe[3] = headY - 16;
    fringe[4] = x - 2; fringe[5] = headY - 19;
    fringe[6] = x + 10; fringe[7] = headY - 13;
    fringe[8] = x + 14; fringe[9] = headY - 5;
    polygon(5, fringe, fading ? DARKGRAY : BLUE, fading ? DARKGRAY : LIGHTCYAN);
    /* Eye glints, cheek planes and the small star at the heart. */
    putpixel(x - 5, headY, WHITE);
    putpixel(x + 6, headY, WHITE);
    filledCircle(x - 10, headY + 6, 2, fading ? DARKGRAY : LIGHTBLUE);
    filledCircle(x + 10, headY + 6, 2, fading ? DARKGRAY : LIGHTCYAN);

    /* Ghost body: tapered cloak with three shaded planes and pointed tail. */
    cloak[0] = x - 13; cloak[1] = headY + 12;
    cloak[2] = x + 13; cloak[3] = headY + 12;
    cloak[4] = x + 20; cloak[5] = y - 5;
    cloak[6] = x + 9; cloak[7] = y - 1 + bob;
    cloak[8] = x; cloak[9] = y + 9 + bob;
    cloak[10] = x - 18; cloak[11] = y - 3;
    polygon(6, cloak, alpha, fading ? DARKGRAY : LIGHTBLUE);
    quad(x - 12, headY + 16, x - 1, headY + 13,
         x - 2, y + 1, x - 17, y - 3,
         fading ? LIGHTGRAY : LIGHTCYAN, fading ? DARKGRAY : WHITE);
    quad(x - 1, headY + 13, x + 12, headY + 15,
         x + 19, y - 5, x - 2, y + 1,
         fading ? DARKGRAY : LIGHTBLUE, fading ? DARKGRAY : LIGHTCYAN);

    /* Arms and tiny hands, animated independently. */
    lineColor(x - 10, headY + 18, x - 24, y - 12 + armLift, LIGHTBLUE);
    lineColor(x - 24, y - 12 + armLift, x - 30, y - 7 + armLift, LIGHTCYAN);
    lineColor(x + 10, headY + 18, x + (reaching ? 32 : 23), y - 15 - armLift, LIGHTBLUE);
    lineColor(x + (reaching ? 32 : 23), y - 15 - armLift,
              x + (reaching ? 38 : 28), y - 17 - armLift, LIGHTCYAN);

    /* A small star-core and cloth folds help the cloak read as a character, not a blob. */
    drawStar(x, y - 22, 3, fading ? LIGHTGRAY : YELLOW);
    lineColor(x - 2, y - 9, x - 5, y + 4, fading ? DARKGRAY : LIGHTCYAN);
    lineColor(x + 5, y - 9, x + 8, y + 2, fading ? DARKGRAY : LIGHTBLUE);

    if (fading) {
        int i;
        for (i = 0; i < 14; ++i) {
            int px = x - 24 + (i * 11 + frame * 2) % 50;
            int py = y - 12 - ((frame * 3 + i * 19) % 85);
            putpixel(px, py, (i & 1) ? LIGHTCYAN : WHITE);
        }
    }
}

void drawGirl(int x, int y, int frame, int raised, int nature, int kneeling)
{
    int bob = nature ? wave(frame, 5, 2) : wave(frame, 8, 1);
    int headY = y - 54 + bob;
    int dress[10], leaf[8];
    int armY = raised ? y - 58 : (kneeling ? y - 2 : y - 15);
    int pleat;
    int skirtY = kneeling ? y + 5 : y + 18;

    ellipseLine(x, y + 5, 22, 5, DARKGRAY);
    if (nature) {
        ellipseLine(x, y - 28, 37 + frame % 7, 58, LIGHTGREEN);
        ellipseLine(x, y - 28, 29 + frame % 5, 49, LIGHTCYAN);
    }

    /* Hair mass and face are separated to give the head a readable profile. */
    filledCircle(x, headY - 2, 18, nature ? GREEN : BROWN);
    filledCircle(x - 12, headY + 5, 9, nature ? LIGHTGREEN : BROWN);
    filledCircle(x + 12, headY + 5, 9, nature ? LIGHTGREEN : BROWN);
    filledCircle(x, headY + 1, 13, LIGHTRED);
    filledCircle(x - 4, headY, 2, BLACK);
    filledCircle(x + 5, headY, 2, BLACK);
    lineColor(x - 3, headY + 8, x + 4, headY + 8, RED);
    lineColor(x - 9, headY - 13, x + 2, headY - 17, LIGHTRED);
    putpixel(x - 3, headY - 1, WHITE);
    putpixel(x + 6, headY - 1, WHITE);
    filledCircle(x - 9, headY + 7, 2, LIGHTMAGENTA);
    filledCircle(x + 9, headY + 7, 2, LIGHTRED);
    /* Leaf crown, long hair ribbons and layered nature halo. */
    if (nature) {
        leaf[0] = x - 19; leaf[1] = headY - 12;
        leaf[2] = x - 24; leaf[3] = headY - 25;
        leaf[4] = x - 11; leaf[5] = headY - 19;
        leaf[6] = x - 7; leaf[7] = headY - 8;
        polygon(4, leaf, GREEN, LIGHTGREEN);
        leaf[0] = x - 5; leaf[1] = headY - 17;
        leaf[2] = x; leaf[3] = headY - 32;
        leaf[4] = x + 7; leaf[5] = headY - 17;
        leaf[6] = x; leaf[7] = headY - 10;
        polygon(4, leaf, LIGHTGREEN, LIGHTCYAN);
        leaf[0] = x + 8; leaf[1] = headY - 8;
        leaf[2] = x + 13; leaf[3] = headY - 21;
        leaf[4] = x + 25; leaf[5] = headY - 17;
        leaf[6] = x + 18; leaf[7] = headY - 5;
        polygon(4, leaf, GREEN, LIGHTGREEN);
        lineColor(x - 15, headY + 7, x - 21, headY + 34, BROWN);
        lineColor(x + 14, headY + 7, x + 21, headY + 34, BROWN);
        lineColor(x - 21, headY + 34, x - 17, headY + 42, LIGHTGREEN);
        lineColor(x + 21, headY + 34, x + 17, headY + 42, LIGHTGREEN);
    } else {
        lineColor(x - 14, headY - 6, x - 21, headY + 20, BROWN);
        lineColor(x + 14, headY - 6, x + 21, headY + 20, BROWN);
    }

    /* Dress silhouette with light-facing front panel and darker side panel. */
    dress[0] = x - 10; dress[1] = headY + 14;
    dress[2] = x + 10; dress[3] = headY + 14;
    dress[4] = x + 24; dress[5] = skirtY;
    dress[6] = x - 23; dress[7] = skirtY;
    dress[8] = x - 10; dress[9] = headY + 14;
    polygon(5, dress, nature ? GREEN : MAGENTA, nature ? LIGHTGREEN : LIGHTRED);
    quad(x - 8, headY + 17, x + 2, headY + 17,
         x + 8, skirtY - 2, x - 13, skirtY - 2,
         nature ? LIGHTGREEN : LIGHTRED, nature ? LIGHTCYAN : LIGHTMAGENTA);
    /* Bodice, sash and individual skirt folds. */
    quad(x - 7, headY + 17, x + 7, headY + 17,
         x + 5, headY + 30, x - 5, headY + 30,
         nature ? LIGHTCYAN : LIGHTMAGENTA, nature ? LIGHTGREEN : LIGHTRED);
    lineColor(x - 8, headY + 27, x + 8, headY + 27, YELLOW);
    lineColor(x - 7, headY + 30, x + 9, skirtY - 3, nature ? LIGHTCYAN : LIGHTRED);
    lineColor(x + 7, headY + 30, x - 8, skirtY - 3, nature ? GREEN : RED);
    for (pleat = -1; pleat <= 1; ++pleat) {
        lineColor(x + pleat * 5, headY + 32,
                  x + pleat * 11, skirtY - 2,
                  nature ? LIGHTGREEN : LIGHTMAGENTA);
    }
    lineColor(x + 10, headY + 20, x + 18, skirtY - 3, nature ? GREEN : RED);

    /* Sleeves, arms, hands and legs. */
    lineColor(x - 9, headY + 20, x - 19, armY, LIGHTRED);
    lineColor(x - 19, armY, x - 22, armY - 4, LIGHTRED);
    lineColor(x + 9, headY + 20, x + 18, raised ? armY + 8 : armY, LIGHTRED);
    lineColor(x + 18, raised ? armY + 8 : armY,
              x + 23, raised ? armY + 2 : armY - 2, LIGHTRED);
    if (!kneeling) {
        lineColor(x - 8, skirtY - 1, x - 11, y + 30, BROWN);
        lineColor(x + 8, skirtY - 1, x + 11, y + 30, BROWN);
        lineColor(x - 11, y + 30, x - 2, y + 31, LIGHTRED);
        lineColor(x + 11, y + 30, x + 20, y + 31, LIGHTRED);
    } else {
        lineColor(x - 9, skirtY - 1, x - 25, y + 12, BROWN);
        lineColor(x + 8, skirtY - 1, x + 25, y + 12, BROWN);
    }

    /* A jewel and fine seams give the dress a more intentional silhouette. */
    filledCircle(x, headY + 22, 3, nature ? YELLOW : LIGHTMAGENTA);
    lineColor(x - 15, skirtY - 2, x, skirtY + 2, nature ? LIGHTCYAN : LIGHTRED);
    lineColor(x, skirtY + 2, x + 15, skirtY - 2, nature ? LIGHTGREEN : LIGHTRED);

    if (nature) {
        lineColor(x - 14, headY - 12, x - 23, headY - 25, LIGHTGREEN);
        lineColor(x, headY - 17, x, headY - 32, LIGHTGREEN);
        lineColor(x + 14, headY - 12, x + 23, headY - 25, LIGHTGREEN);
        drawStar(x, headY - 33, 5, YELLOW);
        drawParticle(x - 28, headY - 20, frame, LIGHTCYAN);
        drawParticle(x + 30, headY - 9, frame + 4, YELLOW);
    }
}

static int depthUnit(int value, int scale)
{
    return (int)(((long)value * (long)scale) / 45L);
}

void drawBoyPerspective(int wx, int wz, int frame, int fading, int reaching)
{
    int x, groundY, scale, unit, headY, headR, aura, cloak[12], fringe[10];
    project3D(wx, 0, wz, &x, &groundY, &scale);
    if (x < 28 || x > 612 || groundY < 160 || groundY > 342) return;
    unit = clampi(scale, 28, 58);
    headR = clampi(depthUnit(15, unit), 6, 19);
    headY = groundY - depthUnit(52, unit) + wave(frame, 8, depthUnit(2, unit));
    aura = depthUnit(30, unit) + frame % 5;

    ellipseLine(x, groundY + depthUnit(2, unit), depthUnit(22, unit),
                depthUnit(5, unit), DARKGRAY);
    ellipseLine(x, groundY - depthUnit(25, unit), aura + depthUnit(12, unit),
                depthUnit(45, unit), fading ? DARKGRAY : BLUE);
    if (!fading) {
        ellipseLine(x, groundY - depthUnit(25, unit), aura,
                    depthUnit(36, unit), LIGHTBLUE);
        ellipseLine(x, groundY - depthUnit(25, unit), aura - 4,
                    depthUnit(28, unit), LIGHTCYAN);
    }

    filledCircle(x, headY, headR, fading ? LIGHTGRAY : LIGHTBLUE);
    filledCircle(x - depthUnit(2, unit), headY - depthUnit(4, unit),
                 depthUnit(11, unit), fading ? LIGHTGRAY : WHITE);
    filledCircle(x + depthUnit(4, unit), headY - depthUnit(10, unit),
                 depthUnit(8, unit), fading ? DARKGRAY : LIGHTCYAN);
    filledCircle(x - depthUnit(4, unit), headY, 1, BLACK);
    filledCircle(x + depthUnit(4, unit), headY, 1, BLACK);
    /* Faceted hair silhouette and moon-facing fringe. */
    fringe[0] = x - depthUnit(14, unit); fringe[1] = headY - depthUnit(5, unit);
    fringe[2] = x - depthUnit(10, unit); fringe[3] = headY - depthUnit(15, unit);
    fringe[4] = x - depthUnit(2, unit); fringe[5] = headY - depthUnit(18, unit);
    fringe[6] = x + depthUnit(9, unit); fringe[7] = headY - depthUnit(12, unit);
    fringe[8] = x + depthUnit(13, unit); fringe[9] = headY - depthUnit(4, unit);
    polygon(5, fringe, fading ? DARKGRAY : BLUE, fading ? DARKGRAY : LIGHTCYAN);
    /* Eye glints, cheek planes and the small star at the heart. */
    putpixel(x - depthUnit(3, unit), headY - 1, WHITE);
    putpixel(x + depthUnit(5, unit), headY - 1, WHITE);
    filledCircle(x - depthUnit(8, unit), headY + depthUnit(6, unit), 1,
                 fading ? DARKGRAY : LIGHTBLUE);
    filledCircle(x + depthUnit(8, unit), headY + depthUnit(6, unit), 1,
                 fading ? DARKGRAY : LIGHTCYAN);

    cloak[0] = x - depthUnit(12, unit); cloak[1] = headY + depthUnit(10, unit);
    cloak[2] = x + depthUnit(12, unit); cloak[3] = headY + depthUnit(10, unit);
    cloak[4] = x + depthUnit(19, unit); cloak[5] = groundY - depthUnit(7, unit);
    cloak[6] = x + depthUnit(9, unit); cloak[7] = groundY - depthUnit(2, unit);
    cloak[8] = x; cloak[9] = groundY + depthUnit(9, unit);
    cloak[10] = x - depthUnit(18, unit); cloak[11] = groundY - depthUnit(4, unit);
    polygon(6, cloak, fading ? DARKGRAY : LIGHTBLUE,
            fading ? DARKGRAY : LIGHTCYAN);
    quad(x - depthUnit(10, unit), headY + depthUnit(14, unit),
         x - depthUnit(1, unit), headY + depthUnit(12, unit),
         x - depthUnit(2, unit), groundY,
         x - depthUnit(16, unit), groundY - depthUnit(4, unit),
         fading ? LIGHTGRAY : LIGHTCYAN, fading ? DARKGRAY : WHITE);
    quad(x, headY + depthUnit(12, unit),
         x + depthUnit(10, unit), headY + depthUnit(14, unit),
         x + depthUnit(17, unit), groundY - depthUnit(6, unit),
         x - depthUnit(2, unit), groundY,
         fading ? DARKGRAY : BLUE, fading ? DARKGRAY : LIGHTBLUE);

    lineColor(x - depthUnit(9, unit), headY + depthUnit(17, unit),
              x - depthUnit(23, unit), groundY - depthUnit(14, unit), LIGHTBLUE);
    lineColor(x + depthUnit(9, unit), headY + depthUnit(17, unit),
              x + depthUnit(reaching ? 33 : 22, unit),
              groundY - depthUnit(reaching ? 22 : 14, unit), LIGHTBLUE);
    if (!fading) drawStar(x, groundY - depthUnit(26, unit),
                          clampi(unit / 14, 2, 4), LIGHTCYAN);
    if (fading) {
        int i;
        for (i = 0; i < 10; ++i) {
            int px = x - depthUnit(23, unit) + (i * 7 + frame * 2) % depthUnit(48, unit);
            int py = groundY - depthUnit(10, unit) - ((frame * 2 + i * 13) % depthUnit(76, unit));
            putpixel(px, py, (i & 1) ? LIGHTCYAN : WHITE);
        }
    }
}

void drawGirlPerspective(int wx, int wz, int frame, int raised, int nature, int kneeling)
{
    int x, groundY, scale, unit, headY, headR, skirtY, dress[10], leaf[8];
    int armY, hairColor, dressColor, pleat;
    project3D(wx, 0, wz, &x, &groundY, &scale);
    if (x < 28 || x > 612 || groundY < 160 || groundY > 342) return;
    unit = clampi(scale, 28, 58);
    headR = clampi(depthUnit(13, unit), 5, 17);
    headY = groundY - depthUnit(54, unit) + wave(frame, 6, depthUnit(2, unit));
    skirtY = groundY + depthUnit(kneeling ? 5 : 18, unit);
    armY = raised ? groundY - depthUnit(58, unit)
                  : kneeling ? groundY - depthUnit(2, unit)
                             : groundY - depthUnit(15, unit);
    hairColor = nature ? LIGHTGREEN : BROWN;
    dressColor = nature ? GREEN : MAGENTA;

    ellipseLine(x, groundY + depthUnit(4, unit), depthUnit(21, unit),
                depthUnit(5, unit), DARKGRAY);
    if (nature) {
        ellipseLine(x, groundY - depthUnit(28, unit), depthUnit(39, unit),
                    depthUnit(56, unit), LIGHTGREEN);
        ellipseLine(x, groundY - depthUnit(28, unit), depthUnit(31, unit),
                    depthUnit(47, unit), LIGHTCYAN);
    }
    filledCircle(x, headY - depthUnit(2, unit), headR + depthUnit(4, unit), hairColor);
    filledCircle(x - depthUnit(10, unit), headY + depthUnit(5, unit),
                 depthUnit(7, unit), hairColor);
    filledCircle(x + depthUnit(10, unit), headY + depthUnit(5, unit),
                 depthUnit(7, unit), hairColor);
    filledCircle(x, headY + 1, headR, LIGHTRED);
    filledCircle(x - depthUnit(4, unit), headY, 1, BLACK);
    filledCircle(x + depthUnit(4, unit), headY, 1, BLACK);
    putpixel(x - depthUnit(3, unit), headY - 1, WHITE);
    putpixel(x + depthUnit(5, unit), headY - 1, WHITE);
    filledCircle(x - depthUnit(8, unit), headY + depthUnit(6, unit), 1, LIGHTMAGENTA);
    filledCircle(x + depthUnit(8, unit), headY + depthUnit(6, unit), 1, LIGHTRED);
    /* Leaf crown, long hair ribbons and layered nature halo. */
    if (nature) {
        leaf[0] = x - depthUnit(19, unit); leaf[1] = headY - depthUnit(12, unit);
        leaf[2] = x - depthUnit(24, unit); leaf[3] = headY - depthUnit(25, unit);
        leaf[4] = x - depthUnit(11, unit); leaf[5] = headY - depthUnit(19, unit);
        leaf[6] = x - depthUnit(7, unit); leaf[7] = headY - depthUnit(8, unit);
        polygon(4, leaf, GREEN, LIGHTGREEN);
        leaf[0] = x - depthUnit(5, unit); leaf[1] = headY - depthUnit(17, unit);
        leaf[2] = x; leaf[3] = headY - depthUnit(32, unit);
        leaf[4] = x + depthUnit(7, unit); leaf[5] = headY - depthUnit(17, unit);
        leaf[6] = x; leaf[7] = headY - depthUnit(10, unit);
        polygon(4, leaf, LIGHTGREEN, LIGHTCYAN);
        leaf[0] = x + depthUnit(8, unit); leaf[1] = headY - depthUnit(8, unit);
        leaf[2] = x + depthUnit(13, unit); leaf[3] = headY - depthUnit(21, unit);
        leaf[4] = x + depthUnit(25, unit); leaf[5] = headY - depthUnit(17, unit);
        leaf[6] = x + depthUnit(18, unit); leaf[7] = headY - depthUnit(5, unit);
        polygon(4, leaf, GREEN, LIGHTGREEN);
        lineColor(x - depthUnit(15, unit), headY + depthUnit(7, unit),
                  x - depthUnit(21, unit), headY + depthUnit(34, unit), BROWN);
        lineColor(x + depthUnit(14, unit), headY + depthUnit(7, unit),
                  x + depthUnit(21, unit), headY + depthUnit(34, unit), BROWN);
    } else {
        lineColor(x - depthUnit(14, unit), headY - depthUnit(6, unit),
                  x - depthUnit(21, unit), headY + depthUnit(20, unit), BROWN);
        lineColor(x + depthUnit(14, unit), headY - depthUnit(6, unit),
                  x + depthUnit(21, unit), headY + depthUnit(20, unit), BROWN);
    }

    dress[0] = x - depthUnit(9, unit); dress[1] = headY + depthUnit(13, unit);
    dress[2] = x + depthUnit(9, unit); dress[3] = headY + depthUnit(13, unit);
    dress[4] = x + depthUnit(22, unit); dress[5] = skirtY;
    dress[6] = x - depthUnit(22, unit); dress[7] = skirtY;
    dress[8] = dress[0]; dress[9] = dress[1];
    polygon(5, dress, dressColor, nature ? LIGHTGREEN : LIGHTRED);
    quad(x - depthUnit(7, unit), headY + depthUnit(17, unit),
         x + depthUnit(2, unit), headY + depthUnit(17, unit),
         x + depthUnit(8, unit), skirtY - 2,
         x - depthUnit(12, unit), skirtY - 2,
         nature ? LIGHTGREEN : LIGHTRED, nature ? LIGHTCYAN : LIGHTMAGENTA);
    /* Bodice, sash and individual skirt folds. */
    quad(x - depthUnit(6, unit), headY + depthUnit(17, unit),
         x + depthUnit(6, unit), headY + depthUnit(17, unit),
         x + depthUnit(5, unit), headY + depthUnit(29, unit),
         x - depthUnit(5, unit), headY + depthUnit(29, unit),
         nature ? LIGHTCYAN : LIGHTMAGENTA, nature ? LIGHTGREEN : LIGHTRED);
    lineColor(x - depthUnit(8, unit), headY + depthUnit(27, unit),
              x + depthUnit(8, unit), headY + depthUnit(27, unit), YELLOW);
    lineColor(x - depthUnit(7, unit), headY + depthUnit(30, unit),
              x + depthUnit(9, unit), skirtY - 3, nature ? LIGHTCYAN : LIGHTRED);
    lineColor(x + depthUnit(7, unit), headY + depthUnit(30, unit),
              x - depthUnit(8, unit), skirtY - 3, nature ? GREEN : RED);
    for (pleat = -1; pleat <= 1; ++pleat) {
        lineColor(x + depthUnit(pleat * 5, unit), headY + depthUnit(32, unit),
                  x + depthUnit(pleat * 11, unit), skirtY - 2,
                  nature ? LIGHTGREEN : LIGHTMAGENTA);
    }
    lineColor(x, headY + depthUnit(18, unit), x, skirtY - 1, YELLOW);
    lineColor(x - depthUnit(8, unit), headY + depthUnit(19, unit),
              raised ? x - depthUnit(52, unit) : x - depthUnit(18, unit),
              raised ? groundY - depthUnit(22, unit) : armY,
              raised ? LIGHTCYAN : LIGHTRED);
    lineColor(x + depthUnit(8, unit), headY + depthUnit(19, unit),
              x + depthUnit(18, unit), raised ? armY + depthUnit(8, unit) : armY,
              LIGHTRED);
    if (!kneeling) {
        lineColor(x - depthUnit(7, unit), skirtY - 1,
                  x - depthUnit(10, unit), groundY + depthUnit(28, unit), BROWN);
        lineColor(x + depthUnit(7, unit), skirtY - 1,
                  x + depthUnit(10, unit), groundY + depthUnit(28, unit), BROWN);
    } else {
        lineColor(x - depthUnit(7, unit), skirtY - 1,
                  x - depthUnit(23, unit), groundY + depthUnit(10, unit), BROWN);
        lineColor(x + depthUnit(7, unit), skirtY - 1,
                  x + depthUnit(23, unit), groundY + depthUnit(10, unit), BROWN);
    }
    if (nature) {
        lineColor(x - depthUnit(12, unit), headY - depthUnit(11, unit),
                  x - depthUnit(21, unit), headY - depthUnit(23, unit), LIGHTGREEN);
        lineColor(x, headY - depthUnit(16, unit),
                  x, headY - depthUnit(31, unit), LIGHTGREEN);
        lineColor(x + depthUnit(12, unit), headY - depthUnit(11, unit),
                  x + depthUnit(21, unit), headY - depthUnit(23, unit), LIGHTGREEN);
        drawStar(x, headY - depthUnit(32, unit), 3, YELLOW);
    }
    if (raised) drawParticle(x, headY - depthUnit(38, unit), frame, LIGHTCYAN);
}

void drawButterfly(int x, int y, int frame, int color)
{
    int flap = (frame / 3) % 2;
    filledCircle(x - 7, y - flap * 3, 6, color);
    filledCircle(x + 7, y - (1 - flap) * 3, 6, color);
    filledCircle(x, y, 2, YELLOW);
    lineColor(x, y - 2, x - 4, y - 8, LIGHTCYAN);
    lineColor(x, y - 2, x + 4, y - 8, LIGHTCYAN);
    lineColor(x, y - 1, x, y + 7, BROWN);
}

void drawRabbit(int x, int y, int hop)
{
    int yy = y - hop;
    ellipseLine(x, yy, 12, 8, LIGHTGRAY);
    filledCircle(x, yy - 1, 9, LIGHTGRAY);
    filledCircle(x + 9, yy - 8, 7, WHITE);
    filledCircle(x + 6, yy - 20, 3, LIGHTGRAY);
    filledCircle(x + 13, yy - 19, 3, LIGHTGRAY);
    filledCircle(x + 11, yy - 9, 1, BLACK);
    lineColor(x - 8, yy + 6, x - 15, yy + 10, DARKGRAY);
}

void drawDeer(int x, int y, int frame)
{
    int step = (frame / 8) % 2;
    filledCircle(x, y - 16, 13, BROWN);
    filledCircle(x + 12, y - 29, 8, LIGHTRED);
    filledCircle(x + 18, y - 27, 3, WHITE);
    lineColor(x + 8, y - 36, x + 1, y - 52, BROWN);
    lineColor(x + 1, y - 52, x - 8, y - 58, BROWN);
    lineColor(x + 1, y - 52, x + 9, y - 62, BROWN);
    lineColor(x + 1, y - 52, x + 3, y - 65, BROWN);
    lineColor(x - 4, y - 8, x - 6, y + 8 + step * 2, BROWN);
    lineColor(x + 5, y - 8, x + 8, y + 8 - step * 2, BROWN);
    lineColor(x + 13, y - 8, x + 16, y + 8 + step * 2, BROWN);
    lineColor(x - 12, y - 16, x - 22, y - 23, BROWN);
}

void drawAnimals(int frame, int finale)
{
    int rabbitX = finale ? 150 : 120;
    drawRabbit(rabbitX + wave(frame, 4, 5), 292, (frame / 5) % 5);
    drawRabbit(470 + wave(frame + 13, 5, 4), 306, (frame / 6) % 4);
    drawDeer(535, 300, frame);
    drawButterfly(420 + wave(frame, 7, 24), 214 + wave(frame + 8, 5, 9),
                  frame, LIGHTMAGENTA);
    drawButterfly(185 + wave(frame + 15, 6, 18), 238, frame + 4, YELLOW);
    if (finale) {
        int i;
        for (i = 0; i < 4; ++i) {
            int bx = (i * 137 + frame * 2) % 620 + 10;
            int by = 90 + i * 18 + wave(frame + i * 9, 8, 6);
            lineColor(bx - 8, by, bx, by - 5, LIGHTCYAN);
            lineColor(bx, by - 5, bx + 8, by, LIGHTCYAN);
        }
    }
}

void drawStarfall(int frame)
{
    int y = 20 + frame * 2;
    int tail, x;
    if (y > 258) y = 258;
    for (tail = 1; tail <= 7; ++tail) {
        x = 320 - wave(frame + tail * 4, 5, tail * 2);
        lineColor(x, y - tail * 5, x, y - (tail - 1) * 5,
                  tail < 3 ? WHITE : (tail < 5 ? YELLOW : LIGHTRED));
    }
    drawStar(320, y, 9 + (frame % 3), YELLOW);
    filledCircle(320, y, 3, WHITE);
    if (frame > 95) {
        int r = (frame - 95) * 2;
        ellipseLine(320, 272, r, r / 3 + 1, LIGHTCYAN);
        ellipseLine(320, 272, r / 2, r / 6 + 1, YELLOW);
    }
}

void drawImpact(int frame)
{
    int i, radius = 12 + frame * 3;
    if (frame < 0) return;
    for (i = 0; i < 4; ++i) {
        ellipseLine(320, 274, radius + i * 15, (radius + i * 15) / 4 + 1,
                    (i & 1) ? LIGHTCYAN : YELLOW);
    }
    for (i = 0; i < 18; ++i) {
        int x = 320 + (int)(cos(i * PI / 9.0) * (radius + 18));
        int y = 270 + (int)(sin(i * PI / 9.0) * ((radius + 18) / 3));
        drawParticle(x, y, frame + i, (i & 1) ? WHITE : LIGHTCYAN);
    }
}

void drawNaturePulse(int frame)
{
    int i, radius = 10 + (frame * 5) % 145;
    for (i = 0; i < 5; ++i) {
        int r = radius + i * 17;
        ellipseLine(320, 270 - (frame < 115 ? frame * 2 / 3 : 76),
                    r, r / 3 + 2, (i & 1) ? LIGHTGREEN : LIGHTCYAN);
    }
    for (i = 0; i < 32; ++i) {
        int x = 320 + (int)(cos(i * PI / 16.0) * (radius + 8));
        int y = 270 - (frame < 115 ? frame * 2 / 3 : 76) +
                (int)(sin(i * PI / 16.0) * ((radius + 8) / 3));
        drawParticle(x, y, frame + i, (i & 1) ? YELLOW : LIGHTGREEN);
    }
}

void drawCaption(const char *message)
{
    filledRect(0, 326, W - 1, H - 1, BLACK);
    lineColor(0, 326, W - 1, 326, DARKGRAY);
    settextstyle(DEFAULT_FONT, HORIZ_DIR, 1);
    setcolor(DARKGRAY);
    outtextxy(21, 337, (char *)message);
    setcolor(WHITE);
    outtextxy(19, 335, (char *)message);
}

void playScene(int frames, SceneFrame drawFrame)
{
    int frame, key;
    for (frame = 0; frame < frames && !quitAnimation; ++frame) {
        if (kbhit()) {
            key = getch();
            if (key == 27) {
                quitAnimation = 1;
                break;
            }
            if (key == 32 || key == 13) break;
        }
        beginFrame();
        drawFrame(frame);
        endFrame();
        delay(FRAME_DELAY);
    }
}

void sceneOne(int frame)
{
    drawForest(frame, 0, 0);
    drawLightBeam(320, 12, 275, 44, BLUE, frame);
    drawStarfall(frame);
    if (frame > 100) drawImpact(frame - 100);
    if (frame < 55) drawCaption("THE LAST STAR  |  One light remains in the endless night.");
    else if (frame < 150) drawCaption("It descends through the silent sky...");
    else drawCaption("A forgotten forest receives its final star.");
}

void sceneTwo(int frame)
{
    int size = clampi(8 + frame / 3, 8, 62);
    int i;
    drawForest(frame, 0, 0);
    drawImpact(15 + frame / 2);
    ellipseLine(320, 260, size + 12, size / 2 + 8, LIGHTCYAN);
    ellipseLine(320, 260, size, size / 2, YELLOW);
    filledCircle(320, 260, size / 3, WHITE);
    for (i = 0; i < 22; ++i) {
        int x = 320 + wave(frame + i * 11, 7, 48 + i);
        int y = 260 + wave(frame + i * 17, 5, 38 + i);
        drawParticle(x, y, frame + i, (i & 1) ? LIGHTCYAN : YELLOW);
    }
    if (frame > 24) drawBoy(320, 267, frame, 0, 0);
    if (frame < 70) drawCaption("A shape gathers inside the fallen light...");
    else drawCaption("A little ghost awakens beneath the moon.");
}

void sceneThree(int frame)
{
    int worldX = -150 + (frame * 118) / 180;
    int worldZ = 820 - (int)(((long)frame * 300L) / 180L);
    int z;
    drawForest(frame, 0, 0);
    for (z = 0; z < 3; ++z)
        drawLightBeam(120 + z * 190, 150, 294, 35, DARKGRAY, frame + z * 12);
    drawAnimals(frame, 0);
    drawBoyPerspective(worldX, worldZ, frame, 0, 0);
    drawParticle(300 + wave(frame, 5, 18), 215, frame, LIGHTCYAN);
    drawParticle(345 + wave(frame + 7, 4, 16), 196, frame + 7, LIGHTBLUE);
    drawCaption("He wanders through a world that has forgotten how to bloom.");
}

void sceneFour(int frame)
{
    int girlWorldX = 190 - frame;
    drawForest(frame, 0, 0);
    drawBoyPerspective(-62, 475, frame, 0, 1);
    drawGirlPerspective(girlWorldX, 475, frame, 0, 0, 0);
    drawButterfly(335 + wave(frame, 6, 28), 220, frame, LIGHTMAGENTA);
    drawLightBeam(455, 155, 287, 24, BLUE, frame);
    if (frame < 65) drawCaption("A second presence enters the moonlit clearing.");
    else drawCaption("GIRL:  Are you okay?");
}

void sceneFive(int frame)
{
    int fade = frame > 42;
    int i;
    drawForest(frame, 0, 0);
    if (frame < 145) drawBoyPerspective(-62, 475, frame, fade, 1);
    drawGirlPerspective(82, 475, frame, frame >= 65 && frame < 150, 0, frame > 155);
    if (frame > 50) {
        for (i = 0; i < 28; ++i) {
            int x = 285 + wave(frame + i * 7, 9, 34 + i);
            int y = 242 - ((frame - 50) * 2 + i * 13) % 105;
            drawParticle(x, y, frame + i, (i & 1) ? WHITE : LIGHTCYAN);
        }
    }
    if (frame < 65) drawCaption("His light begins to fracture into the night.");
    else if (frame < 150) drawCaption("BOY:  I'm running out of time.");
    else drawCaption("She reaches for him, but the light slips away.");
}

void sceneSix(int frame)
{
    int lift = frame < 115 ? frame * 2 / 3 : 76;
    drawForest(frame, frame > 62, 1);
    drawNaturePulse(frame);
    drawLightBeam(320, 80, 295, 70, frame > 80 ? LIGHTGREEN : LIGHTCYAN, frame);
    drawGirl(320, 286 - lift, frame, 1, frame > 55, 0);
    if (frame < 80) drawBoy(250, 287, frame, 1, 0);
    if (frame > 85) drawAnimals(frame, 1);
    if (frame < 75) drawCaption("Her grief becomes a pulse of living light.");
    else if (frame < 145) drawCaption("Roots awaken. The forest remembers its life.");
    else drawCaption("She becomes part of the world he saved.");
}

void sceneSeven(int frame)
{
    int i;
    drawForest(frame, 1, 1);
    drawLightBeam(160, 50, 310, 48, LIGHTCYAN, frame);
    drawLightBeam(475, 62, 310, 42, LIGHTGREEN, frame + 17);
    drawAnimals(frame, 1);
    for (i = 0; i < 14; ++i) {
        int x = 25 + (i * 47 + frame) % 590;
        int y = 175 + (i * 19 + frame / 2) % 135;
        drawParticle(x, y, frame + i, (i & 1) ? YELLOW : LIGHTCYAN);
    }
    drawStar(205, 115, 5, LIGHTCYAN);
    drawStar(434, 115, 5, YELLOW);
    if (frame < 65) drawCaption("The forest breathes again. Life moves beneath the moon.");
    else drawCaption("THE END  |  The forest lives on.");
}

int main(void)
{
    int gd = VGA;
    int gm = VGAMED;
    char bgiPath[96];

    if (!findBGIPath(bgiPath)) {
        clrscr();
        cprintf("EGAVGA.BGI was not found. Check your Turbo C BGI folder.");
        getch();
        return 1;
    }

    initgraph(&gd, &gm, bgiPath);
    if (graphresult() != grOk) {
        clrscr();
        cprintf("BGI graphics error: %s", grapherrormsg(graphresult()));
        getch();
        return 1;
    }

    setviewport(0, 0, W - 1, H - 1, 1);
    initializePalette();
    initializeWorld();
    drawPage = 0;
    setvisualpage(0);
    setactivepage(1);

    playScene(240, sceneOne);
    playScene(180, sceneTwo);
    playScene(180, sceneThree);
    playScene(220, sceneFour);
    playScene(240, sceneFive);
    playScene(200, sceneSix);
    playScene(120, sceneSeven);

    closegraph();
    return 0;
}
