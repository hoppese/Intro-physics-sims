// The note of a preset (docs/CONVENTIONS.md): it stands only while what it says is true. Changed bench: a plain line instead.
// Hidden values: no note, on screen or in the menu, because it would give the answer away.
const { Workbench, Panel, PRESETS, ok, done } = require('./load.js');
const app = (o) => ({ state: {}, big: false, detail: true, graphs: { canClose: () => false }, run: (fn) => fn, refresh() {}, setState() {}, setCanvas() {}, zoom() {}, ...o });
const same = (now, note, what) => ok(now === note || note.startsWith(now), what), gone = (now, note, what) => ok(!!now && now !== note && !note.startsWith(now), what);
for (const p of PRESETS) { const b = new Workbench(); b.view.resize(560, 400); b.loadPreset(p.key); b.select(null); const v = () => new Panel(app({ bench: b })).all(); ok(v().noticeText === p.note && v().noticeHead === 'Notice:', p.key + ': opened, its note');
  b.showValues(false); gone(v().noticeText, p.note, p.key + ': values hidden'); ok(v().presetItems.every((x) => !x.title), p.key + ': nor in the menu'); b.showValues(true);
  const m = b.scene.parts.find((x) => typeof x.x === 'number'); if (!m) continue; const x0 = m.x; b.select(m.id); b.edit(() => { m.x += 0.02; }); b.select(null); gone(v().noticeText, p.note, p.key + ': something moved'); ok(/Changed/.test(v().noticeHead), p.key + ': and it says so'); b.undo(); ok(v().noticeText === p.note, p.key + ': undone, the note is back'); }
done('t-note');
