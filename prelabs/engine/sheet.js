// prelabs/engine/sheet.js: a small spreadsheet engine (no DOM). Cells hold what the student typed; a cell whose text
// starts with "=" is a formula. Supports + - * / ^, unary minus, parentheses, A1 and $A$1 references, ranges A1:B7,
// functions (SUM AVERAGE COUNT MIN MAX STDEV SQRT ABS LN LOG LOG10 EXP PI POWER INDEX SLOPE INTERCEPT LINEST), and
// arrays that spill into the cells below and to the right (LINEST), as in Google Sheets and current Excel.

export const colName = (c) => { let s = ''; c++; while (c > 0) { const m = (c - 1) % 26; s = String.fromCharCode(65 + m) + s; c = Math.floor((c - 1) / 26); } return s; };
export const colIndex = (s) => { let n = 0; for (const ch of s.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64); return n - 1; };
export const addr = (r, c) => colName(c) + (r + 1);
export function parseAddr(a) { const m = /^\$?([A-Za-z]+)\$?(\d+)$/.exec(a); return m ? { r: +m[2] - 1, c: colIndex(m[1]) } : null; }

export class Err { constructor(code, why = '') { this.code = code; this.why = why; } toString() { return this.code; } }
const isErr = (v) => v instanceof Err;

// ------------------------------------------------------------------ tokens and parser
const TOK = /\s*(?:(\d+\.?\d*(?:[eE][-+]?\d+)?|\.\d+(?:[eE][-+]?\d+)?)|(\$?[A-Za-z]{1,3}\$?\d+)|([A-Za-z_][A-Za-z0-9_.]*)|(<=|>=|<>|[-+*/^(),:=<>&])|("(?:[^"]|"")*"))/y;
export function tokenize(src) {
  const out = []; TOK.lastIndex = 0; let i = 0;
  while (i < src.length) {
    if (/\s/.test(src[i])) { i++; continue; }
    TOK.lastIndex = i; const m = TOK.exec(src);
    if (!m) throw new Err('#ERROR!', `I can’t read “${src.slice(i, i + 8)}”`);
    const start = m.index + m[0].length - (m[1] || m[2] || m[3] || m[4] || m[5]).length;
    if (m[1]) out.push({ t: 'num', v: parseFloat(m[1]), s: start, e: TOK.lastIndex });
    else if (m[2] && src[TOK.lastIndex] !== '(') out.push({ t: 'ref', v: m[2], s: start, e: TOK.lastIndex });
    else if (m[2]) out.push({ t: 'name', v: m[2].toUpperCase(), s: start, e: TOK.lastIndex });   // LOG10( is a function, not cell LOG10
    else if (m[3]) out.push({ t: 'name', v: m[3].toUpperCase(), s: start, e: TOK.lastIndex });
    else if (m[5]) out.push({ t: 'str', v: m[5].slice(1, -1).replace(/""/g, '"'), s: start, e: TOK.lastIndex });
    else out.push({ t: 'op', v: m[4], s: start, e: TOK.lastIndex });
    i = TOK.lastIndex;
  }
  return out;
}
function refNode(text) {
  const m = /^(\$?)([A-Za-z]+)(\$?)(\d+)$/.exec(text);
  return { t: 'ref', c: colIndex(m[2]), r: +m[4] - 1, ac: !!m[1], ar: !!m[3] };
}
export function parse(src) {
  const toks = tokenize(src); let p = 0;
  const peek = () => toks[p]; const op = (v) => toks[p] && toks[p].t === 'op' && toks[p].v === v;
  const need = (v) => { if (!op(v)) throw new Err('#ERROR!', `expected “${v}”`); p++; };
  function expr() { let l = concat(); while (['=', '<>', '<', '>', '<=', '>='].some(op)) { const o = toks[p++].v; l = { t: 'cmp', op: o, l, r: concat() }; } return l; }
  function concat() { let l = sum(); while (op('&')) { p++; l = { t: 'cat', l, r: sum() }; } return l; }
  function sum() { let l = term(); while (op('+') || op('-')) { const o = toks[p++].v; l = { t: 'bin', op: o, l, r: term() }; } return l; }
  function term() { let l = power(); while (op('*') || op('/')) { const o = toks[p++].v; l = { t: 'bin', op: o, l, r: power() }; } return l; }
  function power() { const b = unary(); if (op('^')) { p++; return { t: 'bin', op: '^', l: b, r: power() }; } return b; }
  function unary() { if (op('-')) { p++; return { t: 'neg', e: unary() }; } if (op('+')) { p++; return unary(); } return primary(); }
  function primary() {
    const k = peek();
    if (!k) throw new Err('#ERROR!', 'the formula ends too soon');
    if (k.t === 'num') { p++; return { t: 'num', v: k.v }; }
    if (k.t === 'str') { p++; return { t: 'str', v: k.v }; }
    if (k.t === 'ref') { p++; const a = refNode(k.v); if (op(':')) { p++; const n = peek(); if (!n || n.t !== 'ref') throw new Err('#ERROR!', 'a range needs a cell after “:”'); p++; return { t: 'rng', a, b: refNode(n.v) }; } return a; }
    if (k.t === 'name') {
      p++;
      if (k.v === 'TRUE' || k.v === 'FALSE') return { t: 'num', v: k.v === 'TRUE' ? 1 : 0 };
      if (!op('(')) throw new Err('#NAME?', `“${k.v}” is not a function or a cell`);
      p++; const args = [];
      if (!op(')')) { args.push(expr()); while (op(',')) { p++; args.push(expr()); } }
      need(')'); return { t: 'fn', name: k.v, args };
    }
    if (op('(')) { p++; const e = expr(); need(')'); return e; }
    throw new Err('#ERROR!', `unexpected “${k.v}”`);
  }
  const ast = expr();
  if (p < toks.length) throw new Err('#ERROR!', `unexpected “${toks[p].v}”`);
  return ast;
}

