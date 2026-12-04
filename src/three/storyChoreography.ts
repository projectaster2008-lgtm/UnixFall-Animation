import { SceneId, getSceneLocalProgress } from '../animation/timeline';

export interface HeroTreeSpec {
  id: number;
  name: string;
  x: number;
  z: number;
  height: number;
  lean: number;
  radius: number;
}

export interface FlowerSeedSpec {
  id: number;
  x: number;
  z: number;
  petalColor: number;
  scale: number;
}

export interface StarSpec3D {
  id: number;
  x: number;
  y: number;
  z: number;
  appearFrame: number;
  dieFrame: number;
  bright: boolean;
}

export interface SubtitleCue {
  speaker: string;
  color: string;
  line1: string;
  line2: string;
}

export interface StorySnapshot {
  frame: number;
  sceneId: SceneId;
  localFrame: number;
  progress: number;
  backdropReveal: number;
  natureRadiance: number;
  ambientLightScale: number;
  moonHaloScale: number;
  auroraStrength: number;
  mistStrength: number;
  star: {
    visible: boolean;
    x: number;
    y: number;
    z: number;
    scale: number;
    tailOpacity: number;
    impactRadius: number;
    impactStrength: number;
    beamStrength: number;
  };
  boy: {
    visible: boolean;
    x: number;
    y: number;
    z: number;
    yaw: number;
    alpha: number;
    flicker: number;
    walkPhase: number;
    isWalking: boolean;
    reach: number;
    dissolveProgress: number;
  };
  girl: {
    visible: boolean;
    x: number;
    y: number;
    z: number;
    yaw: number;
    glow: number;
    alpha: number;
    walkPhase: number;
    isWalking: boolean;
    pose: 'standing' | 'lookingUp' | 'reclining' | 'levitating';
    lift: number;
    greenStarStrength: number;
    armsOut: boolean;
  };
  bloomOriginX: number;
  bloomOriginZ: number;
  bloomRadius: number;
  treeIllumination: number;
  emeraldWaveRadius: number;
  emeraldWaveStrength: number;
  wildlifeProgress: number;
  autoCamera: {
    position: [number, number, number];
    target: [number, number, number];
    fov: number;
  };
  subtitle: SubtitleCue | null;
}

export const POND_CENTER_X = 0;
export const POND_CENTER_Z = -2.8;
export const POND_RADIUS_X = 4.6;
export const POND_RADIUS_Z = 2.35;

export const HERO_TREES: readonly HeroTreeSpec[] = [
  { id: 0, name: 'West Sentinel Pine', x: -10.8, z: -2.2, height: 6.4, lean: -0.06, radius: 0.36 },
  { id: 1, name: 'Elder Cedar', x: -7.8, z: -5.4, height: 7.8, lean: 0.05, radius: 0.42 },
  { id: 2, name: 'Starfall Birch', x: -5.6, z: -0.9, height: 5.5, lean: -0.04, radius: 0.31 },
  { id: 3, name: 'Pondside Ash', x: -3.2, z: -6.4, height: 6.9, lean: 0.05, radius: 0.37 },
  { id: 4, name: 'Moonbeam Spruce', x: 3.1, z: -6.6, height: 7.1, lean: -0.05, radius: 0.38 },
  { id: 5, name: 'Grove Willow', x: 5.8, z: -1.4, height: 5.8, lean: 0.04, radius: 0.33 },
  { id: 6, name: 'Eastridge Pine', x: 8.2, z: -5.1, height: 7.9, lean: -0.05, radius: 0.43 },
  { id: 7, name: 'Twilight Cedar', x: 11.2, z: -2.0, height: 6.5, lean: 0.06, radius: 0.36 },
  { id: 8, name: 'Western Sapling', x: -9.4, z: 2.6, height: 4.8, lean: 0.03, radius: 0.27 },
  { id: 9, name: 'Eastern Sapling', x: 9.6, z: 2.4, height: 5.1, lean: -0.04, radius: 0.28 },
];

