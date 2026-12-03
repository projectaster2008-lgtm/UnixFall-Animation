import { BgiColor, getSceneLocalProgress } from '../animation/timeline';
import { BgiBuffer } from './BgiBuffer';

const GROUND_Y = 360;

interface StarSpec {
  x: number;
  y: number;
  cosmicY: number;
  appearFrame: number;
  dieFrame: number;
  bright: boolean;
}

interface TreeSpec {
  x: number;
  height: number;
  lean: number;
}

type GirlPose = 'standing' | 'lookingUp' | 'lying';

const STARS: readonly StarSpec[] = (() => {
  const list: StarSpec[] = [];
  let seed = 1993;
  const nextRand = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed;
  };
  for (let i = 0; i < 96; i++) {
    list.push({
      x: 18 + (nextRand() % 604),
      y: 18 + (nextRand() % 210),
      cosmicY: 36 + (nextRand() % 334),
      appearFrame: 22 + ((i * 7) % 48),
      dieFrame: 86 + ((i * 13) % 66),
      bright: i % 3 === 0,
    });
  }
  return list;
})();

const TREES: readonly TreeSpec[] = [
  { x: 46, height: 148, lean: -10 },
  { x: 108, height: 184, lean: 12 },
  { x: 178, height: 132, lean: -8 },
  { x: 244, height: 164, lean: 10 },
  { x: 396, height: 168, lean: -12 },
  { x: 462, height: 140, lean: 9 },
  { x: 522, height: 186, lean: -10 },
  { x: 590, height: 150, lean: 11 },
  { x: 76, height: 108, lean: 6 },
  { x: 558, height: 118, lean: -7 },
];

function drawStarCross(buf: BgiBuffer, x: number, y: number, r: number, col: BgiColor): void {
  buf.line(x - r, y, x + r, y, col);
  buf.line(x, y - r, x, y + r, col);
}

function drawMoonlightSky(buf: BgiBuffer, localFrame: number, radiant: boolean = false): void {
  const mx = 548;
  const my = 66;
  const pulse = localFrame % 18 < 9 ? 0 : 1;

  // Soft indigo moonlight rings & serene moon crescent
  buf.circle(mx, my, 40 + pulse, radiant ? BgiColor.LIGHTBLUE : BgiColor.BLUE);
  buf.circle(mx, my, 29, radiant ? BgiColor.LIGHTCYAN : BgiColor.DARKGRAY);
  buf.circle(mx, my, 21, BgiColor.LIGHTBLUE);
  buf.fillellipse(mx, my, 13, 13, BgiColor.WHITE, BgiColor.LIGHTCYAN);
  buf.fillellipse(mx - 5, my - 2, 10, 11, BgiColor.BLUE, BgiColor.BLUE);

  if (radiant) {
    // Gentle moonlit aurora shimmer across upper twilight sky
    for (let i = 0; i < 4; i++) {
      const ay = 46 + i * 16;
      const offset = Math.round(Math.sin((localFrame + i * 14) * 0.08) * 18);
      buf.arc(220 + i * 55 + offset, ay + 90, 55, 125, 115, i % 2 === 0 ? BgiColor.BLUE : BgiColor.CYAN);
    }
  }

  // Subtle nocturnal mist streaks near horizon
  for (let i = 0; i < 6; i++) {
    const lx = 36 + i * 102 + ((localFrame >> 2) % 16);
    const ly = GROUND_Y - 24 - (i % 3) * 14;
    buf.line(lx, ly, lx + 42, ly, radiant ? BgiColor.CYAN : BgiColor.BLUE);
  }
}

function drawGround(buf: BgiBuffer, aliveLevel: 0 | 1 | 2): void {
  const fillCol = aliveLevel === 0 ? BgiColor.BLACK : BgiColor.GREEN;
  const lineCol =
    aliveLevel === 0
      ? BgiColor.DARKGRAY
      : aliveLevel === 1
      ? BgiColor.CYAN
      : BgiColor.LIGHTGREEN;

  buf.bar(0, GROUND_Y + 2, 639, 479, fillCol);
  buf.line(0, GROUND_Y, 639, GROUND_Y, lineCol);

  // Subtle rolling moonlit horizon hills
  buf.arc(165, GROUND_Y + 200, 68, 112, 214, lineCol);
  buf.arc(475, GROUND_Y + 210, 68, 112, 224, lineCol);

  if (aliveLevel === 0) {
    buf.line(0, GROUND_Y + 1, 639, GROUND_Y + 1, BgiColor.BLUE);
    for (let x = 24; x < 620; x += 64) {
      buf.line(x, GROUND_Y + 14, x + 10, GROUND_Y + 14, BgiColor.DARKGRAY);
      buf.putpixel(x + 28, GROUND_Y + 26, BgiColor.BLUE);
    }
  } else {
    for (let x = 14; x < 626; x += 32) {
      buf.line(x, GROUND_Y + 10, x + 10, GROUND_Y + 10, BgiColor.LIGHTGREEN);
      if (aliveLevel >= 2 && x % 64 === 14) {
        buf.putpixel(x + 18, GROUND_Y + 18, BgiColor.LIGHTCYAN);
      }
    }
  }
}

function drawTree(buf: BgiBuffer, tree: TreeSpec, lifePhase: 0 | 1 | 2): void {
  const topY = GROUND_Y - tree.height;
  const branchY = GROUND_Y - Math.round((tree.height * 2) / 3);
  const trunkFill = lifePhase > 0 ? BgiColor.BROWN : BgiColor.DARKGRAY;
  const trunkEdge = lifePhase > 0 ? BgiColor.LIGHTGRAY : BgiColor.DARKGRAY;

  // Tapered organic trunk bathed in moonlight
  buf.fillpoly(
    [
      tree.x - 7,
      GROUND_Y,
      tree.x - 3,
      topY + 28,
      tree.x + 3,
      topY + 28,
      tree.x + 7,
      GROUND_Y,
    ],
    trunkFill,
    trunkEdge
  );

  const branchCol = lifePhase > 0 ? BgiColor.BROWN : BgiColor.DARKGRAY;
  buf.line(tree.x, branchY, tree.x - 28 + tree.lean, branchY - 26, branchCol);
  buf.line(tree.x, branchY - 10, tree.x + 28 + tree.lean, branchY - 34, branchCol);
  buf.line(tree.x, topY + 34, tree.x - 18, topY + 12, branchCol);
  buf.line(tree.x, topY + 34, tree.x + 20, topY + 14, branchCol);

  if (lifePhase >= 1) {
    const crownCol = lifePhase >= 2 ? BgiColor.LIGHTGREEN : BgiColor.GREEN;
    buf.fillellipse(tree.x - 22, topY + 30, 22, 17, BgiColor.GREEN, BgiColor.CYAN);
    buf.fillellipse(tree.x + 22, topY + 28, 22, 17, BgiColor.GREEN, BgiColor.CYAN);
    buf.fillellipse(tree.x, topY + 18, 30, 22, crownCol, BgiColor.LIGHTCYAN);
  }
  if (lifePhase >= 2) {
    drawStarCross(buf, tree.x - 14, topY + 22, 2, BgiColor.YELLOW);
    buf.putpixel(tree.x + 14, topY + 18, BgiColor.LIGHTCYAN);
    buf.putpixel(tree.x + 2, topY + 9, BgiColor.WHITE);
  }
}

