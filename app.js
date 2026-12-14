import {
  PERCENTAGE_TABLE_ROWS,
  DEFAULT_BENCHMARKS,
} from './formulas.js';

import {
  DEFAULT_NAMED_VARS,
  DEFAULT_NAMED_FUNCTIONS,
  compileFormulaEnv,
  evalExpression,
} from './formulaEngine.js';
import { createFormulaMath } from './mathDisplay.js';
import { installTechnicalSettingExamples } from './settingsExamples.js';
import { installFormulaChooser } from './formulaChooser.js';

const STORAGE_KEY = 'reptopia_min_v7';

const COMPONENT_VERSIONS = {
  app: 'v.app.1214.79',
  settings: 'v.settings.1.14',
  dial: 'v.dial.3.19',
  presets: 'v.presets.1.5',
  table: 'v.table.2.31',
  graph: 'v.graph.1.7',
  formulas: 'v.formulas.2.10',
  groups: 'v.groups.1.1',
  protocols: 'v.protocols.1.0',
  ladder: 'v.ladder.1.0',
  levels: 'v.levels.1.1',
  tutorials: 'v.tut.2.17',
  ergo: 'v.ergo.1.3',
  experimental: 'v.experimental.1.2',
};

const spectrumBands = [1, 2, 3];
const higherSpectrumBands = [4, 6, 8];
const spectrumOffsets = [0, 0.25, 0.5, 0.75, 1];
const spectrumNames = ['Theoretical', 'Possible', 'Pro', 'Trained', 'Easy'];
const higherSpectrumNames = ['Possible', 'Pro', 'Trained', 'Trained', 'Easy'];

const DEFAULT_STATE = {
  rmSpectrumBand: 1,
  rmSpectrumPositions: { 1: 1.5 },
  higherSpectrumBand: 4,
  higherSpectrumPositions: { 4: 4.5 },
  page: 'calc',
  protoTab: 'upper',
  showTutorials: true,
  developerMode: false,
  tutVoice: 'teddy',
  theme: 'light',
  handMode: 'center',
  screenWidth: 100,
  topDrop: 0,
  profile: { enabled: false, sex: null, age: null },
  bw: 74,
  bwDisplay: 'pinned',
  uiScale: 100,
  settingPlacement: {},
  calculatorVisibility: {},
  calculatorUnpinned: {},
  weight: 100,
  reps: 5,
  repMode: 'actual',
  quickReach: false,
  roundTableWeights: true,
  bwp: 0,
  curve: 'B50',
  bf: 0,
  interval: 0.1,
  ease: 0,
  addition: 0,
  customMax: '',
  benchmark: 2.2,
  atLevel: 1.3,
  benchXrm: 10,
  lk0: 72,
  lk1: 32,
  lkStep: 5,
  ranges: { heavyMax: 14, heavyFn: 'XRMV3H', midMax: 20, midFn: 'XRMV3', highFn: 'XRM' },
  uniRows: [
    { id: 'r10', rm: 10, zone: '' },
    { id: 'r12', rm: 12, zone: 'easy 4' },
    { id: 'r14', rm: 14, zone: '' },
    { id: 'r16', rm: 16, zone: '' },
    { id: 'r20', rm: 20, zone: '' },
    { id: 'r22', rm: 22, zone: '' },
    { id: 'r25', rm: 25, zone: '' },
    { id: 'r30', rm: 30, zone: '' },
    { id: 'r35', rm: 35, zone: '' },
    { id: 'r40', rm: 40, zone: '' },
    { id: 'r45', rm: 45, zone: '' },
    { id: 'r50', rm: 50, zone: '' },
    { id: 'r55', rm: 55, zone: '' },
  ],
  benchmarks: structuredClone(DEFAULT_BENCHMARKS),
  group: { start: 30, step: 10, fixedTop: 45 },
  pinnedFormulas: [],
  scratchExpr: 'RECV3H(intW, reps, weight)',
};

function loadSpectrumPositions(bands, selectedBand, savedPositions, previousRm) {
  return Object.fromEntries(bands.map((band) => {
    const saved = savedPositions?.[band] ?? (band === selectedBand ? previousRm : band);
    return [band, Number.isFinite(saved) && saved >= band && saved <= band + 1 ? saved : band];
  }));
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_STATE);
    const { intvMode, intvParams, calcMode, rmSpectrumView, rmSpectrumIndex, rmSpectrumRm, higherSpectrumRm, devMode, ...p } = JSON.parse(raw);
    const savedRows = intvMode === 'reptopia' || intvMode === undefined ? p.uniRows : null;
    const savedById = new Map(Array.isArray(savedRows) ? savedRows.map((row) => [row?.id, row]) : []);
    const band = spectrumBands.includes(p.rmSpectrumBand) ? p.rmSpectrumBand : DEFAULT_STATE.rmSpectrumBand;
    const higherBand = higherSpectrumBands.includes(p.higherSpectrumBand) ? p.higherSpectrumBand : DEFAULT_STATE.higherSpectrumBand;
    const savedPosition = rmSpectrumRm ?? (Number.isInteger(rmSpectrumIndex) ? 1 + spectrumOffsets[rmSpectrumIndex] : band + 0.5);
    return {
      ...structuredClone(DEFAULT_STATE),
      ...p,
      page: 'calc',
      developerMode: p.developerMode === true,
      rmSpectrumBand: band,
      rmSpectrumPositions: loadSpectrumPositions(spectrumBands, band, p.rmSpectrumPositions, savedPosition),
      higherSpectrumBand: higherBand,
      higherSpectrumPositions: loadSpectrumPositions(higherSpectrumBands, higherBand, p.higherSpectrumPositions, higherSpectrumRm ?? higherBand + 0.5),
      settingPlacement: { ...p.settingPlacement },
      calculatorVisibility: { ...p.calculatorVisibility },
      calculatorUnpinned: { ...p.calculatorUnpinned },
      profile: { ...DEFAULT_STATE.profile, ...p.profile },
      group: { ...DEFAULT_STATE.group, ...(p.group || {}) },
      ranges: { ...DEFAULT_STATE.ranges, ...(p.ranges || {}) },
      uniRows: DEFAULT_STATE.uniRows.map((row) => {
        const saved = savedById.get(row.id);
        if (!Number.isFinite(saved?.rm) || saved.rm <= 4) return { ...row };
        const pinnedW = !saved.err && Number.isFinite(saved.pinnedW) ? saved.pinnedW : null;
        return { ...row, rm: saved.rm, pinnedW };
      }),
      benchmarks: Array.isArray(p.benchmarks) ? p.benchmarks : structuredClone(DEFAULT_BENCHMARKS),
      pinnedFormulas: Array.isArray(p.pinnedFormulas) ? p.pinnedFormulas : [],
    };
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

let state = loadState();
const save = () => {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
};

const fmt = (v, d = 1) => (Number.isFinite(v) ? v.toFixed(d) : '—');
const fmtKg = (v, d = 1) => (Number.isFinite(v) ? `${v.toFixed(d)} kg` : '—');

// Register PWA service worker
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

// Capture native PWA install prompt (Android Chrome / Edge)
let deferredPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
});

const installAppButton = document.getElementById('btn-pwa-install');
installAppButton.addEventListener('click', async () => {
  if (deferredPrompt) {
    const prompt = deferredPrompt;
    deferredPrompt = null;
    try {
      await prompt.prompt();
      return;
    } catch {
      // The manual instructions work if the browser no longer offers the prompt.
    }
  }
  const expanded = !document.getElementById('setupInstallHelp').classList.toggle('hidden');
  installAppButton.setAttribute('aria-expanded', String(expanded));
});

// Fetch Wi-Fi LAN address for easy phone access
fetch('/api/network')
  .then((r) => r.json())
  .then((data) => {
    if (data.ips && data.ips.length > 0) {
      const wifi = data.ips.find((x) => /wi-?fi|wlan/i.test(x.name)) || data.ips[0];
      const box = document.getElementById('wifiBox');
      const urlEl = document.getElementById('wifiUrl');
      urlEl.textContent = `http://${wifi.address}:${data.port}`;
      box.classList.remove('hidden');
    }
  })
  .catch(() => {});

function getRepEstimates(env, intW, weight, reps) {
  const rec14 = env.RECV3H ? env.RECV3H(intW, reps, weight) : NaN;
  const rec20 = env.RECV3 ? env.RECV3(intW, weight, reps) : NaN;
  const autoMax = env.PRED_MAX ? env.PRED_MAX(rec14, rec20, reps) : NaN;
  const hasCustom = state.customMax !== '' && Number.isFinite(Number(state.customMax));
  return { rec14, rec20, activeMax: hasCustom ? Number(state.customMax) : autoMax, hasCustom };
}

function getCore() {
  const baseSysVars = {
    bw: state.bw,
    bf: state.bf,
    weight: state.weight,
    reps: state.reps,
    bwp: state.bwp,
    type: state.curve,
    ease: state.ease,
    interval: state.interval,
    addition: state.addition,
  };

  const compiled = compileFormulaEnv(DEFAULT_NAMED_VARS, DEFAULT_NAMED_FUNCTIONS, baseSysVars);
  const env = compiled.env;

  const intW = env.INT_W ? env.INT_W(state.bwp, state.bw) : state.bwp * state.bw;
  const lfw = env.LEAN_W ? env.LEAN_W(state.bw, state.bf) : NaN;
  const tW = intW + state.weight;
  env.intW = intW;
  env.lfw = lfw;
  env.tW = tW;

  const { rec14, rec20, activeMax, hasCustom } = getRepEstimates(env, intW, state.weight, state.reps);
  const recType = env.RECORD ? env.RECORD(state.weight, intW, state.reps, state.curve) : NaN;

  env.rec14 = rec14;
  env.rec20 = rec20;
  env.predMax = activeMax;
  env.recType = recType;

  const sysVars = { ...baseSysVars, intW, lfw, tW, rec14, rec20, predMax: activeMax };
  return { env, sysVars, intW, rec14, rec20, activeMax, hasCustom, lfw, recType };
}

function levelColors(lvl) {
  if (!Number.isFinite(lvl)) return { bg: '#f1f3f6', fg: '#6b7280' };
  if (lvl >= 1.4) return { bg: '#dcfce7', fg: '#15803d' };
  if (lvl >= 1.0) return { bg: '#e0f2fe', fg: '#0369a1' };
  return { bg: '#fee2e2', fg: '#b91c1c' };
}

/* ==================== RM / WEIGHT SOLVER ==================== */
let lastSolverErr = '';

function pickRangeFn(rm) {
  const rng = state.ranges || DEFAULT_STATE.ranges;
  if (rm <= rng.heavyMax) return rng.heavyFn || 'XRMV3H';
  if (rm <= rng.midMax) return rng.midFn || 'XRMV3';
  return rng.highFn || 'XRM';
}

function solveWeightForRm(rm, intW, activeMax, rec20, env) {
  const fn = pickRangeFn(rm);
  if (fn === 'XRMV3H') {
    return { val: env.XRMV3H(intW, activeMax, rm), fn: 'XRMV3H', call: 'XRMV3H(intW, predMax, targetReps)' };
  }
  if (fn === 'XRMV3') {
    return { val: env.XRMV3(rm, intW, rec20), fn: 'XRMV3', call: 'XRMV3(targetReps, intW, rec20)' };
  }
  const raw = env.XRM(rm + state.ease, intW, activeMax, state.curve) + state.addition;
  const w = env.floor(raw, state.interval);
  return { val: w, raw, fn: 'XRM', call: 'floor(XRM(targetReps + ease, intW, predMax, type) + addition, interval)' };
}

function estimateGoalReps(targetWeight, targetRm, { env, intW }) {
  // Search valid Best Result input steps in order, including both sides of the PRED_MAX cutoff.
  const requiredStep = Math.floor(state.reps * 4) + 1;
  if (state.weight + intW <= 0 || !Number.isSafeInteger(requiredStep)) return NaN;

  for (let quarter = Math.max(4, requiredStep); ; quarter++) {
    const reps = quarter / 4;
    const { rec20, activeMax } = getRepEstimates(env, intW, state.weight, reps);
    // The mid-rep model crosses a pole at its high-end domain boundary.
    if (!Number.isFinite(rec20) || rec20 + intW <= 0) return NaN;
    const { val } = solveWeightForRm(targetRm, intW, activeMax, rec20, env);
    if (Number.isFinite(val) && val + 1e-8 >= targetWeight) return reps;
  }
}

function bisectTargetRm(target, weightAt, low, high, lowWeight) {
  for (let i = 0; i < 48; i++) {
    const mid = (low + high) / 2;
    const weight = weightAt(mid);
    if (!Number.isFinite(weight)) return NaN;
    if (Math.abs(weight - target) < 1e-8) return mid;
    if ((weight - target) * (lowWeight - target) > 0) {
      low = mid;
      lowWeight = weight;
    } else {
      high = mid;
    }
  }
  return (low + high) / 2;
}

function solveRepsForWeight(target, currentRm, { intW, activeMax, rec20, env }, bounds, acceptRm = () => true) {
  const { heavyMax, midMax } = state.ranges || DEFAULT_STATE.ranges;
  const weightAt = (rm) => solveWeightForRm(rm, intW, activeMax, rec20, env).val;
  const matches = (weight) => Number.isFinite(weight) && (bounds ? Math.abs(weight - target) < 1e-7 : fmt(weight) === fmt(target));
  if (acceptRm(currentRm) && matches(weightAt(currentRm))) return currentRm;

  // Search each configured range independently. Adjacent models need not meet at their cutoffs.
  const ranges = [[0, heavyMax], [heavyMax, midMax], [Math.max(heavyMax, midMax), Number.MAX_SAFE_INTEGER]];
  const candidates = [];
  for (const [start, rangeEnd] of ranges) {
    const end = Math.min(rangeEnd, bounds?.max ?? Infinity);
    let low = Math.max(bounds?.min ?? 1e-8, start + Math.max(1e-8, Math.abs(start) * Number.EPSILON));
    if (low > end) continue;
    let lowWeight = weightAt(low);
    if (low <= end && matches(lowWeight)) candidates.push(low);

    while (low < end) {
      const high = Math.min(end, low + Math.max(0.25, low / 4));
      const highWeight = weightAt(high);
      if (matches(highWeight)) candidates.push(high);

      let a = low;
      let b = high;
      let wa = lowWeight;
      let wb = highWeight;
      // Recover the finite edge when a model's domain ends inside this interval.
      if (Number.isFinite(wa) !== Number.isFinite(wb)) {
        for (let i = 0; i < 36; i++) {
          const mid = (a + b) / 2;
          const weight = weightAt(mid);
          if (Number.isFinite(weight) === Number.isFinite(wa)) {
            a = mid;
            wa = weight;
          } else {
            b = mid;
            wb = weight;
          }
        }
        if (matches(wa)) candidates.push(a);
        if (matches(wb)) candidates.push(b);
        if (Number.isFinite(wa)) {
          b = a;
          wb = wa;
          a = low;
          wa = lowWeight;
        } else {
          a = b;
          wa = wb;
          b = high;
          wb = highWeight;
        }
      }

      if (Number.isFinite(wa) && Number.isFinite(wb) && (wa - target) * (wb - target) < 0) {
        const rm = bisectTargetRm(target, weightAt, a, b, wa);
        if (matches(weightAt(rm))) candidates.push(rm);
      }
      low = high;
      lowWeight = highWeight;
    }
  }

  return candidates.filter(acceptRm).reduce((nearest, rm) => {
    return Math.abs(rm - currentRm) < Math.abs(nearest - currentRm) ? rm : nearest;
  }, Infinity);
}

function fmtRmNumber(rm) {
  return String(Math.round(rm * 4) / 4);
}

function fmtRmLabel(rm) {
  if (!Number.isFinite(rm)) return 'Err';
  return `${fmtRmNumber(rm)}-RM`;
}

function tableDisplayWeight(weight) {
  return state.roundTableWeights && weight > 50 ? Math.round(weight / 2.5) * 2.5 : weight;
}

const spectrumRanges = [{ min: 1, max: 4 }];
const higherSpectrumRanges = higherSpectrumBands.map((band) => ({ min: band, max: band + 1 }));
const allSpectrumRanges = [...spectrumRanges, ...higherSpectrumRanges];

function inRmSpectrum(rm) {
  return allSpectrumRanges.some(({ min, max }) => rm >= min && rm <= max);
}

const isTableRm = (rm) => Number.isFinite(rm) && rm > 4 && !inRmSpectrum(rm);

function getTableRows(core) {
  return state.uniRows.map((row) => {
    if (Number.isFinite(row.pinnedW)) {
      const rm = solveRepsForWeight(row.pinnedW, row.rm, core, undefined, isTableRm);
      if (Number.isFinite(rm)) return { ...row, rm };
    }
    return { ...row, pinnedW: null };
  }).sort((a, b) => a.rm - b.rm);
}

let openRmSpectrum = null;
const rmSpectrumCard = document.querySelector('.rm-spectrum-card');
const rmSpectrumRuler = document.getElementById('rmSpectrumRuler');
const rmSpectrumPoints = document.getElementById('rmSpectrumPoints');
const rmSpectrumGoal = rmSpectrumRuler.querySelector('.rm-spectrum-goal');
const rmSpectrumGoalResult = rmSpectrumGoal.querySelector('.rm-spectrum-goal-result');
const rmSpectrumGoalDescription = rmSpectrumGoal.querySelector('.rm-spectrum-goal-description');

