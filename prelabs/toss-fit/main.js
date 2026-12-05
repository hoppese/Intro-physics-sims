// prelabs/toss-fit/main.js: fitting y(t) for the watermelon toss by hand (Lab 6). The sheet holds t and y (columns A
// and B) and ordinary formulas for the curve's prediction, the residuals and their squares, built on y0 (B1), v0 (B2)
// and g (B3). The sliders write those cells; typing in them moves the sliders. The graphs read columns A and B
// directly. Nothing here finds the best curve: the student does.
import { Sheet } from '../engine/sheet.js';
import { mountGrid } from '../engine/grid.js';

const ROWS = 40, FIRST = 6;                                       // data starts in row 7
const EXAMPLE = [[0.0, 5.99], [0.1, 6.28], [0.2, 6.44], [0.3, 6.51], [0.4, 6.47], [0.5, 6.37], [0.6, 6.18], [0.7, 5.85], [0.8, 5.45], [0.9, 4.91], [1.0, 4.30], [1.1, 3.59], [1.2, 2.74], [1.3, 1.89], [1.4, 0.88]];
const KEY = 'toss-fit-2';
const $ = (s) => document.querySelector(s);
// the three numbers of the curve: cell, symbol, unit, slider range and step, starting value (deliberately off)
const PARS = [
  { id: 'y0', cell: 'B1', sym: 'y₀', unit: 'm', min: -5, max: 20, step: 0.05, start: 5 },
  { id: 'v0', cell: 'B2', sym: 'v₀', unit: 'm/s', min: -15, max: 15, step: 0.05, start: 0 },
  { id: 'g', cell: 'B3', sym: 'g', unit: 'm/s²', min: 0, max: 20, step: 0.05, start: 5 },
];

const sheet = new Sheet(ROWS, 5);
const labels = { A1: 'Starting height y₀ (m)', A2: 'Starting velocity v₀ (m/s)', A3: 'g (m/s²)', A4: 'Sum of squares', D1: 'Top of the arc: time (s)', D2: 'Top of the arc: height (m)', A6: 't (s)', B6: 'y (m)', C6: 'Curve predicts', D6: 'Residual', E6: 'Residual²' };
for (const [a, t] of Object.entries(labels)) sheet.setA(a, t);
for (const k of sheet.cells.keys()) sheet.locked.add(k);
EXAMPLE.forEach(([t, y], i) => { const r = FIRST + i, n = r + 1; sheet.set(r, 0, String(t)); sheet.set(r, 1, String(y)); sheet.set(r, 2, `=$B$1+$B$2*A${n}-0.5*$B$3*A${n}^2`); sheet.set(r, 3, `=B${n}-C${n}`); sheet.set(r, 4, `=D${n}^2`); });
for (const p of PARS) sheet.setA(p.cell, String(p.start));
sheet.setA('B4', `=SUM(E${FIRST + 1}:E${FIRST + EXAMPLE.length})`);
let saved = null; try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { saved = null; }
if (saved) { for (const k of [...sheet.cells.keys()]) if (!sheet.locked.has(k)) sheet.cells.delete(k); for (const [a, t] of Object.entries(saved)) sheet.setA(a, t); }

const num = (v) => (typeof v === 'number' && isFinite(v) ? v : null);
function points() {
  const out = [];
  for (let r = FIRST; r < ROWS; r++) { const x = num(sheet.value(r, 0)), y = num(sheet.value(r, 1)); if (x !== null && y !== null && sheet.get(r, 0) !== '' && sheet.get(r, 1) !== '') out.push([x, y]); }
  return out;
}
const val = Object.fromEntries(PARS.map((p) => [p.id, num(sheet.valueA(p.cell)) ?? p.start]));
let best = Infinity, sig = '';

// the controls: one row for each number (slider, minus, box, plus)
const ctl = $('#ctl');
ctl.innerHTML = PARS.map((p) => `<label for="s-${p.id}">${p.sym}</label><input id="s-${p.id}" type="range" min="${p.min}" max="${p.max}" step="${p.step}">
  <span class="nud"><button type="button" data-p="${p.id}" data-d="-1" title="A little less (hold to keep going)" aria-label="${p.sym} down">−</button><input id="n-${p.id}" type="number" step="0.001" aria-label="${p.sym}, in ${p.unit}"><button type="button" data-p="${p.id}" data-d="1" title="A little more (hold to keep going)" aria-label="${p.sym} up">+</button></span>`).join('');

const nice = (v) => { const p = 10 ** Math.floor(Math.log10(v)), f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; };
const fmt = (v, d = 3) => (Math.abs(v) < 5e-7 ? 0 : v).toFixed(d);
const E = (tag, a) => `<${tag} ${Object.entries(a).map(([k, v]) => `${k}="${v}"`).join(' ')}/>`;
const T = (x, y, s, cls = 'tk', anchor = 'middle', extra = '') => `<text x="${x}" y="${y}" class="${cls}" text-anchor="${anchor}" ${extra}>${s}</text>`;
const curve = (t) => val.y0 + val.v0 * t - 0.5 * val.g * t * t;

