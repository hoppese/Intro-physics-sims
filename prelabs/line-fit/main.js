// prelabs/line-fit/main.js: fitting a straight line by hand, for any lab (Lab 3's T² against L, Lab 4's stretch against
// force, ...). The student names the two quantities and their units; every label follows. The sheet holds the data
// (columns A and B) and ordinary formulas for the line's prediction, the residuals and their squares (C to E, written
// for each row that has two numbers), all built on the slope (B1) and intercept (B2). The sliders write those two cells;
// typing in them moves the sliders. The graphs read columns A and B directly. Nothing here finds the best line: the
// student does. Address presets (?x=&xu=&y=&yu=&title=) and saving per title are described in ../README.md.
import { Sheet, toCSV, toTSV } from '../engine/sheet.js';
import { mountGrid } from '../engine/grid.js';
import { nice125, shift125, clean, decimalsFor, niceTicks, axisFor, parseNumber, sumSquares, sliderRanges, widen, tidyUnit, unitRatio, unitPower, unitWords } from './fit.js';

const FIRST = 5, DATA_ROWS = 40, ROWS = FIRST + DATA_ROWS, COLS = 5;   // data in rows 6 to 45; the line's numbers on top
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// ------------------------------------------------------------- the address and what was saved
const q = new URLSearchParams(location.search);
const param = (k) => (q.get(k) ?? '').trim().slice(0, 80);
const TITLE = param('title');
const KEY = 'line-fit:' + TITLE;
let saved = null; try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { saved = null; }
if (!saved || typeof saved !== 'object') saved = null;
const names = { x: param('x'), xu: param('xu'), y: param('y'), yu: param('yu') };
if (saved?.names) for (const k of Object.keys(names)) if (typeof saved.names[k] === 'string') names[k] = saved.names[k];
if (TITLE) { $('#title').textContent = `${TITLE}: fitting a line by hand`; document.title = `${TITLE}: fitting a line by hand`; }

// ------------------------------------------------------------- the sheet
const sheet = new Sheet(ROWS, COLS);
const LABELS = ['A1', 'A2', 'A3', 'A5', 'B5', 'C5', 'D5', 'E5'];
for (const a of LABELS) { sheet.setA(a, '-'); const p = /([A-Z])(\d+)/.exec(a); sheet.locked.add(sheet.key(+p[2] - 1, p[1].charCodeAt(0) - 65)); }
sheet.setA('B1', '0'); sheet.setA('B2', '0'); sheet.setA('B3', `=SUM(E${FIRST + 1}:E${ROWS})`);
if (saved?.cells && typeof saved.cells === 'object') {
  for (const k of [...sheet.cells.keys()]) if (!sheet.locked.has(k)) sheet.cells.delete(k);
  for (const [a, t] of Object.entries(saved.cells)) if (/^[A-E]\d{1,2}$/.test(a) && typeof t === 'string') { const r = +a.slice(1) - 1; if (r < ROWS) sheet.setA(a, t); }
}
const units = () => {
  const xu = tidyUnit(names.xu), yu = tidyUnit(names.yu);
  return { xu, yu, slope: unitRatio(yu, xu), ssq: unitPower(yu, 2) };
};
const X = () => names.x.trim() || 'x', Y = () => names.y.trim() || 'y';
const withU = (n, u) => (u ? `${n} (${u})` : n);
function writeLabels() {
  const u = units(), sw = unitWords(u.slope), qw = unitWords(u.ssq);
  const t = { A1: withU('Slope', sw), A2: withU('Intercept', u.yu), A3: withU('Sum of squares', qw), A5: withU(X(), u.xu), B5: withU(Y(), u.yu), C5: withU('Line predicts', u.yu), D5: withU('Residual', u.yu), E5: withU('Residual²', qw) };
  for (const [a, s] of Object.entries(t)) sheet.setA(a, s);
}
writeLabels();

const num = (v) => (typeof v === 'number' && isFinite(v) ? v : null);
const hasNumber = (r, c) => sheet.get(r, c) !== '' && num(sheet.value(r, c)) !== null;
/** Each row with two numbers gets the three formulas; a row without them loses ours (never a formula the student wrote). */
function syncFormulas() {
  for (let r = FIRST; r < ROWS; r++) {
    const n = r + 1, std = [`=$B$1*A${n}+$B$2`, `=B${n}-C${n}`, `=D${n}^2`], full = hasNumber(r, 0) && hasNumber(r, 1);
    std.forEach((f, j) => { const cur = sheet.get(r, 2 + j); if (full && cur === '') sheet.set(r, 2 + j, f); else if (!full && cur === f) sheet.set(r, 2 + j, ''); });
  }
}
syncFormulas();
function points() {
  const out = [];
  for (let r = FIRST; r < ROWS; r++) if (hasNumber(r, 0) && hasNumber(r, 1)) out.push([num(sheet.value(r, 0)), num(sheet.value(r, 1))]);
  return out;
}

