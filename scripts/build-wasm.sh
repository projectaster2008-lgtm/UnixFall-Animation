#!/usr/bin/env bash
set -euo pipefail

mkdir -p public/wasm

if command -v emcc >/dev/null 2>&1; then
  echo "Compiling src/wasm/forest_sim.cpp with Emscripten..."
  emcc src/wasm/forest_sim.cpp \
    -O3 \
    -s STANDALONE_WASM \
    --no-entry \
    -s INITIAL_MEMORY=262144 \
    -s EXPORTED_FUNCTIONS="['_ground_height_at','_generate_terrain','_deform_organic_mesh','_update_flora_instances','_update_mote_positions']" \
    -o public/wasm/forest_sim.wasm
else
  echo "Emscripten (emcc) not found; assembling src/wasm/forest_sim.wat via wabt wat2wasm..."
  npx --yes --package=wabt wat2wasm src/wasm/forest_sim.wat -o public/wasm/forest_sim.wasm
fi

ls -lh public/wasm/forest_sim.wasm
