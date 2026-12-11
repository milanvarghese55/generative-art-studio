import { getAlgorithm, isAlgorithmId } from '../algorithms/registry';
import { isPaletteId } from './palettes';
import type { AlgorithmId, ControlSpec, Settings } from '../types';

/**
 * The address bar is the save file.
 *
 * Every control is written as a query parameter. Opening the link rebuilds
 * the same settings, and the seeded generators then rebuild the same picture.
 * Unknown or broken values fall back to that algorithm's defaults.
 */

const DEFAULT_ALGORITHM: AlgorithmId = 'current';

export function sanitizeSeed(input: string): string {
  return input.trim().slice(0, 32).replace(/[^a-zA-Z0-9_-]/g, '');
}

export function formatControlValue(control: ControlSpec, value: number): string {
  if (control.options) {
    const match = control.options.find((option) => option.value === value);
    if (match) return match.label;
  }
  return value.toFixed(control.decimals);
}

export function clampControl(control: ControlSpec, value: number): number {
  if (!Number.isFinite(value)) return control.min;
  if (control.options && control.options.length > 0) {
    let best = control.options[0]?.value ?? control.min;
    let bestDistance = Infinity;
    for (const option of control.options) {
      const distance = Math.abs(option.value - value);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = option.value;
      }
    }
    return best;
  }
  const clamped = Math.min(control.max, Math.max(control.min, value));
  const steps = Math.round((clamped - control.min) / control.step);
  const snapped = control.min + steps * control.step;
  const factor = 10 ** control.decimals;
  return Math.round(Math.min(control.max, Math.max(control.min, snapped)) * factor) / factor;
}

function formatNumber(value: number): string {
  return String(Math.round(value * 1000) / 1000);
}

export function encodeSettings(settings: Settings): string {
  const algorithm = getAlgorithm(settings.algorithm);
  const params = new URLSearchParams();
  params.set('algo', settings.algorithm);
  params.set('seed', settings.seed);
  params.set('palette', settings.palette);
  const bag = settings as unknown as Record<string, unknown>;
  for (const control of algorithm.controls) {
    const value = bag[control.key];
    if (typeof value === 'number') params.set(control.key, formatNumber(value));
  }
  return `?${params.toString()}`;
}

export function withNumber(settings: Settings, key: string, value: number): Settings {
  return { ...settings, [key]: value };
}

export function readNumber(settings: Settings, key: string): number {
  const value = (settings as unknown as Record<string, unknown>)[key];
  return typeof value === 'number' ? value : 0;
}

export function decodeSettings(search: string): Settings {
  const query = search.startsWith('?') ? search.slice(1) : search;
  const params = new URLSearchParams(query);
  const requested = params.get('algo') ?? '';
  const algorithmId = isAlgorithmId(requested) ? requested : DEFAULT_ALGORITHM;
  const algorithm = getAlgorithm(algorithmId);
  const settings: Settings = { ...algorithm.defaults };

  const seed = params.get('seed');
  if (seed !== null) {
    const clean = sanitizeSeed(seed);
    if (clean) settings.seed = clean;
  }

  const palette = params.get('palette');
  if (palette && isPaletteId(palette)) settings.palette = palette;

  const bag = settings as unknown as Record<string, number>;
  for (const control of algorithm.controls) {
    const raw = params.get(control.key);
    if (raw === null || raw.trim() === '') continue;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) continue;
    bag[control.key] = clampControl(control, parsed);
  }

  return settings;
}
