/* THE LAST STAR - Compact Turbo C 3.0 / DOSBox edition
 * VGA / VGAMED, 640 x 350, 16 colors, double-buffered BGI animation.
 * Compile with the Graphics Library enabled. SPACE skips a scene; ESC exits.
 */
#include <graphics.h>
#include <conio.h>
#include <dos.h>
#include <stdlib.h>
#include <stdio.h>
#include <string.h>

#define W 640
#define H 350
#define GROUND 270
#define STAR_COUNT 48
#define FRAME_DELAY 40

typedef struct { int x, y, size; } Star;
typedef void (*SceneFrame)(int);

static Star stars[STAR_COUNT];
static int drawPage = 0;
static int quitAnimation = 0;

int findBGIPath(char *path);
void initializePalette(void);
void initializeWorld(void);
void beginFrame(void);
void endFrame(void);
void drawStar(int x, int y, int size, int color);
void drawSky(int frame);
void drawTree(int x, int y, int scale, int alive);
void drawForest(int frame, int restored);
void drawFlower(int x, int y, int color);
void drawSparkle(int x, int y, int frame, int color);
void drawButterfly(int x, int y, int frame);
void drawAnimals(int frame);
void drawBoy(int x, int y, int frame, int fading);
void drawGirl(int x, int y, int frame, int raised, int nature);
void caption(const char *message);
void playScene(int frames, SceneFrame drawFrame);
void sceneOne(int frame);
void sceneTwo(int frame);
void sceneThree(int frame);
void sceneFour(int frame);
void sceneFive(int frame);
void sceneSix(int frame);
void sceneSeven(int frame);

int findBGIPath(char *path)
{
    const char *folders[4] = {"C:\\TURBOC3\\BGI", "C:\\TC\\BGI",
                        "C:\\BGI", ".\\BGI"};
    char testFile[96];
    FILE *file;
    int i;

    for (i = 0; i < 4; ++i) {
        sprintf(testFile, "%s\\EGAVGA.BGI", folders[i]);
        file = fopen(testFile, "rb");
        if (file != NULL) {
            fclose(file);
            strcpy(path, folders[i]);
            return 1;
        }
    }
    strcpy(path, "");
    return 0;
}

void initializePalette(void)
{
    setrgbpalette(BLACK, 0, 0, 3);
    setrgbpalette(BLUE, 2, 5, 19);
    setrgbpalette(GREEN, 3, 20, 8);
    setrgbpalette(CYAN, 5, 25, 31);
    setrgbpalette(RED, 42, 8, 11);
    setrgbpalette(MAGENTA, 26, 12, 31);
    setrgbpalette(BROWN, 24, 14, 7);
    setrgbpalette(LIGHTGRAY, 32, 37, 48);
    setrgbpalette(DARKGRAY, 12, 16, 25);
    setrgbpalette(LIGHTBLUE, 13, 25, 48);
    setrgbpalette(LIGHTGREEN, 16, 47, 22);
    setrgbpalette(LIGHTCYAN, 25, 48, 54);
    setrgbpalette(LIGHTRED, 55, 25, 28);
    setrgbpalette(LIGHTMAGENTA, 49, 31, 55);
    setrgbpalette(YELLOW, 59, 48, 25);
    setrgbpalette(WHITE, 63, 63, 63);
}

void initializeWorld(void)
{
    int i;
    srand(1993);
    for (i = 0; i < STAR_COUNT; ++i) {
        stars[i].x = 8 + rand() % (W - 16);
        stars[i].y = 8 + rand() % 166;
        stars[i].size = 1 + rand() % 3;
    }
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
    setcolor(color);
    line(x - size, y, x + size, y);
    line(x, y - size, x, y + size);
    if (size > 2) {
        line(x - size + 2, y - size + 2, x + size - 2, y + size - 2);
        line(x - size + 2, y + size - 2, x + size - 2, y - size + 2);
    }
}