function drawFlower(buf: BgiBuffer, x: number, y: number, bloom: number, petalColor: BgiColor): void {
  if (bloom <= 0) return;
  const stemH = 9 + bloom * 3;
  buf.line(x, y, x, y - stemH, BgiColor.LIGHTGREEN);
  buf.line(x, y - 5, x - 4, y - 9, BgiColor.CYAN);
  buf.line(x, y - 6, x + 4, y - 10, BgiColor.CYAN);
  if (bloom >= 2) {
    buf.fillellipse(x - 4, y - stemH, 3, 3, petalColor, petalColor);
    buf.fillellipse(x + 4, y - stemH, 3, 3, petalColor, petalColor);
    buf.fillellipse(x, y - stemH - 4, 3, 3, petalColor, petalColor);
    buf.fillellipse(x, y - stemH + 3, 3, 3, petalColor, petalColor);
    buf.fillellipse(x, y - stemH, 2, 2, BgiColor.YELLOW, BgiColor.WHITE);
  }
}

function drawGrassTuft(buf: BgiBuffer, x: number, y: number, growth: number, col: BgiColor): void {
  if (growth <= 0) return;
  buf.line(x, y, x - 4, y - growth, col);
  buf.line(x, y, x, y - growth - 3, col);
  buf.line(x, y, x + 4, y - growth, col);
}

function drawButterfly(buf: BgiBuffer, x: number, y: number, wingUp: boolean, col: BgiColor): void {
  const dy = wingUp ? -3 : 2;
  buf.line(x, y - 2, x, y + 2, BgiColor.WHITE);
  buf.fillellipse(x - 3, y + dy, 3, 2, col, BgiColor.WHITE);
  buf.fillellipse(x + 3, y + dy, 3, 2, col, BgiColor.WHITE);
}

function drawBird(buf: BgiBuffer, x: number, y: number, flapUp: boolean, col: BgiColor): void {
  const wy = flapUp ? -4 : 3;
  buf.line(x, y, x - 6, y + wy, col);
  buf.line(x, y, x + 6, y + wy, col);
  buf.putpixel(x, y + 1, BgiColor.WHITE);
}

function drawRabbit(buf: BgiBuffer, x: number, y: number, hopY: number): void {
  const ry = y - hopY;
  // Fluffy tail & rounded moonlit bunny silhouette
  buf.fillellipse(x - 7, ry - 4, 2, 2, BgiColor.WHITE, BgiColor.WHITE);
  buf.fillellipse(x, ry - 5, 6, 4, BgiColor.LIGHTGRAY, BgiColor.WHITE);
  buf.fillellipse(x + 6, ry - 9, 4, 3, BgiColor.WHITE, BgiColor.LIGHTCYAN);
  // Twin upright ears & bright eye
  buf.line(x + 5, ry - 12, x + 4, ry - 18, BgiColor.WHITE);
  buf.line(x + 7, ry - 12, x + 8, ry - 17, BgiColor.LIGHTGRAY);
  buf.putpixel(x + 8, ry - 10, BgiColor.BLUE);
}

function drawDeer(buf: BgiBuffer, x: number, y: number, headBob: number): void {
  // Four slender legs resting on forest meadow
  buf.line(x - 9, y - 10, x - 11, y, BgiColor.LIGHTGRAY);
  buf.line(x - 5, y - 10, x - 6, y, BgiColor.LIGHTGRAY);
  buf.line(x + 7, y - 10, x + 6, y, BgiColor.LIGHTGRAY);
  buf.line(x + 11, y - 10, x + 12, y, BgiColor.LIGHTGRAY);

  // Body + moonlit white tail
  buf.fillellipse(x, y - 14, 13, 6, BgiColor.LIGHTGRAY, BgiColor.WHITE);
  buf.fillellipse(x + 13, y - 16, 2, 2, BgiColor.WHITE, BgiColor.WHITE);

  // Graceful neck & head facing left toward the forest clearing
  const hy = y - 27 + headBob;
  buf.fillpoly(
    [x - 13, y - 14, x - 8, y - 17, x - 12, hy + 2, x - 16, hy + 2],
    BgiColor.LIGHTGRAY,
    BgiColor.WHITE
  );
  buf.fillellipse(x - 15, hy, 5, 3, BgiColor.WHITE, BgiColor.LIGHTCYAN);
  // Ears & delicate branching antlers
  buf.line(x - 13, hy - 3, x - 10, hy - 8, BgiColor.LIGHTGRAY);
  buf.line(x - 14, hy - 3, x - 16, hy - 11, BgiColor.YELLOW);
  buf.line(x - 15, hy - 7, x - 19, hy - 10, BgiColor.YELLOW);
  buf.putpixel(x - 17, hy - 1, BgiColor.BLUE);
}

