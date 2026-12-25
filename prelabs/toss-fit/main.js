// prelabs/toss-fit/main.js: fitting y(t) for the watermelon toss by hand (Lab 6). The sheet holds t and y (columns A
// and B) and ordinary formulas for the curve's prediction, the residuals and their squares, built on y0 (B1), v0 (B2)
// and g (B3). The sliders write those cells; typing in them moves the sliders. The graphs read columns A and B
// directly. Nothing here finds the best curve: the student does.
import { Sheet } from '../engine/sheet.js';
import { mountGrid } from '../engine/grid.js';

const ROWS = 40, FIRST = 6;                                       // data starts in row 7
const EXAMPLE = [[0.0, 5.99], [0.1, 6.28], [0.2, 6.44], [0.3, 6.51], [0.4, 6.47], [0.5, 6.37], [0.6, 6.18], [0.7, 5.85], [0.8, 5.45], [0.9, 4.91], [1.0, 4.30], [1.1, 3.59], [1.2, 2.74], [1.3, 1.89], [1.4, 0.88]];
const $ = (s) => document.querySelector(s);
// Two fits share this page. ?q=x is the sideways position, x = x0 + vx t, with a t² term (1/2 ax t²) that starts
// switched off behind a checkbox; anything else is the height, y = y0 + v0 t - 1/2 g t². The sideways fit comes first
// in the lab: is the sideways velocity constant?
const SIDE = new URLSearchParams(location.search).get('q') === 'x';
const EXAMPLE_X = [[0.0, 2.01], [0.1, 2.31], [0.2, 2.61], [0.3, 2.94], [0.4, 3.23], [0.5, 3.56], [0.6, 3.85], [0.7, 4.18], [0.8, 4.47], [0.9, 4.78], [1.0, 5.11], [1.1, 5.40], [1.2, 5.73], [1.3, 6.02], [1.4, 6.35]];
const KEY = SIDE ? 'toss-fit-x-1' : 'toss-fit-2';
// the three numbers of the curve: cell, symbol, unit, slider range and step, starting value (deliberately off)
const PARS = SIDE ? [
  { id: 'x0', cell: 'B1', sym: 'x₀', unit: 'm', min: -10, max: 30, step: 0.05, start: 0 },
  { id: 'vx', cell: 'B2', sym: 'vₓ', unit: 'm/s', min: -15, max: 15, step: 0.05, start: 0 },
  { id: 'ax', cell: 'B3', sym: 'aₓ', unit: 'm/s²', min: -5, max: 5, step: 0.01, start: 0, optional: true },
] : [
  { id: 'y0', cell: 'B1', sym: 'y₀', unit: 'm', min: -5, max: 20, step: 0.05, start: 5 },
  { id: 'v0', cell: 'B2', sym: 'v₀', unit: 'm/s', min: -15, max: 15, step: 0.05, start: 0 },
  { id: 'g', cell: 'B3', sym: 'g', unit: 'm/s²', min: 0, max: 20, step: 0.05, start: 5 },
];
const DATA = SIDE ? EXAMPLE_X : EXAMPLE;
const formula = (n) => (SIDE ? `=$B$1+$B$2*A${n}+0.5*$B$3*A${n}^2` : `=$B$1+$B$2*A${n}-0.5*$B$3*A${n}^2`);

const sheet = new Sheet(ROWS, 5);
const labels = SIDE
  ? { A1: 'Starting position x₀ (m)', A2: 'Sideways velocity vₓ (m/s)', A3: 't² term: aₓ (m/s²)', A4: 'Sum of squares', A6: 't (s)', B6: 'x (m)', C6: 'Line predicts', D6: 'Residual', E6: 'Residual²' }
  : { A1: 'Starting height y₀ (m)', A2: 'Starting velocity v₀ (m/s)', A3: 'g (m/s²)', A4: 'Sum of squares', D1: 'Top of the arc: time (s)', D2: 'Top of the arc: height (m)', A6: 't (s)', B6: 'y (m)', C6: 'Curve predicts', D6: 'Residual', E6: 'Residual²' };
