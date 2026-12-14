/**
 * REPTOPIA Dynamic Formula Engine
 * Supports Google Sheets-style Named Functions & Named Variables,
 * live editing, custom user functions/variables, and safe expression evaluation.
 */

export const DEFAULT_NAMED_VARS = [
  { name: 'a', value: '7779298', desc: 'Max Reps (BP) power-law coefficient', builtin: true },
  { name: 'b', value: '-3.122', desc: 'Max Reps (BP) power-law exponent', builtin: true },
];

export const DEFAULT_NAMED_FUNCTIONS = [
  {
    name: 'RECV3H',
    params: ['bwp', 'reps', 'w'],
    expr: '(100 * (w + bwp) * 0.1112) / (ln(20 / reps - 1) + 8.65) - bwp',
    desc: '1–14RM predicted 1RM (logarithmic heavy model)',
    builtin: true,
    pinOnCalc: false,
  },
  {
    name: 'RECV3',
    params: ['bwp', 'w', 'reps'],
    expr: '(100 * (w + bwp)) / (exp((reps - 177) / -38) - 3) - bwp',
    desc: '5–20RM predicted 1RM (exponential mid-rep model)',
    builtin: true,
    pinOnCalc: false,
  },
  {
    name: 'XRMV3H',
    params: ['bwp', 'rec', 'reps'],
    expr: '((ln(20 / reps - 1) + 8.65) * (rec + bwp)) / (0.1112 * 100) - bwp',
    desc: 'Target load for 1–14RM (inverse of RECV3H)',
    builtin: true,
    pinOnCalc: false,
  },
  {
    name: 'XRMV3',
    params: ['reps', 'bwp', 'rec'],
    expr: '((exp((reps - 177) / -38) - 3) * (rec + bwp)) / 100 - bwp',
    desc: 'Target load for 5–20RM (inverse of RECV3)',
    builtin: true,
    pinOnCalc: false,
  },
  {
    name: 'REPSV3',
    params: ['w', 'bwp', 'rec'],
    expr: '177 - 38 * ln(((100 * (w + bwp)) / (rec + bwp)) + 3)',
    desc: 'Predicted reps for a given load w',
    builtin: true,
    pinOnCalc: false,
  },
  {
    name: 'BASE_REPS',
    params: ['m', 'c', 'h_x', 'w'],
    expr: '153196 * (m * w - c)^-1.8 + h_x',
    desc: 'Base endurance rep curve from %1RM',
    builtin: true,
    pinOnCalc: false,
  },
  {
    name: 'BASE_XRM',
    params: ['reps', 'h_x', 'c', 'm'],
    expr: '((153196 / (reps - h_x))^(1 / 1.8) + c) / m',
    desc: 'Base %1RM from target rep count',
    builtin: true,
    pinOnCalc: false,
  },
  {
    name: 'REPS_TYPE',
    params: ['type', 'w'],
    expr: 'IFS(type == "B50", BASE_REPS(1, -39, -20.1, w), type == "L50", BASE_REPS(0.66, -42, -28.6, w), type == "L00", BASE_REPS(0.8, -42.3, -25.3, w), true, NaN)',
    desc: 'Curve-specific reps by profile (B50, L50, L00)',
    builtin: true,
    pinOnCalc: false,
  },
  {
    name: 'XRM_TYPE',
    params: ['type', 'reps'],
    expr: 'IFS(type == "B50", BASE_XRM(reps, -20.1, -39, 1), type == "L50", BASE_XRM(reps, -28.6, -42, 0.66), type == "L00", BASE_XRM(reps, -25.3, -42.3, 0.8), true, NaN)',
    desc: 'Curve-specific %1RM by profile (B50, L50, L00)',
    builtin: true,
    pinOnCalc: false,
  },
  {
    name: 'XRM',
    params: ['reps', 'w_o', 'rec', 'type'],
    expr: '((rec + w_o) * XRM_TYPE(type, reps)) / 100 - w_o',
    desc: 'Target load for endurance/general reps',
    builtin: true,
    pinOnCalc: false,
  },
  {
    name: 'REPS',
    params: ['w', 'w_in', 'w_eq', 'rec', 'type'],
    expr: 'REPS_TYPE(type, (100 * w / (w_in + w_eq + rec)) + (100 * (w_in + w_eq) / (w_in + w_eq + rec)))',
    desc: 'Predicted reps for a load including internal & equipment weight',
    builtin: true,
    pinOnCalc: false,
  },
  {
    name: 'RECORD',
    params: ['w', 'w_iq', 'reps', 'type'],
    expr: '(100 * (w + w_iq) / XRM_TYPE(type, reps)) - w_iq',
    desc: 'Estimated 1RM record using curve profile',
    builtin: true,
    pinOnCalc: false,
  },
  {
    name: 'LEANFAT_TW',
    params: ['bench', 'level', 'lfw'],
    expr: 'bench * level * lfw / 2',
    desc: 'Lean-adjusted benchmark total weight',
    builtin: true,
    pinOnCalc: false,
  },
  {
    name: 'MAX_REPS_BP',
    params: ['w', 'intW', 'predMax'],
    expr: 'a * (100 * (w + intW) / (intW + predMax))^b',
    desc: 'Power-law max reps (BP) using named vars a & b',
    builtin: true,
    pinOnCalc: false,
  },
  {
    name: 'INT_W',
    params: ['bwp', 'bw'],
    expr: 'bwp * bw',
    desc: 'Internal body weight moved during the lift',
    builtin: true,
    pinOnCalc: false,
  },
  {
    name: 'LEAN_W',
    params: ['bw', 'bf'],
    expr: 'bw * (1 - bf / 100) * 100 / 85',
    desc: 'Body weight normalized to 15% body fat',
    builtin: true,
    pinOnCalc: false,
  },
  {
    name: 'PRED_MAX',
    params: ['rec14', 'rec20', 'reps'],
    expr: 'IF(reps > 14, rec20, rec14)',
    desc: 'Active predicted 1RM selector',
    builtin: true,
    pinOnCalc: false,
  },
  {
    name: 'LOOKUP_REPS',
    params: ['w', 'bwp', 'rec'],
    expr: 'REPSV3(w, bwp, rec)',
    desc: 'Predicted reps for a target load (unrestricted)',
    builtin: true,
    pinOnCalc: false,
  },
  {
    name: 'PCT_WEIGHT',
    params: ['pct', 'intW', 'predMax'],
    expr: '(pct * (intW + predMax)) / 100 - intW',
    desc: 'Weight at a given % of predicted 1RM (% Table)',
    builtin: true,
    pinOnCalc: false,
  },
  {
    name: 'LEVEL_SCORE',
    params: ['lfRec', 'lfw', 'bwp', 'lvl1'],
    expr: '(lfRec / lfw + bwp) / lvl1',
    desc: 'Lean-adjusted strength level score',
    builtin: true,
    pinOnCalc: false,
  },
  {
    name: 'TARGET_REC',
    params: ['lvl2', 'atLevel', 'lfw', 'bw', 'bwp'],
    expr: 'LEANFAT_TW(lvl2, atLevel, lfw) - lfw * bwp - (bw - lfw) * bwp',
    desc: 'Target 1RM record for a chosen strength level',
    builtin: true,
    pinOnCalc: false,
  },
  {
    name: 'DROP_REC',
    params: ['recType', 'dropPct'],
    expr: 'recType * (100 - dropPct) / 100',
    desc: 'Estimated record after protocol fatigue drop %',
    builtin: true,
    pinOnCalc: false,
  },
];

