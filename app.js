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
  app: 'v.app.1214.28',
  dial: 'v.dial.3.0',
  presets: 'v.presets.1.2',
  calc: 'v.calc.2.0',
  diagrams: 'v.diagrams.1.0',
  formulas: 'v.formulas.2.2',
  groups: 'v.groups.1.0',
  levels: 'v.levels.1.0',
  tutorials: 'v.tut.2.0',
  ergo: 'v.ergo.1.0',
};

const isDevHost = /^(localhost|127\.|10\.|192\.168\.|100\.)/.test(window.location.hostname);

const isStandalone =
  window.matchMedia('(display-mode: standalone)').matches ||
  window.navigator.standalone === true;

const DEFAULT_STATE = {
  seenStart: isStandalone,
  page: isStandalone ? 'calc' : 'start',
  calcMode: 'reptopia',
  protoTab: 'upper',
  showTutorials: true,
  devMode: isDevHost,
  tutVoice: 'teddy',
  theme: 'light',
  handMode: 'center',
  screenWidth: 100,
  topDrop: 0,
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
  lockVar: 'max',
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
  namedVars: structuredClone(DEFAULT_NAMED_VARS),
  namedFunctions: structuredClone(DEFAULT_NAMED_FUNCTIONS),
  pinnedFormulas: [],
  scratchExpr: 'RECV3H(intW, reps, weight)',
};

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_STATE);
    const p = JSON.parse(raw);
    const seen = isStandalone || Boolean(p.seenStart);
    const validPages = ['start', 'calc', 'group', 'benchmarks'];
    const rawPage = seen && p.page === 'start' ? 'calc' : (p.page || (seen ? 'calc' : 'start'));
    const validModes = ['reptopia', 'graph'];
    const savedFns = Array.isArray(p.namedFunctions) ? p.namedFunctions : structuredClone(DEFAULT_NAMED_FUNCTIONS);
    // Ensure any newly added built-in named functions appear automatically
    for (const def of DEFAULT_NAMED_FUNCTIONS) {
      if (!savedFns.some((f) => f.name === def.name)) savedFns.push(structuredClone(def));
    }
    return {
      ...structuredClone(DEFAULT_STATE),
      ...p,
      seenStart: seen,
      page: validPages.includes(rawPage) ? rawPage : 'calc',
      calcMode: validModes.includes(p.calcMode) ? p.calcMode : 'reptopia',
      group: { ...DEFAULT_STATE.group, ...(p.group || {}) },
      ranges: { ...DEFAULT_STATE.ranges, ...(p.ranges || {}) },
      intvParams: { ...DEFAULT_STATE.intvParams, ...(p.intvParams || {}) },
      uniRows: Array.isArray(p.uniRows) && p.uniRows.length ? p.uniRows : structuredClone(DEFAULT_STATE.uniRows),
      benchmarks: Array.isArray(p.benchmarks) ? p.benchmarks : structuredClone(DEFAULT_BENCHMARKS),
      namedVars: Array.isArray(p.namedVars) ? p.namedVars : structuredClone(DEFAULT_NAMED_VARS),
      namedFunctions: savedFns,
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

  const compiled = compileFormulaEnv(state.namedVars, state.namedFunctions, baseSysVars);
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
  const recType = env.RECORD ? env.RECORD(state.weight, intW, state.reps, state.curve) : NaN;

  env.rec14 = rec14;
  env.rec20 = rec20;
  env.predMax = activeMax;
  env.recType = recType;

  const sysVars = { ...baseSysVars, intW, lfw, tW, rec14, rec20, predMax: activeMax };
  return { env, errors: compiled.errors, sysVars, intW, rec14, rec20, activeMax, hasCustom, lfw, recType };
}

function levelColors(lvl) {
  if (!Number.isFinite(lvl)) return { bg: '#f1f3f6', fg: '#6b7280' };
  if (lvl >= 1.4) return { bg: '#dcfce7', fg: '#15803d' };
  if (lvl >= 1.0) return { bg: '#e0f2fe', fg: '#0369a1' };
  return { bg: '#fee2e2', fg: '#b91c1c' };
}

/* ==================== RANGE SOLVER ENGINE (3-WAY + ZERO BLOCKING) ==================== */
let lastSolverErr = '';

function pickRangeFn(rm) {
  const rng = state.ranges || DEFAULT_STATE.ranges;
  if (rm <= rng.heavyMax) return rng.heavyFn || 'XRMV3H';
  if (rm <= rng.midMax) return rng.midFn || 'XRMV3';
  return rng.highFn || 'XRM';
}

function solveWeightForRm(rm, intW, activeMax, rec20, env) {
  const fn = pickRangeFn(rm);
  const rmStr = Number.isInteger(rm) ? String(rm) : rm.toFixed(1);
  if (fn === 'XRMV3H') {
    return { val: env.XRMV3H(intW, activeMax, rm), fn: 'XRMV3H', call: `XRMV3H(intW, predMax, ${rmStr})`, vars: 'intW,predMax' };
  }
  if (fn === 'XRMV3') {
    return { val: env.XRMV3(rm, intW, rec20), fn: 'XRMV3', call: `XRMV3(${rmStr}, intW, rec20)`, vars: 'intW,rec20' };
  }
  const w = env.floor(env.XRM(rm + state.ease, intW, activeMax, state.curve) + state.addition, state.interval);
  return { val: w, fn: 'XRM', call: `XRM(${rmStr}+ease, intW, predMax, curve)`, vars: 'intW,predMax' };
}

function solveRepsForWeight(w, intW, activeMax, rec20, env) {
  const rng = state.ranges || DEFAULT_STATE.ranges;
  const rH = env.LOOKUP_REPS(w, intW, activeMax);
  if (Number.isFinite(rH) && rH > 0 && rH <= rng.heavyMax) return rH;
  const rM = env.REPSV3(w, intW, rec20);
  if (Number.isFinite(rM) && rM > 0 && rM <= rng.midMax) return rM;
  const rE = env.REPS(w, intW, state.ease, activeMax, state.curve);
  if (Number.isFinite(rE) && rE > 0) return rE;
  if (Number.isFinite(rM) && rM > 0) return rM;
  if (Number.isFinite(rH) && rH > 0) return rH;
  return NaN;
}

