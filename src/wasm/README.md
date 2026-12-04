# Procedural forest placement WASM

The current scene needs only a small deterministic placement pass, so it has a TypeScript fallback and optionally loads the Emscripten module from `/wasm/world_generator.wasm`. Heavy simulation and per-frame animation remain outside this module.

Compile with an installed Emscripten SDK:

```sh
em++ src/wasm/world_generator.cpp -O3 -std=c++17 \
  -s STANDALONE_WASM=1 -Wl,--no-entry \
  -Wl,--export=generate_forest -Wl,--export=free_forest \
  -Wl,--export-memory \
  -o public/wasm/world_generator.wasm
```

The exported function returns `count * 4` float values per instance: x, z, scale, rotation. JavaScript copies the memory view into a `Float32Array` before releasing the C++ allocation. If the module is absent or fails to load, the same seeded TypeScript algorithm is used.

Do not compile or load a WASM module on every animation frame. Generate placement data once and reuse it.
