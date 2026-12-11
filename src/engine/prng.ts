/**
 * Seeded random numbers for artwork.
 *
 * The generator is mulberry32: a tiny non-cryptographic PRNG. The same 32-bit
 * seed always yields the same sequence. State is masked back to 32 bits on
 * every step so a long picture (tens of thousands of calls) stays exact.
 *
 * Unlike the platform's unseeded random source, this sequence can be replayed.
 * It is not a cryptographic generator. It only has to be fast and repeatable.
 */

export interface Rng {
  /** Next float in [0, 1). */
  next(): number;
  /** Integer in [0, max). */
  nextInt(max: number): number;
  range(min: number, max: number): number;
  chance(probability: number): boolean;
  pick<T>(items: readonly T[]): T;
}

/** FNV-1a, 32-bit. Turns an arbitrary seed string into a generator seed. */
export function hashString(value: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function createRng(seed: number): Rng {
  let state = seed >>> 0;

  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  return {
    next,
    nextInt(max: number): number {
      return Math.floor(next() * max);
    },
    range(min: number, max: number): number {
      return min + (max - min) * next();
    },
    chance(probability: number): boolean {
      return next() < probability;
    },
    pick<T>(items: readonly T[]): T {
      return items[Math.floor(next() * items.length)] as T;
    },
  };
}

/**
 * Independent stream for one subsystem. Adding a random call inside "paths"
 * does not reshuffle "noise", because they never share a sequence.
 */
export function stream(seed: string, channel: string): Rng {
  return createRng(hashString(`${channel}\n${seed}`));
}

const SEED_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';

/** A new seed for the Randomise button. Uses the Web Crypto API, not the unseeded platform generator. */
export function randomSeed(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  let seed = '';
  for (const byte of bytes) {
    seed += SEED_ALPHABET[byte % SEED_ALPHABET.length];
  }
  return seed;
}
