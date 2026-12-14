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
  app: 'v.app.1214.17',
  dial: 'v.dial.2.6',
  presets: 'v.presets.1.0',
  calc: 'v.calc.1.0',
  diagrams: 'v.diagrams.1.0',
  formulas: 'v.formulas.1.0',
  groups: 'v.groups.1.0',
  levels: 'v.levels.1.0',
  tutorials: 'v.tut.1.0',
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
    const validModes = ['reptopia', 'table'];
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

/* ==================== RENDER CALCULATOR ==================== */
function renderCalc(core) {
  const { env, intW, rec14, rec20, activeMax, hasCustom, lfw } = core;

  document.getElementById('out-rec14').textContent = fmtKg(rec14);
  document.getElementById('out-rec20').textContent = fmtKg(rec20);
  document.getElementById('out-active-max').textContent = fmtKg(activeMax);
  document.getElementById('out-model-tag').textContent = hasCustom ? 'custom' : '';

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

  // Zones (vertical exact order)
  const zones = [
    { rm: 1, label: 'super max', rmTxt: '1-RM' },
    { rm: 1.8, label: 'eazy max', rmTxt: '1.8-RM' },
    { rm: 2.8, label: 'easy 2', rmTxt: '2.8-RM' },
    { rm: 3.8, label: 'easy 3', rmTxt: '3.8-RM' },
    { rm: 12, label: 'easy 4', rmTxt: '12.0-RM' },
    { rm: 8, label: 'easy 5', rmTxt: '8.0-RM' },
  ];
  document.getElementById('out-zones').innerHTML = zones
    .map(
      (z) => `
      <div class="rm-it">${z.rmTxt}</div>
      <div class="zone-name">${z.label}</div>
      <div class="kg-cell mono">${fmtKg(env.XRMV3H(intW, activeMax, z.rm))}</div>`
    )
    .join('');

  // Lookup & Drop-Set Ladder (uses editable LOOKUP_REPS & REPSV3 with no hardcoded cutoff)
  const rA0 = env.LOOKUP_REPS(state.lk0, intW, activeMax);
  const rV0 = env.REPSV3(state.lk0, intW, rec20);
  document.getElementById('out-lk0-a').textContent = Number.isFinite(rA0) ? `${rA0.toFixed(1)}-RM` : '--';
  document.getElementById('out-lk0-v').textContent = fmt(rV0, 1);

  const rA1 = env.LOOKUP_REPS(state.lk1, intW, activeMax);
  const rV1 = env.REPSV3(state.lk1, intW, rec20);
  document.getElementById('out-lk1-a').textContent = Number.isFinite(rA1) ? `${rA1.toFixed(1)}-RM` : '--';
  document.getElementById('out-lk1-v').textContent = fmt(rV1, 1);

  const ladderRest = [1, 2, 3].map((i) => state.lk1 - i * state.lkStep);
  document.getElementById('out-ladder-rows').innerHTML = ladderRest
    .map((ld) => {
      const rA = env.LOOKUP_REPS(ld, intW, activeMax);
      const rV = env.REPSV3(ld, intW, rec20);
      return `
        <div class="${Number.isFinite(rA) ? 'lk-rm-dark' : 'lk-rm-dash'} mono">${Number.isFinite(rA) ? rA.toFixed(1) + '-RM' : '--'}</div>
        <div class="kg-cell mono">${fmtKg(ld)}</div>
        <div></div>
        <div class="lk-v3 mono">${fmt(rV, 1)}</div>`;
    })
    .join('');

  // Mid-Range 6.0-RM .. 20.0-RM
  const midRms = [6, 9, 10, 13, 14, 16, 20];
  document.getElementById('out-midrm').innerHTML = midRms
    .map((rm) => `<div class="rm-it">${rm}.0-RM</div><div class="kg-cell mono">${fmtKg(env.XRMV3(rm, intW, rec20))}</div>`)
    .join('');

  // High Reps 22.0-RM .. 55-RM
  const highRms = [22, 25, 30, 35, 40, 45, 50, 55];
  document.getElementById('out-highrm').innerHTML = highRms
    .map((rm) => {
      const w = env.floor(env.XRM(rm + state.ease, intW, activeMax, state.curve) + state.addition, state.interval);
      const bp = env.MAX_REPS_BP(w, intW, activeMax);
      return `
        <div class="rm-it">${rm >= 30 ? rm + '-RM' : rm + '.0-RM'}</div>
        <div class="kg-cell mono">${fmtKg(w)}</div>
        <div class="bp-val mono">${Number.isFinite(bp) ? Math.round(bp) : '—'}</div>`;
    })
    .join('');

  renderMiniChart(env, intW, activeMax, rec20);

  // Mode B: % Table (uses editable PCT_WEIGHT)
  document.getElementById('out-pct-table').innerHTML = `
    <thead><tr><th>%</th><th class="num">kg</th><th class="num">BPreps</th><th class="num">BPreps95</th></tr></thead>
    <tbody>
      ${PERCENTAGE_TABLE_ROWS.map((r) => {
        const kg = env.PCT_WEIGHT(r.pct, intW, activeMax);
        return `<tr>
          <td class="mono muted">${r.pct}</td>
          <td class="num mono"><strong>${fmtKg(kg, 0)}</strong></td>
          <td class="num mono">${r.bpReps < 10 ? r.bpReps.toFixed(1) : Math.round(r.bpReps)}</td>
          <td class="num mono muted">${r.bpReps95 === null ? '—' : r.bpReps95 < 10 ? r.bpReps95.toFixed(1) : Math.round(r.bpReps95)}</td>
        </tr>`;
      }).join('')}
    </tbody>`;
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

/* ==================== CHARTS ==================== */
function renderMiniChart(env, intW, activeMax, rec20) {
  const svg = document.getElementById('miniChart');
  const W = 400, H = 155, pad = { top: 12, right: 16, bottom: 24, left: 40 };
  const pw = W - pad.left - pad.right, ph = H - pad.top - pad.bottom;

  const pts = [];
  for (let r = 1; r <= 20; r += 0.5) {
    const w = r <= 14 ? env.XRMV3H(intW, activeMax, r) : env.XRMV3(r, intW, rec20);
    if (Number.isFinite(w)) pts.push({ r, w });
  }
  if (!pts.length) return;

  const ys = [...pts.map((p) => p.w), state.weight];
  const minY = Math.floor((Math.min(...ys) * 0.92) / 5) * 5;
  const maxY = Math.ceil((Math.max(...ys) * 1.04) / 5) * 5;
  const spanY = Math.max(10, maxY - minY);
  const sx = (r) => pad.left + ((r - 1) / 19) * pw;
  const sy = (w) => pad.top + (1 - (w - minY) / spanY) * ph;

  const lineD = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${sx(p.r).toFixed(1)},${sy(p.w).toFixed(1)}`).join(' ');

  let grid = '';
  for (let i = 0; i <= 3; i++) {
    const val = minY + (spanY * i) / 3;
    const yy = sy(val);
    grid += `<line x1="${pad.left}" y1="${yy}" x2="${W - pad.right}" y2="${yy}" stroke="#f0f1f4"/>`;
    grid += `<text x="${pad.left - 6}" y="${yy + 3.5}" text-anchor="end" fill="#9aa0a6" font-size="10" font-family="JetBrains Mono">${Math.round(val)}</text>`;
  }
  [1, 5, 10, 15, 20].forEach((r) => {
    grid += `<text x="${sx(r)}" y="${H - 6}" text-anchor="middle" fill="#9aa0a6" font-size="10" font-family="JetBrains Mono">${r}RM</text>`;
  });

  const recX = sx(Math.max(1, Math.min(20, state.reps)));
  const recY = sy(state.weight);

  svg.innerHTML = `
    ${grid}
    <path d="${lineD}" fill="none" stroke="#b21f1f" stroke-width="2" stroke-linecap="round"/>
    <circle cx="${recX}" cy="${recY}" r="4.5" fill="#b21f1f" stroke="#ffffff" stroke-width="2"/>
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
    const r = Math.max(1, Math.min(20, Math.round(1 + ((rx - pad.left) / pw) * 19)));
    const w = r <= 14 ? env.XRMV3H(intW, activeMax, r) : env.XRMV3(r, intW, rec20);
    if (!Number.isFinite(w)) return;
    const gx = sx(r), gy = sy(w);
    guide.setAttribute('x1', gx);
    guide.setAttribute('x2', gx);
    guide.setAttribute('opacity', '0.8');
    dot.setAttribute('cx', gx);
    dot.setAttribute('cy', gy);
    dot.setAttribute('opacity', '1');
    readout.textContent = `${r}-RM → ${fmtKg(w)}`;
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
  document.getElementById('in-lk0').value = state.lk0;
  document.getElementById('in-lk1').value = state.lk1;
  document.getElementById('in-lkstep').value = state.lkStep;
  document.getElementById('in-atlevel').value = state.atLevel;
  document.getElementById('in-benchxrm').value = state.benchXrm;
  document.getElementById('in-curve').value = state.curve;
  document.getElementById('in-bf').value = state.bf;
  document.getElementById('in-interval').value = state.interval;
  document.getElementById('in-ease').value = state.ease;
  document.getElementById('in-addition').value = state.addition;
  document.getElementById('in-custommax').value = state.customMax;
  document.getElementById('in-table-custom').value = state.customMax;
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
}

function bindNum(id, setter) {
  const el = document.getElementById(id);
  el.addEventListener('input', () => {
    const v = Number(el.value);
    if (!Number.isFinite(v)) return;
    setter(v);
    save();
    renderAll(true);
  });
}

bindNum('in-bw', (v) => (state.bw = v));
bindNum('in-weight', (v) => (state.weight = v));
bindNum('in-reps', (v) => (state.reps = v));
bindNum('in-bwp', (v) => { state.bwp = v; syncUI(); });
bindNum('in-lk0', (v) => (state.lk0 = v));
bindNum('in-lk1', (v) => (state.lk1 = v));
bindNum('in-lkstep', (v) => (state.lkStep = v));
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
  document.getElementById('in-table-custom').value = state.customMax;
  save();
  renderAll(true);
};
document.getElementById('in-custommax').addEventListener('input', syncCustomMax);
document.getElementById('in-table-custom').addEventListener('input', syncCustomMax);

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