function createRmSpectrum({ id, bands, names, ranges, bandKey, positionsKey, fxPrefix, rangeLabel }) {
  const card = document.getElementById(id);
  const bandsElement = card.querySelector('.rm-spectrum-bands');
  const stopValues = [...new Set(bands.flatMap((band) => spectrumOffsets.map((offset) => band + offset)))];
  const indicator = document.createElement('div');
  indicator.className = 'rm-spectrum-indicator';
  indicator.tabIndex = 0;
  indicator.setAttribute('role', 'slider');
  indicator.setAttribute('aria-label', 'Reps');
  let weightInput;
  let rulerDrag;

  let goalWeight = null;

  const bandRows = bands.map((band) => {
    const row = document.createElement('div');
    row.className = 'rm-spectrum-band-row';
    const label = document.createElement('button');
    label.type = 'button';
    label.className = 'rm-spectrum-band';
    label.dataset.spectrumBand = band;
    const weight = document.createElement('button');
    weight.type = 'button';
    weight.className = 'rm-spectrum-weight mono';
    weight.dataset.fxId = fxPrefix + '-weight-' + band;
    label.setAttribute('aria-controls', rmSpectrumRuler.id);
    label.addEventListener('click', () => {
      select(position(band), band);
      openRuler();
    });
    weight.addEventListener('click', () => {
      if (fxMode) {
        if (band === state[bandKey]) openRuler();
        return;
      }
      if (suppressDialClick) return;
      if (band === state[bandKey]) {
        openRuler();
        editWeight(weight, band);
      } else {
        select(position(band), band);
        openRuler();
      }
    });
    row.append(label, weight);
    bandsElement.append(row);
    return { band, row, label, weight };
  });

  function positionRuler() {
    if (openRmSpectrum?.card !== card || !rmSpectrumRuler.matches(':popover-open')) return;
    const activeRow = bandRows.find(({ band }) => band === state[bandKey]).row;
    const row = activeRow.getBoundingClientRect();
    const inPopup = card.closest('[data-dock-content]')?.matches(':popover-open');
    const rect = (inPopup ? card : rmSpectrumCard).getBoundingClientRect();
    const viewport = window.visualViewport;
    const gutter = 8;
    const zoom = rmSpectrumRuler.currentCSSZoom || 1;
    const viewWidth = (viewport?.width ?? window.innerWidth) - gutter * 2;
    const viewHeight = (viewport?.height ?? window.innerHeight) - gutter * 2;
    const leftEdge = (viewport?.offsetLeft ?? 0) + gutter;
    const topEdge = (viewport?.offsetTop ?? 0) + gutter;
    const bottomEdge = topEdge + viewHeight;
    const width = Math.min(rect.width, viewWidth);
    const left = Math.max(leftEdge, Math.min(rect.left, leftEdge + viewWidth - width));

    // Keep the remaining RM rows clickable when the ruler fits outside the card.
    let upperAnchor = rect.top - gutter;
    let lowerAnchor = rect.bottom + gutter;
    const spaceAbove = () => Math.max(0, Math.min(bottomEdge, upperAnchor) - topEdge);
    const spaceBelow = () => Math.max(0, bottomEdge - Math.max(topEdge, lowerAnchor));
    rmSpectrumRuler.style.width = width / zoom + 'px';
    rmSpectrumRuler.style.left = left / zoom + 'px';
    rmSpectrumRuler.style.maxHeight = viewHeight / zoom + 'px';
    const naturalHeight = rmSpectrumRuler.getBoundingClientRect().height;
    if (Math.max(spaceAbove(), spaceBelow()) < naturalHeight) {
      upperAnchor = row.top - gutter;
      lowerAnchor = row.bottom + gutter;
    }

    const preferBelow = lowerAnchor - row.bottom <= row.top - upperAnchor;
    const placeBelow = (spaceBelow() >= naturalHeight && (preferBelow || spaceAbove() < naturalHeight))
      || (spaceAbove() < naturalHeight && spaceBelow() >= spaceAbove());
    const height = Math.min(naturalHeight, placeBelow ? spaceBelow() : spaceAbove());
    const top = placeBelow ? Math.max(topEdge, lowerAnchor) : Math.min(bottomEdge, upperAnchor) - height;
    rmSpectrumRuler.style.maxHeight = height / zoom + 'px';
    rmSpectrumRuler.style.top = top / zoom + 'px';
  }

  function syncExpansion() {
    const open = openRmSpectrum?.card === card;
    for (const { band, label } of bandRows) {
      label.setAttribute('aria-expanded', String(open && band === state[bandKey]));
    }
  }

  function closeRuler(restoreFocus = false) {
    if (openRmSpectrum?.card !== card) return;
    openRmSpectrum = null;
    if (rmSpectrumRuler.matches(':popover-open')) rmSpectrumRuler.hidePopover();
    syncExpansion();
    if (restoreFocus) bandRows.find(({ band }) => band === state[bandKey])?.label.focus();
  }

  function openRuler() {
    if (openRmSpectrum?.card !== card) {
      openRmSpectrum?.closeRuler();
      card.append(rmSpectrumRuler);
      rmSpectrumPoints.replaceChildren(indicator, ...pointButtons);
      openRmSpectrum = { card, closeRuler, positionRuler };
      const activeLabel = bandRows.find(({ band }) => band === state[bandKey]).label;
      rmSpectrumRuler.showPopover({ source: activeLabel });
      const core = getCore();
      renderRuler(core, state[bandKey], position());
      refreshFxBar(core);
    }
    syncExpansion();
    positionRuler();
  }

  function position(band = state[bandKey]) {
    return state[positionsKey][band] ?? band;
  }

  function select(rm, band = state[bandKey], core = getCore()) {
    const hadError = Boolean(lastSolverErr);
    lastSolverErr = '';
    goalWeight = null;
    state[bandKey] = band;
    state[positionsKey][band] = rm;
    save();
    if (hadError) renderAll(true);
    else {
      render(core);
      refreshFxBar(core);
    }
  }

  const pointButtons = spectrumOffsets.map((offset, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.fxId = `${fxPrefix}-point-${index}`;
    const value = document.createElement('span');
    const name = document.createElement('span');
    name.className = 'rm-spectrum-tick-name';
    name.textContent = names[index];
    button.append(value, name);
    button.addEventListener('click', () => select(state[bandKey] + offset));
    return button;
  });

  indicator.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0 || fxMode || rulerDrag) return;
    finishDialSettle?.();
    const left = pointButtons[0].getBoundingClientRect();
    const right = pointButtons.at(-1).getBoundingClientRect();
    const startX = left.x + left.width / 2;
    const width = right.x + right.width / 2 - startX;
    if (width <= 0) return;
    const band = state[bandKey];
    const grabOffset = event.clientX - startX - (position() - band) * width;
    rulerDrag = {
      pointerId: event.pointerId,
      downX: event.clientX,
      startX,
      width,
      grabOffset,
      band,
      preview: position(),
      active: false,
    };
    indicator.setPointerCapture(event.pointerId);
  });

  function moveIndicator(event) {
    if (rulerDrag?.pointerId !== event.pointerId) return;
    if (!rulerDrag.active && Math.abs(event.clientX - rulerDrag.downX) < 3) return;
    rulerDrag.active = true;
    indicator.setAttribute('data-dragging', '');
    const offset = Math.max(0, Math.min(1, (event.clientX - rulerDrag.startX - rulerDrag.grabOffset) / rulerDrag.width));
    rulerDrag.preview = rulerDrag.band + offset;
    render(getCore(), rulerDrag.preview, true);
  }
  indicator.addEventListener('pointermove', moveIndicator);

  function finishIndicator(event) {
    if (rulerDrag?.pointerId !== event.pointerId) return;
    if (event.type === 'pointerup') moveIndicator(event);
    const { active, band, preview } = rulerDrag;
    rulerDrag = null;
    indicator.removeAttribute('data-dragging');
    if (!active) return;
    if (event.type !== 'pointerup') {
      render(getCore());
      return;
    }
    updateDialCalculations(() => select(preview, band), indicator);
  }
  indicator.addEventListener('pointerup', finishIndicator);
  indicator.addEventListener('pointercancel', finishIndicator);
  indicator.addEventListener('lostpointercapture', finishIndicator);

  indicator.addEventListener('keydown', (event) => {
    if (fxMode) return;
    const band = state[bandKey];
    const current = position();
    let next;
    switch (event.key) {
      case 'ArrowLeft':
      case 'ArrowDown':
        next = Math.max(band, Math.ceil(current * 4 - 1) / 4);
        break;
      case 'ArrowRight':
      case 'ArrowUp':
        next = Math.min(band + 1, Math.floor(current * 4 + 1) / 4);
        break;
      case 'Home':
        next = band;
        break;
      case 'End':
        next = band + 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    select(next, band);
  });

  function weightAt(rm, { env, intW, activeMax, rec20 }) {
    return solveWeightForRm(rm, intW, activeMax, rec20, env);
  }

  function difficultyIndex(offset) {
    return Math.max(0, spectrumOffsets.findLastIndex((stop) => stop <= offset));
  }

  function renderBandLabel(summary, rm) {
    const name = names[difficultyIndex(rm - summary.band)] + ' ' + summary.band + '-RM';
    if (summary.label.textContent !== name) summary.label.textContent = name;
    summary.label.setAttribute('aria-label', name + ', ' + Number(rm.toFixed(2)) + ' reps');
  }

  function render(core, current = position(), rawPreview = false) {
    const band = state[bandKey];
    for (const summary of bandRows) {
      const active = summary.band === band;
      const rm = active ? current : position(summary.band);
      summary.row.toggleAttribute('data-active', active);
      summary.label.setAttribute('aria-pressed', String(active));
      renderBandLabel(summary, rm);
      renderWeight(summary.weight, rm, active, core, rawPreview && active);
    }
    const mini = id === 'rmSpectrum' ? calculatorDocks.singleRm : calculatorDocks.higherRm;
    mini.updatePreview(bandRows.map(({ band, weight }) => [`${band}-RM`, weight.textContent, false, band]));
    if (openRmSpectrum?.card === card) {
      const peak = goalWeight === null ? null : peakAt(core);
      if (!rawPreview && (!peak || goalWeight <= peak.val + 1e-7)) goalWeight = null;
      renderRuler(core, band, current, goalWeight, peak);
    }
    syncExpansion();
  }

  function renderRuler(core, band, current, targetWeight = goalWeight, peak) {
    const offset = current - band;
    const activeDifficulty = difficultyIndex(offset);
    const title = `${names[activeDifficulty]} ${band}-RM`;
    rmSpectrumPoints.style.setProperty('--spectrum-position', offset);
    indicator.toggleAttribute('data-between', !Number.isInteger(offset * 4));
    indicator.setAttribute('aria-valuemin', String(band));
    indicator.setAttribute('aria-valuemax', String(band + 1));
    indicator.setAttribute('aria-valuenow', current.toFixed(2));
    indicator.setAttribute('aria-valuetext', `${current.toFixed(2)} reps, ${title}`);
    indicator.setAttribute('aria-disabled', String(fxMode));
    indicator.tabIndex = fxMode ? -1 : 0;
    pointButtons.forEach((button, i) => {
      const rm = band + spectrumOffsets[i];
      const caption = Number.isInteger(rm) ? rm.toFixed(1) : String(rm);
      const label = `${names[i]} ${band}-RM`;
      const { val } = weightAt(rm, core);
      const value = Number.isFinite(val) ? fmtKg(tableDisplayWeight(val)) : 'Err';
      const description = `${caption} ${label}, ${value}`;
      button.dataset.spectrumRm = String(rm);
      button.dataset.fxNumber = caption;
      button.firstElementChild.textContent = caption;
      button.setAttribute('aria-pressed', String(rm === current));
      button.toggleAttribute('data-current-difficulty', i === activeDifficulty);
      button.setAttribute('aria-label', description);
      button.title = description;
    });
    renderGoal(core, targetWeight, peak);
  }

  function renderWeight(weightButton, rm, active, core, rawPreview = false) {
    const solved = weightAt(rm, core);
    const displayWeight = tableDisplayWeight(solved.val);
    const caption = Number(rm.toFixed(2));
    const raw = solved.raw ?? solved.val;
    const weightText = rawPreview && Number.isFinite(raw)
      ? formatLiveCalculation(raw) + ' kg'
      : Number.isFinite(displayWeight) ? fmtKg(displayWeight) : 'Err';
    weightButton.textContent = weightText;
    weightButton.setAttribute('aria-label', `${weightText}, difficulty ${caption}. ${fxMode ? 'Inspect formula' : active ? 'Edit weight' : 'Select band'}`);
    const calculated = Number.isFinite(solved.val) && displayWeight !== solved.val ? `Calculated weight: ${fmtKg(solved.val)}` : '';
    weightButton.title = [fxMode ? '' : active ? 'Edit or drag to adjust weight' : 'Select this RM band', calculated].filter(Boolean).join('. ');
    weightButton.dataset.fxFn = solved.fn;
    weightButton.dataset.fxCall = solved.call;
  }

  function peakAt(core) {
    const { heavyMax, midMax } = state.ranges || DEFAULT_STATE.ranges;
    // The maximum can also fall on a formula boundary between quarter stops.
    const probes = [heavyMax, heavyMax + 1e-8, midMax, midMax + 1e-8]
      .filter((rm) => ranges.some(({ min, max }) => rm >= min && rm <= max));
    let peak = null;
    for (const rm of [...stopValues, ...probes]) {
      const solved = weightAt(rm, core);
      if (Number.isFinite(solved.val) && (!peak || solved.val > peak.val)) peak = { ...solved, rm };
    }
    return peak;
  }

  function renderGoal(core, targetWeight = goalWeight, peak) {
    if (openRmSpectrum?.card !== card) return;
    if (targetWeight !== null && !peak) peak = peakAt(core);
    const show = targetWeight !== null && peak && targetWeight > peak.val + 1e-7;
    rmSpectrumGoal.classList.toggle('hidden', !show);
    if (!show) {
      positionRuler();
      return;
    }
    const blockedByOverride = core.hasCustom && peak.fn !== 'XRMV3';
    const reps = blockedByOverride ? NaN : estimateGoalReps(targetWeight, peak.rm, core);
    const result = Number.isFinite(reps)
      ? Number(reps.toFixed(2)) + ' reps at ' + fmtKg(state.weight)
      : 'No rep estimate';
    const target = fmtKg(targetWeight, 2).replace(/(\.\d)0 kg$/, '$1 kg')
      + ' at ' + fmtRmLabel(peak.rm);
    const description = blockedByOverride
      ? 'The custom max sets the weight for ' + target + '.'
      : Number.isFinite(reps)
        ? 'Estimated Best Result needed for ' + target + '.'
        : 'No supported Best Result at this weight reaches ' + target + '.';
    if (rmSpectrumGoalResult.textContent !== result) rmSpectrumGoalResult.textContent = result;
    if (rmSpectrumGoalDescription.textContent !== description) rmSpectrumGoalDescription.textContent = description;
    positionRuler();
  }

  function resolveWeight(weight, core, peak = peakAt(core)) {
    const current = position();
    const displayStops = [current, ...stopValues];
    const displayed = weight === Number(fmt(weight))
      ? displayStops.find((rm) => Number(fmt(weightAt(rm, core).val)) === weight)
      : undefined;
    if (displayed === undefined && peak && weight > peak.val + 1e-7) {
      return { goal: weight, peak };
    }
    const solved = displayed ?? ranges
      .map((bounds) => solveRepsForWeight(weight, Math.min(bounds.max, Math.max(bounds.min, current)), core, bounds))
      .reduce((nearest, rm) => Math.abs(rm - current) < Math.abs(nearest - current) ? rm : nearest, Infinity);
    if (Number.isFinite(solved)) {
      const nearestInteger = Math.round(solved);
      const rm = Math.abs(solved - nearestInteger) < 1e-7 ? nearestInteger : solved;
      const band = bands.findLast((start) => rm >= start && rm <= start + 1);
      if (band !== undefined) return { rm, band };
    }
    return null;
  }

  function applyWeight(weight, core) {
    const result = resolveWeight(weight, core);
    if (result?.goal !== undefined) {
      goalWeight = result.goal;
      if (lastSolverErr) {
        lastSolverErr = '';
        renderAll(true);
      } else {
        renderGoal(core, goalWeight, result.peak);
      }
      return;
    }
    if (result) {
      select(result.rm, result.band, core);
      return;
    }
    const message = `Choose a weight that corresponds to ${rangeLabel}.`;
    if (lastSolverErr !== message) {
      lastSolverErr = message;
      renderAll(true);
    }
  }

  function previewWeightDrag(weightButton, core) {
    const active = bandRows.find(({ band }) => band === state[bandKey]);
    const peak = peakAt(core);
    const selection = previewDialField(weightButton, (value) => `${formatDialValue(value)} kg`);
    let lastValue;

    return {
      paint(value) {
        if (value === lastValue) return;
        lastValue = value;
        selection.paint(value);
        const result = resolveWeight(value, core, peak);
        if (!result || openRmSpectrum?.card !== card) return;
        renderBandLabel(active, result.band === active.band ? result.rm : position());
        if (result.goal !== undefined) {
          renderRuler(core, active.band, position(), result.goal, result.peak);
        } else {
          renderRuler(core, result.band, result.rm, null);
        }
      },
      restore() {
        selection.restore();
        render(core);
      },
    };
  }

  function editWeight(weightButton, band) {
    if (weightInput) return;
    const current = weightAt(position(band), getCore()).val;
    const input = document.createElement('input');
    input.type = 'number';
    input.step = 'any';
    input.inputMode = 'decimal';
    input.className = 'uni-inline-in';
    input.setAttribute('aria-label', 'RM spectrum weight in kilograms');
    input.value = Number.isFinite(current) ? fmt(current) : '';
    weightButton.classList.add('hidden');
    weightButton.after(input);
    weightInput = input;
    input.focus();
    input.select();

    function commit(cancel = false) {
      if (weightInput !== input) return;
      weightInput = null;
      const value = input.valueAsNumber;
      input.remove();
      weightButton.classList.remove('hidden');
      if (cancel || !Number.isFinite(value)) return;
      if (value !== Number(fmt(current))) applyWeight(value, getCore());
      else if (goalWeight !== null) {
        goalWeight = null;
        renderGoal(getCore());
      }
    }
    input.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== 'Escape') return;
      event.preventDefault();
      commit(event.key === 'Escape');
      bandRows.find(({ band }) => band === state[bandKey])?.weight.focus();
    });
    input.addEventListener('blur', () => commit());
  }

  function startDrag(event, weightButton) {
    if (weightInput || !weightButton.closest('.rm-spectrum-band-row[data-active]')) return;
    const core = getCore();
    const current = weightAt(position(), core).val;
    if (!Number.isFinite(current)) return;
    openRuler();
    const stops = stopValues.map((rm) => weightAt(rm, core).val).filter(Number.isFinite);
    const minWeight = Math.min(current, ...stops);
    const maxWeight = Math.max(current, ...stops);
    const cfg = {
      ...DRAG_CFG.weight,
      snaps: [],
      spanFn: () => Math.max(10, (maxWeight - minWeight) * 2),
    };
    startUniversalDial(event, {
      targetEl: weightButton,
      hudKey: 'weight',
      startVal: current,
      cfg,
      stepLadder: [0.1],
      horizontalFirst: true,
      compact: true,
      min: minWeight,
      preview: () => previewWeightDrag(weightButton, core),
      onChange: (value) => applyWeight(value, core),
    });
  }

  return { card, stopValues, render, startDrag };
}

const rmSpectra = [
  createRmSpectrum({
    id: 'rmSpectrum', bands: spectrumBands, names: spectrumNames, ranges: spectrumRanges,
    bandKey: 'rmSpectrumBand', positionsKey: 'rmSpectrumPositions', fxPrefix: 'spectrum', rangeLabel: '1 to 4 RM',
  }),
  createRmSpectrum({
    id: 'higherRmSpectrum', bands: higherSpectrumBands, names: higherSpectrumNames, ranges: higherSpectrumRanges,
    bandKey: 'higherSpectrumBand', positionsKey: 'higherSpectrumPositions', fxPrefix: 'higher-spectrum',
    rangeLabel: '4 to 5, 6 to 7, or 8 to 9 RM',
  }),
];

document.addEventListener('pointerdown', (event) => {
  if (openRmSpectrum && !openRmSpectrum.card.contains(event.target)) openRmSpectrum.closeRuler();
}, true);
document.addEventListener('keydown', (event) => {
  if (openRmSpectrum && !event.defaultPrevented && event.key === 'Escape') {
    event.preventDefault();
    openRmSpectrum.closeRuler(true);
  }
});
const positionOpenRmSpectrum = () => openRmSpectrum?.positionRuler();
window.addEventListener('resize', positionOpenRmSpectrum);
window.addEventListener('scroll', positionOpenRmSpectrum, { capture: true, passive: true });
window.visualViewport?.addEventListener('resize', positionOpenRmSpectrum);
window.visualViewport?.addEventListener('scroll', positionOpenRmSpectrum);

/* ==================== RENDER CALCULATOR ==================== */
function renderCalc(core) {
  const { env, intW, rec20, activeMax, hasCustom, lfw } = core;
  calculatorDocks.bestResult.updatePreview(`${state.weight} kg × ${state.reps}`);

  document.getElementById('out-active-max').textContent = Number.isFinite(activeMax) ? fmtKg(activeMax) : 'Err';
  document.getElementById('out-custom-row').classList.toggle('hidden', !hasCustom);

  const errEl = document.getElementById('solverErrBanner');
  if (errEl) {
    let banner = lastSolverErr;
    if (!banner && !Number.isFinite(activeMax)) {
      banner = `Impossible 1RM for ${state.weight} kg × ${state.reps} reps (formula out of domain)`;
    }
    errEl.textContent = banner;
    errEl.classList.toggle('hidden', !banner);
  }

  document.getElementById('set-leanw').textContent = fmtKg(lfw);
  document.getElementById('set-intw').textContent = fmtKg(intW);
  document.getElementById('set-totw').textContent = fmtKg(intW + state.weight);

  // Pinned custom formulas
  const pinnedCard = document.getElementById('pinned-card');
  if (state.pinnedFormulas.length > 0) {
    pinnedCard.classList.remove('hidden');
    document.getElementById('out-pinned').innerHTML = state.pinnedFormulas
      .map((expr) => {
        const res = evalExpression(expr, env);
        const valText = res.ok ? (typeof res.value === 'number' ? fmt(res.value, 2) : String(res.value)) : 'Err';
        return `<div class="pinned-tile"><div class="p-expr mono">${expr}</div><div class="p-val mono">${valText}</div></div>`;
      })
      .join('');
  } else {
    pinnedCard.classList.add('hidden');
  }

  // Single RM table with editable RM and Weight cells
  for (const spectrum of rmSpectra) spectrum.render(core);
  const standardRmRows = document.getElementById('standardRmRows');
  const enduranceRmRows = document.getElementById('enduranceRmRows');
  if (standardRmRows && enduranceRmRows) {
    const renderRows = (element, rows, dock, previewLimit = 2) => {
      const sampleCount = Math.min(rows.length, previewLimit);
      const previewIndices = new Set(Array.from({ length: sampleCount }, (_, index) =>
        Math.round(index * (rows.length - 1) / Math.max(1, sampleCount - 1))
      ));
      const preview = [];
      let showsAssistance = false;
      element.innerHTML = rows.map((row, index) => {
        const solved = solveWeightForRm(row.rm, intW, activeMax, rec20, env);
        const hasEnteredWeight = Number.isFinite(row.pinnedW);
        const displayW = hasEnteredWeight ? row.pinnedW : solved.val;
        const wOk = Number.isFinite(displayW);
        const rmOk = Number.isFinite(row.rm);
        const bp = wOk ? env.MAX_REPS_BP(displayW, intW, activeMax) : NaN;
        const enduranceMax = Math.round(bp);
        const hasRange = rmOk && row.rm >= 20 && enduranceMax > row.rm && enduranceMax < 9999;
        const rmHtml = rmOk
          ? (hasRange ? fmtRmNumber(row.rm) : fmtRmLabel(row.rm))
          : '<span class="cell-err" title="Out of domain">Err</span>';
        const roundedW = hasEnteredWeight ? displayW : tableDisplayWeight(displayW);
        const weightTitle = roundedW !== displayW && wOk ? ` title="Calculated weight: ${fmtKg(displayW)}"` : '';
        const editableW = hasEnteredWeight ? roundedW : Number(fmt(roundedW));
        const weightLabel = hasEnteredWeight && roundedW !== Number(fmt(roundedW))
          ? `${roundedW} kg` : fmtKg(roundedW);
        const wHtml = wOk
          ? weightLabel
          : `<span class="cell-err" title="Impossible value for ${solved.fn}">Err</span>`;
        if (previewIndices.has(index)) {
          const label = hasRange ? `${rmHtml}–${enduranceMax} reps` : rmOk ? rmHtml : 'RM';
          preview.push([label, wOk ? weightLabel : 'Err', hasEnteredWeight, row.id]);
          showsAssistance ||= intW > 0 && roundedW < 0;
        }
        const bpAttrs = hasRange ? ` data-fx-id="bp-${row.id}" data-fx-fn="MAX_REPS_BP" data-fx-call="round(MAX_REPS_BP(rowWeight, intW, predMax))"` : '';
        const weightAttrs = hasEnteredWeight
          ? ` data-fx-id="number-weight-${row.id}" data-fx-number="${displayW}"`
          : ` data-fx-id="uni-${row.id}" data-fx-fn="${solved.fn}" data-fx-call="${solved.call}"`;
        const rmFx = getRmFxAttributes(row, solved, rmOk);
        return `<div class="uni-row" data-row-id="${row.id}">
            <div class="uni-rm-cell">
              <div class="uni-rep-range">
                <div class="uni-rm uni-cell-edit" tabindex="0" data-edit-cell="rm" data-edit-value="${row.rm}" data-row-id="${row.id}"${rmFx}${hasRange ? ' title="Baseline rep estimate"' : ''}>${rmHtml}</div>
                ${hasRange ? `<span class="uni-range-separator" aria-label="to">&ndash;</span><span class="uni-bp mono" title="Endurance-trained rep estimate"${bpAttrs}>${enduranceMax}</span><span class="uni-range-unit">reps</span>` : ''}
              </div>
              <div class="uni-zone">
                ${row.zone ? `<span>${row.zone}</span>` : ''}
                <span class="uni-fn-tag mono">${solved.fn}</span>
              </div>
            </div>
            <div class="uni-w mono uni-cell-edit" tabindex="0" data-edit-cell="w" data-edit-value="${wOk ? editableW : ''}" data-row-id="${row.id}"${weightAttrs}${weightTitle}>${wHtml}</div>
          </div>`;
      }).join('');
      dock.updatePreview(preview, showsAssistance);
    };
    const rows = getTableRows(core);
    renderRows(standardRmRows, rows.filter((row) => row.rm < 20), calculatorDocks.standard);
    renderRows(enduranceRmRows, rows.filter((row) => row.rm >= 20), calculatorDocks.endurance, 4);
  }

  // Mode B (% Table removed — guarded if present)
  const pctTbl = document.getElementById('out-pct-table');
  if (pctTbl) {
    pctTbl.innerHTML = `
      <thead><tr><th>%</th><th class="num">kg</th><th class="num">BPreps</th><th class="num">BPreps95</th></tr></thead>
      <tbody>
        ${PERCENTAGE_TABLE_ROWS.map((r) => {
          const kg = env.PCT_WEIGHT(r.pct, intW, activeMax);
          return `<tr>
            <td class="mono muted">${r.pct}</td>
            <td class="num mono" data-fx-id="pct-${r.pct}" data-fx-fn="PCT_WEIGHT" data-fx-call="PCT_WEIGHT(${r.pct}, intW, predMax)"><strong>${fmtKg(kg, 0)}</strong></td>
            <td class="num mono">${r.bpReps < 10 ? r.bpReps.toFixed(1) : Math.round(r.bpReps)}</td>
            <td class="num mono muted">${r.bpReps95 === null ? '—' : r.bpReps95 < 10 ? r.bpReps95.toFixed(1) : Math.round(r.bpReps95)}</td>
          </tr>`;
        }).join('')}
      </tbody>`;
  }

  // Mode C: Group Reps
  const g = state.group;
  const ws = [0, 1, 2, 3].map((i) => g.start + i * g.step);
  const recs = ws.map((w) => env.RECORD(w, intW, state.reps, state.curve));

  document.getElementById('out-group-w').innerHTML = `
    <thead><tr><th>RM</th>${ws.map((w) => `<th class="num mono">${w}kg</th>`).join('')}</tr></thead>
    <tbody>
      <tr><td><strong>1RM</strong></td>${recs.map((r) => `<td class="num mono"><strong>${Math.round(r)}</strong></td>`).join('')}</tr>
      ${[10, 15, 18, 20, 30]
        .map(
          (rm) => `<tr><td class="mono muted">${rm}-RM</td>${recs
            .map((r) => `<td class="num mono">${fmt(env.floor(env.XRM(rm + state.ease, intW, r, state.curve), 1), 0)}</td>`)
            .join('')}</tr>`
        )
        .join('')}
    </tbody>`;

  const fixedLoads = [0, 1, 2, 3, 4, 5].map((i) => g.fixedTop - i * 5);
  document.getElementById('out-group-r').innerHTML = `
    <thead><tr><th>Load</th>${ws.map((w) => `<th class="num mono">${w}kg</th>`).join('')}</tr></thead>
    <tbody>
      ${fixedLoads
        .map(
          (ld) => `<tr><td class="mono muted">${ld} kg</td>${recs
            .map((r) => `<td class="num mono">${fmt(env.floor(env.REPS(ld, intW, 0, r, state.curve), 1), 0)}</td>`)
            .join('')}</tr>`
        )
        .join('')}
    </tbody>`;
}