/** The formula text with its relative references moved by (dr, dc), as when filling down or copying. */
export function shiftFormula(src, dr, dc) {
  if (!src.startsWith('=')) return src;
  let toks; try { toks = tokenize(src.slice(1)); } catch { return src; }
  let out = src.slice(1);
  for (let i = toks.length - 1; i >= 0; i--) {
    const k = toks[i]; if (k.t !== 'ref') continue;
    const m = /^(\$?)([A-Za-z]+)(\$?)(\d+)$/.exec(k.v);
    const c = m[1] ? colIndex(m[2]) : colIndex(m[2]) + dc, r = m[3] ? +m[4] - 1 : +m[4] - 1 + dr;
    const rep = r < 0 || c < 0 ? '#REF!' : `${m[1]}${colName(c)}${m[3]}${r + 1}`;
    out = out.slice(0, k.s) + rep + out.slice(k.e);
  }
  return '=' + out;
}
/** F4: cycle the reference ending at (or touching) position i of the text: A1 -> $A$1 -> A$1 -> $A1 -> A1. */
export function cycleAbsolute(text, i) {
  const re = /\$?[A-Za-z]{1,3}\$?\d+/g; let m;
  while ((m = re.exec(text))) {
    if (i >= m.index && i <= m.index + m[0].length) {
      const g = /^(\$?)([A-Za-z]+)(\$?)(\d+)$/.exec(m[0]);
      const state = (g[1] ? 2 : 0) + (g[3] ? 1 : 0);          // 0 A1, 3 $A$1, 1 A$1, 2 $A1
      const next = { 0: 3, 3: 1, 1: 2, 2: 0 }[state];
      const rep = `${next & 2 ? '$' : ''}${g[2].toUpperCase()}${next & 1 ? '$' : ''}${g[4]}`;
      return { text: text.slice(0, m.index) + rep + text.slice(m.index + m[0].length), caret: m.index + rep.length };
    }
  }
  return { text, caret: i };
}