// ------------------------------------------------------------- the line
const mEl = $('#m'), mN = $('#mn'), bEl = $('#b'), bN = $('#bn'), hold = $('#hold');
let m = num(sheet.valueA('B1')) ?? 0, b = num(sheet.valueA('B2')) ?? 0;
hold.checked = !!saved?.hold && b === 0;
let zoom = Number.isInteger(saved?.zoom) ? saved.zoom : 0;
let best = Infinity, sig = '', base = null, rng = null;

const keep = () => { try { localStorage.setItem(KEY, JSON.stringify({ cells: sheet.toJSON(), names, hold: hold.checked, zoom })); } catch { /* private window or storage blocked */ } };
const show = (v) => String(clean(v)).replace('-', '−');                // for reading: a proper minus sign
const boxText = (v) => String(clean(v));                                 // in a box: what a keyboard types
const fracHTML = ({ num: n, den: d }) => (d ? `<span class="frac" aria-hidden="true"><span>${esc(n || '1')}</span><span>${esc(d)}</span></span><span class="sr" style="position:absolute;left:-9999px">${esc(unitWords({ num: n, den: d }))}</span>` : esc(n));
const tickText = (v, step) => (Math.abs(v) < step * 1e-6 ? '0' : v.toFixed(decimalsFor(step)).replace('-', '−'));
const E = (tag, a) => `<${tag} ${Object.entries(a).map(([k, v]) => `${k}="${v}"`).join(' ')}/>`;
const T = (x, y, s, cls = 'tk', anchor = 'middle', extra = '') => `<text x="${x}" y="${y}" class="${cls}" text-anchor="${anchor}" ${extra}>${s}</text>`;

