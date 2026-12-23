// The note of a preset (docs/CONVENTIONS.md): it stands only while what it says is true. Changed bench: a plain line instead.
// Hidden values: no note, on screen or in the menu, because it would give the answer away.
const { Bench, Panel, PRESETS, ok, done } = require('./load.js');
const app = (o) => ({ state: {}, big: false, detail: true, graphs: { canClose: () => false }, run: (fn) => fn, refresh() {}, setState() {}, setCanvas() {}, zoom() {}, ...o });
const same = (now, note, what) => ok(now === note || note.startsWith(now), what), gone = (now, note, what) => ok(!!now && now !== note && !note.startsWith(now), what);
for (const p of PRESETS) { const b = new Bench(); b.view.resize(560, 400); b.loadPreset(p.key); const nav = () => new Panel(app({ bench: b })).all(); same(nav().presetNote, p.note, p.key + ': opened, its note');
  b.values = false; gone(nav().presetNote, p.note, p.key + ': values hidden'); ok(nav().presetItems.every((x) => !x.title), p.key + ': nor in the menu'); b.values = true;
  if (p.setup.scene === 'gas') continue; b.setLiquid(b.env.liquid === 'mercury' ? 'water' : 'mercury'); if (b.changed().count) gone(nav().presetNote, p.note, p.key + ': another liquid'); b.restart(); same(nav().presetNote, p.note, p.key + ': Start over brings it back'); }
done('note');