function drawBoySpirit(
  buf: BgiBuffer,
  x: number,
  y: number,
  alphaLevel: 0 | 1 | 2 | 3,
  reachRight: boolean,
  walkStep: number,
  frameSeed: number
): void {
  if (alphaLevel <= 0) return;
  const coreCol =
    alphaLevel >= 3 ? BgiColor.WHITE : alphaLevel === 2 ? BgiColor.LIGHTCYAN : BgiColor.LIGHTGRAY;
  const cloakCol =
    alphaLevel >= 3 ? BgiColor.LIGHTCYAN : alphaLevel === 2 ? BgiColor.LIGHTBLUE : BgiColor.BLUE;
  const edgeCol =
    alphaLevel >= 3 ? BgiColor.WHITE : alphaLevel === 2 ? BgiColor.LIGHTCYAN : BgiColor.LIGHTBLUE;
  const legOffset = walkStep % 2 === 0 ? 4 : -4;
  const bob = walkStep % 2 === 0 ? 0 : -1;
  const by = y + bob;

  // Celestial moonlight aura & orbiting starlight motes
  if (alphaLevel >= 2) {
    buf.circle(x, by - 30, 24, cloakCol);
    if (alphaLevel === 3) {
      buf.circle(x, by - 30, 31, BgiColor.LIGHTBLUE);
      const orbX = x + Math.round(Math.cos(frameSeed * 0.16) * 26);
      const orbY = by - 30 + Math.round(Math.sin(frameSeed * 0.16) * 18);
      drawStarCross(buf, orbX, orbY, 2, BgiColor.YELLOW);
    }
  } else {
    buf.arc(x, by - 30, 20, 165, 22, BgiColor.LIGHTBLUE);
    buf.arc(x, by - 30, 200, 335, 22, BgiColor.DARKGRAY);
  }

  // Flowing tapered spirit cloak with scalloped hem
  buf.fillpoly(
    [
      x - 6,
      by - 34,
      x + 6,
      by - 34,
      x + 13,
      by - 7,
      x + 5,
      by - 10,
      x,
      by - 6,
      x - 5,
      by - 10,
      x - 13,
      by - 7,
    ],
    cloakCol,
    edgeCol
  );

  // Subtle drifting astral legs/wisps
  buf.line(x - 4, by - 7, x - 4 + legOffset, by, edgeCol);
  buf.line(x + 4, by - 7, x + 4 - legOffset, by, edgeCol);

  // Head + swept celestial hair silhouette
  buf.fillellipse(x, by - 43, 8, 8, coreCol, edgeCol);
  buf.fillpoly(
    [
      x - 8,
      by - 45,
      x - 5,
      by - 53,
      x,
      by - 50,
      x + 5,
      by - 54,
      x + 8,
      by - 45,
    ],
    BgiColor.LIGHTBLUE,
    coreCol
  );
  // Expressive eyes
  buf.putpixel(x - 3, by - 43, BgiColor.BLUE);
  buf.putpixel(x + 3, by - 43, BgiColor.BLUE);

  // Arms
  buf.line(x - 8, by - 30, x - 16, by - 19, coreCol);
  if (reachRight) {
    buf.line(x + 8, by - 30, x + 29, by - 34, coreCol);
    drawStarCross(buf, x + 31, by - 34, 2, BgiColor.YELLOW);
  } else {
    buf.line(x + 8, by - 30, x + 16, by - 19, coreCol);
  }
}