void drawSky(int frame)
{
    int i;
    setbkcolor(BLACK);
    setfillstyle(SOLID_FILL, BLUE);
    bar(0, 0, W - 1, GROUND);

    for (i = 0; i < STAR_COUNT; ++i) {
        if ((i + frame / 5) % 4 != 0)
            drawStar(stars[i].x, stars[i].y, stars[i].size, LIGHTGRAY);
    }

    setcolor(LIGHTBLUE);
    ellipse(505, 56, 0, 360, 34, 34);
    setfillstyle(SOLID_FILL, LIGHTGRAY);
    fillellipse(505, 56, 25, 25);
    setfillstyle(SOLID_FILL, BLUE);
    fillellipse(516, 47, 22, 23);

    setcolor(DARKGRAY);
    ellipse(120, 190, 0, 360, 100, 18);
    ellipse(420, 205, 0, 360, 145, 21);
}

void drawTree(int x, int y, int scale, int alive)
{
    int color;
    setcolor(BROWN);
    line(x, y, x - 3 * scale, y - 35 * scale);
    line(x - 3 * scale, y - 35 * scale, x - 17 * scale, y - 51 * scale);
    line(x - 2 * scale, y - 29 * scale, x + 13 * scale, y - 47 * scale);
    line(x - 9 * scale, y - 43 * scale, x - 22 * scale, y - 52 * scale);

    if (alive) {
        color = LIGHTGREEN;
        setfillstyle(SOLID_FILL, GREEN);
        fillellipse(x - 16 * scale, y - 51 * scale, 15 * scale, 12 * scale);
        fillellipse(x + 12 * scale, y - 48 * scale, 16 * scale, 13 * scale);
        fillellipse(x - 2 * scale, y - 66 * scale, 19 * scale, 16 * scale);
        setfillstyle(SOLID_FILL, color);
        fillellipse(x - 4 * scale, y - 58 * scale, 11 * scale, 8 * scale);
    } else {
        setcolor(DARKGRAY);
        line(x - 18 * scale, y - 54 * scale, x - 24 * scale, y - 61 * scale);
        line(x + 10 * scale, y - 49 * scale, x + 20 * scale, y - 57 * scale);
        line(x - 3 * scale, y - 39 * scale, x + 3 * scale, y - 72 * scale);
    }
}

void drawFlower(int x, int y, int color)
{
    int petal;
    setcolor(LIGHTGREEN);
    line(x, y + 5, x, y + 15);
    setfillstyle(SOLID_FILL, color);
    for (petal = 0; petal < 4; ++petal) {
        if (petal == 0) fillellipse(x, y - 5, 3, 5);
        if (petal == 1) fillellipse(x + 5, y, 5, 3);
        if (petal == 2) fillellipse(x, y + 5, 3, 5);
        if (petal == 3) fillellipse(x - 5, y, 5, 3);
    }
    setfillstyle(SOLID_FILL, YELLOW);
    fillellipse(x, y, 2, 2);
}

void drawForest(int frame, int restored)
{
    int i;
    int colors[5] = {LIGHTGREEN, LIGHTMAGENTA, LIGHTCYAN, YELLOW, LIGHTRED};

    drawSky(frame);
    setfillstyle(SOLID_FILL, DARKGRAY);
    bar(0, 210, W - 1, GROUND);
    setcolor(BLUE);
    line(0, 242, W, 224);
    line(0, 257, W, 242);
    setfillstyle(SOLID_FILL, restored ? GREEN : BLACK);
    bar(0, GROUND, W - 1, H - 1);

    drawTree(65, 278, 2, restored);
    drawTree(176, 265, 1, restored);
    drawTree(285, 278, 1, restored);
    drawTree(470, 270, 1, restored);
    drawTree(575, 280, 2, restored);

    if (restored) {
        for (i = 0; i < 5; ++i)
            drawFlower(55 + i * 125, 311 + (i % 2) * 10, colors[i]);
    } else {
        setcolor(DARKGRAY);
        for (i = 0; i < 9; ++i)
            line(18 + i * 74, 306, 22 + i * 74, 296 - (i % 3) * 4);
    }

    setcolor(restored ? LIGHTGREEN : DARKGRAY);
    for (i = 0; i < 15; ++i)
        line(i * 45, 330, i * 45 + 4, 320 - (i % 4) * 3);
}

void drawSparkle(int x, int y, int frame, int color)
{
    drawStar(x, y, 2 + frame % 5, color);
}

