// prelabs/pi-walk/main.js: Lab 1's analysis. The sheet holds the data (columns B and C) and ordinary formulas for the
// line's prediction, the residuals and their squares, all built on the slope (B1) and intercept (B2). The sliders write
// those two cells; typing in them moves the sliders. The graphs read columns B and C directly, so they still work if a
// student breaks a formula. Nothing here finds the best line: the student does.
import { Sheet } from '../engine/sheet.js';
import { mountGrid } from '../engine/grid.js';

const ROWS = 26, FIRST = 5;                                       // data starts in row 6; the line's two numbers sit on top
const EXAMPLE = [[41, 131], [44, 136], [46, 147], [48, 149], [50, 160], [52, 161], [53, 170], [55, 171], [57, 183], [59, 184], [62, 192], [65, 207]];
const KEY = 'pi-walk-fit-2';
const $ = (s) => document.querySelector(s);

const sheet = new Sheet(ROWS, 6);
const labels = { A1: 'Slope', A2: 'Intercept (steps)', A3: 'Sum of squares', A5: 'Walker', B5: 'Steps across, D', C5: 'Steps around, C', D5: 'Line predicts', E5: 'Residual', F5: "Residual²" };
for (const [a, t] of Object.entries(labels)) sheet.setA(a, t);
for (const k of sheet.cells.keys()) sheet.locked.add(k);
function fillExample() {
  EXAMPLE.forEach(([d, c], i) => { const r = FIRST + i, n = r + 1; sheet.set(r, 0, String(i + 1)); sheet.set(r, 1, String(d)); sheet.set(r, 2, String(c)); sheet.set(r, 3, `=$B$1*B${n}+$B$2`); sheet.set(r, 4, `=C${n}-D${n}`); sheet.set(r, 5, `=E${n}^2`); });
  const last = FIRST + EXAMPLE.length;
  sheet.setA('B1', '2.5'); sheet.setA('B2', '0'); sheet.setA('B3', `=SUM(F${FIRST + 1}:F${last})`);
}
fillExample();
let saved = null; try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { saved = null; }
if (saved) { for (const k of [...sheet.cells.keys()]) if (!sheet.locked.has(k)) sheet.cells.delete(k); for (const [a, t] of Object.entries(saved)) sheet.setA(a, t); }

const num = (v) => (typeof v === 'number' && isFinite(v) ? v : null);
function points() {
  const out = [];
  for (let r = FIRST; r < ROWS; r++) { const x = num(sheet.value(r, 1)), y = num(sheet.value(r, 2)); if (x !== null && y !== null && sheet.get(r, 1) !== '' && sheet.get(r, 2) !== '') out.push([x, y]); }
  return out;
}
const mEl = $('#m'), mN = $('#mn'), bEl = $('#b'), bN = $('#bn'), hold = $('#hold');
let m = num(sheet.valueA('B1')) ?? 2.5, b = num(sheet.valueA('B2')) ?? 0, best = Infinity, sig = '';

const nice = (v) => { const p = 10 ** Math.floor(Math.log10(v)), f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; };
const fmt = (v, d = 2) => (Math.abs(v) < 5e-7 ? 0 : v).toFixed(d);
const E = (tag, a) => `<${tag} ${Object.entries(a).map(([k, v]) => `${k}="${v}"`).join(' ')}/>`;
const T = (x, y, s, cls = 'tk', anchor = 'middle', extra = '') => `<text x="${x}" y="${y}" class="${cls}" text-anchor="${anchor}" ${extra}>${s}</text>`;

