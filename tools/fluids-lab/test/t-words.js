// The text view and the picture's description (72-words.js, 09-text-pane.js): every part is there, what a task hides is
// not said, what it locks is not offered, and the controls do what the mouse does.
const L = require('./load.js'), { ok, near, done, Bench, PRESETS, Task, Words, TextPane, Panel, A11y } = L;
const appOf = (b) => { const said = []; const app = { bench: b, state: { text: true }, run: (f) => () => f(), refresh() {}, setState(o) { Object.assign(app.state, o); }, a11y: { say: (t) => said.push(t) }, said }; app.panel = new Panel(app); app.words = new Words(app); app.text = new TextPane(app, app.words); app.nodes = () => app.words.nodes(app.text); return app; };
const flat = (ns) => ns.flatMap((n) => (n.nodes ? [n, ...flat(n.nodes)] : [n]));
const textOf = (ns) => flat(ns).map((n) => [n.text, n.label, n.value, n.hint, n.caption, ...(n.items || []), ...(n.rows || []).flat(), ...(n.options || []).map((o) => o.l)].flat().filter((x) => x != null).join(' | ')).join('\n');
const find = (app, k) => flat(app.nodes()).find((n) => n.k === k);
const task = (o) => new Task({ on: true, lock: new Set(o.lock || []), hide: new Set(o.hide || []), show: new Set(), allow: o.allow ? new Set(o.allow) : null });