function drawGirlSpirit(
  buf: BgiBuffer,
  x: number,
  y: number,
  glowLevel: 1 | 2 | 3,
  pose: GirlPose,
  levitate: number,
  walkStep: number,
  outstretched: boolean
): void {
  const yPos = y - levitate;
  const skinCol = glowLevel >= 2 ? BgiColor.WHITE : BgiColor.LIGHTGRAY;
  const hairCol = glowLevel >= 2 ? BgiColor.LIGHTGREEN : BgiColor.GREEN;
  const auraCol = glowLevel >= 2 ? BgiColor.LIGHTCYAN : BgiColor.CYAN;
  const legOffset = walkStep % 2 === 0 ? 3 : -3;

  if (pose === 'lying') {
    // Glowing nature/moonlight aura centered around her reclining figure
    if (glowLevel >= 2) {
      buf.circle(x - 2, yPos - 8, 28, auraCol);
      buf.circle(x - 2, yPos - 8, 38, BgiColor.LIGHTGREEN);
    } else {
      buf.arc(x - 2, yPos - 6, 15, 165, 28, BgiColor.LIGHTBLUE);
      buf.arc(x - 2, yPos - 6, 30, 150, 22, BgiColor.CYAN);
    }
    if (glowLevel >= 3) {
      buf.circle(x - 2, yPos - 8, 48, BgiColor.YELLOW);
    }

    // Draped gown stretched horizontally along the forest floor
    buf.fillpoly(
      [
        x - 12,
        yPos - 11,
        x + 8,
        yPos - 10,
        x + 28,
        yPos - 2,
        x + 22,
        yPos,
        x - 10,
        yPos,
      ],
      BgiColor.GREEN,
      BgiColor.LIGHTGREEN
    );

    // Hair streaming softly behind her bowed head onto the grass
    buf.fillpoly(
      [
        x - 26,
        yPos - 3,
        x - 22,
        yPos - 13,
        x - 10,
        yPos - 13,
        x - 8,
        yPos - 2,
      ],
      hairCol,
      BgiColor.LIGHTGREEN
    );

    // Head resting low in her folded arms
    buf.fillellipse(x - 17, yPos - 9, 6, 5, skinCol, BgiColor.LIGHTCYAN);
    buf.line(x - 24, yPos - 4, x - 14, yPos - 6, skinCol);
    buf.line(x - 12, yPos - 7, x - 4, yPos - 2, skinCol);
    buf.putpixel(x - 19, yPos - 8, BgiColor.CYAN);
    if (outstretched) {
      drawStarCross(buf, x - 2, yPos - 22, 3, BgiColor.YELLOW);
      drawStarCross(buf, x + 20, yPos - 14, 2, BgiColor.LIGHTCYAN);
    }
    return;
  }

  // Standing / Looking Up / Levitating Aura
  buf.circle(x, yPos - 28, 21 + glowLevel * 4, auraCol);
  if (glowLevel >= 2) {
    buf.circle(x, yPos - 28, 29 + glowLevel * 4, BgiColor.LIGHTGREEN);
  }
  if (glowLevel >= 3) {
    buf.circle(x, yPos - 28, 44, BgiColor.YELLOW);
  }

  // Flowing moonlit-emerald hair behind shoulders
  buf.fillpoly(
    [
      x - 11,
      yPos - 22,
      x - 9,
      yPos - 44,
      x,
      yPos - 50,
      x + 9,
      yPos - 44,
      x + 11,
      yPos - 22,
    ],
    hairCol,
    BgiColor.LIGHTGREEN
  );

  // Layered flared petal gown
  buf.fillpoly(
    [
      x - 6,
      yPos - 33,
      x + 6,
      yPos - 33,
      x + 14,
      yPos - 5,
      x + 5,
      yPos - 7,
      x,
      yPos - 4,
      x - 5,
      yPos - 7,
      x - 14,
      yPos - 5,
    ],
    BgiColor.GREEN,
    BgiColor.LIGHTGREEN
  );
  // Waist sash
  buf.line(x - 7, yPos - 22, x + 7, yPos - 22, BgiColor.YELLOW);

  if (levitate == 0) {
    buf.line(x - 4, yPos - 5, x - 4 + legOffset, yPos, BgiColor.LIGHTGREEN);
    buf.line(x + 4, yPos - 5, x + 4 - legOffset, yPos, BgiColor.LIGHTGREEN);
  }

  // Head + twin-leaf & blossom crown (tilted upward when lookingUp)
  const headY = pose === 'lookingUp' ? yPos - 43 : yPos - 41;
  buf.fillellipse(x, headY, 7, 7, skinCol, BgiColor.LIGHTCYAN);
  buf.line(x - 5, headY - 8, x, headY - 12, BgiColor.LIGHTGREEN);
  buf.line(x + 5, headY - 8, x, headY - 12, BgiColor.LIGHTGREEN);
  buf.putpixel(x, headY - 11, BgiColor.YELLOW);

  if (pose === 'lookingUp') {
    buf.putpixel(x - 3, headY - 3, BgiColor.BLUE);
    buf.putpixel(x + 3, headY - 3, BgiColor.BLUE);
    // Shortened arm pointing diagonally upward toward the vanished starlight
    buf.line(x - 7, yPos - 30, x - 26, yPos - 51, skinCol);
    buf.line(x - 6, yPos - 30, x - 25, yPos - 51, skinCol);
    buf.line(x - 26, yPos - 51, x - 29, yPos - 54, skinCol);
    // Glowing green star at the tip of her pointing hand
    const starX = x - 31;
    const starY = yPos - 56;
    buf.circle(starX, starY, 7, BgiColor.GREEN);
    buf.circle(starX, starY, 4, BgiColor.LIGHTGREEN);
    drawStarCross(buf, starX, starY, 4, BgiColor.LIGHTGREEN);
    buf.line(starX - 2, starY - 2, starX + 2, starY + 2, BgiColor.LIGHTGREEN);
    buf.line(starX - 2, starY + 2, starX + 2, starY - 2, BgiColor.LIGHTGREEN);
    buf.putpixel(starX, starY, BgiColor.WHITE);
    // Other arm resting softly at her side
    buf.line(x + 7, yPos - 30, x + 13, yPos - 18, skinCol);
    return;
  }

  buf.putpixel(x - 3, headY, BgiColor.GREEN);
  buf.putpixel(x + 3, headY, BgiColor.GREEN);

  if (outstretched) {
    buf.line(x - 7, yPos - 30, x - 24, yPos - 38, skinCol);
    buf.line(x + 7, yPos - 30, x + 24, yPos - 38, skinCol);
    drawStarCross(buf, x - 25, yPos - 39, 2, BgiColor.YELLOW);
    drawStarCross(buf, x + 25, yPos - 39, 2, BgiColor.YELLOW);
  } else {
    buf.line(x - 7, yPos - 30, x - 16, yPos - 20, skinCol);
    buf.line(x + 7, yPos - 30, x + 16, yPos - 20, skinCol);
  }
}

function drawSubtitles(
  buf: BgiBuffer,
  label: string,
  line1: string,
  line2: string,
  labelColor: BgiColor
): void {
  // Borderless subtitles floating over the scene with a 1px shadow (no text box)
  buf.outtextxy(49, 409, label, BgiColor.BLACK, 1);
  buf.outtextxy(48, 408, label, labelColor, 1);

  buf.outtextxy(49, 427, line1, BgiColor.BLACK, 1);
  buf.outtextxy(48, 426, line1, BgiColor.WHITE, 1);

  if (line2.length > 0) {
    buf.outtextxy(49, 444, line2, BgiColor.BLACK, 1);
    buf.outtextxy(48, 443, line2, BgiColor.WHITE, 1);
  }
}

function drawSceneTransition(
  buf: BgiBuffer,
  localFrame: number,
  totalFrames: number,
  skipIntro: boolean = false
): void {
  const fadeFrames = 12;
  let coverRows = 0;

  if (!skipIntro && localFrame < fadeFrames) {
    coverRows = Math.round(((fadeFrames - localFrame) * 240) / fadeFrames);
  } else if (localFrame > totalFrames - fadeFrames) {
    coverRows = Math.round(((localFrame - (totalFrames - fadeFrames)) * 240) / fadeFrames);
  }

  if (coverRows > 0) {
    buf.bar(0, 0, 639, coverRows, BgiColor.BLACK);
    buf.bar(0, 479 - coverRows, 639, 479, BgiColor.BLACK);
    buf.line(0, coverRows, 639, coverRows, BgiColor.BLUE);
    buf.line(0, 479 - coverRows, 639, 479 - coverRows, BgiColor.BLUE);
  }
}