// ------------------------------------------------------------------ statistics
const nums = (a) => a.flat(Infinity).filter((v) => typeof v === 'number' && isFinite(v));
export function linest(ys, xs, useConst = true, stats = false) {
  const n = ys.length;
  if (n !== xs.length) return new Err('#N/A', 'LINEST needs the same number of y values and x values');
  if (n < (useConst ? 3 : 2)) return new Err('#N/A', 'LINEST needs more points');
  let m, b, ssres = 0, sstot = 0, se_m, se_b, df;
  if (useConst) {
    const xb = xs.reduce((s, v) => s + v, 0) / n, yb = ys.reduce((s, v) => s + v, 0) / n;
    let sxx = 0, sxy = 0; for (let i = 0; i < n; i++) { sxx += (xs[i] - xb) ** 2; sxy += (xs[i] - xb) * (ys[i] - yb); }
    if (sxx === 0) return new Err('#DIV/0!', 'all the x values are the same');
    m = sxy / sxx; b = yb - m * xb; df = n - 2;
    for (let i = 0; i < n; i++) { ssres += (ys[i] - m * xs[i] - b) ** 2; sstot += (ys[i] - yb) ** 2; }
    const sey = Math.sqrt(ssres / df); se_m = sey / Math.sqrt(sxx); se_b = sey * Math.sqrt(1 / n + xb * xb / sxx);
    if (!stats) return [[m, b]];
    const r2 = sstot ? 1 - ssres / sstot : 1;
    return [[m, b], [se_m, se_b], [r2, sey], [ssres ? (sstot - ssres) / (ssres / df) : Infinity, df], [sstot - ssres, ssres]];
  }
  let sxx = 0, sxy = 0, syy = 0; for (let i = 0; i < n; i++) { sxx += xs[i] ** 2; sxy += xs[i] * ys[i]; syy += ys[i] ** 2; }
  if (sxx === 0) return new Err('#DIV/0!', 'all the x values are zero');
  m = sxy / sxx; df = n - 1; for (let i = 0; i < n; i++) ssres += (ys[i] - m * xs[i]) ** 2;
  const sey = Math.sqrt(ssres / df); se_m = sey / Math.sqrt(sxx);
  if (!stats) return [[m, 0]];
  return [[m, 0], [se_m, new Err('#N/A')], [syy ? 1 - ssres / syy : 1, sey], [ssres ? (syy - ssres) / (ssres / df) : Infinity, df], [syy - ssres, ssres]];
}