/**
 * Convert spreadsheet-friendly power operator `^` into JS `**`,
 * handling unary minus on RHS (e.g. `x^-1.8` -> `x**(-1.8)`).
 */
export function preprocessExpression(expr) {
  let s = String(expr || '').trim();
  if (!s) return 'NaN';
  if (s.startsWith('=')) s = s.slice(1).trim();
  // Replace `^-number` or `^-ident` with `**(-...)`
  s = s.replace(/\^\s*(-[A-Za-z0-9_.]+)/g, '**($1)');
  // Replace remaining `^` with `**`
  s = s.replace(/\^/g, '**');
  return s;
}

const MATH_HELPERS = {
  ln: (x) => (x > 0 ? Math.log(x) : NaN),
  log: (x) => (x > 0 ? Math.log(x) : NaN),
  log10: (x) => (x > 0 ? Math.log10(x) : NaN),
  exp: Math.exp,
  sqrt: Math.sqrt,
  abs: Math.abs,
  pow: Math.pow,
  min: Math.min,
  max: Math.max,
  round: Math.round,
  floor: (v, step) => {
    if (!Number.isFinite(v)) return NaN;
    if (step === undefined || step === null || step <= 0) return Math.floor(v);
    return Math.floor(v / step + 1e-9) * step;
  },
  ceil: (v, step) => {
    if (!Number.isFinite(v)) return NaN;
    if (step === undefined || step === null || step <= 0) return Math.ceil(v);
    return Math.ceil(v / step - 1e-9) * step;
  },
  IF: (cond, a, b) => (cond ? a : b),
  IFS: (...args) => {
    for (let i = 0; i < args.length - 1; i += 2) {
      if (args[i]) return args[i + 1];
    }
    return NaN;
  },
  PI: Math.PI,
  E: Math.E,
};

/**
 * Build a live callable environment from named variables + named functions + runtime system vars.
 * Returns { env, errors } where env[fnName] is callable and env[varName] is the evaluated value.
 */
export function compileFormulaEnv(namedVars, namedFunctions, systemVars = {}) {
  const env = { ...MATH_HELPERS, ...systemVars };
  const errors = {};

  // 1. Evaluate named variables (can reference systemVars or earlier namedVars)
  for (const v of namedVars) {
    const key = v.name.trim();
    if (!key) continue;
    try {
      const code = preprocessExpression(v.value);
      const keys = Object.keys(env);
      const vals = keys.map((k) => env[k]);
      const fn = new Function(...keys, `"use strict"; return (${code});`);
      env[key] = fn(...vals);
    } catch (err) {
      errors[`var:${key}`] = err.message;
      env[key] = NaN;
    }
  }

  // 2. Compile named functions with late-bound `env` lookup so functions can call each other in any order!
  for (const f of namedFunctions) {
    const name = f.name.trim();
    if (!name) continue;
    const params = (f.params || []).map((p) => p.trim()).filter(Boolean);
    try {
      const code = preprocessExpression(f.expr);
      // Validate syntax immediately
      const compiled = new Function('__env__', `with (__env__) { return function(${params.join(', ')}) { return (${code}); }; }`)(env);
      env[name] = (...args) => {
        try {
          const res = compiled(...args);
          return typeof res === 'number' && !Number.isFinite(res) ? NaN : res;
        } catch {
          return NaN;
        }
      };
    } catch (err) {
      errors[`fn:${name}`] = err.message;
      env[name] = () => NaN;
    }
  }

  return { env, errors };
}

/**
 * Evaluate an arbitrary expression in the compiled environment (for the live scratchpad & pinned metrics).
 */
export function evalExpression(expr, env) {
  try {
    const code = preprocessExpression(expr);
    const fn = new Function('__env__', `with (__env__) { return (${code}); }`);
    const value = fn(env);
    return { ok: true, value };
  } catch (err) {
    return { ok: false, error: err.message, value: NaN };
  }
}
