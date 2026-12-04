import test from 'node:test';
import assert from 'node:assert/strict';
import { generateFallbackForestPlacementData } from './worldGenerator';

test('fallback forest generator returns four floats per instance', () => {
  const data = generateFallbackForestPlacementData(1234, 12);
  assert.equal(data.length, 48);
  assert.ok(data.every(Number.isFinite));
});

test('fallback forest generator is deterministic for the same seed', () => {
  const first = generateFallbackForestPlacementData(91827, 8);
  const second = generateFallbackForestPlacementData(91827, 8);
  assert.deepEqual(Array.from(first), Array.from(second));
});