function solveMaxForLift(w, rm, intW, env) {
  const rng = state.ranges || DEFAULT_STATE.ranges;
  if (rm <= rng.heavyMax) return env.RECV3H(intW, rm, w);
  if (rm <= rng.midMax) return env.RECV3(intW, w, rm);
  return env.RECORD(w, intW, rm, state.curve);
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
  const { env, intW, rec14, rec20, activeMax, hasCustom, lfw } = core;
  const rng = state.ranges || DEFAULT_STATE.ranges;

  document.getElementById('out-rec14').textContent = Number.isFinite(rec14) ? fmtKg(rec14) : 'Err';
  document.getElementById('out-rec20').textContent = Number.isFinite(rec20) ? fmtKg(rec20) : 'Err';
  const use14 = !hasCustom && state.reps <= rng.heavyMax && Number.isFinite(rec14);
  const use20 = !hasCustom && !use14 && Number.isFinite(rec20);
  const p14 = document.getElementById('pred-col-14');
  const p20 = document.getElementById('pred-col-20');
  p14.classList.toggle('active', use14);
  p20.classList.toggle('active', use20);
  p14.classList.toggle('editable-max', true);
  p20.classList.toggle('editable-max', true);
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

  // Single Unbroken RM Table (1-RM .. 55-RM, every RM & Weight editable with 3-way lock solver)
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
        const bpAttrs = bpStr ? ` data-fx-id="bp-${row.id}" data-fx-fn="MAX_REPS_BP" data-fx-call="MAX_REPS_BP(w, intW, predMax)" data-fx-vars="intW,predMax"` : '';
        return `
          <div class="uni-row" data-row-id="${row.id}">
            <div class="uni-rm uni-cell-edit" data-edit-cell="rm" data-row-id="${row.id}">${rmHtml}</div>
            <div class="uni-zone"><span>${row.zone || ''}</span><span class="uni-fn-tag mono">${solved.fn}</span></div>
            <div class="uni-w uni-cell-edit mono" data-edit-cell="w" data-row-id="${row.id}" data-fx-id="uni-${row.id}" data-fx-fn="${solved.fn}" data-fx-call="${solved.call}" data-fx-vars="${solved.vars}">${wHtml}</div>
            <div class="uni-bp mono"${bpAttrs}>${bpStr}${delBtn}</div>
          </div>`;
      })
      .join('');
  }

  // Collapsible Drop-Set Ladder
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
      .map((ld) => {
        const rA = env.LOOKUP_REPS(ld, intW, activeMax);
        const rV = env.REPSV3(ld, intW, rec20);
        return `
          <div class="${Number.isFinite(rA) ? 'lk-rm-dark' : 'lk-rm-dash'} mono" data-fx-id="lad-a-${ld}" data-fx-fn="LOOKUP_REPS" data-fx-call="LOOKUP_REPS(${ld}, intW, predMax)" data-fx-vars="intW,predMax">${Number.isFinite(rA) ? rA.toFixed(1) + '-RM' : '--'}</div>
          <div class="kg-cell mono">${fmtKg(ld)}</div>
          <div></div>
          <div class="lk-v3 mono" data-fx-id="lad-v-${ld}" data-fx-fn="REPSV3" data-fx-call="REPSV3(${ld}, intW, rec20)" data-fx-vars="intW,rec20">${fmt(rV, 1)}</div>`;
      })
      .join('');
  }

  renderMiniChart(env, intW, activeMax, rec20);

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
            <td class="num mono" data-fx-id="pct-${r.pct}" data-fx-fn="PCT_WEIGHT" data-fx-call="PCT_WEIGHT(${r.pct}, intW, predMax)" data-fx-vars="intW,predMax"><strong>${fmtKg(kg, 0)}</strong></td>
            <td class="num mono">${r.bpReps < 10 ? r.bpReps.toFixed(1) : Math.round(r.bpReps)}</td>
            <td class="num mono muted">${r.bpReps95 === null ? '—' : r.bpReps95 < 10 ? r.bpReps95.toFixed(1) : Math.round(r.bpReps95)}</td>
          </tr>`;
        }).join('')}
      </tbody>`;
  }
  renderBpChart('bpChartInline', env, intW, activeMax);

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

/* ==================== CHARTS (PLOTS ALL ACTIVE LIST POINTS WITH NUMBERS) ==================== */
function renderMiniChart(env, intW, activeMax, rec20) {
  const svg = document.getElementById('miniChart');
  const W = 400, H = 172, pad = { top: 20, right: 18, bottom: 26, left: 40 };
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
    ptDots += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="2.8" fill="var(--bg)" stroke="#b21f1f" stroke-width="1.6"/>`;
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
    <path d="${lineD}" fill="none" stroke="#b21f1f" stroke-width="1.8" stroke-linecap="round"/>
    ${ptDots}
    <circle cx="${recX.toFixed(1)}" cy="${recY.toFixed(1)}" r="4.5" fill="#b21f1f" stroke="#ffffff" stroke-width="2"/>
    <line id="miniGuide" x1="0" y1="${pad.top}" x2="0" y2="${H - pad.bottom}" stroke="#9aa0a6" stroke-dasharray="3 3" opacity="0"/>
    <circle id="miniDot" cx="0" cy="0" r="4" fill="#222" stroke="#fff" stroke-width="1.5" opacity="0"/>
    <rect id="miniHit" x="${pad.left}" y="${pad.top}" width="${pw}" height="${ph}" fill="transparent" style="cursor:crosshair"/>
  `;

  const hit = svg.querySelector('#miniHit');
  const guide = svg.querySelector('#miniGuide');
  const dot = svg.querySelector('#miniDot');
  const readout = document.getElementById('miniHoverReadout');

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
    readout.textContent = `${r % 1 === 0 ? r : r.toFixed(1)}-RM → ${fmtKg(w)}`;
  };

  hit.addEventListener('mousemove', (e) => update(e.clientX));
  hit.addEventListener('touchmove', (e) => { if (e.touches[0]) update(e.touches[0].clientX); }, { passive: true });
  hit.addEventListener('mouseleave', () => {
    guide.setAttribute('opacity', '0');
    dot.setAttribute('opacity', '0');
    readout.textContent = 'Tap or hover';
  });
}