function renderDropSetLadder(core) {
  const { env, intW, activeMax, rec20 } = core;
  const rA1 = env.LOOKUP_REPS(state.lk1, intW, activeMax);
  const rV1 = env.REPSV3(state.lk1, intW, rec20);
  const lk1a = document.getElementById('out-lk1-a');
  const lk1v = document.getElementById('out-lk1-v');
  if (lk1a) lk1a.textContent = Number.isFinite(rA1) ? `${rA1.toFixed(1)}-RM` : '--';
  if (lk1v) lk1v.textContent = fmt(rV1, 1);

  const ladderEl = document.getElementById('out-ladder-rows');
  if (ladderEl) {
    const ladderRest = [1, 2, 3].map((i) => state.lk1 - i * state.lkStep);
    ladderEl.innerHTML = ladderRest
      .map((ld, index) => {
        const drop = index + 1;
        const rA = env.LOOKUP_REPS(ld, intW, activeMax);
        const rV = env.REPSV3(ld, intW, rec20);
        return `
          <div class="${Number.isFinite(rA) ? 'lk-rm-dark' : 'lk-rm-dash'} mono" data-fx-id="lad-a-${drop}" data-fx-fn="LOOKUP_REPS" data-fx-call="LOOKUP_REPS(lk1 - ${drop} * lkStep, intW, predMax)">${Number.isFinite(rA) ? rA.toFixed(1) + '-RM' : '--'}</div>
          <div class="kg-cell mono">${fmtKg(ld)}</div>
          <div></div>
          <div class="lk-v3 mono" data-fx-id="lad-v-${drop}" data-fx-fn="REPSV3" data-fx-call="REPSV3(lk1 - ${drop} * lkStep, intW, rec20)">${fmt(rV, 1)}</div>`;
      })
      .join('');
  }
}

/* ==================== CALC GRAPH ==================== */
const graphViews = {
  list: { label: 'Active list, weight in kilograms by RM', render: renderActiveListChart },
  models: { label: 'Strength models, weight in kilograms by RM', render: renderStrengthModelsChart },
  'max-reps': { label: 'Maximum reps by weight in kilograms', render: renderMaxRepsChart },
};
const graphButtons = document.querySelectorAll('[data-graph-view]');
const graphKeys = document.querySelectorAll('[data-graph-key]');
const graphSvg = document.getElementById('calcGraph');
const graphReadout = document.getElementById('graphReadout');
const graphTip = document.getElementById('calcGraphTip');
const graphWrap = document.getElementById('calcGraphWrap');
const graphEmpty = document.getElementById('calcGraphEmpty');

graphButtons.forEach((button) => {
  button.addEventListener('click', () => {
    state.graphView = button.dataset.graphView;
    save();
    renderCalcGraph(getCore());
  });
});

function renderCalcGraph(core) {
  const view = Object.hasOwn(graphViews, state.graphView) ? state.graphView : 'list';
  const chart = graphViews[view];
  graphButtons.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.graphView === view)));
  graphKeys.forEach((key) => key.classList.toggle('hidden', key.dataset.graphKey !== view));
  graphTip.classList.add('hidden');
  graphReadout.textContent = 'Tap or hover';
  graphSvg.replaceChildren();
  graphSvg.setAttribute('aria-label', chart.label);
  chart.render(graphSvg, core);
  const empty = !graphSvg.hasChildNodes();
  graphSvg.classList.toggle('hidden', empty);
  graphEmpty.classList.toggle('hidden', !empty);
}

function renderActiveListChart(svg, core) {
  const { env, intW, activeMax, rec20 } = core;
  const W = 420, H = 205, pad = { top: 20, right: 18, bottom: 26, left: 40 };
  const pw = W - pad.left - pad.right, ph = H - pad.top - pad.bottom;

  // Keep the active graph aligned with the table's editable rows.
  const listWeights = new Map(rmSpectra.flatMap(({ stopValues }) => stopValues).map((rm) => [rm, null]));
  for (const { rm, pinnedW } of getTableRows(core)) listWeights.set(rm, pinnedW);
  const listPts = [...listWeights].map(([rm, weight]) => {
      const w = weight ?? solveWeightForRm(rm, intW, activeMax, rec20, env).val;
      return Number.isFinite(rm) && Number.isFinite(w) ? { r: rm, w } : null;
    })
    .filter(Boolean)
    .sort((a, b) => a.r - b.r);

  if (!listPts.length) return;
  const minR = Math.min(1, listPts[0].r);
  const maxR = Math.max(minR + 5, listPts[listPts.length - 1].r);
  const spanR = maxR - minR;

  // Smooth curve backbone across [minR, maxR]
  const pts = [];
  const steps = 60;
  for (let i = 0; i <= steps; i++) {
    const r = minR + (spanR * i) / steps;
    const w = solveWeightForRm(r, intW, activeMax, rec20, env).val;
    if (Number.isFinite(w)) pts.push({ r, w });
  }
  if (!pts.length) return;

  const ys = [...pts.map((p) => p.w), ...listPts.map((p) => p.w), state.weight].filter(Number.isFinite);
  const minY = Math.floor((Math.min(...ys) * 0.92) / 5) * 5;
  const maxY = Math.ceil((Math.max(...ys) * 1.06) / 5) * 5;
  const spanY = Math.max(10, maxY - minY);
  const sx = (r) => pad.left + ((r - minR) / spanR) * pw;
  const sy = (w) => pad.top + (1 - (w - minY) / spanY) * ph;

  const lineD = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${sx(p.r).toFixed(1)},${sy(p.w).toFixed(1)}`).join(' ');

  let grid = '';
  for (let i = 0; i <= 3; i++) {
    const val = minY + (spanY * i) / 3;
    const yy = sy(val);
    grid += `<line x1="${pad.left}" y1="${yy}" x2="${W - pad.right}" y2="${yy}" stroke="var(--line)" opacity="0.6"/>`;
    grid += `<text x="${pad.left - 6}" y="${yy + 3.5}" text-anchor="end" fill="#9aa0a6" font-size="9.5" font-family="JetBrains Mono">${Math.round(val)}</text>`;
  }

  // Plot every list point as a crisp dot + non-overlapping numeric label (weight)
  let ptDots = '';
  let lastLblX = -999;
  listPts.forEach((p, idx) => {
    const cx = sx(p.r);
    const cy = sy(p.w);
    ptDots += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="2.8" fill="var(--bg)" stroke="var(--red)" stroke-width="1.6"/>`;
    const isLast = idx === listPts.length - 1;
    if (cx - lastLblX >= 28 || (isLast && cx - lastLblX >= 18)) {
      const lbl = Math.round(p.w);
      const rmTag = p.r % 1 === 0 ? `${p.r}` : p.r.toFixed(1);
      ptDots += `<text x="${cx.toFixed(1)}" y="${(cy - 6).toFixed(1)}" text-anchor="middle" fill="var(--text)" font-size="8.5" font-weight="600" font-family="JetBrains Mono">${lbl}</text>`;
      grid += `<text x="${cx.toFixed(1)}" y="${H - 6}" text-anchor="middle" fill="#9aa0a6" font-size="8.5" font-family="JetBrains Mono">${rmTag}</text>`;
      lastLblX = cx;
    }
  });

  const recX = sx(Math.max(minR, Math.min(maxR, state.reps)));
  const recY = sy(state.weight);

  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = `
    ${grid}
    <path d="${lineD}" fill="none" stroke="var(--red)" stroke-width="1.8" stroke-linecap="round"/>
    ${ptDots}
    <circle cx="${recX.toFixed(1)}" cy="${recY.toFixed(1)}" r="4.5" fill="var(--red)" stroke="#ffffff" stroke-width="2"/>
    <line id="miniGuide" x1="0" y1="${pad.top}" x2="0" y2="${H - pad.bottom}" stroke="#9aa0a6" stroke-dasharray="3 3" opacity="0"/>
    <circle id="miniDot" cx="0" cy="0" r="4" fill="#222" stroke="#fff" stroke-width="1.5" opacity="0"/>
    <rect id="miniHit" x="${pad.left}" y="${pad.top}" width="${pw}" height="${ph}" fill="transparent" style="cursor:crosshair"/>
  `;

  const hit = svg.querySelector('#miniHit');
  const guide = svg.querySelector('#miniGuide');
  const dot = svg.querySelector('#miniDot');

  const update = (clientX) => {
    const rect = svg.getBoundingClientRect();
    const rx = ((clientX - rect.left) / rect.width) * W;
    const rawR = Math.max(minR, Math.min(maxR, minR + ((rx - pad.left) / pw) * spanR));
    // Snap hover to nearest list point if close, else rounded rep
    let best = listPts[0];
    let bestD = Infinity;
    for (const p of listPts) {
      const d = Math.abs(p.r - rawR);
      if (d < bestD) { bestD = d; best = p; }
    }
    const r = bestD <= spanR * 0.03 ? best.r : Math.round(rawR * 2) / 2;
    const w = solveWeightForRm(r, intW, activeMax, rec20, env).val;
    if (!Number.isFinite(w)) return;
    const gx = sx(r), gy = sy(w);
    guide.setAttribute('x1', gx);
    guide.setAttribute('x2', gx);
    guide.setAttribute('opacity', '0.8');
    dot.setAttribute('cx', gx);
    dot.setAttribute('cy', gy);
    dot.setAttribute('opacity', '1');
    graphReadout.textContent = `${r % 1 === 0 ? r : r.toFixed(1)}-RM → ${fmtKg(w)}`;
  };

  hit.addEventListener('pointermove', (e) => update(e.clientX));
  hit.addEventListener('pointerdown', (e) => update(e.clientX));
  hit.addEventListener('pointerleave', () => {
    guide.setAttribute('opacity', '0');
    dot.setAttribute('opacity', '0');
    graphReadout.textContent = 'Tap or hover';
  });
}

function renderMaxRepsChart(svg, { env, intW, activeMax }) {
  const bW = 420, bH = 205, bp = { top: 14, right: 20, bottom: 26, left: 40 };
  const bpw = bW - bp.left - bp.right, bph = bH - bp.top - bp.bottom;
  const s1 = [], s2 = [];
  PERCENTAGE_TABLE_ROWS.forEach((row) => {
    const kg = env.PCT_WEIGHT(row.pct, intW, activeMax);
    if (!Number.isFinite(kg)) return;
    if (row.bpReps <= 80) s1.push({ x: kg, y: row.bpReps });
    if (row.bpReps95 !== null && row.bpReps95 <= 80) s2.push({ x: kg, y: row.bpReps95 });
  });
  const xs = [...s1, ...s2].map((p) => p.x);
  if (!xs.length) return;
  const minX = Math.floor(Math.min(...xs) / 10) * 10;
  const maxX = Math.ceil(Math.max(...xs) / 10) * 10;
  const spanX = Math.max(10, maxX - minX);
  const bsx = (x) => bp.left + ((x - minX) / spanX) * bpw;
  const bsy = (y) => bp.top + (1 - y / 80) * bph;

  let bGrid = '';
  [0, 20, 40, 60, 80].forEach((y) => {
    const yy = bsy(y);
    bGrid += `<line x1="${bp.left}" y1="${yy}" x2="${bW - bp.right}" y2="${yy}" stroke="var(--line)"/>`;
    bGrid += `<text x="${bp.left - 6}" y="${yy + 3.5}" text-anchor="end" fill="#9aa0a6" font-size="10" font-family="JetBrains Mono">${y}</text>`;
  });
  for (let i = 0; i <= 4; i++) {
    const x = minX + (spanX * i) / 4;
    bGrid += `<text x="${bsx(x)}" y="${bH - 6}" text-anchor="middle" fill="#9aa0a6" font-size="10" font-family="JetBrains Mono">${Math.round(x)}kg</text>`;
  }
  const drawBp = (arr, color) => {
    const d = arr.map((p, i) => `${i === 0 ? 'M' : 'L'}${bsx(p.x).toFixed(1)},${bsy(p.y).toFixed(1)}`).join(' ');
    const dots = arr.map((p) => `<circle cx="${bsx(p.x).toFixed(1)}" cy="${bsy(p.y).toFixed(1)}" r="2.8" fill="${color}"/>`).join('');
    return `<path d="${d}" fill="none" stroke="${color}" stroke-width="2"/>${dots}`;
  };
  svg.setAttribute('viewBox', `0 0 ${bW} ${bH}`);
  svg.innerHTML = bGrid + drawBp(s1, 'var(--amber)') + drawBp(s2, 'var(--teal)');
}

function renderStrengthModelsChart(svg, { env, intW, activeMax, rec20 }) {
  document.getElementById('diagCurveName').textContent = state.curve;
  const W = 420, H = 205, pad = { top: 14, right: 18, bottom: 26, left: 44 };
  const pw = W - pad.left - pad.right, ph = H - pad.top - pad.bottom;

  const pH = [], pV = [], pE = [];
  for (let r = 1; r <= 14; r += 0.5) { const y = env.XRMV3H(intW, activeMax, r); if (Number.isFinite(y)) pH.push({ r, y }); }
  for (let r = 5; r <= 24; r += 0.5) { const y = env.XRMV3(r, intW, rec20); if (Number.isFinite(y)) pV.push({ r, y }); }
  for (let r = 1; r <= 55; r += 1) { const y = env.XRM(r, intW, activeMax, state.curve); if (Number.isFinite(y)) pE.push({ r, y }); }

  const allY = [...pH, ...pV, ...pE].map((p) => p.y);
  if (!allY.length) return;
  const minY = Math.min(0, Math.floor(Math.min(...allY) / 10) * 10);
  const maxY = Math.ceil((Math.max(...allY) * 1.05) / 10) * 10;
  const spanY = Math.max(10, maxY - minY);
  const sx = (r) => pad.left + ((r - 1) / 54) * pw;
  const sy = (y) => pad.top + (1 - (y - minY) / spanY) * ph;
  const toD = (arr) => arr.map((p, i) => `${i === 0 ? 'M' : 'L'}${sx(p.r).toFixed(1)},${sy(p.y).toFixed(1)}`).join(' ');

  let grid = '';
  for (let i = 0; i <= 4; i++) {
    const val = minY + (spanY * i) / 4;
    const yy = sy(val);
    grid += `<line x1="${pad.left}" y1="${yy}" x2="${W - pad.right}" y2="${yy}" stroke="var(--line)"/>`;
    grid += `<text x="${pad.left - 6}" y="${yy + 3.5}" text-anchor="end" fill="#9aa0a6" font-size="10" font-family="JetBrains Mono">${Math.round(val)}</text>`;
  }
  [1, 10, 20, 30, 40, 55].forEach((r) => {
    grid += `<text x="${sx(r)}" y="${H - 6}" text-anchor="middle" fill="#9aa0a6" font-size="10" font-family="JetBrains Mono">${r}RM</text>`;
  });

  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = `
    ${grid}
    <path d="${toD(pE)}" fill="none" stroke="var(--amber)" stroke-width="1.8" stroke-dasharray="4 3"/>
    <path d="${toD(pV)}" fill="none" stroke="var(--blue)" stroke-width="2.2"/>
    <path d="${toD(pH)}" fill="none" stroke="var(--red)" stroke-width="2.4"/>
    <line id="fGuide" x1="0" y1="${pad.top}" x2="0" y2="${H - pad.bottom}" stroke="#6b7280" stroke-dasharray="3 3" opacity="0"/>
    <rect id="fHit" x="${pad.left}" y="${pad.top}" width="${pw}" height="${ph}" fill="transparent" style="cursor:crosshair"/>
  `;

  const hit = svg.querySelector('#fHit');
  const guide = svg.querySelector('#fGuide');
  const update = (e) => {
    const rect = svg.getBoundingClientRect();
    const rx = ((e.clientX - rect.left) / rect.width) * W;
    const r = Math.max(1, Math.min(55, Math.round(1 + ((rx - pad.left) / pw) * 54)));
    guide.setAttribute('x1', sx(r));
    guide.setAttribute('x2', sx(r));
    guide.setAttribute('opacity', '0.7');
    const wH = r <= 14 ? env.XRMV3H(intW, activeMax, r) : NaN;
    const wV = r >= 5 && r <= 24 ? env.XRMV3(r, intW, rec20) : NaN;
    const wE = env.XRM(r, intW, activeMax, state.curve);
    graphTip.innerHTML = `<strong>${r}-RM</strong><br>` +
      (Number.isFinite(wH) ? `1–14RM: ${fmtKg(wH)}<br>` : '') +
      (Number.isFinite(wV) ? `5–20RM: ${fmtKg(wV)}<br>` : '') +
      `${state.curve}: ${fmtKg(wE)}`;
    graphTip.classList.remove('hidden');
    const bounds = graphWrap.getBoundingClientRect();
    const left = Math.max(0, Math.min(e.clientX - bounds.left + 10, bounds.width - graphTip.offsetWidth));
    graphTip.style.left = `${left}px`;
    graphTip.style.top = `${Math.max(6, e.clientY - bounds.top - 10)}px`;
  };
  hit.addEventListener('pointermove', update);
  hit.addEventListener('pointerdown', update);
  hit.addEventListener('pointerleave', () => {
    guide.setAttribute('opacity', '0');
    graphTip.classList.add('hidden');
  });
}

function renderDiagramsPage(core) {
  renderCalcGraph(core);
  const { env, intW, activeMax, recType } = core;
  const protos = {
    upper: [
      { rm: 4, reps: 3, drop: 0 },
      { rm: 4, reps: 3, drop: 3 },
      { rm: 4, reps: 6, drop: 6 },
      { rm: 8, reps: 6, drop: 6 },
    ],
    lower: [
      { rm: 4, reps: 3, drop: 0 },
      { rm: 4, reps: 3, drop: 3 },
      { rm: 8, reps: 6, drop: 6 },
    ],
    long: [
      { rm: 45, reps: 10 },
      { rm: 30, reps: 8 },
      { rm: 18, reps: 6 },
      { rm: 13, reps: 4 },
      { rm: 6, reps: 2 },
      { rm: 5, reps: 2 },
    ],
    accel: [
      { rm: 30, reps: 8 },
      { rm: 11, reps: 6 },
    ],
  };
  const rows = protos[state.protoTab] || protos.upper;
  document.getElementById('out-proto').innerHTML = `
    <thead><tr><th>Intensity</th><th class="num">Weight</th><th class="num">Work</th><th class="num">Est. Rec</th></tr></thead>
    <tbody>
      ${rows
        .map((r) => {
          const w = env.floor(env.XRM(r.rm, intW, activeMax, state.curve), state.interval);
          const nr = env.DROP_REC(recType, r.drop || 0);
          return `<tr>
            <td class="mono"><strong>${r.rm}-RM</strong></td>
            <td class="num mono"><strong>${fmtKg(w)}</strong></td>
            <td class="num mono">${r.reps} reps</td>
            <td class="num mono muted">${fmt(nr, 1)}</td>
          </tr>`;
        })
        .join('')}
    </tbody>`;
}

