// prelabs/hooke/main.js: the page. Predict (three questions), build the spreadsheet (five checked tasks), report k.
// Progress and score go to Moodle through SCORM; the finished sheet can be copied into Google Sheets or saved as CSV.
import { connect } from '../engine/scorm.js';
import { mountGrid } from '../engine/grid.js';
import { parseAddr, toCSV, toTSV, Err } from '../engine/sheet.js';
import { TITLE, QUESTIONS, TASKS, REPORT, MAX, makeData, buildSheet, checkReport, LAYOUT } from './lab.js';

const lms = connect('prelab-hooke');
const seed = 'hooke:' + lms.learnerId;
const data = makeData(seed);
const saved = lms.load() || {};
const st = { q: saved.q || {}, t: saved.t || {}, r: saved.r || {}, cells: saved.cells || {} };
// q: id -> {pick, tries, pts}; t: id -> {ok, pts}; r: {k, u, unit, tries, pts}

const sheet = buildSheet(data, st.cells);
const inRange = (r, c, range) => { const [a, b] = range.split(':').map(parseAddr); return r >= a.r && r <= b.r && c >= a.c && c <= b.c; };
const editable = (r, c) => !sheet.locked.has(sheet.key(r, c)) && LAYOUT.editable.some((rg) => inRange(r, c, rg));

const $ = (s) => document.querySelector(s);
const h = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v != null && v !== false) e.setAttribute(k, v); } for (const k of kids.flat()) if (k != null && k !== false) e.append(k instanceof Node ? k : document.createTextNode(String(k))); return e; };
const html = (s) => { const t = document.createElement('template'); t.innerHTML = s; return t.content; };

function score() {
  const q = QUESTIONS.reduce((a, x) => a + (st.q[x.id]?.pts || 0), 0);
  const t = TASKS.reduce((a, x) => a + (st.t[x.id]?.ok ? x.pts : 0), 0);
  return q + t + (st.r.pts || 0);
}
const done = () => QUESTIONS.every((x) => st.q[x.id]?.tries >= 1 && (st.q[x.id].pts > 0 || st.q[x.id].tries >= 2)) && TASKS.every((x) => st.t[x.id]?.ok) && !!st.r.pts;
function save() {
  st.cells = sheet.toJSON();
  lms.save(st);
  lms.report(score(), MAX, done());
  $('#score').textContent = `${+score().toFixed(1)} of ${MAX} points`;
  $('#scorebar i').style.width = `${(100 * score()) / MAX}%`;
  $('#lmsnote').textContent = lms.inLMS ? 'Your work is saved in Moodle as you go.' : 'Not opened from Moodle: your work is saved in this browser only, and no grade is recorded.';
}

// ------------------------------------------------------------------ the page
document.title = TITLE;
$('#title').textContent = TITLE;

// Part 1: predict
const qHost = $('#questions');
for (const q of QUESTIONS) {
  const s = st.q[q.id] || (st.q[q.id] = { pick: null, tries: 0, pts: 0 });
  const name = 'pick-' + q.id;
  const box = h('fieldset', { class: 'q' }, h('legend', {}, q.text),
    q.options.map((o, i) => h('label', { class: 'opt' }, h('input', { type: 'radio', name, value: i, ...(s.pick === i ? { checked: '' } : {}) }), ' ', o)));
  const out = h('p', { class: 'fb', 'aria-live': 'polite' });
  const btn = h('button', { type: 'button', class: 'btn', onclick: () => {
    const pick = box.querySelector(`input[name="${name}"]:checked`); if (!pick) { out.textContent = 'Choose an answer first.'; return; }
    s.pick = +pick.value; s.tries++;
    const right = s.pick === q.answer;
    if (right) s.pts = s.tries === 1 ? 1 : 0.5;
    paintQ(); save();
  } }, 'Check');
  function paintQ() {
    const right = s.pick === q.answer && s.tries > 0, out_ = s.tries >= 2 || right;
    box.querySelectorAll('input').forEach((i) => { i.disabled = out_; });
    btn.hidden = out_;
    out.className = 'fb ' + (right ? 'good' : s.tries ? 'bad' : '');
    out.replaceChildren();
    if (right) out.append(h('b', {}, s.pts === 1 ? 'Right. ' : 'Right on the second try (half a point). '), q.why);
    else if (s.tries === 1) out.append('Not quite. Think about it once more, then check again (one more try, for half a point).');
    else if (s.tries >= 2) out.append(h('b', {}, `The answer: ${q.options[q.answer]}. `), q.why);
  }
  box.append(btn, out); qHost.append(box); paintQ();
}