// ==================== CONTEXTUAL TUTORIALS + 2-VOICE NARRATION ====================
const TUTORIALS = {
  bw: {
    title: 'Body Weight & Internal Weight',
    text: 'Body weight is used whenever a lift moves part of your own body. Internal W sets what fraction of your body weight counts as load.',
    example: 'Example: Bench press uses <strong>0.00</strong> (bar only). Squat uses <strong>0.60</strong> (60% of 74 kg = 44.4 kg internal). Pull-ups use <strong>0.95</strong>, and bodyweight dips use <strong>1.00</strong>.',
    voice: 'Body weight matters whenever you lift part of yourself. Set Internal W to zero for bench press, zero point six for squats, or zero point nine five for pull-ups so rep predictions stay accurate.',
  },
  inputs: {
    title: 'Drag-to-Aim, Steppers & Presets',
    text: 'Every red pill can be dragged left or right to open the magnetic snap ruler with a live 1RM preview. Drag sensitivity scales smoothly with the weight. Tap once without dragging to type any exact number, or tap the minus and plus buttons for quick steps.',
    example: 'Example: Tap <strong>Squat</strong> in the preset bar to set Internal W to <strong>0.60</strong> and curve to <strong>L50</strong>, then drag the Weight pill left to snap onto <strong>120 kg</strong>.',
    voice: 'Press and drag any red value left or right to pull the magnetic ruler under the needle and watch your estimated one rep max update live. Tap once to type an exact number, or use the exercise presets at the top.',
  },
  predmax: {
    title: 'Predicted Max (1–14RM vs 5–20RM)',
    text: 'REPTOPIA runs two custom curves in parallel: RECV3H for heavy 1 to 14 rep sets, and RECV3 for higher 5 to 20 rep sets. The active predicted max automatically switches to 5–20RM above 14 reps.',
    example: 'Example: <strong>100 kg × 5</strong> predicts <strong>114.1 kg</strong> on 1–14RM and <strong>111.8 kg</strong> on 5–20RM. You can also set a manual 1RM override in Settings.',
    voice: 'Predicted max compares two curves: one to fourteen reps for heavy sets, and five to twenty reps for endurance sets. Above fourteen reps, the calculator automatically switches to the five to twenty model.',
  },
  zones: {
    title: 'Strength Zones (Easy Maxes)',
    text: 'These targets come from the heavy XRMV3H curve. Super Max is your true 1-RM peak, while Easy Max (1.8-RM) through Easy 5 give controlled training weights that leave reps in reserve.',
    example: 'Example: With a <strong>114.1 kg</strong> predicted max, <strong>eazy max (1.8-RM)</strong> is <strong>112.5 kg</strong> and <strong>easy 3 (3.8-RM)</strong> is <strong>103.6 kg</strong>.',
    voice: 'Strength zones turn your one rep max into practical working targets. Super max is your peak single, while easy max through easy five give repeatable heavy weights with controlled fatigue.',
  },
  lookup: {
    title: 'Weight → Reps & Drop-Set Ladder',
    text: 'Enter any target load in the top red field to see how many reps you should hit at that weight. Below it, set a starting drop-set weight and step size to calculate a 4-step drop ladder.',
    example: 'Example: At <strong>72 kg</strong> you are predicted for <strong>17.7 reps</strong>. A drop ladder starting at <strong>32 kg</strong> stepping down by <strong>5 kg</strong> gives rep targets for 32, 27, 22, and 17 kg.',
    voice: 'Use Weight to Reps when you already have a weight on the bar and want to know your rep target. Set the drop start and step below to plan a four-step drop set ladder.',
  },
  highreps: {
    title: 'High Reps & Max Reps (BP)',
    text: 'Shows endurance loads from 22-RM up to 55-RM using your selected curve profile (B50, L50, or L00), alongside Max Reps BP from the power-law endurance model.',
    example: 'Example: At <strong>64.0 kg</strong> (22-RM untrained), the BP endurance power-law estimates up to <strong>27 reps</strong>.',
    voice: 'High reps estimates twenty-two to fifty-five rep weights based on your curve profile, and pairs each load with the power-law maximum endurance rep estimate.',
  },
  coach: {
    title: 'Coach · Group Sessions',
    text: 'Built for coaching multiple lifters or planning a class at once. Set a starting load and weight step to generate a side-by-side matrix of target X-RM weights and predicted reps at fixed loads.',
    example: 'Example: Start at <strong>30 kg</strong> with a <strong>10 kg</strong> step to compare 30, 40, 50, and 60 kg lifters in one compact table.',
    voice: 'The Coach tab builds a side-by-side matrix for group sessions. Pick a starting weight and step to see target weights and fixed-load rep counts across your whole group at once.',
  },
  levels: {
    title: 'Strength Benchmarks & Levels',
    text: 'Track your working weight and reps for major lifts to calculate your lean-adjusted strength level (normalized to 15% body fat) and see the exact weights needed to hit your Target Level.',
    example: 'Example: Set <strong>At Level 1.3</strong> and <strong>Target RM 10</strong> to see the exact 10-RM weight required for Level 1.3 on Squat, Bench, Deadlift, and Pull-up.',
    voice: 'Benchmarks normalize your lifts for body weight and lean mass to score your strength level. Change At Level and Target RM at the top to see the exact weights for your next milestone.',
  },
  formulas: {
    title: 'Editable Formulas & Named Variables',
    text: 'Every calculation in REPTOPIA runs live from these named functions and named variables—just like your Google Sheet. Edit any formula, add new variables or functions, test expressions in the scratchpad, and pin custom metrics to Calc.',
    example: 'Example: Add a new function <strong>EPLEY(w, r)</strong> = <strong>w * (1 + r / 30)</strong>, then type <strong>EPLEY(weight, reps)</strong> in the scratchpad and tap <strong>+ Pin to Calc</strong>.',
    voice: 'Every formula in the app is live and editable. Tweak any built-in named function or constant, add your own formulas, test them in the scratchpad, and pin custom metrics right onto the main calculator.',
  },
};

