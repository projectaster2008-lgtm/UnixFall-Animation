/**
 * Typed-array bridge over the compiled C++ / WebAssembly forest_sim.wasm module.
 * Exposes zero-copy Float32Array views into WASM linear memory for procedural
 * terrain, smooth organic mesh deformation, instanced flora matrices, and motes.
 */

const TERRAIN_POS_OFFSET = 0;
const TERRAIN_NORM_OFFSET = 52000;
const FLORA_SPECS_OFFSET = 104000;
const FLORA_MAT_OFFSET = 110000;
const MOTE_POS_OFFSET = 128000;
const MESH_SCRATCH_OFFSET = 136000;
const MAX_SCRATCH_FLOATS = 30000;

interface ForestSimExports {
  memory: WebAssembly.Memory;
  ground_height_at: (x: number, z: number) => number;
  generate_terrain: (outPosPtr: number, outNormPtr: number, segs: number, worldSize: number) => void;
  deform_organic_mesh: (posPtr: number, vertCount: number, seed: number, amp: number, freq: number) => void;
  update_flora_instances: (
    outMatPtr: number,
    specsPtr: number,
    count: number,
    originX: number,
    originZ: number,
    radius: number,
    timeSec: number
  ) => void;
  update_mote_positions: (
    outPosPtr: number,
    count: number,
    timeSec: number,
    burstX: number,
    burstZ: number,
    burstStrength: number
  ) => void;
}

export interface ForestSimBridge {
  readonly isWasmActive: boolean;
  groundHeightAt: (x: number, z: number) => number;
  generateTerrain: (segs: number, worldSize: number) => { positions: Float32Array; normals: Float32Array };
  deformOrganicMesh: (positions: Float32Array, seed: number, amp: number, freq: number) => void;
  uploadFloraSpecs: (specs: Float32Array) => void;
  updateFloraInstances: (
    count: number,
    originX: number,
    originZ: number,
    radius: number,
    timeSec: number
  ) => Float32Array;
  updateMotePositions: (
    count: number,
    timeSec: number,
    burstX: number,
    burstZ: number,
    burstStrength: number
  ) => Float32Array;
}

function fastSinJs(x: number): number {
  const kPi = Math.PI;
  const kTwoPi = Math.PI * 2;
  const kHalfPi = Math.PI * 0.5;
  let t = x / kTwoPi;
  t = t - Math.floor(t);
  let u = t * kTwoPi - kPi;
  if (u > kHalfPi) u = kPi - u;
  else if (u < -kHalfPi) u = -kPi - u;
  const u2 = u * u;
  return u - (u * u2) / 6 + (u * u2 * u2) / 120 - (u * u2 * u2 * u2) / 5040;
}

function createWasmBridge(exports: ForestSimExports): ForestSimBridge {
  const buf = exports.memory.buffer;
  const floraSpecsView = new Float32Array(buf, FLORA_SPECS_OFFSET, 1024);
  let uploadedCount = 0;

  return {
    isWasmActive: true,
    groundHeightAt: (x, z) => exports.ground_height_at(x, z),
    generateTerrain: (segs, worldSize) => {
      const vertCount = (segs + 1) * (segs + 1);
      exports.generate_terrain(TERRAIN_POS_OFFSET, TERRAIN_NORM_OFFSET, segs, worldSize);
      return {
        positions: new Float32Array(buf, TERRAIN_POS_OFFSET, vertCount * 3),
        normals: new Float32Array(buf, TERRAIN_NORM_OFFSET, vertCount * 3),
      };
    },
    deformOrganicMesh: (positions, seed, amp, freq) => {
      const floatCount = Math.min(positions.length, MAX_SCRATCH_FLOATS);
      const vertCount = Math.floor(floatCount / 3);
      const scratch = new Float32Array(buf, MESH_SCRATCH_OFFSET, vertCount * 3);
      scratch.set(positions.subarray(0, vertCount * 3));
      exports.deform_organic_mesh(MESH_SCRATCH_OFFSET, vertCount, seed, amp, freq);
      positions.set(scratch);
    },
    uploadFloraSpecs: (specs) => {
      const len = Math.min(specs.length, floraSpecsView.length);
      floraSpecsView.set(specs.subarray(0, len));
      uploadedCount = Math.floor(len / 4);
    },
    updateFloraInstances: (count, originX, originZ, radius, timeSec) => {
      const n = Math.min(count, uploadedCount || count);
      exports.update_flora_instances(
        FLORA_MAT_OFFSET,
        FLORA_SPECS_OFFSET,
        n,
        originX,
        originZ,
        radius,
        timeSec
      );
      return new Float32Array(buf, FLORA_MAT_OFFSET, n * 16);
    },
    updateMotePositions: (count, timeSec, burstX, burstZ, burstStrength) => {
      const n = Math.min(count, 512);
      exports.update_mote_positions(MOTE_POS_OFFSET, n, timeSec, burstX, burstZ, burstStrength);
      return new Float32Array(buf, MOTE_POS_OFFSET, n * 3);
    },
  };
}

