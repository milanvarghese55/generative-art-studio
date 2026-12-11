import { describe, expect, it } from 'vitest';
import { createNoise, fbm } from '../src/engine/noise';

describe('simplex noise', () => {
  it('is deterministic for a seed', () => {
    const a = createNoise(7);
    const b = createNoise(7);
    expect(a.sample(0.2, 1.4)).toBe(b.sample(0.2, 1.4));
    expect(fbm(a, 3.25, -1.5, 4)).toBe(fbm(b, 3.25, -1.5, 4));
  });

  it('changes when the seed changes', () => {
    const a = createNoise(7);
    const b = createNoise(8);
    expect(a.sample(0.2, 1.4)).not.toBe(b.sample(0.2, 1.4));
  });

  it('stays near [-1, 1] and actually varies', () => {
    const noise = createNoise(42);
    let min = Infinity;
    let max = -Infinity;
    for (let y = 0; y < 12; y++) {
      for (let x = 0; x < 12; x++) {
        const value = noise.sample(x * 0.37, y * 0.37);
        min = Math.min(min, value);
        max = Math.max(max, value);
        expect(value).toBeGreaterThan(-1.15);
        expect(value).toBeLessThan(1.15);
      }
    }
    expect(min).toBeLessThan(-0.25);
    expect(max).toBeGreaterThan(0.25);
  });

  it('is smooth between neighbouring samples', () => {
    const noise = createNoise(42);
    const origin = noise.sample(2, 2);
    const near = noise.sample(2.02, 2.01);
    expect(Math.abs(origin - near)).toBeLessThan(0.2);
  });

  it('locks a sample so the permutation cannot drift silently', () => {
    const noise = createNoise(1);
    expect(noise.sample(0.5, 0.25)).toBeCloseTo(-0.22029204336559613, 10);
  });
});