const tutModal = document.getElementById('tutModal');
let currentTutKey = null;
let currentAudio = null;

function stopVoice() {
  if (currentAudio) {
    currentAudio.pause();
    currentAudio = null;
  }
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  const btn = document.getElementById('btn-tut-speak');
  const st = document.getElementById('tutAudioStatus');
  if (btn) btn.textContent = 'Replay';
  if (st) st.textContent = '';
}

function openTutorial(key) {
  const t = TUTORIALS[key];
  if (!t) return;
  stopVoice();
  currentTutKey = key;
  document.getElementById('tutTitle').textContent = t.title;
  document.getElementById('tutText').textContent = t.text;
  document.getElementById('tutExample').innerHTML = t.example;
  tutModal.classList.remove('hidden');
  speakTutorial();
}

function closeTutorial() {
  stopVoice();
  tutModal.classList.add('hidden');
}

function pickSynthVoice(voiceId) {
  const voices = window.speechSynthesis ? window.speechSynthesis.getVoices() : [];
  const en = voices.filter((v) => /^en/i.test(v.lang));
  if (voiceId === 'emma') {
    return en.find((v) => /zira|samantha|aria|jenny|emma|female|us/i.test(v.name)) || en[0] || null;
  }
  return en.find((v) => /david|guy|mark|alex|daniel|george|ryan|male/i.test(v.name)) || en[0] || null;
}

