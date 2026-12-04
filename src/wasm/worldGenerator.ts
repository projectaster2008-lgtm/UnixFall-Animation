export function generateFallbackForestPlacementData(seed: number, count: number): Float32Array {
  const output = new Float32Array(Math.max(0, count) * 4);
  let state = seed >>> 0;
  const random = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };

  for (let index = 0; index < count; index += 1) {
    const angle = random() * Math.PI * 2;
    const radius = 7 + random() * 25;
    output[index * 4] = Math.cos(angle) * radius;
    output[index * 4 + 1] = Math.sin(angle) * radius - 4;
    output[index * 4 + 2] = 0.72 + random() * 0.72;
    output[index * 4 + 3] = random() * Math.PI * 2;
  }
  return output;
}

interface ForestWasmExports extends WebAssembly.Exports {
  memory: WebAssembly.Memory;
  generate_forest: (seed: number, count: number) => number;
  free_forest: (pointer: number) => void;
}

export async function generateForestPlacementData(seed: number, count: number): Promise<Float32Array> {
  const fallback = () => generateFallbackForestPlacementData(seed, count);
  try {
    const response = await fetch('/wasm/world_generator.wasm');
    if (!response.ok) return fallback();
    const bytes = await response.arrayBuffer();
    const { instance } = await WebAssembly.instantiate(bytes, {});
    const wasm = instance.exports as ForestWasmExports;
    const pointer = wasm.generate_forest(seed, count);
    if (!pointer) return fallback();
    const result = new Float32Array(wasm.memory.buffer, pointer, count * 4).slice();
    wasm.free_forest(pointer);
    return result;
  } catch {
    return fallback();
  }
}
