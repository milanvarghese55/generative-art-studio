import type { Palette, PaletteId } from '../types';

export const PALETTES: readonly Palette[] = [
  {
    id: 'riso',
    name: 'Riso',
    background: '#f3efe4',
    paper: '#f7f4ec',
    ink: '#1b1a17',
    colors: ['#e24e1b', '#1f6f8b', '#e0a825', '#243044', '#c23b62'],
  },
  {
    id: 'primary',
    name: 'Primary',
    background: '#f7f4ef',
    paper: '#f7f4ef',
    ink: '#111111',
    colors: ['#d7261e', '#0c4da2', '#f0c400', '#111111'],
  },
  {
    id: 'tide',
    name: 'Tide',
    background: '#071820',
    paper: '#e6eef0',
    ink: '#062028',
    colors: ['#f2c14e', '#3ca6a6', '#e07a5f', '#d5e6ea', '#f4efe6'],
  },
  {
    id: 'porcelain',
    name: 'Porcelain',
    background: '#f3eee6',
    paper: '#f6f1e8',
    ink: '#1c2830',
    colors: ['#c4492c', '#c8963e', '#3f6f7a', '#1c2830'],
  },
  {
    id: 'midnight',
    name: 'Midnight',
    background: '#14151c',
    paper: '#ece6dc',
    ink: '#0e0f14',
    colors: ['#f0c9a0', '#e07a5f', '#8fbfc9', '#f4efe4', '#e6b3c4'],
  },
  {
    id: 'grove',
    name: 'Grove',
    background: '#f4f1e6',
    paper: '#f7f3ea',
    ink: '#1d2a22',
    colors: ['#1d2a22', '#c4552a', '#6b8f71', '#8c4a3a', '#d7a441'],
  },
];

const BY_ID = new Map(PALETTES.map((palette) => [palette.id, palette]));

export function isPaletteId(value: string): value is PaletteId {
  return BY_ID.has(value as PaletteId);
}

export function getPalette(id: PaletteId): Palette {
  return BY_ID.get(id) ?? PALETTES[0];
}