function renderBpChart(svgId, env, intW, activeMax) {
  const bpSvg = document.getElementById(svgId);
  if (!bpSvg) return;
  const bW = 420, bH = 205, bp = { top: 14, right: 20, bottom: 26, left: 40 };
  const bpw = bW - bp.left - bp.right, bph = bH - bp.top - bp.bottom;
  const s1 = [], s2 = [];
  PERCENTAGE_TABLE_ROWS.forEach((row) => {
    const kg = env.PCT_WEIGHT(row.pct, intW, activeMax);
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
    bGrid += `<line x1="${bp.left}" y1="${yy}" x2="${bW - bp.right}" y2="${yy}" stroke="#f0f1f4"/>`;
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
  bpSvg.innerHTML = bGrid + drawBp(s1, '#c87a28') + drawBp(s2, '#17697a');
}

function renderDiagramsPage(core) {
  const { env, intW, activeMax, rec20, recType } = core;
  document.getElementById('diagCurveName').textContent = state.curve;

  const svg = document.getElementById('fullChart');
  const W = 420, H = 225, pad = { top: 14, right: 18, bottom: 26, left: 44 };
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
    grid += `<line x1="${pad.left}" y1="${yy}" x2="${W - pad.right}" y2="${yy}" stroke="#f0f1f4"/>`;
    grid += `<text x="${pad.left - 6}" y="${yy + 3.5}" text-anchor="end" fill="#9aa0a6" font-size="10" font-family="JetBrains Mono">${Math.round(val)}</text>`;
  }
  [1, 10, 20, 30, 40, 55].forEach((r) => {
    grid += `<text x="${sx(r)}" y="${H - 6}" text-anchor="middle" fill="#9aa0a6" font-size="10" font-family="JetBrains Mono">${r}RM</text>`;
  });

  svg.innerHTML = `
    ${grid}
    <path d="${toD(pE)}" fill="none" stroke="#c87a28" stroke-width="1.8" stroke-dasharray="4 3"/>
    <path d="${toD(pV)}" fill="none" stroke="#2563eb" stroke-width="2.2"/>
    <path d="${toD(pH)}" fill="none" stroke="#b21f1f" stroke-width="2.4"/>
    <line id="fGuide" x1="0" y1="${pad.top}" x2="0" y2="${H - pad.bottom}" stroke="#6b7280" stroke-dasharray="3 3" opacity="0"/>
    <rect id="fHit" x="${pad.left}" y="${pad.top}" width="${pw}" height="${ph}" fill="transparent" style="cursor:crosshair"/>
  `;

  const tip = document.getElementById('fullChartTip');
  const wrap = document.getElementById('fullChartWrap');
  const guide = svg.querySelector('#fGuide');
  svg.querySelector('#fHit').addEventListener('mousemove', (e) => {
    const rect = svg.getBoundingClientRect();
    const rx = ((e.clientX - rect.left) / rect.width) * W;
    const r = Math.max(1, Math.min(55, Math.round(1 + ((rx - pad.left) / pw) * 54)));
    guide.setAttribute('x1', sx(r));
    guide.setAttribute('x2', sx(r));
    guide.setAttribute('opacity', '0.7');
    const wH = r <= 14 ? env.XRMV3H(intW, activeMax, r) : NaN;
    const wV = r >= 5 && r <= 24 ? env.XRMV3(r, intW, rec20) : NaN;
    const wE = env.XRM(r, intW, activeMax, state.curve);
    tip.innerHTML = `<strong>${r}-RM</strong><br>` +
      (Number.isFinite(wH) ? `1–14RM: ${fmtKg(wH)}<br>` : '') +
      (Number.isFinite(wV) ? `5–20RM: ${fmtKg(wV)}<br>` : '') +
      `${state.curve}: ${fmtKg(wE)}`;
    tip.classList.remove('hidden');
    const wr = wrap.getBoundingClientRect();
    tip.style.left = `${Math.min(e.clientX - wr.left + 10, wr.width - 135)}px`;
    tip.style.top = `${Math.max(6, e.clientY - wr.top - 10)}px`;
  });
  svg.querySelector('#fHit').addEventListener('mouseleave', () => {
    guide.setAttribute('opacity', '0');
    tip.classList.add('hidden');
  });

  renderBpChart('bpChart', env, intW, activeMax);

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
  const { env, errors, sysVars } = core;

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

  const varsEl = document.getElementById('out-named-vars');
  varsEl.innerHTML = state.namedVars
    .map((v, idx) => {
      const err = errors[`var:${v.name}`];
      const liveVal = env[v.name];
      return `<div class="var-row">
        <div class="var-left">
          <div class="var-name">${v.name} <span class="muted" style="font-weight:500;font-size:11px;">= ${typeof liveVal === 'number' ? fmt(liveVal, 3) : liveVal}</span></div>
          <div class="var-desc">${err ? `<span style="color:var(--red)">${err}</span>` : (v.desc || 'Custom variable')}</div>
        </div>
        <div class="var-right">
          <div class="edit-box sm"><input class="v-edit mono" data-idx="${idx}" type="text" value="${v.value}" /></div>
          ${!v.builtin ? `<button type="button" class="fn-mini-btn v-del" data-idx="${idx}">Del</button>` : ''}
        </div>
      </div>`;
    })
    .join('');

  varsEl.querySelectorAll('.v-edit').forEach((inp) =>
    inp.addEventListener('change', (e) => {
      state.namedVars[Number(e.target.dataset.idx)].value = e.target.value;
      save();
      renderAll(true);
    })
  );
  varsEl.querySelectorAll('.v-del').forEach((btn) =>
    btn.addEventListener('click', (e) => {
      state.namedVars.splice(Number(e.target.dataset.idx), 1);
      save();
      renderAll(true);
    })
  );

  const fnsEl = document.getElementById('out-named-fns');
  fnsEl.innerHTML = state.namedFunctions
    .map((f, idx) => {
      const err = errors[`fn:${f.name}`];
      const def = DEFAULT_NAMED_FUNCTIONS.find((d) => d.name === f.name);
      const isMod = def && (def.expr !== f.expr || def.params.join(',') !== f.params.join(','));
      return `<div class="fn-card ${err ? 'has-error' : ''}">
        <div class="fn-head">
          <span class="fn-sig">${f.name}(${f.params.join(', ')})</span>
          <div style="display:flex;gap:4px;">
            ${isMod ? `<button type="button" class="fn-mini-btn fn-reset" data-idx="${idx}">Reset</button>` : ''}
            ${!f.builtin ? `<button type="button" class="fn-mini-btn fn-del" data-idx="${idx}">Delete</button>` : ''}
          </div>
        </div>
        ${f.desc ? `<div class="fn-desc">${f.desc}</div>` : ''}
        <div class="edit-box full"><textarea class="fn-expr mono" data-idx="${idx}" rows="2">${f.expr}</textarea></div>
        <div class="fn-meta-row">
          <span class="fn-status ${err ? 'err' : 'ok'}">${err ? `Err: ${err}` : 'OK'}</span>
          <span class="muted">params: <input class="fn-params mono" data-idx="${idx}" value="${f.params.join(', ')}" style="width:110px;border:none;background:transparent;color:var(--red);font-weight:600;font-size:11px;outline:none;"/></span>
        </div>
      </div>`;
    })
    .join('');

  fnsEl.querySelectorAll('.fn-expr').forEach((ta) =>
    ta.addEventListener('change', (e) => {
      state.namedFunctions[Number(e.target.dataset.idx)].expr = e.target.value;
      save();
      renderAll(true);
    })
  );
  fnsEl.querySelectorAll('.fn-params').forEach((inp) =>
    inp.addEventListener('change', (e) => {
      state.namedFunctions[Number(e.target.dataset.idx)].params = e.target.value.split(',').map((s) => s.trim()).filter(Boolean);
      save();
      renderAll(true);
    })
  );
  fnsEl.querySelectorAll('.fn-reset').forEach((btn) =>
    btn.addEventListener('click', (e) => {
      const i = Number(e.target.dataset.idx);
      const def = DEFAULT_NAMED_FUNCTIONS.find((d) => d.name === state.namedFunctions[i].name);
      if (def) state.namedFunctions[i] = structuredClone(def);
      save();
      renderAll(true);
    })
  );
  fnsEl.querySelectorAll('.fn-del').forEach((btn) =>
    btn.addEventListener('click', (e) => {
      state.namedFunctions.splice(Number(e.target.dataset.idx), 1);
      save();
      renderAll(true);
    })
  );
}

/* ==================== SYNC & EVENTS ==================== */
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
  document.querySelectorAll('#lockSeg .lock-btn').forEach((b) =>
    b.classList.toggle('active', b.dataset.lock === (state.lockVar || 'max'))
  );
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

  const bwpNames = { 0: 'barbell', 0.2: 'deadlift', 0.6: 'squat', 0.95: 'pull-up', 1: 'bodywt' };
  const hintEl = document.getElementById('bwpHint');
  if (hintEl) hintEl.textContent = bwpNames[state.bwp] || `${Math.round(state.bwp * 100)}% BW`;

  document.querySelectorAll('#liftPresets .lift-pill').forEach((c) => {
    c.classList.toggle('active', Math.abs(Number(c.dataset.bwp) - state.bwp) < 1e-6);
  });

  const isStart = state.page === 'start';
  document.getElementById('tabbar').classList.toggle('hidden', isStart);
  document.getElementById('topSettingsDock').classList.toggle('hidden', isStart);

  document.querySelectorAll('.tab-item').forEach((b) => {
    const a = b.dataset.page === state.page;
    b.classList.toggle('active', a);
    b.setAttribute('aria-selected', String(a));
  });
  document.querySelectorAll('.page').forEach((p) => p.classList.toggle('active', p.id === `page-${state.page}`));

  document.querySelectorAll('.mode-btn').forEach((b) => b.classList.toggle('active', b.dataset.mode === state.calcMode));
  document.querySelectorAll('.mode-panel').forEach((p) => p.classList.toggle('active', p.id === `mode-${state.calcMode}`));
  document.querySelectorAll('.proto-pill').forEach((b) => b.classList.toggle('active', b.dataset.proto === state.protoTab));
}

