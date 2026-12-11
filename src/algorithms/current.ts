import { fbm, createNoise } from '../engine/noise';
import { hashString, stream } from '../engine/prng';
import { clamp, lerpAngle } from '../engine/math';
import { getPalette } from '../engine/palettes';
import type { Artwork, CurrentSettings, Point, StrokeMark } from '../types';

/**
 * Current — a flow field.
 *
 * Simplex noise gives every point on the canvas an angle, like wind. Each
 * path walks a short step in that direction, over and over. An occupancy
 * grid stops a path when it would draw on top of one that is already there,
 * so the lines stay separated instead of turning into a scribble.
 */

function mirrors(point: Point, symmetry: number): Point[] {
  if (symmetry >= 4) {
    return [
      point,
      { x: 1 - point.x, y: point.y },
      { x: point.x, y: 1 - point.y },
      { x: 1 - point.x, y: 1 - point.y },
    ];
  }
  if (symmetry >= 2) {
    return [point, { x: 1 - point.x, y: point.y }];
  }
  return [point];
}

function cellIndex(point: Point, gridSize: number): number {
  const column = Math.floor(point.x * gridSize);
  const row = Math.floor(point.y * gridSize);
  if (column < 0 || row < 0 || column >= gridSize || row >= gridSize) return -1;
  return row * gridSize + column;
}

/** Cells occupied by the path's current sample. Staying in one is not a collision. */
function claimCells(grid: Uint8Array, gridSize: number, copies: Point[], already: Set<number>): boolean {
  const keys: number[] = [];
  for (const copy of copies) {
    const index = cellIndex(copy, gridSize);
    if (index < 0) return false;
    keys.push(index);
  }
  for (const key of keys) {
    if (already.has(key)) continue;
    if (grid[key] === 1) return false;
  }
  already.clear();
  for (const key of keys) {
    grid[key] = 1;
    already.add(key);
  }
  return true;
}

function spawnPoints(count: number, symmetry: number, rng: ReturnType<typeof stream>): Point[] {
  const xMin = 0.04;
  const yMin = 0.04;
  const xMax = symmetry >= 2 ? 0.46 : 0.96;
  const yMax = symmetry >= 4 ? 0.46 : 0.96;
  const width = xMax - xMin;
  const height = yMax - yMin;
  const columns = Math.max(1, Math.ceil(Math.sqrt(count * (width / height))));
  const rows = Math.max(1, Math.ceil(count / columns));
  const points: Point[] = [];

  for (let row = 0; row < rows && points.length < count; row++) {
    for (let column = 0; column < columns && points.length < count; column++) {
      points.push({
        x: xMin + ((column + 0.18 + rng.next() * 0.64) / columns) * width,
        y: yMin + ((row + 0.18 + rng.next() * 0.64) / rows) * height,
      });
    }
  }

  for (let i = points.length - 1; i > 0; i--) {
    const j = rng.nextInt(i + 1);
    const tmp = points[i];
    points[i] = points[j] ?? tmp;
    points[j] = tmp;
  }
  return points;
}

export function generateCurrent(settings: CurrentSettings): Artwork {
  const palette = getPalette(settings.palette);
  const noise = createNoise(hashString(`flow-noise\n${settings.seed}`));
  const rng = stream(settings.seed, 'flow-paths');
  const symmetry = settings.symmetry >= 4 ? 4 : settings.symmetry >= 2 ? 2 : 1;
  // One grid cell is a few stroke-widths across: close enough to feel drawn,
  // far enough that paths stop before they pile up.
  const spacing = Math.max(0.0048, (settings.weight * 2.1) / 1000);
  const gridSize = clamp(Math.round(1 / spacing), 80, 190);
  const grid = new Uint8Array(gridSize * gridSize);
  const stepLength = 0.0105 / Math.sqrt(settings.scale);
  const starts = spawnPoints(Math.round(settings.paths), symmetry, rng);
  const marks: StrokeMark[] = [];

  for (const start of starts) {
    const points: Point[] = [];
    let x = start.x;
    let y = start.y;
    let angle = fbm(noise, x * settings.scale, y * settings.scale) * Math.PI * settings.curl + 0.55;
    const width = settings.weight * (0.72 + rng.next() * 0.5);
    const alpha = 0.82 + rng.next() * 0.16;
    const region = fbm(noise, x * settings.scale * 0.45 + 40, y * settings.scale * 0.45 + 40, 2);
    const colorIndex = clamp(
      Math.floor(((region + 1) / 2) * palette.colors.length),
      0,
      palette.colors.length - 1,
    );
    const color = palette.colors[colorIndex] ?? palette.ink;
    const owned = new Set<number>();

    for (let step = 0; step < settings.length; step++) {
      if (!claimCells(grid, gridSize, mirrors({ x, y }, symmetry), owned)) break;
      points.push({ x, y });

      const target =
        fbm(noise, x * settings.scale, y * settings.scale) * Math.PI * settings.curl + 0.55;
      // Ease toward the new angle so the line follows the field without twitching.
      angle = lerpAngle(angle, target, 0.28);
      x += Math.cos(angle) * stepLength;
      y += Math.sin(angle) * stepLength;
    }

    if (points.length < 16) continue;

    const drawPoints =
      symmetry === 1
        ? [points]
        : mirrors({ x: 0, y: 0 }, symmetry).map((_, copyIndex) =>
            points.map((point) => mirrors(point, symmetry)[copyIndex] ?? point),
          );

    for (const copy of drawPoints) {
      marks.push({ kind: 'stroke', points: copy, color, width, alpha });
    }
  }

  return {
    background: palette.background,
    marks,
    summary: `${marks.length} paths`,
  };
}
