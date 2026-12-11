import { stream } from '../engine/prng';
import { clamp } from '../engine/math';
import { getPalette } from '../engine/palettes';
import type { Artwork, CompositionSettings, Rect, RectMark } from '../types';

/**
 * Composition — balanced rectangular subdivision.
 *
 * Start with one rectangle. Repeatedly split the largest ones, preferring
 * the long side, until there are enough cells. Then paint most of them the
 * paper colour and a few of them accents. Gaps are not extra shapes: each
 * cell is inset, and the ink background shows through as the line.
 */

function canSplit(rect: Rect, min: number): boolean {
  return rect.w >= min * 2 || rect.h >= min * 2;
}

function pickWeighted(rects: Rect[], indexes: number[], rng: ReturnType<typeof stream>): number {
  let total = 0;
  for (const index of indexes) total += (rects[index]?.w ?? 0) * (rects[index]?.h ?? 0);
  let cursor = rng.next() * total;
  for (const index of indexes) {
    cursor -= (rects[index]?.w ?? 0) * (rects[index]?.h ?? 0);
    if (cursor <= 0) return index;
  }
  return indexes[indexes.length - 1] ?? 0;
}

function splitRect(rect: Rect, irregular: number, min: number, rng: ReturnType<typeof stream>): [Rect, Rect] {
  const canVertical = rect.w >= min * 2;
  const canHorizontal = rect.h >= min * 2;
  const vertical =
    canVertical && canHorizontal
      ? rect.w >= rect.h
        ? rng.next() < 0.82
        : rng.next() < 0.18
      : canVertical;

  const spread = 0.08 + (irregular / 100) * 0.26;
  const ratio = clamp(0.5 + (rng.next() - 0.5) * 2 * spread, 0.34, 0.66);

  if (vertical) {
    const leftWidth = rect.w * ratio;
    return [
      { x: rect.x, y: rect.y, w: leftWidth, h: rect.h },
      { x: rect.x + leftWidth, y: rect.y, w: rect.w - leftWidth, h: rect.h },
    ];
  }

  const topHeight = rect.h * ratio;
  return [
    { x: rect.x, y: rect.y, w: rect.w, h: topHeight },
    { x: rect.x, y: rect.y + topHeight, w: rect.w, h: rect.h - topHeight },
  ];
}

export function layoutComposition(settings: CompositionSettings, seed = settings.seed): Rect[] {
  const gutter = settings.gap / 100;
  const min = settings.minCell / 100;
  const root: Rect = {
    x: gutter / 2,
    y: gutter / 2,
    w: 1 - gutter,
    h: 1 - gutter,
  };
  const rects: Rect[] = [root];
  const rng = stream(seed, 'composition-layout');
  const target = Math.round(settings.cells);
  let guard = 0;

  while (rects.length < target && guard++ < target * 8) {
    const candidates: number[] = [];
    for (let index = 0; index < rects.length; index++) {
      const rect = rects[index];
      if (rect && canSplit(rect, min)) candidates.push(index);
    }
    if (candidates.length === 0) break;
    const chosen = pickWeighted(rects, candidates, rng);
    const rect = rects[chosen];
    if (!rect) break;
    const [first, second] = splitRect(rect, settings.irregular, min, rng);
    rects.splice(chosen, 1, first, second);
  }

  return rects;
}

function sharesEdge(a: Rect, b: Rect): boolean {
  const verticalTouch = Math.abs(a.x + a.w - b.x) < 1e-8 || Math.abs(b.x + b.w - a.x) < 1e-8;
  const horizontalOverlap = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 1e-6;
  const horizontalTouch = Math.abs(a.y + a.h - b.y) < 1e-8 || Math.abs(b.y + b.h - a.y) < 1e-8;
  const verticalOverlap = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 1e-6;
  return (verticalTouch && horizontalOverlap) || (horizontalTouch && verticalOverlap);
}

export function generateComposition(settings: CompositionSettings): Artwork {
  const palette = getPalette(settings.palette);
  const layout = layoutComposition(settings);
  const rng = stream(settings.seed, 'composition-color');
  const gutter = settings.gap / 100;
  const accentChance = settings.color / 100;
  const accents = [...palette.colors, palette.ink];
  const colors = layout.map(() => palette.paper);

  for (let index = 0; index < layout.length; index++) {
    if (!rng.chance(accentChance)) continue;
    let color = rng.pick(accents);
    const rect = layout[index];
    if (!rect) continue;
    for (let other = 0; other < index; other++) {
      const neighbour = layout[other];
      if (neighbour && colors[other] === color && sharesEdge(rect, neighbour)) {
        color = rng.pick(accents);
        break;
      }
    }
    colors[index] = color;
  }

  const marks: RectMark[] = [];
  for (let index = 0; index < layout.length; index++) {
    const rect = layout[index];
    if (!rect || rect.w <= gutter + 0.002 || rect.h <= gutter + 0.002) continue;
    marks.push({
      kind: 'rect',
      x: rect.x + gutter / 2,
      y: rect.y + gutter / 2,
      w: rect.w - gutter,
      h: rect.h - gutter,
      color: colors[index] ?? palette.paper,
    });
  }

  return {
    background: palette.ink,
    marks,
    summary: `${marks.length} blocks`,
  };
}