// ------------------------------------------------------------------ the sheet
export class Sheet {
  constructor(rows = 20, cols = 8) { this.rows = rows; this.cols = cols; this.cells = new Map(); this.locked = new Set(); this._vals = null; }
  key(r, c) { return r * 1000 + c; }
  get(r, c) { return this.cells.get(this.key(r, c)) ?? ''; }
  set(r, c, text) { const k = this.key(r, c); text = String(text ?? ''); if (text === '') this.cells.delete(k); else this.cells.set(k, text); this._vals = null; }
  setA(a, text) { const p = parseAddr(a); this.set(p.r, p.c, text); }
  getA(a) { const p = parseAddr(a); return this.get(p.r, p.c); }
  isFormula(r, c) { return this.get(r, c).startsWith('='); }
  /** Fill the formula (or value) at the top of a column block down through rows r0+1..r1, for columns c0..c1. */
  fillDown(r0, r1, c0, c1) {
    for (let c = c0; c <= c1; c++) { const src = this.get(r0, c); for (let r = r0 + 1; r <= r1; r++) if (!this.locked.has(this.key(r, c))) this.set(r, c, shiftFormula(src, r - r0, 0)); }
  }
  fillRight(r0, r1, c0, c1) {
    for (let r = r0; r <= r1; r++) { const src = this.get(r, c0); for (let c = c0 + 1; c <= c1; c++) if (!this.locked.has(this.key(r, c))) this.set(r, c, shiftFormula(src, 0, c - c0)); }
  }
  /** Paste a block of typed texts copied from (sr, sc) at (r, c), moving relative references as Sheets does. */
  paste(texts, sr, sc, r, c, editable = () => true) {
    texts.forEach((row, i) => row.forEach((t, j) => { if (r + i < this.rows && c + j < this.cols && editable(r + i, c + j)) this.set(r + i, c + j, sr == null ? t : shiftFormula(t, r - sr, c - sc)); }));
  }
  snapshot() { return new Map(this.cells); }
  restore(m) { this.cells = new Map(m); this._vals = null; }
  /** Every value, computed: a Map key -> value (number, string, Err), spilled arrays included. */
  values() {
    if (this._vals) return this._vals;
    const memo = new Map(), busy = new Set(), arrays = new Map();     // arrays: anchor key -> 2-D result
    const anchors = [...this.cells.keys()].filter((k) => this.cells.get(k).startsWith('='));
    const self = this;
    function cellValue(r, c) {
      const k = self.key(r, c);
      if (memo.has(k)) return memo.get(k);
      const text = self.cells.get(k);
      if (text == null) {                                              // empty: perhaps covered by a spill
        for (const a of anchors) {
          const ar = Math.floor(a / 1000), ac = a % 1000;
          if (ar > r || ac > c || a === k) continue;
          const v = anchorValue(ar, ac);
          if (Array.isArray(v) && r - ar < v.length && c - ac < v[0].length) { const x = v[r - ar][c - ac]; memo.set(k, x); return x; }
        }
        memo.set(k, null); return null;
      }
      const v = anchorValue(r, c);
      const out = Array.isArray(v) ? v[0][0] : v;
      memo.set(k, out); return out;
    }
    function anchorValue(r, c) {
      const k = self.key(r, c);
      if (arrays.has(k)) return arrays.get(k);
      const text = self.cells.get(k) ?? '';
      if (!text.startsWith('=')) { const n = text.trim() !== '' && isFinite(+text) ? +text : text; arrays.set(k, n); return n; }
      if (busy.has(k)) return new Err('#CYCLE!', 'this formula depends on itself');
      busy.add(k);
      let v;
      try { v = evaluate(parse(text.slice(1)), cellValue); } catch (e) { v = e instanceof Err ? e : new Err('#ERROR!', String(e.message || e)); }
      busy.delete(k);
      if (Array.isArray(v)) {
        if (v.length === 1 && v[0].length === 1) v = v[0][0];
        else {                                                         // spill: the cells it would cover must be empty
          for (let i = 0; i < v.length; i++) for (let j = 0; j < v[0].length; j++) {
            if ((i || j) && (r + i >= self.rows || c + j >= self.cols || self.cells.has(self.key(r + i, c + j)))) { v = new Err('#REF!', `Array result was not expanded because it would overwrite data in ${addr(r + i, c + j)}.`); i = 1e9; break; }
          }
        }
      }
      arrays.set(k, v); return v;
    }
    const out = new Map();
    for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) { const v = cellValue(r, c); if (v !== null && v !== undefined) out.set(this.key(r, c), v); }
    this._vals = out; return out;
  }
  value(r, c) { return this.values().get(this.key(r, c)) ?? null; }
  valueA(a) { const p = parseAddr(a); return this.value(p.r, p.c); }
  toJSON() { return Object.fromEntries([...this.cells].filter(([k]) => !this.locked.has(k)).map(([k, v]) => [addr(Math.floor(k / 1000), k % 1000), v])); }
  /** Rows of text as typed (formulas as formulas), cells covered by a spill left empty: for CSV or pasting into Sheets. */
  grid() {
    let lastR = 0, lastC = 0; for (const k of this.cells.keys()) { lastR = Math.max(lastR, Math.floor(k / 1000)); lastC = Math.max(lastC, k % 1000); }
    return Array.from({ length: lastR + 1 }, (_, r) => Array.from({ length: lastC + 1 }, (_, c) => this.get(r, c)));
  }
}
export function toCSV(grid) { return grid.map((row) => row.map((t) => /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t).join(',')).join('\r\n') + '\r\n'; }
export function toTSV(grid) { return grid.map((row) => row.map((t) => t.replace(/[\t\n]/g, ' ')).join('\t')).join('\n'); }