/* ==================== BENCHMARKS ==================== */
function renderBenchmarks(core) {
  const { env, lfw } = core;
  const container = document.getElementById('out-benchmarks');
  container.innerHTML = state.benchmarks
    .map((b, idx) => {
      const bwp = b.synced ? state.bwp : b.bwp;
      const curve = b.synced ? state.curve : b.type;
      const lvl2 = b.synced ? state.benchmark : b.lvl2;
      const lvl1 = lvl2 / 2;
      const exW = b.synced ? state.weight : b.exW;
      const reps = b.synced ? state.reps : b.reps;

      const fatLifted = (state.bw - lfw) * bwp;
      const hasIn = exW !== null && exW !== '' && reps !== null && reps !== '';
      const lfRec = hasIn ? env.RECORD(Number(exW) + fatLifted, lfw * bwp, Number(reps), curve) : NaN;
      const level = Number.isFinite(lfRec) ? env.LEVEL_SCORE(lfRec, lfw, bwp, lvl1) : NaN;

      const target1Rm = env.TARGET_REC(lvl2, state.atLevel, lfw, state.bw, bwp);
      const targetXrm = env.XRM(state.benchXrm, state.bw * bwp, target1Rm, curve);
      const col = levelColors(level);

      return `<div class="bench-item">
        <div class="bench-top">
          <div>
            <span class="bench-name">${b.synced ? 'Custom (Active)' : b.name}</span>
            <span class="bench-curve">${curve} · ${Math.round(bwp * 100)}% BW</span>
          </div>
          <span class="lvl-badge" style="background:${col.bg};color:${col.fg};">Lv ${fmt(level, 2)}</span>
        </div>
        <div class="bench-row">
          <div class="bench-inputs">
            ${
              b.synced
                ? `<span class="mono muted">${fmtKg(exW)} × ${reps}</span>`
                : `<input class="red-in sm box-sm b-exw" data-idx="${idx}" type="number" step="1" placeholder="—" value="${exW ?? ''}"/>
                   <span class="muted">×</span>
                   <input class="red-in sm box-sm b-reps" data-idx="${idx}" type="number" step="1" placeholder="—" value="${reps ?? ''}"/>`
            }
          </div>
          <div class="bench-stats mono">
            <div><span>Rec</span> <strong>${fmtKg(target1Rm, 0)}</strong></div>
            <div><span>${state.benchXrm}RM</span> <strong>${fmtKg(targetXrm, 0)}</strong></div>
          </div>
        </div>
      </div>`;
    })
    .join('');

  container.querySelectorAll('.b-exw').forEach((inp) =>
    inp.addEventListener('change', (e) => {
      state.benchmarks[Number(e.target.dataset.idx)].exW = e.target.value === '' ? null : Number(e.target.value);
      save();
      renderAll(true);
    })
  );
  container.querySelectorAll('.b-reps').forEach((inp) =>
    inp.addEventListener('change', (e) => {
      state.benchmarks[Number(e.target.dataset.idx)].reps = e.target.value === '' ? null : Number(e.target.value);
      save();
      renderAll(true);
    })
  );
}

/* ==================== FORMULAS PAGE ==================== */
function renderFormulasPage(core) {
  const { env, sysVars } = core;

  const scratchRes = evalExpression(state.scratchExpr, env);
  const scratchEl = document.getElementById('out-scratch');
  if (scratchRes.ok) {
    const valStr = typeof scratchRes.value === 'number' ? fmt(scratchRes.value, 3) : String(scratchRes.value);
    scratchEl.textContent = `= ${valStr}`;
    scratchEl.className = 'scratch-result mono';
  } else {
    scratchEl.textContent = `Error: ${scratchRes.error}`;
    scratchEl.className = 'scratch-result err mono';
  }

  document.getElementById('out-pinned-manage').innerHTML = state.pinnedFormulas
    .map((expr, idx) => `<span class="pin-chip">${expr} <button type="button" data-unpin="${idx}">×</button></span>`)
    .join('');
  document.querySelectorAll('[data-unpin]').forEach((b) =>
    b.addEventListener('click', () => {
      state.pinnedFormulas.splice(Number(b.dataset.unpin), 1);
      save();
      renderAll(true);
    })
  );

  document.getElementById('out-sysvars').innerHTML = Object.entries(sysVars)
    .map(([k, v]) => `<div class="sysvar-chip"><strong>${k}</strong><span>${typeof v === 'number' ? fmt(v, 1) : `"${v}"`}</span></div>`)
    .join('');

  document.getElementById('out-named-vars').innerHTML = DEFAULT_NAMED_VARS.map((variable) => `
    <div class="var-row">
      <div class="var-left">
        <div class="var-name">${variable.name} = ${env[variable.name]}</div>
        <div class="var-desc">${variable.desc}</div>
      </div>
    </div>`
  ).join('');
  const namedFunctions = document.getElementById('out-named-fns');
  if (!namedFunctions.children.length) {
    namedFunctions.innerHTML = DEFAULT_NAMED_FUNCTIONS.map((fn) => `
      <div class="fn-card">
        <div class="fn-sig"></div>
        <div class="fn-desc">${fn.desc}</div>
        <div class="formula-definition"></div>
      </div>`
    ).join('');
    DEFAULT_NAMED_FUNCTIONS.forEach((fn, index) => {
      const card = namedFunctions.children[index];
      card.querySelector('.fn-sig').append(createFormulaMath(`${fn.name}(${fn.params.join(', ')})`));
      card.querySelector('.formula-definition').append(createFormulaMath(fn.expr));
    });
  }
}

/* ==================== SYNC & EVENTS ==================== */
const liftPresets = [...document.querySelectorAll('#liftPresets .lift-pill')];

function syncLiftPreset() {
  liftPresets.forEach((button) => {
    const active = Math.abs(Number(button.dataset.bwp) - state.bwp) < 1e-6;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
}

function syncUI() {
  document.getElementById('in-bw').value = state.bw;
  syncBodyWeightDisplay();
  syncUiScale();
  document.getElementById('in-weight').value = state.weight;
  document.getElementById('in-reps').value = state.reps;
  syncRepOptions();
  document.getElementById('in-bwp').value = state.bwp;
  document.getElementById('in-lk1').value = state.lk1;
  document.getElementById('in-lkstep').value = state.lkStep;
  const rng = state.ranges || DEFAULT_STATE.ranges;
  const rH = document.getElementById('in-rng-heavy');
  if (rH) rH.value = rng.heavyMax;
  const rM = document.getElementById('in-rng-mid');
  if (rM) rM.value = rng.midMax;
  const fH = document.getElementById('in-fn-heavy');
  if (fH) fH.value = rng.heavyFn;
  const fM = document.getElementById('in-fn-mid');
  if (fM) fM.value = rng.midFn;
  const fHi = document.getElementById('in-fn-high');
  if (fHi) fHi.value = rng.highFn;
  syncFormulaChoices();
  document.getElementById('in-atlevel').value = state.atLevel;
  document.getElementById('in-benchxrm').value = state.benchXrm;
  document.getElementById('in-curve').value = state.curve;
  document.getElementById('in-bf').value = state.bf;
  document.getElementById('in-interval').value = state.interval;
  document.getElementById('in-ease').value = state.ease;
  document.getElementById('in-addition').value = state.addition;
  document.getElementById('in-custommax').value = state.customMax;
  const tblCustom = document.getElementById('in-table-custom');
  if (tblCustom) tblCustom.value = state.customMax;
  document.getElementById('in-benchmark').value = state.benchmark;
  document.getElementById('in-g-start').value = state.group.start;
  document.getElementById('in-g-step').value = state.group.step;
  document.getElementById('in-g-fixed').value = state.group.fixedTop;
  document.getElementById('in-scratch').value = state.scratchExpr;
  document.getElementById('toggle-context-help').setAttribute('aria-pressed', String(state.showTutorials));
  document.getElementById('toggle-quick-reach').setAttribute('aria-pressed', String(state.quickReach));
  document.getElementById('in-round-table-weights').checked = state.roundTableWeights;
  document.getElementById('in-dev-mode').checked = state.developerMode;
  document.getElementById('in-tut-voice').value = state.tutVoice || 'teddy';
  document.documentElement.dataset.theme = state.theme || 'light';
  document.body.classList.toggle('hide-dev-ver', !state.developerMode);
  document.getElementById('experimentalSettings').classList.toggle('hidden', !state.developerMode);
  document.querySelectorAll('[data-ver]').forEach((el) => {
    const k = el.dataset.ver;
    if (COMPONENT_VERSIONS[k]) el.textContent = COMPONENT_VERSIONS[k];
  });
  syncReachLayout();

  document.getElementById('in-screen-width').value = state.screenWidth || 100;
  document.getElementById('in-set-width').value = state.screenWidth || 100;
  document.getElementById('startWidthVal').textContent = `${state.screenWidth || 100}%`;
  document.getElementById('setWidthVal').textContent = `${state.screenWidth || 100}%`;

  document.getElementById('in-top-drop').value = state.topDrop || 0;
  document.getElementById('in-set-drop').value = state.topDrop || 0;
  document.getElementById('startDropVal').textContent = `${state.topDrop || 0} px`;
  document.getElementById('setDropVal').textContent = `${state.topDrop || 0}px`;

  document.body.classList.toggle('hide-tutorials', !state.showTutorials);
  document.querySelectorAll('.v-pill').forEach((b) => b.classList.toggle('active', b.dataset.voice === state.tutVoice));
  document.querySelectorAll('.theme-pill[data-theme]').forEach((b) => b.classList.toggle('active', b.dataset.theme === (state.theme || 'light')));
  document.querySelectorAll('.hand-pill').forEach((b) => b.classList.toggle('active', b.dataset.hand === (state.handMode || 'center')));

  syncLiftPreset();
  syncProfile();
  syncCalculatorVisibility();
  syncSettingPlacement();

  document.getElementById('tutorialFooter').classList.toggle('hidden', state.page !== 'calc');
  document.querySelectorAll('.page').forEach((p) => p.classList.toggle('active', p.id === `page-${state.page}`));

  document.querySelectorAll('.proto-pill').forEach((b) => b.classList.toggle('active', b.dataset.proto === state.protoTab));

  if (fxSelectedId && !getSelectedFxResult()) refreshFxBar();
}

function renderAll(skipSync = false) {
  if (!skipSync) syncUI();
  const core = getCore();
  renderCalc(core);
  renderDropSetLadder(core);
  renderDiagramsPage(core);
  renderBenchmarks(core);
  renderFormulasPage(core);
  if (typeof refreshFxBar === 'function') refreshFxBar(core);
}

function bindNum(id, setter) {
  const el = document.getElementById(id);
  if (!el) return;
  el.addEventListener('input', () => {
    const v = Number(el.value);
    if (!Number.isFinite(v)) return;
    lastSolverErr = '';
    setter(v);
    save();
    renderAll(true);
  });
}

const rangeCutoffInputs = {
  'in-rng-heavy': { key: 'heavyMax', title: 'Heavy range', next: 'Mid range' },
  'in-rng-mid': { key: 'midMax', title: 'Mid range', next: 'Endurance' },
};
const rangeCutoffWarning = document.getElementById('rangeCutoffWarning');
const rangeCutoffTitle = document.getElementById('rangeCutoffTitle');
const rangeCutoffChange = document.getElementById('rangeCutoffChange');
const rangeCutoffDescription = document.getElementById('rangeCutoffDescription');
const rangeCutoffCancel = rangeCutoffWarning.querySelector('[value="cancel"]');
const rangeCutoffApply = rangeCutoffWarning.querySelector('[value="apply"]');
let pendingRangeCutoff = null;

function rangeCutoffBounds(key) {
  return key === 'heavyMax'
    ? { min: 1, max: Math.ceil(state.ranges.midMax) - 1 }
    : { min: Math.floor(state.ranges.heavyMax) + 1 };
}

function requestRangeCutoff(input) {
  const { key, title, next } = rangeCutoffInputs[input.id];
  const previous = state.ranges[key];
  const proposed = input.valueAsNumber;
  input.value = previous;
  if (!Number.isFinite(proposed) || proposed === previous || pendingRangeCutoff) return;

  const { min, max } = rangeCutoffBounds(key);
  const valid = Number.isSafeInteger(proposed) && proposed >= min && (max === undefined || proposed <= max);
  pendingRangeCutoff = { input, key, proposed, valid };
  rangeCutoffTitle.textContent = valid ? `Change ${title.toLowerCase()} cutoff?` : `Check the ${title.toLowerCase()} cutoff`;
  rangeCutoffChange.textContent = `${previous} RM → ${proposed} RM`;
  rangeCutoffDescription.textContent = valid
    ? `Each formula is intended for its rep range. ${title} includes the cutoff. Changing where ${next} begins can change estimated weights and reps.`
    : `Enter a whole number ${max === undefined ? `of ${min} or more` : `from ${min} to ${max}`}. The Heavy cutoff must stay below the Mid cutoff.`;
  const formula = state.ranges[key === 'heavyMax' ? 'heavyFn' : 'midFn'];
  if (valid && proposed >= 20 && formula === 'XRMV3H') {
    rangeCutoffDescription.append(' XRMV3H cannot estimate loads at 20 RM or higher.');
  }
  rangeCutoffApply.hidden = !valid;
  rangeCutoffCancel.textContent = valid ? 'Cancel' : 'OK';
  rangeCutoffWarning.returnValue = '';
  rangeCutoffWarning.showModal();
  positionControlPopup(rangeCutoffWarning, input);
}

rangeCutoffWarning.addEventListener('close', () => {
  const { input, key, proposed, valid } = pendingRangeCutoff;
  pendingRangeCutoff = null;
  if (valid && rangeCutoffWarning.returnValue === 'apply') {
    state.ranges[key] = proposed;
    lastSolverErr = '';
    save();
    renderAll();
  }
  input.focus({ preventScroll: true });
});

for (const [id, { key }] of Object.entries(rangeCutoffInputs)) {
  const input = document.getElementById(id);
  input.addEventListener('blur', () => requestRangeCutoff(input));
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      input.blur();
    } else if (event.key === 'Escape' && input.value !== String(state.ranges[key])) {
      event.preventDefault();
      input.value = state.ranges[key];
    }
  });
}

bindNum('in-bw', (value) => {
  state.bw = value;
  syncMiniBodyWeight();
});
bindNum('in-weight', (v) => (state.weight = v));
const repModeButtons = document.querySelectorAll('[data-rep-mode]');
const repFractionButtons = document.querySelectorAll('[data-rep-fraction]');
const repFractions = { 0.25: '¼', 0.5: '½', 0.75: '¾' };

function repFractionLabel(value) {
  const fraction = Math.round((value - Math.floor(value)) * 100) / 100;
  const label = repFractions[fraction];
  return label ? `${label} ${state.repMode === 'estimated' ? 'left' : 'done'}` : '';
}

function syncRepOptions() {
  const estimated = state.repMode === 'estimated';
  document.getElementById('rep-mode-hint').textContent = estimated ? 'Total reps you think you could do' : 'Reps completed';
  for (const button of repModeButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.repMode === state.repMode));
  }
  for (const button of repFractionButtons) {
    const fraction = Number(button.dataset.repFraction);
    button.textContent = `${String(fraction).slice(1)} ${repFractionLabel(fraction)}`;
    button.setAttribute('aria-pressed', String(Math.abs(state.reps % 1 - fraction) < 1e-8));
  }
}

repModeButtons.forEach((button) => {
  button.addEventListener('click', () => {
    state.repMode = button.dataset.repMode;
    syncRepOptions();
    save();
  });
});
repFractionButtons.forEach((button) => {
  button.addEventListener('click', () => {
    const fraction = button.getAttribute('aria-pressed') === 'true' ? 0 : Number(button.dataset.repFraction);
    state.reps = Math.floor(state.reps) + fraction;
    save();
    renderAll();
  });
});
const repsInput = document.getElementById('in-reps');
repsInput.addEventListener('input', () => {
  if (!repsInput.validity.valid || !Number.isFinite(repsInput.valueAsNumber)) return;
  lastSolverErr = '';
  state.reps = repsInput.valueAsNumber;
  syncRepOptions();
  save();
  renderAll(true);
});
repsInput.addEventListener('blur', () => { repsInput.value = state.reps; });
bindNum('in-bwp', (v) => { state.bwp = v; syncLiftPreset(); });
bindNum('in-lk1', (v) => (state.lk1 = v));
bindNum('in-lkstep', (v) => (state.lkStep = v));
['in-fn-heavy', 'in-fn-mid', 'in-fn-high'].forEach((id) => {
  const sel = document.getElementById(id);
  if (!sel) return;
  sel.addEventListener('change', (e) => {
    if (id === 'in-fn-heavy') state.ranges.heavyFn = e.target.value;
    if (id === 'in-fn-mid') state.ranges.midFn = e.target.value;
    if (id === 'in-fn-high') state.ranges.highFn = e.target.value;
    save();
    renderAll(true);
  });
});

// Inline RM or Weight editing
const unifiedTable = document.getElementById('out-unified');
unifiedTable.addEventListener('keydown', (event) => {
  if (!event.target.matches('[data-edit-cell]') || !['Enter', ' '].includes(event.key)) return;
  event.preventDefault();
  event.target.click();
});
unifiedTable.addEventListener('click', (e) => {
  if (fxMode || suppressDialClick) return; // in fx mode or right after a dial drag, skip inline input
  const cell = e.target.closest('[data-edit-cell]');
  if (!cell || cell.querySelector('input')) return;

  const kind = cell.dataset.editCell; // 'rm' or 'w'
  const rowId = cell.dataset.rowId;
  const row = state.uniRows.find((r) => r.id === rowId);
  if (!row) return;

  const initVal = cell.dataset.editValue ? Number(cell.dataset.editValue) : NaN;

  const inp = document.createElement('input');
  inp.type = 'number';
  inp.step = kind === 'rm' ? '0.25' : 'any';
  inp.inputMode = 'decimal';
  inp.className = 'uni-inline-in';
  inp.value = Number.isFinite(initVal) ? initVal : '';
  cell.textContent = '';
  cell.appendChild(inp);
  inp.focus();

  let done = false;
  const commit = (cancel = false) => {
    if (done) return;
    done = true;
    if (cancel || inp.value.trim() === '') {
      renderAll(true);
      if (e.detail === 0) getEditableRowCell(row, kind)?.focus({ preventScroll: true });
      return;
    }
    const v = Number(inp.value);
    if (!Number.isFinite(v) || v === initVal) {
      renderAll(true);
      if (e.detail === 0) getEditableRowCell(row, kind)?.focus({ preventScroll: true });
      return;
    }
    commitRowEdit(row, kind, v, cell.closest('.uni-list'), e.detail === 0);
  };

  inp.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') { ev.preventDefault(); commit(false); }
    if (ev.key === 'Escape') { ev.preventDefault(); commit(true); }
  });
  inp.addEventListener('blur', () => commit(false));
});

bindNum('in-atlevel', (v) => (state.atLevel = v));
bindNum('in-benchxrm', (v) => (state.benchXrm = v));
bindNum('in-bf', (v) => (state.bf = v));
bindNum('in-interval', (v) => (state.interval = v));
bindNum('in-ease', (v) => (state.ease = v));
bindNum('in-addition', (v) => (state.addition = v));
bindNum('in-benchmark', (v) => (state.benchmark = v));
bindNum('in-g-start', (v) => (state.group.start = v));
bindNum('in-g-step', (v) => (state.group.step = v));
bindNum('in-g-fixed', (v) => (state.group.fixedTop = v));

const syncCustomMax = (e) => {
  state.customMax = e.target.value.trim() === '' ? '' : Number(e.target.value);
  document.getElementById('in-custommax').value = state.customMax;
  const tblCustom = document.getElementById('in-table-custom');
  if (tblCustom) tblCustom.value = state.customMax;
  save();
  renderAll(true);
};
document.getElementById('in-custommax').addEventListener('input', syncCustomMax);
document.getElementById('in-table-custom')?.addEventListener('input', syncCustomMax);

document.getElementById('in-curve').addEventListener('change', (e) => {
  state.curve = e.target.value;
  save();
  renderAll(true);
});

function openPage(page) {
  if (page !== 'calc' && !state.developerMode) return;
  state.page = page;
  if (page !== 'calc') closeCalculatorSection();
  syncUI();
  if (fxSelectedId) {
    fxSelectedId = null;
    fxDefinition.classList.add('hidden');
    refreshFxBar(getCore());
  }
  window.scrollTo(0, 0);
}

const bwControl = document.getElementById('bwControl');
const bwPinned = document.getElementById('bwPinned');
const bwPopup = document.getElementById('bwPopup');
const bwPopupControl = document.getElementById('bwPopupControl');
const bwPopupButton = document.getElementById('openBwPopup');
const bwPinButton = document.getElementById('toggleBwPin');
const miniBwValue = document.getElementById('miniBwValue');

function syncMiniBodyWeight() {
  miniBwValue.textContent = `${state.bw} kg`;
}

function syncBodyWeightDisplay() {
  syncMiniBodyWeight();
  const popup = state.bwDisplay === 'popup' && !tourActive;
  const container = popup ? bwPopupControl : bwPinned;
  if (bwControl.parentElement !== container) container.append(bwControl);
  bwPopupButton.classList.toggle('hidden', !popup);
  const pinAction = popup ? 'Pin body weight' : 'Unpin body weight';
  bwPinButton.setAttribute('aria-label', pinAction);
  bwPinButton.title = pinAction;
  bwPinButton.classList.toggle('active', !popup);
}

function setBodyWeightDisplay(display) {
  state.bwDisplay = display;
  save();
  syncBodyWeightDisplay();
  refreshFxBar(getCore());
}