for (const [a, t] of Object.entries(labels)) sheet.setA(a, t);
for (const k of sheet.cells.keys()) sheet.locked.add(k);
DATA.forEach(([t, y], i) => { const r = FIRST + i, n = r + 1; sheet.set(r, 0, String(t)); sheet.set(r, 1, String(y)); sheet.set(r, 2, formula(n)); sheet.set(r, 3, `=B${n}-C${n}`); sheet.set(r, 4, `=D${n}^2`); });
for (const p of PARS) sheet.setA(p.cell, String(p.start));
sheet.setA('B4', `=SUM(E${FIRST + 1}:E${FIRST + DATA.length})`);
let saved = null; try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { saved = null; }
if (saved) { for (const k of [...sheet.cells.keys()]) if (!sheet.locked.has(k)) sheet.cells.delete(k); for (const [a, t] of Object.entries(saved)) sheet.setA(a, t); }
// Data handed over by the Motion Video Lab (same site): [[t, y], ...] left in localStorage by its Results page. It
// replaces whatever was here, with t counted from the first frame, and is used once. A third number 0 marks a point the
// student switched off there ("Choose the points"): it arrives switched off here.
const IMPORT = SIDE ? 'mvl-fit-import-x' : 'mvl-fit-import';
let handed = null; try { handed = JSON.parse(localStorage.getItem(IMPORT) || 'null'); localStorage.removeItem(IMPORT); } catch { handed = null; }
handed = Array.isArray(handed) ? handed.filter((p) => Array.isArray(p) && isFinite(p[0]) && isFinite(p[1])).slice(0, ROWS - FIRST) : null;
if (handed && handed.length >= 2) {
  for (const k of [...sheet.cells.keys()]) if (!sheet.locked.has(k)) sheet.cells.delete(k);
  const t0 = handed[0][0];
  handed.forEach(([t, y], i) => { const r = FIRST + i, n = r + 1; sheet.set(r, 0, String(+(t - t0).toFixed(4))); sheet.set(r, 1, String(+(+y).toFixed(4))); sheet.set(r, 2, formula(n)); sheet.set(r, 3, `=B${n}-C${n}`); sheet.set(r, 4, `=D${n}^2`); });
  for (const p of PARS) sheet.setA(p.cell, String(p.start));
  sheet.setA('B4', `=SUM(E${FIRST + 1}:E${FIRST + handed.length})`);
  try { localStorage.setItem(KEY, JSON.stringify(sheet.toJSON())); } catch { /* private window */ }
  const note = document.querySelector(`header .note.for-${SIDE ? 'x' : 'y'}`); if (note) note.textContent = `Fitting a ${SIDE ? 'line' : 'curve'} by hand. Your t and ${SIDE ? 'x' : 'y'} from the Motion Video Lab are filled in, with t counted from your first frame.`;
}

const num = (v) => (typeof v === 'number' && isFinite(v) ? v : null);
// every row with a t and a y: [t, y, row]
function points() {
  const out = [];
  for (let r = FIRST; r < ROWS; r++) { const x = num(sheet.value(r, 0)), y = num(sheet.value(r, 1)); if (x !== null && y !== null && sheet.get(r, 0) !== '' && sheet.get(r, 1) !== '') out.push([x, y, r]); }
  return out;
}