// ------------------------------------------------------------------ evaluation
const num = (v) => typeof v === 'boolean' ? +v : v;
function scalar(v) { if (Array.isArray(v)) { if (v.length === 1 && v[0].length === 1) v = v[0][0]; else return new Err('#VALUE!', 'A range was used where one value was expected.'); } return v === null ? 0 : v; }
function arith(op, a, b) {
  switch (op) {
    case '+': return a + b; case '-': return a - b; case '*': return a * b;
    case '/': return b === 0 ? new Err('#DIV/0!', 'Function DIVIDE parameter 2 cannot be zero (an empty cell counts as 0).') : a / b;
    case '^': { const v = a ** b; return isFinite(v) ? v : new Err('#NUM!'); }
  }
  return new Err('#ERROR!');
}
function evaluate(n, get) {
  switch (n.t) {
    case 'num': return n.v;
    case 'str': return n.v;
    case 'ref': { const v = get(n.r, n.c); return v === null ? 0 : v; }
    case 'rng': {
      const r0 = Math.min(n.a.r, n.b.r), r1 = Math.max(n.a.r, n.b.r), c0 = Math.min(n.a.c, n.b.c), c1 = Math.max(n.a.c, n.b.c);
      const out = []; for (let r = r0; r <= r1; r++) { const row = []; for (let c = c0; c <= c1; c++) row.push(get(r, c)); out.push(row); } return out;
    }
    case 'neg': { const v = num(scalar(evaluate(n.e, get))); return isErr(v) ? v : typeof v === 'number' ? -v : new Err('#VALUE!', 'Minus sign in front of text.'); }
    case 'bin': {
      const a = num(scalar(evaluate(n.l, get))), b = num(scalar(evaluate(n.r, get)));
      if (isErr(a)) return a; if (isErr(b)) return b;
      if (typeof a !== 'number' || typeof b !== 'number') return new Err('#VALUE!', 'Function expects a number, but a cell holds text.');
      return arith(n.op, a, b);
    }
    case 'cat': { const a = scalar(evaluate(n.l, get)), b = scalar(evaluate(n.r, get)); if (isErr(a)) return a; if (isErr(b)) return b; return String(a) + String(b); }
    case 'cmp': {
      const a = scalar(evaluate(n.l, get)), b = scalar(evaluate(n.r, get)); if (isErr(a)) return a; if (isErr(b)) return b;
      const x = typeof a === 'string' ? a.toLowerCase() : num(a), y = typeof b === 'string' ? b.toLowerCase() : num(b);
      return { '=': x === y, '<>': x !== y, '<': x < y, '>': x > y, '<=': x <= y, '>=': x >= y }[n.op];
    }
    case 'fn': return callFn(n.name, n.args, get);
  }
  return new Err('#ERROR!');
}