void drawButterfly(int x, int y, int frame)
{
    int lift = frame % 2;
    setcolor(LIGHTMAGENTA);
    setfillstyle(SOLID_FILL, LIGHTMAGENTA);
    fillellipse(x - 7, y - lift, 7, 5 + lift);
    fillellipse(x + 7, y - (1 - lift), 7, 5 + (1 - lift));
    setcolor(YELLOW);
    line(x, y - 5, x, y + 6);
}

void drawAnimals(int frame)
{
    int x = 105 + frame % 110;
    setcolor(LIGHTGRAY);
    line(180 + frame % 100, 105, 188 + frame % 100, 100);
    line(188 + frame % 100, 100, 196 + frame % 100, 105);

    setfillstyle(SOLID_FILL, LIGHTGRAY);
    fillellipse(x, 285, 12, 8);
    fillellipse(x + 9, 277, 7, 7);
    fillellipse(x + 5, 265, 3, 11);
    fillellipse(x + 13, 265, 3, 10);
    setcolor(BLACK);
    putpixel(x + 11, 276, BLACK);
    drawButterfly(455 - frame % 120, 210 + frame / 8 % 12, frame);
}

void drawBoy(int x, int y, int frame, int fading)
{
    int body[12];
    int wave = (frame / 4) % 7 - 3;
    int bodyColor = fading ? LIGHTGRAY : LIGHTCYAN;

    setcolor(fading ? DARKGRAY : LIGHTBLUE);
    ellipse(x, y - 24, 0, 360, 31, 47);
    setcolor(LIGHTBLUE);
    ellipse(x, y - 24, 0, 360, 37, 53);
    setfillstyle(SOLID_FILL, bodyColor);
    fillellipse(x, y - 48, 18, 18);

    body[0] = x - 18; body[1] = y - 35;
    body[2] = x + 18; body[3] = y - 35;
    body[4] = x + 16; body[5] = y + 11;
    body[6] = x + 7;  body[7] = y + 5 + wave;
    body[8] = x - 2;  body[9] = y + 13;
    body[10] = x - 18; body[11] = y + 6;
    fillpoly(6, body);

    setcolor(LIGHTBLUE);
    line(x - 12, y - 20, x - 25, y - 9 + wave);
    line(x + 12, y - 20, x + 27, y - 12 - wave);
    setfillstyle(SOLID_FILL, BLACK);
    fillellipse(x - 7, y - 51, 2, 3);
    fillellipse(x + 7, y - 51, 2, 3);

    if (!fading) {
        drawSparkle(x - 28, y - 2, frame, LIGHTCYAN);
        drawSparkle(x + 31, y - 34, frame + 2, LIGHTBLUE);
    }
}

void drawGirl(int x, int y, int frame, int raised, int nature)
{
    int armY = raised ? y - 45 : y - 12;
    int dress[10];
    int hair = nature ? LIGHTGREEN : BROWN;

    setcolor(hair);
    setfillstyle(SOLID_FILL, hair);
    fillellipse(x, y - 47, 18, 19);
    fillellipse(x - 13, y - 35, 8, 18);
    fillellipse(x + 13, y - 35, 8, 18);
    setfillstyle(SOLID_FILL, LIGHTRED);
    fillellipse(x, y - 45, 12, 13);
    setcolor(BLACK);
    putpixel(x - 4, y - 47, BLACK);
    putpixel(x + 4, y - 47, BLACK);

    setcolor(LIGHTRED);
    arc(x, y - 40, 205, 335, 4);
    setfillstyle(SOLID_FILL, nature ? GREEN : MAGENTA);
    dress[0] = x - 8; dress[1] = y - 29;
    dress[2] = x + 8; dress[3] = y - 29;
    dress[4] = x + 22; dress[5] = y + 12;
    dress[6] = x - 22; dress[7] = y + 12;
    dress[8] = x - 8; dress[9] = y - 29;
    fillpoly(5, dress);

    setcolor(LIGHTRED);
    line(x - 8, y - 25, x - 17, armY);
    line(x + 8, y - 25, x + 17, armY);
    line(x - 7, y + 12, x - 10, y + 23);
    line(x + 7, y + 12, x + 10, y + 23);

    if (nature) {
        setcolor(LIGHTGREEN);
        line(x - 15, y - 63, x - 22, y - 74);
        line(x, y - 65, x, y - 79);
        line(x + 15, y - 63, x + 22, y - 74);
        drawStar(x, y - 76, 4, YELLOW);
    }
    if (frame % 16 < 8)
        drawSparkle(x + 24, y - 30, frame, LIGHTGREEN);
}

