/**
 * REPTOPIA Formula Engine
 * 1:1 port of the Google Sheets Named Functions (LAMBDAs) from the REPTOPIA workbook.
 */

export const CURVE_PARAMS = {
  B50: { label: 'B50 (Upper / Bench)', m: 1, c: -39, h_x: -20.1 },
  L50: { label: 'L50 (Lower / Legs)', m: 0.66, c: -42, h_x: -28.6 },
  L00: { label: 'L00 (Hybrid)', m: 0.8, c: -42.3, h_x: -25.3 },
};

export const MAX_REPS_CONST = {
  a: 7779298,
  b: -3.122,
};

/**
 * BASE_REPS = LAMBDA(m, c, h_x, w, 153196*(m*w-c)^-1.8+h_x)
 */
export function BASE_REPS(m, c, h_x, w) {
  const base = m * w - c;
  if (base <= 0) return NaN;
  return 153196 * Math.pow(base, -1.8) + h_x;
}

/**
 * BASE_XRM = LAMBDA(reps, h_x, c, m, ((153196/(reps-h_x))^(1/1.8)+c)/m)
 */
export function BASE_XRM(reps, h_x, c, m) {
  const denom = reps - h_x;
  if (denom <= 0) return NaN;
  return (Math.pow(153196 / denom, 1 / 1.8) + c) / m;
}

/**
 * REPS_TYPE = LAMBDA(type, w, IFS(B50, L50, L00))
 */
export function REPS_TYPE(type, w) {
  const p = CURVE_PARAMS[type];
  if (!p) return NaN;
  return BASE_REPS(p.m, p.c, p.h_x, w);
}

/**
 * XRM_TYPE = LAMBDA(type, reps, IFS(B50, L50, L00))
 */
export function XRM_TYPE(type, reps) {
  const p = CURVE_PARAMS[type];
  if (!p) return NaN;
  return BASE_XRM(reps, p.h_x, p.c, p.m);
}

/**
 * RECV3H = LAMBDA(bwp, reps, w, (100*(w+bwp)*0.1112)/(ln(20/reps-1)+8.65)-bwp)
 * 1-14RM predicted 1RM model (valid for 0 < reps < 20)
 */
export function RECV3H(bwp, reps, w) {
  if (reps <= 0 || reps >= 20) return NaN;
  const denom = Math.log(20 / reps - 1) + 8.65;
  if (denom === 0) return NaN;
  return (100 * (w + bwp) * 0.1112) / denom - bwp;
}

/**
 * RECV3 = LAMBDA(bwp, w, reps, (100*(w+bwp))/(exp((reps-177)/-38)-3)-bwp)
 * 5-20RM predicted 1RM model
 */
export function RECV3(bwp, w, reps) {
  const denom = Math.exp((reps - 177) / -38) - 3;
  if (denom <= 0) return NaN;
  return (100 * (w + bwp)) / denom - bwp;
}

/**
 * Active predicted max (REPTOPIA D12): if(reps > 14, RECV3, RECV3H)
 */
export function predictedMax(bwp, w, reps) {
  return reps > 14 ? RECV3(bwp, w, reps) : RECV3H(bwp, reps, w);
}

/**
 * XRMV3H = LAMBDA(bwp, rec, reps, ((ln(20/reps-1)+8.65)*(rec+bwp))/(0.1112*100)-bwp)
 */
export function XRMV3H(bwp, rec, reps) {
  if (reps <= 0 || reps >= 20) return NaN;
  return ((Math.log(20 / reps - 1) + 8.65) * (rec + bwp)) / (0.1112 * 100) - bwp;
}

/**
 * XRMV3 = LAMBDA(reps, bwp, rec, ((exp((reps-177)/(-38))-3)*(rec+bwp))/100 - bwp)
 */
export function XRMV3(reps, bwp, rec) {
  return ((Math.exp((reps - 177) / -38) - 3) * (rec + bwp)) / 100 - bwp;
}

/**
 * REPSV3 = LAMBDA(w, bwp, rec, 177-38*ln(((100*(w+bwp))/(rec+bwp))+3))
 */
export function REPSV3(w, bwp, rec) {
  const inner = (100 * (w + bwp)) / (rec + bwp) + 3;
  if (inner <= 0 || rec + bwp === 0) return NaN;
  return 177 - 38 * Math.log(inner);
}

/**
 * XRM = LAMBDA(reps, w_o, rec, type, ((rec+w_o)* XRM_TYPE(type,reps)) / 100 - w_o)
 */
export function XRM(reps, w_o, rec, type) {
  return ((rec + w_o) * XRM_TYPE(type, reps)) / 100 - w_o;
}

/**
 * REPS = LAMBDA(w, w_in, w_eq, rec, type, REPS_TYPE(type, (100*w/(w_in+w_eq+rec)) + (100*(w_in+w_eq)/(w_in+w_eq+rec))))
 */
