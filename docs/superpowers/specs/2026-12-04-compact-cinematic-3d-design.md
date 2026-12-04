# Compact Cinematic 3D Renderer Design

Date: 2026-12-04
Status: Approved direction; implementation in progress

## Decision
Upgrade the existing Compact edition in place. Do not add a fourth edition or change the default edition. Original and Compressed remain on their current BGI renderers. Compact keeps its existing story captions, timeline, playback, music, and transport controls.

## Visual direction
Semi-photorealistic cinematic woodland: scanned PBR ground and rock surfaces, natural irregular tree silhouettes, layered foliage, atmospheric depth, soft moonlit/morning shafts, physically based shading, and restrained magical glow. Characters are smooth, expressive, slightly stylized rather than uncanny photoreal humans. No low-poly treatment, no flat shading.

## Asset shortlist
All assets below are published as CC0 by their source:
- Poly Haven Forest Ground 01: https://polyhaven.com/a/forrest_ground_01
- Poly Haven Forest Floor: https://polyhaven.com/a/forest_floor
- ambientCG Rock 064: https://ambientcg.com/view?id=Rock064
- Poly Haven Forest Slope HDRI: https://polyhaven.com/a/forest_slope
- Poly Haven Mossy Forest HDRI: https://polyhaven.com/a/mossy_forest

Use 1K-2K maps for mobile. Ground and rock materials use base color, OpenGL normal, roughness, and AO where available. Height/displacement is optional and must not create excessive geometry. HDRI is an environment-light source, supplemented by a directional key and hemisphere fill. Keep the source links and license notes in docs/assets/3d-assets.md. Do not assume that a source page preview is a production texture.

## Libraries
- three.js
- @react-three/fiber
- @react-three/drei
- @react-three/postprocessing
- three-stdlib (Drei dependency)
- Emscripten C++/WASM only for deterministic procedural placement data, not frame-by-frame rendering or character animation.

## Architecture
- Compact remains an AnimationEdition value and renders the new R3F scene.
- Existing App frameRef is the high-resolution timeline clock. R3F reads it in useFrame; do not call React setState from useFrame.
- Keep existing BGI renderers for Original and Compressed.
- Modular scene files under src/three: world, lighting, characters, timeline director, and quality settings.
- Typed arrays are the boundary for future WASM placement output. Do not introduce a build-time Emscripten dependency until there is a real generator implementation and CI can compile it.
- InstancedMesh for repeated trees, rocks, and vegetation.

## Performance
Target 60 FPS on capable mobile hardware, not a guarantee. Start at DPR 1-1.5; use adaptive quality, reduced-resolution or disabled SSAO on weak devices, modest shadow maps, instancing, and avoid allocations/state updates in frame loops. Keep a no-postprocessing fallback.

## Non-goals
- No change to Original or Compressed visuals.
- No rewrite of the story or timeline.
- No mandatory external model download or paid asset.
- No claim that all target devices sustain 60 FPS without device testing.
- No C++/WASM simulation until profiling shows procedural generation needs it.

## Acceptance
1. Selecting Compact mounts the 3D scene in the existing stage.
2. Scene selection, seeking, pause, resume, restart, and speed continue to follow the shared frameRef.
3. Original and Compressed still use their current canvas renderers.
4. Existing C source panel remains intact.
5. Compact has mobile quality safeguards and a graceful WebGL failure fallback.
6. Texture sources and CC0 status are recorded.