/** Deterministic JS mirror used only before the async WASM fetch completes. */
function createFallbackBridge(): ForestSimBridge {
  let specsBuf = new Float32Array(0);
  let matScratch = new Float32Array(0);
  let moteScratch = new Float32Array(0);

  const groundHeightAt = (x: number, z: number): number => {
    const dx = (x - 1.6) / 4.3;
    const dz = (z - 0.3) / 2.35;
    const pondNorm = dx * dx + dz * dz;
    if (pondNorm < 1.2) {
      return -0.24 * Math.max(0, 1 - pondNorm / 1.2);
    }
    const r = Math.hypot(x, z);
    let slope = 0;
    if (r > 12) {
      const t = (r - 12) * 0.16;
      slope = Math.min(4.2, Math.max(0, t * Math.sqrt(t)));
    }
    let mound = 0;
    if (r > 6) {
      const wave = fastSinJs(x * 0.18 + 0.6) * fastSinJs(z * 0.21 + Math.PI * 0.5) * 0.22;
      mound = wave * Math.min(1, Math.max(0, (r - 6) / 6));
    }
    return slope + mound;
  };

  return {
    isWasmActive: false,
    groundHeightAt,
    generateTerrain: (segs, worldSize) => {
      const vertCount = (segs + 1) * (segs + 1);
      const positions = new Float32Array(vertCount * 3);
      const normals = new Float32Array(vertCount * 3);
      const eps = 0.35;
      let idx = 0;
      for (let iz = 0; iz <= segs; iz++) {
        const gz = (-0.5 + iz / segs) * worldSize;
        for (let ix = 0; ix <= segs; ix++) {
          const gx = (-0.5 + ix / segs) * worldSize;
          const v3 = idx * 3;
          positions[v3] = gx;
          positions[v3 + 1] = groundHeightAt(gx, gz);
          positions[v3 + 2] = gz;
          const nx = groundHeightAt(gx - eps, gz) - groundHeightAt(gx + eps, gz);
          const ny = 2 * eps;
          const nz = groundHeightAt(gx, gz - eps) - groundHeightAt(gx, gz + eps);
          const invLen = 1 / Math.hypot(nx, ny, nz);
          normals[v3] = nx * invLen;
          normals[v3 + 1] = ny * invLen;
          normals[v3 + 2] = nz * invLen;
          idx++;
        }
      }
      return { positions, normals };
    },
    deformOrganicMesh: (positions, seed, amp, freq) => {
      const count = Math.floor(positions.length / 3);
      for (let i = 0; i < count; i++) {
        const v3 = i * 3;
        const x = positions[v3];
        const y = positions[v3 + 1];
        const z = positions[v3 + 2];
        if (Math.hypot(x, y, z) <= 1e-5) continue;
        const n1 =
          fastSinJs(x * freq + seed) *
          fastSinJs(y * freq * 1.17 - seed * 0.5 + Math.PI * 0.5) *
          fastSinJs(z * freq * 0.91 + seed * 1.3);
        const n2 = fastSinJs(x * freq * 2.1 - z * freq * 1.6 + seed + Math.PI * 0.5) * 0.45;
        const scale = 1 + amp * (n1 * 0.72 + n2 * 0.28);
        positions[v3] = x * scale;
        positions[v3 + 1] = y * scale;
        positions[v3 + 2] = z * scale;
      }
    },
    uploadFloraSpecs: (specs) => {
      specsBuf = new Float32Array(specs);
      matScratch = new Float32Array(Math.floor(specs.length / 4) * 16);
    },
    updateFloraInstances: (count, originX, originZ, radius, timeSec) => {
      const n = Math.min(count, Math.floor(specsBuf.length / 4));
      for (let i = 0; i < n; i++) {
        const s4 = i * 4;
        const x = specsBuf[s4];
        const y = specsBuf[s4 + 1];
        const z = specsBuf[s4 + 2];
        const baseScale = specsBuf[s4 + 3];
        const dist = Math.hypot(x - originX, z - originZ);
        const bloom = radius <= 0.1 ? 0 : Math.max(0, Math.min(1, (radius - dist + 1.5) / 2.2));
        const s = bloom > 0.02 ? baseScale * (0.15 + bloom * 0.95) : 0.0001;
        const yaw = i * 0.7;
        const sway = fastSinJs(timeSec * 1.4 + i) * 0.08;
        const cy = Math.cos(yaw);
        const sy = Math.sin(yaw);
        const cs = Math.cos(sway);
        const ss = Math.sin(sway);
        const m = i * 16;
        matScratch[m] = cy * cs * s;
        matScratch[m + 1] = ss * s;
        matScratch[m + 2] = -sy * cs * s;
        matScratch[m + 3] = 0;
        matScratch[m + 4] = -cy * ss * s;
        matScratch[m + 5] = cs * s;
        matScratch[m + 6] = sy * ss * s;
        matScratch[m + 7] = 0;
        matScratch[m + 8] = sy * s;
        matScratch[m + 9] = 0;
        matScratch[m + 10] = cy * s;
        matScratch[m + 11] = 0;
        matScratch[m + 12] = x;
        matScratch[m + 13] = y;
        matScratch[m + 14] = z;
        matScratch[m + 15] = 1;
      }
      return matScratch.subarray(0, n * 16);
    },
    updateMotePositions: (count, timeSec, burstX, burstZ, burstStrength) => {
      if (moteScratch.length < count * 3) {
        moteScratch = new Float32Array(count * 3);
      }
      for (let i = 0; i < count; i++) {
        const speed = 0.28 + (i % 5) * 0.06;
        const angle = timeSec * speed + i * 0.85;
        const rad = 2.5 + (i % 11) * 1.15;
        let mx = Math.cos(angle) * rad;
        let mz = Math.sin(angle) * rad * 0.72 - 0.5;
        const cycle = timeSec * 0.35 + i * 0.37;
        const my = 0.55 + (cycle - Math.floor(cycle / 4.6) * 4.6);
        if (burstStrength > 0.01) {
          const pull = burstStrength * 0.35;
          mx = mx * (1 - pull) + (burstX + Math.cos(i * 1.7 + timeSec * 2.1) * 1.6) * pull;
          mz = mz * (1 - pull) + (burstZ + Math.sin(i * 1.7 + timeSec * 2.1) * 1.6) * pull;
        }
        const p3 = i * 3;
        moteScratch[p3] = mx;
        moteScratch[p3 + 1] = my;
        moteScratch[p3 + 2] = mz;
      }
      return moteScratch.subarray(0, count * 3);
    },
  };
}

let cachedWasmBridge: ForestSimBridge | null = null;
let pendingInit: Promise<ForestSimBridge> | null = null;
const fallbackBridge = createFallbackBridge();

export async function instantiateForestSimFromBytes(bytes: BufferSource): Promise<ForestSimBridge> {
  const { instance } = await WebAssembly.instantiate(bytes, {});
  const exports = instance.exports as unknown as ForestSimExports;
  cachedWasmBridge = createWasmBridge(exports);
  return cachedWasmBridge;
}

export async function initForestSimWasm(): Promise<ForestSimBridge> {
  if (cachedWasmBridge) return cachedWasmBridge;
  if (pendingInit) return pendingInit;

  pendingInit = (async () => {
    try {
      const response = await fetch('/wasm/forest_sim.wasm');
      if (!response.ok) return fallbackBridge;
      const bytes = await response.arrayBuffer();
      return await instantiateForestSimFromBytes(bytes);
    } catch {
      return fallbackBridge;
    }
  })();

  return pendingInit;
}

export function getForestSimBridge(): ForestSimBridge {
  return cachedWasmBridge ?? fallbackBridge;
}