bwPinButton.addEventListener('click', () => {
  const pin = bwPopup.open;
  if (pin) bwPopup.close();
  setBodyWeightDisplay(pin ? 'pinned' : 'popup');
  (pin ? bwPinButton : bwPopupButton).focus({ preventScroll: true });
});
function positionControlPopup(popup, trigger, beside = false, horizontalBounds) {
  if ((!popup.open && !popup.matches(':popover-open')) || !trigger) return;
  const zoom = popup.currentCSSZoom || 1;
  const anchor = trigger.getBoundingClientRect();
  const viewport = window.visualViewport;
  const inset = 8;
  const gap = 6;
  const viewportLeft = viewport?.offsetLeft || 0;
  const viewportRight = viewportLeft + (viewport?.width || document.documentElement.clientWidth);
  const boundedLeft = Math.max(viewportLeft, horizontalBounds?.left ?? viewportLeft);
  const boundedRight = Math.min(viewportRight, horizontalBounds?.right ?? viewportRight);
  const withinBounds = boundedRight - boundedLeft > inset * 2;
  const leftEdge = (withinBounds ? boundedLeft : viewportLeft) + inset;
  const topEdge = (viewport?.offsetTop || 0) + inset;
  const rightEdge = (withinBounds ? boundedRight : viewportRight) - inset;
  const bottomEdge = topEdge + (viewport?.height || document.documentElement.clientHeight) - inset * 2;
  popup.style.maxWidth = `${(rightEdge - leftEdge) / zoom}px`;
  popup.style.maxHeight = `${(bottomEdge - topEdge) / zoom}px`;
  const panel = popup.getBoundingClientRect();
  let left = beside ? anchor.right + gap : anchor.left;
  let top = beside ? anchor.top + (anchor.height - panel.height) / 2 : anchor.bottom + gap;
  if (!beside && top + panel.height > bottomEdge && anchor.top - gap - panel.height >= topEdge) {
    top = anchor.top - gap - panel.height;
  }
  if (beside && left + panel.width > rightEdge) {
    left = anchor.left - panel.width - gap;
    if (left < leftEdge) {
      left = anchor.left + (anchor.width - panel.width) / 2;
      top = anchor.bottom + gap;
      if (top + panel.height > bottomEdge && anchor.top - gap - panel.height >= topEdge) {
        top = anchor.top - gap - panel.height;
      }
    }
  }
  popup.style.left = `${Math.max(leftEdge, Math.min(left, rightEdge - panel.width)) / zoom}px`;
  popup.style.top = `${Math.max(topEdge, Math.min(top, bottomEdge - panel.height)) / zoom}px`;
}

function positionSettingsPopups() {
  positionControlPopup(bwPopup, bwPopupButton, true);
  positionControlPopup(rangeCutoffWarning, pendingRangeCutoff?.input);
  positionPinnedSetting();
  positionCalculatorSection();
}

for (const event of ['resize', 'scroll']) {
  window.addEventListener(event, positionSettingsPopups);
  window.visualViewport?.addEventListener(event, positionSettingsPopups);
}

bwPopupButton.addEventListener('click', () => {
  bwPopup.showModal();
  bwPopupButton.setAttribute('aria-expanded', 'true');
  positionControlPopup(bwPopup, bwPopupButton, true);
});
bwPopup.addEventListener('click', (event) => {
  if (event.target !== bwPopup) return;
  const panel = bwPopup.getBoundingClientRect();
  if (event.clientX < panel.left || event.clientX > panel.right ||
      event.clientY < panel.top || event.clientY > panel.bottom) bwPopup.close();
});
bwPopup.addEventListener('close', () => {
  bwPopupButton.setAttribute('aria-expanded', 'false');
  if (fxSelectedId && !getSelectedFxResult()) refreshFxBar();
});

const uiScaleControl = document.getElementById('in-ui-scale');
function syncUiScale() {
  document.documentElement.style.setProperty('--ui-scale', state.uiScale / 100);
  uiScaleControl.value = state.uiScale;
  document.getElementById('uiScaleValue').textContent = `${state.uiScale}%`;
}
uiScaleControl.addEventListener('input', () => {
  state.uiScale = uiScaleControl.valueAsNumber;
  save();
  syncUiScale();
});

const quickSetup = document.getElementById('quickSetup');
document.getElementById('btn-show-install').addEventListener('click', () => {
  closeSettings();
  quickSetup.showModal();
});
quickSetup.addEventListener('close', () => document.getElementById('btn-open-settings').focus());

// ==================== SETTINGS POPUP ====================
const settingsModal = document.getElementById('settingsModal');
const settingsButton = document.getElementById('btn-open-settings');
const closeSettingsButton = document.getElementById('btn-close-settings');
const appShell = document.querySelector('.app');
let settingsReturnFocus = null;

const openSettings = (opener) => {
  closeCalculatorSection();
  openRmSpectrum?.closeRuler();
  hideDragHud();
  if (opener) settingsReturnFocus = opener;
  appShell.inert = true;
  settingsModal.classList.remove('hidden');
  if (!settingsModal.inert) closeSettingsButton.focus({ preventScroll: true });
};
const closeSettings = () => {
  if (settingsModal.classList.contains('hidden')) return;
  hideDragHud();
  settingsModal.classList.add('hidden');
  appShell.inert = tourActive;
  if (!tourActive) {
    const opener = settingsReturnFocus?.isConnected ? settingsReturnFocus : settingsButton;
    opener.focus({ preventScroll: true });
    settingsReturnFocus = null;
  }
};

settingsButton.addEventListener('click', () => openSettings(settingsButton));
closeSettingsButton.addEventListener('click', closeSettings);
settingsModal.addEventListener('click', (e) => { if (e.target === settingsModal) closeSettings(); });
settingsModal.addEventListener('keydown', (event) => {
  if (event.defaultPrevented) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    closeSettings();
  } else if (event.key === 'Tab' && !event.altKey && !event.ctrlKey && !event.metaKey) {
    const focusable = [...settingsModal.querySelectorAll('button, input, select, textarea, a[href], summary, [tabindex]')]
      .filter((element) => element.tabIndex >= 0 && !element.matches(':disabled') && !element.closest('[inert]') &&
        element.checkVisibility({ visibilityProperty: true }));
    const first = focusable[0];
    const last = focusable.at(-1);
    if (event.shiftKey ? event.target === first : event.target === last) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  }
});

﻿const pinnedSettings = document.getElementById('pinnedSettings');
const pinnedSettingsDock = pinnedSettings.closest('.top-settings-dock');
const pinnedSettingsContainer = pinnedSettings.closest('.app-body');
const hiddenSettings = document.getElementById('hiddenSettings');
const hiddenSettingsRows = document.getElementById('hiddenSettingsRows');
const pinnedSettingPopup = document.getElementById('pinnedSettingPopup');
const pinnedSettingControl = document.getElementById('pinnedSettingControl');
const settingsFormulas = document.getElementById('settingsFormulasDrawer');
const visibilityControls = [...settingsModal.querySelectorAll('[data-visibility]')];
const sectionTargets = {
  bodyWeight: '#bwControl, #openBwPopup',
  bestResult: '#bestResultCard',
  singleRm: '#rmSpectrum',
  higherRm: '#higherRmSpectrum',
  standard: '#standardRmRows',
  endurance: '#enduranceRmSection',
};
const placementIcons = {
  pin: '<path d="M16 9V4l1-1H7l1 1v5l-3 4v2h14v-2zM12 15v6"/>',
  show: '<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6z"/><circle cx="12" cy="12" r="2.5"/>',
  hide: '<path d="M3 3l18 18M10.6 6.1 12 6c6 0 10 6 10 6a17 17 0 0 1-3.1 3.2m-3 2.1a10 10 0 0 1-3.9.7c-6 0-10-6-10-6a18 18 0 0 1 4.2-4.1"/>',
};
let activePinnedSetting = null;
const pinnedSettingsLayout = new ResizeObserver(([{ contentRect }]) => {
  pinnedSettingsDock.classList.toggle('pinned-settings-wrap', contentRect.width < 225);
  positionPinnedSetting();
});
pinnedSettingsLayout.observe(pinnedSettingsContainer);

function positionPinnedSetting() {
  if (!activePinnedSetting) return;
  const appBounds = pinnedSettingsContainer.getBoundingClientRect();
  positionControlPopup(pinnedSettingPopup, activePinnedSetting.shortcut, false, appBounds);
}

let openCalculatorDock = null;

function positionCalculatorSection() {
  if (openCalculatorDock) {
    const { content, trigger, wrapper } = openCalculatorDock;
    const section = wrapper.closest('.top-block, .table-panel');
    const sectionStyle = getComputedStyle(section);
    const width = section.clientWidth - parseFloat(sectionStyle.paddingLeft) - parseFloat(sectionStyle.paddingRight);
    content.style.width = width + 'px';
    const bounds = section.closest('.app-body').getBoundingClientRect();
    positionControlPopup(content, trigger, false, bounds);
    if (openRmSpectrum && content.contains(openRmSpectrum.card)) openRmSpectrum.positionRuler();
  }
}

function closeCalculatorSection(restoreFocus = false) {
  if (!openCalculatorDock) return;
  const { content, trigger } = openCalculatorDock;
  hideDragHud();
  if (openRmSpectrum && content.contains(openRmSpectrum.card)) openRmSpectrum.closeRuler();
  openCalculatorDock = null;
  content.hidePopover();
  content.removeAttribute('style');
  trigger.setAttribute('aria-expanded', 'false');
  if (restoreFocus) trigger.focus({ preventScroll: true });
  refreshFxBar(getCore());
}

function openCalculatorSection(dock) {
  if (openCalculatorDock === dock) {
    closeCalculatorSection(true);
    return;
  }
  closeCalculatorSection();
  openCalculatorDock = dock;
  dock.content.showPopover({ source: dock.trigger });
  dock.trigger.setAttribute('aria-expanded', 'true');
  positionCalculatorSection();
  dock.pin.focus({ preventScroll: true });
}

function createCalculatorDock(key, label, compactLabel = label) {
  const section = document.querySelector(sectionTargets[key]);
  const wrapper = document.createElement('div');
  wrapper.dataset.inlineSection = key;
  section.before(wrapper);

  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'calc-mini section-popup-trigger';
  trigger.dataset.openSection = key;
  trigger.hidden = true;
  trigger.setAttribute('aria-controls', key + 'CalcDock');
  trigger.setAttribute('aria-expanded', 'false');
  const heading = document.createElement('span');
  heading.className = 'calc-mini-label';
  heading.textContent = compactLabel;
  const assistanceNote = key === 'endurance' ? document.createElement('span') : null;
  if (assistanceNote) {
    assistanceNote.className = 'calc-mini-assistance';
    assistanceNote.textContent = '− kg = assistance';
    assistanceNote.hidden = true;
    heading.append(assistanceNote);
  }
  const preview = document.createElement('span');
  const singleValue = key === 'bestResult';
  preview.className = singleValue ? 'calc-mini-value calc-mini-number mono' : 'calc-mini-stats';
  trigger.classList.toggle('calc-mini-multi', !singleValue);
  trigger.append(heading, preview);

  function updatePreview(values, showsAssistance = false) {
    if (singleValue) {
      preview.textContent = values;
      trigger.setAttribute('aria-label', `${compactLabel}, ${values} reps`);
      return;
    }
    const summary = [compactLabel, ...values.map(([caption, value]) => `${caption}, ${value}`)];
    if (assistanceNote) {
      assistanceNote.hidden = !showsAssistance;
      if (showsAssistance) summary.push('Negative weights indicate assistance');
    }
    trigger.setAttribute('aria-label', summary.join(', '));
    preview.replaceChildren(...values.map(([caption, value, isNumber, resultId]) => {
      const pair = document.createElement('span');
      pair.className = 'calc-mini-stat';
      const name = document.createElement('span');
      name.className = 'calc-mini-caption';
      name.textContent = caption;
      const result = document.createElement('strong');
      result.className = 'calc-mini-value mono';
      result.classList.add(isNumber ? 'calc-mini-number' : 'calc-mini-function');
      result.textContent = value;
      if (value.endsWith(' kg')) {
        const unit = document.createElement('span');
        unit.className = 'calc-mini-unit';
        unit.textContent = ' kg';
        const magnitude = document.createElement('span');
        magnitude.textContent = value.slice(0, -3);
        if (!isNumber) magnitude.dataset.dialResult = `${key}:${resultId}`;
        result.replaceChildren(magnitude, unit);
      }
      pair.append(name, result);
      return pair;
    }));
  }

  const content = document.createElement('div');
  content.id = key + 'CalcDock';
  content.dataset.dockContent = key;
  content.setAttribute('role', 'region');
  content.setAttribute('aria-label', label);
  content.append(section);
  wrapper.append(trigger, content);

  const pin = document.createElement('button');
  pin.type = 'button';
  pin.className = 'bw-pin-btn section-pin';
  pin.dataset.toggleSectionPin = key;
  pin.innerHTML = placementIcon('pin');
  const header = section.querySelector('.best-card-hdr');
  if (header) header.append(pin);
  else content.prepend(pin);

  function sync() {
    const unpinned = !tourActive && state.calculatorUnpinned[key] === true;
    const labelText = (unpinned ? 'Pin ' : 'Unpin ') + label;
    pin.setAttribute('aria-label', labelText);
    pin.title = labelText;
    pin.classList.toggle('active', !unpinned);
    trigger.hidden = !unpinned;
    if (openRmSpectrum && content.contains(openRmSpectrum.card)
      && (!isCalculatorSectionShown(key) || (unpinned && !content.hasAttribute('popover')))) {
      openRmSpectrum.closeRuler();
    }
    if (unpinned) {
      if (!content.hasAttribute('popover')) content.setAttribute('popover', 'manual');
    } else {
      if (openCalculatorDock === dock) closeCalculatorSection();
      content.removeAttribute('popover');
    }
    if (!isCalculatorSectionShown(key) && openCalculatorDock === dock) closeCalculatorSection();
  }

  const dock = { wrapper, trigger, content, pin, sync, updatePreview };
  pin.addEventListener('click', () => {
    const unpinned = state.calculatorUnpinned[key] === true;
    if (unpinned) delete state.calculatorUnpinned[key];
    else state.calculatorUnpinned[key] = true;
    save();
    sync();
    (unpinned ? pin : trigger).focus({ preventScroll: true });
    refreshFxBar(getCore());
  });
  trigger.addEventListener('click', () => openCalculatorSection(dock));
  return dock;
}

const calculatorDocks = {
  bestResult: createCalculatorDock('bestResult', 'Best result'),
  singleRm: createCalculatorDock('singleRm', '1, 2, and 3 RM', 'RM difficulty'),
  higherRm: createCalculatorDock('higherRm', '4, 6, and 8 RM', 'Higher-rep RM'),
  standard: createCalculatorDock('standard', '10 to 16 RM', 'RM table'),
  endurance: createCalculatorDock('endurance', 'Endurance spectrum'),
};

document.addEventListener('pointerdown', (event) => {
  if (openCalculatorDock && !openCalculatorDock.wrapper.contains(event.target)) closeCalculatorSection();
}, true);
document.addEventListener('keydown', (event) => {
  if (openCalculatorDock && !event.defaultPrevented && event.key === 'Escape') {
    event.preventDefault();
    closeCalculatorSection(true);
  }
});

function isCalculatorSectionShown(key) {
  return tourActive || state.calculatorVisibility[key] !== false;
}

function syncCalculatorVisibility() {
  for (const input of visibilityControls) {
    const key = input.dataset.visibility;
    input.checked = state.calculatorVisibility[key] !== false;
    document.body.classList.toggle('hide-calc-' + key, !isCalculatorSectionShown(key));
    calculatorDocks[key]?.sync();
  }
}

function updateCalculatorVisibility(key, shown) {
  state.calculatorVisibility[key] = shown;
  save();
  syncCalculatorVisibility();
  refreshFxBar(getCore());
}

function goToCalculatorSection(key) {
  if (!isCalculatorSectionShown(key)) updateCalculatorVisibility(key, true);
  openPage('calc');
  const dock = calculatorDocks[key];
  const target = dock?.wrapper ?? Array.from(document.querySelectorAll(sectionTargets[key]))
    .find((element) => element.getClientRects().length);
  target?.scrollIntoView({ block: 'center' });
  if (dock && !dock.trigger.hidden) openCalculatorSection(dock);
}

for (const input of visibilityControls) {
  input.addEventListener('change', () => updateCalculatorVisibility(input.dataset.visibility, input.checked));
}

function placementIcon(name) {
  return '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
    'stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    placementIcons[name] + '</svg>';
}

function getSettingPlacement(entry) {
  const placement = state.settingPlacement[entry.key];
  if (placement === 'pinned' || (placement === 'hidden' && !entry.onlyPin)) return placement;
  return 'none';
}

function syncPlacementButtons(entry, pinned, hidden) {
  const { pinButton, visibilityButton, label } = entry;
  pinButton.disabled = hidden;
  pinButton.setAttribute('aria-pressed', String(pinned));
  pinButton.title = pinned ? `Unpin ${label}` : `Pin ${label}`;
  if (visibilityButton && visibilityButton.getAttribute('aria-pressed') !== String(hidden)) {
    visibilityButton.setAttribute('aria-pressed', String(hidden));
    visibilityButton.innerHTML = placementIcon(hidden ? 'hide' : 'show');
    visibilityButton.title = hidden ? `Show ${label}` : `Hide ${label}`;
  }
}

function changeSettingPlacement(entry, placement) {
  if (placement !== 'none') state.settingPlacement[entry.key] = placement;
  else delete state.settingPlacement[entry.key];
  save();
  syncSettingPlacement();
}

function openPinnedSetting(entry) {
  activePinnedSetting = entry;
  pinnedSettingControl.append(entry.row);
  pinnedSettingPopup.setAttribute('aria-label', entry.label);
  entry.shortcut.setAttribute('aria-expanded', 'true');
  pinnedSettingPopup.showModal();
  positionPinnedSetting();
}

function setTheme(theme) {
  state.theme = theme;
  save();
  syncUI();
}

function syncThemeShortcut(entry) {
  const theme = state.theme === 'dark' ? 'dark' : 'light';
  const shortcut = entry.shortcut;
  if (shortcut.dataset.currentTheme === theme) return;
  shortcut.dataset.currentTheme = theme;
  shortcut.setAttribute('aria-pressed', String(theme === 'dark'));
  shortcut.title = theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme';
  shortcut.replaceChildren(entry.row.querySelector(`.theme-pill[data-theme="${theme}"] svg`).cloneNode(true));
}

function makeSettingEntry(key, label, row, action, onlyPin = false) {
  const marker = document.createComment(key);
  row.before(marker);
  const placementControls = document.createElement('span');
  placementControls.className = 'setting-placement-controls';
  const pinButton = document.createElement('button');
  pinButton.type = 'button';
  pinButton.className = 'setting-icon-button setting-pin-button';
  pinButton.dataset.settingPlacement = key;
  pinButton.setAttribute('aria-label', `Pin ${label}`);
  pinButton.innerHTML = placementIcon('pin');
  placementControls.append(pinButton);
  const visibilityButton = onlyPin ? null : document.createElement('button');
  if (visibilityButton) {
    visibilityButton.type = 'button';
    visibilityButton.className = 'setting-icon-button setting-visibility-button';
    visibilityButton.dataset.settingVisibility = key;
    visibilityButton.setAttribute('aria-label', `Hide ${label}`);
    placementControls.append(visibilityButton);
  }
  row.classList.add('setting-placement-row');
  row.append(placementControls);
  const shortcut = document.createElement('button');
  shortcut.className = 'pinned-setting-shortcut';
  shortcut.type = 'button';
  if (key === 'theme') {
    shortcut.classList.add('pinned-theme-toggle');
    shortcut.setAttribute('aria-label', 'Dark theme');
  } else {
    shortcut.textContent = label;
  }
  if (!action && key !== 'theme') {
    shortcut.setAttribute('aria-haspopup', 'dialog');
    shortcut.setAttribute('aria-controls', 'pinnedSettingPopup');
    shortcut.setAttribute('aria-expanded', 'false');
  }

  const entry = { key, label, row, marker, pinButton, visibilityButton, shortcut, onlyPin };
  pinButton.addEventListener('click', (event) => {
    event.preventDefault();
    changeSettingPlacement(entry, getSettingPlacement(entry) === 'pinned' ? 'none' : 'pinned');
  });
  visibilityButton?.addEventListener('click', () => {
    const wasHidden = getSettingPlacement(entry) === 'hidden';
    changeSettingPlacement(entry, wasHidden ? 'none' : 'hidden');
    if (wasHidden) {
      const drawer = row.closest('details');
      if (drawer) drawer.open = true;
      visibilityButton.focus();
    } else {
      (hiddenSettings.open ? visibilityButton : hiddenSettings.querySelector('summary')).focus();
    }
  });
  const activate = key === 'theme' ? () => setTheme(state.theme === 'dark' ? 'light' : 'dark') : action;
  shortcut.addEventListener('click', activate || (() => openPinnedSetting(entry)));
  return entry;
}

const settingEntries = [
  ['theme', 'Theme', '[data-theme="light"]'],
  ['curve', 'Curve profile', '#in-curve'],
  ['heavyRange', 'Heavy range', '#in-fn-heavy'],
  ['midRange', 'Mid range', '#in-fn-mid'],
  ['enduranceRange', 'Endurance range', '#in-fn-high'],
  ['highRepRounding', 'High-rep rounding', '#in-interval'],
  ['roundedWeights', 'Weight rounding', '#in-round-table-weights'],
  ['scale', 'UI scale', '#in-ui-scale'],
  ['hand', 'One-handed mode', '[data-hand="center"]'],
  ['width', 'Screen width', '#in-set-width'],
  ['topReach', 'Lower top reach', '#in-set-drop'],
  ['versions', 'Dev Mode', '#in-dev-mode'],
  ['voice', 'Tutorial voice', '#in-tut-voice'],
  ['bodyFat', 'Body fat', '#in-bf'],
  ['easeOffset', 'Ease offset', '#in-ease'],
  ['weightAddition', 'Weight addition', '#in-addition'],
  ['maxOverride', 'Custom 1RM override', '#in-custommax'],
  ['benchmark', 'Custom benchmark', '#in-benchmark'],
  ['profile', 'Profile details', '#in-profile-enabled'],
  ['sex', 'Sex', '[data-profile-sex="F"]'],
  ['age', 'Age', '#in-profile-age'],
].map(([key, label, selector]) => makeSettingEntry(key, label, settingsModal.querySelector(selector).closest('.set-row')));

for (const input of visibilityControls) {
  const key = input.dataset.visibility;
  const row = input.closest('.set-row');
  const label = row.querySelector('strong').textContent;
  settingEntries.push(makeSettingEntry('section-' + key, label, row, () => goToCalculatorSection(key), true));
}

for (const button of settingsModal.querySelectorAll('[data-open-experiment]')) {
  const page = button.dataset.openExperiment;
  const row = button.closest('.set-row');
  settingEntries.push(makeSettingEntry('page-' + page, row.querySelector('strong').textContent, row, () => openPage(page)));
}

