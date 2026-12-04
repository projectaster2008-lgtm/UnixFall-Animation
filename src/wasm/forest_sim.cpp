/**
 * forest_sim.cpp
 * Heavy procedural terrain/rock/canopy generation and per-frame instanced
 * flora & firefly particle simulation compiled to WebAssembly (Emscripten).
 *
 * All outputs are written directly into linear WASM heap buffers so JS/Three.js
 * reads them through zero-copy Float32Array typed array views.
 */

#include <cmath>
#include <cstdint>

#ifdef __EMSCRIPTEN__
#include <emscripten/emscripten.h>
#define WASM_EXPORT EMSCRIPTEN_KEEPALIVE
#else
#define WASM_EXPORT
#endif

namespace {

constexpr float kPi = 3.141592654f;
constexpr float kTwoPi = 6.283185307f;
constexpr float kHalfPi = 1.570796327f;
constexpr float kInvTwoPi = 0.159154943f;

inline float clampf(float v, float lo, float hi) {
  return v < lo ? lo : (v > hi ? hi : v);
}

/** Fast deterministic sine approximation matching our standalone WASM kernel. */
inline float fast_sin(float x) {
  float t = x * kInvTwoPi;
  t = t - std::floor(t);
  float u = t * kTwoPi - kPi;
  if (u > kHalfPi) u = kPi - u;
  else if (u < -kHalfPi) u = -kPi - u;
  float u2 = u * u;
  float u3 = u2 * u;
  float u5 = u3 * u2;
  float u7 = u5 * u2;
  return u - u3 * (1.0f / 6.0f) + u5 * (1.0f / 120.0f) - u7 * (1.0f / 5040.0f);
}

inline float fast_cos(float x) {
  return fast_sin(x + kHalfPi);
}

}  // namespace

