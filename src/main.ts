import '@fontsource-variable/fraunces';
import '@fontsource-variable/outfit';
import './style.css';

import { ALGORITHMS, generateArtwork, getAlgorithm, isAlgorithmId } from './algorithms/registry';
import { PALETTES, getPalette } from './engine/palettes';
import { randomSeed } from './engine/prng';
import {
  clampControl,
  decodeSettings,
  encodeSettings,
  formatControlValue,
  readNumber,
  sanitizeSeed,
  withNumber,
} from './engine/urlState';
import { exportPng } from './render/exportPng';
import { paintAll, play } from './render/paint';
import type { AlgorithmId, Artwork, PaletteId, Settings } from './types';

const frame = document.querySelector<HTMLElement>('#frame');
const canvas = document.querySelector<HTMLCanvasElement>('#stage');
const algorithmRoot = document.querySelector<HTMLElement>('#algorithms');
const paletteRoot = document.querySelector<HTMLElement>('#palettes');
const paletteName = document.querySelector<HTMLElement>('#palette-name');
const controlsRoot = document.querySelector<HTMLElement>('#controls');
const seedInput = document.querySelector<HTMLInputElement>('#seed');
const captionTitle = document.querySelector<HTMLElement>('#caption-title');
const captionMeta = document.querySelector<HTMLElement>('#caption-meta');
const status = document.querySelector<HTMLElement>('#status');
const progress = document.querySelector<HTMLElement>('#progress');
const randomiseButton = document.querySelector<HTMLButtonElement>('#randomise');
const shareButton = document.querySelector<HTMLButtonElement>('#share');
const presentButton = document.querySelector<HTMLButtonElement>('#present');
const exportButton = document.querySelector<HTMLButtonElement>('#export');
const exportSize = document.querySelector<HTMLSelectElement>('#export-size');

if (
  !frame ||
  !canvas ||
  !algorithmRoot ||
  !paletteRoot ||
  !paletteName ||
  !controlsRoot ||
  !seedInput ||
  !captionTitle ||
  !captionMeta ||
  !status ||
  !progress ||
  !randomiseButton ||
  !shareButton ||
  !presentButton ||
  !exportButton ||
  !exportSize
) {
  throw new Error('Atelier markup is missing a control');
}

const frameEl: HTMLElement = frame;
const stage: HTMLCanvasElement = canvas;
const algorithmRootEl: HTMLElement = algorithmRoot;
const paletteRootEl: HTMLElement = paletteRoot;
const paletteNameEl: HTMLElement = paletteName;
const controlsRootEl: HTMLElement = controlsRoot;
const seedInputEl: HTMLInputElement = seedInput;
const captionTitleEl: HTMLElement = captionTitle;
const captionMetaEl: HTMLElement = captionMeta;
const statusEl: HTMLElement = status;
const progressEl: HTMLElement = progress;
const presentButtonEl: HTMLButtonElement = presentButton;
const drawing = stage.getContext('2d', { alpha: false });
if (!drawing) throw new Error('Canvas is not available');
const ctx: CanvasRenderingContext2D = drawing;

let state: Settings = decodeSettings(window.location.search);
let art: Artwork | null = null;
let token = 0;
let lastBitmap = 0;
let queued = 0;
let animateQueued = false;
let statusTimer = 0;

function bitmapSize(): number {
  const css = Math.max(1, Math.round(frameEl.clientWidth));
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  return Math.max(1, css * dpr);
}

function applyBitmap(): number {
  const size = bitmapSize();
  if (stage.width !== size || stage.height !== size) {
    stage.width = size;
    stage.height = size;
  }
  return size;
}

function setProgress(fraction: number): void {
  const shown = fraction > 0 && fraction < 1 ? fraction : 0;
  progressEl.style.transform = `scaleX(${shown})`;
}

function flash(message: string, ms = 2400): void {
  statusEl.textContent = message;
  window.clearTimeout(statusTimer);
  statusTimer = window.setTimeout(() => {
    statusEl.textContent = '';
  }, ms);
}

function syncUrl(): void {
  const next = encodeSettings(state);
  if (window.location.search === next) return;
  const url = new URL(window.location.href);
  url.search = next;
  history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
}