function renderAll(skipSync = false) {
  if (!skipSync) syncUI();
  const core = getCore();
  renderCalc(core);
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
bindNum('in-bwp', (v) => { state.bwp = v; syncUI(); });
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

// Lock Bar (3-Way Solver: 1RM | Weight | Reps)
document.querySelectorAll('#lockSeg .lock-btn').forEach((btn) =>
  btn.addEventListener('click', () => {
    state.lockVar = btn.dataset.lock;
    lastSolverErr = '';
    save();
    syncUI();
  })
);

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

// Inline 3-Way Cell Editing in Unified List (RM or Weight kg)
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
  inp.step = kind === 'rm' ? '0.5' : '0.5';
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
    lastSolverErr = '';
    const c = getCore();
    const lock = state.lockVar || 'max';

    if (kind === 'rm') {
      row.rm = v;
      row.pinnedW = null;
      row.err = '';
      if (lock === 'weight') {
        // Weight stays fixed, RM changed -> solve new 1RM (shift curve)
        const baseW = Number.isFinite(curSolvedW) ? curSolvedW : state.weight;
        const nextMax = solveMaxForLift(baseW, v, c.intW, c.env);
        state.weight = +baseW.toFixed(1);
        state.reps = v;
        state.customMax = '';
        if (!Number.isFinite(nextMax)) {
          lastSolverErr = `Impossible 1RM for ${state.weight} kg × ${v} reps`;
        }
      }
    } else if (kind === 'w') {
      if (lock === 'max') {
        // 1RM locked, Weight changed -> solve RM for this row
        const solvedRm = solveRepsForWeight(v, c.intW, c.activeMax, c.rec20, c.env);
        if (Number.isFinite(solvedRm) && solvedRm > 0) {
          row.rm = +solvedRm.toFixed(1);
          row.pinnedW = null;
          row.err = '';
        } else {
          row.pinnedW = v;
          row.err = `Impossible weight (${v} kg) for ${fmtKg(c.activeMax)} 1RM`;
          lastSolverErr = row.err;
        }
      } else {
        // Reps (or Weight) locked, Weight changed -> solve new 1RM (shift curve)
        const nextMax = solveMaxForLift(v, row.rm, c.intW, c.env);
        state.weight = v;
        state.reps = row.rm;
        state.customMax = '';
        row.pinnedW = null;
        row.err = '';
        if (!Number.isFinite(nextMax)) {
          lastSolverErr = `Impossible 1RM for ${v} kg × ${row.rm} reps`;
        }
      }
    }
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
      const c = getCore();
      const lock = state.lockVar || 'max';
      if (lock === 'max') {
        state.customMax = newMax;
      } else if (lock === 'reps') {
        const nextW = solveWeightForRm(state.reps, c.intW, newMax, newMax, c.env).val;
        if (Number.isFinite(nextW)) {
          state.weight = +nextW.toFixed(1);
          state.customMax = '';
        } else {
          state.customMax = newMax;
          lastSolverErr = `Impossible weight for ${newMax} kg 1RM at ${state.reps} reps`;
        }
      } else if (lock === 'weight') {
        const nextR = solveRepsForWeight(state.weight, c.intW, newMax, newMax, c.env);
        if (Number.isFinite(nextR) && nextR > 0) {
          state.reps = +nextR.toFixed(1);
          state.customMax = '';
        } else {
          state.customMax = newMax;
          lastSolverErr = `Impossible reps for ${state.weight} kg at ${newMax} kg 1RM`;
        }
      }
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

document.getElementById('btn-enter-app').addEventListener('click', () => {
  state.seenStart = true;
  state.page = 'calc';
  save();
  syncUI();
});

document.getElementById('btn-show-install').addEventListener('click', () => {
  closeSettings();
  state.page = 'start';
  save();
  syncUI();
});

// ==================== SETTINGS POPUP ====================
const settingsModal = document.getElementById('settingsModal');
const openSettings = () => settingsModal.classList.remove('hidden');
const closeSettings = () => settingsModal.classList.add('hidden');

document.getElementById('btn-open-settings').addEventListener('click', openSettings);
document.getElementById('btn-close-settings').addEventListener('click', closeSettings);
settingsModal.addEventListener('click', (e) => { if (e.target === settingsModal) closeSettings(); });

document.getElementById('btn-open-levels').addEventListener('click', () => {
  closeSettings();
  state.page = 'benchmarks';
  save();
  syncUI();
});

document.getElementById('btn-back-calc').addEventListener('click', () => {
  state.page = 'calc';
  save();
  syncUI();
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

// ==================== INTERACTIVE SPOTLIGHT WALKTHROUGH + PLAYLIST (v.tut.2.0) ====================
const TOUR_ORDER = ['bw', 'inputs', 'halfreps', 'predmax', 'zones', 'lookup', 'highreps', 'coach', 'levels', 'formulas'];

const TUTORIALS = {
  bw: {
    page: 'calc', mode: 'reptopia', target: '.bw-val',
    title: 'Body Weight & Internal Weight',
    text: 'Body weight matters whenever a lift moves part of your body. Internal W sets what fraction counts as load.',
    example: '<strong>Bench</strong> 0.00 · <strong>Squat</strong> 0.60 · <strong>Pull-up</strong> 0.95 · <strong>Dip</strong> 1.00',
    graphic: `<svg viewBox="0 0 320 52"><rect x="10" y="18" width="300" height="12" rx="6" fill="#232836"/><rect x="10" y="18" width="180" height="12" rx="6" fill="#f26464"/><text x="10" y="12" fill="#9aa3b2" font-size="9" font-family="monospace">0.00 bar</text><text x="190" y="12" text-anchor="middle" fill="#f26464" font-size="9.5" font-weight="700" font-family="monospace">0.60 squat (44.4kg)</text><text x="310" y="12" text-anchor="end" fill="#9aa3b2" font-size="9" font-family="monospace">1.00 bw</text><text x="160" y="45" text-anchor="middle" fill="#d4d9e3" font-size="9" font-family="monospace">Total Load = Weight + (BodyWeight × Internal W)</text></svg>`,
    voice: 'Body weight matters whenever you lift part of yourself. Set Internal W to zero for bench press, zero point six for squats, or zero point nine five for pull-ups so rep predictions stay accurate.',
  },
  inputs: {
    page: 'calc', mode: 'reptopia', target: '[data-drag="weight"]',
    title: 'Drag-to-Aim Scale Dial & Zoom',
    text: 'Drag any red pill left/right to slide the scale dial 1:1 with your finger. Pull away vertically to zoom in smoothly for finer steps, or tap once to type.',
    example: 'Watch the live demo sweeping <strong>100 → 120 → 80 kg</strong> on the scale dial.',
    graphic: `<svg viewBox="0 0 320 54"><line x1="36" y1="24" x2="284" y2="24" stroke="#363e52" stroke-width="2"/><line x1="160" y1="8" x2="160" y2="38" stroke="#f26464" stroke-width="2"/><circle cx="90" cy="24" r="3" fill="#6b7485"/><circle cx="160" cy="24" r="5" fill="#f26464"/><circle cx="230" cy="24" r="3" fill="#6b7485"/><text x="85" y="48" text-anchor="middle" fill="#9aa3b2" font-size="9" font-family="monospace">← Drag ↔</text><text x="235" y="48" text-anchor="middle" fill="#f26464" font-size="9" font-family="monospace">↓ Pull away = Zoom</text></svg>`,
    voice: 'Press and drag any red value left or right to pull the magnetic ruler under the needle and watch your estimated one rep max update live. Pull your finger away vertically to zoom in for finer precision, or tap once to type an exact number.',
  },
  halfreps: {
    page: 'calc', mode: 'reptopia', target: '[data-drag="reps"]',
    title: 'Fractional & Half Reps (1.5 / 1.8)',
    text: 'Decimals express reps in reserve (RIR) or a partial rep. 1.5 means 1 clean rep with half a rep left (or a stalled 2nd rep); 1.8-RM is a crisp heavy single with ~0.8 rep left in the tank.',
    example: '<strong>1.0</strong> true max · <strong>1.5</strong> +½ rep left · <strong>1.8</strong> eazy max · <strong>20.5</strong> 20 clean + ½ left',
    graphic: `<svg viewBox="0 0 320 56"><line x1="24" y1="24" x2="296" y2="24" stroke="#363e52" stroke-width="2"/><circle cx="32" cy="24" r="5" fill="#b21f1f"/><text x="32" y="13" text-anchor="middle" fill="#f26464" font-size="9.5" font-weight="700" font-family="monospace">1.0</text><text x="32" y="44" text-anchor="middle" fill="#9aa3b2" font-size="8.5" font-family="monospace">true max</text><circle cx="132" cy="24" r="5" fill="#f26464"/><text x="132" y="13" text-anchor="middle" fill="#f26464" font-size="9.5" font-weight="700" font-family="monospace">1.5</text><text x="132" y="44" text-anchor="middle" fill="#d4d9e3" font-size="8.5" font-family="monospace">+½ rep left</text><circle cx="212" cy="24" r="5" fill="#60a5fa"/><text x="212" y="13" text-anchor="middle" fill="#60a5fa" font-size="9.5" font-weight="700" font-family="monospace">1.8</text><text x="212" y="44" text-anchor="middle" fill="#60a5fa" font-size="8.5" font-family="monospace">eazy max</text><circle cx="288" cy="24" r="4" fill="#6b7485"/><text x="288" y="13" text-anchor="middle" fill="#9aa3b2" font-size="9.5" font-family="monospace">2.0</text><text x="288" y="44" text-anchor="middle" fill="#9aa3b2" font-size="8.5" font-family="monospace">2 full</text></svg>`,
    voice: 'Fractional reps let you log how much you had left in the tank, or a partial rep. One point five means one full rep plus half a rep left, or stopping halfway through rep two. One point eight is an easy heavy single with almost a full rep in reserve, and twenty point five means twenty clean reps with half a rep left.',
  },
  predmax: {
    page: 'calc', mode: 'reptopia', target: '.pred-grid',
    title: 'Predicted 1RM (1–14RM vs 5–20RM)',
    text: 'Baseline 1RM estimated by the active rep-range formula (red dot): 1–14RM (RECV3H) for heavy sets, or 5–20RM (RECV3) above 14 reps. Below, 1-RM super max is your peak grinder and 1.8-RM eazy max is a crisp single.',
    example: '<strong>100 kg × 5</strong> → <strong>114.1 kg</strong> baseline 1RM · <strong>118.9 kg</strong> 1-RM super max · <strong>112.5 kg</strong> 1.8-RM eazy max',
    graphic: `<svg viewBox="0 0 320 52"><path d="M 20 12 Q 90 16, 175 28" fill="none" stroke="#f26464" stroke-width="2.5"/><path d="M 85 18 Q 180 28, 300 44" fill="none" stroke="#60a5fa" stroke-width="2" stroke-dasharray="4 3"/><text x="60" y="46" fill="#f26464" font-size="9" font-family="monospace">1-14RM (RECV3H)</text><text x="190" y="46" fill="#60a5fa" font-size="9" font-family="monospace">5-20RM (RECV3)</text></svg>`,
    voice: 'Predicted max compares two curves: one to fourteen reps for heavy sets, and five to twenty reps for endurance sets. Above fourteen reps, the calculator automatically switches to the five to twenty model.',
  },
  zones: {
    page: 'calc', mode: 'reptopia', target: '#out-unified',
    title: 'Unified RM Solver List',
    text: 'One unbroken list from 1-RM to 55-RM using the configured formula for each rep range. Tap any RM, Weight kg, or 1RM to edit — the locked variable stays fixed and the third recalculates.',
    example: 'Lock <strong>1RM</strong> → edit any kg to solve RM · Lock <strong>Reps</strong> → edit kg to shift 1RM.',
    graphic: `<svg viewBox="0 0 320 52"><rect x="16" y="14" width="52" height="22" rx="4" fill="#b21f1f"/><text x="42" y="28" text-anchor="middle" fill="#fff" font-size="9" font-family="monospace">1-RM</text><rect x="76" y="14" width="52" height="22" rx="4" fill="#8f2424"/><text x="102" y="28" text-anchor="middle" fill="#fff" font-size="9" font-family="monospace">1.8-RM</text><rect x="136" y="14" width="52" height="22" rx="4" fill="#5e2a30"/><text x="162" y="28" text-anchor="middle" fill="#e2e8f0" font-size="9" font-family="monospace">2.8-RM</text><rect x="196" y="14" width="52" height="22" rx="4" fill="#3b2c35"/><text x="222" y="28" text-anchor="middle" fill="#cbd5e1" font-size="9" font-family="monospace">3.8-RM</text><rect x="256" y="14" width="48" height="22" rx="4" fill="#272c38"/><text x="280" y="28" text-anchor="middle" fill="#9aa3b2" font-size="9" font-family="monospace">8-RM</text></svg>`,
    voice: 'Strength zones turn your one rep max into practical working targets. Super max is your peak single, while easy max through easy five give repeatable heavy weights with controlled fatigue.',
  },
  lookup: {
    page: 'calc', mode: 'reptopia', target: '.lookup-list',
    title: 'Weight → Reps & Drop Ladder',
    text: 'Type any target weight to see predicted reps, or set a starting weight and step below to generate a 4-step drop-set ladder.',
    example: '<strong>72 kg</strong> → 17.7-RM · Drop ladder: <strong>32 → 27 → 22 → 17 kg</strong>',
    graphic: `<svg viewBox="0 0 320 52"><rect x="20" y="8" width="60" height="10" rx="3" fill="#f26464"/><rect x="92" y="16" width="60" height="10" rx="3" fill="#c95050"/><rect x="164" y="24" width="60" height="10" rx="3" fill="#964246"/><rect x="236" y="32" width="60" height="10" rx="3" fill="#63363c"/><text x="50" y="48" text-anchor="middle" fill="#9aa3b2" font-size="8.5" font-family="monospace">32kg</text><text x="122" y="48" text-anchor="middle" fill="#9aa3b2" font-size="8.5" font-family="monospace">27kg</text><text x="194" y="48" text-anchor="middle" fill="#9aa3b2" font-size="8.5" font-family="monospace">22kg</text><text x="266" y="48" text-anchor="middle" fill="#9aa3b2" font-size="8.5" font-family="monospace">17kg</text></svg>`,
    voice: 'Use Weight to Reps when you already have a weight on the bar and want to know your rep target. Set the drop start and step below to plan a four-step drop set ladder.',
  },
  highreps: {
    page: 'calc', mode: 'reptopia', target: '#out-highrm',
    title: 'High Reps & Max Reps (BP)',
    text: 'Estimates 22–55 RM endurance loads from your selected curve profile (B50 / L50 / L00) paired with the power-law Max Reps (BP) model.',
    example: '<strong>22-RM</strong> 64.0 kg → <strong>27</strong> BP reps · <strong>55-RM</strong> 34.1 kg → <strong>192</strong>',
    graphic: `<svg viewBox="0 0 320 52"><path d="M 24 42 Q 160 36, 296 8" fill="none" stroke="#f59e0b" stroke-width="2.4"/><circle cx="70" cy="39" r="3" fill="#f59e0b"/><circle cx="170" cy="30" r="3" fill="#f59e0b"/><circle cx="275" cy="13" r="3" fill="#f59e0b"/><text x="24" y="14" fill="#f59e0b" font-size="9" font-family="monospace">a · (%1RM)^b endurance curve</text></svg>`,
    voice: 'High reps estimates twenty-two to fifty-five rep weights based on your curve profile, and pairs each load with the power-law maximum endurance rep estimate.',
  },
  coach: {
    page: 'group', target: '#out-group-w',
    title: 'for Groups (Coach Matrix)',
    text: 'Plan a whole group session at once. Pick a starting weight and step to compare 4 lifters side by side for both target X-RM weights and fixed-load reps.',
    example: 'Start <strong>30 kg</strong> + Step <strong>10 kg</strong> → 30 / 40 / 50 / 60 kg columns.',
    graphic: `<svg viewBox="0 0 320 52"><rect x="16" y="8" width="66" height="36" rx="5" fill="#1e2430" stroke="#333c4f"/><rect x="90" y="8" width="66" height="36" rx="5" fill="#1e2430" stroke="#333c4f"/><rect x="164" y="8" width="66" height="36" rx="5" fill="#1e2430" stroke="#f26464"/><rect x="238" y="8" width="66" height="36" rx="5" fill="#1e2430" stroke="#333c4f"/><text x="49" y="30" text-anchor="middle" fill="#9aa3b2" font-size="10" font-family="monospace">30kg</text><text x="123" y="30" text-anchor="middle" fill="#9aa3b2" font-size="10" font-family="monospace">40kg</text><text x="197" y="30" text-anchor="middle" fill="#f26464" font-size="10" font-weight="700" font-family="monospace">50kg</text><text x="271" y="30" text-anchor="middle" fill="#9aa3b2" font-size="10" font-family="monospace">60kg</text></svg>`,
    voice: 'For Groups builds a side-by-side matrix for group sessions. Pick a starting weight and step to see target weights and fixed-load rep counts across your whole group at once.',
  },
  levels: {
    page: 'benchmarks', target: '#out-benchmarks',
    title: 'Strength Levels (Experimental)',
    text: 'Score your lifts normalized to 15% lean body weight and calculate exact target weights for your chosen At Level & Target RM.',
    example: 'Set <strong>At Level 1.3</strong> &amp; <strong>Target RM 10</strong> to see milestone weights.',
    graphic: `<svg viewBox="0 0 320 52"><rect x="16" y="20" width="288" height="10" rx="5" fill="#232836"/><rect x="16" y="20" width="90" height="10" rx="5" fill="#ef4444"/><rect x="106" y="20" width="96" height="10" fill="#38bdf8"/><rect x="202" y="20" width="102" height="10" rx="5" fill="#22c55e"/><text x="60" y="14" text-anchor="middle" fill="#f87171" font-size="8.5" font-family="monospace">Lv 0.7</text><text x="154" y="14" text-anchor="middle" fill="#38bdf8" font-size="8.5" font-family="monospace">Lv 1.1</text><text x="253" y="14" text-anchor="middle" fill="#4ade80" font-size="8.5" font-family="monospace">Lv 1.5+</text></svg>`,
    voice: 'Strength Levels normalizes your lifts for body weight and lean mass to score your strength level. Change At Level and Target RM at the top to see the exact weights for your next milestone.',
  },
  formulas: {
    page: 'calc', openFormulas: true, target: '#in-scratch',
    title: 'Editable Formulas & Named Vars',
    text: 'All 22 formulas are live and editable with zero restrictions. Add your own named functions or variables, test in the scratchpad, and pin custom metrics to Calc.',
    example: 'Try <strong>RECV3H(intW, reps, weight) * 1.05</strong> → tap <strong>+ Pin to Calc</strong>.',
    graphic: `<svg viewBox="0 0 320 52"><rect x="16" y="10" width="288" height="32" rx="6" fill="#181c26" stroke="#f26464" stroke-dasharray="3 2"/><text x="28" y="30" fill="#f26464" font-size="11" font-weight="700" font-family="monospace">fx</text><text x="52" y="30" fill="#e2e8f0" font-size="10.5" font-family="monospace">RECV3H(intW, reps, weight) = 114.1</text></svg>`,
    voice: 'Every formula in the app is live and editable. Tweak any built-in named function or constant, add your own formulas, test them in the scratchpad, and pin custom metrics right onto the main calculator.',
  },
};

const tourOverlay = document.getElementById('tourOverlay');
const tourSpotlight = document.getElementById('tourSpotlight');
const tourGhost = document.getElementById('tourGhost');
const tourCard = document.getElementById('tourCard');
const tourProgFill = document.getElementById('tourProgFill');

let tourIdx = 0;
let tourActive = false;
let currentAudio = null;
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

function stopVoice() {
  if (currentAudio) {
    currentAudio.pause();
    currentAudio = null;
  }
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  const btn = document.getElementById('btn-tut-speak');
  if (btn) btn.textContent = 'Play';
}

function positionSpotlight(selector) {
  const el = document.querySelector(selector);
  if (!el) return null;
  el.scrollIntoView({ behavior: 'instant', block: 'center' });
  const r = el.getBoundingClientRect();
  const pad = 6;
  const top = Math.max(6, r.top - pad);
  const left = Math.max(6, r.left - pad);
  const width = Math.min(window.innerWidth - 12, r.width + pad * 2);
  const height = Math.min(window.innerHeight * 0.45, r.height + pad * 2);

  tourSpotlight.style.top = `${top}px`;
  tourSpotlight.style.left = `${left}px`;
  tourSpotlight.style.width = `${width}px`;
  tourSpotlight.style.height = `${height}px`;

  // Place explanation card cleanly in the shaded region with the most vertical space
  const spaceBelow = window.innerHeight - (top + height);
  if (spaceBelow >= 270 || spaceBelow >= top) {
    tourCard.style.top = `${Math.min(window.innerHeight - 285, top + height + 12)}px`;
    tourCard.style.bottom = 'auto';
  } else {
    tourCard.style.top = 'auto';
    tourCard.style.bottom = `${Math.min(window.innerHeight - 285, window.innerHeight - top + 12)}px`;
  }
  return r;
}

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
  tourIdx = (idx + TOUR_ORDER.length) % TOUR_ORDER.length;
  const key = TOUR_ORDER[tourIdx];
  const t = TUTORIALS[key];
  if (!t) return;

  stopVoice();
  clearDemo();
  tourProgFill.style.width = '0%';

  // Navigate to the right screen/drawer automatically
  if (t.page && state.page !== t.page) {
    state.page = t.page;
  }
  if (t.mode && state.calcMode !== t.mode) {
    state.calcMode = t.mode;
  }
  syncUI();
  if (t.openFormulas) {
    document.querySelectorAll('.clean-drawer').forEach((d, i) => { if (i === 1) d.open = true; });
  }

  document.getElementById('tourStepNum').textContent = `${tourIdx + 1} / ${TOUR_ORDER.length}`;
  document.getElementById('tutTitle').textContent = t.title;
  document.getElementById('tourGraphic').innerHTML = t.graphic || '';
  document.getElementById('tutText').textContent = t.text;
  document.getElementById('tutExample').innerHTML = t.example;

  document.getElementById('tourDots').innerHTML = TOUR_ORDER
    .map((k, i) => `<button type="button" class="tour-dot ${i === tourIdx ? 'active' : ''}" data-tidx="${i}" aria-label="Step ${i + 1}"></button>`)
    .join('');
  document.querySelectorAll('.tour-dot').forEach((d) =>
    d.addEventListener('click', () => showTourStep(Number(d.dataset.tidx)))
  );

  tourOverlay.classList.remove('hidden');
  requestAnimationFrame(() => {
    positionSpotlight(t.target);
    runLiveDemo(key);
    speakTutorial(key);
  });
}

function openTutorial(key) {
  if (!tourActive) {
    savedSnapshot = {
      page: state.page,
      calcMode: state.calcMode,
      weight: state.weight,
      reps: state.reps,
      bwp: state.bwp,
      curve: state.curve,
    };
  }
  tourActive = true;
  const idx = Math.max(0, TOUR_ORDER.indexOf(key));
  showTourStep(idx);
}

function closeTutorial() {
  tourActive = false;
  stopVoice();
  clearDemo();
  tourOverlay.classList.add('hidden');
  if (savedSnapshot) {
    Object.assign(state, savedSnapshot);
    savedSnapshot = null;
    renderAll();
  }
}

function pickSynthVoice(voiceId) {
  const voices = window.speechSynthesis ? window.speechSynthesis.getVoices() : [];
  const en = voices.filter((v) => /^en/i.test(v.lang));
  if (voiceId === 'delia') {
    return en.find((v) => /zira|samantha|aria|jenny|female|us/i.test(v.name)) || en[0] || null;
  }
  return en.find((v) => /david|guy|mark|alex|daniel|george|ryan|male/i.test(v.name)) || en[0] || null;
}

function speakTutorial(keyOverride) {
  const key = keyOverride || TOUR_ORDER[tourIdx];
  const t = TUTORIALS[key];
  if (!t) return;
  const btn = document.getElementById('btn-tut-speak');

  if (!keyOverride && btn.textContent === 'Pause') {
    stopVoice();
    return;
  }
  stopVoice();
  btn.textContent = 'Pause';

  const voiceId = state.tutVoice === 'delia' ? 'delia' : 'teddy';
  const audio = new Audio(`audio/${voiceId}/${key}.wav`);
  currentAudio = audio;
  audio.ontimeupdate = () => {
    if (audio.duration > 0) {
      tourProgFill.style.width = `${(audio.currentTime / audio.duration) * 100}%`;
    }
  };
  audio.onended = () => {
    tourProgFill.style.width = '100%';
    if (tourActive && tourIdx < TOUR_ORDER.length - 1) {
      demoTimers.push(setTimeout(() => { if (tourActive) showTourStep(tourIdx + 1); }, 900));
    } else {
      stopVoice();
    }
  };
  audio.onerror = () => {
    currentAudio = null;
    if (!('speechSynthesis' in window)) { stopVoice(); return; }
    const u = new SpeechSynthesisUtterance(t.voice);
    const chosen = pickSynthVoice(voiceId);
    if (chosen) u.voice = chosen;
    u.onend = () => stopVoice();
    window.speechSynthesis.speak(u);
  };
  audio.play().catch(() => audio.onerror());
}

document.querySelectorAll('.tut-btn').forEach((btn) => {
  btn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    openTutorial(btn.dataset.tut);
  });
});

