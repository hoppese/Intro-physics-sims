// prelabs/hooke/lab.js: the Hooke's-law pre-lab (before Lab 4). Each student gets their own spring (seeded from their
// Moodle id). Force, the thing they control, goes on the horizontal axis: LINEST(stretch, force) gives the slope
// 1/k, so k = 1/slope and its uncertainty is propagated. The spreadsheet steps are checked by running the student's own
// formulas on two other data sets too: typed-in numbers, a missing $ or a hard-coded 9.81 then give wrong answers.
import { Sheet, linest, Err } from '../engine/sheet.js';
import { seeded } from '../engine/scorm.js';

export const TITLE = 'Pre-lab 4: Hooke’s law and LINEST';
export const MASSES = [0, 50, 100, 150, 200, 250, 300];          // grams
const ROW0 = 3, N = MASSES.length;                               // data in rows 4..10 (0-based 3..9)
const G = 'B1';                                                  // g lives in B1

export function makeData(seedText, g = 9.81) {
  const rnd = seeded(seedText);
  const k = 15 + 20 * rnd(), x0 = 12 + 6 * rnd();
  const noise = () => (rnd() + rnd() + rnd() - 1.5) * 0.25;       // about ±0.15 cm
  const pos = MASSES.map((m) => Math.round((x0 + (m / 1000) * g / k * 100 + (m ? noise() : 0)) * 10) / 10);
  return { k, x0, g, pos };
}
export function variants(d, seedText) { return [d, makeData(seedText + '/check', 9.81), { ...d, g: 9.80 }]; }

export const LAYOUT = {
  given: { A1: 'g (m/s²)', A3: 'Mass (g)', B3: 'Position (cm)', C3: 'Stretch (cm)', D3: 'Stretch (m)', E3: 'Force (N)',
    G3: 'LINEST', H3: 'slope', I3: 'intercept', G4: 'value', G5: 'uncertainty', G6: 'R² | s_y', G7: '(ignore)', G8: '(ignore)',
    G10: 'k (N/m)', G11: 'relative uncertainty in slope', G12: 'uncertainty in k (N/m)', G13: 'stretch for 500 g (cm)' },
  editable: ['C4:E10', 'H4:I8', 'H10:H13', 'A12:E24', 'F1:F24', 'C1:I2', 'G14:I24'],
};
export function buildSheet(d, studentCells = {}) {
  const s = new Sheet(24, 9);
  for (const [a, t] of Object.entries(LAYOUT.given)) s.setA(a, t);
  s.setA(G, String(d.g));
  MASSES.forEach((m, i) => { s.set(ROW0 + i, 0, String(m)); s.set(ROW0 + i, 1, d.pos[i].toFixed(1)); });
  for (const k of s.cells.keys()) s.locked.add(k);
  for (const [a, t] of Object.entries(studentCells)) { const m = /^([A-Z]+)(\d+)$/.exec(a); if (!m) continue; const key = s.key(+m[2] - 1, m[1].charCodeAt(0) - 65); if (!s.locked.has(key)) s.setA(a, t); }
  return s;
}

// ---------------------------------------------------------------- what each cell should be, for a data set
function expected(d) {
  const stretchCm = d.pos.map((p) => p - d.pos[0]), stretchM = stretchCm.map((v) => v / 100);
  const force = MASSES.map((m) => (m / 1000) * d.g);
  const fits = [linest(stretchM, force, true, true), linest(stretchM.slice(1), force.slice(1), true, true)];
  return { stretchCm, stretchM, force, fits };
}
const near = (a, b, rel = 1e-6) => typeof a === 'number' && Math.abs(a - b) <= rel * Math.max(1e-9, Math.abs(b)) + 1e-12;
const col = (s, c) => Array.from({ length: N }, (_, i) => s.value(ROW0 + i, c));
const formulas = (s, c) => Array.from({ length: N }, (_, i) => s.isFormula(ROW0 + i, c));
const v = (s, a) => s.valueA(a);
function overVariants(student, d, seedText, test) {
  const sets = variants(d, seedText);
  for (let i = 0; i < sets.length; i++) { const why = test(buildSheet(sets[i], student), expected(sets[i]), i); if (why) return { ok: false, why }; }
  return { ok: true, why: '' };
}
function columnTask(c, letter, name, key, typedHint) {
  return (student, d, seedText) => overVariants(student, d, seedText, (s, e, i) => {
    if (formulas(s, c).some((f) => !f)) return `Every cell from ${letter}4 to ${letter}10 needs a formula (starting with =).`;
    const vals = col(s, c), er = vals.find((x) => x instanceof Err);
    if (er) return `One of the ${name} cells shows ${er.code}${er.why ? ': ' + er.why : ''}`;
    if (vals.every((x, j) => near(x, e[key][j]))) return '';
    return i === 0 ? `The ${name} values are not right yet. Check the formula in ${letter}4, then fill it down.` : typedHint;
  });
}
const fitOf = (s, e) => e.fits.find((f) => near(v(s, 'H4'), f[0][0])) || null;