const formulasSettingsRow = settingsFormulas.querySelector('summary');
const formulasEntry = makeSettingEntry('formulas', 'Formulas', formulasSettingsRow, (event) => {
  openSettings(event.currentTarget);
  settingsFormulas.open = true;
  formulasSettingsRow.scrollIntoView({ block: 'nearest' });
  formulasSettingsRow.focus();
}, true);
settingEntries.push(formulasEntry);

const experimentalSettingKeys = new Set(['profile', 'sex', 'age']);
function syncSettingPlacement() {
  const isProfileField = (entry) => entry.key === 'sex' || entry.key === 'age';
  for (const entry of settingEntries) {
    const experimental = entry.key.startsWith('page-') || experimentalSettingKeys.has(entry.key);
    const available = (!experimental || state.developerMode) && (!isProfileField(entry) || state.profile.enabled);
    const placement = getSettingPlacement(entry);
    const pinned = placement === 'pinned';
    const hidden = placement === 'hidden';
    syncPlacementButtons(entry, pinned, hidden);
    if (entry !== activePinnedSetting) {
      if (hidden && available) {
        if (entry.row.parentElement !== hiddenSettingsRows) hiddenSettingsRows.append(entry.row);
      } else if (entry.marker.nextSibling !== entry.row) {
        entry.marker.after(entry.row);
      }
    }
    if (pinned && available) {
      if (entry.key === 'theme') syncThemeShortcut(entry);
      if (entry.shortcut.parentElement !== pinnedSettings) pinnedSettings.append(entry.shortcut);
    } else {
      entry.shortcut.remove();
    }
  }
  hiddenSettings.classList.toggle('hidden', !hiddenSettingsRows.children.length);
  pinnedSettings.classList.toggle('hidden', !pinnedSettings.children.length);
}

pinnedSettingPopup.querySelector('.pinned-setting-close').addEventListener('click', () => pinnedSettingPopup.close());
pinnedSettingPopup.addEventListener('click', (event) => {
  if (event.target !== pinnedSettingPopup) return;
  const { left, right, top, bottom } = pinnedSettingPopup.getBoundingClientRect();
  if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) {
    pinnedSettingPopup.close();
  }
});
pinnedSettingPopup.addEventListener('close', () => {
  activePinnedSetting.shortcut.setAttribute('aria-expanded', 'false');
  activePinnedSetting = null;
  syncSettingPlacement();
});

document.querySelectorAll('[data-open-experiment]').forEach((button) => {
  button.addEventListener('click', () => {
    closeSettings();
    openPage(button.dataset.openExperiment);
  });
});

const profileToggle = document.getElementById('in-profile-enabled');
const profileFields = document.getElementById('profileFields');
const profileAge = document.getElementById('in-profile-age');
const profileSexButtons = document.querySelectorAll('[data-profile-sex]');

function syncProfile() {
  profileToggle.checked = state.profile.enabled;
  profileFields.classList.toggle('hidden', !state.profile.enabled);
  profileAge.value = state.profile.age ?? '';
  for (const button of profileSexButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.profileSex === state.profile.sex));
  }
}

profileToggle.addEventListener('change', () => {
  state.profile.enabled = profileToggle.checked;
  syncProfile();
  syncSettingPlacement();
  save();
});

profileSexButtons.forEach((button) => {
  button.addEventListener('click', () => {
    const sex = button.dataset.profileSex;
    state.profile.sex = state.profile.sex === sex ? null : sex;
    syncProfile();
    save();
  });
});

profileAge.addEventListener('input', () => {
  if (!profileAge.validity.valid) return;
  state.profile.age = Number.isFinite(profileAge.valueAsNumber) ? profileAge.valueAsNumber : null;
  save();
});

const experimentPreview = document.getElementById('experimentPreview');
const experimentVideo = document.getElementById('experimentVideo');
const experimentTitles = {
  ladder: 'Drop-Set Ladder', group: 'Groups', protocols: 'Training Protocols',
  benchmarks: 'Strength Levels', sex: 'F/M selection', age: 'Age entry',
};

document.querySelectorAll('[data-preview]').forEach((button) => {
  button.addEventListener('click', () => {
    if (!state.developerMode) return;
    const key = button.dataset.preview;
    document.getElementById('experimentPreviewTitle').textContent = experimentTitles[key];
    experimentVideo.src = `previews/${key}.mp4`;
    experimentPreview.showModal();
  });
});

experimentPreview.addEventListener('close', () => {
  experimentVideo.pause();
  experimentVideo.removeAttribute('src');
  experimentVideo.load();
});

document.querySelectorAll('[data-back-calc]').forEach((button) => {
  button.addEventListener('click', () => openPage('calc'));
});

const tallPhone = window.matchMedia('(max-width: 600px) and (min-height: 700px) and (orientation: portrait)');

function syncReachLayout() {
  const quick = state.quickReach && tallPhone.matches;
  document.body.dataset.hand = quick ? 'right' : state.handMode || 'center';
  document.documentElement.style.setProperty('--app-width', `${quick ? Math.min(state.screenWidth, 90) : state.screenWidth || 100}%`);
  document.documentElement.style.setProperty('--top-drop', `${quick ? Math.max(state.topDrop, 24) : state.topDrop || 0}px`);
}

tallPhone.addEventListener('change', syncReachLayout);
document.getElementById('toggle-context-help').addEventListener('click', () => {
  state.showTutorials = !state.showTutorials;
  save();
  syncUI();
});
document.getElementById('toggle-quick-reach').addEventListener('click', () => {
  state.quickReach = !state.quickReach;
  save();
  syncUI();
});
document.getElementById('in-round-table-weights').addEventListener('change', (event) => {
  state.roundTableWeights = event.target.checked;
  save();
  renderAll(true);
});

document.getElementById('in-dev-mode').addEventListener('change', (e) => {
  state.developerMode = e.target.checked;
  save();
  if (!state.developerMode && state.page !== 'calc') openPage('calc');
  else syncUI();
});

document.getElementById('in-tut-voice').addEventListener('change', (e) => {
  state.tutVoice = e.target.value;
  save();
  syncUI();
});

document.querySelectorAll('.theme-pill[data-theme]').forEach((btn) => {
  btn.addEventListener('click', () => setTheme(btn.dataset.theme));
});

document.querySelectorAll('.hand-pill').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.quickReach = false;
    state.handMode = btn.dataset.hand;
    if (state.handMode !== 'center' && state.screenWidth === 100) {
      state.screenWidth = 86;
    }
    save();
    syncUI();
  });
});

const onWidthChange = (e) => {
  state.quickReach = false;
  state.screenWidth = Number(e.target.value);
  save();
  syncUI();
};
document.getElementById('in-screen-width').addEventListener('input', onWidthChange);
document.getElementById('in-set-width').addEventListener('input', onWidthChange);

const onDropChange = (e) => {
  state.quickReach = false;
  state.topDrop = Number(e.target.value);
  save();
  syncUI();
};
document.getElementById('in-top-drop').addEventListener('input', onDropChange);
document.getElementById('in-set-drop').addEventListener('input', onDropChange);

// ==================== INTERACTIVE SPOTLIGHT WALKTHROUGH + PLAYLIST ====================
const CALC_TOUR = ['overview', 'bw', 'inputs', 'halfreps', 'predmax', 'zones', 'highreps', 'formulas'];

const TUTORIALS = {
  overview: {
    page: 'calc', target: '.best-card',
    title: 'Start here: how REPTOPIA works',
    hint: 'Enter your best set to estimate your 1RM and see the weights you could lift for other rep counts. Tap fx to see formulas and open Settings for options.',
  },
  bw: {
    page: 'calc', target: '.bw-val',
    title: 'Body weight',
    hint: 'Set your body weight, then choose how much of it the lift moves.',
    voice: 'Body weight matters whenever you lift part of yourself. Set Internal W to zero for bench press, zero point six for squats, or zero point nine five for pull-ups so rep predictions stay accurate.',
  },
  inputs: {
    page: 'calc', target: '[data-drag="weight"]',
    title: 'Adjust a value',
    hint: 'Drag sideways to change it. Move up or down for finer steps, or tap to type.',
    voice: 'Press and drag any red value left or right to pull the magnetic ruler under the needle and watch your estimated one rep max update live. Pull your finger away vertically to zoom in for finer precision, or tap once to type an exact number.',
  },
  halfreps: {
    page: 'calc', target: '[data-drag="reps"]',
    title: 'Fractional reps',
    hint: 'Choose Actual for completed reps or Estimated for total capacity. Add .25, .5, or .75 for a quarter, half, or three quarters of a rep.',
    voice: 'Fractional reps let you log how much you had left in the tank, or a partial rep. One point five means one full rep plus half a rep left, or stopping halfway through rep two. One point eight is an easy heavy single with almost a full rep in reserve, and twenty point five means twenty clean reps with half a rep left.',
  },
  predmax: {
    page: 'calc', target: '#rmSpectrum',
    title: 'Predicted 1RM',
    hint: 'The active model changes when your best set goes above 14 reps.',
    voice: 'Predicted max compares two curves: one to fourteen reps for heavy sets, and five to twenty reps for endurance sets. Above fourteen reps, the calculator automatically switches to the five to twenty model.',
  },
  zones: {
    page: 'calc', target: '#out-unified .uni-row',
    title: 'Rep-max table',
    hint: 'Edit RM or Weight to calculate the other from your Best Result.',
    voice: 'Strength zones turn your one rep max into practical working targets. Super max is your peak single, while easy max through easy five give repeatable heavy weights with controlled fatigue.',
  },
  lookup: {
    page: 'ladder', target: '.lookup-list',
    title: 'Drop-Set Ladder',
    hint: 'Set the starting weight and the amount to drop each set.',
    voice: 'Use Weight to Reps when you already have a weight on the bar and want to know your rep target. Set the drop start and step below to plan a four-step drop set ladder.',
  },
  highreps: {
    page: 'calc', target: '[data-fx-id^="bp-"]', fallbackTarget: '#out-unified .uni-row',
    title: 'Endurance and max reps',
    hint: 'The lower end is the baseline rep estimate. The upper end estimates what endurance training could make possible at the same weight.',
    voice: 'High reps estimates twenty-two to fifty-five rep weights based on your curve profile, and pairs each load with the power-law maximum endurance rep estimate.',
  },
  coach: {
    page: 'group', target: '#out-group-w',
    title: 'Groups',
    hint: 'Set a starting weight and step to compare four lifters side by side.',
    voice: 'For Groups builds a side-by-side matrix for group sessions. Pick a starting weight and step to see target weights and fixed-load rep counts across your whole group at once.',
  },
  levels: {
    page: 'benchmarks', target: '#out-benchmarks',
    title: 'Strength Levels',
    hint: 'Set a level and target RM to see milestone weights.',
    voice: 'Strength Levels normalizes your lifts for body weight and lean mass to score your strength level. Change At Level and Target RM at the top to see the exact weights for your next milestone.',
  },
  formulas: {
    page: 'calc', openFormulas: true, target: '#in-scratch',
    title: 'Editable formulas',
    hint: 'Use fx to trace any result. Settings lists the fixed formulas, and the scratchpad lets you test expressions against your current inputs.',
  },
};

const tourOverlay = document.getElementById('tourOverlay');
const tourSpotlight = document.getElementById('tourSpotlight');
const tourGhost = document.getElementById('tourGhost');
const tourNote = document.getElementById('tourNote');
const tourDock = document.getElementById('tourDock');
const tourPrev = document.getElementById('btn-tut-prev');
const tourNext = document.getElementById('btn-tut-next');
const tourSegments = document.getElementById('tourSegments');
let tourReturnFocus = null;

let tourOrder = CALC_TOUR;
let tourIdx = 0;
let tourActive = false;
const tutorialAudio = new Audio();
const tutorialPlayButton = document.getElementById('btn-tut-speak');
const tutorialAudioStatus = document.getElementById('tourAudioStatus');
const tourCaptions = document.getElementById('tourCaptions');
let captionCues = [];
let narrationHasStarted = false;
let playbackAttempt = 0;
let narrationAdvanceTimer;
let readingFrame;
let readingStart = null;
let readingElapsed = 0;
let demoTimers = [];
let demoRaf = null;
let savedSnapshot = null;

function clearDemo() {
  demoTimers.forEach((id) => clearTimeout(id));
  demoTimers = [];
  if (demoRaf) { cancelAnimationFrame(demoRaf); demoRaf = null; }
  tourGhost.classList.add('hidden');
  hideDragHud();
}

function setAudioStatus(message = '') {
  tutorialAudioStatus.textContent = message;
  tutorialAudioStatus.classList.toggle('hidden', !message);
}

function setNarrationPlaying(playing) {
  tutorialPlayButton.dataset.playing = String(playing);
  tutorialPlayButton.setAttribute('aria-label', playing ? 'Pause tutorial' : 'Play tutorial');
}

function setCaption(text = '') {
  if (tourCaptions && tourCaptions.textContent !== text) tourCaptions.textContent = text;
}

function stopVoice() {
  playbackAttempt++;
  clearTimeout(narrationAdvanceTimer);
  cancelAnimationFrame(readingFrame);
  readingStart = null;
  readingElapsed = 0;
  tutorialAudio.pause();
  tutorialAudio.removeAttribute('src');
  tutorialAudio.load();
  captionCues = [];
  narrationHasStarted = false;
  setCaption();
  setNarrationPlaying(false);
  setAudioStatus();
}

function getTourTarget() {
  const lesson = TUTORIALS[tourOrder[tourIdx]];
  return document.querySelector(lesson.target)
    || (lesson.fallbackTarget ? document.querySelector(lesson.fallbackTarget) : null);
}

function positionTourGuide() {
  if (!tourActive) return;
  const viewportWidth = document.documentElement.clientWidth;
  const appRect = appShell.getBoundingClientRect();
  const appCenter = appRect.left + appRect.width / 2;
  tourOverlay.style.setProperty('--tour-center', `${appCenter}px`);

  const dockTop = tourDock.getBoundingClientRect().top;
  const noteHeight = tourNote.offsetHeight;
  const noteWidth = tourNote.offsetWidth;
  const gutter = 12;
  const gap = 14;
  const roomBottom = dockTop - gutter;
  const target = getTourTarget()?.getBoundingClientRect();
  const targetVisible = target && target.height > 0 && target.width > 0
    && target.bottom > 0 && target.top < roomBottom;

  let center = appCenter;
  let noteTop = roomBottom * 0.22;
  tourSpotlight.classList.toggle('tour-shade', !targetVisible);

  if (targetVisible) {
    const top = Math.max(4, target.top - 6);
    const bottom = Math.min(roomBottom, target.bottom + 6, top + window.innerHeight * 0.42);
    const left = Math.max(4, target.left - 6);
    const right = Math.min(viewportWidth - 4, target.right + 6);
    Object.assign(tourSpotlight.style, {
      top: `${top}px`,
      left: `${left}px`,
      width: `${right - left}px`,
      height: `${bottom - top}px`,
    });
    center = (left + right) / 2;
    noteTop = roomBottom - bottom >= noteHeight + gap ? bottom + gap : top - noteHeight - gap;
  } else {
    tourSpotlight.removeAttribute('style');
  }

  tourNote.style.left = `${Math.max(gutter, Math.min(viewportWidth - noteWidth - gutter, center - noteWidth / 2))}px`;
  tourNote.style.top = `${Math.max(gutter, Math.min(roomBottom - noteHeight, noteTop))}px`;
}

window.addEventListener('resize', positionTourGuide);
window.addEventListener('scroll', positionTourGuide, { capture: true, passive: true });

function runLiveDemo(key) {
  clearDemo();
  if (key === 'bw') {
    const seq = [
      { delay: 900, bwp: 0.95, curve: 'B50', sel: '[data-bwp="0.95"]' },
      { delay: 2600, bwp: 0.6, curve: 'L50', sel: '[data-bwp="0.6"]' },
      { delay: 4300, bwp: 0, curve: 'B50', sel: '[data-bwp="0"]' },
    ];
    seq.forEach((step) => {
      demoTimers.push(setTimeout(() => {
        if (!tourActive) return;
        const btn = document.querySelector(step.sel);
        if (btn) {
          const br = btn.getBoundingClientRect();
          tourGhost.style.left = `${br.left + br.width / 2}px`;
          tourGhost.style.top = `${br.top + br.height / 2}px`;
          tourGhost.classList.remove('hidden');
        }
        state.bwp = step.bwp;
        state.curve = step.curve;
        renderAll();
      }, step.delay));
    });
  } else if (key === 'inputs') {
    demoTimers.push(setTimeout(() => {
      if (!tourActive) return;
      const pill = document.querySelector('[data-drag="weight"]');
      if (!pill) return;
      const pr = pill.getBoundingClientRect();
      const baseX = pr.left + pr.width / 2;
      const baseY = pr.top + pr.height / 2;
      tourGhost.style.left = `${baseX}px`;
      tourGhost.style.top = `${baseY}px`;
      tourGhost.classList.remove('hidden');

      const startT = performance.now();
      const startW = state.weight;
      const animate = (now) => {
        if (!tourActive) return;
        const p = Math.min(1, (now - startT) / 3600);
        const wave = Math.sin(p * Math.PI * 2); // 0 -> +1 -> 0 -> -1 -> 0
        const simRaw = startW + wave * 20;
        tourGhost.style.left = `${baseX - wave * 34}px`;
        tourGhost.style.top = `${baseY + Math.abs(wave) * 26}px`;
        state.weight = Number(simRaw.toFixed(2));
        renderAll();
        showDragHud('weight', simRaw, simRaw, 5, 60, pr);
        if (p < 1) demoRaf = requestAnimationFrame(animate);
        else {
          hideDragHud();
          tourGhost.classList.add('hidden');
        }
      };
      demoRaf = requestAnimationFrame(animate);
    }, 800));
  } else if (key === 'halfreps') {
    const seq = [
      { delay: 600, r: 1.0 },
      { delay: 1900, r: 1.5 },
      { delay: 3400, r: 1.75 },
      { delay: 4900, r: 2.0 },
    ];
    seq.forEach((step) => {
      demoTimers.push(setTimeout(() => {
        if (!tourActive) return;
        const pill = document.querySelector('[data-drag="reps"]');
        if (!pill) return;
        const pr = pill.getBoundingClientRect();
        tourGhost.style.left = `${pr.left + pr.width / 2}px`;
        tourGhost.style.top = `${pr.top + pr.height / 2 + 24}px`;
        tourGhost.classList.remove('hidden');
        state.reps = step.r;
        renderAll();
        showDragHud('reps', step.r, step.r, 0.25, 0.65, pr);
      }, step.delay));
    });
    demoTimers.push(setTimeout(() => {
      hideDragHud();
      tourGhost.classList.add('hidden');
    }, 6400));
  } else if (key === 'predmax') {
    demoTimers.push(setTimeout(() => { if (!tourActive) return; state.reps = 16; renderAll(); }, 1800));
    demoTimers.push(setTimeout(() => { if (!tourActive) return; state.reps = 5; renderAll(); }, 4200));
  }
}

function showTourStep(idx) {
  tourIdx = (idx + tourOrder.length) % tourOrder.length;
  const key = tourOrder[tourIdx];
  const t = TUTORIALS[key];
  if (!t) return;

  stopVoice();
  clearDemo();

  // Navigate to the right screen/drawer automatically
  if (t.page && state.page !== t.page) {
    state.page = t.page;
  }
  syncUI();
  if (t.openFormulas) {
    openSettings();
    document.getElementById('settingsFormulasDrawer').open = true;
  } else {
    closeSettings();
  }

  document.getElementById('tutTitle').textContent = t.title;
  document.getElementById('tutText').textContent = t.hint;
  tourPrev.disabled = tourIdx === 0;
  tourNext.disabled = tourIdx === tourOrder.length - 1;
  for (const [index, segment] of Array.from(tourSegments.children).entries()) {
    if (index === tourIdx) segment.setAttribute('aria-current', 'step');
    else segment.removeAttribute('aria-current');
    segment.style.setProperty('--tour-progress', index < tourIdx ? '100%' : '0%');
  }

  tourOverlay.classList.remove('hidden');
  tutorialPlayButton.hidden = !t.voice && tourIdx === tourOrder.length - 1;
  if (!tourOverlay.contains(document.activeElement) || document.activeElement.disabled) {
    (!tutorialPlayButton.hidden ? tutorialPlayButton : document.getElementById('btn-close-tut')).focus({ preventScroll: true });
  }
  speakTutorial(key);
  requestAnimationFrame(() => {
    if (!tourActive || tourOrder[tourIdx] !== key) return;
    getTourTarget()?.scrollIntoView({ behavior: 'instant', block: 'center' });
    positionTourGuide();
    runLiveDemo(key);
  });
}

function openTutorial(key, order = CALC_TOUR.includes(key) ? CALC_TOUR : [key]) {
  if (!state.developerMode && TUTORIALS[key].page !== 'calc') return;
  const returnFocus = bwPopup.open ? bwPopupButton : openCalculatorDock?.trigger ?? document.activeElement;
  closeCalculatorSection();
  if (bwPopup.open) bwPopup.close();
  if (!tourActive) {
    tourReturnFocus = returnFocus;
    appShell.inert = true;
    settingsModal.inert = true;
    savedSnapshot = {
      settingsOpen: !settingsModal.classList.contains('hidden'),
      restoreFxMode: fxMode,
      page: state.page,
      weight: state.weight,
      reps: state.reps,
      bwp: state.bwp,
      curve: state.curve,
    };
  }
  tourActive = true;
  syncCalculatorVisibility();
  if (fxMode) setFxMode(false);
  tourOrder = state.developerMode ? order : order.filter((lesson) => TUTORIALS[lesson].page === 'calc');
  const singleStep = tourOrder.length === 1;
  tourPrev.hidden = singleStep;
  tourNext.hidden = singleStep;
  tourSegments.classList.toggle('hidden', singleStep);
  tourSegments.replaceChildren(...tourOrder.map((lesson, index) => {
    const segment = document.createElement('button');
    segment.type = 'button';
    segment.title = TUTORIALS[lesson].title;
    segment.setAttribute('aria-label', `${index + 1} of ${tourOrder.length}: ${TUTORIALS[lesson].title}`);
    segment.addEventListener('click', () => showTourStep(index));
    return segment;
  }));
  const idx = tourOrder.indexOf(key);
  showTourStep(idx);
}