export function renderBgiFrame(buf: BgiBuffer, globalFrame: number): void {
  const { entry, localFrame } = getSceneLocalProgress(globalFrame);
  const sceneId = entry.scene.id;
  const totalDur = entry.scene.durationFrames;
  buf.cleardevice(BgiColor.BLACK);

  if (sceneId === 'scene1') {
    for (let i = 1; i < STARS.length; i++) {
      const s = STARS[i];
      if (localFrame >= s.appearFrame && localFrame < s.dieFrame) {
        const age = localFrame - s.appearFrame;
        const lifeLeft = s.dieFrame - localFrame;
        let starCol = s.bright ? BgiColor.WHITE : BgiColor.LIGHTCYAN;

        if (lifeLeft <= 6) {
          starCol = BgiColor.BLUE;
        } else if (lifeLeft <= 14) {
          starCol = BgiColor.DARKGRAY;
        } else if (lifeLeft <= 22) {
          starCol = BgiColor.LIGHTBLUE;
        } else if (age < 5 && s.bright) {
          drawStarCross(buf, s.x, s.cosmicY, 2, BgiColor.LIGHTCYAN);
        }

        if (localFrame < 192 || s.cosmicY < GROUND_Y - 12) {
          buf.putpixel(s.x, s.cosmicY, starCol);
        }
      }
    }

    if (localFrame >= 192) {
      drawGround(buf, 0);
      for (const t of TREES) drawTree(buf, t, 0);
    }

    if (localFrame >= 24 && localFrame < 192) {
      const lonePhase = localFrame >= 156;
      const r = lonePhase ? 7 + (localFrame % 10) : 4 + (localFrame % 6);
      const starY = 148;
      if (lonePhase) {
        buf.circle(320, starY, r + 10, BgiColor.BLUE);
        buf.circle(320, starY, r + 4, BgiColor.LIGHTBLUE);
      }
      buf.circle(320, starY, r, BgiColor.LIGHTCYAN);
      drawStarCross(buf, 320, starY, r + 5, BgiColor.YELLOW);
      buf.fillellipse(320, starY, lonePhase ? 5 : 4, lonePhase ? 5 : 4, BgiColor.WHITE, BgiColor.LIGHTCYAN);
    } else if (localFrame >= 192 && localFrame < 219) {
      const t = (localFrame - 192) / 27;
      const sx = 320;
      const sy = 148 + t * (GROUND_Y - 154);
      buf.line(sx, sy, sx - 12, sy - 44, BgiColor.LIGHTCYAN);
      buf.line(sx, sy, sx + 5, sy - 32, BgiColor.LIGHTBLUE);
      buf.line(sx, sy, sx - 3, sy - 58, BgiColor.YELLOW);
      buf.fillellipse(sx, sy, 6, 6, BgiColor.WHITE, BgiColor.LIGHTCYAN);
    } else if (localFrame >= 219) {
      const burst = localFrame - 219;
      const radius = burst * 12;
      buf.circle(320, GROUND_Y - 6, radius, BgiColor.LIGHTBLUE);
      buf.circle(320, GROUND_Y - 6, Math.round(radius * 0.65), BgiColor.LIGHTCYAN);
      buf.circle(320, GROUND_Y - 6, Math.round(radius * 0.35), BgiColor.WHITE);
      for (let a = 0; a < 12; a++) {
        const ang = (a * Math.PI) / 6;
        const rOut = Math.min(180, radius);
        buf.line(
          320,
          GROUND_Y - 6,
          320 + Math.cos(ang) * rOut,
          GROUND_Y - 6 + Math.sin(ang) * rOut * 0.7,
          a % 2 === 0 ? BgiColor.LIGHTCYAN : BgiColor.YELLOW
        );
      }
      buf.fillellipse(320, GROUND_Y - 6, 9, 9, BgiColor.WHITE, BgiColor.LIGHTCYAN);
    }

    if (localFrame < 14) {
      // Begin in complete darkness before stars and subtitles awaken
      return;
    }

    if (localFrame < 24) {
      drawSubtitles(
        buf,
        'Narrator',
        'At first, the sky lay black and completely silent...',
        '',
        BgiColor.LIGHTCYAN
      );
    } else if (localFrame < 80) {
      drawSubtitles(
        buf,
        'Narrator',
        'Then countless stars began to shine, waking the endless dark',
        'with soft silver and moonlit glimmer.',
        BgiColor.LIGHTCYAN
      );
    } else if (localFrame < 156) {
      drawSubtitles(
        buf,
        'Narrator',
        'Slowly, one by one, their light dimmed and faded away,',
        'leaving the cold night quieter with every passing moment.',
        BgiColor.LIGHTCYAN
      );
    } else if (localFrame < 192) {
      drawSubtitles(
        buf,
        'Narrator',
        'Until only one star remained - our last star, shining alone',
        'across the vast, empty sky.',
        BgiColor.YELLOW
      );
    } else {
      drawSubtitles(
        buf,
        'Narrator',
        'At last it fell toward Earth, crashing into a dark lifeless',
        'forest in a luminous burst of starlight.',
        BgiColor.YELLOW
      );
    }

    drawSceneTransition(buf, localFrame, totalDur, true);
    return;
  }

  if (sceneId === 'scene2') {
    drawMoonlightSky(buf, localFrame, false);
    for (let i = 0; i < 20; i++) {
      buf.putpixel(STARS[i].x, STARS[i].y, i % 2 === 0 ? BgiColor.LIGHTCYAN : BgiColor.LIGHTGRAY);
    }

    const prog = localFrame / (totalDur - 1);
    const boyX = Math.round(130 + prog * 310);

    drawGround(buf, prog > 0.35 ? 1 : 0);
    for (let i = 0; i < TREES.length; i++) {
      const awaken = boyX > TREES[i].x - 30 ? 1 : 0;
      drawTree(buf, TREES[i], awaken as 0 | 1);
    }

    const flowerX = [150, 195, 240, 285, 330, 375, 420, 455];
    for (let i = 0; i < flowerX.length; i++) {
      if (boyX >= flowerX[i]) {
        const bloom = Math.min(3, Math.floor((boyX - flowerX[i]) / 16) + 1);
        drawGrassTuft(buf, flowerX[i] - 12, GROUND_Y, 9, BgiColor.LIGHTGREEN);
        drawGrassTuft(buf, flowerX[i] + 13, GROUND_Y, 7, BgiColor.CYAN);
        drawFlower(
          buf,
          flowerX[i],
          GROUND_Y,
          bloom,
          i % 3 === 0 ? BgiColor.LIGHTMAGENTA : i % 3 === 1 ? BgiColor.YELLOW : BgiColor.LIGHTRED
        );
      }
    }

    buf.circle(boyX, GROUND_Y, 8 + (localFrame % 10), BgiColor.LIGHTCYAN);
    drawBoySpirit(buf, boyX, GROUND_Y, 3, false, Math.floor(localFrame / 6), localFrame);

    if (localFrame < 90) {
      drawSubtitles(
        buf,
        'Narrator',
        'From the fallen star, a celestial spirit takes the form of a boy.',
        'Pale moonlight gathers gently around him as he begins to walk.',
        BgiColor.YELLOW
      );
    } else {
      drawSubtitles(
        buf,
        'Narrator',
        'Every footstep brings quiet life to the earth: moonlit flowers',
        'bloom, soft plants sprout, and shadows turn into silver light.',
        BgiColor.YELLOW
      );
    }

    drawSceneTransition(buf, localFrame, totalDur);
    return;
  }

  if (sceneId === 'scene3') {
    // Progressive transformation as boy & girl meet and get closer (retaining moonlight vibes)
    const united = localFrame >= 65;
    const waveDist = united ? (localFrame - 65) * 9 : 0;

    drawMoonlightSky(buf, localFrame, united);
    for (let i = 0; i < (united ? 44 : 24); i++) {
      buf.putpixel(
        STARS[i].x,
        STARS[i].y,
        united ? (i % 3 === 0 ? BgiColor.YELLOW : BgiColor.LIGHTCYAN) : BgiColor.LIGHTBLUE
      );
    }

    drawGround(buf, united ? 2 : 1);
    for (const t of TREES) {
      const dist = Math.abs(t.x - 320);
      const phase: 1 | 2 = united && waveDist >= dist ? 2 : 1;
      drawTree(buf, t, phase);
    }

    let boyX = 180;
    let girlX = 460;
    if (localFrame < 75) {
      boyX = 180 + Math.round((localFrame * 95) / 75);
      girlX = 460 - Math.round((localFrame * 95) / 75);
    } else {
      const wander = Math.sin(((localFrame - 75) / 105) * Math.PI * 1.5) * 60;
      boyX = Math.round(275 + wander);
      girlX = Math.round(365 + wander * 0.7);
    }

    const midX = Math.round((boyX + girlX) / 2);

    // Meadow blossoms & moonlit butterflies bloom outward once they unite
    for (let i = 0; i < 13; i++) {
      const fx = 56 + i * 46;
      const dist = Math.abs(fx - 320);
      const bloomed = united && waveDist >= dist;
      drawGrassTuft(buf, fx - 12, GROUND_Y, bloomed ? 11 : 6, bloomed ? BgiColor.LIGHTGREEN : BgiColor.CYAN);
      drawFlower(
        buf,
        fx,
        GROUND_Y,
        bloomed ? 3 : 2,
        bloomed
          ? i % 3 === 0
            ? BgiColor.LIGHTMAGENTA
            : i % 3 === 1
            ? BgiColor.YELLOW
            : BgiColor.LIGHTCYAN
          : BgiColor.BLUE
      );
    }

    if (united) {
      // Expanding positive moonlight ripple & joyful sky fireflies
      if (waveDist < 360) {
        buf.circle(midX, GROUND_Y - 28, waveDist, BgiColor.LIGHTCYAN);
        buf.circle(midX, GROUND_Y - 28, Math.round(waveDist * 0.7), BgiColor.YELLOW);
      }
      for (let b = 0; b < 4; b++) {
        const bx = 120 + b * 130 + Math.round(Math.sin((localFrame + b * 12) * 0.12) * 24);
        const by = GROUND_Y - 46 - ((b * 17 + localFrame) % 45);
        drawButterfly(
          buf,
          bx,
          by,
          Math.floor((localFrame + b * 3) / 4) % 2 === 0,
          b % 2 === 0 ? BgiColor.YELLOW : BgiColor.LIGHTMAGENTA
        );
      }
      for (let m = 0; m < 16; m++) {
        const mx = midX - 110 + ((m * 31 + localFrame * 2) % 220);
        const my = GROUND_Y - 14 - ((m * 19 + localFrame) % 120);
        drawStarCross(buf, mx, my, 1, m % 2 === 0 ? BgiColor.YELLOW : BgiColor.LIGHTCYAN);
      }
    }

    buf.line(boyX, GROUND_Y - 28, girlX, GROUND_Y - 28, united ? BgiColor.YELLOW : BgiColor.LIGHTBLUE);
    buf.circle(midX, GROUND_Y - 28, 12 + (localFrame % 12), united ? BgiColor.LIGHTGREEN : BgiColor.LIGHTBLUE);

    drawBoySpirit(buf, boyX, GROUND_Y, 3, false, Math.floor(localFrame / 6), localFrame);
    drawGirlSpirit(buf, girlX, GROUND_Y, united ? 3 : 2, 'standing', 0, Math.floor(localFrame / 6), false);

    if (localFrame < 75) {
      drawSubtitles(
        buf,
        'Narrator',
        'He meets a spirit born of nature. As they draw close together,',
        'their shared moonlight awakens warmth across the sleeping woods.',
        BgiColor.LIGHTCYAN
      );
    } else {
      drawSubtitles(
        buf,
        'Narrator',
        'United beneath the moon, their bright harmony transforms the',
        'forest into a joyful, radiant sanctuary of glowing blossoms.',
        BgiColor.YELLOW
      );
    }

    drawSceneTransition(buf, localFrame, totalDur);
    return;
  }

  if (sceneId === 'scene4') {
    // Emotional, touching nocturnal moonlight theme as boy's light fades
    const solemn = localFrame >= 90;
    drawMoonlightSky(buf, localFrame, false);

    for (let i = 0; i < 24; i++) {
      buf.putpixel(
        STARS[i].x,
        STARS[i].y,
        solemn ? (i % 2 === 0 ? BgiColor.LIGHTBLUE : BgiColor.DARKGRAY) : BgiColor.LIGHTGRAY
      );
    }

    // Soft concentric protective moonlight halo around both spirits
    buf.circle(315, GROUND_Y - 30, 68 + (localFrame % 12), BgiColor.BLUE);
    buf.arc(315, GROUND_Y - 30, 15, 165, 86, BgiColor.DARKGRAY);

    drawGround(buf, solemn ? 1 : 2);
    for (const t of TREES) drawTree(buf, t, solemn ? 1 : 2);
    for (let i = 0; i < 11; i++) {
      drawFlower(
        buf,
        64 + i * 50,
        GROUND_Y,
        solemn ? 2 : 3,
        solemn ? (i % 2 === 0 ? BgiColor.MAGENTA : BgiColor.LIGHTBLUE) : i % 2 === 0 ? BgiColor.LIGHTMAGENTA : BgiColor.YELLOW
      );
    }

    // Drifting falling moonlit petals / fading starlight embers across the clearing
    for (let d = 0; d < 18; d++) {
      const dx = 40 + ((d * 37 + Math.round(Math.sin((localFrame + d * 5) * 0.08) * 14)) % 560);
      const dy = 70 + ((localFrame + d * 19) % 280);
      buf.putpixel(dx, dy, d % 3 === 0 ? BgiColor.LIGHTMAGENTA : d % 3 === 1 ? BgiColor.LIGHTCYAN : BgiColor.LIGHTBLUE);
    }

    let boyAlpha: 1 | 2 = 2;
    if (localFrame < 55) {
      boyAlpha = 2;
    } else if (localFrame < 140) {
      boyAlpha = localFrame % 8 < 4 ? 2 : 1;
    } else {
      boyAlpha = localFrame % 5 === 0 ? 2 : 1;
    }

    for (let p = 0; p < 10; p++) {
      const py = GROUND_Y - 12 - ((localFrame * 2 + p * 11) % 72);
      const px = 262 + ((p * 7) % 18);
      buf.putpixel(px, py, p % 2 === 0 ? BgiColor.LIGHTBLUE : BgiColor.DARKGRAY);
    }

    // Tender waning light thread connecting them
    if (localFrame % 3 !== 0) {
      buf.line(284, GROUND_Y - 26, 346, GROUND_Y - 26, BgiColor.BLUE);
    }

    drawBoySpirit(buf, 270, GROUND_Y, boyAlpha, false, 0, localFrame);
    drawGirlSpirit(buf, 360, GROUND_Y, solemn ? 1 : 2, 'standing', 0, 0, false);

    if (localFrame < 62) {
      drawSubtitles(
        buf,
        'Narrator',
        'Unnoticed at first, the boy\'s celestial glow slowly weakens.',
        'He is the last of an ancient, defective kind, and unstable.',
        BgiColor.YELLOW
      );
    } else if (localFrame < 116) {
      drawSubtitles(
        buf,
        'Narrator',
        'As pale petals drift in the quiet moonlight, the forest dims',
        'around them, and the girl steps near with gentle worry.',
        BgiColor.LIGHTCYAN
      );
    } else if (localFrame < 166) {
      drawSubtitles(buf, 'Girl:', '"Are you okay?"', '', BgiColor.LIGHTGREEN);
    } else {
      drawSubtitles(buf, 'Boy:', '"I\'m running out of time."', '', BgiColor.LIGHTCYAN);
    }

    drawSceneTransition(buf, localFrame, totalDur);
    return;
  }

  if (sceneId === 'scene5') {
    drawMoonlightSky(buf, localFrame, false);
    for (let i = 0; i < 18; i++) {
      buf.putpixel(STARS[i].x, STARS[i].y, BgiColor.LIGHTGRAY);
    }

    drawGround(buf, 1);
    for (const t of TREES) drawTree(buf, t, 1);
    for (let i = 0; i < 10; i++) {
      drawFlower(buf, 70 + i * 54, GROUND_Y, 2, BgiColor.LIGHTMAGENTA);
    }

    if (localFrame < 65) {
      const vanishing = localFrame > 36;
      const showBoy = !vanishing || localFrame % 2 === 0;
      if (showBoy) {
        drawBoySpirit(
          buf,
          272 + Math.floor(localFrame / 3),
          GROUND_Y,
          vanishing ? 1 : 2,
          true,
          0,
          localFrame
        );
      }
      if (vanishing) {
        for (let p = 0; p < 22; p++) {
          buf.putpixel(
            280 + ((p * 9) % 28),
            GROUND_Y - 10 - (((localFrame - 36) * 3 + p * 7) % 95),
            p % 2 === 0 ? BgiColor.LIGHTCYAN : BgiColor.WHITE
          );
        }
      }
      drawGirlSpirit(buf, 366 - Math.floor(localFrame / 3), GROUND_Y, 1, 'standing', 0, 0, false);
    } else if (localFrame < 150) {
      for (let p = 0; p < 14; p++) {
        const py = GROUND_Y - 62 - (((localFrame - 65) * 2 + p * 14) % 140);
        const px = 288 + ((p * 11) % 36);
        buf.putpixel(px, py, p % 2 === 0 ? BgiColor.LIGHTCYAN : BgiColor.LIGHTBLUE);
      }
      drawGirlSpirit(buf, 344, GROUND_Y, 1, 'lookingUp', 0, 0, false);
    } else {
      drawGirlSpirit(buf, 336, GROUND_Y, 1, 'lying', 0, 0, false);
      for (let i = 0; i < 24; i++) {
        const fx = 282 + ((i * 17 + Math.round(Math.sin((localFrame + i) * 0.2) * 8)) % 112);
        const fy = GROUND_Y - 36 + ((localFrame - 150 + i * 7) % 38);
        const fCol = i % 2 === 0 ? BgiColor.YELLOW : BgiColor.LIGHTCYAN;
        buf.putpixel(fx, fy, fCol);
        buf.circle(fx, fy, 1, fCol);
      }
    }

    if (localFrame < 65) {
      drawSubtitles(
        buf,
        'Narrator',
        'The boy reaches toward the girl with a final, fading smile...',
        'and vanishes into thin air before their hands can meet.',
        BgiColor.YELLOW
      );
    } else if (localFrame < 150) {
      drawSubtitles(
        buf,
        'Narrator',
        'After he disappears, she stands alone in the quiet moonlight,',
        'reaching up toward the last drifting motes of his starlight.',
        BgiColor.LIGHTCYAN
      );
    } else {
      drawSubtitles(
        buf,
        'Narrator',
        'Overwhelmed by sorrow, she sinks and lies upon the forest floor,',
        'her sparkling tears drifting gently like glowing fireflies.',
        BgiColor.YELLOW
      );
    }

    drawSceneTransition(buf, localFrame, totalDur);
    return;
  }

  if (sceneId === 'scene6') {
    // Positive, vibrant rebirth full of life & spawned woodland animals under the moonlight
    drawMoonlightSky(buf, localFrame, true);
    for (let i = 0; i < 48; i++) {
      buf.putpixel(STARS[i].x, STARS[i].y, i % 2 === 0 ? BgiColor.LIGHTCYAN : BgiColor.YELLOW);
    }

    drawGround(buf, 2);
    for (const t of TREES) drawTree(buf, t, 2);
    for (let i = 0; i < 14; i++) {
      drawGrassTuft(buf, 36 + i * 44, GROUND_Y, 12, BgiColor.LIGHTGREEN);
      drawFlower(
        buf,
        44 + i * 44,
        GROUND_Y,
        3,
        i % 3 === 0 ? BgiColor.YELLOW : i % 3 === 1 ? BgiColor.LIGHTMAGENTA : BgiColor.LIGHTCYAN
      );
    }

    const lift = localFrame < 115 ? Math.round((localFrame * 76) / 115) : 76;
    const waveR = (localFrame * 5) % 360;

    buf.circle(320, GROUND_Y - 10 - lift, waveR, BgiColor.LIGHTGREEN);
    buf.circle(320, GROUND_Y - 10 - lift, Math.round(waveR * 0.65), BgiColor.LIGHTCYAN);
    buf.circle(320, GROUND_Y - 10 - lift, Math.round(waveR * 0.35), BgiColor.YELLOW);

    for (let m = 0; m < 28; m++) {
      const mx = 40 + ((m * 43 + localFrame) % 560);
      const my = GROUND_Y - ((localFrame * 2 + m * 19) % 250);
      drawStarCross(buf, mx, my, 2, m % 2 === 0 ? BgiColor.LIGHTCYAN : BgiColor.YELLOW);
    }

    // Animals awaken and spawn as her spirit fills the forest with life
    if (localFrame >= 55) {
      for (let b = 0; b < 5; b++) {
        const bx = 85 + b * 110 + Math.round(Math.sin((localFrame + b * 11) * 0.1) * 20);
        const by = GROUND_Y - 38 - ((b * 19 + localFrame) % 55);
        drawButterfly(
          buf,
          bx,
          by,
          Math.floor((localFrame + b * 2) / 4) % 2 === 0,
          b % 2 === 0 ? BgiColor.YELLOW : BgiColor.LIGHTMAGENTA
        );
      }
      for (let k = 0; k < 3; k++) {
        const birdX = ((localFrame * 2 + k * 190) % 620) + 10;
        const birdY = 92 + k * 28 + Math.round(Math.sin((localFrame + k * 8) * 0.15) * 6);
        drawBird(buf, birdX, birdY, Math.floor((localFrame + k * 3) / 6) % 2 === 0, BgiColor.LIGHTCYAN);
      }
    }
    if (localFrame >= 85) {
      const hop1 = Math.max(0, Math.round(Math.sin(localFrame * 0.22) * 5));
      const hop2 = Math.max(0, Math.round(Math.cos(localFrame * 0.18) * 4));
      drawRabbit(buf, 206, GROUND_Y, hop1);
      drawRabbit(buf, 412, GROUND_Y, hop2);
    }
    if (localFrame >= 110) {
      drawDeer(buf, 488, GROUND_Y, localFrame % 28 < 14 ? 0 : 1);
    }

    if (localFrame < 165) {
      drawGirlSpirit(buf, 320, GROUND_Y, 3, 'lying', lift, 0, true);
    }

    if (localFrame < 70) {
      drawSubtitles(
        buf,
        'Narrator',
        'Suddenly, the girl begins to glow and gently levitate above',
        'the blossoms, bathed in serene silver-emerald moonlight.',
        BgiColor.YELLOW
      );
    } else if (localFrame < 135) {
      drawSubtitles(
        buf,
        'Narrator',
        'She transforms and becomes one with nature as birds, deer,',
        'rabbits, and butterflies awaken across the glowing woods.',
        BgiColor.YELLOW
      );
    } else {
      drawSubtitles(
        buf,
        'Narrator',
        'Though the boy is gone, the living forest they woke together',
        'remains full of life beneath the quiet moonlight.',
        BgiColor.YELLOW
      );
    }

    drawSceneTransition(buf, localFrame, totalDur);
    return;
  }

  if (sceneId === 'end') {
    drawMoonlightSky(buf, localFrame, true);
    for (let i = 0; i < STARS.length; i++) {
      const s = STARS[i];
      if ((i + Math.floor(localFrame / 6)) % 2 === 0) {
        buf.putpixel(s.x, s.y, i % 3 === 0 ? BgiColor.YELLOW : BgiColor.LIGHTCYAN);
      } else {
        buf.putpixel(s.x, s.y, BgiColor.LIGHTBLUE);
      }
    }

    drawGround(buf, 2);
    for (const t of TREES) drawTree(buf, t, 2);
    for (let i = 0; i < 14; i++) {
      drawGrassTuft(buf, 36 + i * 44, GROUND_Y, 12, BgiColor.LIGHTGREEN);
      drawFlower(
        buf,
        44 + i * 44,
        GROUND_Y,
        3,
        i % 3 === 0 ? BgiColor.YELLOW : i % 3 === 1 ? BgiColor.LIGHTMAGENTA : BgiColor.LIGHTCYAN
      );
    }

    // Gentle drifting starlight motes & serene wildlife in the awakened woods
    for (let m = 0; m < 16; m++) {
      const mx = 64 + ((m * 53 + localFrame) % 512);
      const my = GROUND_Y - 26 - ((localFrame + m * 23) % 210);
      drawStarCross(buf, mx, my, 2, m % 2 === 0 ? BgiColor.LIGHTCYAN : BgiColor.YELLOW);
    }
    drawBird(
      buf,
      140 + Math.round(localFrame * 1.4),
      96 + Math.round(Math.sin(localFrame * 0.14) * 5),
      Math.floor(localFrame / 6) % 2 === 0,
      BgiColor.LIGHTCYAN
    );
    drawDeer(buf, 488, GROUND_Y, localFrame % 32 < 16 ? 0 : 1);

    // Centered moonlit finale typography in the open sky + closing line over the meadow
    drawStarCross(buf, 206, 128, 4, BgiColor.LIGHTCYAN);
    drawStarCross(buf, 434, 128, 4, BgiColor.LIGHTCYAN);
    buf.outtextxy(238, 120, 'THE END', BgiColor.BLACK, 3);
    buf.outtextxy(236, 118, 'THE END', BgiColor.YELLOW, 3);

    buf.outtextxy(153, 417, 'Though the star faded, the forest remains.', BgiColor.BLACK, 1);
    buf.outtextxy(152, 416, 'Though the star faded, the forest remains.', BgiColor.WHITE, 1);

    drawSceneTransition(buf, localFrame, totalDur);
    return;
  }
}
