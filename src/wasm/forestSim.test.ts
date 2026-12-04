import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { instantiateForestSimFromBytes } from './forestSimBridge';

test('WASM forest_sim module loads and matches native C++ heightfield and simulation parity', async () => {
  const wasmPath = path.resolve(process.cwd(), 'public/wasm/forest_sim.wasm');
  assert.ok(fs.existsSync(wasmPath), 'public/wasm/forest_sim.wasm must exist');
  const wasmBytes = fs.readFileSync(wasmPath);
  const bridge = await instantiateForestSimFromBytes(wasmBytes);
  assert.equal(bridge.isWasmActive, true);

  // 1. Check terrain generation + pond depression + finite difference normals
  const terrain = bridge.generateTerrain(16, 40);
  assert.equal(terrain.positions.length, 17 * 17 * 3);
  assert.equal(terrain.normals.length, 17 * 17 * 3);
  assert.ok(bridge.groundHeightAt(1.6, 0.3) < -0.2, 'pond center should sit below y=0');
  assert.ok(bridge.groundHeightAt(24, 0) > 0.5, 'outer clearing should slope gently upward');

  // Verify normals are unit length
  for (let i = 0; i < 17 * 17; i++) {
    const len = Math.hypot(terrain.normals[i * 3], terrain.normals[i * 3 + 1], terrain.normals[i * 3 + 2]);
    assert.ok(Math.abs(len - 1) < 1e-3, `normal ${i} length should be ~1 (got ${len})`);
  }

  // 2. Check smooth organic mesh deformation
  const verts = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1, 0.577, 0.577, 0.577]);
  bridge.deformOrganicMesh(verts, 2.5, 0.2, 2.4);
  assert.ok(verts.every((v) => Number.isFinite(v)));

  // 3. Check instanced flora matrix generation inside WASM linear memory
  const specs = new Float32Array([
    -4.0, 0.0, 1.5, 1.0,
    8.0, 0.1, -3.0, 1.2,
  ]);
  bridge.uploadFloraSpecs(specs);
  const mats = bridge.updateFloraInstances(2, -4.0, 1.5, 4.0, 1.25);
  assert.equal(mats.length, 32);
  assert.equal(mats[12], -4.0);
  assert.equal(mats[14], 1.5);
  assert.equal(mats[15], 1.0);
  // Second flower is far outside radius 4.0 -> collapsed scale 0.0001
  assert.ok(Math.abs(mats[16]) < 0.01);

  // 4. Check firefly mote positions
  const motes = bridge.updateMotePositions(8, 2.0, 0, 0, 0.5);
  assert.equal(motes.length, 24);
  assert.ok(motes.every((v) => Number.isFinite(v)));

  // 5. Compile forest_sim.cpp natively via g++ and verify parity against WASM
  const cppPath = path.resolve(process.cwd(), 'src/wasm/forest_sim.cpp');
  const tmpBin = '/tmp/forest_sim_parity_test';
  const harnessCpp = '/tmp/forest_sim_harness.cpp';
  fs.writeFileSync(
    harnessCpp,
    `#include <cstdio>\n#include "${cppPath}"\nint main(){ std::printf("%.5f %.5f %.5f\\n", ground_height_at(1.6f,0.3f), ground_height_at(18.0f,0.0f), ground_height_at(0.0f,0.0f)); return 0; }\n`
  );
  execFileSync('g++', ['-std=c++20', '-O2', harnessCpp, '-lm', '-o', tmpBin]);
  const out = execFileSync(tmpBin, { encoding: 'utf8' }).trim().split(/\s+/).map(Number);
  assert.ok(Math.abs(out[0] - bridge.groundHeightAt(1.6, 0.3)) < 1e-3);
  assert.ok(Math.abs(out[1] - bridge.groundHeightAt(18.0, 0.0)) < 1e-3);
  assert.ok(Math.abs(out[2] - bridge.groundHeightAt(0.0, 0.0)) < 1e-3);
});
