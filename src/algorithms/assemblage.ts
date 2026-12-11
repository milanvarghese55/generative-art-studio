import { stream } from '../engine/prng';
import type { Rng } from '../engine/prng';
import { getPalette } from '../engine/palettes';
import type { Artwork, AssemblageSettings, Circle, DiscMark, Mark, RingMark } from '../types';

/**
 * Assemblage — circle packing by rejection sampling.
 *
 * Propose a circle, and keep it only if it sits fully inside the margin and
 * does not overlap a circle already placed. Large circles are placed first
 * so the small ones can fill the gaps. The loop always stops: each circle
 * gets a fixed number of attempts, then we move on.
 */

export function placeCircles(settings: AssemblageSettings, rng: Rng): Circle[] {
  const maxRadius = settings.largest / 100;
  const minRadius = Math.min(settings.smallest / 100, maxRadius);
  const gap = settings.spacing / 100;
  const margin = settings.margin / 100;
  const radii: number[] = [];

  for (let index = 0; index < Math.round(settings.count); index++) {
    const t = rng.next();
    radii.push(minRadius + (maxRadius - minRadius) * t * t);
  }
  radii.sort((a, b) => b - a);

  const placed: Circle[] = [];
  for (const radius of radii) {
    if (radius <= 0 || margin + radius >= 0.5) continue;
    for (let attempt = 0; attempt < 48; attempt++) {
      const x = rng.range(margin + radius, 1 - margin - radius);
      const y = rng.range(margin + radius, 1 - margin - radius);
      let overlaps = false;
      for (const other of placed) {
        const dx = other.x - x;
        const dy = other.y - y;
        const minDistance = other.r + radius + gap;
        if (dx * dx + dy * dy < minDistance * minDistance) {
          overlaps = true;
          break;
        }
      }
      if (!overlaps) {
        placed.push({ x, y, r: radius });
        break;
      }
    }
  }

  return placed;
}

export function generateAssemblage(settings: AssemblageSettings): Artwork {
  const palette = getPalette(settings.palette);
  const circles = placeCircles(settings, stream(settings.seed, 'assemblage'));
  const colorRng = stream(settings.seed, 'assemblage-color');
  const marks: Mark[] = [];
  const style = Math.round(settings.style);

  for (const circle of circles) {
    const color = colorRng.pick(palette.colors);
    const halo = Math.max(1, circle.r * 1000 * 0.035);

    if (style === 2) {
      const ring: RingMark = {
        kind: 'ring',
        x: circle.x,
        y: circle.y,
        r: circle.r,
        color,
        width: Math.max(1.4, circle.r * 1000 * 0.055),
      };
      marks.push(ring);
      continue;
    }

    const disc: DiscMark = { kind: 'disc', x: circle.x, y: circle.y, r: circle.r, color };
    marks.push(disc);
    marks.push({
      kind: 'ring',
      x: circle.x,
      y: circle.y,
      r: circle.r,
      color: palette.background,
      width: halo,
    });

    if (style === 1) {
      for (const fraction of [0.68, 0.4]) {
        marks.push({
          kind: 'ring',
          x: circle.x,
          y: circle.y,
          r: circle.r * fraction,
          color: palette.background,
          width: Math.max(1.2, halo * 0.85),
        });
      }
    }
  }

  return {
    background: palette.background,
    marks,
    summary: `${circles.length} circles`,
  };
}
