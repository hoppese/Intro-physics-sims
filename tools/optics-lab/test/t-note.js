// The note of a preset (docs/CONVENTIONS.md): it stands only while what it says is true. Changed bench: a plain line instead.
// Hidden values: no note, on screen or in the menu, because it would give the answer away.
const L = require('./load-modes.js'), { Lab, ModePanel, ok, done } = L;
const app = (o) => ({ state: {}, big: false, detail: true, graphs: { canClose: () => false }, run: (fn) => fn, refresh() {}, setState() {}, setCanvas() {}, zoom() {}, ...o });
const same = (now, note, what) => ok(now === note || note.startsWith(now), what), gone = (now, note, what) => ok(!!now && now !== note && !note.startsWith(now), what);
for (const mode of ['waves', 'pol', 'film']) { const lab = new Lab(); for (const p of lab.presetsOf(mode)) { lab.load(p.key); lab.values = true; const v = () => new ModePanel(app({ lab })).common(); ok(!lab.presetChanged && v().presetNote === p.note, p.key + ': opened, its note');
    lab.values = false; if (p.values !== false) gone(v().presetNote, p.note, p.key + ': values hidden'); lab.values = true;
    const bump = (o) => { for (const k of Object.keys(o)) { if (typeof o[k] === 'number' && k !== 'view' && o[k]) { o[k] *= 1.07; return true; } if (o[k] && typeof o[k] === 'object' && k !== 'view' && bump(o[k])) return true; } return false; };
    if (lab.edit((s) => bump(s[mode]))) { gone(v().presetNote, p.note, p.key + ': something changed'); ok(/\(changed\)/.test(v().presetName), p.key + ': and its name says so'); } else ok(false, p.key + ': a setting to change'); } }
done('t-note');
