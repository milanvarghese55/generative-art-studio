import { createNoise } from '../engine/noise';
import { hashString, stream } from '../engine/prng';
import { clamp } from '../engine/math';
import { getPalette } from '../engine/palettes';
import type { ArcMark, Artwork, MosaicSettings } from '../types';

/**
 * Mosaic — quarter-circle Truchet tiles.
 *
 * Every tile draws two quarter-circles in opposite corners. They meet the
 * next tile at the midpoint of the shared edge, so the strokes join into
 * loops and full circles. There are only two distinct tiles. "Clustered"
 * picks the tile from low-frequency noise, which makes big sweeping regions
 * instead of a coin-flip at every cell.
 *
 * Canvas angles: 0 is east, and the angle increases clockwise because y
 * points down. A quarter-turn (π/2) is the short arc we want.
 */

interface CornerArc {
  /** Corner of the cell, in units of the cell. */
  ox: number;
  oy: number;
  a0: number;
  a1: number;
}

const TILES: readonly (readonly CornerArc[])[] = [
  [
    { ox: 0, oy: 0, a0: 0, a1: Math.PI / 2 },
    { ox: 1, oy: 1, a0: Math.PI, a1: Math.PI * 1.5 },
  ],
  [
    { ox: 1, oy: 0, a0: Math.PI / 2, a1: Math.PI },
    { ox: 0, oy: 1, a0: Math.PI * 1.5, a1: Math.PI * 2 },
  ],
];

export function tileArcs(column: number, row: number, grid: number, type: number, color: string, width: number): ArcMark[] {
  const cell = 1 / grid;
  const radius = cell / 2;
  const tile = TILES[type & 1] ?? TILES[0];
  return tile.map((corner) => ({
    kind: 'arc' as const,
    cx: (column + corner.ox) * cell,
    cy: (row + corner.oy) * cell,
    r: radius,
    a0: corner.a0,
    a1: corner.a1,
    color,
    width,
  }));
}

export function generateMosaic(settings: MosaicSettings): Artwork {
  const palette = getPalette(settings.palette);
  const grid = clamp(Math.round(settings.grid), 2, 48);
  const noise = createNoise(hashString(`mosaic-noise\n${settings.seed}`));
  const rng = stream(settings.seed, 'mosaic');
  const cellPx = 1000 / grid;
  const band = Math.min(settings.band, cellPx * 0.46);
  const stripeWidth = band * clamp(settings.stripe / 100, 0.08, 0.8);
  const accentChance = settings.accent / 100;
  const clustered = Math.round(settings.layout) === 1;
  const marks: ArcMark[] = [];

  for (let row = 0; row < grid; row++) {
    for (let column = 0; column < grid; column++) {
      const type = clustered
        ? noise.sample(column * 0.42, row * 0.42) > 0
          ? 0
          : 1
        : rng.chance(0.5)
          ? 0
          : 1;
      marks.push(...tileArcs(column, row, grid, type, palette.ink, band));

      const accentHere = clustered
        ? noise.sample(column * 0.42 + 30, row * 0.42 + 30) > 1 - accentChance * 2
        : rng.chance(accentChance);
      if (!accentHere) continue;
      const accent = rng.pick(palette.colors);
      marks.push(...tileArcs(column, row, grid, type, accent, stripeWidth));
    }
  }

  return {
    background: palette.background,
    marks,
    summary: `${grid * grid} tiles`,
  };
}
