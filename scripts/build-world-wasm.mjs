import { mkdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

mkdirSync('public/wasm', { recursive: true });
const args = [
  'src/wasm/world_generator.cpp',
  '-O3',
  '-std=c++17',
  '-s', 'STANDALONE_WASM=1',
  '-Wl,--no-entry',
  '-Wl,--export=generate_forest',
  '-Wl,--export=free_forest',
  '-Wl,--export-memory',
  '-o', 'public/wasm/world_generator.wasm',
];
const result = spawnSync('em++', args, { stdio: 'inherit' });
if (result.error) {
  console.error('Emscripten was not found. Install and activate the Emscripten SDK first.');
  process.exit(1);
}
process.exit(result.status ?? 1);
