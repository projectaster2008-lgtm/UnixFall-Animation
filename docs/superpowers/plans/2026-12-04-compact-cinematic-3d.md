# Compact Cinematic 3D Implementation Plan

Date: 2026-12-04

1. Add a focused test for Compact edition routing and shared timeline scene progress.
2. Add React Three Fiber, Three.js, Drei, postprocessing, and matching Three.js type dependencies.
3. Add a Compact-only R3F stage with a cinematic forest composition, physically based materials, natural geometry, soft lighting, atmospheric fog, and restrained post effects.
4. Add reusable world modules for terrain, tree/rock instancing, water, atmospheric particles, and smooth spirit characters.
5. Bind animation to the existing frameRef and timeline helpers without React state updates in useFrame.
6. Update BgiStage so only Compact renders the 3D stage; Original and Compressed retain their existing BGI canvas path. Keep transport, captions, and edition controls.
7. Add asset manifest with source links, CC0 license notes, intended maps, and mobile resolution guidance.
8. Add a mobile quality profile and a WebGL fallback.
9. Run the repository test, lint, and build scripts. If execution is unavailable in the GitHub-only environment, report that explicitly and rely on CI rather than claiming success.