// ---- Choose the points. A row switched off is grayed in the sheet (its residual cells D and E are emptied, so the
// sheet's own sum of squares leaves it out), hollow on the graph, and left out of the residual graph, the lowest sum of
// squares and the target. Quick cuts: All, Way up and Way down (height only: split at the top of the curve, or at the
// highest point if the curve's top is outside the data), First half, Second half, Every other, Swap; and a time range,
// applied on Enter or on leaving its box, never while typing. These are the same rules as the Motion Video Lab's
// src/pointChooser.js (that app serves this page at /fit/): keep the two alike.
const OFFKEY = `${KEY}-off`;
const tSig = () => JSON.stringify(points().map((p) => p[0]));
let off = new Set(), offT = tSig();
try { const o = JSON.parse(localStorage.getItem(OFFKEY) || 'null'); if (o && o.t === offT && Array.isArray(o.rows)) off = new Set(o.rows); } catch { off = new Set(); }
if (handed && handed.length >= 2) off = new Set(handed.map((p, i) => (p[2] === 0 ? FIRST + i : null)).filter((r) => r !== null));
const isOn = (p) => !off.has(p[2]);
function residualCells() {             // off: D and E emptied; on: the page's formulas put back if they are empty
  for (const [, , r] of points()) {
    const n = r + 1;
    if (off.has(r)) { sheet.set(r, 3, ''); sheet.set(r, 4, ''); } else { if (sheet.get(r, 3) === '') sheet.set(r, 3, `=B${n}-C${n}`); if (sheet.get(r, 4) === '') sheet.set(r, 4, `=D${n}^2`); }
  }
}
function quickCut(kind, ts, used, turn) {
  const n = ts.length, half = Math.ceil(n / 2);
  return ts.map((t, i) => (kind === 'all' ? true : kind === 'up' ? turn == null || t <= turn : kind === 'down' ? turn != null && t >= turn
    : kind === 'first' ? i < half : kind === 'second' ? i >= n - half : kind === 'other' ? i % 2 === 0 : kind === 'swap' ? !used[i] : true));
}
const readTime = (text) => { const v = parseFloat(String(text ?? '').trim().replace(/[−–]/g, '-').replace(',', '.')); return isFinite(v) ? v : null; };
function turnTime(pts) {                // the top of the curve if it lies inside the data, else the highest point
  if (!pts.length) return null;
  const t0 = pts[0][0], t1 = pts[pts.length - 1][0];
  const top = val.g > 0 ? val.v0 / val.g : null;
  if (top !== null && top > t0 && top < t1) return top;
  return pts.reduce((a, p) => (p[1] > a[1] ? p : a))[0];
}
function setUsed(flags) {               // flags: one per point, in the order of points()
  const pts = points();
  off = new Set(pts.filter((_, i) => !flags[i]).map((p) => p[2]));
  applyOff();
}
function applyOff() {
  offT = tSig();
  residualCells();
  try { localStorage.setItem(OFFKEY, JSON.stringify({ t: offT, rows: [...off] })); } catch { /* private window */ }
  grid.paint();
  draw(); keep();
}
let tickSig = '';
function drawChooser() {
  const pts = points();
  const rows = $('#sheet .ss-grid')?.rows;
  if (rows) for (let r = FIRST; r < ROWS; r++) rows[r + 1]?.classList.toggle('off', off.has(r) && pts.some((p) => p[2] === r));
  const box = $('#ch-ticks'), sigNow = JSON.stringify(pts.map((p) => [p[0], p[2]]));
  if (sigNow !== tickSig) {
    tickSig = sigNow;
    box.innerHTML = pts.map((p, i) => `<label title="Row ${p[2] + 1}"><input type="checkbox" data-i="${i}">${(+p[0]).toFixed(2)}</label>`).join('');
  }
  pts.forEach((p, i) => { const c = box.children[i]?.firstChild; if (c) c.checked = isOn(p); });
}
const val = Object.fromEntries(PARS.map((p) => [p.id, num(sheet.valueA(p.cell)) ?? p.start]));
let best = Infinity, sig = '';