function showBoxes(force = false) {
  if (force || document.activeElement !== mN) { mN.value = boxText(m); mN.classList.remove('badnum'); }
  if (force || document.activeElement !== bN) { bN.value = boxText(b); bN.classList.remove('badnum'); }
}
function draw() {
  const pts = points(), u = units();
  const s = JSON.stringify(pts);
  if (s !== sig) { sig = s; best = Infinity; base = sliderRanges(pts); }       // new data: new slider ranges, forget the old best
  rng = { m: widen(base.m, m), b: widen(base.b, b) };                          // stretched only while a typed value is outside
  if (hold.checked) b = 0;
  for (const [el, r, v] of [[mEl, rng.m, m], [bEl, rng.b, b]]) { el.min = r.lo; el.max = r.hi; el.step = r.step; el.value = v; }
  bEl.disabled = bN.disabled = hold.checked; document.querySelectorAll('.nud button[data-n=b]').forEach((x) => { x.disabled = hold.checked; });
  showBoxes();
  mN.setAttribute('aria-label', `Slope, in ${unitWords(u.slope) || 'no unit'}`); bN.setAttribute('aria-label', `Intercept, in ${u.yu || 'no unit'}`);
  $('#steps').textContent = `− and + move the slope by ${show(rng.m.step)} and the intercept by ${show(rng.b.step)}. Hold one down to keep going.`;

  // the main graph: y against x, from zero when the data are near it, so that the intercept can be seen
  const ax = axisFor(pts.map((p) => p[0])), ay = axisFor(pts.map((p) => p[1]));
  const L = 62, R = 470, Tp = 10, B = 226, Xp = (x) => L + (R - L) * (x - ax.lo) / (ax.hi - ax.lo), Yp = (y) => B - (B - Tp) * (y - ay.lo) / (ay.hi - ay.lo);
  let g = '';
  for (const x of ax.ticks) g += E('line', { x1: Xp(x), y1: Tp, x2: Xp(x), y2: B, class: 'gr' }) + T(Xp(x), B + 15, tickText(x, ax.step));
  for (const y of ay.ticks) g += E('line', { x1: L, y1: Yp(y), x2: R, y2: Yp(y), class: 'gr' }) + T(L - 6, Yp(y) + 4, tickText(y, ay.step), 'tk', 'end');
  if (ay.lo < 0 && ay.hi > 0) g += E('line', { x1: L, y1: Yp(0), x2: R, y2: Yp(0), class: 'ax' });
  if (ax.lo < 0 && ax.hi > 0) g += E('line', { x1: Xp(0), y1: Tp, x2: Xp(0), y2: B, class: 'ax' });
  g += E('line', { x1: L, y1: B, x2: R, y2: B, class: 'ax' }) + E('line', { x1: L, y1: Tp, x2: L, y2: B, class: 'ax' });
  g += T((L + R) / 2, 262, esc(withU(X(), u.xu)), 'cap') + T(14, (Tp + B) / 2, esc(withU(Y(), u.yu)), 'cap', 'middle', `transform="rotate(-90 14 ${(Tp + B) / 2})"`);
  const clipY = (y) => Math.max(Tp, Math.min(B, Yp(y)));
  g += `<clipPath id="lfbox"><rect x="${L}" y="${Tp}" width="${R - L}" height="${B - Tp}"/></clipPath><g clip-path="url(#lfbox)">`;
  if (pts.length) g += E('line', { x1: L, y1: Yp(m * ax.lo + b), x2: R, y2: Yp(m * ax.hi + b), class: 'fit' });
  for (const [x, y] of pts) g += E('line', { x1: Xp(x), y1: Yp(y), x2: Xp(x), y2: clipY(m * x + b), class: 'res' });
  for (const [x, y] of pts) g += E('circle', { cx: Xp(x), cy: Yp(y), r: 4.5, class: 'pt' });
  g += '</g>';
  if (!pts.length) g += T((L + R) / 2, (Tp + B) / 2, 'Your points will appear here.', 'msg');
  $('#plot').innerHTML = g;
  $('#plot').setAttribute('aria-label', `${withU(Y(), u.yu)} against ${withU(X(), u.xu)}, with your line`);

  // the residuals: each point minus the line, on a scale that only changes when the student zooms
  const ys = pts.map((p) => p[1]), yspan = ys.length ? (Math.max(...ys) - Math.min(...ys)) || Math.max(...ys.map(Math.abs)) || 1 : 10;
  const rr = shift125(nice125(0.15 * yspan), -zoom), T2 = 8, B2 = 88, YR = (v) => (T2 + B2) / 2 - (B2 - T2) / 2 * Math.max(-1, Math.min(1, v / rr));
  let h = '';
  for (const v of [-rr, 0, rr]) h += E('line', { x1: L, y1: YR(v), x2: R, y2: YR(v), class: v ? 'gr' : 'zero' }) + T(L - 6, YR(v) + 4, tickText(v, rr), 'tk', 'end');
  h += E('line', { x1: L, y1: T2, x2: L, y2: B2, class: 'ax' }) + T((L + R) / 2, 110, esc(`Residual (point minus line)${u.yu ? ', in ' + u.yu : ''}`), 'cap');
  for (const [x, y] of pts) {
    const v = y - (m * x + b), off = Math.abs(v) > rr, cx = Xp(x), cy = YR(v), d = v > 0 ? 6 : -6;
    h += E('line', { x1: cx, y1: YR(0), x2: cx, y2: cy, class: 'res' }) + (off ? `<path d="M${cx - 5} ${cy + d} L${cx + 5} ${cy + d} L${cx} ${cy} Z" class="pt"/>` : E('circle', { cx, cy, r: 4, class: 'pt' }));
  }
  $('#resid').innerHTML = h;
  $('#zin').disabled = zoom >= 9; $('#zout').disabled = zoom <= -3;

  const ssq = sumSquares(pts, m, b);
  if (pts.length >= 2) best = Math.min(best, ssq);
  const sign = b < 0 ? '−' : '+';
  $('#eq').innerHTML = `Your line: ${esc(Y())} = <span class="nw"><b>${show(m)}</b> ${fracHTML(u.slope)}</span> × ${esc(X())} <span class="nw">${sign} <b>${show(Math.abs(b))}</b> ${esc(u.yu)}</span>`;
  $('#ssq').textContent = pts.length ? show(+ssq.toPrecision(4)) : 'no data yet';
  $('#ssqu').innerHTML = pts.length ? fracHTML(u.ssq) : '';
  $('#best').textContent = pts.length >= 2 ? `Lowest you have found: ${show(+best.toPrecision(4))}` : '';
}
function setLine(nm, nb) {
  if (nm !== null && isFinite(nm)) m = clean(nm); if (nb !== null && isFinite(nb)) b = clean(nb);
  if (hold.checked) b = 0;
  sheet.setA('B1', String(m)); sheet.setA('B2', String(b));
  grid.paint(); draw(); keep();
}
const grid = mountGrid($('#sheet'), sheet, { editable: (r, c) => !sheet.locked.has(sheet.key(r, c)), onChange: () => {
  syncFormulas();
  const nm = num(sheet.valueA('B1')), nb = num(sheet.valueA('B2'));
  if (nm !== null) m = nm; if (nb !== null) { b = nb; if (b !== 0) hold.checked = false; }
  draw(); keep();
} });

