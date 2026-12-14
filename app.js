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

const STORAGE_KEY = 'reptopia_min_v7';

const COMPONENT_VERSIONS = {
  app: 'v.app.1214.36',
  dial: 'v.dial.3.1',
  presets: 'v.presets.1.4',
  table: 'v.table.2.2',
  graph: 'v.graph.1.2',
  formulas: 'v.formulas.2.4',
  groups: 'v.groups.1.1',
  protocols: 'v.protocols.1.0',
  ladder: 'v.ladder.1.0',
  levels: 'v.levels.1.1',
  tutorials: 'v.tut.2.7',
  ergo: 'v.ergo.1.1',
  experimental: 'v.experimental.1.0',
};

const isDevHost = /^(localhost|127\.|10\.|192\.168\.|100\.)/.test(window.location.hostname);

const DEFAULT_STATE = {
  page: 'calc',
  calcMode: 'reptopia',
  protoTab: 'upper',
  showTutorials: true,
  devMode: isDevHost,
  tutVoice: 'teddy',
  theme: 'light',
  handMode: 'center',
  screenWidth: 100,
  topDrop: 0,
  profile: { enabled: false, sex: null, age: null },
  bw: 74,
  weight: 100,
  reps: 5,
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
  intvMode: 'reptopia',
  intvParams: { start: 1, end: 30, step: 2, ratio: 1.4 },
  ranges: { heavyMax: 14, heavyFn: 'XRMV3H', midMax: 20, midFn: 'XRMV3', highFn: 'XRM' },
  uniRows: [
    { id: 'r1', rm: 1, zone: 'super max' },
    { id: 'r18', rm: 1.8, zone: 'eazy max' },
    { id: 'r28', rm: 2.8, zone: 'easy 2' },
    { id: 'r38', rm: 3.8, zone: 'easy 3' },
    { id: 'r6', rm: 6, zone: '' },
    { id: 'r8', rm: 8, zone: 'easy 5' },
    { id: 'r9', rm: 9, zone: '' },
    { id: 'r10', rm: 10, zone: '' },
    { id: 'r12', rm: 12, zone: 'easy 4' },
    { id: 'r13', rm: 13, zone: '' },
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

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_STATE);
    const p = JSON.parse(raw);
    const validModes = ['reptopia', 'graph'];
    return {
      ...structuredClone(DEFAULT_STATE),
      ...p,
      page: 'calc',
      profile: { ...DEFAULT_STATE.profile, ...p.profile },
      calcMode: validModes.includes(p.calcMode) ? p.calcMode : 'reptopia',
      group: { ...DEFAULT_STATE.group, ...(p.group || {}) },
      ranges: { ...DEFAULT_STATE.ranges, ...(p.ranges || {}) },
      intvParams: { ...DEFAULT_STATE.intvParams, ...(p.intvParams || {}) },
      uniRows: Array.isArray(p.uniRows) && p.uniRows.length ? p.uniRows : structuredClone(DEFAULT_STATE.uniRows),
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
  document.getElementById('btn-pwa-install').classList.remove('hidden');
});