function draw() {
  const pts = points();
  const top = (v) => { const t = nice(1.05 * v / 5); return [t, t * Math.ceil(1.05 * v / t)]; };
  const [xt, xmax] = top(Math.max(10, ...pts.map((p) => p[0]))), [yt, ymax] = top(Math.max(10, ...pts.map((p) => p[1])));
  const brange = nice(0.4 * ymax); bEl.min = -brange; bEl.max = brange; bEl.step = brange / 200;
  const s = JSON.stringify(pts); if (s !== sig) { sig = s; best = Infinity; }   // new data: forget the old best
  if (hold.checked) b = 0;
  bEl.disabled = bN.disabled = hold.checked; document.querySelectorAll('.nud button[data-n=b]').forEach((x) => { x.disabled = hold.checked; });
  mEl.value = m; bEl.value = b; if (document.activeElement !== mN) mN.value = fmt(m); if (document.activeElement !== bN) bN.value = fmt(b, 1);

  // the main graph: C against D, from the origin so that the intercept can be seen
  const L = 52, R = 470, Tp = 12, B = 258, X = (x) => L + (R - L) * x / xmax, Y = (y) => B - (B - Tp) * y / ymax;
  let g = '';
  for (let x = 0; x <= xmax * 1.0001; x += xt) g += E('line', { x1: X(x), y1: Tp, x2: X(x), y2: B, class: 'gr' }) + T(X(x), B + 14, +x.toPrecision(3));
  for (let y = 0; y <= ymax * 1.0001; y += yt) g += E('line', { x1: L, y1: Y(y), x2: R, y2: Y(y), class: 'gr' }) + T(L - 6, Y(y) + 4, +y.toPrecision(3), 'tk', 'end');
  g += E('line', { x1: L, y1: B, x2: R, y2: B, class: 'ax' }) + E('line', { x1: L, y1: Tp, x2: L, y2: B, class: 'ax' });
  g += T((L + R) / 2, 292, 'Steps across, D', 'cap') + T(14, (Tp + B) / 2, 'Steps around, C', 'cap', 'middle', `transform="rotate(-90 14 ${(Tp + B) / 2})"`);
  const clipY = (y) => Math.max(Tp, Math.min(B, Y(y)));
  g += `<clipPath id="box"><rect x="${L}" y="${Tp}" width="${R - L}" height="${B - Tp}"/></clipPath><g clip-path="url(#box)">`;
  g += E('line', { x1: X(0), y1: Y(b), x2: X(xmax), y2: Y(m * xmax + b), class: 'fit' });
  let ssq = 0;
  for (const [x, y] of pts) { const p = m * x + b; ssq += (y - p) ** 2; g += E('line', { x1: X(x), y1: Y(y), x2: X(x), y2: clipY(p), class: 'res' }); }
  for (const [x, y] of pts) g += E('circle', { cx: X(x), cy: Y(y), r: 4.5, class: 'pt' });
  $('#plot').innerHTML = g + '</g>';

  // the residuals: each point minus the line, on a scale that does not change as the line moves
  const rr = nice(0.08 * ymax), T2 = 10, B2 = 100, YR = (v) => (T2 + B2) / 2 - (B2 - T2) / 2 * Math.max(-1, Math.min(1, v / rr));
  let h = '';
  for (const v of [-rr, 0, rr]) h += E('line', { x1: L, y1: YR(v), x2: R, y2: YR(v), class: v ? 'gr' : 'zero' }) + T(L - 6, YR(v) + 4, v, 'tk', 'end');
  h += E('line', { x1: L, y1: T2, x2: L, y2: B2, class: 'ax' }) + T((L + R) / 2, 124, 'Residual (point minus line), in steps', 'cap');
  for (const [x, y] of pts) { const v = y - (m * x + b), off = Math.abs(v) > rr; h += E('line', { x1: X(x), y1: YR(0), x2: X(x), y2: YR(v), class: 'res' }) + (off ? `<path d="M${X(x) - 5} ${YR(v) + (v > 0 ? 6 : -6)} L${X(x) + 5} ${YR(v) + (v > 0 ? 6 : -6)} L${X(x)} ${YR(v)} Z" class="pt"/>` : E('circle', { cx: X(x), cy: YR(v), r: 4, class: 'pt' })); }
  $('#resid').innerHTML = h;

  if (pts.length >= 2) best = Math.min(best, ssq);
  $('#eq').innerHTML = `Your line: C = <b>${fmt(m)}</b> × D ${b < 0 ? '−' : '+'} <b>${fmt(Math.abs(b), 1)}</b>`;
  $('#ssq').textContent = pts.length ? +ssq.toPrecision(4) : 'no data';
  $('#best').textContent = pts.length >= 2 ? `Lowest you have found: ${+best.toPrecision(4)}` : '';
}
function setLine(nm, nb) {
  if (nm !== null && isFinite(nm)) m = nm; if (nb !== null && isFinite(nb)) b = nb;
  if (hold.checked) b = 0;
  sheet.setA('B1', String(+m.toFixed(3))); sheet.setA('B2', String(+b.toFixed(2)));
  grid.paint(); draw(); keep();
}
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(sheet.toJSON())); } catch { /* private window */ } };
const grid = mountGrid($('#sheet'), sheet, { editable: (r, c) => !sheet.locked.has(sheet.key(r, c)), onChange: () => {
  const nm = num(sheet.valueA('B1')), nb = num(sheet.valueA('B2'));
  if (nm !== null) m = nm; if (nb !== null) { b = nb; if (b !== 0) hold.checked = false; }
  draw(); keep();
} });
mEl.oninput = () => setLine(+mEl.value, null); bEl.oninput = () => setLine(null, +bEl.value);
mN.onchange = () => setLine(+mN.value, null); bN.onchange = () => setLine(null, +bN.value);
document.querySelectorAll('.nud button').forEach((x) => { x.onclick = () => { const d = +x.dataset.d; if (x.dataset.n === 'm') setLine(Math.round((m + d) * 100) / 100, null); else setLine(null, Math.round((b + d) * 10) / 10); }; });
hold.onchange = () => setLine(null, hold.checked ? 0 : b);
hold.checked = false;                                             // Seth: the intercept is free unless they choose to hold it
draw();