// Part 2: the spreadsheet
const grid = mountGrid($('#sheet'), sheet, { editable, onChange: () => { for (const t of TASKS) if (st.t[t.id]?.ok && !t.check(sheet.toJSON(), data, seed).ok) st.t[t.id] = { ok: false }; paintTasks(); drawChart(); save(); } });
const tHost = $('#tasks');
const taskEls = {};
for (const t of TASKS) {
  const out = h('p', { class: 'fb', 'aria-live': 'polite' });
  const el = h('li', { class: 'task' }, h('h3', {}, t.title, h('span', { class: 'pts' }, ` · ${t.pts} points`)), h('p', {}, t.ask),
    h('button', { type: 'button', class: 'btn', onclick: () => { const res = t.check(sheet.toJSON(), data, seed); st.t[t.id] = { ok: res.ok }; out.dataset.why = res.why; paintTasks(); save(); } }, 'Check this step'), out);
  taskEls[t.id] = { el, out }; tHost.append(el);
}
function paintTasks() {
  for (const t of TASKS) {
    const { el, out } = taskEls[t.id], s = st.t[t.id];
    el.classList.toggle('ok', !!s?.ok);
    out.className = 'fb ' + (s?.ok ? 'good' : s ? 'bad' : '');
    out.textContent = s?.ok ? 'Done: your formulas work on other data too.' : s ? (out.dataset.why || 'Not yet.') : '';
  }
}
paintTasks();

// a live picture of the data and the fit, once columns D and E work: force across, stretch up
function drawChart() {
  const svg = $('#chart'), W = 420, H = 260, L = 56, B = 40, T = 14, R = 14;
  const pts = [];
  for (let r = 3; r <= 9; r++) { const x = sheet.value(r, 4), y = sheet.value(r, 3); if (typeof x === 'number' && typeof y === 'number') pts.push([x, y]); }
  if (pts.length < 2) { svg.innerHTML = `<text x="${W / 2}" y="${H / 2}" text-anchor="middle" class="cap">Your graph appears here once columns D and E work.</text>`; return; }
  const xmax = Math.max(...pts.map((p) => p[0])) * 1.1 || 1, ymax = Math.max(...pts.map((p) => p[1])) * 1.1 || 1;
  const X = (x) => L + (x / xmax) * (W - L - R), Y = (y) => H - B - (y / ymax) * (H - B - T);
  let o = `<line x1="${L}" y1="${H - B}" x2="${W - R}" y2="${H - B}" class="ax"/><line x1="${L}" y1="${T}" x2="${L}" y2="${H - B}" class="ax"/>`;
  o += `<text x="${(L + W - R) / 2}" y="${H - 8}" text-anchor="middle" class="cap">force (N)</text><text x="14" y="${(T + H - B) / 2}" text-anchor="middle" class="cap" transform="rotate(-90 14 ${(T + H - B) / 2})">stretch (m)</text>`;
  for (const f of [0.5, 1]) { o += `<text x="${X(xmax * f / 1.1)}" y="${H - B + 16}" text-anchor="middle" class="tk">${(xmax * f / 1.1).toPrecision(2)}</text><text x="${L - 6}" y="${Y(ymax * f / 1.1) + 4}" text-anchor="end" class="tk">${(ymax * f / 1.1).toPrecision(2)}</text>`; }
  const m = sheet.value(3, 7), b = sheet.value(3, 8);
  if (typeof m === 'number' && typeof b === 'number') o += `<line x1="${X(0)}" y1="${Y(b)}" x2="${X(xmax)}" y2="${Y(b + m * xmax)}" class="fit"/>`;
  o += pts.map(([x, y]) => `<circle cx="${X(x)}" cy="${Y(y)}" r="4.5" class="pt"/>`).join('');
  svg.innerHTML = o;
}
drawChart();

// Part 3: report
{
  const r = st.r; const out = $('#reportfb');
  const k = $('#rk'), u = $('#ru'), unit = $('#runit');
  if (r.k != null) k.value = r.k; if (r.u != null) u.value = r.u; if (r.unit) unit.value = r.unit;
  const paint = () => { out.className = 'fb ' + (r.pts ? 'good' : r.tries ? 'bad' : ''); out.textContent = r.pts ? 'Done.' : r.why || ''; };
  $('#rcheck').addEventListener('click', () => {
    Object.assign(r, { k: k.value, u: u.value, unit: unit.value, tries: (r.tries || 0) + 1 });
    const res = checkReport(r, sheet.toJSON(), data); r.pts = res.ok ? REPORT.pts : 0; r.why = res.why; paint(); save();
  });
  $('#rtitle').textContent = REPORT.title; $('#rask').textContent = REPORT.ask; paint();
}

// take the sheet away: into Google Sheets, or as a CSV file
const exportGrid = () => sheet.grid();
$('#copy').addEventListener('click', async () => {
  const text = toTSV(exportGrid());
  try { await navigator.clipboard.writeText(text); $('#copyfb').textContent = 'Copied. In Google Sheets click cell A1 and paste (⌘/Ctrl+V): your formulas come with it.'; }
  catch { $('#copyfb').textContent = 'Your browser would not copy. Use Download CSV instead, then File → Import in Google Sheets.'; }
});
$('#csv').addEventListener('click', () => {
  const blob = new Blob([toCSV(exportGrid())], { type: 'text/csv' });
  const a = h('a', { href: URL.createObjectURL(blob), download: 'hooke-prelab.csv' }); document.body.append(a); a.click(); a.remove();
  $('#copyfb').textContent = 'Saved hooke-prelab.csv. In Google Sheets: File → Import → Upload. In lab, replace the masses and positions with your own readings and everything else recalculates.';
});
save();