function speakTutorial() {
  const t = TUTORIALS[currentTutKey];
  if (!t) return;
  const btn = document.getElementById('btn-tut-speak');
  const st = document.getElementById('tutAudioStatus');
  if (btn.textContent === 'Stop') {
    stopVoice();
    return;
  }
  stopVoice();
  btn.textContent = 'Stop';
  if (st) st.textContent = 'Playing…';

  // Plays real Phonon 31M WAV clips (audio/teddy/<key>.wav or audio/delia/<key>.wav)
  const voiceId = state.tutVoice === 'delia' ? 'delia' : 'teddy';
  const audio = new Audio(`audio/${voiceId}/${currentTutKey}.wav`);
  currentAudio = audio;
  audio.onended = () => stopVoice();
  audio.onerror = () => {
    currentAudio = null;
    if (!('speechSynthesis' in window)) {
      stopVoice();
      return;
    }
    const u = new SpeechSynthesisUtterance(t.voice);
    const chosen = pickSynthVoice(voiceId);
    if (chosen) u.voice = chosen;
    u.rate = voiceId === 'teddy' ? 1.08 : 1.0;
    u.pitch = voiceId === 'teddy' ? 0.95 : 1.08;
    u.onend = () => stopVoice();
    u.onerror = () => stopVoice();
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

document.getElementById('btn-close-tut').addEventListener('click', closeTutorial);
tutModal.addEventListener('click', (e) => { if (e.target === tutModal) closeTutorial(); });
document.getElementById('btn-tut-speak').addEventListener('click', speakTutorial);

document.querySelectorAll('.v-pill').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.tutVoice = btn.dataset.voice;
    save();
    syncUI();
    if (document.getElementById('btn-tut-speak').textContent === 'Stop') {
      stopVoice();
      speakTutorial();
    }
  });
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

