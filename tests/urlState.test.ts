import { describe, expect, it } from 'vitest';
import { getAlgorithm } from '../src/algorithms/registry';
import { decodeSettings, encodeSettings, sanitizeSeed } from '../src/engine/urlState';
import type { CompositionSettings, CurrentSettings } from '../src/types';

describe('url state', () => {
  it('round-trips every algorithm', () => {
    for (const id of ['current', 'composition', 'assemblage', 'mosaic'] as const) {
      const defaults = getAlgorithm(id).defaults;
      expect(decodeSettings(encodeSettings(defaults))).toEqual(defaults);
    }
  });

  it('locks the share link for the default Current piece', () => {
    expect(encodeSettings(getAlgorithm('current').defaults)).toBe(
      '?algo=current&seed=maynooth&palette=riso&scale=2.6&paths=520&length=180&weight=1.6&curl=1.4&symmetry=1',
    );
  });

  it('fills defaults when the query is empty or the algorithm is unknown', () => {
    expect(decodeSettings('')).toEqual(getAlgorithm('current').defaults);
    expect(decodeSettings('?algo=nope&seed=kept')).toMatchObject({
      algorithm: 'current',
      seed: 'kept',
      palette: 'riso',
    });
  });

  it('clamps numbers and snaps choices', () => {
    const decoded = decodeSettings(
      '?algo=composition&seed=Hello_1&palette=grove&cells=999&gap=nope&color=-4&minCell=10',
    ) as CompositionSettings;
    expect(decoded.seed).toBe('Hello_1');
    expect(decoded.palette).toBe('grove');
    expect(decoded.cells).toBe(56);
    expect(decoded.color).toBe(0);
    const defaults = getAlgorithm('composition').defaults;
    expect(decoded.gap).toBe(defaults.algorithm === 'composition' ? defaults.gap : 0);
  });

  it('snaps symmetry to a real choice', () => {
    const decoded = decodeSettings('?algo=current&symmetry=3') as CurrentSettings;
    expect([1, 2, 4]).toContain(decoded.symmetry);
    expect(decoded.symmetry).toBe(2);
  });

  it('ignores a palette that does not exist', () => {
    const decoded = decodeSettings('?algo=mosaic&palette=neon');
    expect(decoded.palette).toBe('porcelain');
    expect(decoded.algorithm).toBe('mosaic');
  });

  it('strips characters that would break a shared link', () => {
    expect(sanitizeSeed('  may nooth! ')).toBe('maynooth');
    expect(sanitizeSeed('a'.repeat(40))).toHaveLength(32);
    const decoded = decodeSettings('?seed=ab cd!');
    expect(decoded.seed).toBe('abcd');
  });
});
