import { createRng } from './prng';

/**
 * Seeded 2D simplex noise.
 *
 * Simplex noise (Gustavson) assigns a gradient to each corner of a triangle
 * and blends them. Nearby points get similar values, so a flow field made
 * from it curves instead of jittering. Output is roughly in [-1, 1].
 *
 * The permutation table is shuffled with our seeded PRNG, so the same seed
 * rebuilds the same landscape.
 */

const F2 = 0.5 * (Math.sqrt(3) - 1);
const G2 = (3 - Math.sqrt(3)) / 6;

const GRADIENTS: ReadonlyArray<readonly [number, number]> = [
  [1, 1],
  [-1, 1],
  [1, -1],
  [-1, -1],
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

export interface Noise2D {
  sample(x: number, y: number): number;
}

export function createNoise(seed: number): Noise2D {
  const rng = createRng(seed >>> 0);
  const source = Array.from({ length: 256 }, (_, index) => index);
  for (let i = source.length - 1; i > 0; i--) {
    const j = rng.nextInt(i + 1);
    const tmp = source[i] ?? 0;
    source[i] = source[j] ?? 0;
    source[j] = tmp;
  }

  const perm = new Uint8Array(512);
  for (let i = 0; i < 512; i++) perm[i] = source[i & 255] ?? 0;

  const dot = (ix: number, iy: number, x: number, y: number): number => {
    const hashed = perm[(ix + (perm[iy & 255] ?? 0)) & 255] ?? 0;
    const gradient = GRADIENTS[hashed & 7] ?? GRADIENTS[0];
    return gradient[0] * x + gradient[1] * y;
  };

  return {
    sample(xin: number, yin: number): number {
      const skew = (xin + yin) * F2;
      const i = Math.floor(xin + skew);
      const j = Math.floor(yin + skew);
      const unskew = (i + j) * G2;
      const x0 = xin - (i - unskew);
      const y0 = yin - (j - unskew);

      const i1 = x0 > y0 ? 1 : 0;
      const j1 = x0 > y0 ? 0 : 1;

      const x1 = x0 - i1 + G2;
      const y1 = y0 - j1 + G2;
      const x2 = x0 - 1 + 2 * G2;
      const y2 = y0 - 1 + 2 * G2;

      let n0 = 0;
      let n1 = 0;
      let n2 = 0;

      let t0 = 0.5 - x0 * x0 - y0 * y0;
      if (t0 >= 0) {
        t0 *= t0;
        n0 = t0 * t0 * dot(i, j, x0, y0);
      }
      let t1 = 0.5 - x1 * x1 - y1 * y1;
      if (t1 >= 0) {
        t1 *= t1;
        n1 = t1 * t1 * dot(i + i1, j + j1, x1, y1);
      }
      let t2 = 0.5 - x2 * x2 - y2 * y2;
      if (t2 >= 0) {
        t2 *= t2;
        n2 = t2 * t2 * dot(i + 1, j + 1, x2, y2);
      }

      // 70 brings the raw sum into approximately [-1, 1].
      return 70 * (n0 + n1 + n2);
    },
  };
}

/** Fractal Brownian motion: several octaves of noise, added together. */
export function fbm(noise: Noise2D, x: number, y: number, octaves = 4): number {
  let sum = 0;
  let amplitude = 0.5;
  let frequency = 1;
  let normaliser = 0;
  for (let octave = 0; octave < octaves; octave++) {
    sum += amplitude * noise.sample(x * frequency, y * frequency);
    normaliser += amplitude;
    frequency *= 2;
    amplitude *= 0.5;
  }
  return normaliser === 0 ? 0 : sum / normaliser;
}