function closeTutorial() {
  tourActive = false;
  stopVoice();
  clearDemo();
  tourOverlay.classList.add('hidden');
  appShell.inert = false;
  settingsModal.inert = false;
  if (savedSnapshot) {
    const { settingsOpen, restoreFxMode, ...previousState } = savedSnapshot;
    if (settingsOpen) openSettings();
    else closeSettings();
    Object.assign(state, previousState);
    savedSnapshot = null;
    if (restoreFxMode) setFxMode(true);
    renderAll();
  }
  tourReturnFocus?.focus({ preventScroll: true });
  tourReturnFocus = null;
}

function captionPhrases(transcript) {
  const phrases = [];
  const maxLength = 52;
  const clauses = transcript.match(/[^,.!?;:]+[,.!?;:]?/g) || [];
  for (const clause of clauses) {
    let remaining = clause.trim();
    if (!remaining) continue;
    while (remaining.length > maxLength) {
      // Balance long clauses across captions so a trailing word does not flash on its own.
      const lines = Math.ceil(remaining.length / maxLength);
      const width = Math.min(maxLength, Math.ceil(remaining.length / lines) + 5);
      const split = remaining.lastIndexOf(' ', width);
      if (split <= 0) break;
      phrases.push(remaining.slice(0, split));
      remaining = remaining.slice(split + 1);
    }
    const previous = phrases.at(-1);
    if (previous && remaining.length < 24 && previous.length + remaining.length + 1 <= maxLength
        && !/[.!?]$/.test(previous)) {
      phrases[phrases.length - 1] = `${previous} ${remaining}`;
    } else {
      phrases.push(remaining);
    }
  }

  // The narration tracks have no timestamps. Allocate time by text length and punctuation.
  const durations = phrases.map((text) => text.length + (/[.!?]$/.test(text) ? 8 : /[,;:]$/.test(text) ? 4 : 0));
  const total = durations.reduce((sum, duration) => sum + duration, 0);
  let elapsed = 0;
  return phrases.map((text, index) => {
    elapsed += durations[index];
    return { text, through: elapsed / total };
  });
}

function setTourProgress(progress) {
  tourSegments.children[tourIdx]?.style.setProperty('--tour-progress', `${Math.min(1, progress) * 100}%`);
}

function updateCaption() {
  const { currentTime, duration } = tutorialAudio;
  if (!narrationHasStarted || !Number.isFinite(duration) || duration <= 0) return;
  setTourProgress(currentTime / duration);
  const cue = captionCues.find(({ through }) => currentTime < through * duration);
  setCaption(cue?.text);
}

tutorialAudio.addEventListener('playing', () => {
  narrationHasStarted = true;
  updateCaption();
});
tutorialAudio.addEventListener('timeupdate', updateCaption);
tutorialAudio.addEventListener('seeked', updateCaption);

tutorialAudio.addEventListener('ended', () => {
  setTourProgress(1);
  narrationHasStarted = false;
  setCaption();
  setNarrationPlaying(false);
  if (tourActive && tourIdx < tourOrder.length - 1) {
    narrationAdvanceTimer = setTimeout(() => showTourStep(tourIdx + 1), 900);
  }
});

function speakTutorial(keyOverride) {
  const key = keyOverride || tourOrder[tourIdx];
  if (!TUTORIALS[key].voice) {
    if (tourIdx === tourOrder.length - 1) return;
    if (readingStart !== null) {
      readingElapsed += performance.now() - readingStart;
      readingStart = null;
      cancelAnimationFrame(readingFrame);
      setNarrationPlaying(false);
      return;
    }
    const duration = Math.max(7000, TUTORIALS[key].hint.split(/\s+/).length * 330);
    readingStart = performance.now();
    setNarrationPlaying(true);
    function tick(now) {
      const elapsed = readingElapsed + now - readingStart;
      setTourProgress(elapsed / duration);
      if (elapsed >= duration) showTourStep(tourIdx + 1);
      else readingFrame = requestAnimationFrame(tick);
    }
    readingFrame = requestAnimationFrame(tick);
    return;
  }

  const attempt = ++playbackAttempt;
  clearTimeout(narrationAdvanceTimer);
  setAudioStatus();

  if (!keyOverride && !tutorialAudio.paused) {
    tutorialAudio.pause();
    setNarrationPlaying(false);
    return;
  }

  if (keyOverride || !tutorialAudio.hasAttribute('src') || tutorialAudio.error) {
    const voice = state.tutVoice === 'delia' ? 'delia' : 'teddy';
    captionCues = captionPhrases(TUTORIALS[key].voice);
    narrationHasStarted = false;
    setCaption();
    tutorialAudio.src = `audio/${voice}/${key}.wav`;
  }

  setNarrationPlaying(true);
  tutorialAudio.play().catch((error) => {
    if (attempt !== playbackAttempt) return;
    setCaption();
    setNarrationPlaying(false);
    setAudioStatus(error.name === 'NotAllowedError'
      ? 'Press Play to hear the tutorial.'
      : 'Voiceover unavailable. Press Play to retry.');
  });
}

document.querySelectorAll('.tut-btn').forEach((btn) => {
  btn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    openTutorial(btn.dataset.tut);
  });
});

const allTutorials = [...CALC_TOUR, ...Object.keys(TUTORIALS).filter((key) => !CALC_TOUR.includes(key))];
document.querySelectorAll('[data-start-tour]').forEach((button) => {
  button.addEventListener('click', () => {
    closeSettings();
    openTutorial(allTutorials[0], allTutorials);
  });
});
document.getElementById('btn-close-tut').addEventListener('click', closeTutorial);
document.getElementById('btn-tut-speak').addEventListener('click', () => speakTutorial());
document.getElementById('btn-tut-prev').addEventListener('click', () => showTourStep(tourIdx - 1));
document.getElementById('btn-tut-next').addEventListener('click', () => showTourStep(tourIdx + 1));
tourOverlay.addEventListener('click', (e) => { if (e.target === tourOverlay) closeTutorial(); });
tourOverlay.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    event.preventDefault();
    closeTutorial();
  }
});

document.getElementById('in-scratch').addEventListener('input', (e) => {
  state.scratchExpr = e.target.value;
  save();
  renderFormulasPage(getCore());
});

document.getElementById('btn-pin-scratch').addEventListener('click', () => {
  const expr = state.scratchExpr.trim();
  if (!expr || state.pinnedFormulas.includes(expr)) return;
  state.pinnedFormulas.push(expr);
  save();
  renderAll(true);
});

document.getElementById('btn-export-formulas').addEventListener('click', () => {
  const payload = JSON.stringify({ namedVars: DEFAULT_NAMED_VARS, namedFunctions: DEFAULT_NAMED_FUNCTIONS, pinnedFormulas: state.pinnedFormulas }, null, 2);
  const blob = new Blob([payload], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'reptopia-formulas.json';
  a.click();
});

liftPresets.forEach((btn) =>
  btn.addEventListener('click', () => {
    state.bwp = Number(btn.dataset.bwp);
    if (btn.dataset.curve) state.curve = btn.dataset.curve;
    save();
    renderAll();
  })
);

// Thumb-sized − / + stepper buttons
document.querySelectorAll('[data-nudge]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const key = btn.dataset.nudge;
    const delta = Number(btn.dataset.delta);
    if (key === 'bw') state.bw = +(state.bw + delta).toFixed(1);
    if (key === 'weight') state.weight = +(state.weight + delta).toFixed(1);
    if (key === 'reps') state.reps = Math.max(1, Math.round(state.reps * 4) / 4 + delta);
    if (key === 'bwp') state.bwp = +(state.bwp + delta).toFixed(2);
    save();
    renderAll();
  });
});

// D1 Magnetic Scale Dial + Value-Proportional Starting Zoom + Vertical-Distance Precision Zoom
const DRAG_CFG = {
  bw: {
    id: 'in-bw', unit: 'kg', step: 2, fine: 1, ultra: 0.5,
    spanFn: (v) => Math.max(20, Math.abs(v) * 1.1),
    baseWinFn: (span) => span * 0.55,
    snaps: [50, 60, 70, 75, 80, 85, 90, 100, 110, 120], tol: 2.5,
  },
  weight: {
    id: 'in-weight', unit: 'kg', step: 5, fine: 2.5, ultra: 1,
    spanFn: (v) => Math.max(15, Math.abs(v) * 1.6),
    baseWinFn: (span) => span * 0.55,
    snaps: [0, 20, 40, 60, 80, 100, 120, 140, 160, 180, 200, 220], tol: 6.0,
  },
  reps: {
    id: 'in-reps', unit: '', step: 1, fine: 1, ultra: 0.5,
    spanFn: (v) => Math.max(6, Math.abs(v) * 1.8),
    baseWinFn: (span) => span * 0.55,
    snaps: [], tol: 0,
  },
  bwp: {
    id: 'in-bwp', unit: '', step: 0.1, fine: 0.05, ultra: 0.01,
    spanFn: (v) => Math.max(0.4, Math.abs(v) * 1.2),
    baseWinFn: (span) => span * 0.55,
    snaps: liftPresets.map((button) => Number(button.dataset.bwp)), tol: 0.07,
    labels: Object.fromEntries(liftPresets.map((button) => [button.dataset.bwp, button.dataset.dialLabel])),
  },
};

const BEST_RESULT_REPS_DIAL = {
  ...DRAG_CFG.reps,
  // Keep the distance per rep consistent even when the visible range widens.
  spanFn: () => 4.25,
  baseWinFn: (_, reps) => Math.min(7, Math.max(2.5, reps * 0.3)),
};

const dragHud = document.getElementById('dragHud');

function hideDragHud() {
  if (dragHud.matches(':popover-open')) dragHud.hidePopover();
}

const dialReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let finishDialSettle;

function formatDialValue(value) {
  return String(Number(value.toFixed(2)));
}

function formatLiveCalculation(value) {
  return String(Number(value.toFixed(3)));
}

function animateDialCalculation(paint, complete) {
  finishDialSettle?.();
  if (dialReducedMotion.matches) {
    complete();
    return;
  }
  const start = performance.now();
  let frame;
  finishDialSettle = () => {
    cancelAnimationFrame(frame);
    finishDialSettle = undefined;
    complete();
  };
  function tick(now) {
    const progress = Math.min(1, (now - start) / 440);
    if (progress === 1) {
      finishDialSettle();
      return;
    }
    const eased = 1 - (1 - progress) ** 2;
    paint(eased);
    frame = requestAnimationFrame(tick);
  }
  paint(0);
  frame = requestAnimationFrame(tick);
}

function getDialResults() {
  const results = new Map();
  const selector = '.rm-spectrum-weight, .uni-rm, .uni-w, .uni-bp, [data-dial-result], #out-active-max, #set-intw, #set-leanw, #set-totw';
  for (const element of document.querySelectorAll(selector)) {
    if (!element.getClientRects().length || element.childElementCount) continue;
    const text = element.textContent.trim();
    const number = /^(-?\d+(?:\.\d+)?)( kg|-RM)?$/.exec(text);
    if (!number) continue;
    const key = element.dataset.editCell
      ? `${element.dataset.rowId}:${element.dataset.editCell}`
      : element.dataset.dialResult || element.dataset.fxId || element.id;
    const calculated = !element.dataset.editCell || Boolean(element.dataset.fxFn);
    results.set(key, { element, text, value: Number(number[1]), suffix: number[2] || '', calculated });
  }
  return results;
}

function updateDialCalculations(update, targetEl) {
  if (fxMode || dialReducedMotion.matches) {
    update();
    return;
  }
  const previous = getDialResults();
  update();
  const transitions = [];
  for (const [key, result] of getDialResults()) {
    const old = previous.get(key);
    if (!old || old.element === targetEl || !result.calculated || old.value === result.value) continue;
    transitions.push({ ...result, start: old.value, painted: result.text });
  }
  if (!transitions.length) return;

  animateDialCalculation((progress) => {
    for (const result of transitions) {
      if (result.element.textContent !== result.painted) continue;
      const value = result.start + (result.value - result.start) * progress;
      result.painted = result.element.dataset.editCell || result.element.classList.contains('rm-spectrum-weight')
        ? formatLiveCalculation(value) + result.suffix
        : result.suffix === ' kg' ? fmtKg(value)
        : result.element.dataset.dialResult ? fmt(value)
        : result.element.classList.contains('uni-bp') ? String(Math.round(value))
        : formatDialValue(value) + result.suffix;
      result.element.textContent = result.painted;
    }
  }, () => {
    for (const result of transitions) {
      if (result.element.textContent === result.painted) result.element.textContent = result.text;
    }
  });
}

document.addEventListener('close', (event) => {
  if (event.target instanceof HTMLDialogElement && event.target.contains(dragHud)) hideDragHud();
}, true);

function positionDragHud(rect) {
  const viewport = window.visualViewport;
  const gutter = 8;
  const zoom = dragHud.currentCSSZoom || 1;
  const leftEdge = (viewport?.offsetLeft ?? 0) + gutter;
  const topEdge = (viewport?.offsetTop ?? 0) + gutter;
  const rightEdge = leftEdge + (viewport?.width ?? window.innerWidth) - gutter * 2;
  const bottomEdge = topEdge + (viewport?.height ?? window.innerHeight) - gutter * 2;
  dragHud.style.maxWidth = `${(rightEdge - leftEdge) / zoom}px`;
  const hud = dragHud.getBoundingClientRect();
  const left = Math.max(leftEdge, Math.min(rect.left + (rect.width - hud.width) / 2, rightEdge - hud.width));
  const above = rect.top - hud.height - gutter;
  const below = rect.bottom + gutter;
  const top = above >= topEdge ? above : below;
  dragHud.style.left = `${left / zoom}px`;
  dragHud.style.top = `${Math.max(topEdge, Math.min(top, bottomEdge - hud.height)) / zoom}px`;
}

function showDragHud(key, displayVal, gridVal, activeStep, halfWin, rect, compact = false, anchor, unit = DRAG_CFG[key].unit, allowTick) {
  const cfg = DRAG_CFG[key];
  const repGuide = key === 'reps' && !compact;
  dragHud.classList.toggle('rep-guide', repGuide);
  dragHud.classList.toggle('compact', compact);

  // Deterministic world-fixed ticks based ONLY on zoom (halfWin) — never pop in/out while scrolling horizontally!
  const LADDER = key === 'bwp'
    ? [0.01, 0.05, 0.1, 0.2, 0.25, 0.5]
    : key === 'reps'
    ? (repGuide ? [0.25, 0.5, 1, 2, 5, 10, 20] : [0.5, 1, 2, 5, 10, 20])
    : [0.5, 1, 2.5, 5, 10, 20, 40, 50, 100];

  let labelStep = LADDER[LADDER.length - 1];
  for (const cand of LADDER) {
    if ((cand / (halfWin * 2)) * 100 >= 16) {
      labelStep = cand;
      break;
    }
  }

  // 1. Fixed world-space labeled ticks on multiples of labelStep (numbers only at clean zoom-fixed intervals)
  const labelVals = new Set();
  const labelHtml = [];
  const wStart = Math.ceil((gridVal - halfWin) / labelStep) * labelStep;
  for (let t = wStart; t <= gridVal + halfWin; t = +(t + labelStep).toFixed(4)) {
    const pct = 50 + ((t - gridVal) / (halfWin * 2)) * 100;
    if (pct < 2 || pct > 98 || (allowTick && !allowTick(t))) continue;
    labelVals.add(t);
    const lbl = cfg.labels?.[t] ?? (repGuide ? String(Number(t.toFixed(2))) : key === 'bwp' ? t.toFixed(2) : (t % 1 === 0 ? String(t) : t.toFixed(1)));
    const meaning = repGuide ? repFractionLabel(t) : '';
    const isLocked = Math.abs(t - displayVal) < 1e-4;
    labelHtml.push(`<span class="mono" style="position:absolute;left:${pct}%;top:4px;transform:translateX(-50%);font-size:9.5px;line-height:1;color:${isLocked ? 'var(--red)' : '#888'};font-weight:${isLocked ? 700 : 500};">${lbl}${meaning ? `<small class="hud-rep-meaning">${meaning}</small>` : ''}</span>`);
  }

  // Named preset labels (e.g. pull = 0.95) deterministically by zoom only
  for (const s of cfg.snaps) {
    if (!cfg.labels?.[s] || labelVals.has(s)) continue;
    const pct = 50 + ((s - gridVal) / (halfWin * 2)) * 100;
    if (pct < 4 || pct > 96) continue;
    const minDistVal = Math.min(...[...labelVals].map((v) => Math.abs(v - s)), Infinity);
    if ((minDistVal / (halfWin * 2)) * 100 >= 13) {
      labelVals.add(s);
      const isLocked = Math.abs(s - displayVal) < 1e-4;
      labelHtml.push(`<span class="mono" style="position:absolute;left:${pct}%;top:4px;transform:translateX(-50%);font-size:9.5px;line-height:1;color:${isLocked ? 'var(--red)' : '#888'};font-weight:${isLocked ? 700 : 500};">${cfg.labels[s]}</span>`);
    }
  }

  // 2. Dot on EVERY snap/step point (no number clutter, just crisp dots — plus always a bold red dot on the exact active displayVal!)
  let dotStep = activeStep;
  while ((dotStep / (halfWin * 2)) * 100 < 3.6) dotStep *= 2;
  const dotVals = new Set();
  const dStart = Math.ceil((gridVal - halfWin) / dotStep) * dotStep;
  for (let t = dStart; t <= gridVal + halfWin; t = +(t + dotStep).toFixed(4)) {
    if (!allowTick || allowTick(t)) dotVals.add(t);
  }
  for (const s of cfg.snaps) {
    if (s >= gridVal - halfWin && s <= gridVal + halfWin) dotVals.add(s);
  }
  // Always ensure the exact snapped/active displayVal has a visible dot on the ruler
  dotVals.add(displayVal);

  const minorTicks = [...dotVals]
    .map((t) => {
      const pct = 50 + ((t - gridVal) / (halfWin * 2)) * 100;
      if (pct < 2 || pct > 98) return '';
      const isLocked = Math.abs(t - displayVal) < 1e-4;
      const isPreset = cfg.snaps.some((s) => Math.abs(s - t) < 1e-4) || labelVals.has(t);
      const size = isLocked ? 8 : isPreset ? 5 : 3;
      const bg = isLocked ? 'var(--red)' : isPreset ? '#999' : '#c8ccd4';
      const z = isLocked ? 4 : isPreset ? 2 : 1;
      return `<div style="position:absolute;left:${pct}%;bottom:7px;width:${size}px;height:${size}px;border-radius:50%;background:${bg};transform:translate(-50%,50%);z-index:${z};"></div>`;
    })
    .join('');

  const ticks = labelHtml.join('');

  const valStr = formatDialValue(displayVal);
  const miniLabel = cfg.labels?.[displayVal] ? `${valStr} (${cfg.labels[displayVal]})` : `${valStr}${unit ? ' ' + unit : ''}`;
  dragHud.innerHTML = `
    <div class="hud-mini-val mono">${miniLabel}${repGuide && repFractionLabel(displayVal) ? ' · ' + repFractionLabel(displayVal) : ''}</div>
    <div class="hud-ruler">
      ${minorTicks}
      ${ticks}
      <div class="hud-needle"></div>
    </div>
  `;
  // Popovers and modal dialogs outrank every document z-index.
  const host = anchor?.closest('dialog:modal') || document.body;
  if (dragHud.parentElement !== host) {
    hideDragHud();
    host.append(dragHud);
  }
  if (!dragHud.matches(':popover-open')) dragHud.showPopover();
  positionDragHud(rect);
}

// Shared magnetic scale dial for editable values.
let suppressDialClick = false;

function resolveRowEdit(kind, value, currentRm, core) {
  if (kind === 'rm') {
    if (!isTableRm(value) || !Number.isInteger(value * 4)) {
      return { message: 'Use 0.25-rep steps above 4 RM, outside the ruler bands.' };
    }
    const { val: weight, raw = weight } = solveWeightForRm(value, core.intW, core.activeMax, core.rec20, core.env);
    if (!Number.isFinite(weight)) {
      return { message: `No weight estimate for ${fmtRmLabel(value)}. Kept the previous value.` };
    }
    return { rm: value, weight, rawWeight: raw };
  }

  const rm = solveRepsForWeight(value, currentRm, core, undefined, isTableRm);
  if (!Number.isFinite(rm)) {
    const rulerRm = solveRepsForWeight(value, currentRm, core);
    if (Number.isFinite(rulerRm) && inRmSpectrum(rulerRm)) {
      return { message: 'This weight belongs in an RM ruler.' };
    }
    return { message: `No RM estimate at ${fmtKg(value)}. Kept the previous value.` };
  }
  return { rm, weight: value };
}

function getTableRmDial(startVal) {
  const { intW, activeMax, rec20, env } = getCore();
  const { heavyMax, midMax, highFn } = state.ranges;
  const isAvailable = (rm) => isTableRm(rm) &&
    Number.isFinite(solveWeightForRm(rm, intW, activeMax, rec20, env).val);
  const edges = [
    startVal,
    ...allSpectrumRanges.flatMap(({ min, max }) => [min - 0.25, max + 0.25]),
    heavyMax, heavyMax + 0.25, midMax, midMax + 0.25, 19.75,
  ].filter(isAvailable);

  return {
    min: edges.length ? Math.min(...edges) : undefined,
    max: highFn === 'XRMV3H' && edges.length ? Math.max(...edges) : undefined,
    clampTravel: true,
    allowTick: isAvailable,
    snapValue: (value) => {
      if (isAvailable(value)) return value;
      return edges.reduce((closest, edge) =>
        Math.abs(edge - value) < Math.abs(closest - value) ? edge : closest, edges[0] ?? startVal);
    },
  };
}

function getEditableRowCell(row, kind) {
  return unifiedTable.querySelector(`[data-edit-cell="${kind}"][data-row-id="${row.id}"]`);
}