export const MEADOW_FLOWERS: readonly FlowerSeedSpec[] = (() => {
  const palette = [0xb2a0ec, 0xf2e4ac, 0xc48aac, 0xa4dcf8, 0x6ab29c];
  const flowers: FlowerSeedSpec[] = [];
  let seed = 409;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  for (let i = 0; i < 64; i++) {
    let fx = -9.5 + (i / 63) * 19.0 + (rand() - 0.5) * 0.65;
    let fz = 0.6 + (rand() - 0.5) * 4.4;
    if (i > 44) {
      fx = (rand() - 0.5) * 20;
      fz = -6.8 + rand() * 3.2;
    }
    if (isInsidePond(fx, fz, 0.7)) {
      fz = 0.7 + rand() * 1.9;
    }
    flowers.push({
      id: i,
      x: fx,
      z: fz,
      petalColor: palette[i % palette.length],
      scale: 0.8 + rand() * 0.5,
    });
  }
  return flowers;
})();

export const SKY_STARS_3D: readonly StarSpec3D[] = (() => {
  const stars: StarSpec3D[] = [];
  let seed = 1993;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed;
  };
  for (let i = 0; i < 180; i++) {
    const azimuth = ((rand() % 3600) / 3600) * Math.PI * 2;
    const elevation = 0.14 + ((rand() % 1000) / 1000) * 1.15;
    const dist = 54 + (rand() % 18);
    stars.push({
      id: i,
      x: Math.cos(azimuth) * Math.cos(elevation) * dist,
      y: Math.sin(elevation) * dist,
      z: Math.sin(azimuth) * Math.cos(elevation) * dist,
      appearFrame: 18 + ((i * 7) % 52),
      dieFrame: 86 + ((i * 13) % 66),
      bright: i % 3 === 0,
    });
  }
  return stars;
})();

export function isInsidePond(x: number, z: number, margin: number = 0): boolean {
  const dx = (x - POND_CENTER_X) / (POND_RADIUS_X + margin);
  const dz = (z - POND_CENTER_Z) / (POND_RADIUS_Z + margin);
  return dx * dx + dz * dz <= 1;
}