export const QUESTIONS = [
  { id: 'q1', text: 'A 100 g mass stretches a spring by 4.0 cm. How far does a 300 g mass stretch the same spring?',
    options: ['4.0 cm', '8.0 cm', '12 cm', '36 cm', 'There is not enough information'], answer: 2,
    why: 'The stretch is proportional to the force. Three times the mass is three times the force, so three times the stretch: the stretch ratio equals the mass ratio, 3, so 3 × 4.0 cm = 12 cm.' },
  { id: 'q2', text: 'In the lab you read where the spring’s end sits on a ruler. If you graph that ruler reading (instead of the stretch) against the force, what changes?',
    options: ['The slope changes', 'The line moves up; the slope stays the same', 'The line becomes a curve', 'Nothing changes'], answer: 1,
    why: 'The ruler reading is the stretch plus a constant (the reading with nothing hanging). Adding the same amount to every point moves the line up without changing its slope, so k comes out the same either way. That is why the stretch column subtracts the first reading from every row.' },
  { id: 'q3', text: 'Spring P has a larger spring constant k than spring Q. You hang the same mass on each. Which stretches more?',
    options: ['P', 'Q', 'They stretch the same', 'It depends on the mass'], answer: 1,
    why: 'k is the force needed per meter of stretch. A larger k is a stiffer spring: for the same force it stretches less. Q stretches more.' },
];

export const TASKS = [
  { id: 't1', title: 'Stretch in centimeters', pts: 2,
    ask: 'In C4 to C10, work out how far the spring has stretched: each position minus the position with no mass (B4). Type the formula in C4, then fill it down (drag the small square at the corner of C4 down to C10). The first reading must stay fixed as you fill: make it $B$4 (press F4 while the cursor is on it).',
    check: columnTask(2, 'C', 'stretch', 'stretchCm', 'Your formulas give the right numbers for your data but not for other data. Did you type numbers instead of pointing at the cells? Does every row subtract the same first reading, $B$4?') },
  { id: 't2', title: 'Stretch in meters', pts: 2,
    ask: 'In D4 to D10, turn each stretch into meters, using the cell next to it in column C.',
    check: columnTask(3, 'D', 'meters', 'stretchM', 'Use the stretch cell next to it (column C), not a typed number.') },
  { id: 't3', title: 'Force', pts: 2,
    ask: 'In E4 to E10, work out the weight hanging on the spring, F = mg, in newtons. Turn grams into kilograms in the formula, and use g from B1 (as $B$1) rather than typing 9.81.',
    check: columnTask(4, 'E', 'force', 'force', 'Your force formulas don’t follow the data. Use the mass in column A and g from $B$1, not typed numbers.') },
  { id: 't4', title: 'Fit a line with LINEST', pts: 2,
    ask: 'The force is what you choose (the independent variable), so it goes on the horizontal axis, and the stretch on the vertical. In H4 fit stretch in meters (y, column D) against force (x, column E), with the uncertainties: start typing =LINEST, press Tab to take the suggestion, select D4:D10, type a comma, select E4:E10, then , TRUE, TRUE. The answer fills H4:I8: the slope is in H4 and its uncertainty is just below it, in H5.',
    check: (student, d, seedText) => overVariants(student, d, seedText, (s, e, i) => {
      if (!s.isFormula(3, 7)) return 'Put a LINEST formula in H4.';
      const m = v(s, 'H4'), se = v(s, 'H5');
      if (m instanceof Err) return `H4 shows ${m.code}${m.why ? ': ' + m.why : ''}`;
      const fit = fitOf(s, e);
      if (!fit) {
        if (e.fits.some((f) => near(m, 1 / f[0][0], 0.02))) return 'Your slope is the other way up: LINEST takes the y values first (the stretch in m, column D), then the x values (the force, column E).';
        return i === 0 ? 'The slope in H4 is not the slope of stretch (m) against force. Check the two ranges.' : 'Your LINEST does not follow the data: use ranges of cells, not typed numbers.';
      }
      if (se === null || !near(se, fit[1][0])) return 'H5 should hold the slope’s uncertainty: end LINEST with TRUE, TRUE.';
      return '';
    }) },
  { id: 't5', title: 'From the slope to k, and a prediction', pts: 2,
    ask: 'The slope is stretch per newton, so k is 1 over the slope. In H10 work out k from H4. In H11 work out the relative uncertainty in the slope: its uncertainty over its value, =H5/H4 (0.012 means 1.2%). Taking an inverse does not change the relative uncertainty, so k has the same one: in H12 work out the uncertainty in k, =H10*H11. In H13 predict the stretch, in cm, for a 500 g mass, using $B$1 and your k.',
    check: (student, d, seedText) => overVariants(student, d, seedText, (s, e) => {
      const fit = fitOf(s, e) || e.fits[0], slope = fit[0][0], k = 1 / slope, rel = fit[1][0] / slope, uk = k * rel;
      if (!s.isFormula(9, 7) || !near(v(s, 'H10'), k)) return near(v(s, 'H10'), slope) ? 'H10 is the slope itself; k is 1 divided by the slope.' : 'H10 should be a formula that gives k = 1 / slope (the slope is in H4).';
      if (!s.isFormula(10, 7) || !near(v(s, 'H11'), rel)) return near(v(s, 'H11'), rel * 100) ? 'H11: leave it as a fraction (0.012, not 1.2), so that you can multiply by it.' : 'H11: the relative uncertainty in the slope is its uncertainty over its value: =H5/H4.';
      if (!s.isFormula(11, 7) || !near(v(s, 'H12'), uk)) return 'H12: k has the same relative uncertainty as the slope, so its uncertainty is k times that: =H10*H11.';
      if (!s.isFormula(12, 7)) return 'H13 needs a formula.';
      const F = 0.5 * e.force[1] / (MASSES[1] / 1000);
      const ok = [F / k * 100, (slope * F + fit[0][1]) * 100];
      if (ok.some((w) => near(v(s, 'H13'), w))) return '';
      if (ok.some((w) => near(v(s, 'H13'), w / 100))) return 'That is the stretch in meters: H13 asks for centimeters.';
      return 'H13: the stretch is the force for 0.500 kg divided by k (or use the slope and intercept of your line). Use $B$1 for g.';
    }) },
];