function syncCaption(summary: string): void {
  const algorithm = getAlgorithm(state.algorithm);
  const palette = getPalette(state.palette);
  captionTitleEl.textContent = algorithm.name;
  captionMetaEl.textContent = `${palette.name} · ${state.seed}${summary ? ` · ${summary}` : ''}`;
  paletteNameEl.textContent = palette.name;
  stage.setAttribute(
    'aria-label',
    `${algorithm.name} artwork, seed ${state.seed}, palette ${palette.name}`,
  );
  document.title = `${algorithm.name} · ${state.seed} — Atelier`;
}

function draw(animate: boolean): void {
  art = generateArtwork(state);
  syncCaption(art.summary);
  const size = applyBitmap();
  lastBitmap = size;
  const mine = ++token;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!animate || motion) {
    paintAll(ctx, art, size);
    setProgress(1);
    stage.dataset.ready = 'true';
    return;
  }

  stage.dataset.ready = 'false';
  setProgress(0);
  play(
    ctx,
    art,
    size,
    () => mine === token,
    (fraction) => {
      if (mine !== token) return;
      setProgress(fraction);
      if (fraction >= 1) stage.dataset.ready = 'true';
    },
  );
}

function scheduleDraw(animate: boolean): void {
  animateQueued = animateQueued || animate;
  if (queued) return;
  queued = requestAnimationFrame(() => {
    queued = 0;
    const animate = animateQueued;
    animateQueued = false;
    syncUrl();
    draw(animate);
  });
}

function updateAlgorithmPressed(): void {
  for (const button of algorithmRootEl.querySelectorAll<HTMLButtonElement>('button')) {
    button.setAttribute('aria-pressed', String(button.dataset.algo === state.algorithm));
  }
}

function updatePalettePressed(): void {
  for (const button of paletteRootEl.querySelectorAll<HTMLButtonElement>('button')) {
    button.setAttribute('aria-pressed', String(button.dataset.palette === state.palette));
  }
  paletteNameEl.textContent = getPalette(state.palette).name;
}

function renderAlgorithms(): void {
  algorithmRootEl.replaceChildren();
  for (const algorithm of ALGORITHMS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'algo';
    button.dataset.algo = algorithm.id;
    button.setAttribute('aria-pressed', String(algorithm.id === state.algorithm));
    const index = document.createElement('span');
    index.className = 'idx';
    index.textContent = algorithm.index;
    const name = document.createElement('span');
    name.className = 'algo-name';
    name.textContent = algorithm.name;
    const blurb = document.createElement('span');
    blurb.className = 'algo-blurb';
    blurb.textContent = algorithm.blurb;
    button.append(index, name, blurb);
    button.addEventListener('click', () => {
      if (!isAlgorithmId(algorithm.id)) return;
      selectAlgorithm(algorithm.id);
    });
    algorithmRootEl.append(button);
  }
}

function renderPalettes(): void {
  paletteRootEl.replaceChildren();
  for (const palette of PALETTES) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'palette';
    button.dataset.palette = palette.id;
    button.title = palette.name;
    button.setAttribute('aria-label', `${palette.name} palette`);
    button.setAttribute('aria-pressed', String(palette.id === state.palette));
    const swatches = [palette.background, ...palette.colors.slice(0, 4)];
    for (const color of swatches) {
      const swatch = document.createElement('span');
      swatch.className = 'swatch';
      swatch.style.background = color;
      button.append(swatch);
    }
    button.addEventListener('click', () => selectPalette(palette.id));
    paletteRootEl.append(button);
  }
}