export function groundHeightAt(x: number, z: number): number {
  const pondNorm =
    Math.pow((x - POND_CENTER_X) / POND_RADIUS_X, 2) +
    Math.pow((z - POND_CENTER_Z) / POND_RADIUS_Z, 2);
  if (pondNorm < 1.2) {
    const basin = Math.max(0, 1 - pondNorm / 1.2);
    return -0.24 * basin;
  }
  const r = Math.hypot(x, z);
  const clearingSlope = r > 12 ? Math.min(4.2, Math.pow((r - 12) * 0.16, 1.45)) : 0;
  const ridgeWave = Math.sin(x * 0.18 + 0.6) * Math.cos(z * 0.21) * 0.22;
  const softMound = r > 6 ? ridgeWave * Math.min(1, (r - 6) / 6) : 0;
  return clearingSlope + softMound;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(1e-5, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerp3(
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  t: number
): [number, number, number] {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

export function evaluateStoryAtFrame(frame: number): StorySnapshot {
  const { entry, localFrame: f, progress } = getSceneLocalProgress(frame);
  const id = entry.scene.id;
  const dur = entry.scene.durationFrames;

  const snapshot: StorySnapshot = {
    frame,
    sceneId: id,
    localFrame: f,
    progress,
    backdropReveal: 1,
    natureRadiance: 0,
    ambientLightScale: 1,
    moonHaloScale: 1,
    auroraStrength: 0,
    mistStrength: 0.55,
    star: {
      visible: false,
      x: -4.2,
      y: 0.55,
      z: 1.6,
      scale: 1,
      tailOpacity: 0,
      impactRadius: 0,
      impactStrength: 0,
      beamStrength: 0,
    },
    boy: {
      visible: false,
      x: -4.2,
      y: 0,
      z: 1.6,
      yaw: Math.PI / 2,
      alpha: 0,
      flicker: 1,
      walkPhase: 0,
      isWalking: false,
      reach: 0,
      dissolveProgress: 0,
    },
    girl: {
      visible: false,
      x: 4.8,
      y: 0,
      z: 1.8,
      yaw: -Math.PI / 2,
      alpha: 1,
      glow: 0.6,
      walkPhase: 0,
      isWalking: false,
      pose: 'standing',
      lift: 0,
      greenStarStrength: 0,
      armsOut: false,
    },
    bloomOriginX: -4.2,
    bloomOriginZ: 1.6,
    bloomRadius: 0,
    treeIllumination: 0,
    emeraldWaveRadius: 0,
    emeraldWaveStrength: 0,
    wildlifeProgress: 0,
    autoCamera: {
      position: [0, 3.6, 13.5],
      target: [0, 1.4, 0],
      fov: 46,
    },
    subtitle: null,
  };

  if (id === 'scene1') {
    const impactReveal = f >= 219 ? smoothstep(219, 232, f) : 0;
    snapshot.backdropReveal = impactReveal;
    snapshot.ambientLightScale = 0.15 + impactReveal * 0.7;
    snapshot.mistStrength = 0.2 + impactReveal * 0.45;
    snapshot.moonHaloScale = 0.7 + impactReveal * 0.3;

    if (f >= 24 && f < 192) {
      snapshot.star.visible = true;
      snapshot.star.x = 0;
      snapshot.star.y = 8.4 + Math.sin(f * 0.05) * 0.18;
      snapshot.star.z = -5.5;
      snapshot.star.scale = f >= 156 ? 1.45 + Math.sin(f * 0.18) * 0.16 : 0.95;
    } else if (f >= 192 && f < 219) {
      const fallT = smoothstep(192, 218, f);
      snapshot.star.visible = true;
      snapshot.star.x = lerp(0, -4.2, fallT);
      snapshot.star.y = lerp(8.4, 0.25, fallT * fallT);
      snapshot.star.z = lerp(-5.5, 1.6, fallT);
      snapshot.star.scale = 1.25;
      snapshot.star.tailOpacity = 0.95;
    } else if (f >= 219) {
      const settleT = smoothstep(219, 239, f);
      snapshot.star.visible = true;
      snapshot.star.x = -4.2;
      snapshot.star.y = lerp(0.25, 0.55, settleT);
      snapshot.star.z = 1.6;
      snapshot.star.scale = lerp(1.6, 1.05, settleT);
      snapshot.star.impactRadius = 0.4 + settleT * 14.5;
      snapshot.star.impactStrength = 1 - settleT * 0.55;
    }

    if (f < 185) {
      const lookT = smoothstep(18, 170, f);
      snapshot.autoCamera = {
        position: lerp3([0, 2.2, 13.8], [0.8, 3.8, 11.4], lookT),
        target: lerp3([0, 5.2, -4], [0, 7.6, -5.2], lookT),
        fov: 48,
      };
    } else {
      const trackT = smoothstep(185, 239, f);
      snapshot.autoCamera = {
        position: lerp3([0.8, 3.8, 11.4], [-1.2, 3.2, 11.2], trackT),
        target: lerp3([0, 7.6, -5.2], [-3.8, 1.1, 1.2], trackT),
        fov: lerp(48, 45, trackT),
      };
    }

    if (f >= 14) {
      if (f < 24) {
        snapshot.subtitle = { speaker: 'Narrator', color: '#A4DCF8', line1: 'At first, only darkness.', line2: '' };
      } else if (f < 80) {
        snapshot.subtitle = { speaker: 'Narrator', color: '#A4DCF8', line1: 'Stars awaken the dark sky', line2: 'with silver moonlight.' };
      } else if (f < 156) {
        snapshot.subtitle = { speaker: 'Narrator', color: '#A4DCF8', line1: 'One by one, their light', line2: 'fades into the night.' };
      } else if (f < 192) {
        snapshot.subtitle = { speaker: 'Narrator', color: '#F2E4AC', line1: 'Only the last star shines', line2: 'alone in the sky.' };
      } else {
        snapshot.subtitle = { speaker: 'Narrator', color: '#F2E4AC', line1: 'It falls to a dark forest', line2: 'in a burst of starlight.' };
      }
    }
    return snapshot;
  }

  if (id === 'scene2') {
    snapshot.backdropReveal = 1;
    const spawnBeamT = f < 52 ? smoothstep(0, 24, f) : 1 - smoothstep(46, 62, f);
    if (f < 26) {
      snapshot.star.visible = true;
      snapshot.star.x = -4.2;
      snapshot.star.y = lerp(0.55, 1.35, smoothstep(0, 25, f));
      snapshot.star.z = 1.6;
      snapshot.star.scale = Math.max(0.2, 1.05 - smoothstep(12, 26, f) * 0.85);
      snapshot.star.impactRadius = Math.max(0, 14.5 * (1 - smoothstep(0, 22, f)));
      snapshot.star.impactStrength = (1 - smoothstep(0, 22, f)) * 0.45;
    }
    snapshot.star.beamStrength = spawnBeamT;

    // Scenic arc path ending cleanly at (-2.2, 1.8) to match Scene 3 seamlessly
    let bx = -4.2;
    let bz = 1.6;
    let yaw = Math.PI / 2;
    if (f >= 52) {
      const wt = smoothstep(52, dur - 1, f);
      if (wt < 0.65) {
        const u = wt / 0.65;
        bx = lerp(-4.2, 2.4, u);
        bz = 1.6 + Math.sin(u * Math.PI) * 1.1;
        yaw = Math.PI * 0.45;
      } else {
        const u = (wt - 0.65) / 0.35;
        bx = lerp(2.4, -2.2, u);
        bz = lerp(1.6, 1.8, u);
        yaw = -Math.PI * 0.45;
      }
    }

    snapshot.boy.visible = f >= 12;
    snapshot.boy.x = bx;
    snapshot.boy.z = bz;
    snapshot.boy.yaw = yaw;
    snapshot.boy.alpha = f < 12 ? 0 : smoothstep(12, 42, f);
    snapshot.boy.isWalking = f >= 52;
    snapshot.boy.walkPhase = f >= 52 ? (f - 52) * 0.22 : 0;

    snapshot.bloomOriginX = f < 52 ? -4.2 : bx;
    snapshot.bloomOriginZ = f < 52 ? 1.6 : bz;
    snapshot.bloomRadius = f < 38 ? 0 : f < 52 ? smoothstep(38, 52, f) * 3.6 : 3.6 + smoothstep(52, dur - 1, f) * 11.5;
    snapshot.treeIllumination = f < 38 ? 0 : smoothstep(38, 150, f) * 0.58;
    snapshot.natureRadiance = smoothstep(45, dur - 1, f) * 0.45;
    snapshot.ambientLightScale = 0.85 + snapshot.natureRadiance * 0.35;

    if (f < 52) {
      const riseT = smoothstep(0, 52, f);
      snapshot.autoCamera = {
        position: lerp3([-1.2, 3.2, 11.2], [-1.8, 2.6, 9.2], riseT),
        target: lerp3([-3.8, 1.1, 1.2], [-4.0, 1.25, 1.6], riseT),
        fov: lerp(45, 43, riseT),
      };
    } else {
      const walkCamT = smoothstep(52, dur - 1, f);
      snapshot.autoCamera = {
        position: lerp3([-1.8, 2.6, 9.2], [0.2, 3.3, 11.8], walkCamT),
        target: [lerp(-4.0, bx * 0.55, walkCamT), 1.35, 1.2],
        fov: 45,
      };
    }

    snapshot.subtitle =
      f < 90
        ? { speaker: 'Narrator', color: '#F2E4AC', line1: 'From the star, a boy spirit', line2: 'rises under pale moonlight.' }
        : { speaker: 'Narrator', color: '#F2E4AC', line1: 'Each step blooms flowers', line2: 'and wakes the silent woods.' };
    return snapshot;
  }

  if (id === 'scene3') {
    const meetT = smoothstep(0, 75, f);
    let bx: number;
    let bz: number;
    let gx: number;
    let gz: number;
    let bYaw: number;
    let gYaw: number;
    if (f < 75) {
      bx = lerp(-2.2, -0.85, meetT);
      bz = 1.8;
      gx = lerp(5.4, 0.85, meetT);
      gz = 1.8;
      bYaw = Math.PI / 2;
      gYaw = -Math.PI / 2;
    } else {
      // Gentle figure-8 orbital stroll ending seamlessly at (-0.9, 1.8) and (0.9, 1.8)
      const u = (f - 75) / (dur - 75);
      const loopAngle = u * Math.PI * 2;
      const offsetX = Math.sin(loopAngle) * 1.45;
      const offsetZ = Math.sin(loopAngle * 2) * 0.55;
      bx = -0.85 - (0.05 * u) + offsetX * 0.7;
      bz = 1.8 + offsetZ;
      gx = 0.85 + (0.05 * u) + offsetX * 0.7;
      gz = 1.8 - offsetZ * 0.65;
      const heading = Math.cos(loopAngle) >= 0 ? Math.PI * 0.35 : -Math.PI * 0.35;
      bYaw = heading;
      gYaw = heading;
    }

    const unite = f >= 65 ? smoothstep(65, 115, f) : 0;
    snapshot.boy.visible = true;
    snapshot.boy.x = bx;
    snapshot.boy.z = bz;
    snapshot.boy.yaw = bYaw;
    snapshot.boy.alpha = 1;
    snapshot.boy.isWalking = true;
    snapshot.boy.walkPhase = f * 0.2;

    snapshot.girl.visible = true;
    snapshot.girl.x = gx;
    snapshot.girl.z = gz;
    snapshot.girl.yaw = gYaw;
    snapshot.girl.glow = 0.6 + unite * 0.4;
    snapshot.girl.isWalking = true;
    snapshot.girl.walkPhase = f * 0.2 + 0.5;

    snapshot.bloomOriginX = 0;
    snapshot.bloomOriginZ = 1.5;
    snapshot.bloomRadius = 14 + unite * 14;
    snapshot.treeIllumination = 0.58 + unite * 0.42;
    snapshot.natureRadiance = 0.45 + unite * 0.55;
    snapshot.auroraStrength = unite;
    snapshot.ambientLightScale = 1.2 + unite * 0.4;
    snapshot.moonHaloScale = 1.0 + unite * 0.25;

    const orbitT = smoothstep(0, dur - 1, f);
    snapshot.autoCamera = {
      position: [lerp(0.2, -2.4, Math.sin(orbitT * Math.PI)), lerp(3.3, 3.8, orbitT), lerp(11.8, 9.8, Math.sin(orbitT * Math.PI))],
      target: [(bx + gx) * 0.5, 1.45, 1.2],
      fov: 44,
    };

    snapshot.subtitle =
      f < 75
        ? { speaker: 'Narrator', color: '#A4DCF8', line1: 'He meets a nature spirit.', line2: 'Their shared light grows.' }
        : { speaker: 'Narrator', color: '#F2E4AC', line1: 'Together they fill the', line2: 'woods with radiant life.' };
    return snapshot;
  }

  if (id === 'scene4') {
    const dimT = smoothstep(0, dur - 1, f);
    const flicker = f < 130 ? 1 - 0.14 * Math.abs(Math.sin(f * 0.28)) : 0.45 + 0.22 * Math.sin(f * 0.45);
    const alpha = Math.max(0.28, 1 - dimT * 0.62);

    snapshot.boy.visible = true;
    snapshot.boy.x = -0.9;
    snapshot.boy.z = 1.8;
    snapshot.boy.yaw = Math.PI * 0.46;
    snapshot.boy.alpha = alpha;
    snapshot.boy.flicker = flicker;

    snapshot.girl.visible = true;
    snapshot.girl.x = 0.9;
    snapshot.girl.z = 1.8;
    snapshot.girl.yaw = -Math.PI * 0.46;
    snapshot.girl.glow = 0.72 - dimT * 0.22;

    snapshot.bloomOriginX = 0;
    snapshot.bloomOriginZ = 1.5;
    snapshot.bloomRadius = 26 - dimT * 10;
    snapshot.treeIllumination = Math.max(0.35, 1 - dimT * 0.58);
    snapshot.natureRadiance = Math.max(0.25, 1 - dimT * 0.7);
    snapshot.auroraStrength = Math.max(0, 1 - dimT * 1.4);
    snapshot.ambientLightScale = 1.35 - dimT * 0.55;
    snapshot.mistStrength = 0.55 + dimT * 0.35;

    const zoomT = smoothstep(30, 195, f);
    snapshot.autoCamera = {
      position: lerp3([0.2, 3.3, 11.4], [0.0, 2.35, 7.6], zoomT),
      target: [0, 1.35, 1.8],
      fov: lerp(44, 40, zoomT),
    };

    if (f < 62) {
      snapshot.subtitle = { speaker: 'Narrator', color: '#F2E4AC', line1: 'Slowly, his light fades.', line2: 'Last of an unstable kind.' };
    } else if (f < 116) {
      snapshot.subtitle = { speaker: 'Narrator', color: '#A4DCF8', line1: 'The woods dim under quiet', line2: 'moonlight as she worries.' };
    } else if (f < 166) {
      snapshot.subtitle = { speaker: 'Girl:', color: '#6AB29C', line1: '"Are you okay?"', line2: '' };
    } else {
      snapshot.subtitle = { speaker: 'Boy:', color: '#A4DCF8', line1: '"I\'m running out of time."', line2: '' };
    }
    return snapshot;
  }

  if (id === 'scene5') {
    const reachT = smoothstep(0, 95, f);
    const vanishT = smoothstep(138, 178, f);
    const bx = lerp(-0.9, -0.35, reachT);
    const boyAlive = f < 178;

    let gx = 0.9;
    let gYaw = -Math.PI * 0.46;
    let pose: StorySnapshot['girl']['pose'] = 'standing';
    if (f >= 168 && f < 206) {
      const stepCenter = smoothstep(168, 200, f);
      gx = lerp(0.9, 0, stepCenter);
      gYaw = lerp(-Math.PI * 0.46, 0, stepCenter);
      pose = 'lookingUp';
    } else if (f >= 206) {
      gx = 0;
      gYaw = 0;
      pose = 'reclining';
    }

    snapshot.boy.visible = boyAlive;
    snapshot.boy.x = bx;
    snapshot.boy.z = 1.8;
    snapshot.boy.yaw = Math.PI * 0.46;
    snapshot.boy.alpha = boyAlive ? Math.max(0, (1 - vanishT) * (f > 95 ? 0.45 : 0.65)) : 0;
    snapshot.boy.flicker = f > 120 ? 0.4 + 0.5 * Math.sin(f * 0.7) : 0.7;
    snapshot.boy.reach = reachT;
    snapshot.boy.dissolveProgress = vanishT;

    snapshot.girl.visible = true;
    snapshot.girl.x = gx;
    snapshot.girl.z = 1.8;
    snapshot.girl.yaw = gYaw;
    snapshot.girl.pose = pose;
    snapshot.girl.glow = 0.45;
    snapshot.girl.isWalking = f >= 168 && f < 200;
    snapshot.girl.walkPhase = (f - 168) * 0.16;
    snapshot.girl.greenStarStrength = f >= 186 && f < 206 ? smoothstep(186, 204, f) : 0;

    snapshot.bloomOriginX = 0;
    snapshot.bloomOriginZ = 1.8;
    snapshot.bloomRadius = Math.max(4, 16 - vanishT * 11);
    snapshot.treeIllumination = Math.max(0.18, 0.42 - vanishT * 0.24);
    snapshot.natureRadiance = Math.max(0.12, 0.25 - vanishT * 0.13);
    snapshot.ambientLightScale = Math.max(0.55, 0.8 - vanishT * 0.25);
    snapshot.mistStrength = 0.88;

    if (f < 175) {
      snapshot.autoCamera = {
        position: lerp3([0, 2.35, 7.6], [0.55, 2.1, 6.8], smoothstep(0, 175, f)),
        target: [0.1, 1.3, 1.8],
        fov: 40,
      };
    } else {
      snapshot.autoCamera = {
        position: lerp3([0.55, 2.1, 6.8], [-1.3, 1.8, 7.8], smoothstep(175, dur - 1, f)),
        target: [0, lerp(1.3, 0.7, smoothstep(175, dur - 1, f)), 1.8],
        fov: 42,
      };
    }

    if (f < 74) {
      snapshot.subtitle = { speaker: 'Narrator', color: '#A4DCF8', line1: 'He reaches toward her', line2: 'one last time...' };
    } else if (f < 152) {
      snapshot.subtitle = { speaker: 'Narrator', color: '#A4DCF8', line1: 'And fades silently into', line2: 'the empty night air.' };
    } else {
      snapshot.subtitle = { speaker: 'Narrator', color: '#A4DCF8', line1: 'Left alone, she weeps upon', line2: 'the quiet forest floor.' };
    }
    return snapshot;
  }

  if (id === 'scene6') {
    const rise = f < 20 ? 0 : smoothstep(20, 130, f);
    const wave = f < 28 ? 0 : smoothstep(28, 160, f);
    const girlAlpha = f < 145 ? 1 : Math.max(0, 1 - smoothstep(145, 182, f));

    snapshot.girl.visible = girlAlpha > 0.01;
    snapshot.girl.x = 0;
    snapshot.girl.z = 1.8;
    snapshot.girl.yaw = rise * Math.PI * 0.25;
    snapshot.girl.alpha = girlAlpha;
    snapshot.girl.pose = f < 16 ? 'reclining' : 'levitating';
    snapshot.girl.lift = rise * 2.9;
    snapshot.girl.glow = 0.55 + rise * 0.45;
    snapshot.girl.armsOut = f >= 16;

    snapshot.emeraldWaveRadius = wave * 28;
    snapshot.emeraldWaveStrength = f >= 28 ? Math.sin(Math.min(1, wave) * Math.PI) : 0;
    snapshot.bloomOriginX = 0;
    snapshot.bloomOriginZ = 1.8;
    snapshot.bloomRadius = 5 + wave * 25;
    snapshot.treeIllumination = 0.2 + wave * 0.8;
    snapshot.natureRadiance = 0.15 + wave * 0.85;
    snapshot.auroraStrength = wave;
    snapshot.ambientLightScale = 0.65 + wave * 0.9;
    snapshot.moonHaloScale = 1.0 + wave * 0.35;
    snapshot.wildlifeProgress = f >= 55 ? smoothstep(55, 135, f) : 0;

    snapshot.autoCamera = {
      position: lerp3([-1.3, 1.8, 7.8], [2.2, 4.4, 13.4], smoothstep(15, dur - 1, f)),
      target: [0, lerp(0.7, 2.1, smoothstep(15, 130, f)), 0.4],
      fov: lerp(42, 48, smoothstep(15, dur - 1, f)),
    };

    if (f < 70) {
      snapshot.subtitle = { speaker: 'Narrator', color: '#F2E4AC', line1: 'Suddenly she glows and', line2: 'rises into the moonlight.' };
    } else if (f < 135) {
      snapshot.subtitle = { speaker: 'Narrator', color: '#F2E4AC', line1: 'She becomes one with nature', line2: 'and awakens woodland life.' };
    } else {
      snapshot.subtitle = { speaker: 'Narrator', color: '#F2E4AC', line1: 'He is gone, yet their', line2: 'living forest shines on.' };
    }
    return snapshot;
  }

  // Finale ('end')
  snapshot.bloomOriginX = 0;
  snapshot.bloomOriginZ = 0;
  snapshot.bloomRadius = 30;
  snapshot.treeIllumination = 1;
  snapshot.natureRadiance = 1;
  snapshot.auroraStrength = 1;
  snapshot.ambientLightScale = 1.5;
  snapshot.moonHaloScale = 1.35;
  snapshot.wildlifeProgress = 1;
  snapshot.autoCamera = {
    position: [Math.sin(f * 0.015) * 2.2, 4.4 + Math.sin(f * 0.02) * 0.25, 13.4],
    target: [0, 1.9, -0.5],
    fov: 48,
  };
  snapshot.subtitle = {
    speaker: 'Finale',
    color: '#F2E4AC',
    line1: 'THE END',
    line2: 'The forest lives on.',
  };
  return snapshot;
}