function showDragHud(key, displayVal, gridVal, startVal, snapped, activeStep, halfWin, zoom, rect) {
  const cfg = DRAG_CFG[key];
  const core = getCore();
  const left = Math.max(10, Math.min(window.innerWidth - 302, rect.left + rect.width / 2 - 146));
  const top = Math.max(10, rect.top - 78);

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

document.querySelectorAll('[data-drag]').forEach((pill) => {
  pill.addEventListener('pointerdown', (e) => {
    const key = pill.dataset.drag;
    const cfg = DRAG_CFG[key];
    const inp = document.getElementById(cfg.id);
    if (document.activeElement === inp) return;

    const startX = e.clientX;
    const startY = e.clientY;
    let lastX = startX;
    const startVal = state[key];
    let rawVal = startVal;
    const effectiveSpan = cfg.spanFn(startVal);
    const baseHalfWin = cfg.baseWinFn(effectiveSpan);
    let dragged = false;
    pill.setPointerCapture(e.pointerId);

    const onMove = (ev) => {
      const totalDx = ev.clientX - startX;
      const distY = Math.abs(ev.clientY - startY);
      if (!dragged && Math.hypot(totalDx, distY) < 5) return;
      dragged = true;
      pill.classList.add('dragging');

      // Wide & fast near the line (1x), smoothly zooms in up to 12x as finger moves away vertically
      const zoom = distY <= 22 ? 1 : Math.min(12, 1 + (distY - 22) / 22);
      const stepDx = ev.clientX - lastX;
      lastX = ev.clientX;

      rawVal = rawVal - (stepDx / 170) * (effectiveSpan / zoom);

      const curHalfWin = baseHalfWin / zoom;
      // Pick step proportionally to the visible window so 10 kg starts fine while 100 kg starts wide
      const STEP_LADDER = key === 'bwp'
        ? [0.01, 0.05, 0.1]
        : key === 'reps'
        ? [0.5, 1, 2]
        : [0.5, 1, 2.5, 5, 10];
      let activeStep = STEP_LADDER[0];
      for (const st of STEP_LADDER) {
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

      state[key] = nextVal;
      save();
      renderAll();
      showDragHud(key, state[key], rawVal, startVal, snapped, activeStep, baseHalfWin / zoom, zoom, pill.getBoundingClientRect());
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      pill.classList.remove('dragging');
      dragHud.classList.add('hidden');

      if (!dragged) {
        inp.classList.add('editing');
        pill.classList.add('editing');
        inp.focus();
        const done = () => {
          inp.classList.remove('editing');
          pill.classList.remove('editing');
          inp.removeEventListener('blur', done);
          inp.removeEventListener('keydown', onKey);
        };
        const onKey = (ke) => {
          if (ke.key === 'Enter') inp.blur();
        };
        inp.addEventListener('blur', done);
        inp.addEventListener('keydown', onKey);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  });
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

renderAll();
