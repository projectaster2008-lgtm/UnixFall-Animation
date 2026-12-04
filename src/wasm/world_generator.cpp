#include <cstdint>
#include <cstdlib>

extern "C" {

__attribute__((visibility("default")))
float* generate_forest(std::uint32_t seed, int count) {
  if (count <= 0 || count > 10000) return nullptr;
  float* output = static_cast<float*>(std::malloc(sizeof(float) * count * 4));
  if (!output) return nullptr;

  std::uint32_t state = seed;
  auto random01 = [&state]() -> float {
    state = state * 1664525u + 1013904223u;
    return static_cast<float>(state) / 4294967296.0f;
  };

  constexpr float pi = 3.14159265358979323846f;
  for (int index = 0; index < count; ++index) {
    const float angle = random01() * pi * 2.0f;
    const float radius = 7.0f + random01() * 25.0f;
    output[index * 4] = __builtin_cosf(angle) * radius;
    output[index * 4 + 1] = __builtin_sinf(angle) * radius - 4.0f;
    output[index * 4 + 2] = 0.72f + random01() * 0.72f;
    output[index * 4 + 3] = random01() * pi * 2.0f;
  }
  return output;
}

__attribute__((visibility("default")))
void free_forest(float* pointer) {
  std::free(pointer);
}

}