document.getElementById('btn-pwa-install').addEventListener('click', async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  document.getElementById('btn-pwa-install').classList.add('hidden');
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

  const rec14 = env.RECV3H ? env.RECV3H(intW, state.reps, state.weight) : NaN;
  const rec20 = env.RECV3 ? env.RECV3(intW, state.weight, state.reps) : NaN;
  const autoMax = env.PRED_MAX ? env.PRED_MAX(rec14, rec20, state.reps) : NaN;
  const hasCustom = state.customMax !== '' && Number.isFinite(Number(state.customMax));
  const activeMax = hasCustom ? Number(state.customMax) : autoMax;
  const predSource = hasCustom ? 'active' : state.reps > 14 ? 'rec20' : 'rec14';
  const recType = env.RECORD ? env.RECORD(state.weight, intW, state.reps, state.curve) : NaN;

  env.rec14 = rec14;
  env.rec20 = rec20;
  env.predMax = activeMax;
  env.recType = recType;

  const sysVars = { ...baseSysVars, intW, lfw, tW, rec14, rec20, predMax: activeMax };
  return { env, sysVars, intW, rec14, rec20, activeMax, hasCustom, predSource, lfw, recType };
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
  const w = env.floor(env.XRM(rm + state.ease, intW, activeMax, state.curve) + state.addition, state.interval);
  return { val: w, fn: 'XRM', call: 'floor(XRM(targetReps + ease, intW, predMax, type) + addition, interval)' };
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

function solveRepsForWeight(target, currentRm, { intW, activeMax, rec20, env }) {
  const { heavyMax, midMax } = state.ranges || DEFAULT_STATE.ranges;
  const weightAt = (rm) => solveWeightForRm(rm, intW, activeMax, rec20, env).val;
  const matches = (weight) => Number.isFinite(weight) && fmt(weight) === fmt(target);
  if (matches(weightAt(currentRm))) return currentRm;

  // Search each configured range independently. Adjacent models need not meet at their cutoffs.
  const ranges = [[0, heavyMax], [heavyMax, midMax], [Math.max(heavyMax, midMax), Number.MAX_SAFE_INTEGER]];
  const candidates = [];
  for (const [start, end] of ranges) {
    let low = Math.max(1e-8, start + Math.max(1e-8, Math.abs(start) * Number.EPSILON));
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

  return candidates.reduce((nearest, rm) => {
    return Math.abs(rm - currentRm) < Math.abs(nearest - currentRm) ? rm : nearest;
  }, Infinity);
}

function fmtRmLabel(rm) {
  if (!Number.isFinite(rm)) return 'Err';
  if (rm === 1 || rm >= 30 && rm % 1 === 0) return `${rm}-RM`;
  return `${rm.toFixed(1)}-RM`;
}

function generateIntervalRows(mode) {
  const p = state.intvParams || { start: 1, end: 30, step: 2, ratio: 1.4 };
  if (mode === 'reptopia') return structuredClone(DEFAULT_STATE.uniRows);
  if (mode === 'fib') {
    return [1, 2, 3, 5, 8, 13, 21, 34, 55].map((rm, i) => ({ id: `f${i}`, rm, zone: rm === 1 ? 'super max' : '' }));
  }
  if (mode === 'heavy') {
    return [1, 1.5, 1.8, 2, 3, 4, 5, 6, 8, 10, 12].map((rm, i) => ({
      id: `h${i}`,
      rm,
      zone: rm === 1 ? 'super max' : rm === 1.8 ? 'eazy max' : '',
    }));
  }
  const rows = [];
  const start = Number(p.start);
  const end = Number(p.end);
  if (mode === 'linear') {
    const step = Number(p.step);
    if (!Number.isFinite(start) || !Number.isFinite(end) || !Number.isFinite(step) || step <= 0) {
      lastSolverErr = 'Linear interval requires positive step';
      return state.uniRows;
    }
    for (let r = start, n = 0; r <= end + 1e-6 && n < 40; r = +(r + step).toFixed(2), n++) {
      rows.push({ id: `lin${n}`, rm: r, zone: r === 1 ? 'super max' : '' });
    }
  } else if (mode === 'geo') {
    const ratio = Number(p.ratio);
    if (!Number.isFinite(start) || !Number.isFinite(end) || !Number.isFinite(ratio) || ratio <= 1.01 || start <= 0) {
      lastSolverErr = 'Geometric interval requires Start > 0 and Ratio > 1.01';
      return state.uniRows;
    }
    for (let r = start, n = 0; r <= end + 1e-6 && n < 40; r = +(r * ratio).toFixed(1), n++) {
      if (rows.length && Math.abs(rows[rows.length - 1].rm - r) < 0.05) r = +(r + 0.1).toFixed(1);
      rows.push({ id: `geo${n}`, rm: r, zone: r === 1 ? 'super max' : '' });
    }
  }
  return rows.length ? rows : state.uniRows;
}

/* ==================== RENDER CALCULATOR ==================== */
function renderCalc(core) {
  const { env, intW, rec14, rec20, activeMax, hasCustom, predSource, lfw } = core;

  document.getElementById('out-rec14').textContent = Number.isFinite(rec14) ? fmtKg(rec14) : 'Err';
  document.getElementById('out-rec20').textContent = Number.isFinite(rec20) ? fmtKg(rec20) : 'Err';
  const use14 = predSource === 'rec14' && Number.isFinite(rec14);
  const use20 = predSource === 'rec20' && Number.isFinite(rec20);
  const p14 = document.getElementById('pred-col-14');
  const p20 = document.getElementById('pred-col-20');
  p14.classList.toggle('active', use14);
  p20.classList.toggle('active', use20);
  p14.classList.toggle('editable-max', true);
  p20.classList.toggle('editable-max', true);
  document.getElementById('out-active-max').textContent = Number.isFinite(activeMax) ? fmtKg(activeMax) : 'Err';
  document.getElementById('out-active-max-label').textContent = hasCustom ? 'Custom 1RM override:' : 'Active predicted 1RM:';
  document.getElementById('out-custom-row').classList.toggle('hidden', !hasCustom && (!fxMode || predSource !== 'active'));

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
  const uniEl = document.getElementById('out-unified');
  if (uniEl) {
    uniEl.innerHTML = state.uniRows
      .map((row) => {
        const solved = solveWeightForRm(row.rm, intW, activeMax, rec20, env);
        const hasPinnedErr = row.err && Number.isFinite(row.pinnedW);
        const displayW = hasPinnedErr ? row.pinnedW : solved.val;
        const wOk = Number.isFinite(displayW);
        const rmOk = !hasPinnedErr && Number.isFinite(row.rm);
        const bp = wOk ? env.MAX_REPS_BP(displayW, intW, activeMax) : NaN;
        const bpStr = row.rm >= 20 && Number.isFinite(bp) && bp > 0 && bp < 9999 ? String(Math.round(bp)) : '';
        const rmHtml = rmOk
          ? fmtRmLabel(row.rm)
          : `<span class="cell-err" title="${row.err || 'Out of domain'}">Err</span>`;
        const wHtml = wOk
          ? fmtKg(displayW)
          : `<span class="cell-err" title="Impossible value for ${solved.fn}">Err</span>`;
        const delBtn = row.custom ? `<button type="button" class="uni-del" data-del-row="${row.id}" aria-label="Remove row">×</button>` : '';
        const bpAttrs = bpStr ? ` data-fx-id="bp-${row.id}" data-fx-fn="MAX_REPS_BP" data-fx-call="MAX_REPS_BP(rowWeight, intW, predMax)" data-fx-row-weight="${displayW}"` : '';
        const weightAttrs = hasPinnedErr ? '' : ` data-fx-id="uni-${row.id}" data-fx-fn="${solved.fn}" data-fx-call="${solved.call}" data-fx-target-reps="${row.rm}"`;
        return `
          <div class="uni-row" data-row-id="${row.id}">
            <div class="uni-rm uni-cell-edit" data-edit-cell="rm" data-row-id="${row.id}">${rmHtml}</div>
            <div class="uni-zone"><span>${row.zone || ''}</span><span class="uni-fn-tag mono">${solved.fn}</span></div>
            <div class="uni-w uni-cell-edit mono" data-edit-cell="w" data-row-id="${row.id}"${weightAttrs}>${wHtml}</div>
            <div class="uni-bp mono"${bpAttrs}>${bpStr}${delBtn}</div>
          </div>`;
      })
      .join('');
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

function renderActiveListChart(svg, { env, intW, activeMax, rec20 }) {
  const W = 420, H = 205, pad = { top: 20, right: 18, bottom: 26, left: 40 };
  const pw = W - pad.left - pad.right, ph = H - pad.top - pad.bottom;

  // Gather active list points with solved weights
  const listPts = state.uniRows
    .map((row) => {
      const w = solveWeightForRm(row.rm, intW, activeMax, rec20, env).val;
      return Number.isFinite(row.rm) && Number.isFinite(w) ? { r: row.rm, w } : null;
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
  document.getElementById('out-named-fns').innerHTML = DEFAULT_NAMED_FUNCTIONS.map((fn) => `
    <div class="fn-card">
      <div class="fn-sig">${fn.name}(${fn.params.join(', ')})</div>
      <div class="fn-desc">${fn.desc}</div>
      <div class="formula-definition mono">${fn.expr}</div>
    </div>`
  ).join('');
}

/* ==================== SYNC & EVENTS ==================== */
const liftPresets = [...document.querySelectorAll('#liftPresets .lift-pill')];
const bestLikeTag = document.getElementById('bestLikeTag');

function syncLiftPreset() {
  let label = `${Math.round(state.bwp * 100)}% BW`;
  liftPresets.forEach((button) => {
    const active = Math.abs(Number(button.dataset.bwp) - state.bwp) < 1e-6;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
    if (active) label = `${button.querySelector('.lift-name').textContent}-like`;
  });
  if (bestLikeTag.textContent !== label) bestLikeTag.textContent = label;
}

function syncUI() {
  document.getElementById('in-bw').value = state.bw;
  document.getElementById('in-weight').value = state.weight;
  document.getElementById('in-reps').value = state.reps;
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
  const im = state.intvMode || 'reptopia';
  document.querySelectorAll('#intvPills .intv-pill').forEach((b) =>
    b.classList.toggle('active', b.dataset.intv === im)
  );
  const ipBox = document.getElementById('intvParams');
  if (ipBox) {
    const showP = im === 'linear' || im === 'geo';
    ipBox.classList.toggle('hidden', !showP);
    const ip = state.intvParams || DEFAULT_STATE.intvParams;
    document.getElementById('in-intv-start').value = ip.start;
    document.getElementById('in-intv-end').value = ip.end;
    document.getElementById('intvStepLbl').textContent = im === 'geo' ? 'Ratio' : 'Step';
    document.getElementById('in-intv-step').value = im === 'geo' ? ip.ratio : ip.step;
  }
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
  document.getElementById('in-show-tuts').checked = Boolean(state.showTutorials);
  document.getElementById('in-dev-mode').checked = Boolean(state.devMode);
  document.getElementById('in-tut-voice').value = state.tutVoice || 'teddy';
  document.documentElement.dataset.theme = state.theme || 'light';
  document.body.classList.toggle('hide-dev-ver', !state.devMode);
  document.querySelectorAll('[data-ver]').forEach((el) => {
    const k = el.dataset.ver;
    if (COMPONENT_VERSIONS[k]) el.textContent = COMPONENT_VERSIONS[k];
  });
  document.body.dataset.hand = state.handMode || 'center';
  document.documentElement.style.setProperty('--app-width', `${state.screenWidth || 100}%`);
  document.documentElement.style.setProperty('--top-drop', `${state.topDrop || 0}px`);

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
  document.querySelectorAll('.theme-pill').forEach((b) => b.classList.toggle('active', b.dataset.theme === (state.theme || 'light')));
  document.querySelectorAll('.hand-pill').forEach((b) => b.classList.toggle('active', b.dataset.hand === (state.handMode || 'center')));

  syncLiftPreset();
  syncProfile();

  const isStart = state.page === 'start';
  document.getElementById('tutorialFooter').classList.toggle('hidden', state.page !== 'calc');
  document.getElementById('topSettingsDock').classList.toggle('hidden', isStart);
  document.querySelectorAll('.page').forEach((p) => p.classList.toggle('active', p.id === `page-${state.page}`));

  document.querySelectorAll('.mode-btn').forEach((b) => b.classList.toggle('active', b.dataset.mode === state.calcMode));
  document.querySelectorAll('.mode-panel').forEach((p) => p.classList.toggle('active', p.id === `mode-${state.calcMode}`));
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

bindNum('in-bw', (v) => (state.bw = v));
bindNum('in-weight', (v) => (state.weight = v));
bindNum('in-reps', (v) => (state.reps = v));
bindNum('in-bwp', (v) => { state.bwp = v; syncLiftPreset(); });
bindNum('in-lk1', (v) => (state.lk1 = v));
bindNum('in-lkstep', (v) => (state.lkStep = v));
bindNum('in-rng-heavy', (v) => { state.ranges.heavyMax = v; });
bindNum('in-rng-mid', (v) => { state.ranges.midMax = v; });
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

// Interval Presets / Linear / Geometric / Fibonacci
document.querySelectorAll('#intvPills .intv-pill').forEach((btn) =>
  btn.addEventListener('click', () => {
    lastSolverErr = '';
    state.intvMode = btn.dataset.intv;
    state.uniRows = generateIntervalRows(state.intvMode);
    save();
    renderAll();
  })
);

['in-intv-start', 'in-intv-end', 'in-intv-step'].forEach((id) => {
  const el = document.getElementById(id);
  if (!el) return;
  el.addEventListener('input', () => {
    const v = Number(el.value);
    if (!Number.isFinite(v)) return;
    lastSolverErr = '';
    if (id === 'in-intv-start') state.intvParams.start = v;
    if (id === 'in-intv-end') state.intvParams.end = v;
    if (id === 'in-intv-step') {
      if (state.intvMode === 'geo') state.intvParams.ratio = v;
      else state.intvParams.step = v;
    }
    state.uniRows = generateIntervalRows(state.intvMode);
    save();
    renderAll(true);
  });
});

// Add custom row to unified list
document.getElementById('btn-add-row')?.addEventListener('click', () => {
  const id = `c${Date.now().toString(36)}`;
  state.uniRows.push({ id, rm: 7, zone: 'custom', custom: true });
  state.uniRows.sort((a, b) => a.rm - b.rm);
  save();
  renderAll(true);
});

// Inline RM or Weight editing
document.getElementById('out-unified')?.addEventListener('click', (e) => {
  const del = e.target.closest('[data-del-row]');
  if (del) {
    state.uniRows = state.uniRows.filter((r) => r.id !== del.dataset.delRow);
    save();
    renderAll(true);
    return;
  }
  if (fxMode || suppressDialClick) return; // in fx mode or right after a dial drag, skip inline input
  const cell = e.target.closest('[data-edit-cell]');
  if (!cell || cell.querySelector('input')) return;

  const kind = cell.dataset.editCell; // 'rm' or 'w'
  const rowId = cell.dataset.rowId;
  const row = state.uniRows.find((r) => r.id === rowId);
  if (!row) return;

  const core = getCore();
  const curSolvedW = solveWeightForRm(row.rm, core.intW, core.activeMax, core.rec20, core.env).val;
  const initVal = kind === 'rm' ? row.rm : (Number.isFinite(row.pinnedW) ? row.pinnedW : (Number.isFinite(curSolvedW) ? +curSolvedW.toFixed(1) : ''));

  const inp = document.createElement('input');
  inp.type = 'number';
  inp.step = 'any';
  inp.inputMode = 'decimal';
  inp.className = 'uni-inline-in';
  inp.value = initVal;
  cell.textContent = '';
  cell.appendChild(inp);
  inp.focus();

  let done = false;
  const commit = (cancel = false) => {
    if (done) return;
    done = true;
    if (cancel || inp.value.trim() === '') {
      renderAll(true);
      return;
    }
    const v = Number(inp.value);
    if (!Number.isFinite(v)) {
      renderAll(true);
      return;
    }
    applyRowEdit(row, kind, v);
    save();
    renderAll();
  };

  inp.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') { ev.preventDefault(); commit(false); }
    if (ev.key === 'Escape') { ev.preventDefault(); commit(true); }
  });
  inp.addEventListener('blur', () => commit(false));
});

// Direct 1RM inline edit by clicking Predicted 1RM pill in 123 mode
['pred-col-14', 'pred-col-20'].forEach((pid) => {
  const pill = document.getElementById(pid);
  if (!pill) return;
  pill.addEventListener('click', () => {
    if (fxMode || suppressDialClick || pill.querySelector('input')) return;
    const core = getCore();
    const valEl = pill.querySelector('.val-strong');
    if (!valEl) return;
    const initVal = Number.isFinite(core.activeMax) ? +core.activeMax.toFixed(1) : '';
    const inp = document.createElement('input');
    inp.type = 'number';
    inp.step = '0.5';
    inp.inputMode = 'decimal';
    inp.className = 'uni-inline-in';
    inp.value = initVal;
    valEl.textContent = '';
    valEl.appendChild(inp);
    inp.focus();

    let done = false;
    const commit = (cancel = false) => {
      if (done) return;
      done = true;
      if (cancel || inp.value.trim() === '') { renderAll(true); return; }
      const newMax = Number(inp.value);
      if (!Number.isFinite(newMax)) { renderAll(true); return; }
      lastSolverErr = '';
      state.customMax = newMax;
      save();
      renderAll();
    };
    inp.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') { ev.preventDefault(); commit(false); }
      if (ev.key === 'Escape') { ev.preventDefault(); commit(true); }
    });
    inp.addEventListener('blur', () => commit(false));
  });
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
  state.page = page;
  syncUI();
  if (fxSelectedId) {
    fxSelectedId = null;
    closeFxDefinition();
    refreshFxBar(getCore());
  }
  window.scrollTo(0, 0);
}

document.getElementById('btn-enter-app').addEventListener('click', () => openPage('calc'));

document.getElementById('btn-show-install').addEventListener('click', () => {
  closeSettings();
  openPage('start');
});

// ==================== SETTINGS POPUP ====================
const settingsModal = document.getElementById('settingsModal');
const openSettings = () => settingsModal.classList.remove('hidden');
const closeSettings = () => settingsModal.classList.add('hidden');

document.getElementById('btn-open-settings').addEventListener('click', openSettings);
document.getElementById('btn-close-settings').addEventListener('click', closeSettings);
settingsModal.addEventListener('click', (e) => { if (e.target === settingsModal) closeSettings(); });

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

document.getElementById('in-show-tuts').addEventListener('change', (e) => {
  state.showTutorials = e.target.checked;
  save();
  syncUI();
});

document.getElementById('in-dev-mode').addEventListener('change', (e) => {
  state.devMode = e.target.checked;
  save();
  syncUI();
});

document.getElementById('in-tut-voice').addEventListener('change', (e) => {
  state.tutVoice = e.target.value;
  save();
  syncUI();
});

document.querySelectorAll('.theme-pill').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.theme = btn.dataset.theme;
    save();
    syncUI();
  });
});

