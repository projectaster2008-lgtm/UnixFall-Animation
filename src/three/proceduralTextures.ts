import * as THREE from 'three';

/**
 * Full seamless procedural PBR texture library:
 * Every major surface receives calibrated Albedo (sRGB), Normal (linear),
 * and Roughness (linear) maps generated at startup with zero 404 assets.
 */
export interface ProceduralTextureSet {
  barkAlbedo: THREE.CanvasTexture;
  barkNormal: THREE.DataTexture;
  barkRoughness: THREE.DataTexture;

  meadowAlbedo: THREE.CanvasTexture;
  meadowNormal: THREE.DataTexture;
  meadowRoughness: THREE.DataTexture;

  rockAlbedo: THREE.CanvasTexture;
  rockNormal: THREE.DataTexture;
  rockRoughness: THREE.DataTexture;

  foliageAlbedo: THREE.CanvasTexture;
  foliageNormal: THREE.DataTexture;
  foliageRoughness: THREE.DataTexture;

  pondNormal: THREE.DataTexture;
  pondRoughness: THREE.DataTexture;

  clothNormal: THREE.DataTexture;
  clothRoughness: THREE.DataTexture;

  starGlow: THREE.CanvasTexture;
  crescentMoon: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

function hash2D(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

/** Smooth periodic value noise for seamless tileable textures. */
function periodicNoise(u: number, v: number, freq: number, seed: number): number {
  const x = (u / (Math.PI * 2)) * freq;
  const y = (v / (Math.PI * 2)) * freq;
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const sx = xf * xf * (3 - 2 * xf);
  const sy = yf * yf * (3 - 2 * yf);
  const wrap = (n: number) => ((n % freq) + freq) % freq;
  const a = hash2D(wrap(xi), wrap(yi), seed);
  const b = hash2D(wrap(xi + 1), wrap(yi), seed);
  const c = hash2D(wrap(xi), wrap(yi + 1), seed);
  const d = hash2D(wrap(xi + 1), wrap(yi + 1), seed);
  return (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy;
}

function createNormalFromHeight(height: Float32Array, size: number, strength: number): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  const at = (x: number, y: number) => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return height[wy * size + wx];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const len = Math.hypot(-dx, -dy, 1);
      const idx = (y * size + x) * 4;
      data[idx] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round(((1 / len) * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createRoughnessFromHeight(
  height: Float32Array,
  size: number,
  minR: number,
  maxR: number
): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const val = Math.round((minR + (1 - height[i]) * (maxR - minR)) * 255);
    const idx = i * 4;
    data[idx] = val;
    data[idx + 1] = val;
    data[idx + 2] = val;
    data[idx + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextureSet(maxAnisotropy: number): ProceduralTextureSet {
  const aniso = Math.max(1, Math.min(8, maxAnisotropy));

  // 1. Bark Albedo, Normal & Roughness (512x512 seamless oak/cedar bark)
  const barkSize = 512;
  const barkCanvas = document.createElement('canvas');
  barkCanvas.width = barkSize;
  barkCanvas.height = barkSize;
  const bCtx = barkCanvas.getContext('2d')!;
  const barkHeight = new Float32Array(barkSize * barkSize);
  const bImg = bCtx.createImageData(barkSize, barkSize);

  for (let y = 0; y < barkSize; y++) {
    for (let x = 0; x < barkSize; x++) {
      const u = (x / barkSize) * Math.PI * 2;
      const v = (y / barkSize) * Math.PI * 2;
      const warp = periodicNoise(u, v, 6, 3) * 1.4;
      const furrow = 0.5 + 0.34 * Math.sin(u * 12 + warp * 2.4 + Math.sin(v * 2) * 0.9);
      const micro = periodicNoise(u, v, 24, 11) * 0.25 + periodicNoise(u, v, 48, 17) * 0.12;
      const h = Math.max(0, Math.min(1, furrow * 0.72 + micro));
      barkHeight[y * barkSize + x] = h;
      const mossPatch = Math.max(0, periodicNoise(u, v, 8, 29) - 0.68) * 3.1;
      const idx = (y * barkSize + x) * 4;
      bImg.data[idx] = Math.round(44 + h * 54 - mossPatch * 10);
      bImg.data[idx + 1] = Math.round(38 + h * 46 + mossPatch * 32);
      bImg.data[idx + 2] = Math.round(52 + h * 44 + mossPatch * 16);
      bImg.data[idx + 3] = 255;
    }
  }
  bCtx.putImageData(bImg, 0, 0);
  const barkAlbedo = new THREE.CanvasTexture(barkCanvas);
  barkAlbedo.wrapS = THREE.RepeatWrapping;
  barkAlbedo.wrapT = THREE.RepeatWrapping;
  barkAlbedo.repeat.set(2, 3);
  barkAlbedo.colorSpace = THREE.SRGBColorSpace;
  barkAlbedo.anisotropy = aniso;

  const barkNormal = createNormalFromHeight(barkHeight, barkSize, 3.6);
  barkNormal.repeat.set(2, 3);
  barkNormal.anisotropy = aniso;

  const barkRoughness = createRoughnessFromHeight(barkHeight, barkSize, 0.7, 0.96);
  barkRoughness.repeat.set(2, 3);

  // 2. Forest Floor Moss & Soil Albedo, Normal & Roughness (512x512 seamless)
  const meadowSize = 512;
  const meadowCanvas = document.createElement('canvas');
  meadowCanvas.width = meadowSize;
  meadowCanvas.height = meadowSize;
  const mCtx = meadowCanvas.getContext('2d')!;
  const meadowHeight = new Float32Array(meadowSize * meadowSize);
  const mImg = mCtx.createImageData(meadowSize, meadowSize);

  for (let y = 0; y < meadowSize; y++) {
    for (let x = 0; x < meadowSize; x++) {
      const u = (x / meadowSize) * Math.PI * 2;
      const v = (y / meadowSize) * Math.PI * 2;
      const turf =
        periodicNoise(u, v, 8, 41) * 0.45 +
        periodicNoise(u, v, 20, 47) * 0.35 +
        periodicNoise(u, v, 44, 53) * 0.2;
      const h = Math.max(0, Math.min(1, turf));
      meadowHeight[y * meadowSize + x] = h;
      const idx = (y * meadowSize + x) * 4;
      mImg.data[idx] = Math.round(24 + h * 42);
      mImg.data[idx + 1] = Math.round(54 + h * 72);
      mImg.data[idx + 2] = Math.round(58 + h * 54);
      mImg.data[idx + 3] = 255;
    }
  }
  mCtx.putImageData(mImg, 0, 0);
  const meadowAlbedo = new THREE.CanvasTexture(meadowCanvas);
  meadowAlbedo.wrapS = THREE.RepeatWrapping;
  meadowAlbedo.wrapT = THREE.RepeatWrapping;
  meadowAlbedo.repeat.set(14, 14);
  meadowAlbedo.colorSpace = THREE.SRGBColorSpace;
  meadowAlbedo.anisotropy = aniso;

  const meadowNormal = createNormalFromHeight(meadowHeight, meadowSize, 2.4);
  meadowNormal.repeat.set(14, 14);
  meadowNormal.anisotropy = aniso;

  const meadowRoughness = createRoughnessFromHeight(meadowHeight, meadowSize, 0.72, 0.95);
  meadowRoughness.repeat.set(14, 14);

  // 3. Granite & Mossy Rock PBR Triplet (256x256)
  const rockSize = 256;
  const rockCanvas = document.createElement('canvas');
  rockCanvas.width = rockSize;
  rockCanvas.height = rockSize;
  const rCtx = rockCanvas.getContext('2d')!;
  const rockHeight = new Float32Array(rockSize * rockSize);
  const rImg = rCtx.createImageData(rockSize, rockSize);

  for (let y = 0; y < rockSize; y++) {
    for (let x = 0; x < rockSize; x++) {
      const u = (x / rockSize) * Math.PI * 2;
      const v = (y / rockSize) * Math.PI * 2;
      const strata =
        periodicNoise(u, v, 6, 61) * 0.5 +
        periodicNoise(u, v, 16, 67) * 0.32 +
        periodicNoise(u, v, 36, 71) * 0.18;
      const h = Math.max(0, Math.min(1, strata));
      rockHeight[y * rockSize + x] = h;
      const lichen = Math.max(0, periodicNoise(u, v, 10, 79) - 0.66) * 2.8;
      const idx = (y * rockSize + x) * 4;
      rImg.data[idx] = Math.round(52 + h * 48 - lichen * 10);
      rImg.data[idx + 1] = Math.round(62 + h * 54 + lichen * 24);
      rImg.data[idx + 2] = Math.round(88 + h * 62 + lichen * 8);
      rImg.data[idx + 3] = 255;
    }
  }
  rCtx.putImageData(rImg, 0, 0);
  const rockAlbedo = new THREE.CanvasTexture(rockCanvas);
  rockAlbedo.wrapS = THREE.RepeatWrapping;
  rockAlbedo.wrapT = THREE.RepeatWrapping;
  rockAlbedo.repeat.set(2, 2);
  rockAlbedo.colorSpace = THREE.SRGBColorSpace;
  rockAlbedo.anisotropy = aniso;

  const rockNormal = createNormalFromHeight(rockHeight, rockSize, 2.8);
  rockNormal.repeat.set(2, 2);
  rockNormal.anisotropy = aniso;

  const rockRoughness = createRoughnessFromHeight(rockHeight, rockSize, 0.68, 0.94);
  rockRoughness.repeat.set(2, 2);

  // 4. Organic Foliage Canopy Leaf PBR Triplet (256x256)
  const folSize = 256;
  const folCanvas = document.createElement('canvas');
  folCanvas.width = folSize;
  folCanvas.height = folSize;
  const fCtx = folCanvas.getContext('2d')!;
  const folHeight = new Float32Array(folSize * folSize);
  const fImg = fCtx.createImageData(folSize, folSize);

  for (let y = 0; y < folSize; y++) {
    for (let x = 0; x < folSize; x++) {
      const u = (x / folSize) * Math.PI * 2;
      const v = (y / folSize) * Math.PI * 2;
      const cluster =
        periodicNoise(u, v, 10, 83) * 0.45 +
        periodicNoise(u, v, 24, 89) * 0.35 +
        periodicNoise(u, v, 44, 97) * 0.2;
      const h = Math.max(0, Math.min(1, cluster));
      folHeight[y * folSize + x] = h;
      const idx = (y * folSize + x) * 4;
      fImg.data[idx] = Math.round(38 + h * 46);
      fImg.data[idx + 1] = Math.round(108 + h * 86);
      fImg.data[idx + 2] = Math.round(98 + h * 68);
      fImg.data[idx + 3] = 255;
    }
  }
  fCtx.putImageData(fImg, 0, 0);
  const foliageAlbedo = new THREE.CanvasTexture(folCanvas);
  foliageAlbedo.wrapS = THREE.RepeatWrapping;
  foliageAlbedo.wrapT = THREE.RepeatWrapping;
  foliageAlbedo.repeat.set(3, 3);
  foliageAlbedo.colorSpace = THREE.SRGBColorSpace;
  foliageAlbedo.anisotropy = aniso;

  const foliageNormal = createNormalFromHeight(folHeight, folSize, 2.5);
  foliageNormal.repeat.set(3, 3);
  foliageNormal.anisotropy = aniso;

  const foliageRoughness = createRoughnessFromHeight(folHeight, folSize, 0.48, 0.82);
  foliageRoughness.repeat.set(3, 3);

  // 5. Pond Water Ripple Normal & Specular Roughness (256x256 seamless)
  const pondSize = 256;
  const pondHeight = new Float32Array(pondSize * pondSize);
  for (let y = 0; y < pondSize; y++) {
    for (let x = 0; x < pondSize; x++) {
      const u = (x / pondSize) * Math.PI * 2;
      const v = (y / pondSize) * Math.PI * 2;
      pondHeight[y * pondSize + x] =
        0.5 +
        0.24 * Math.sin(u * 3 + v * 2) +
        0.15 * Math.cos(u * 5 - v * 4) +
        0.08 * Math.sin(u * 9 + v * 7);
    }
  }
  const pondNormal = createNormalFromHeight(pondHeight, pondSize, 2.2);
  pondNormal.repeat.set(3, 2);
  pondNormal.anisotropy = aniso;

  const pondRoughness = createRoughnessFromHeight(pondHeight, pondSize, 0.04, 0.14);
  pondRoughness.repeat.set(3, 2);

  // 6. Woven Spirit Silk Normal & Roughness (128x128)
  const clothSize = 128;
  const clothHeight = new Float32Array(clothSize * clothSize);
  for (let y = 0; y < clothSize; y++) {
    for (let x = 0; x < clothSize; x++) {
      const u = (x / clothSize) * Math.PI * 2;
      const v = (y / clothSize) * Math.PI * 2;
      clothHeight[y * clothSize + x] =
        0.5 + 0.25 * Math.sin(u * 28) * Math.cos(v * 28) + 0.15 * Math.sin(v * 6);
    }
  }
  const clothNormal = createNormalFromHeight(clothHeight, clothSize, 1.3);
  clothNormal.repeat.set(4, 4);
  const clothRoughness = createRoughnessFromHeight(clothHeight, clothSize, 0.42, 0.66);
  clothRoughness.repeat.set(4, 4);

  // 7. Radial Star / Firefly Glow Sprite
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = 128;
  glowCanvas.height = 128;
  const gCtx = glowCanvas.getContext('2d')!;
  gCtx.clearRect(0, 0, 128, 128);
  const grad = gCtx.createRadialGradient(64, 64, 1, 64, 64, 54);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.2, 'rgba(215,244,255,0.82)');
  grad.addColorStop(0.5, 'rgba(120,190,250,0.22)');
  grad.addColorStop(0.82, 'rgba(40,90,170,0.03)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  gCtx.fillStyle = grad;
  gCtx.fillRect(0, 0, 128, 128);
  const starGlow = new THREE.CanvasTexture(glowCanvas);
  starGlow.colorSpace = THREE.SRGBColorSpace;

  // 8. Soft Ground Contact Shadow
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const sCtx = shadowCanvas.getContext('2d')!;
  const sGrad = sCtx.createRadialGradient(64, 64, 4, 64, 64, 62);
  sGrad.addColorStop(0, 'rgba(2, 5, 12, 0.72)');
  sGrad.addColorStop(0.55, 'rgba(2, 5, 12, 0.28)');
  sGrad.addColorStop(1, 'rgba(2, 5, 12, 0)');
  sCtx.fillStyle = sGrad;
  sCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shadowCanvas);
  contactShadow.colorSpace = THREE.SRGBColorSpace;

  // 9. Luminous Crescent Moon Sprite
  const moonCanvas = document.createElement('canvas');
  moonCanvas.width = 256;
  moonCanvas.height = 256;
  const mnCtx = moonCanvas.getContext('2d')!;
  mnCtx.clearRect(0, 0, 256, 256);
  const discGrad = mnCtx.createRadialGradient(136, 128, 12, 128, 128, 76);
  discGrad.addColorStop(0, 'rgba(255, 252, 240, 1)');
  discGrad.addColorStop(0.7, 'rgba(235, 244, 255, 0.98)');
  discGrad.addColorStop(1, 'rgba(195, 224, 255, 0.92)');
  mnCtx.fillStyle = discGrad;
  mnCtx.beginPath();
  mnCtx.arc(128, 128, 74, 0, Math.PI * 2);
  mnCtx.fill();

  mnCtx.globalCompositeOperation = 'destination-out';
  mnCtx.beginPath();
  mnCtx.arc(100, 114, 64, 0, Math.PI * 2);
  mnCtx.fill();
  mnCtx.globalCompositeOperation = 'source-over';

  const crescentMoon = new THREE.CanvasTexture(moonCanvas);
  crescentMoon.colorSpace = THREE.SRGBColorSpace;

  return {
    barkAlbedo,
    barkNormal,
    barkRoughness,
    meadowAlbedo,
    meadowNormal,
    meadowRoughness,
    rockAlbedo,
    rockNormal,
    rockRoughness,
    foliageAlbedo,
    foliageNormal,
    foliageRoughness,
    pondNormal,
    pondRoughness,
    clothNormal,
    clothRoughness,
    starGlow,
    crescentMoon,
    contactShadow,
    dispose: () => {
      barkAlbedo.dispose();
      barkNormal.dispose();
      barkRoughness.dispose();
      meadowAlbedo.dispose();
      meadowNormal.dispose();
      meadowRoughness.dispose();
      rockAlbedo.dispose();
      rockNormal.dispose();
      rockRoughness.dispose();
      foliageAlbedo.dispose();
      foliageNormal.dispose();
      foliageRoughness.dispose();
      pondNormal.dispose();
      pondRoughness.dispose();
      clothNormal.dispose();
      clothRoughness.dispose();
      starGlow.dispose();
      crescentMoon.dispose();
      contactShadow.dispose();
    },
  };
}
