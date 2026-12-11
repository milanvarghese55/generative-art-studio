import { describe, expect, it } from 'vitest';
import { createRng, hashString, stream } from '../src/engine/prng';

describe('hashString', () => {
  it('matches the published FNV-1a 32-bit vectors', () => {
    expect(hashString('')).toBe(0x811c9dc5);
    expect(hashString('a')).toBe(0xe40c292c);
    expect(hashString('foobar')).toBe(0xbf9cf968);
  });

  it('stays an unsigned 32-bit integer', () => {
    expect(hashString('maynooth')).toBeGreaterThanOrEqual(0);
    expect(hashString('maynooth')).toBeLessThan(2 ** 32);
  });
});

describe('mulberry32', () => {
  it('repeats the same sequence for the same seed', () => {
    const first = createRng(1);
    const second = createRng(1);
    const values = Array.from({ length: 8 }, () => first.next());
    expect(values.map(() => second.next())).toEqual(values);
  });

  it('locks the first outputs of seed 1', () => {
    const rng = createRng(1);
    expect(rng.next()).toBeCloseTo(0.6270739405881613, 12);
    expect(rng.next()).toBeCloseTo(0.002735721180215478, 12);
    expect(rng.next()).toBeCloseTo(0.5274470399599522, 12);
  });

  it('stays inside [0, 1) for a long run', () => {
    const rng = createRng(0xdecaf);
    for (let i = 0; i < 5000; i++) {
      const value = rng.next();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it('diverges for a different seed', () => {
    const a = createRng(1);
    const b = createRng(2);
    expect(a.next()).not.toBe(b.next());
  });

  it('gives each channel its own stream', () => {
    const paths = stream('maynooth', 'flow-paths');
    const again = stream('maynooth', 'flow-paths');
    const noise = stream('maynooth', 'flow-noise');
    expect(paths.next()).toBe(again.next());
    expect(paths.next()).not.toBe(noise.next());
  });

  it('picks indexes inside the list', () => {
    const rng = createRng(99);
    const items = ['red', 'blue', 'yellow'] as const;
    for (let i = 0; i < 30; i++) {
      expect(items).toContain(rng.pick(items));
      expect(rng.nextInt(4)).toBeGreaterThanOrEqual(0);
      expect(rng.nextInt(4)).toBeLessThan(4);
    }
  });
});
