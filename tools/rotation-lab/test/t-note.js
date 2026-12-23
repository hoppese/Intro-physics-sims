// The note of a preset (docs/CONVENTIONS.md): it stands only while what it says is true. Changed bench: a plain line instead.
// Hidden values: no note, on screen or in the menu, because it would give the answer away.
const { Lab, Panel, PRESETS, SCENE_KEYS, ok, done } = require('./load.js');
const app = (o) => ({ state: {}, big: false, detail: true, graphs: { canClose: () => false }, run: (fn) => fn, refresh() {}, setState() {}, setCanvas() {}, zoom() {}, ...o });
const same = (now, note, what) => ok(now === note || note.startsWith(now), what), gone = (now, note, what) => ok(!!now && now !== note && !note.startsWith(now), what);
for (const sc of SCENE_KEYS) for (const p of PRESETS[sc]) { const s = new Lab(); s.view.resize(560, 400); s.load(sc, p.key); const v = () => new Panel(app({ lab: s })).head(); s.hide(false); same(v().presetNote, p.note, p.key + ': opened, its note'); s.hide(true); gone(v().presetNote, p.note, p.key + ': values hidden'); ok(v().presetItems.every((x) => !x.title), p.key + ': nor in the menu'); }
done('note');