function commitRowEdit(row, kind, value, sourceList, restoreFocus = false) {
  lastSolverErr = '';
  const currentRm = Number(getEditableRowCell(row, 'rm')?.dataset.editValue ?? row.rm);
  const { rm, weight, message } = resolveRowEdit(kind, value, currentRm, getCore());
  if (!message) {
    row.rm = rm;
    row.pinnedW = kind === 'w' ? weight : null;
    save();
  }
  renderAll();
  const cell = getEditableRowCell(row, kind);
  const destinationList = cell?.closest('.uni-list');
  if (restoreFocus && cell?.getClientRects().length) cell.focus({ preventScroll: true });

  const movedSection = !message && destinationList && destinationList !== sourceList;
  if (!message && !movedSection) return;
  const notice = document.createElement('div');
  notice.className = 'uni-edit-notice';
  notice.setAttribute('role', 'status');
  if (message) cell?.closest('.uni-row').append(notice);
  else sourceList?.append(notice);
  const sectionName = destinationList?.id === 'enduranceRmRows' ? 'Endurance spectrum' : 'RM table';
  queueMicrotask(() => { notice.textContent = message || `Moved to ${sectionName}.`; });
  setTimeout(() => notice.remove(), 4800);
}

function previewDialField(element, format = formatDialValue) {
  const isInput = element instanceof HTMLInputElement;
  const original = isInput ? element.value : [...element.childNodes];
  return {
    paint(value) {
      if (isInput) element.value = format(value);
      else element.textContent = format(value);
    },
    restore() {
      if (isInput) element.value = original;
      else element.replaceChildren(...original);
    },
  };
}

function previewRowDial(row, kind, selectedCell) {
  const rmCell = getEditableRowCell(row, 'rm');
  const weightCell = getEditableRowCell(row, 'w');
  const currentRm = Number(rmCell.dataset.editValue);
  const currentWeight = parseFloat(weightCell.dataset.editValue);
  const core = getCore();
  const isWeight = kind === 'w';
  const formatWeight = (value) => `${formatDialValue(value)} kg`;
  const selection = previewDialField(selectedCell, isWeight ? formatWeight : fmtRmLabel);
  const result = previewDialField(isWeight ? rmCell : weightCell,
    (value) => formatLiveCalculation(value) + (isWeight ? '-RM' : ' kg'));
  const range = rmCell.parentElement;
  const maxReps = range.querySelector('.uni-bp');
  const rangeParts = [...range.children].filter((element) => element !== rmCell);
  const originalMax = maxReps?.textContent;
  let lastValue;
  const restoreRange = () => {
    if (!maxReps) return;
    maxReps.textContent = originalMax;
    rangeParts.forEach((element) => { element.hidden = false; });
  };

  return {
    paint(value) {
      if (value === lastValue) return;
      lastValue = value;
      selection.paint(value);
      if (value === (isWeight ? currentWeight : currentRm)) {
        selection.restore();
        result.restore();
        restoreRange();
        return;
      }
      const { rm, weight, rawWeight, message } = resolveRowEdit(kind, value, currentRm, core);
      if (message) return;
      if (!maxReps) {
        result.paint(isWeight ? rm : rawWeight);
        return;
      }
      const maximum = Math.round(core.env.MAX_REPS_BP(weight, core.intW, core.activeMax));
      const showRange = rm >= 20 && maximum > rm && maximum < 9999;
      rangeParts.forEach((element) => { element.hidden = !showRange; });
      if (showRange) {
        maxReps.textContent = String(maximum);
        rmCell.textContent = isWeight ? formatLiveCalculation(rm) : fmtRmNumber(rm);
      }
      if (!showRange || !isWeight) result.paint(isWeight ? rm : rawWeight);
    },
    restore() {
      selection.restore();
      result.restore();
      restoreRange();
    },
  };
}

function startUniversalDial(e, opts) {
  const { targetEl, hudKey, startVal, cfg, stepLadder, onChange, onTap } = opts;
  const startX = e.clientX;
  const startY = e.clientY;
  let lastX = startX;
  let rawVal = startVal;
  let releaseVal = startVal;
  let fieldPreview;
  const effectiveSpan = cfg.spanFn(startVal);
  const baseHalfWin = cfg.baseWinFn(effectiveSpan, startVal);
  let halfWin = baseHalfWin;
  let activeStep = stepLadder[0];
  let dragged = false;
  let finished = false;
  const ownerDialog = targetEl.closest('dialog:modal');
  const ownerPopover = targetEl.closest(':popover-open');
  const isStillVisible = () => targetEl.getClientRects().length > 0 &&
    (!ownerDialog || ownerDialog.open) &&
    (!ownerPopover || ownerPopover.matches(':popover-open'));
  const bounded = (value) => Math.min(opts.max ?? Infinity, Math.max(opts.min ?? -Infinity, value));
  const paint = (value) => {
    if (!isStillVisible()) return;
    fieldPreview?.paint(value);
    showDragHud(hudKey, value, value, activeStep, halfWin, targetEl.getBoundingClientRect(),
      Boolean(opts.compact), targetEl, cfg.unit, opts.allowTick);
  };

  try { targetEl.setPointerCapture(e.pointerId); } catch {}

  const onMove = (ev) => {
    if (ev.pointerId !== e.pointerId) return;
    if (!isStillVisible()) {
      finish(ev, true);
      return;
    }
    const totalDx = ev.clientX - startX;
    const distY = Math.abs(ev.clientY - startY);
    if (!dragged) {
      if (Math.abs(totalDx) < 6) return;
      // For list/generic inputs with pan-y, only hijack if horizontal movement dominates
      if (opts.horizontalFirst && distY > Math.abs(totalDx) * 1.15) return;
      dragged = true;
      targetEl.classList.add('dragging');
      fieldPreview = opts.preview?.();
    }

    const zoom = distY <= 22 ? 1 : Math.min(12, 1 + (distY - 22) / 22);
    const stepDx = ev.clientX - lastX;
    lastX = ev.clientX;

    rawVal = rawVal - (stepDx / 170) * (effectiveSpan / zoom);
    if (opts.clampTravel) rawVal = bounded(rawVal);

    halfWin = baseHalfWin / zoom;
    activeStep = stepLadder[0];
    for (const st of stepLadder) {
      if ((st / (halfWin * 2)) * 100 <= 7.5) activeStep = st;
    }
    const activeTol = Math.min(cfg.tol / Math.sqrt(zoom), halfWin * 0.08);
    let best = null, bestDist = Infinity;
    for (const s of cfg.snaps) {
      const d = Math.abs(rawVal - s);
      if (d < bestDist) { bestDist = d; best = s; }
    }
    const snapped = bestDist <= activeTol ? best : +(Math.round(rawVal / activeStep) * activeStep).toFixed(2);
    releaseVal = bounded(opts.snapValue?.(snapped) ?? snapped);
    paint(releaseVal);
  };

  const finish = (event, canceled) => {
    if (finished || event.pointerId !== e.pointerId) return;
    finished = true;
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onCancel);
    targetEl.removeEventListener('lostpointercapture', onCancel);
    targetEl.classList.remove('dragging');
    if (dragged) {
      suppressDialClick = true;
      setTimeout(() => { suppressDialClick = false; }, 120);
      const apply = !canceled && isStillVisible();
      hideDragHud();
      if (apply) {
        updateDialCalculations(() => {
          fieldPreview?.restore();
          onChange(releaseVal);
        }, targetEl);
      } else {
        fieldPreview?.restore();
      }
      opts.onDragEnd?.(!apply);
    } else if (!canceled && onTap) {
      onTap();
    }
  };

  const onUp = (event) => {
    if (opts.clampTravel && event.clientX !== lastX) onMove(event);
    finish(event, false);
  };
  const onCancel = (event) => finish(event, true);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onCancel);
  targetEl.addEventListener('lostpointercapture', onCancel);
}

// Route calculator and settings fields through the same dial.
document.addEventListener('pointerdown', (e) => {
  if (!e.isPrimary || (e.button !== undefined && e.button !== 0)) return;
  finishDialSettle?.();
  const target = e.target.isConnected ? e.target : document.elementFromPoint(e.clientX, e.clientY);

  // 1. Top 4 drag pills (bw, weight, reps, bwp)
  const pill = target?.closest('[data-drag]');
  if (pill) {
    const key = pill.dataset.drag;
    const cfg = key === 'reps' ? BEST_RESULT_REPS_DIAL : DRAG_CFG[key];
    const inp = document.getElementById(cfg.id);
    if (document.activeElement === inp) return;
    const ladder = key === 'bwp' ? [0.01, 0.05, 0.1] : key === 'reps' ? [0.25, 0.5, 1] : [0.5, 1, 2.5, 5, 10];
    startUniversalDial(e, {
      targetEl: pill,
      hudKey: key,
      startVal: state[key],
      cfg,
      stepLadder: ladder,
      min: key === 'reps' ? 1 : undefined,
      preview: () => previewDialField(inp),
      onChange: (nextVal) => {
        state[key] = nextVal;
        save();
        renderAll();
      },
      onTap: () => {
        inp.classList.add('editing');
        pill.classList.add('editing');
        inp.focus();
        const done = () => {
          inp.classList.remove('editing');
          pill.classList.remove('editing');
          inp.removeEventListener('blur', done);
          inp.removeEventListener('keydown', onKey);
        };
        const onKey = (ke) => { if (ke.key === 'Enter') inp.blur(); };
        inp.addEventListener('blur', done);
        inp.addEventListener('keydown', onKey);
      },
    });
    return;
  }

  const spectrumButton = !fxMode && target?.closest('.rm-spectrum-weight');
  if (spectrumButton) {
    rmSpectra.find(({ card }) => card.contains(spectrumButton))?.startDrag(e, spectrumButton);
    return;
  }

  // 2. Unified RM / Weight cells (in 123 mode)
  const uniCell = !fxMode ? target?.closest('[data-edit-cell]') : null;
  if (uniCell && !uniCell.querySelector('input')) {
    const kind = uniCell.dataset.editCell;
    const row = state.uniRows.find((r) => r.id === uniCell.dataset.rowId);
    if (!row) return;
    const storedValue = Number(uniCell.dataset.editValue || (kind === 'rm' ? row.rm : state.weight));
    const startVal = kind === 'rm' ? Math.round(storedValue * 4) / 4 : storedValue;
    const sourceList = uniCell.closest('.uni-list');
    const hudKey = kind === 'rm' ? 'reps' : 'weight';
    const ladder = kind === 'rm' ? [0.25] : [0.5, 1, 2.5, 5, 10];
    startUniversalDial(e, {
      targetEl: uniCell,
      hudKey,
      startVal,
      cfg: DRAG_CFG[hudKey],
      stepLadder: ladder,
      horizontalFirst: true,
      compact: true,
      preview: () => previewRowDial(row, kind, uniCell),
      ...(kind === 'rm' ? getTableRmDial(startVal) : { snapValue: tableDisplayWeight }),
      onChange: (nextVal) => {
        if (kind === 'rm' && nextVal === startVal) return;
        commitRowEdit(row, kind, nextVal, sourceList);
      },
    });
    return;
  }

  // 3. Any other numeric .red-in input (Intervals, Drop-Set, % Table, Groups, Settings, Levels)
  const numIn = target?.closest('input.red-in[type="number"]');
  if (numIn && document.activeElement !== numIn && !numIn.closest('[data-drag]')) {
    const cutoff = rangeCutoffInputs[numIn.id];
    const stepAttr = Number(numIn.step) || 1;
    const isFine = stepAttr <= 0.1;
    const isRep = stepAttr === 0.5 && /rm|rep|ease|level/i.test(numIn.id + ' ' + (numIn.getAttribute('aria-label') || ''));
    const hudKey = isFine ? 'bwp' : isRep ? 'reps' : 'weight';
    const curVal = numIn.value.trim() === '' ? (getCore().activeMax || 100) : Number(numIn.value);
    const startVal = Number.isFinite(curVal) ? curVal : 0;
    const ladder = cutoff ? [1] : isFine ? [0.01, 0.05, 0.1, 0.5] : isRep ? [0.5, 1, 2] : [0.5, 1, 2.5, 5, 10];
    const dynCfg = {
      ...DRAG_CFG[hudKey],
      unit: '',
      snaps: [],
      tol: 0,
      labels: null,
      spanFn: (v) => isFine ? Math.max(0.5, Math.abs(v) * 1.2) : Math.max(10, Math.abs(v) * 1.4),
      baseWinFn: (span) => span * 0.55,
    };
    startUniversalDial(e, {
      targetEl: numIn,
      hudKey,
      startVal,
      cfg: dynCfg,
      stepLadder: ladder,
      ...(cutoff && rangeCutoffBounds(cutoff.key)),
      horizontalFirst: true,
      compact: true,
      preview: () => previewDialField(numIn),
      onChange: (nextVal) => {
        numIn.value = nextVal;
        numIn.dispatchEvent(new Event('input', { bubbles: true }));
      },
      onTap: () => numIn.focus(),
      onDragEnd: cutoff ? (canceled) => {
        if (canceled) numIn.value = state.ranges[cutoff.key];
        else requestRangeCutoff(numIn);
      } : undefined,
    });
  }
});

document.querySelector('[data-open-table]').addEventListener('click', () => {
  document.getElementById('mode-reptopia').scrollIntoView({ block: 'start' });
});

document.querySelectorAll('.proto-pill').forEach((btn) =>
  btn.addEventListener('click', () => {
    state.protoTab = btn.dataset.proto;
    save();
    syncUI();
    renderDiagramsPage(getCore());
  })
);

document.getElementById('btn-reset').addEventListener('click', () => {
  state = structuredClone(DEFAULT_STATE);
  save();
  renderAll();
});

// Auto-blur input when mobile on-screen keyboard is dismissed
if (window.visualViewport) {
  let prevH = window.visualViewport.height;
  window.visualViewport.addEventListener('resize', () => {
    const curH = window.visualViewport.height;
    if (curH - prevH > 100 && document.activeElement && (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA')) {
      document.activeElement.blur();
    }
    prevH = curH;
  });
}

// ==================== F2 (123/fx) + F1 TOP FUNCTION LINE + F4 COLOR VARIABLE TRACING ====================
let fxMode = false;
let fxSelectedId = null;

const fxBar = document.getElementById('fxBar');
const fxBarExpr = document.getElementById('fxBarExpr');
const fxDefinition = document.getElementById('fxDefinition');
const fxLegend = document.getElementById('fxLegend');

const liftInputs = ['intW', 'weight', 'reps'];
const fxVariables = {
  bw: { selector: '[data-drag="bw"]' },
  bwp: { selector: '[data-drag="bwp"]' },
  weight: { selector: '[data-drag="weight"]' },
  reps: { selector: '[data-drag="reps"]' },
  intW: { selector: '#set-intw', inputs: ['bwp', 'bw'] },
  rec20: { inputs: liftInputs },
  predMax: {},
  targetReps: { selector: '.uni-rm, .rm-spectrum-indicator[data-between], [data-spectrum-rm][aria-pressed="true"]', row: true },
  rowWeight: { selector: '.uni-w', row: true },
  lk1: { selector: '#in-lk1' },
  lkStep: { selector: '#in-lkstep' },
  ease: { selector: '#in-ease' },
  type: { selector: '#in-curve' },
  addition: { selector: '#in-addition' },
  interval: { selector: '#in-interval' },
};
const fxIdentifier = /\b[A-Za-z_][A-Za-z_0-9]*\b/g;

function getSelectedFxResult() {
  if (!fxSelectedId) return null;
  const result = document.querySelector(`[data-fx-id="${CSS.escape(fxSelectedId)}"]`)
    || document.getElementById(fxSelectedId);
  return result?.getClientRects().length ? result : null;
}

function clearFxTraces() {
  document.querySelectorAll('.fx-selected').forEach((el) => el.classList.remove('fx-selected'));
  document.querySelectorAll('[data-fx-trace]').forEach((el) => el.removeAttribute('data-fx-trace'));
}

function getFxVariables(call, core) {
  const direct = (call.match(fxIdentifier) || []).filter((name) => Object.hasOwn(fxVariables, name));
  const names = new Set(direct);

  for (const name of names) {
    let inputs = fxVariables[name]?.inputs;
    if (name === 'predMax' && !core.hasCustom) {
      inputs = liftInputs;
    }
    inputs?.forEach((input) => names.add(input));
  }
  return { direct, names };
}

function applyVarTraces(names, selected) {
  for (const name of names) {
    const variable = fxVariables[name];
    const selector = variable?.selector;
    if (!selector) continue;
    const root = variable?.row ? selected.closest('.uni-row, .rm-spectrum') : document;
    const inactiveBand = selected.closest('.rm-spectrum-band-row:not([data-active])');
    const target = name === 'targetReps' && inactiveBand
      ? inactiveBand.querySelector('.rm-spectrum-band') : root?.querySelector(selector);
    if (target && target !== selected && !target.dataset.fxTrace) target.dataset.fxTrace = name;
  }
}

function expandFxCall(call, definition) {
  const start = call.indexOf(`${definition.name}(`);
  if (start < 0) return definition.expr;
  const argsStart = start + definition.name.length + 1;
  const end = call.indexOf(')', argsStart);
  if (end < 0) return definition.expr;
  const args = call.slice(argsStart, end).split(',').map((arg) => arg.trim());
  if (args.length !== definition.params.length) return definition.expr;

  const replacements = new Map(definition.params.map((param, index) => {
    const arg = args[index];
    return [param, /[+*/ -]/.test(arg) ? `(${arg})` : arg];
  }));
  const expression = definition.expr.replace(fxIdentifier, (word) => replacements.get(word) ?? word);
  if (start === 0 && end === call.length - 1) return expression;
  return call.slice(0, start) + '(' + expression + ')' + call.slice(end + 1);
}

function getRmFxAttributes(row, solved, valid) {
  if (!valid) return '';
  const variables = [...new Set(solved.call.match(fxIdentifier))]
    .filter((name) => name !== 'targetReps' && Object.hasOwn(fxVariables, name));
  const call = `SOLVE_RM(${['rowWeight', ...variables].join(', ')})`;
  return ` data-fx-id="rm-${row.id}" data-fx-fn="SOLVE_RM" data-fx-call="${call}" data-fx-forward="${solved.call}" data-fx-forward-name="${solved.fn}"`;
}

function refreshFxBar(core) {
  clearFxTraces();
  fxBarExpr.removeAttribute('tabindex');
  fxDefinition.removeAttribute('tabindex');
  if (!fxMode) {
    fxBar.classList.add('hidden');
    fxDefinition.classList.add('hidden');
    return;
  }
  fxBar.classList.remove('hidden');
  fxBarExpr.classList.remove('fx-number-value', 'fx-function-value');
  fxDefinition.classList.add('hidden');

  const el = getSelectedFxResult();
  fxLegend.classList.toggle('hidden', Boolean(el));
  if (!el) {
    fxSelectedId = null;
    fxBarExpr.textContent = 'Select a cell';
    return;
  }

  const selection = el.closest('[data-drag]') || el;
  selection.classList.add('fx-selected');
  if (!el.dataset.fxFn) {
    const value = el.dataset.fxNumber ?? el.dataset.bwp ?? el.value;
    fxBarExpr.classList.add('fx-number-value');
    fxBarExpr.textContent = `=${value}`;
    return;
  }

  fxBarExpr.classList.add('fx-function-value');
  const fnName = el.dataset.fxFn;
  const callStr = el.dataset.fxCall;
  const { direct, names } = getFxVariables(callStr, core);
  fxBarExpr.replaceChildren(createFormulaMath(callStr, direct));

  const definition = DEFAULT_NAMED_FUNCTIONS.find((fn) => fn.name === (el.dataset.fxForwardName || fnName));
  fxDefinition.classList.toggle('hidden', !definition);
  if (definition) {
    const forward = el.dataset.fxForward;
    const expression = expandFxCall(forward || callStr, definition);
    if (forward) {
      const context = document.createElement('div');
      context.className = 'fx-solver-context';
      context.append('Solve for ', createFormulaMath('targetReps', ['targetReps']));
      const equation = document.createElement('div');
      equation.className = 'fx-equation';
      const target = document.createElement('span');
      target.className = 'fx-equation-target';
      target.append('=', createFormulaMath('rowWeight', direct));
      equation.append(createFormulaMath(expression, [...direct, 'targetReps']), target);
      fxDefinition.replaceChildren(context, equation);
    } else {
      fxDefinition.replaceChildren(createFormulaMath(expression, direct));
    }
  }
  for (const expression of [fxBarExpr, fxDefinition]) {
    if (expression.scrollWidth > expression.clientWidth) expression.tabIndex = 0;
  }
  applyVarTraces(names, el);
}

function setFxMode(on) {
  fxMode = on;
  document.body.classList.toggle('fx-mode', fxMode);
  document.querySelectorAll('#fxSwitch .fx-sw-btn').forEach((b) =>
    b.classList.toggle('active', (b.dataset.fxMode === 'fx') === fxMode)
  );
  // Never auto-select a function when toggling fx on; let the user see inputs vs outputs first
  fxSelectedId = null;
  renderAll(true);
}

document.querySelectorAll('#fxSwitch .fx-sw-btn').forEach((btn) =>
  btn.addEventListener('click', () => setFxMode(btn.dataset.fxMode === 'fx'))
);

document.addEventListener('focusin', (event) => {
  const input = event.target.closest('.red-in[type="number"][id]');
  if (!fxMode || !input || fxSelectedId === input.id) return;
  fxSelectedId = input.id;
  refreshFxBar();
});

document.addEventListener('click', (event) => {
  if (!fxMode) return;
  const target = event.target.closest('[data-fx-fn], [data-fx-number], .lift-pill[data-fx-id], .red-in[type="number"][id], [data-drag]');
  const cell = target?.matches('[data-drag]') ? target.querySelector('input') : target;
  if (!cell) return;

  if (cell.dataset.fxFn) event.preventDefault();
  const id = cell.dataset.fxId || cell.id;
  fxSelectedId = cell.dataset.fxFn && fxSelectedId === id ? null : id;
  refreshFxBar(getCore());
});

const syncFormulaChoices = installFormulaChooser();
renderAll();
installTechnicalSettingExamples();