void caption(const char *message)
{
    setcolor(WHITE);
    settextstyle(DEFAULT_FONT, HORIZ_DIR, 1);
    outtextxy(18, 334, (char *)message);
}

void playScene(int frames, SceneFrame drawFrame)
{
    int frame;
    int key;

    for (frame = 0; frame < frames && !quitAnimation; ++frame) {
        if (kbhit()) {
            key = getch();
            if (key == 27) {
                quitAnimation = 1;
                break;
            }
            if (key == 32 || key == 13)
                break;
        }
        beginFrame();
        drawFrame(frame);
        endFrame();
        delay(FRAME_DELAY);
    }
}

void sceneOne(int frame)
{
    int y = 25 + frame * 2;
    int glow = 18 + frame % 26;
    drawForest(frame, 0);
    if (y > 260) y = 260;
    setcolor(YELLOW);
    line(320, y - 23, 320, y - 3);
    line(316, y - 15, 324, y - 2);
    drawStar(320, y, 8, YELLOW);
    if (frame > 112) {
        setcolor(LIGHTCYAN);
        ellipse(320, 272, 0, 360, glow, glow / 3);
        drawSparkle(320, 263, frame, WHITE);
    }
    if (frame < 30) caption("One last light remains...");
    else caption("It falls into the sleeping forest.");
}

void sceneTwo(int frame)
{
    int size = 10 + frame / 5;
    drawForest(frame, 0);
    if (size > 45) size = 45;
    setcolor(YELLOW);
    ellipse(320, 260, 0, 360, size, size / 2);
    drawSparkle(320 - size, 250, frame, LIGHTCYAN);
    drawSparkle(320 + size, 260, frame + 3, YELLOW);
    if (frame > 12) drawBoy(320, 260, frame, 0);
    caption("A small spirit wakes inside the light.");
}

void sceneThree(int frame)
{
    int x = 230 + (frame / 3) % 150;
    drawForest(frame, 0);
    drawAnimals(frame);
    drawBoy(x, 254 - (frame / 5) % 7, frame, 0);
    caption("He wanders, searching for a place to belong.");
}

void sceneFour(int frame)
{
    int girlX = 445 - frame / 3;
    drawForest(frame, 0);
    drawBoy(245, 255, frame, 0);
    drawGirl(girlX, 259, frame, 0, 0);
    drawButterfly(320 + frame % 70, 205, frame);
    if (frame < 55) caption("A quiet light appears among the trees.");
    else caption("\"Are you okay?\"");
}

void sceneFive(int frame)
{
    int fading = frame > 45;
    drawForest(frame, 0);
    drawBoy(258, 255, frame, fading);
    drawGirl(375, 259, frame, 0, 0);
    drawSparkle(250, 185 - frame / 4, frame, LIGHTGRAY);
    drawSparkle(270, 176 - frame / 5, frame + 2, LIGHTBLUE);
    caption("\"I'm running out of time.\"");
}

void sceneSix(int frame)
{
    drawForest(frame, frame > 78);
    drawSparkle(320, 247, frame, LIGHTGREEN);
    drawGirl(320, 260, frame, 1, frame > 60);
    if (frame < 80) drawBoy(255, 255, frame, 1);
    caption("Her tears awaken the sleeping roots.");
}

void sceneSeven(int frame)
{
    drawForest(frame, 1);
    drawGirl(320, 260, frame, 0, 1);
    drawAnimals(frame);
    drawSparkle(320, 170, frame, YELLOW);
    if (frame < 75) caption("Life returns to the forest.");
    else caption("THE END");
}

int main(void)
{
    int gd = VGA;
    int gm = VGAMED;
    char bgiPath[96];

    findBGIPath(bgiPath);
    initgraph(&gd, &gm, bgiPath);
    if (graphresult() != grOk) {
        cprintf("Graphics error: %s", grapherrormsg(graphresult()));
        getch();
        return 1;
    }

    setviewport(0, 0, W - 1, H - 1, 1);
    initializePalette();
    initializeWorld();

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