function renderControls(): void {
  controlsRootEl.replaceChildren();
  const algorithm = getAlgorithm(state.algorithm);
  for (const control of algorithm.controls) {
    const wrap = document.createElement('div');
    wrap.className = 'control';
    const label = document.createElement('span');
    label.className = 'label';
    label.textContent = control.label;
    wrap.append(label);

    if (control.options) {
      const choice = document.createElement('div');
      choice.className = 'choice';
      choice.setAttribute('role', 'group');
      choice.setAttribute('aria-label', control.label);
      for (const option of control.options) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = option.label;
        const pressed = readNumber(state, control.key) === option.value;
        button.setAttribute('aria-pressed', String(pressed));
        button.addEventListener('click', () => {
          state = withNumber(state, control.key, option.value);
          for (const peer of choice.querySelectorAll('button')) {
            peer.setAttribute('aria-pressed', String(peer === button));
          }
          scheduleDraw(false);
        });
        choice.append(button);
      }
      wrap.append(choice);
    } else {
      const value = document.createElement('span');
      value.className = 'value';
      const current = readNumber(state, control.key);
      value.textContent = formatControlValue(control, current);
      const input = document.createElement('input');
      input.type = 'range';
      input.min = String(control.min);
      input.max = String(control.max);
      input.step = String(control.step);
      input.value = String(current);
      input.setAttribute('aria-label', control.label);
      input.addEventListener('input', () => {
        const next = clampControl(control, Number(input.value));
        value.textContent = formatControlValue(control, next);
        state = withNumber(state, control.key, next);
        scheduleDraw(false);
      });
      wrap.append(value, input);
    }

    controlsRootEl.append(wrap);
  }
}

function selectAlgorithm(id: AlgorithmId): void {
  const defaults = getAlgorithm(id).defaults;
  state = { ...defaults, seed: state.seed };
  seedInputEl.value = state.seed;
  updateAlgorithmPressed();
  renderPalettes();
  renderControls();
  scheduleDraw(true);
}

function selectPalette(id: PaletteId): void {
  state = { ...state, palette: id };
  updatePalettePressed();
  scheduleDraw(false);
}

function randomise(): void {
  state = { ...state, seed: randomSeed() };
  seedInputEl.value = state.seed;
  scheduleDraw(true);
}

function setPresenting(on: boolean): void {
  document.body.classList.toggle('presenting', on);
  presentButtonEl.setAttribute('aria-pressed', String(on));
  presentButtonEl.textContent = on ? 'Close' : 'Present';
}

randomiseButton.addEventListener('click', randomise);

shareButton.addEventListener('click', async () => {
  syncUrl();
  const url = window.location.href;
  try {
    await navigator.clipboard.writeText(url);
    flash('Link copied');
  } catch {
    const field = document.createElement('textarea');
    field.value = url;
    field.setAttribute('readonly', '');
    field.style.position = 'fixed';
    field.style.left = '-9999px';
    document.body.append(field);
    field.select();
    const copied = document.execCommand('copy');
    field.remove();
    flash(copied ? 'Link copied' : url, copied ? 2400 : 8000);
  }
});

presentButton.addEventListener('click', () => {
  setPresenting(!document.body.classList.contains('presenting'));
});

exportButton.addEventListener('click', async () => {
  if (!art) return;
  const pixels = Number(exportSize.value);
  exportButton.disabled = true;
  flash(`Exporting ${pixels} px…`, 20000);
  try {
    await exportPng(art, pixels, `atelier-${state.algorithm}-${state.seed}.png`);
    flash('PNG downloaded');
  } catch {
    flash('Export failed. Try a smaller size.');
  } finally {
    exportButton.disabled = false;
  }
});

seedInput.addEventListener('input', () => {
  const clean = sanitizeSeed(seedInput.value);
  if (clean !== seedInput.value) {
    const caret = seedInput.selectionStart ?? clean.length;
    seedInput.value = clean;
    seedInput.setSelectionRange(caret, caret);
  }
  if (!clean) return;
  state = { ...state, seed: clean };
  scheduleDraw(false);
});

seedInput.addEventListener('blur', () => {
  if (!sanitizeSeed(seedInput.value)) seedInput.value = state.seed;
});

window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    setPresenting(false);
    return;
  }
  if (event.key.toLowerCase() !== 'r' || event.metaKey || event.ctrlKey || event.altKey) return;
  const target = event.target;
  if (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
  ) {
    return;
  }
  event.preventDefault();
  randomise();
});

new ResizeObserver(() => {
  const size = applyBitmap();
  if (!art) return;
  if (size === lastBitmap) return;
  lastBitmap = size;
  token += 1;
  paintAll(ctx, art, size);
  setProgress(1);
  stage.dataset.ready = 'true';
}).observe(frameEl);

seedInput.value = state.seed;
renderAlgorithms();
renderPalettes();
renderControls();
syncCaption('');
scheduleDraw(true);