document.getElementById('btn-start-tour').addEventListener('click', () => {
  closeSettings();
  openTutorial('bw');
});
document.getElementById('btn-close-tut').addEventListener('click', closeTutorial);
document.getElementById('btn-tut-speak').addEventListener('click', () => speakTutorial());
document.getElementById('btn-tut-prev').addEventListener('click', () => showTourStep(tourIdx - 1));
document.getElementById('btn-tut-next').addEventListener('click', () => showTourStep(tourIdx + 1));
tourOverlay.addEventListener('click', (e) => { if (e.target === tourOverlay) closeTutorial(); });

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

const formVar = document.getElementById('form-add-var');
document.getElementById('btn-toggle-addvar').addEventListener('click', () => formVar.classList.toggle('hidden'));
document.getElementById('btn-cancel-var').addEventListener('click', () => formVar.classList.add('hidden'));
formVar.addEventListener('submit', (e) => {
  e.preventDefault();
  const name = document.getElementById('new-var-name').value.trim();
  const value = document.getElementById('new-var-val').value.trim();
  if (!name || !value) return;
  const existing = state.namedVars.find((v) => v.name === name);
  if (existing) existing.value = value;
  else state.namedVars.push({ name, value, desc: 'Custom variable', builtin: false });
  formVar.reset();
  formVar.classList.add('hidden');
  save();
  renderAll(true);
});