function draw() {
  const pts = points();
  const s = JSON.stringify(pts); if (s !== sig) { sig = s; best = Infinity; }   // new data: forget the old best
  for (const p of PARS) { $(`#s-${p.id}`).value = val[p.id]; const n = $(`#n-${p.id}`); if (document.activeElement !== n) n.value = fmt(val[p.id]); }
  const top = (v) => { const t = nice(1.05 * v / 5); return [t, t * Math.ceil(1.05 * v / t)]; };
  const [xt, xmax] = top(Math.max(0.5, ...pts.map((p) => p[0])));
  const ylo = Math.min(0, ...pts.map((p) => p[1])), yhi = Math.max(1, ...pts.map((p) => p[1]));
  const yt = nice((yhi - ylo) * 1.05 / 5), ymin = yt * Math.floor(ylo / yt), ymax = yt * Math.ceil(1.05 * yhi / yt);

  const L = 52, R = 470, Tp = 12, B = 258, X = (x) => L + (R - L) * x / xmax, Y = (y) => B - (B - Tp) * (y - ymin) / (ymax - ymin);
  let g = '';
  for (let x = 0; x <= xmax * 1.0001; x += xt) g += E('line', { x1: X(x), y1: Tp, x2: X(x), y2: B, class: 'gr' }) + T(X(x), B + 14, +x.toPrecision(3));
  for (let y = ymin; y <= ymax * 1.0001; y += yt) g += E('line', { x1: L, y1: Y(y), x2: R, y2: Y(y), class: 'gr' }) + T(L - 6, Y(y) + 4, +y.toPrecision(3), 'tk', 'end');
  g += E('line', { x1: L, y1: B, x2: R, y2: B, class: 'ax' }) + E('line', { x1: L, y1: Tp, x2: L, y2: B, class: 'ax' });
  g += T((L + R) / 2, 292, 'Time t (s)', 'cap') + T(14, (Tp + B) / 2, 'Height y (m)', 'cap', 'middle', `transform="rotate(-90 14 ${(Tp + B) / 2})"`);
  const clipY = (y) => Math.max(Tp, Math.min(B, Y(y)));
  g += `<clipPath id="box"><rect x="${L}" y="${Tp}" width="${R - L}" height="${B - Tp}"/></clipPath><g clip-path="url(#box)">`;
  let d = ''; for (let i = 0; i <= 80; i++) { const t = xmax * i / 80; d += `${i ? 'L' : 'M'}${X(t).toFixed(1)} ${Y(curve(t)).toFixed(1)}`; }
  g += `<path d="${d}" class="fit" fill="none"/>`;
  let ssq = 0;
  for (const [x, y] of pts) { const p = curve(x); ssq += (y - p) ** 2; g += E('line', { x1: X(x), y1: Y(y), x2: X(x), y2: clipY(p), class: 'res' }); }
  for (const [x, y] of pts) g += E('circle', { cx: X(x), cy: Y(y), r: 4.5, class: 'pt' });
  $('#plot').innerHTML = g + '</g>';

  // the residuals, on a scale that does not change as the curve moves
  const rr = nice(0.012 * (ymax - ymin)), T2 = 10, B2 = 100, YR = (v) => (T2 + B2) / 2 - (B2 - T2) / 2 * Math.max(-1, Math.min(1, v / rr));
  let h = '';
  for (const v of [-rr, 0, rr]) h += E('line', { x1: L, y1: YR(v), x2: R, y2: YR(v), class: v ? 'gr' : 'zero' }) + T(L - 6, YR(v) + 4, v, 'tk', 'end');
  h += E('line', { x1: L, y1: T2, x2: L, y2: B2, class: 'ax' }) + T((L + R) / 2, 124, 'Residual (point minus curve), in m', 'cap');
  for (const [x, y] of pts) { const v = y - curve(x), off = Math.abs(v) > rr; h += E('line', { x1: X(x), y1: YR(0), x2: X(x), y2: YR(v), class: 'res' }) + (off ? `<path d="M${X(x) - 5} ${YR(v) + (v > 0 ? 6 : -6)} L${X(x) + 5} ${YR(v) + (v > 0 ? 6 : -6)} L${X(x)} ${YR(v)} Z" class="pt"/>` : E('circle', { cx: X(x), cy: YR(v), r: 4, class: 'pt' })); }
  $('#resid').innerHTML = h;

  if (pts.length >= 3) best = Math.min(best, ssq);
  $('#eq').innerHTML = `Your curve: y = <b>${fmt(val.y0)}</b> ${val.v0 < 0 ? '−' : '+'} <b>${fmt(Math.abs(val.v0))}</b> t − ½ × <b>${fmt(val.g)}</b> × t²`;
  $('#ssq').textContent = pts.length ? +ssq.toPrecision(4) : 'no data';
  $('#best').textContent = pts.length >= 3 ? `Lowest you have found: ${+best.toPrecision(4)}` : '';
}
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(sheet.toJSON())); } catch { /* private window */ } };
function setPar(id, v) {
  if (!isFinite(v)) return;
  val[id] = v; sheet.setA(PARS.find((p) => p.id === id).cell, String(+v.toFixed(3)));
  grid.paint(); draw(); keep();
}
const grid = mountGrid($('#sheet'), sheet, { editable: (r, c) => !sheet.locked.has(sheet.key(r, c)), onChange: () => {
  for (const p of PARS) { const v = num(sheet.valueA(p.cell)); if (v !== null) val[p.id] = v; }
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
draw();
