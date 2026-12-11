import { generateAssemblage } from './assemblage';
import { generateComposition } from './composition';
import { generateCurrent } from './current';
import { generateMosaic } from './mosaic';
import type { AlgorithmId, Artwork, ControlSpec, Settings } from '../types';

export interface Algorithm {
  id: AlgorithmId;
  name: string;
  index: string;
  blurb: string;
  defaults: Settings;
  controls: ControlSpec[];
  generate: (settings: Settings) => Artwork;
}

const CURRENT_CONTROLS: ControlSpec[] = [
  { key: 'scale', label: 'Scale', min: 1.2, max: 7, step: 0.1, decimals: 1 },
  { key: 'paths', label: 'Paths', min: 120, max: 1400, step: 10, decimals: 0 },
  { key: 'length', label: 'Length', min: 40, max: 260, step: 5, decimals: 0 },
  { key: 'weight', label: 'Weight', min: 0.8, max: 3.6, step: 0.1, decimals: 1 },
  { key: 'curl', label: 'Curl', min: 0.8, max: 3.2, step: 0.1, decimals: 1 },
  {
    key: 'symmetry',
    label: 'Symmetry',
    min: 1,
    max: 4,
    step: 1,
    decimals: 0,
    options: [
      { value: 1, label: '1×' },
      { value: 2, label: '2×' },
      { value: 4, label: '4×' },
    ],
  },
];

const COMPOSITION_CONTROLS: ControlSpec[] = [
  { key: 'minCell', label: 'Min cell %', min: 6, max: 20, step: 1, decimals: 0 },
  { key: 'cells', label: 'Cells', min: 8, max: 56, step: 1, decimals: 0 },
  { key: 'irregular', label: 'Irregular %', min: 0, max: 100, step: 1, decimals: 0 },
  { key: 'gap', label: 'Gap %', min: 0.4, max: 2.4, step: 0.1, decimals: 1 },
  { key: 'color', label: 'Colour %', min: 0, max: 80, step: 1, decimals: 0 },
];

const ASSEMBLAGE_CONTROLS: ControlSpec[] = [
  { key: 'largest', label: 'Largest %', min: 4, max: 16, step: 0.5, decimals: 1 },
  { key: 'count', label: 'Circles', min: 30, max: 220, step: 1, decimals: 0 },
  { key: 'smallest', label: 'Smallest %', min: 0.6, max: 3.5, step: 0.1, decimals: 1 },
  { key: 'spacing', label: 'Spacing %', min: 0, max: 1.6, step: 0.1, decimals: 1 },
  {
    key: 'style',
    label: 'Style',
    min: 0,
    max: 2,
    step: 1,
    decimals: 0,
    options: [
      { value: 0, label: 'Solid' },
      { value: 1, label: 'Grooved' },
      { value: 2, label: 'Outline' },
    ],
  },
  { key: 'margin', label: 'Margin %', min: 0, max: 10, step: 1, decimals: 0 },
];

const MOSAIC_CONTROLS: ControlSpec[] = [
  { key: 'grid', label: 'Grid', min: 4, max: 18, step: 1, decimals: 0 },
  { key: 'band', label: 'Band', min: 4, max: 36, step: 1, decimals: 0 },
  { key: 'stripe', label: 'Stripe %', min: 12, max: 70, step: 1, decimals: 0 },
  { key: 'accent', label: 'Accent %', min: 0, max: 80, step: 1, decimals: 0 },
  {
    key: 'layout',
    label: 'Layout',
    min: 0,
    max: 1,
    step: 1,
    decimals: 0,
    options: [
      { value: 0, label: 'Scattered' },
      { value: 1, label: 'Clustered' },
    ],
  },
];

export const ALGORITHMS: readonly Algorithm[] = [
  {
    id: 'current',
    name: 'Current',
    index: '01',
    blurb: 'Wind-drawn lines',
    defaults: {
      algorithm: 'current',
      seed: 'maynooth',
      palette: 'riso',
      scale: 2.6,
      paths: 520,
      length: 180,
      weight: 1.6,
      curl: 1.4,
      symmetry: 1,
    },
    controls: CURRENT_CONTROLS,
    generate: (settings) => {
      if (settings.algorithm !== 'current') throw new Error('Expected Current settings');
      return generateCurrent(settings);
    },
  },
  {
    id: 'composition',
    name: 'Composition',
    index: '02',
    blurb: 'Divided blocks',
    defaults: {
      algorithm: 'composition',
      seed: 'maynooth',
      palette: 'primary',
      minCell: 10,
      cells: 24,
      irregular: 28,
      gap: 1.1,
      color: 34,
    },
    controls: COMPOSITION_CONTROLS,
    generate: (settings) => {
      if (settings.algorithm !== 'composition') throw new Error('Expected Composition settings');
      return generateComposition(settings);
    },
  },
  {
    id: 'assemblage',
    name: 'Assemblage',
    index: '03',
    blurb: 'Settled circles',
    defaults: {
      algorithm: 'assemblage',
      seed: 'maynooth',
      palette: 'tide',
      largest: 8,
      count: 96,
      smallest: 1.1,
      spacing: 0.4,
      style: 0,
      margin: 4,
    },
    controls: ASSEMBLAGE_CONTROLS,
    generate: (settings) => {
      if (settings.algorithm !== 'assemblage') throw new Error('Expected Assemblage settings');
      return generateAssemblage(settings);
    },
  },
  {
    id: 'mosaic',
    name: 'Mosaic',
    index: '04',
    blurb: 'Joined arcs',
    defaults: {
      algorithm: 'mosaic',
      seed: 'maynooth',
      palette: 'porcelain',
      grid: 9,
      band: 16,
      stripe: 28,
      accent: 36,
      layout: 1,
    },
    controls: MOSAIC_CONTROLS,
    generate: (settings) => {
      if (settings.algorithm !== 'mosaic') throw new Error('Expected Mosaic settings');
      return generateMosaic(settings);
    },
  },
];

const BY_ID = new Map(ALGORITHMS.map((algorithm) => [algorithm.id, algorithm]));

export function isAlgorithmId(value: string): value is AlgorithmId {
  return BY_ID.has(value as AlgorithmId);
}

export function getAlgorithm(id: AlgorithmId): Algorithm {
  const algorithm = BY_ID.get(id);
  if (!algorithm) throw new Error(`Unknown algorithm ${id}`);
  return algorithm;
}

export function generateArtwork(settings: Settings): Artwork {
  switch (settings.algorithm) {
    case 'current':
      return generateCurrent(settings);
    case 'composition':
      return generateComposition(settings);
    case 'assemblage':
      return generateAssemblage(settings);
    case 'mosaic':
      return generateMosaic(settings);
    default: {
      const exhaustive: never = settings;
      return exhaustive;
    }
  }
}