const formFn = document.getElementById('form-add-fn');
document.getElementById('btn-toggle-addfn').addEventListener('click', () => formFn.classList.toggle('hidden'));
document.getElementById('btn-cancel-fn').addEventListener('click', () => formFn.classList.add('hidden'));
formFn.addEventListener('submit', (e) => {
  e.preventDefault();
  const name = document.getElementById('new-fn-name').value.trim();
  const params = document.getElementById('new-fn-params').value.split(',').map((s) => s.trim()).filter(Boolean);
  const expr = document.getElementById('new-fn-expr').value.trim();
  if (!name || !expr) return;
  const existing = state.namedFunctions.find((f) => f.name === name);
  if (existing) { existing.params = params; existing.expr = expr; }
  else state.namedFunctions.push({ name, params, expr, desc: 'Custom named function', builtin: false });
  formFn.reset();
  formFn.classList.add('hidden');
  save();
  renderAll(true);
});

document.getElementById('btn-export-formulas').addEventListener('click', () => {
  const payload = JSON.stringify({ namedVars: state.namedVars, namedFunctions: state.namedFunctions, pinnedFormulas: state.pinnedFormulas }, null, 2);
  const blob = new Blob([payload], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'reptopia-formulas.json';
  a.click();
});

document.getElementById('btn-reset-formulas').addEventListener('click', () => {
  state.namedVars = structuredClone(DEFAULT_NAMED_VARS);
  state.namedFunctions = structuredClone(DEFAULT_NAMED_FUNCTIONS);
  state.pinnedFormulas = [];
  save();
  renderAll(true);
});

document.querySelectorAll('#liftPresets .lift-pill').forEach((btn) =>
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
    snaps: [0, 0.2, 0.6, 0.95, 1], tol: 0.07,
    labels: { 0: 'bar', 0.2: 'dl', 0.6: 'sq', 0.95: 'pull', 1: 'bw' },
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

function applyRowEdit(row, kind, v, curSolvedW) {
  lastSolverErr = '';
  const c = getCore();
  const lock = state.lockVar || 'max';
  if (kind === 'rm') {
    row.rm = v;
    row.pinnedW = null;
    row.err = '';
    if (lock === 'weight') {
      const baseW = Number.isFinite(curSolvedW) ? curSolvedW : state.weight;
      const nextMax = solveMaxForLift(baseW, v, c.intW, c.env);
      state.weight = +baseW.toFixed(1);
      state.reps = v;
      state.customMax = '';
      if (!Number.isFinite(nextMax)) lastSolverErr = `Impossible 1RM for ${state.weight} kg × ${v} reps`;
    }
  } else if (kind === 'w') {
    if (lock === 'max') {
      const solvedRm = solveRepsForWeight(v, c.intW, c.activeMax, c.rec20, c.env);
      if (Number.isFinite(solvedRm) && solvedRm > 0) {
        row.rm = +solvedRm.toFixed(1);
        row.pinnedW = null;
        row.err = '';
      } else {
        row.pinnedW = v;
        row.err = `Impossible weight (${v} kg) for ${fmtKg(c.activeMax)} 1RM`;
        lastSolverErr = row.err;
      }
    } else {
      const nextMax = solveMaxForLift(v, row.rm, c.intW, c.env);
      state.weight = v;
      state.reps = row.rm;
      state.customMax = '';
      row.pinnedW = null;
      row.err = '';
      if (!Number.isFinite(nextMax)) lastSolverErr = `Impossible 1RM for ${v} kg × ${row.rm} reps`;
    }
  }
}

function applyMaxEdit(newMax) {
  lastSolverErr = '';
  const c = getCore();
  const lock = state.lockVar || 'max';
  if (lock === 'max') {
    state.customMax = newMax;
  } else if (lock === 'reps') {
    const nextW = solveWeightForRm(state.reps, c.intW, newMax, newMax, c.env).val;
    if (Number.isFinite(nextW)) {
      state.weight = +nextW.toFixed(1);
      state.customMax = '';
    } else {
      state.customMax = newMax;
      lastSolverErr = `Impossible weight for ${newMax} kg 1RM at ${state.reps} reps`;
    }
  } else if (lock === 'weight') {
    const nextR = solveRepsForWeight(state.weight, c.intW, newMax, newMax, c.env);
    if (Number.isFinite(nextR) && nextR > 0) {
      state.reps = +nextR.toFixed(1);
      state.customMax = '';
    } else {
      state.customMax = newMax;
      lastSolverErr = `Impossible reps for ${state.weight} kg at ${newMax} kg 1RM`;
    }
  }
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
        applyRowEdit(row, kind, nextVal, curSolvedW);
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
        applyMaxEdit(nextVal);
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

document.querySelectorAll('.tab-item[data-page]').forEach((btn) =>
  btn.addEventListener('click', () => {
    state.page = btn.dataset.page;
    save();
    syncUI();
  })
);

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
  state = { ...structuredClone(DEFAULT_STATE), seenStart: true, page: 'calc' };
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
const fxBarEditor = document.getElementById('fxBarEditor');
const fxEdSig = document.getElementById('fxEdSig');
const fxEdInput = document.getElementById('fxEdInput');
const btnFxEdit = document.getElementById('btn-fx-edit');

function clearFxTraces() {
  document.querySelectorAll('.fx-selected').forEach((el) => el.classList.remove('fx-selected'));
  document.querySelectorAll('.fx-trace-bw, .fx-trace-weight, .fx-trace-reps, .fx-trace-intW, .fx-trace-predMax, .fx-trace-rec20')
    .forEach((el) => el.classList.remove('fx-trace-bw', 'fx-trace-weight', 'fx-trace-reps', 'fx-trace-intW', 'fx-trace-predMax', 'fx-trace-rec20'));
}

function colorizeCall(callStr) {
  return callStr.replace(/\b(bw|weight|reps|intW|predMax|rec20)\b/g, (m) => `<span class="fx-c-${m}">${m}</span>`);
}

function getVarDisplayVal(varName, core) {
  if (varName === 'bw') return `${state.bw}kg`;
  if (varName === 'weight') return `${state.weight}kg`;
  if (varName === 'reps') return `${state.reps}`;
  if (varName === 'intW') return `${core.intW.toFixed(1)}kg`;
  if (varName === 'predMax') return fmtKg(core.activeMax);
  if (varName === 'rec20') return fmtKg(core.rec20);
  return '';
}

function applyVarTraces(vars) {
  vars.forEach((v) => {
    if (v === 'weight') document.querySelector('[data-drag="weight"]')?.classList.add('fx-trace-weight');
    if (v === 'reps') document.querySelector('[data-drag="reps"]')?.classList.add('fx-trace-reps');
    if (v === 'intW') {
      document.querySelector('[data-drag="bwp"]')?.classList.add('fx-trace-intW');
      document.querySelector('[data-drag="bw"]')?.classList.add('fx-trace-bw');
    }
    if (v === 'predMax') {
      const activePred = state.reps <= (state.ranges?.heavyMax ?? 14) ? '#pred-col-14' : '#pred-col-20';
      document.querySelector(activePred)?.classList.add('fx-trace-predMax');
    }
    if (v === 'rec20') {
      document.querySelector('#pred-col-20')?.classList.add('fx-trace-rec20');
    }
  });
}

function refreshFxBar(core) {
  clearFxTraces();
  if (!fxMode) {
    fxBar.classList.add('hidden');
    fxBarEditor.classList.add('hidden');
    return;
  }
  fxBar.classList.remove('hidden');

  const el = fxSelectedId ? document.querySelector(`[data-fx-id="${fxSelectedId}"]`) : null;
  if (!el) {
    fxBarExpr.textContent = 'Tap any ƒ result to trace its formula';
    fxBarVal.textContent = '';
    fxBarVars.innerHTML = `<span class="fx-legend"><span class="fx-leg-var">var</span> raw input <span class="fx-leg-fn">ƒ</span> computed function</span>`;
    btnFxEdit.classList.add('hidden');
    fxBarEditor.classList.add('hidden');
    return;
  }

  el.classList.add('fx-selected');
  const fnName = el.dataset.fxFn;
  const callStr = el.dataset.fxCall || fnName;
  const vars = (el.dataset.fxVars || '').split(',').filter(Boolean);

  fxBarExpr.innerHTML = `=${colorizeCall(callStr)}`;
  const rawTxt = el.id === 'pred-col-14'
    ? document.getElementById('out-rec14').textContent
    : el.id === 'pred-col-20'
    ? document.getElementById('out-rec20').textContent
    : el.textContent.trim();
  fxBarVal.textContent = `= ${rawTxt}`;

  fxBarVars.innerHTML = vars
    .map((v) => `<span class="fx-vchip fx-c-${v}">${v} = ${getVarDisplayVal(v, core)}</span>`)
    .join('');

  applyVarTraces(vars);

  const fnObj = state.namedFunctions.find((f) => f.name === fnName);
  btnFxEdit.classList.toggle('hidden', !fnObj);
}

function setFxMode(on) {
  fxMode = on;
  document.body.classList.toggle('fx-mode', fxMode);
  document.querySelectorAll('#fxSwitch .fx-sw-btn').forEach((b) =>
    b.classList.toggle('active', (b.dataset.fxMode === 'fx') === fxMode)
  );
  // Never auto-select a function when toggling fx on; let the user see inputs vs outputs first
  fxSelectedId = null;
  fxBarEditor.classList.add('hidden');
  refreshFxBar(getCore());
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
  fxBarEditor.classList.add('hidden');
  refreshFxBar(getCore());
});

btnFxEdit.addEventListener('click', () => {
  const el = fxSelectedId ? document.querySelector(`[data-fx-id="${fxSelectedId}"]`) : null;
  if (!el) return;
  const fnObj = state.namedFunctions.find((f) => f.name === el.dataset.fxFn);
  if (!fnObj) return;
  fxEdSig.textContent = `${fnObj.name}(${fnObj.params.join(', ')}) =`;
  fxEdInput.value = fnObj.expr;
  fxBarEditor.classList.toggle('hidden');
  if (!fxBarEditor.classList.contains('hidden')) fxEdInput.focus();
});

document.getElementById('btn-fx-cancel').addEventListener('click', () => {
  fxBarEditor.classList.add('hidden');
});

fxBarEditor.addEventListener('submit', (e) => {
  e.preventDefault();
  const el = fxSelectedId ? document.querySelector(`[data-fx-id="${fxSelectedId}"]`) : null;
  if (!el) return;
  const fnObj = state.namedFunctions.find((f) => f.name === el.dataset.fxFn);
  if (!fnObj) return;
  const nextExpr = fxEdInput.value.trim();
  if (!nextExpr) return;
  fnObj.expr = nextExpr;
  fxBarEditor.classList.add('hidden');
  save();
  renderAll(true);
});

renderAll();
