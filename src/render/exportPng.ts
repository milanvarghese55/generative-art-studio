import type { Artwork } from '../types';
import { paintMark } from './paint';

/**
 * Paint the finished picture at print size, then download a PNG.
 * The geometry already exists; this only draws it, a batch at a time,
 * so a 4096px export does not freeze the page.
 */
export async function exportPng(art: Artwork, pixels: number, filename: string): Promise<void> {
  const canvas = document.createElement('canvas');
  canvas.width = pixels;
  canvas.height = pixels;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('Canvas is not available');

  ctx.fillStyle = art.background;
  ctx.fillRect(0, 0, pixels, pixels);

  const batch = 300;
  for (let index = 0; index < art.marks.length; index += batch) {
    const end = Math.min(art.marks.length, index + batch);
    for (let markIndex = index; markIndex < end; markIndex++) {
      const mark = art.marks[markIndex];
      if (mark) paintMark(ctx, mark, pixels);
    }
    if (end < art.marks.length) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }

  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((result) => resolve(result), 'image/png');
  });
  if (!blob) throw new Error('Could not encode PNG');

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