// the controls: one row for each number (slider, minus, box, plus)
// The t² term of the sideways fit starts off (aₓ = 0, its slider grayed out). It is on if the student checks the box,
// or if a saved sheet already holds a value for it.
let quad = SIDE && val.ax !== 0;
const ctl = $('#ctl');
ctl.innerHTML = PARS.map((p) => `${p.optional ? '<label class="opt"><input type="checkbox" id="quad"> Add a t² term to the line: + ½ aₓ t² (a sideways velocity that changes steadily)</label>' : ''}<label for="s-${p.id}">${p.sym}</label><input id="s-${p.id}" type="range" min="${p.min}" max="${p.max}" step="${p.step}">
  <span class="nud"><button type="button" data-p="${p.id}" data-d="-1" title="A little less (hold to keep going)" aria-label="${p.sym} down">−</button><input id="n-${p.id}" type="number" step="0.001" aria-label="${p.sym}, in ${p.unit}"><button type="button" data-p="${p.id}" data-d="1" title="A little more (hold to keep going)" aria-label="${p.sym} up">+</button></span>`).join('');

const nice = (v) => { const p = 10 ** Math.floor(Math.log10(v)), f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; };
const fmt = (v, d = 3) => (Math.abs(v) < 5e-7 ? 0 : v).toFixed(d);
const E = (tag, a) => `<${tag} ${Object.entries(a).map(([k, v]) => `${k}="${v}"`).join(' ')}/>`;
const T = (x, y, s, cls = 'tk', anchor = 'middle', extra = '') => `<text x="${x}" y="${y}" class="${cls}" text-anchor="${anchor}" ${extra}>${s}</text>`;
const curve = (t) => (SIDE ? val.x0 + val.vx * t + 0.5 * val.ax * t * t : val.y0 + val.v0 * t - 0.5 * val.g * t * t);

