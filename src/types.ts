export type AlgorithmId = 'current' | 'composition' | 'assemblage' | 'mosaic';

export type PaletteId = 'riso' | 'primary' | 'tide' | 'porcelain' | 'midnight' | 'grove';

export interface Point {
  x: number;
  y: number;
}

interface BaseSettings {
  seed: string;
  palette: PaletteId;
}

/** Long ink paths that follow a noise field. */
export interface CurrentSettings extends BaseSettings {
  algorithm: 'current';
  /** Noise frequency across the canvas. */
  scale: number;
  /** How many paths to attempt. */
  paths: number;
  /** Maximum steps along each path. */
  length: number;
  /** Stroke width in reference pixels on a 1000px canvas. */
  weight: number;
  /** How sharply the field is allowed to turn. */
  curl: number;
  /** 1, 2, or 4 mirrored copies. */
  symmetry: number;
}

/** Recursive rectangular subdivision, Mondrian-like. */
export interface CompositionSettings extends BaseSettings {
  algorithm: 'composition';
  /** Smallest cell, as a percent of the canvas. */
  minCell: number;
  /** Target number of rectangles. */
  cells: number;
  /** How far splits may wander from the centre, 0–100. */
  irregular: number;
  /** Gap between cells, as a percent of the canvas. */
  gap: number;
  /** Chance a cell is an accent colour, 0–100. */
  color: number;
}

/** Non-overlapping circles. */
export interface AssemblageSettings extends BaseSettings {
  algorithm: 'assemblage';
  /** Largest radius, as a percent of the canvas. */
  largest: number;
  /** How many circles to try to place. */
  count: number;
  /** Smallest radius, as a percent of the canvas. */
  smallest: number;
  /** Extra gap between circles, as a percent of the canvas. */
  spacing: number;
  /** 0 solid, 1 grooved, 2 outline. */
  style: number;
  /** Empty margin, as a percent of the canvas. */
  margin: number;
}

/** Quarter-circle Truchet tiles. */
export interface MosaicSettings extends BaseSettings {
  algorithm: 'mosaic';
  /** Tiles along each side. */
  grid: number;
  /** Band width in reference pixels on a 1000px canvas. */
  band: number;
  /** Accent stripe width as a percent of the band. */
  stripe: number;
  /** Chance a tile gets an accent stripe, 0–100. */
  accent: number;
  /** 0 scattered rotations, 1 noise-clustered rotations. */
  layout: number;
}

export type Settings =
  | CurrentSettings
  | CompositionSettings
  | AssemblageSettings
  | MosaicSettings;

export interface ChoiceOption {
  value: number;
  label: string;
}

export interface ControlSpec {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  /** Digits after the decimal point when printing a range value. */
  decimals: number;
  options?: ChoiceOption[];
}

/** x, y, w, h, r, cx, cy are fractions of the canvas side. width is reference px at 1000px. */
export interface StrokeMark {
  kind: 'stroke';
  points: Point[];
  color: string;
  width: number;
  alpha: number;
}

export interface RectMark {
  kind: 'rect';
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
}

export interface DiscMark {
  kind: 'disc';
  x: number;
  y: number;
  r: number;
  color: string;
}

export interface RingMark {
  kind: 'ring';
  x: number;
  y: number;
  r: number;
  color: string;
  width: number;
}

export interface ArcMark {
  kind: 'arc';
  cx: number;
  cy: number;
  r: number;
  a0: number;
  a1: number;
  color: string;
  width: number;
}

export type Mark = StrokeMark | RectMark | DiscMark | RingMark | ArcMark;

export interface Artwork {
  background: string;
  marks: Mark[];
  summary: string;
}

export interface Palette {
  id: PaletteId;
  name: string;
  background: string;
  paper: string;
  ink: string;
  colors: string[];
}

export interface Circle {
  x: number;
  y: number;
  r: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