export function REPS(w, w_in, w_eq, rec, type) {
  const total = w_in + w_eq + rec;
  if (total === 0) return NaN;
  const pct = (100 * (w + w_in + w_eq)) / total;
  return REPS_TYPE(type, pct);
}

/**
 * RECORD = LAMBDA(w, w_iq, reps, type, (100*(w+w_iq)/XRM_TYPE(type,reps))-w_iq)
 */
export function RECORD(w, w_iq, reps, type) {
  const pct = XRM_TYPE(type, reps);
  if (!pct || Number.isNaN(pct)) return NaN;
  return (100 * (w + w_iq)) / pct - w_iq;
}

/**
 * LEANFAT_TW = LAMBDA(bench, level, lfw, bench*level*lfw/2)
 */
export function LEANFAT_TW(bench, level, lfw) {
  return (bench * level * lfw) / 2;
}

/**
 * Max Reps (BP) power-law formula from REPTOPIA E37:E44:
 * a * (100 * (weight + intW) / (intW + predMax))^b
 */
export function maxRepsBP(weight, intW, predMax, a = MAX_REPS_CONST.a, b = MAX_REPS_CONST.b) {
  const ratio = (100 * (weight + intW)) / (intW + predMax);
  if (ratio <= 0) return NaN;
  return a * Math.pow(ratio, b);
}

/**
 * Google Sheets FLOOR(value, significance)
 */
export function floorStep(value, step) {
  if (!Number.isFinite(value)) return NaN;
  if (!step || step <= 0) return value;
  return Math.floor(value / step + 1e-9) * step;
}

/**
 * Lean weight normalized to 15% body fat: bw * (1 - bf) * 100 / 85
 */
export function leanWeight(bw, bfFraction = 0) {
  return (bw * (1 - bfFraction) * 100) / 85;
}

/**
 * Static reference table from the `table` tab
 */
export const PERCENTAGE_TABLE_ROWS = [
  { pct: 100, bpReps: 1.8, bpReps95: null },
  { pct: 95, bpReps: 2.59, bpReps95: 3.92 },
  { pct: 90, bpReps: 4.11, bpReps95: 5.28 },
  { pct: 85, bpReps: 6.23, bpReps95: 7.26 },
  { pct: 80, bpReps: 8.82, bpReps95: 10.1 },
  { pct: 75, bpReps: 11.5, bpReps95: 13.1 },
  { pct: 70, bpReps: 14.1, bpReps95: 16.0 },
  { pct: 65, bpReps: 16.6, bpReps95: 19.3 },
  { pct: 60, bpReps: 19.3, bpReps95: 22.9 },
  { pct: 55, bpReps: 22.8, bpReps95: 27.1 },
  { pct: 50, bpReps: 27.3, bpReps95: 34.0 },
  { pct: 45, bpReps: 33.0, bpReps95: 48.0 },
  { pct: 40, bpReps: 41.0, bpReps95: 73.0 },
  { pct: 35, bpReps: 50.0, bpReps95: 120.0 },
  { pct: 30, bpReps: 63.0, bpReps95: 208.0 },
  { pct: 25, bpReps: 79.0, bpReps95: 378.0 },
  { pct: 20, bpReps: 100.0, bpReps95: 716.0 },
  { pct: 15, bpReps: 127.0, bpReps95: 1397.0 },
];

/**
 * Default Benchmark exercises from REPTOPIA rows 91-103
 */
export const DEFAULT_BENCHMARKS = [
  { id: 'custom', name: 'Custom (Active Lift)', bwp: 0.0, type: 'B50', lvl2: 2.2, exW: 100, reps: 5, synced: true },
  { id: 'squat', name: 'Squat', bwp: 0.6, type: 'L50', lvl2: 2.2, exW: 70, reps: 8 },
  { id: 'deadlift', name: 'Deadlift', bwp: 0.2, type: 'L50', lvl2: 2.2, exW: 90, reps: 10 },
  { id: 'bench', name: 'Bench Press', bwp: 0.05, type: 'B50', lvl2: 1.25, exW: 35, reps: 10 },
  { id: 'ohp', name: 'Shoulder Press', bwp: 0.05, type: 'B50', lvl2: 0.85, exW: null, reps: null },
  { id: 'curl', name: 'Bicep Curl', bwp: 0.05, type: 'B50', lvl2: 0.65, exW: 20, reps: 7 },
  { id: 'row', name: 'Barbell Row', bwp: 0.05, type: 'B50', lvl2: 1.13, exW: null, reps: null },
  { id: 'pullup', name: 'Pull-up', bwp: 0.95, type: 'B50', lvl2: 1.35, exW: -35, reps: 3 },
  { id: 'muscleup', name: 'Muscle-up', bwp: 0.95, type: 'B50', lvl2: 0.65, exW: null, reps: null },
  { id: 'situp', name: 'Decline Sit-up', bwp: 0.4, type: 'B50', lvl2: 0.6, exW: null, reps: null },
];