// the sliders, rounded to their step
const onStep = (v, step) => clean(Math.round(v / step) * step);
mEl.addEventListener('input', () => setLine(onStep(+mEl.value, rng.m.step), null));
bEl.addEventListener('input', () => setLine(null, onStep(+bEl.value, rng.b.step)));

// the number boxes: nothing happens while typing; Enter or leaving the box applies it, Escape puts it back
const why = $('#why');
function commit(box, which) {
  const text = box.value.trim(), v = parseNumber(text);
  if (v === null) {
    why.textContent = text ? `“${text.slice(0, 20)}” is not a number. Type a number, such as −0.25 or 3.1.` : '';
    box.value = boxText(which === 'm' ? m : b); box.classList.toggle('badnum', !!text);
    return;
  }
  why.textContent = ''; box.classList.remove('badnum');
  if (which === 'm') setLine(v, null); else setLine(null, v);
  box.value = boxText(which === 'm' ? m : b);
}
function nudge(which, dir) {
  if (which === 'b' && hold.checked) return;
  if (which === 'm') setLine(m + dir * rng.m.step, null); else setLine(null, b + dir * rng.b.step);
}
for (const [box, which] of [[mN, 'm'], [bN, 'b']]) {
  box.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); commit(box, which); }
    else if (e.key === 'Escape') { e.preventDefault(); box.value = boxText(which === 'm' ? m : b); box.classList.remove('badnum'); why.textContent = ''; }
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); nudge(which, e.key === 'ArrowUp' ? 1 : -1); box.value = boxText(which === 'm' ? m : b); }
  });
  box.addEventListener('blur', () => commit(box, which));
  box.addEventListener('input', () => box.classList.remove('badnum'));
}

// the − and + buttons: one click is one step; held down, they keep going
for (const btn of document.querySelectorAll('.nud button')) {
  const act = () => nudge(btn.dataset.n, +btn.dataset.d);
  let t1 = 0, t2 = 0;
  const stop = () => { clearTimeout(t1); clearInterval(t2); t1 = t2 = 0; };
  btn.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || btn.disabled) return;
    e.preventDefault(); btn.focus({ preventScroll: true }); stop(); act();
    try { btn.setPointerCapture(e.pointerId); } catch { /* fine without */ }
    t1 = setTimeout(() => { t2 = setInterval(() => { if (btn.disabled) stop(); else act(); }, 70); }, 420);
  });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) btn.addEventListener(ev, stop);
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
  btn.addEventListener('click', (e) => { if (e.detail === 0) act(); });   // the keyboard (Enter or Space): one step
}
hold.addEventListener('change', () => { setLine(null, hold.checked ? 0 : b); });
$('#zin').addEventListener('click', () => { zoom = Math.min(9, zoom + 1); draw(); keep(); });
$('#zout').addEventListener('click', () => { zoom = Math.max(-3, zoom - 1); draw(); keep(); });

// the names and units: every label follows as they are typed
for (const k of Object.keys(names)) {
  const el = $('#' + { x: 'xname', xu: 'xunit', y: 'yname', yu: 'yunit' }[k]);
  el.value = names[k];
  el.addEventListener('input', () => { names[k] = el.value.slice(0, 80); writeLabels(); grid.paint(); draw(); keep(); });
}

// take the sheet away: into Google Sheets (formulas included), or as a CSV file; or start again
const fb = $('#copyfb');
$('#copy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(toTSV(sheet.grid())); fb.textContent = 'Copied. In Google Sheets click cell A1 and paste (⌘/Ctrl+V): your formulas come with it.'; }
  catch { fb.textContent = 'Your browser would not copy. Use Download CSV instead, then File → Import in Google Sheets.'; }
});
$('#csv').addEventListener('click', () => {
  const file = (TITLE || 'line fit').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '.csv';
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([toCSV(sheet.grid())], { type: 'text/csv' })); a.download = file;
  document.body.append(a); a.click(); a.remove();
  fb.textContent = `Saved ${file}. In Google Sheets: File → Import → Upload.`;
});
$('#clear').addEventListener('click', () => {
  if (!confirm('Clear every number in the table? Your names, units and line stay.')) return;
  for (let r = FIRST; r < ROWS; r++) for (let c = 0; c < COLS; c++) sheet.set(r, c, '');
  grid.paint(); draw(); keep(); fb.textContent = '';
});

draw();