function draw() {
  const all = points();
  const pts = all.filter(isOn);                                                     // the points switched on
  const s = JSON.stringify(pts); if (s !== sig) { sig = s; best = Infinity; }   // new data or a new choice: forget the old best
  for (const p of PARS) { $(`#s-${p.id}`).value = val[p.id]; const n = $(`#n-${p.id}`); if (document.activeElement !== n) n.value = fmt(val[p.id]); }
  if (SIDE) { $('#quad').checked = quad; for (const el of ctl.querySelectorAll('#s-ax, #n-ax, [data-p="ax"]')) el.disabled = !quad; ctl.querySelector('label[for="s-ax"]').style.opacity = quad ? 1 : 0.4; }
  const top = (v) => { const t = nice(1.05 * v / 5); return [t, t * Math.ceil(1.05 * v / t)]; };
  const [xt, xmax] = top(Math.max(0.5, ...all.map((p) => p[0])));
  const ylo = Math.min(0, ...all.map((p) => p[1])), yhi = Math.max(1, ...all.map((p) => p[1]));
  const yt = nice((yhi - ylo) * 1.05 / 5), ymin = yt * Math.floor(ylo / yt), ymax = yt * Math.ceil(1.05 * yhi / yt);

  const L = 52, R = 470, Tp = 12, B = 258, X = (x) => L + (R - L) * x / xmax, Y = (y) => B - (B - Tp) * (y - ymin) / (ymax - ymin);
  let g = '';
  for (let x = 0; x <= xmax * 1.0001; x += xt) g += E('line', { x1: X(x), y1: Tp, x2: X(x), y2: B, class: 'gr' }) + T(X(x), B + 14, +x.toPrecision(3));
  for (let y = ymin; y <= ymax * 1.0001; y += yt) g += E('line', { x1: L, y1: Y(y), x2: R, y2: Y(y), class: 'gr' }) + T(L - 6, Y(y) + 4, +y.toPrecision(3), 'tk', 'end');
  g += E('line', { x1: L, y1: B, x2: R, y2: B, class: 'ax' }) + E('line', { x1: L, y1: Tp, x2: L, y2: B, class: 'ax' });
  g += T((L + R) / 2, 292, 'Time t (s)', 'cap') + T(14, (Tp + B) / 2, SIDE ? 'Sideways position x (m)' : 'Height y (m)', 'cap', 'middle', `transform="rotate(-90 14 ${(Tp + B) / 2})"`);
  const clipY = (y) => Math.max(Tp, Math.min(B, Y(y)));
  g += `<clipPath id="box"><rect x="${L}" y="${Tp}" width="${R - L}" height="${B - Tp}"/></clipPath><g clip-path="url(#box)">`;
  let d = ''; for (let i = 0; i <= 80; i++) { const t = xmax * i / 80; d += `${i ? 'L' : 'M'}${X(t).toFixed(1)} ${Y(curve(t)).toFixed(1)}`; }
  g += `<path d="${d}" class="fit" fill="none"/>`;
  let ssq = 0;
  for (const [x, y] of pts) { const p = curve(x); ssq += (y - p) ** 2; g += E('line', { x1: X(x), y1: Y(y), x2: X(x), y2: clipY(p), class: 'res' }); }
  for (const p of all) g += E('circle', { cx: X(p[0]), cy: Y(p[1]), r: 4.5, class: isOn(p) ? 'pt' : 'pt off' });
  $('#plot').innerHTML = g + '</g>';

  // the residuals, on a scale that does not change as the curve moves
  const rr = nice(0.012 * (ymax - ymin)), T2 = 10, B2 = 100, YR = (v) => (T2 + B2) / 2 - (B2 - T2) / 2 * Math.max(-1, Math.min(1, v / rr));
  let h = '';
  for (const v of [-rr, 0, rr]) h += E('line', { x1: L, y1: YR(v), x2: R, y2: YR(v), class: v ? 'gr' : 'zero' }) + T(L - 6, YR(v) + 4, v, 'tk', 'end');
  h += E('line', { x1: L, y1: T2, x2: L, y2: B2, class: 'ax' }) + T((L + R) / 2, 124, 'Residual (point minus curve), in m', 'cap');
  for (const [x, y] of pts) { const v = y - curve(x), off = Math.abs(v) > rr; h += E('line', { x1: X(x), y1: YR(0), x2: X(x), y2: YR(v), class: 'res' }) + (off ? `<path d="M${X(x) - 5} ${YR(v) + (v > 0 ? 6 : -6)} L${X(x) + 5} ${YR(v) + (v > 0 ? 6 : -6)} L${X(x)} ${YR(v)} Z" class="pt"/>` : E('circle', { cx: X(x), cy: YR(v), r: 4, class: 'pt' })); }
  $('#resid').innerHTML = h;

  if (pts.length >= 3) best = Math.min(best, ssq);
  $('#eq').innerHTML = SIDE
    ? `Your line: x = <b>${fmt(val.x0)}</b> ${val.vx < 0 ? '−' : '+'} <b>${fmt(Math.abs(val.vx))}</b> t${quad ? ` ${val.ax < 0 ? '−' : '+'} ½ × <b>${fmt(Math.abs(val.ax))}</b> × t²` : ''}`
    : `Your curve: y = <b>${fmt(val.y0)}</b> ${val.v0 < 0 ? '−' : '+'} <b>${fmt(Math.abs(val.v0))}</b> t − ½ × <b>${fmt(val.g)}</b> × t²`;
  $('#ssq').textContent = pts.length ? +ssq.toPrecision(4) : 'no data';
  $('#used').textContent = pts.length < all.length ? `${pts.length} of ${all.length} points used` : '';
  drawChooser();
  $('#best').textContent = pts.length >= 3 ? `Lowest you have found: ${+best.toPrecision(4)}` : '';
  // The target for an uncertainty: the lowest sum of squares found, plus one part in (N - p). Moving one number by one
  // standard error, with the others re-adjusted, raises the lowest sum of squares to exactly this (what LINEST reports).
  const np = PARS.filter((q) => !q.optional || quad).length, dof = pts.length - np;
  const ok = dof >= 1 && isFinite(best) && best > 0;
  $('#target').innerHTML = ok ? `Target for finding an uncertainty: <b>${+(best * (1 + 1 / dof)).toPrecision(4)}</b>` : '';
  $('#target-why').textContent = ok ? `You have N = ${pts.length} points and p = ${np} sliders in use, so N − p = ${dof}: the target is the lowest sum of squares you have found, ${+best.toPrecision(4)}, plus one part in ${dof}.` : '';
}
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(sheet.toJSON())); } catch { /* private window */ } };
function setPar(id, v) {
  if (!isFinite(v)) return;
  val[id] = v; sheet.setA(PARS.find((p) => p.id === id).cell, String(+v.toFixed(3)));
  grid.paint(); draw(); keep();
}
const grid = mountGrid($('#sheet'), sheet, { editable: (r, c) => !sheet.locked.has(sheet.key(r, c)), onChange: () => {
  for (const p of PARS) { const v = num(sheet.valueA(p.cell)); if (v !== null) val[p.id] = v; }
  if (SIDE && val.ax !== 0) quad = true;                                             // typed straight into B3: the term is on
  if (tSig() !== offT) { off = new Set(); applyOff(); return; }                     // new times (a paste): every point on again
  draw(); keep();
} });
for (const p of PARS) {
  $(`#s-${p.id}`).oninput = (e) => setPar(p.id, +e.target.value);
  $(`#n-${p.id}`).onchange = (e) => setPar(p.id, +e.target.value);
}
// − and +: one press moves the number by 0.001. Held down, it keeps going, and goes faster the longer it is held
// (0.001 a step, then 0.01 after a second and a half, then 0.1 after four seconds).
let held = 0;
const bump = (x, size) => setPar(x.dataset.p, Math.round((val[x.dataset.p] + +x.dataset.d * size) * 1000) / 1000);
const letGo = () => { clearTimeout(held); held = 0; };
ctl.querySelectorAll('.nud button').forEach((x) => {
  x.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    e.preventDefault(); x.focus({ preventScroll: true }); letGo();
    const t0 = performance.now(), again = (ms) => { held = setTimeout(() => { const dt = performance.now() - t0; bump(x, dt > 4000 ? 0.1 : dt > 1500 ? 0.01 : 0.001); again(50); }, ms); };
    bump(x, 0.001); again(400);
  });
  x.addEventListener('click', (e) => { if (e.detail === 0) bump(x, 0.001); });      // from the keyboard; the mouse and finger were handled when they went down
  x.addEventListener('contextmenu', (e) => e.preventDefault());                      // a long press on a phone must not open a menu
});
for (const t of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(t, letGo);
if (SIDE) {
  // a different number of sliders is a different fit: the lowest sum of squares (and so the target) starts again
  $('#quad').onchange = (e) => { quad = e.target.checked; best = Infinity; if (!quad) setPar('ax', 0); else draw(); };
  $('#plot').setAttribute('aria-label', 'Sideways position against time, with your line');
  document.title = 'Lab 6: fitting the sideways motion by hand';
}
// the "Choose the points" fold
$('#ch-ticks').addEventListener('change', (e) => {
  const i = e.target?.dataset?.i; if (i == null) return;
  const pts = points(), r = pts[+i]?.[2]; if (r == null) return;
  if (off.has(r)) off.delete(r); else off.add(r);
  applyOff();
});
const from = $('#ch-from'), to = $('#ch-to');
const applyRange = () => { const lo = readTime(from.value) ?? -Infinity, hi = readTime(to.value) ?? Infinity; setUsed(points().map((p) => p[0] >= lo - 1e-9 && p[0] <= hi + 1e-9)); };
for (const el of [from, to]) { el.addEventListener('change', applyRange); el.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); applyRange(); } }); }
$('#ch-quick').addEventListener('click', (e) => {
  const k = e.target.closest('button')?.dataset.k; if (!k) return;
  from.value = ''; to.value = '';
  const pts = points();
  setUsed(quickCut(k, pts.map((p) => p[0]), pts.map(isOn), SIDE ? null : turnTime(pts)));
});
applyOff();                                                                          // also draws