/** The functions students can use, with Google Sheets' own syntax line, for autocomplete and the argument hint. */
export const FUNCTIONS = {
  ABS: ['ABS(value)', 'Absolute value of a number.'],
  ACOS: ['ACOS(value)', 'Inverse cosine, in radians.'],
  AND: ['AND(logical_expression1, [logical_expression2, …])', 'TRUE if all are true.'],
  ASIN: ['ASIN(value)', 'Inverse sine, in radians.'],
  ATAN: ['ATAN(value)', 'Inverse tangent, in radians.'],
  ATAN2: ['ATAN2(x, y)', 'Angle of the point (x, y), in radians.'],
  AVEDEV: ['AVEDEV(value1, [value2, …])', 'Average distance of the values from their mean.'],
  AVERAGE: ['AVERAGE(value1, [value2, …])', 'Mean of the numbers.'],
  CORREL: ['CORREL(data_y, data_x)', 'Pearson correlation coefficient r.'],
  COS: ['COS(angle)', 'Cosine of an angle in radians.'],
  COUNT: ['COUNT(value1, [value2, …])', 'How many numbers.'],
  COUNTA: ['COUNTA(value1, [value2, …])', 'How many cells are not empty.'],
  DEGREES: ['DEGREES(angle)', 'Radians to degrees.'],
  DEVSQ: ['DEVSQ(value1, [value2, …])', 'Sum of squared deviations from the mean.'],
  EXP: ['EXP(exponent)', 'e raised to a power.'],
  FORECAST: ['FORECAST(x, data_y, data_x)', 'y on the best-fit line at x.'],
  IF: ['IF(logical_expression, value_if_true, value_if_false)', 'One value or another, by a test.'],
  INDEX: ['INDEX(reference, [row], [column])', 'One value from a range or array.'],
  INT: ['INT(value)', 'Round down to a whole number.'],
  INTERCEPT: ['INTERCEPT(data_y, data_x)', 'Intercept of the best-fit line.'],
  LARGE: ['LARGE(data, n)', 'The nth largest value.'],
  LINEST: ['LINEST(known_data_y, [known_data_x], [calculate_b], [verbose])', 'Best-fit line: slope and intercept; with verbose TRUE, their uncertainties and more, below them.'],
  LN: ['LN(value)', 'Natural logarithm.'],
  LOG: ['LOG(value, [base])', 'Logarithm, base 10 unless given.'],
  LOG10: ['LOG10(value)', 'Logarithm, base 10.'],
  MAX: ['MAX(value1, [value2, …])', 'Largest value.'],
  MEDIAN: ['MEDIAN(value1, [value2, …])', 'Middle value.'],
  MIN: ['MIN(value1, [value2, …])', 'Smallest value.'],
  MOD: ['MOD(dividend, divisor)', 'Remainder after division.'],
  NOT: ['NOT(logical_expression)', 'The opposite of a TRUE/FALSE value.'],
  OR: ['OR(logical_expression1, [logical_expression2, …])', 'TRUE if any is true.'],
  PEARSON: ['PEARSON(data_y, data_x)', 'Pearson correlation coefficient r.'],
  PI: ['PI()', 'π to 15 digits.'],
  POWER: ['POWER(base, exponent)', 'A number raised to a power.'],
  PRODUCT: ['PRODUCT(factor1, [factor2, …])', 'Product of the numbers.'],
  RADIANS: ['RADIANS(angle)', 'Degrees to radians.'],
  ROUND: ['ROUND(value, [places])', 'Round to a number of decimal places.'],
  ROUNDDOWN: ['ROUNDDOWN(value, [places])', 'Round toward zero.'],
  ROUNDUP: ['ROUNDUP(value, [places])', 'Round away from zero.'],
  RSQ: ['RSQ(data_y, data_x)', 'R² of the best-fit line.'],
  SIGN: ['SIGN(value)', '−1, 0 or 1.'],
  SIN: ['SIN(angle)', 'Sine of an angle in radians.'],
  SLOPE: ['SLOPE(data_y, data_x)', 'Slope of the best-fit line.'],
  SMALL: ['SMALL(data, n)', 'The nth smallest value.'],
  SQRT: ['SQRT(value)', 'Square root.'],
  STDEV: ['STDEV(value1, [value2, …])', 'Standard deviation of a sample.'],
  'STDEV.P': ['STDEV.P(value1, [value2, …])', 'Standard deviation of a whole population.'],
  'STDEV.S': ['STDEV.S(value1, [value2, …])', 'Standard deviation of a sample.'],
  STDEVP: ['STDEVP(value1, [value2, …])', 'Standard deviation of a whole population.'],
  STEYX: ['STEYX(data_y, data_x)', 'Standard error of y about the best-fit line.'],
  SUM: ['SUM(value1, [value2, …])', 'Sum of the numbers.'],
  SUMPRODUCT: ['SUMPRODUCT(array1, [array2, …])', 'Sum of the products of matching values.'],
  SUMSQ: ['SUMSQ(value1, [value2, …])', 'Sum of the squares.'],
  TAN: ['TAN(angle)', 'Tangent of an angle in radians.'],
  VAR: ['VAR(value1, [value2, …])', 'Variance of a sample.'],
  'VAR.P': ['VAR.P(value1, [value2, …])', 'Variance of a whole population.'],
  'VAR.S': ['VAR.S(value1, [value2, …])', 'Variance of a sample.'],
};

