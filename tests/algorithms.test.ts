import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { placeCircles } from '../src/algorithms/assemblage';
import { layoutComposition } from '../src/algorithms/composition';
import { tileArcs } from '../src/algorithms/mosaic';
import { ALGORITHMS, generateArtwork } from '../src/algorithms/registry';
import { fingerprint } from '../src/engine/fingerprint';
import { stream } from '../src/engine/prng';
import type { ArcMark, AssemblageSettings, CompositionSettings, Settings } from '../src/types';

function walk(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) files.push(...walk(path));
    else files.push(path);
  }
  return files;
}

describe('algorithms', () => {
  it('never calls Math.random in the studio source', () => {
    const files = walk(join(process.cwd(), 'src')).filter((file) => file.endsWith('.ts'));
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      expect(readFileSync(file, 'utf8')).not.toContain('Math.random');
    }
  });

  it('exposes every slider key on that algorithm’s defaults', () => {
    for (const algorithm of ALGORITHMS) {
      const bag = algorithm.defaults as unknown as Record<string, unknown>;
      for (const control of algorithm.controls) {
        expect(typeof bag[control.key]).toBe('number');
        expect(control.min).toBeLessThanOrEqual(control.max);
        expect(control.step).toBeGreaterThan(0);
      }
    }
  });

  it('redraws an identical picture for the same seed and settings', () => {
    for (const algorithm of ALGORITHMS) {
      const settings: Settings = { ...algorithm.defaults, seed: 'studio' };
      const first = algorithm.generate(settings);
      const second = algorithm.generate(settings);
      expect(first.marks.length).toBeGreaterThan(0);
      expect(second).toEqual(first);
      expect(fingerprint(second)).toBe(fingerprint(first));
    }
  });

  it('changes the picture when the seed changes', () => {
    for (const algorithm of ALGORITHMS) {
      const a = algorithm.generate({ ...algorithm.defaults, seed: 'alpha' });
      const b = algorithm.generate({ ...algorithm.defaults, seed: 'bravo' });
      expect(fingerprint(a)).not.toBe(fingerprint(b));
    }
  });

  it('locks Current so a generator change is caught', () => {
    const art = generateArtwork({
      algorithm: 'current',
      seed: 'maynooth',
      palette: 'riso',
      scale: 2.6,
      paths: 80,
      length: 80,
      weight: 1.6,
      curl: 1.4,
      symmetry: 1,
    });
    expect(art.marks.length).toBeGreaterThan(5);
    expect(fingerprint(art)).toBe('9d9fb693');
  });
});

describe('composition layout', () => {
  const settings: CompositionSettings = {
    algorithm: 'composition',
    seed: 'partition',
    palette: 'primary',
    minCell: 8,
    cells: 20,
    irregular: 40,
    gap: 1,
    color: 30,
  };

  it('partitions the frame without gaps or overlaps', () => {
    const rects = layoutComposition(settings);
    const area = rects.reduce((sum, rect) => sum + rect.w * rect.h, 0);
    const inner = 1 - settings.gap / 100;
    expect(area).toBeCloseTo(inner * inner, 6);

    for (let i = 0; i < rects.length; i++) {
      for (let j = i + 1; j < rects.length; j++) {
        const a = rects[i];
        const b = rects[j];
        if (!a || !b) continue;
        const overlaps =
          a.x < b.x + b.w - 1e-8 &&
          b.x < a.x + a.w - 1e-8 &&
          a.y < b.y + b.h - 1e-8 &&
          b.y < a.y + a.h - 1e-8;
        expect(overlaps).toBe(false);
      }
    }
  });
});

describe('circle packing', () => {
  const settings: AssemblageSettings = {
    algorithm: 'assemblage',
    seed: 'packed',
    palette: 'tide',
    largest: 9,
    count: 40,
    smallest: 1.2,
    spacing: 0.5,
    style: 0,
    margin: 3,
  };

  it('keeps circles inside the margin and off each other', () => {
    const circles = placeCircles(settings, stream(settings.seed, 'assemblage'));
    expect(circles.length).toBeGreaterThan(8);
    const margin = settings.margin / 100;
    const gap = settings.spacing / 100;

    for (const circle of circles) {
      expect(circle.x - circle.r).toBeGreaterThanOrEqual(margin - 1e-9);
      expect(circle.y - circle.r).toBeGreaterThanOrEqual(margin - 1e-9);
      expect(circle.x + circle.r).toBeLessThanOrEqual(1 - margin + 1e-9);
      expect(circle.y + circle.r).toBeLessThanOrEqual(1 - margin + 1e-9);
    }

    for (let i = 0; i < circles.length; i++) {
      for (let j = i + 1; j < circles.length; j++) {
        const a = circles[i];
        const b = circles[j];
        if (!a || !b) continue;
        const distance = Math.hypot(a.x - b.x, a.y - b.y);
        expect(distance).toBeGreaterThanOrEqual(a.r + b.r + gap - 1e-6);
      }
    }
  });
});

describe('mosaic tiles', () => {
  function endpoint(arc: ArcMark, angle: number): { x: number; y: number } {
    return {
      x: arc.cx + arc.r * Math.cos(angle),
      y: arc.cy + arc.r * Math.sin(angle),
    };
  }

  it('lands both arcs on the midpoints of the cell edges', () => {
    const grid = 6;
    const cell = 1 / grid;
    for (const type of [0, 1]) {
      for (const column of [0, 3]) {
        for (const row of [1, 4]) {
          const arcs = tileArcs(column, row, grid, type, '#111', 8);
          expect(arcs).toHaveLength(2);
          const points = arcs.flatMap((arc) => [endpoint(arc, arc.a0), endpoint(arc, arc.a1)]);
          const midpoints = [
            { x: (column + 0.5) * cell, y: row * cell },
            { x: (column + 1) * cell, y: (row + 0.5) * cell },
            { x: (column + 0.5) * cell, y: (row + 1) * cell },
            { x: column * cell, y: (row + 0.5) * cell },
          ];
          for (const midpoint of midpoints) {
            const hit = points.some(
              (point) => Math.hypot(point.x - midpoint.x, point.y - midpoint.y) < 1e-9,
            );
            expect(hit).toBe(true);
          }
        }
      }
    }
  });
});