// every preset: all parts listed, each can be chosen, nothing unreadable
for (const p of PRESETS) { const b = new Bench(); b.loadPreset(p.key); const app = appOf(b);
  const ids = b.parts().map((x) => x.id); ok(ids.every((id) => app.words.ids().includes(id)), p.key + ': every part is in the list');
  for (const id of app.words.ids()) { find(app, 'part-' + id).on(); ok(b.selId === id, p.key + ': ' + id + ' can be chosen'); const t = textOf(app.nodes()) + app.words.describe();
    ok(!/undefined|NaN|\[object|\\|null/.test(t), p.key + '/' + id + ': readable (' + (t.match(/.{20}(undefined|NaN|\[object|\\|null).{10}/) || [''])[0] + ')'); ok(find(app, 'part-' + id).pressed === true, p.key + ': the chosen one says so');
    const ks = app.nodes().map((n) => n.k); ok(new Set(ks).size === ks.length, p.key + ': keys are unique'); } }

// what is hidden: for every preset, part and hide word, each number the panel turns into dots is said nowhere
const WORDS = ['values', 'forces', 'pressure', 'speed', 'depth', 'buoyant', 'scale', 'volume', 'range', 'fraction', 'theory', 'lift', 'level', 'size', 'flow'];
let seen = 0; for (const p of PRESETS) for (const w of WORDS) { const b = new Bench(); b.loadPreset(p.key); const app = appOf(b);
  for (const id of app.words.ids()) { b.select(id); b.task = Task.none(); const open = app.panel.readouts().readRows; b.task = task({ hide: [w], lock: ['density', 'size', 'fill', 'flow', 'shape', 'pressure', 'temperature', 'volume', 'wind', 'liquid', 'gravity', 'move'] }); const now = app.panel.readouts().readRows, t = textOf(app.nodes()) + app.words.describe();
    open.forEach((r, i) => { if (now[i] && now[i].val === '•••' && r.val !== '•••' && !now.some((q) => parseFloat(q.val) === parseFloat(r.val) || q.what.includes(r.val))) { seen++; const v = A11y.words(r.val), at = t.indexOf(v); ok(at < 0 || /[\d.]/.test(t[at - 1] || '') || /^(0|1000|9\.80?) /.test(v), p.key + '/' + id + ' hide=' + w + ': ' + v + ' is not said (' + t.slice(Math.max(0, at - 40), at + 30) + ')'); } }); } }
ok(seen > 200, 'the hidden numbers were really looked for (' + seen + ')');

// what is locked: not offered, and its value not said
{ const b = new Bench(); b.load({ scene: 'float', float: { blocks: [{ id: 'b1', mat: 'custom', rho: 637, w: 0.12, h: 0.09, d: 0.1, x: 0.3, y: null }] } }); b.task = task({ lock: ['density', 'move', 'liquid', 'add', 'run'], hide: ['fraction', 'values'] }); const app = appOf(b); b.select('b1');
  const t = textOf(app.nodes()); ok(!/637/.test(t), 'a locked density is not said'); ok(!find(app, 'letgo') && !find(app, 'liquid') && !find(app, 'adds') && !find(app, 'remove') && !find(app, 'run'), 'no block to place, no liquid, no adding, no removing, no clock');
  ok(/floating/.test(t), 'that it floats is seen in the picture, so it is said'); ok(/Width/.test(t), 'the width is free, so it is there'); b.task = task({ lock: ['b1'] }); ok(find(app, 'fixed') && !flat(app.nodes()).some((n) => n.k === 'f0'), 'a part locked whole has no settings'); }

{ const b = new Bench(); b.load({ scene: 'float', float: { blocks: [{ id: 'b1', mat: 'pine', x: 0.3, y: null }] } }); b.select('b1'); b.task = task({ hide: ['fraction'] }); const app = appOf(b); ok(find(app, 'py-b1').value === '', 'how high it floats is not in the box when the fraction is hidden'); find(app, 'letgo').on(); ok(!b.playing && /^Give/.test(app.said[0]), 'and is asked for, not said'); }
// a block placed and let go is the mouse's drag
{ const b = new Bench(); b.load({ scene: 'float', float: { blocks: [{ id: 'b1', mat: 'pine', x: 0.3, y: null }] } }); const app = appOf(b); b.select('b1');
  find(app, 'px-b1').on('45'); find(app, 'py-b1').on('2 cm'); find(app, 'letgo').on(); near(b.sub.blocks[0].x, 0.45, 1e-9, 'placed across'); near(b.sub.blocks[0].y, 0.02, 1e-9, 'and at its depth'); ok(b.playing, 'let go: it moves'); ok(/45\.0 centimeters|Let go/.test(app.said.join()), 'and it is said: ' + app.said);
  for (let i = 0; i < 4000 && b.playing; i++) b.tick(1 / 60); ok(/floating/.test(app.words.line(app.words.part('b1'))), 'it settles floating'); ok(/50.0 percent/.test(textOf(app.nodes())), 'half of a pine block is under'); }
// fields: one number, clamped with a word about it; nonsense changes nothing
{ const b = new Bench(); b.load({ scene: 'float', float: { blocks: [{ id: 'b1', mat: 'pine', x: 0.3, y: null }] } }); const app = appOf(b); b.select('b1'); const f = find(app, 'f0'); f.on('850'); near(b.sub.blocks[0].rho, 850, 1e-9, 'density typed'); find(app, 'f0').on('abc'); near(b.sub.blocks[0].rho, 850, 1e-9, 'not a number: nothing changes'); find(app, 'f0').on('50'); near(b.sub.blocks[0].rho, 100, 1e-9, 'clamped'); ok(/least/.test(app.said[app.said.length - 1]), 'and said'); }
// a probe into a vessel
{ const b = new Bench(); b.loadPreset('shapes'); const app = appOf(b), q = b.sub.probes[0]; b.select(q.id); const s = find(app, 'spot-' + q.id); ok(!!s && s.options.length >= b.sub.vessels.length, 'a list of vessels'); const last = s.options[s.options.length - 1]; s.on(last.v); ok(app.words.spotOf(q) === last.v, 'the probe is in the one chosen'); }
ok(TextPane.wanted('?text=1', () => null) && !TextPane.wanted('?text=0', () => ({ getItem: () => '1' })) && TextPane.wanted('', () => ({ getItem: () => '1' })) && !TextPane.wanted('', () => { throw new Error('no storage'); }), 'open at the start: the address, else what was chosen');
ok(TextPane.num('−3.5') === -3.5 && TextPane.num('1,200 kg') === 1200 && isNaN(TextPane.num('abc')) && isNaN(TextPane.num('')), 'typed numbers');
done('t-words');
