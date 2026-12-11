import { hashString } from './prng';
import type { Artwork, Mark } from '../types';

function round(value: number): string {
  return (Math.round(value * 10000) / 10000).toFixed(4);
}

function markParts(mark: Mark): string[] {
  switch (mark.kind) {
    case 'stroke':
      return [
        'stroke',
        mark.color,
        round(mark.width),
        round(mark.alpha),
        ...mark.points.flatMap((point) => [round(point.x), round(point.y)]),
      ];
    case 'rect':
      return ['rect', mark.color, round(mark.x), round(mark.y), round(mark.w), round(mark.h)];
    case 'disc':
      return ['disc', mark.color, round(mark.x), round(mark.y), round(mark.r)];
    case 'ring':
      return ['ring', mark.color, round(mark.x), round(mark.y), round(mark.r), round(mark.width)];
    case 'arc':
      return [
        'arc',
        mark.color,
        round(mark.cx),
        round(mark.cy),
        round(mark.r),
        round(mark.a0),
        round(mark.a1),
        round(mark.width),
      ];
  }
}

/** Stable hash of an artwork, used to lock a picture against accidental changes. */
export function fingerprint(art: Artwork): string {
  const parts = [art.background, art.summary];
  for (const mark of art.marks) parts.push(...markParts(mark));
  return hashString(parts.join('|')).toString(16).padStart(8, '0');
}
