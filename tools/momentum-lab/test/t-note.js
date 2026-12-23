// The note of a preset (docs/CONVENTIONS.md): it stands only while what it says is true. Changed bench: a plain line instead.
// Hidden values: no note, on screen or in the menu, because it would give the answer away.
const { Lab, Panel, PRESETS, ok, done } = require('./load.js');
const app = (o) => ({ state: {}, big: false, detail: true, graphs: { canClose: () => false }, run: (fn) => fn, refresh() {}, setState() {}, setCanvas() {}, zoom() {}, ...o });
const same = (now, note, what) => ok(now === note || note.startsWith(now), what), gone = (now, note, what) => ok(!!now && now !== note && !note.startsWith(now), what);
for (const mode of Object.keys(PRESETS)) for (const p of PRESETS[mode]) { const s = new Lab(); s.load(mode, p.key); const v = () => new Panel(app({ lab: s })).worlds(); s.hide(false); same(v().presetNote, p.note, p.key + ': opened, its note'); s.hide(true); gone(v().presetNote, p.note, p.key + ': values hidden'); ok(v().presetItems.every((x) => !x.title), p.key + ': nor in the menu'); s.hide(false);
  s.setField('A', 'm', String((s.body('A').m || 1) * 1.7)); if (s.setup.edited) gone(v().presetNote, p.note, p.key + ': another mass'); }
done('note');