export const REPORT = { id: 'r1', title: 'Report your spring constant', pts: 2,
  ask: 'Write k the way it goes in a lab report: best value ± uncertainty, with the unit. Round the uncertainty to one significant figure (two if its first digit is 1), then round k to the same decimal place. For example, 23.4567 ± 0.2843 N/m is reported as 23.5 ± 0.3 N/m.' };
const decimals = (t) => (String(t).split('.')[1] || '').length;
export function checkReport(ans, student, d) {
  const s = buildSheet(d, student), k = v(s, 'H10'), uk = v(s, 'H12');
  if (typeof k !== 'number' || typeof uk !== 'number') return { ok: false, why: 'Finish step 5 first (k in H10 and its uncertainty in H12).' };
  const kt = String(ans.k ?? '').trim(), ut = String(ans.u ?? '').trim();
  if (!isFinite(+kt) || !isFinite(+ut) || kt === '' || ut === '') return { ok: false, why: 'Type a number in each box.' };
  const sig = (x, n) => +x.toPrecision(n), first = +uk.toExponential(0)[0];
  const okU = [sig(uk, 1), sig(uk, 2)].some((w) => Math.abs(+ut - w) < 1e-9 * Math.max(1, w)) && (first === 1 || Math.abs(+ut - sig(uk, 1)) < 1e-9 * Math.max(1, uk));
  if (!okU) return { ok: false, why: `Round your uncertainty (H12) to one significant figure${first === 1 ? ' or two, since it starts with a 1' : ''}.` };
  const dp = decimals(ut);
  if (decimals(kt) !== dp || Math.abs(+kt - +k.toFixed(dp)) > 1e-9 * Math.max(1, k)) return { ok: false, why: `Round k (H10) to the same decimal place as the uncertainty: ${dp} decimal place${dp === 1 ? '' : 's'}.` };
  if (ans.unit !== 'N/m') return { ok: false, why: 'Check the unit: k is force per stretch.' };
  return { ok: true, why: '' };
}
export const MAX = QUESTIONS.length + TASKS.reduce((a, t) => a + t.pts, 0) + REPORT.pts;

/** Saved progress must fit SCORM 1.2's 4096 characters. Normally it does (about 1500 for a finished sheet); if a
 *  student has filled the scratch areas too, the scratch cells are left out of what is saved (their marks are kept,
 *  and the checked steps only use the cells in CORE), longest first, until it fits. */
export const CORE = ['C4:E10', 'H4:I8', 'H10:H13'];
export function fitHooke(state, max = 4095) {
  const out = JSON.parse(JSON.stringify(state)), len = () => JSON.stringify(out).length;
  const inCore = (a) => { const p = parseAddrSimple(a); return p && CORE.some((rg) => { const [x, y] = rg.split(':').map(parseAddrSimple); return p.r >= x.r && p.r <= y.r && p.c >= x.c && p.c <= y.c; }); };
  const scratch = Object.keys(out.cells || {}).filter((a) => !inCore(a)).sort((a, b) => String(out.cells[b]).length - String(out.cells[a]).length);
  for (const a of scratch) { if (len() <= max) break; delete out.cells[a]; }
  if (len() > max && out.r) delete out.r.why;
  return out;
}
function parseAddrSimple(a) { const m = /^([A-Z])(\d+)$/.exec(String(a)); return m ? { c: m[1].charCodeAt(0) - 65, r: +m[2] - 1 } : null; }
