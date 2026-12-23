// The note of a preset (docs/CONVENTIONS.md): it stands only while what it says is true. Changed bench: a plain line instead.
// Hidden values: no note, on screen or in the menu, because it would give the answer away.
const { Sim, Panel, PRESETS, ok, done } = require('./load.js');
const app = (o) => ({ state: {}, big: false, detail: true, graphs: { canClose: () => false }, run: (fn) => fn, refresh() {}, setState() {}, setCanvas() {}, zoom() {}, ...o });
const same = (now, note, what) => ok(now === note || note.startsWith(now), what), gone = (now, note, what) => ok(!!now && now !== note && !note.startsWith(now), what);
for (const [k, P] of Object.entries(PRESETS)) { const s = new Sim(); s.choose(k); s.hide(false); const v = () => new Panel(app({ sim: s })).tracks(), plain = Panel.plain(P.note); ok(v().trackNoteFull === plain, k + ': opened, its note');
  s.hide(true); ok(v().trackNote !== Panel.first(P.note) && v().trackNoteFull !== plain, k + ': energies hidden'); s.hide(false); const was = s.vals.y0; s.vals.y0 = 2; ok(v().trackNoteFull === plain, k + ': the zero of U_g moved: the motion, and the note, stand'); s.vals.y0 = was;
  for (const [what, fn] of [['a starting speed', () => { s.vals.v0 = 4; }], ['friction', () => { s.friction = !s.friction; }], ['another mass', () => { s.vals.m = 77; }], ['another start', () => { s.s0 += 1; }]]) { s.choose(k); fn(); ok(s.changed && v().trackNote !== Panel.first(P.note) && v().trackNoteFull !== plain, k + ': ' + what); } }
done('note');