document.querySelectorAll('.hand-pill').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.handMode = btn.dataset.hand;
    if (state.handMode !== 'center' && state.screenWidth === 100) {
      state.screenWidth = 86;
    }
    save();
    syncUI();
  });
});

const onWidthChange = (e) => {
  state.screenWidth = Number(e.target.value);
  save();
  syncUI();
};
document.getElementById('in-screen-width').addEventListener('input', onWidthChange);
document.getElementById('in-set-width').addEventListener('input', onWidthChange);

const onDropChange = (e) => {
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
    page: 'calc', mode: 'reptopia', target: '.best-card',
    title: 'Start here: how REPTOPIA works',
    hint: 'Enter your best set to estimate your 1RM and see the weights you could lift for other rep counts. Switch to Graph for the curves, tap fx to see the formulas, or open Settings to tune the calculator.',
  },
  bw: {
    page: 'calc', mode: 'reptopia', target: '.bw-val',
    title: 'Body weight',
    hint: 'Set your body weight, then choose how much of it the lift moves.',
    voice: 'Body weight matters whenever you lift part of yourself. Set Internal W to zero for bench press, zero point six for squats, or zero point nine five for pull-ups so rep predictions stay accurate.',
  },
  inputs: {
    page: 'calc', mode: 'reptopia', target: '[data-drag="weight"]',
    title: 'Adjust a value',
    hint: 'Drag sideways to change it. Move up or down for finer steps, or tap to type.',
    voice: 'Press and drag any red value left or right to pull the magnetic ruler under the needle and watch your estimated one rep max update live. Pull your finger away vertically to zoom in for finer precision, or tap once to type an exact number.',
  },
  halfreps: {
    page: 'calc', mode: 'reptopia', target: '[data-drag="reps"]',
    title: 'Fractional reps',
    hint: 'For a reserve estimate, 1.0 means a single at your limit. The margin you can judge depends on the lift and rep range.',
    voice: 'Fractional reps let you log how much you had left in the tank, or a partial rep. One point five means one full rep plus half a rep left, or stopping halfway through rep two. One point eight is an easy heavy single with almost a full rep in reserve, and twenty point five means twenty clean reps with half a rep left.',
  },
  predmax: {
    page: 'calc', mode: 'reptopia', target: '.pred-grid',
    title: 'Predicted 1RM',
    hint: 'The active model changes when your best set goes above 14 reps.',
    voice: 'Predicted max compares two curves: one to fourteen reps for heavy sets, and five to twenty reps for endurance sets. Above fourteen reps, the calculator automatically switches to the five to twenty model.',
  },
  zones: {
    page: 'calc', mode: 'reptopia', target: '#out-unified .uni-row',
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
    page: 'calc', mode: 'reptopia', target: '[data-fx-id^="bp-"]', fallbackTarget: '#out-unified .uni-row',
    title: 'Endurance and max reps',
    hint: 'High-rep rows pair endurance loads with a max-reps estimate.',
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
const tourApp = document.querySelector('.app');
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
let demoTimers = [];
let demoRaf = null;
let savedSnapshot = null;

function clearDemo() {
  demoTimers.forEach((id) => clearTimeout(id));
  demoTimers = [];
  if (demoRaf) { cancelAnimationFrame(demoRaf); demoRaf = null; }
  tourGhost.classList.add('hidden');
  dragHud.classList.add('hidden');
}

function setAudioStatus(message = '') {
  tutorialAudioStatus.textContent = message;
  tutorialAudioStatus.classList.toggle('hidden', !message);
}

function setNarrationPlaying(playing) {
  tutorialPlayButton.dataset.playing = String(playing);
  tutorialPlayButton.setAttribute('aria-label', playing ? 'Pause narration' : 'Play narration');
}

function setCaption(text = '') {
  if (tourCaptions && tourCaptions.textContent !== text) tourCaptions.textContent = text;
}

function stopVoice() {
  playbackAttempt++;
  clearTimeout(narrationAdvanceTimer);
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
  const appRect = tourApp.getBoundingClientRect();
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
        const simDisp = Math.round(simRaw / 5) * 5;
        tourGhost.style.left = `${baseX - wave * 34}px`;
        tourGhost.style.top = `${baseY + Math.abs(wave) * 26}px`;
        state.weight = simDisp;
        renderAll();
        showDragHud('weight', simDisp, simRaw, startW, simDisp, 5, 60, 1 + Math.abs(wave) * 1.5, pr);
        if (p < 1) demoRaf = requestAnimationFrame(animate);
        else {
          dragHud.classList.add('hidden');
          tourGhost.classList.add('hidden');
        }
      };
      demoRaf = requestAnimationFrame(animate);
    }, 800));
  } else if (key === 'halfreps') {
    const seq = [
      { delay: 600, r: 1.0 },
      { delay: 1900, r: 1.5 },
      { delay: 3400, r: 1.8 },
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
        showDragHud('reps', step.r, step.r, 1.0, step.r, 0.5, 1.5, 4.0, pr);
      }, step.delay));
    });
    demoTimers.push(setTimeout(() => {
      dragHud.classList.add('hidden');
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
  if (t.mode && state.calcMode !== t.mode) {
    state.calcMode = t.mode;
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
  if (!tourActive) {
    tourReturnFocus = document.activeElement;
    tourApp.inert = true;
    settingsModal.inert = true;
    savedSnapshot = {
      settingsOpen: !settingsModal.classList.contains('hidden'),
      page: state.page,
      calcMode: state.calcMode,
      weight: state.weight,
      reps: state.reps,
      bwp: state.bwp,
      curve: state.curve,
    };
  }
  tourActive = true;
  tourOrder = order;
  const singleStep = tourOrder.length === 1;
  tourPrev.hidden = singleStep;
  tourNext.hidden = singleStep;
  const idx = tourOrder.indexOf(key);
  showTourStep(idx);
}

function closeTutorial() {
  tourActive = false;
  stopVoice();
  clearDemo();
  tourOverlay.classList.add('hidden');
  tourApp.inert = false;
  settingsModal.inert = false;
  if (savedSnapshot) {
    const { settingsOpen, ...previousState } = savedSnapshot;
    if (settingsOpen) openSettings();
    else closeSettings();
    Object.assign(state, previousState);
    savedSnapshot = null;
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

function updateCaption() {
  const { currentTime, duration } = tutorialAudio;
  if (!narrationHasStarted || !Number.isFinite(duration) || duration <= 0) return;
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
    const pause = !keyOverride && tutorialPlayButton.dataset.playing === 'true';
    clearTimeout(narrationAdvanceTimer);
    const playing = !pause && tourIdx < tourOrder.length - 1;
    setNarrationPlaying(playing);
    if (playing) {
      const readingTime = Math.max(7000, TUTORIALS[key].hint.split(/\s+/).length * 330);
      narrationAdvanceTimer = setTimeout(() => showTourStep(tourIdx + 1), readingTime);
    }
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

const tutorialIndex = document.getElementById('tutorialIndex');
const allTutorials = [...CALC_TOUR, ...Object.keys(TUTORIALS).filter((key) => !CALC_TOUR.includes(key))];
document.getElementById('tutorialCount').textContent = `${allTutorials.length} lessons`;
const topicLabels = {
  overview: 'Overview', bw: 'Bodyweight', inputs: 'Controls', halfreps: 'Reps',
  predmax: '1RM', zones: 'Table', highreps: 'Endurance', formulas: 'Formulas',
  lookup: 'Ladder', coach: 'Groups', levels: 'Levels',
};

function playFromTopic(key) {
  tutorialIndex.close();
  closeSettings();
  openTutorial(key, allTutorials);
}

document.getElementById('tutorialLessons').replaceChildren(...allTutorials.map((key) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = topicLabels[key];
  button.title = TUTORIALS[key].title;
  button.addEventListener('click', () => playFromTopic(key));
  return button;
}));
document.getElementById('btn-play-tour').addEventListener('click', () => playFromTopic(allTutorials[0]));
document.querySelectorAll('[data-start-tour]').forEach((button) => {
  button.addEventListener('click', () => tutorialIndex.showModal());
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
    if (key === 'reps') state.reps = +(state.reps + delta).toFixed(1);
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
    snaps: [1, 3, 5, 8, 10, 12, 15, 20, 25, 30], tol: 1.0,
  },
  bwp: {
    id: 'in-bwp', unit: '', step: 0.1, fine: 0.05, ultra: 0.01,
    spanFn: (v) => Math.max(0.4, Math.abs(v) * 1.2),
    baseWinFn: (span) => span * 0.55,
    snaps: liftPresets.map((button) => Number(button.dataset.bwp)), tol: 0.07,
    labels: Object.fromEntries(liftPresets.map((button) => [button.dataset.bwp, button.dataset.dialLabel])),
  },
};

const dragHud = document.getElementById('dragHud');

function showDragHud(key, displayVal, gridVal, startVal, snapped, activeStep, halfWin, zoom, rect, compact = false) {
  const cfg = DRAG_CFG[key];
  const hudW = compact ? 232 : 292;
  const hudH = compact ? 64 : 78;
  const left = Math.max(10, Math.min(window.innerWidth - hudW - 10, rect.left + rect.width / 2 - hudW / 2));
  const top = Math.max(10, rect.top - hudH);
  dragHud.classList.toggle('compact', compact);

  // Deterministic world-fixed ticks based ONLY on zoom (halfWin) — never pop in/out while scrolling horizontally!
  const LADDER = key === 'bwp'
    ? [0.01, 0.05, 0.1, 0.2, 0.25, 0.5]
    : key === 'reps'
    ? [0.5, 1, 2, 5, 10, 20]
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
    if (pct < 2 || pct > 98) continue;
    labelVals.add(t);
    const lbl = cfg.labels?.[t] ?? (key === 'bwp' ? t.toFixed(2) : (t % 1 === 0 ? String(t) : t.toFixed(1)));
    const isLocked = Math.abs(t - displayVal) < 1e-4;
    labelHtml.push(`<span class="mono" style="position:absolute;left:${pct}%;top:4px;transform:translateX(-50%);font-size:9.5px;line-height:1;color:${isLocked ? 'var(--red)' : '#888'};font-weight:${isLocked ? 700 : 500};">${lbl}</span>`);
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
    dotVals.add(t);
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

  const valStr = key === 'bwp' ? displayVal.toFixed(2) : (displayVal % 1 === 0 ? String(displayVal) : displayVal.toFixed(1));
  const delta = +(displayVal - startVal).toFixed(2);
  const deltaStr = delta === 0 ? '0' : (delta > 0 ? `+${delta}` : `${delta}`);
  const statusBadge = snapped !== null
    ? `<span class="hud-snap mono">SNAP ${cfg.labels?.[snapped] || snapped}</span>`
    : `<span class="hud-delta mono">${deltaStr}</span>`;
  const zoomTag = zoom > 1.2 ? `<span class="hud-delta mono">${zoom.toFixed(1)}×</span>` : '';

  const miniLabel = cfg.labels?.[displayVal] ? `${valStr} (${cfg.labels[displayVal]})` : `${valStr}${cfg.unit ? ' ' + cfg.unit : ''}`;
  dragHud.style.left = `${left}px`;
  dragHud.style.top = `${top}px`;
  dragHud.innerHTML = `
    <div class="hud-mini-val mono">${miniLabel}</div>
    <div class="hud-ruler">
      ${minorTicks}
      ${ticks}
      <div class="hud-needle"></div>
    </div>
  `;
  dragHud.classList.remove('hidden');
}

// Universal v.dial.3.0 — every editable number in the entire app uses the exact same magnetic scale dial
let suppressDialClick = false;

function applyRowEdit(row, kind, value) {
  lastSolverErr = '';
  if (kind === 'rm') {
    if (value <= 0) {
      lastSolverErr = 'RM must be greater than zero';
      return;
    }
    row.rm = value;
    row.pinnedW = null;
    row.err = '';
    return;
  }

  const core = getCore();
  const rm = solveRepsForWeight(value, row.rm, core);
  if (Number.isFinite(rm)) {
    row.rm = rm;
    row.pinnedW = null;
    row.err = '';
    return;
  }
  row.pinnedW = value;
  row.err = `No matching RM for ${fmtKg(value)} with the current Best Result and formulas`;
  lastSolverErr = row.err;
}

function startUniversalDial(e, opts) {
  const { targetEl, hudKey, startVal, cfg, stepLadder, onChange, onTap } = opts;
  const startX = e.clientX;
  const startY = e.clientY;
  let lastX = startX;
  let rawVal = startVal;
  const effectiveSpan = cfg.spanFn(startVal);
  const baseHalfWin = cfg.baseWinFn(effectiveSpan);
  let dragged = false;
  const initRect = targetEl.getBoundingClientRect();

  try { targetEl.setPointerCapture(e.pointerId); } catch {}

  const onMove = (ev) => {
    const totalDx = ev.clientX - startX;
    const distY = Math.abs(ev.clientY - startY);
    if (!dragged) {
      if (Math.abs(totalDx) < 6) return;
      // For list/generic inputs with pan-y, only hijack if horizontal movement dominates
      if (opts.horizontalFirst && distY > Math.abs(totalDx) * 1.15) return;
      dragged = true;
      targetEl.classList.add('dragging');
    }

    const zoom = distY <= 22 ? 1 : Math.min(12, 1 + (distY - 22) / 22);
    const stepDx = ev.clientX - lastX;
    lastX = ev.clientX;

    rawVal = rawVal - (stepDx / 170) * (effectiveSpan / zoom);

    const curHalfWin = baseHalfWin / zoom;
    let activeStep = stepLadder[0];
    for (const st of stepLadder) {
      if ((st / (curHalfWin * 2)) * 100 <= 7.5) activeStep = st;
    }
    const activeTol = Math.min(cfg.tol / Math.sqrt(zoom), curHalfWin * 0.08);
    let snapped = null, best = null, bestDist = Infinity;
    for (const s of cfg.snaps) {
      const d = Math.abs(rawVal - s);
      if (d < bestDist) { bestDist = d; best = s; }
    }
    let nextVal;
    if (bestDist <= activeTol) {
      nextVal = best;
      snapped = best;
    } else {
      nextVal = +(Math.round(rawVal / activeStep) * activeStep).toFixed(2);
    }

    onChange(nextVal);
    showDragHud(hudKey, nextVal, rawVal, startVal, snapped, activeStep, curHalfWin, zoom, initRect, Boolean(opts.compact));
  };

  const onUp = () => {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    targetEl.classList.remove('dragging');
    dragHud.classList.add('hidden');
    if (dragged) {
      suppressDialClick = true;
      setTimeout(() => { suppressDialClick = false; }, 120);
    } else if (onTap) {
      onTap();
    }
  };

  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
}

// Delegated pointerdown: EVERY editable number uses v.dial.3.0
document.addEventListener('pointerdown', (e) => {
  if (e.button !== undefined && e.button !== 0) return;

  // 1. Top 4 drag pills (bw, weight, reps, bwp)
  const pill = e.target.closest('[data-drag]');
  if (pill) {
    const key = pill.dataset.drag;
    const cfg = DRAG_CFG[key];
    const inp = document.getElementById(cfg.id);
    if (document.activeElement === inp) return;
    const ladder = key === 'bwp' ? [0.01, 0.05, 0.1] : key === 'reps' ? [0.5, 1, 2] : [0.5, 1, 2.5, 5, 10];
    startUniversalDial(e, {
      targetEl: pill,
      hudKey: key,
      startVal: state[key],
      cfg,
      stepLadder: ladder,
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

  // 2. Unified RM / Weight cells (in 123 mode)
  const uniCell = !fxMode ? e.target.closest('[data-edit-cell]') : null;
  if (uniCell && !uniCell.querySelector('input')) {
    const kind = uniCell.dataset.editCell;
    const row = state.uniRows.find((r) => r.id === uniCell.dataset.rowId);
    if (!row) return;
    const core = getCore();
    const curSolvedW = solveWeightForRm(row.rm, core.intW, core.activeMax, core.rec20, core.env).val;
    const startVal = kind === 'rm'
      ? (Number.isFinite(row.rm) ? row.rm : 5)
      : (Number.isFinite(row.pinnedW) ? row.pinnedW : (Number.isFinite(curSolvedW) ? +curSolvedW.toFixed(1) : state.weight));
    const hudKey = kind === 'rm' ? 'reps' : 'weight';
    const ladder = kind === 'rm' ? [0.5, 1, 2] : [0.5, 1, 2.5, 5, 10];
    startUniversalDial(e, {
      targetEl: uniCell,
      hudKey,
      startVal,
      cfg: DRAG_CFG[hudKey],
      stepLadder: ladder,
      horizontalFirst: true,
      compact: true,
      onChange: (nextVal) => {
        applyRowEdit(row, kind, nextVal);
        save();
        renderAll();
      },
    });
    return;
  }

  // 3. Predicted 1RM pills (in 123 mode)
  const predPill = !fxMode ? e.target.closest('#pred-col-14, #pred-col-20') : null;
  if (predPill && !predPill.querySelector('input')) {
    const core = getCore();
    const startVal = Number.isFinite(core.activeMax) ? +core.activeMax.toFixed(1) : 100;
    startUniversalDial(e, {
      targetEl: predPill,
      hudKey: 'weight',
      startVal,
      cfg: DRAG_CFG.weight,
      stepLadder: [0.5, 1, 2.5, 5, 10],
      horizontalFirst: true,
      onChange: (nextVal) => {
        lastSolverErr = '';
        state.customMax = nextVal;
        save();
        renderAll();
      },
    });
    return;
  }

  // 4. Any other numeric .red-in input (Intervals, Drop-Set, % Table, Groups, Settings, Levels)
  const numIn = e.target.closest('input.red-in[type="number"]');
  if (numIn && document.activeElement !== numIn && !numIn.closest('[data-drag]')) {
    const stepAttr = Number(numIn.step) || 1;
    const isFine = stepAttr <= 0.1;
    const isRep = stepAttr === 0.5 && /rm|rep|ease|level/i.test(numIn.id + ' ' + (numIn.getAttribute('aria-label') || ''));
    const hudKey = isFine ? 'bwp' : isRep ? 'reps' : 'weight';
    const curVal = numIn.value.trim() === '' ? (getCore().activeMax || 100) : Number(numIn.value);
    const startVal = Number.isFinite(curVal) ? curVal : 0;
    const ladder = isFine ? [0.01, 0.05, 0.1, 0.5] : isRep ? [0.5, 1, 2] : [0.5, 1, 2.5, 5, 10];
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
      horizontalFirst: true,
      compact: true,
      onChange: (nextVal) => {
        numIn.value = nextVal;
        numIn.dispatchEvent(new Event('input', { bubbles: true }));
      },
      onTap: () => numIn.focus(),
    });
  }
});

document.querySelectorAll('.mode-btn').forEach((btn) =>
  btn.addEventListener('click', () => {
    state.calcMode = btn.dataset.mode;
    save();
    syncUI();
  })
);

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
const fxBarVal = document.getElementById('fxBarVal');
const fxBarVars = document.getElementById('fxBarVars');
const fxDefinition = document.getElementById('fxDefinition');
const btnFxInspect = document.getElementById('btn-fx-inspect');

function closeFxDefinition() {
  fxDefinition.classList.add('hidden');
  btnFxInspect.setAttribute('aria-expanded', 'false');
}

const liftInputs = ['intW', 'weight', 'reps'];
const fxVariables = {
  bw: { selector: '[data-drag="bw"]', unit: 'kg' },
  bwp: { selector: '[data-drag="bwp"]' },
  weight: { selector: '[data-drag="weight"]', unit: 'kg' },
  reps: { selector: '[data-drag="reps"]' },
  intW: { selector: '#set-intw', unit: 'kg', inputs: ['bwp', 'bw'] },
  rec14: { selector: '#pred-col-14', unit: 'kg', inputs: liftInputs },
  rec20: { selector: '#pred-col-20', unit: 'kg', inputs: liftInputs },
  predMax: { unit: 'kg' },
  targetReps: { selector: '.uni-rm', row: true },
  rowWeight: { selector: '.uni-w', row: true, unit: 'kg' },
  lk1: { selector: '#in-lk1', unit: 'kg' },
  lkStep: { selector: '#in-lkstep', unit: 'kg' },
  ease: { selector: '#in-ease' },
  type: { selector: '#in-curve' },
  addition: { selector: '#in-addition', unit: 'kg' },
  interval: { selector: '#in-interval', unit: 'kg' },
  a: {},
  b: {},
};
const fxIdentifier = /\b[A-Za-z_][A-Za-z_0-9]*\b/g;

function getSelectedFxResult() {
  if (!fxSelectedId) return null;
  const result = document.querySelector(`[data-fx-id="${CSS.escape(fxSelectedId)}"]`);
  return result?.closest('.page:not(.active), .mode-panel:not(.active)') ? null : result;
}

function clearFxTraces() {
  document.querySelectorAll('.fx-selected').forEach((el) => el.classList.remove('fx-selected'));
  document.querySelectorAll('[data-fx-trace]').forEach((el) => el.removeAttribute('data-fx-trace'));
}

function getFxVariables(call, fnName, el, core) {
  const values = { ...core.sysVars, lk1: state.lk1, lkStep: state.lkStep, a: core.env.a, b: core.env.b };
  if (el.dataset.fxTargetReps !== undefined) values.targetReps = Number(el.dataset.fxTargetReps);
  if (el.dataset.fxRowWeight !== undefined) values.rowWeight = Number(el.dataset.fxRowWeight);

  const direct = (call.match(fxIdentifier) || []).filter((name) => Object.hasOwn(values, name));
  const names = new Set(direct);
  if (fnName === 'MAX_REPS_BP') {
    const definition = DEFAULT_NAMED_FUNCTIONS.find((fn) => fn.name === fnName);
    const identifiers = definition?.expr.match(fxIdentifier) || [];
    for (const name of ['a', 'b']) {
      if (identifiers.includes(name) && !definition.params.includes(name)) names.add(name);
    }
  }

  for (const name of names) {
    let inputs = fxVariables[name]?.inputs;
    if (name === 'predMax' && !core.hasCustom) {
      inputs = core.predSource === 'active' ? ['rec14', 'rec20', 'reps'] : liftInputs;
    }
    inputs?.forEach((input) => names.add(input));
  }
  return { direct, names, values };
}

function applyVarTraces(names, selected, core) {
  for (const name of names) {
    const variable = fxVariables[name];
    const selector = name === 'predMax'
      ? { rec14: '#pred-col-14', rec20: '#pred-col-20', active: '#out-custom-row' }[core.predSource]
      : variable?.selector;
    if (!selector) continue;
    const root = variable?.row ? selected.closest('.uni-row') : document;
    const target = root?.querySelector(selector);
    if (target && target !== selected && !target.dataset.fxTrace) target.dataset.fxTrace = name;
  }
}

function refreshFxBar(core) {
  clearFxTraces();
  if (!fxMode) {
    fxBar.classList.add('hidden');
    closeFxDefinition();
    return;
  }
  fxBar.classList.remove('hidden');

  const el = getSelectedFxResult();
  if (!el) {
    fxSelectedId = null;
    fxBarExpr.textContent = 'Tap any ƒ result to trace its formula';
    fxBarVal.textContent = '';
    fxBarVars.innerHTML = `<span class="fx-legend"><span class="fx-leg-var">var</span> raw input <span class="fx-leg-fn">ƒ</span> computed function</span>`;
    btnFxInspect.classList.add('hidden');
    closeFxDefinition();
    return;
  }

  el.classList.add('fx-selected');
  const fnName = el.dataset.fxFn;
  const callStr = el.dataset.fxCall || fnName;
  const { direct, names, values } = getFxVariables(callStr, fnName, el, core);

  fxBarExpr.innerHTML = `=${callStr.replace(fxIdentifier, (word) =>
    direct.includes(word) ? `<span data-fx-color="${word}">${word}</span>` : word
  )}`;
  const rawTxt = el.id === 'pred-col-14'
    ? document.getElementById('out-rec14').textContent
    : el.id === 'pred-col-20'
    ? document.getElementById('out-rec20').textContent
    : el.textContent.trim();
  fxBarVal.textContent = `= ${rawTxt}`;

  fxBarVars.replaceChildren(...Array.from(names, (name) => {
    const chip = document.createElement('span');
    chip.className = 'fx-vchip';
    chip.dataset.fxColor = name;
    const value = fxVariables[name]?.unit === 'kg' ? fmtKg(values[name]) : values[name];
    chip.textContent = `${name} = ${value}`;
    return chip;
  }));

  applyVarTraces(names, el, core);

  const fnObj = DEFAULT_NAMED_FUNCTIONS.find((f) => f.name === fnName);
  btnFxInspect.classList.toggle('hidden', !fnObj);
}

function setFxMode(on) {
  fxMode = on;
  document.body.classList.toggle('fx-mode', fxMode);
  document.querySelectorAll('#fxSwitch .fx-sw-btn').forEach((b) =>
    b.classList.toggle('active', (b.dataset.fxMode === 'fx') === fxMode)
  );
  // Never auto-select a function when toggling fx on; let the user see inputs vs outputs first
  fxSelectedId = null;
  closeFxDefinition();
  renderAll(true);
}

document.querySelectorAll('#fxSwitch .fx-sw-btn').forEach((btn) =>
  btn.addEventListener('click', () => setFxMode(btn.dataset.fxMode === 'fx'))
);

document.addEventListener('click', (e) => {
  if (!fxMode) return;
  const target = e.target.closest('[data-fx-fn]');
  if (!target) return;
  e.preventDefault();
  fxSelectedId = fxSelectedId === target.dataset.fxId ? null : target.dataset.fxId;
  closeFxDefinition();
  refreshFxBar(getCore());
});

btnFxInspect.addEventListener('click', () => {
  const result = getSelectedFxResult();
  const fn = DEFAULT_NAMED_FUNCTIONS.find((definition) => definition.name === result?.dataset.fxFn);
  if (!fn) return;
  fxDefinition.textContent = `${fn.name}(${fn.params.join(', ')}) = ${fn.expr}`;
  const opening = fxDefinition.classList.toggle('hidden') === false;
  btnFxInspect.setAttribute('aria-expanded', String(opening));
});

renderAll();