function callFn(name, args, get) {
  const ev = (a) => evaluate(a, get);
  const flat = (vals) => { const all = vals.map((v) => Array.isArray(v) ? v.flat() : [num(v)]).flat(); const e = all.find(isErr); return e || nums(all); };
  const list = () => flat(args.map(ev));
  const one = (i) => num(scalar(ev(args[i])));
  const need = (k) => { if (args.length < k) throw new Err('#N/A', `Wrong number of arguments to ${name}. Expected at least ${k}.`); };
  const math1 = (f, ok = () => true) => { need(1); const x = one(0); if (isErr(x)) return x; if (typeof x !== 'number') return new Err('#VALUE!', `${name} expects a number.`); if (!ok(x)) return new Err('#NUM!', `${name} of ${x} is not defined.`); return f(x); };
  const mean = (v) => v.reduce((s, x) => s + x, 0) / v.length;
  const devsq = (v) => { const m = mean(v); return v.reduce((s, x) => s + (x - m) ** 2, 0); };
  const pair = () => {
    need(2); const y = ev(args[0]), x = ev(args[1]);
    const ys = Array.isArray(y) ? y.flat() : [y], xs = Array.isArray(x) ? x.flat() : [x];
    if (ys.length !== xs.length) return new Err('#N/A', `${name} has mismatched range sizes.`);
    const e = [...ys, ...xs].find(isErr); if (e) return e;
    const Y = [], X = []; for (let i = 0; i < ys.length; i++) if (typeof ys[i] === 'number' && typeof xs[i] === 'number') { Y.push(ys[i]); X.push(xs[i]); }
    return [Y, X];
  };
  const roundTo = (f) => { need(1); const x = one(0), p = args[1] ? one(1) : 0; if (isErr(x)) return x; const k = 10 ** p; return f(x * k) / k; };
  try {
    switch (name) {
      case 'SUM': { const v = list(); return isErr(v) ? v : v.reduce((s, x) => s + x, 0); }
      case 'PRODUCT': { const v = list(); return isErr(v) ? v : v.reduce((s, x) => s * x, 1); }
      case 'SUMSQ': { const v = list(); return isErr(v) ? v : v.reduce((s, x) => s + x * x, 0); }
      case 'AVERAGE': { const v = list(); return isErr(v) ? v : v.length ? mean(v) : new Err('#DIV/0!', 'Evaluation of function AVERAGE caused a divide by zero error.'); }
      case 'MEDIAN': { const v = list(); if (isErr(v)) return v; const s = [...v].sort((a, b) => a - b), m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : new Err('#NUM!'); }
      case 'COUNT': { const v = list(); return isErr(v) ? v : v.length; }
      case 'COUNTA': { const all = args.map(ev).map((v) => Array.isArray(v) ? v.flat() : [v]).flat(); return all.filter((v) => v !== null && v !== '').length; }
      case 'MIN': { const v = list(); return isErr(v) ? v : v.length ? Math.min(...v) : 0; }
      case 'MAX': { const v = list(); return isErr(v) ? v : v.length ? Math.max(...v) : 0; }
      case 'LARGE': case 'SMALL': { need(2); const v = flat([ev(args[0])]); if (isErr(v)) return v; const n = one(1); const s = [...v].sort((a, b) => name === 'LARGE' ? b - a : a - b); return s[n - 1] ?? new Err('#NUM!', `${name} has no ${n}th value.`); }
      case 'STDEV': case 'STDEV.S': case 'VAR': case 'VAR.S': { const v = list(); if (isErr(v)) return v; if (v.length < 2) return new Err('#DIV/0!', `${name} needs at least two numbers.`); const r = devsq(v) / (v.length - 1); return name.startsWith('VAR') ? r : Math.sqrt(r); }
      case 'STDEVP': case 'STDEV.P': case 'VAR.P': { const v = list(); if (isErr(v)) return v; if (!v.length) return new Err('#DIV/0!'); const r = devsq(v) / v.length; return name.startsWith('VAR') ? r : Math.sqrt(r); }
      case 'DEVSQ': { const v = list(); return isErr(v) ? v : devsq(v); }
      case 'AVEDEV': { const v = list(); if (isErr(v)) return v; const m = mean(v); return v.reduce((s, x) => s + Math.abs(x - m), 0) / v.length; }
      case 'SUMPRODUCT': { const arrs = args.map(ev).map((v) => Array.isArray(v) ? v.flat() : [v]); const n = arrs[0].length; if (arrs.some((a) => a.length !== n)) return new Err('#VALUE!', 'SUMPRODUCT has mismatched range sizes.'); let s = 0; for (let i = 0; i < n; i++) s += arrs.reduce((p, a) => p * (typeof num(a[i]) === 'number' ? num(a[i]) : 0), 1); return s; }
      case 'SQRT': return math1(Math.sqrt, (x) => x >= 0);
      case 'ABS': return math1(Math.abs);
      case 'SIGN': return math1(Math.sign);
      case 'INT': return math1(Math.floor);
      case 'LN': return math1(Math.log, (x) => x > 0);
      case 'LOG10': return math1(Math.log10, (x) => x > 0);
      case 'LOG': { need(1); if (args.length < 2) return math1(Math.log10, (x) => x > 0); const x = one(0), b = one(1); if (isErr(x)) return x; if (isErr(b)) return b; return x > 0 && b > 0 && b !== 1 ? Math.log(x) / Math.log(b) : new Err('#NUM!'); }
      case 'EXP': return math1(Math.exp);
      case 'SIN': return math1(Math.sin); case 'COS': return math1(Math.cos); case 'TAN': return math1(Math.tan);
      case 'ASIN': return math1(Math.asin, (x) => Math.abs(x) <= 1); case 'ACOS': return math1(Math.acos, (x) => Math.abs(x) <= 1); case 'ATAN': return math1(Math.atan);
      case 'ATAN2': { need(2); const x = one(0), y = one(1); return Math.atan2(y, x); }
      case 'DEGREES': return math1((x) => x * 180 / Math.PI);
      case 'RADIANS': return math1((x) => x * Math.PI / 180);
      case 'PI': return Math.PI;
      case 'POWER': { need(2); const a = one(0), b = one(1); if (isErr(a)) return a; if (isErr(b)) return b; return a ** b; }
      case 'MOD': { need(2); const a = one(0), b = one(1); if (b === 0) return new Err('#DIV/0!'); return a - b * Math.floor(a / b); }
      case 'ROUND': return roundTo((x) => Math.sign(x) * Math.round(Math.abs(x)));
      case 'ROUNDUP': return roundTo((x) => Math.sign(x) * Math.ceil(Math.abs(x) - 1e-12));
      case 'ROUNDDOWN': return roundTo((x) => Math.sign(x) * Math.floor(Math.abs(x) + 1e-12));
      case 'IF': { need(2); const t = num(scalar(ev(args[0]))); if (isErr(t)) return t; return t ? ev(args[1]) : args[2] ? ev(args[2]) : false; }
      case 'AND': { const v = args.map(ev).map((x) => Array.isArray(x) ? x.flat() : [x]).flat(); return v.every((x) => num(x)); }
      case 'OR': { const v = args.map(ev).map((x) => Array.isArray(x) ? x.flat() : [x]).flat(); return v.some((x) => num(x)); }
      case 'NOT': { need(1); return !num(scalar(ev(args[0]))); }
      case 'INDEX': { need(1); const arr = ev(args[0]); const r = args[1] ? one(1) : 1, c = args[2] ? one(2) : 1; if (!Array.isArray(arr)) return r === 1 && c === 1 ? arr : new Err('#REF!'); const v = arr[r - 1]?.[c - 1]; return v === undefined ? new Err('#REF!', 'INDEX is outside the range.') : v; }
      case 'SLOPE': case 'INTERCEPT': case 'RSQ': case 'STEYX': case 'CORREL': case 'PEARSON': {
        const p = pair(); if (isErr(p)) return p; const [Y, X] = p;
        const L = linest(Y, X, true, true); if (isErr(L)) return L;
        if (name === 'SLOPE') return L[0][0]; if (name === 'INTERCEPT') return L[0][1]; if (name === 'RSQ') return L[2][0]; if (name === 'STEYX') return L[2][1];
        return Math.sign(L[0][0]) * Math.sqrt(L[2][0]);
      }
      case 'FORECAST': { need(3); const x = one(0); const y = ev(args[1]), xx = ev(args[2]); const ys = y.flat(), xs = xx.flat(); const L = linest(ys.filter((v, i) => typeof v === 'number' && typeof xs[i] === 'number'), xs.filter((v, i) => typeof v === 'number' && typeof ys[i] === 'number'), true, false); if (isErr(L)) return L; return L[0][1] + L[0][0] * x; }
      case 'LINEST': {
        need(1); const y = ev(args[0]), x = args[1] ? ev(args[1]) : null;
        if (!Array.isArray(y)) return new Err('#VALUE!', 'LINEST needs a range of y values.');
        const ys = y.flat(), xs = x ? (Array.isArray(x) ? x.flat() : [x]) : ys.map((_, i) => i + 1);
        if (ys.length !== xs.length) return new Err('#REF!', 'LINEST has mismatched range sizes. The y range and the x range must be the same size.');
        const e = [...ys, ...xs].find(isErr); if (e) return e;
        const Y = [], X = []; for (let i = 0; i < ys.length; i++) if (typeof ys[i] === 'number' && typeof xs[i] === 'number') { Y.push(ys[i]); X.push(xs[i]); }
        const useConst = args[2] ? !!one(2) : true, stats = args[3] ? !!one(3) : false;
        return linest(Y, X, useConst, stats);
      }
    }
  } catch (e) { if (e instanceof Err) return e; throw e; }
  return new Err('#NAME?', `Unknown function: '${name}'.`);
}
