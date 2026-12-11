import type { Artwork, Mark } from '../types';

function referenceWidth(width: number, size: number): number {
  return Math.max(0.5, (width * size) / 1000);
}

export function paintMark(ctx: CanvasRenderingContext2D, mark: Mark, size: number): void {
  ctx.globalAlpha = 1;
  ctx.lineJoin = 'round';

  switch (mark.kind) {
    case 'stroke': {
      if (mark.points.length < 2) return;
      ctx.globalAlpha = mark.alpha;
      ctx.strokeStyle = mark.color;
      ctx.lineWidth = referenceWidth(mark.width, size);
      ctx.lineCap = 'round';
      ctx.beginPath();
      const first = mark.points[0];
      if (!first) return;
      ctx.moveTo(first.x * size, first.y * size);
      for (let index = 1; index < mark.points.length; index++) {
        const point = mark.points[index];
        if (point) ctx.lineTo(point.x * size, point.y * size);
      }
      ctx.stroke();
      break;
    }
    case 'rect':
      ctx.fillStyle = mark.color;
      ctx.fillRect(mark.x * size, mark.y * size, mark.w * size, mark.h * size);
      break;
    case 'disc':
      ctx.fillStyle = mark.color;
      ctx.beginPath();
      ctx.arc(mark.x * size, mark.y * size, mark.r * size, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'ring':
      ctx.strokeStyle = mark.color;
      ctx.lineWidth = referenceWidth(mark.width, size);
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.arc(mark.x * size, mark.y * size, mark.r * size, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case 'arc':
      ctx.strokeStyle = mark.color;
      ctx.lineWidth = referenceWidth(mark.width, size);
      // Round caps overlap the neighbouring tile and hide the join.
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(mark.cx * size, mark.cy * size, mark.r * size, mark.a0, mark.a1);
      ctx.stroke();
      break;
  }

  ctx.globalAlpha = 1;
}

export function paintBackground(ctx: CanvasRenderingContext2D, art: Artwork, size: number): void {
  ctx.globalAlpha = 1;
  ctx.fillStyle = art.background;
  ctx.fillRect(0, 0, size, size);
}

export function paintAll(ctx: CanvasRenderingContext2D, art: Artwork, size: number): void {
  paintBackground(ctx, art, size);
  for (const mark of art.marks) paintMark(ctx, mark, size);
}

export function play(
  ctx: CanvasRenderingContext2D,
  art: Artwork,
  size: number,
  isCurrent: () => boolean,
  onProgress: (fraction: number) => void,
): void {
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (motion.matches || art.marks.length === 0) {
    paintAll(ctx, art, size);
    onProgress(1);
    return;
  }

  paintBackground(ctx, art, size);
  const frames = 72;
  const batch = Math.max(1, Math.ceil(art.marks.length / frames));
  let index = 0;

  const step = (): void => {
    if (!isCurrent()) return;
    const end = Math.min(art.marks.length, index + batch);
    for (; index < end; index++) {
      const mark = art.marks[index];
      if (mark) paintMark(ctx, mark, size);
    }
    const fraction = index / art.marks.length;
    onProgress(fraction);
    if (index < art.marks.length) requestAnimationFrame(step);
  };

  requestAnimationFrame(step);
}