extern "C" {

/** Continuous clearing terrain height with pond depression & distant hills. */
WASM_EXPORT float ground_height_at(float x, float z) {
  const float dx = (x - 1.6f) / 4.3f;
  const float dz = (z - 0.3f) / 2.35f;
  const float pondNorm = dx * dx + dz * dz;
  if (pondNorm < 1.2f) {
    const float basin = 1.0f - pondNorm / 1.2f;
    return -0.24f * (basin > 0.0f ? basin : 0.0f);
  }

  const float r = std::sqrt(x * x + z * z);
  float clearingSlope = 0.0f;
  if (r > 12.0f) {
    const float t = (r - 12.0f) * 0.16f;
    clearingSlope = clampf(t * std::sqrt(t), 0.0f, 4.2f);
  }

  float softMound = 0.0f;
  if (r > 6.0f) {
    const float wave = fast_sin(x * 0.18f + 0.6f) * fast_cos(z * 0.21f) * 0.22f;
    softMound = wave * clampf((r - 6.0f) / 6.0f, 0.0f, 1.0f);
  }
  return clearingSlope + softMound;
}

/** Generates smooth terrain vertex positions & central-difference normals. */
WASM_EXPORT void generate_terrain(
    float* outPos,
    float* outNorm,
    int32_t segs,
    float worldSize) {
  const float eps = 0.35f;
  const float invSegs = 1.0f / static_cast<float>(segs);
  int32_t idx = 0;

  for (int32_t iz = 0; iz <= segs; ++iz) {
    const float gz = (-0.5f + static_cast<float>(iz) * invSegs) * worldSize;
    for (int32_t ix = 0; ix <= segs; ++ix) {
      const float gx = (-0.5f + static_cast<float>(ix) * invSegs) * worldSize;
      const float gy = ground_height_at(gx, gz);

      const int32_t v3 = idx * 3;
      outPos[v3] = gx;
      outPos[v3 + 1] = gy;
      outPos[v3 + 2] = gz;

      const float nx = ground_height_at(gx - eps, gz) - ground_height_at(gx + eps, gz);
      const float ny = 2.0f * eps;
      const float nz = ground_height_at(gx, gz - eps) - ground_height_at(gx, gz + eps);
      const float invLen = 1.0f / std::sqrt(nx * nx + ny * ny + nz * nz);

      outNorm[v3] = nx * invLen;
      outNorm[v3 + 1] = ny * invLen;
      outNorm[v3 + 2] = nz * invLen;
      ++idx;
    }
  }
}

/** Smoothly displaces high-subdivision sphere meshes for organic rocks & foliage. */
WASM_EXPORT void deform_organic_mesh(
    float* posPtr,
    int32_t vertCount,
    float seed,
    float amp,
    float freq) {
  for (int32_t i = 0; i < vertCount; ++i) {
    const int32_t v3 = i * 3;
    const float x = posPtr[v3];
    const float y = posPtr[v3 + 1];
    const float z = posPtr[v3 + 2];
    const float len = std::sqrt(x * x + y * y + z * z);
    if (len <= 1e-5f) continue;

    const float n1 =
        fast_sin(x * freq + seed) *
        fast_cos(y * freq * 1.17f - seed * 0.5f) *
        fast_sin(z * freq * 0.91f + seed * 1.3f);
    const float n2 = fast_cos(x * freq * 2.1f - z * freq * 1.6f + seed) * 0.45f;
    const float scale = 1.0f + amp * (n1 * 0.72f + n2 * 0.28f);

    posPtr[v3] = x * scale;
    posPtr[v3 + 1] = y * scale;
    posPtr[v3 + 2] = z * scale;
  }
}

/** Writes column-major 4x4 transformation matrices for all instanced flowers. */
WASM_EXPORT void update_flora_instances(
    float* outMatPtr,
    const float* specsPtr,
    int32_t count,
    float originX,
    float originZ,
    float radius,
    float timeSec) {
  for (int32_t i = 0; i < count; ++i) {
    const int32_t s4 = i * 4;
    const float x = specsPtr[s4];
    const float y = specsPtr[s4 + 1];
    const float z = specsPtr[s4 + 2];
    const float baseScale = specsPtr[s4 + 3];

    const float dx = x - originX;
    const float dz = z - originZ;
    const float dist = std::sqrt(dx * dx + dz * dz);
    const float bloom = radius <= 0.1f ? 0.0f : clampf((radius - dist + 1.5f) / 2.2f, 0.0f, 1.0f);
    const float s = bloom > 0.02f ? baseScale * (0.15f + bloom * 0.95f) : 0.0001f;

    const float fi = static_cast<float>(i);
    const float yaw = fi * 0.7f;
    const float sway = fast_sin(timeSec * 1.4f + fi) * 0.08f;
    const float cy = fast_cos(yaw);
    const float sy = fast_sin(yaw);
    const float cs = fast_cos(sway);
    const float ss = fast_sin(sway);

    // Combined Ry(yaw) * Rz(sway) * Scale(s) in Three.js column-major mat4 layout
    const int32_t m16 = i * 16;
    outMatPtr[m16 + 0] = cy * cs * s;
    outMatPtr[m16 + 1] = ss * s;
    outMatPtr[m16 + 2] = -sy * cs * s;
    outMatPtr[m16 + 3] = 0.0f;

    outMatPtr[m16 + 4] = -cy * ss * s;
    outMatPtr[m16 + 5] = cs * s;
    outMatPtr[m16 + 6] = sy * ss * s;
    outMatPtr[m16 + 7] = 0.0f;

    outMatPtr[m16 + 8] = sy * s;
    outMatPtr[m16 + 9] = 0.0f;
    outMatPtr[m16 + 10] = cy * s;
    outMatPtr[m16 + 11] = 0.0f;

    outMatPtr[m16 + 12] = x;
    outMatPtr[m16 + 13] = y;
    outMatPtr[m16 + 14] = z;
    outMatPtr[m16 + 15] = 1.0f;
  }
}

/** Simulates 3D floating fireflies and spirit ember motes directly in WASM memory. */
WASM_EXPORT void update_mote_positions(
    float* outPosPtr,
    int32_t count,
    float timeSec,
    float burstX,
    float burstZ,
    float burstStrength) {
  for (int32_t i = 0; i < count; ++i) {
    const float fi = static_cast<float>(i);
    const float speed = 0.28f + static_cast<float>(i % 5) * 0.06f;
    const float angle = timeSec * speed + fi * 0.85f;
    const float rad = 2.5f + static_cast<float>(i % 11) * 1.15f;

    float mx = fast_cos(angle) * rad;
    float mz = fast_sin(angle) * rad * 0.72f - 0.5f;
    const float cycle = timeSec * 0.35f + fi * 0.37f;
    const float my = 0.55f + (cycle - std::floor(cycle / 4.6f) * 4.6f);

    if (burstStrength > 0.01f) {
      const float pull = burstStrength * 0.35f;
      mx = mx * (1.0f - pull) + (burstX + fast_cos(fi * 1.7f + timeSec * 2.1f) * 1.6f) * pull;
      mz = mz * (1.0f - pull) + (burstZ + fast_sin(fi * 1.7f + timeSec * 2.1f) * 1.6f) * pull;
    }

    const int32_t p3 = i * 3;
    outPosPtr[p3] = mx;
    outPosPtr[p3 + 1] = my;
    outPosPtr[p3 + 2] = mz;
  }
}

}  // extern "C"
