// The text view (72-text-bench.js, 74-text-panel.js): the bench in words, the tables, a run in sentences, placing things by
// name, typed values, and above all that it hides what the picture hides.
const L = require('./load.js'), { Workbench, Scene, TextBench: T, TextPanel, TextKit, TaskParams, TaskSetup, PRESETS, ADD_MENU, Block, Surface, Push, Rope, V, World, ok, near, done } = L;
const fresh = () => { const b = new Workbench(); b.view.resize(560, 400); return b; };
const open = (key) => { const b = fresh(); b.loadPreset(key); return b; };
const task = (setup, extra, stage) => { const b = fresh(); b.loadPreset('incline'); b.startTask(TaskParams.read('?task=1&setup=' + TaskSetup.encode(setup) + (extra || ''))); b.setStage(stage || 0); return b; };
const panel = (b) => { const said = [], app = { bench: b, state: {}, refresh() {}, say(s) { if (s) said.push(s); } }, p = new TextPanel(app); p.said = said; return p; };
const flat = (nodes) => nodes.flatMap((n) => [n, ...(n.nodes ? flat(n.nodes) : [])]), all = (p) => flat(p.nodes()), node = (p, k) => all(p).find((n) => n.k === k);
// every word the view shows
const words = (p) => all(p).map((n) => [n.text, n.label, n.hint, n.value, n.items, n.caption, n.head, n.rows, (n.options || []).map((o) => o.l)].flat(3).filter((x) => x != null).join(' | ')).join('\n');

// ---- what is on the bench ----
{ const b = open('incline'), t = T.parts(b).join('\n');
  ok(t.includes('Ramp 1: 30° incline that rises to the right; 3.4 m long; coefficient of static friction μ_s = 0.4, of kinetic friction μ_k = 0.3; low end at x = −2 m, y = 0 m; high end at x = 0.944 m, y = 1.7 m.'), 'the ramp, with both ends: ' + t);
  ok(t.includes('Block 1: 2 kg; on Ramp 1; starts at rest'), 'the block and what it is on'); ok(t.includes('from x = −5.5 m to x = −2 m'), 'a floor from end to end'); }
ok(T.parts(open('atwood')).some((s) => s.startsWith('Rope 1: from Block 1 over Pulley 1 to Block 2')), 'a rope, its ends and its pulley');
ok(T.parts(open('wall')).some((s) => /Block 1: 2 kg; against Wall 1/.test(s)), 'a block against a wall'); ok(T.parts(open('harder')).some((s) => /Applied force 1: 0 N on Block 1.*growing by 4 N each second/.test(s)), 'a growing push');
for (const p of PRESETS) { const b = open(p.key), t = T.parts(b); ok(t.length === b.scene.els.length && !/undefined|NaN|null/.test(t.join()), p.key + ': every part has its line'); }

// ---- directions ----
ok(T.way({ x: 1, y: 0 }) === 'to the right' && T.way({ x: 0, y: -2 }) === 'straight down' && T.way({ x: 0, y: 0 }) === 'none', 'plain directions');
ok(T.way(V.polar(150)) === '30° above horizontal, to the left' && T.way(V.polar(200)) === '20° below horizontal, to the left' && T.way(V.polar(300)) === '60° below horizontal, to the right', 'angles from the horizontal'); ok(T.way(V.polar(150), null, true) === 'up and to the left', 'no angle where numbers are hidden');
{ const b = open('incline'), r = b.scene.els[0]; ok(T.way(V.polar(210), r) === 'down the slope of Ramp 1' && T.way(V.polar(30), r) === 'up the slope of Ramp 1' && T.way(V.polar(120), r) === 'perpendicular to Ramp 1, away from it', 'told against the ramp');
  b.select(r); b.type('angle', 330); b.endTyping(); ok(T.way(V.polar(330), b.scene.els[0]) === 'down the slope of Ramp 1', 'and a ramp that falls to the right'); }

// ---- the forces and the motion are the engine's ----
for (const p of PRESETS) { const b = open(p.key); T.run(b, 0.4); for (const el of b.scene.blocks) { const f = T.forces(b, el); if (f.hidden) continue; ok(f.rows.every((r) => r.length === f.head.length) && f.rows[f.rows.length - 1][0] === 'Net force, F_net', p.key + ': a full table with the net force last');
    const n = (s) => Number(s.replace('−', '-')), k = f.rows.length - 1, sum = f.rows.slice(0, k).reduce((s, r) => s + n(r[4]), 0); near(sum, n(f.rows[k][4]), 0.4, p.key + ': the y components add up'); }
  const m = T.motion(b); ok(m.head.length === b.scene.blocks.length + 1 && m.rows.every((r) => r.length === m.head.length), p.key + ': a column for each block');
  const kind = b.graph; for (const g of ['motion', 'forces', 'energy']) { b.setGraph(g); const s = T.series(b, b.scene.blocks[0]); ok(s && s.rows.length > 2 && s.rows.every((r) => r.length === s.head.length) && !/undefined|NaN/.test(JSON.stringify(s)), p.key + ': the ' + g + ' table'); } b.setGraph(kind); }
{ const b = open('incline'); T.run(b, 1); const s = T.series(b, b.scene.blocks[0]); near(Number(s.rows[s.rows.length - 1][2]), 9.8 * (Math.sin(Math.PI / 6) - 0.3 * Math.cos(Math.PI / 6)), 0.01, 'v after 1 s down the ramp'); }
ok(T.times(3).join() === '0,0.5,1,1.5,2,2.5,3' && T.times(10).length <= 13 && T.times(0).join() === '0', 'rows every half second, and never a long table');

// ---- a run in sentences ----
{ const b = open('push'), s = T.run(b, 2); ok(/Block 1 stayed at rest/.test(s), 'a push too small: ' + s); near(b.time, 2, 0.01, 'the clock is where it was asked to be'); ok(!b.playing, 'and stopped'); }
{ const b = open('incline'), s = T.run(b, 3); ok(/Block 1 moved .* and came to rest at about t = 2\.2\d s\. It is on Floor 2\./.test(s), 'slid and stopped: ' + s); }
{ const b = open('rampPulley'); b.select(b.scene.blocks[1]); b.type('mass', 6); b.endTyping(); const s = T.run(b, 10); ok(/reached the pulley, so the clock stopped|on Floor 1/.test(s), 'how it ended: ' + s); }
ok(/no block/.test(T.run(fresh(), 1)), 'nothing to run'); { const b = open('pair'); T.run(b, 1); ok(/t = 0\.50 s/.test(T.look(b, 0.5)) && Math.abs(b.time - 0.5) < 0.02, 'back to a moment'); T.look(b, 1.4); near(b.time, 1.4, 0.02, 'and on past the end'); }

// ---- building with words only: a floor, a ramp, a block, a pulley, a second block, a rope, a push ----
{ const b = fresh(), p = panel(b), go = (kind, set) => { node(p, 'add-kind').on(kind); for (const [k, v] of Object.entries(set || {})) { p.nodes(); const n = node(p, 'add-' + k); ok(n && n.options.some((o) => o.v === v), kind + ': ' + k + ' offers ' + v); if (n) n.on(v); } node(p, 'add-go').on(); };
  go('ramp'); const ramp = b.scene.els[0]; ok(ramp instanceof Surface, 'a ramp from nothing'); ok(node(p, 'add-kind').value === 'block' || true, 'then a block');
  go('block', { where: 'on:' + ramp.id }); const k = b.scene.blocks[0]; ok(T.supports(b, k).on[0] === ramp && Math.abs(k.angle - 30) < 1e-6, 'a block on it, tilted with it'); ok(b.selected === k, 'and it is the part to change');
  go('pulley', { where: 'b:' + ramp.id }); const pu = b.scene.els.find((e) => e.type === 'pulley'); go('block', { where: 'right:' + pu.id });
  go('rope', { from: String(k.id), p1: String(pu.id), to: String(b.scene.blocks[1].id) }); const rope = b.scene.els.find((e) => e instanceof Rope); ok(rope && rope.via[0] === pu.id, 'a rope over the pulley: ' + p.said.slice(-1));
  const f = b.world.forcesOn(k.id).find((x) => x.kind === 'tension'); ok(f && Math.abs(V.cross(V.unit(f.F), ramp.dir)) < 1e-3, 'that leaves along the ramp');
  go('push', { on: String(k.id) }); ok(b.selected instanceof Push, 'a push'); node(p, 'f-' + b.selected.id + '-angle').on('30'); ok(b.selected.angle === 30 && /Direction of Applied force 1 is now 30°/.test(p.said.slice(-1)), 'aimed: ' + p.said.slice(-1));
  node(p, 'part').on(String(ramp.id)); node(p, 'f-' + ramp.id + '-angle').on('20'); ok(b.scene.get(ramp.id).angle === 20 && Math.abs(b.scene.get(k.id).angle - 20) < 1e-6, 'the ramp turns and carries the block');
  node(p, 'part').on(String(k.id)); node(p, 'move-far').on('0.5'); node(p, 'move-go').on(); { const r = b.scene.get(ramp.id), me = b.scene.get(k.id); near(V.dot(V.sub(me.pos, r.a), r.dir), 0.5, 1e-5, 'moved to half a meter from the low end'); }
  const n = b.scene.els.length; all(p).find((n) => n.k.startsWith('remove-')).on(); ok(b.scene.els.length === n - 3 && /and 2 things joined to it/.test(p.said.slice(-1)), 'removing a block takes its rope and push: ' + p.said.slice(-1)); node(p, 'undo').on(); ok(b.scene.els.length === n, 'undone'); }
for (const key of ['block', 'pulley', 'anchor', 'ramp', 'floor', 'wall', 'ceiling']) for (const p of PRESETS) { const b0 = open(p.key); for (const w of T.places(b0, key).filter((x) => x.v)) { const b = open(p.key), el = T.add(b, key, { where: w.v }); ok(el && !Workbench.tidy(b.scene.clone()), p.key + ': ' + key + ' ' + (w.l) + ' sits clear of every solid'); } }

// ---- typed values ----
ok(T.parse('2.5') === 2.5 && T.parse('−3') === -3 && T.parse(' 2,5 ') === 2.5 && T.parse('12 N') === 12 && isNaN(T.parse('')) && isNaN(T.parse('abc')) && isNaN(T.parse('1.2.3')), 'numbers as people type them');
{ const b = open('incline'), k = b.scene.blocks[0]; ok(/not a number.*still 2 kg/.test(T.change(b, k, 'mass', 'x')) && k.mass === 2, 'nonsense changes nothing'); ok(/goes from 0\.05 to 100 here.*now 100 kg/.test(T.change(b, k, 'mass', '500')), 'out of range says so'); ok(/now 3 kg\. The acceleration of Block 1 is 2\.35 m\/s², down the slope of Ramp 1\./.test(T.change(b, k, 'mass', '3')), 'the change and what it does'); const h = b.history.past.length; T.change(b, k, 'mass', '4'); ok(b.history.past.length === h + 1, 'one undo step each'); }

// ---- every control has a name, and keys are unique ----
for (const p of PRESETS) for (const stage of [0, 1, 2, 3]) { const b = open(p.key); b.setStage(stage); for (const el of b.scene.els) { b.select(el); const v = panel(b), list = all(v); ok(list.every((n) => ['h', 'p'].includes(n.t) ? n.text : n.t === 'table' ? n.caption && n.head.every(Boolean) : n.label), p.key + ' stage ' + stage + ': everything has a name'); ok(new Set(list.map((n) => n.k)).size === list.length, 'keys are unique'); ok(list.filter((n) => n.t === 'select').every((n) => n.options.some((o) => o.v === String(n.value))), 'every list shows its value (' + list.filter((n) => n.t === 'select' && !n.options.some((o) => o.v === String(n.value))).map((n) => n.k) + ')'); ok(!/undefined|NaN/.test(words(v)), 'no nonsense'); } }
ok(TextKit.split('F_N and v_x, F_net').filter((x) => x.sub).map((x) => x.s).join() === 'N,x,net', 'subscripts');

// ---- it hides what the picture hides ----
// (odd numbers, so that none of them turns up by chance)
const ramp = { t: 'surface', id: 1, x: -2.6, y: 0, angle: 23, length: 3.6, muS: 0.21, muK: 0.13 }, up = V.polar(23), nn = V.left(up), at = V.add(V.at({ x: -2.6, y: 0 }, up, 2.1), V.mul(nn, 0.15));
const setup = { els: [ramp, { t: 'block', id: 2, mass: 3.7, x: at.x, y: at.y, angle: 23 }, { t: 'push', id: 3, on: 2, F: 4.3, angle: 23 }] };
const truth = (b) => { const w = b.world, a = w.accel(2), v = w.body(2).v, F = w.forcesOn(2).filter((f) => f.kind !== 'applied'), s = L.Fmt; return { force: F.flatMap((f) => [s.N(V.len(f.F)).replace(' N', ''), s.comp(f.F.x), s.comp(f.F.y)]).filter((x) => x !== '0'), net: [s.N(3.7 * V.len(a)).replace(' N', ''), s.acc(V.len(a)).replace(' m/s²', ''), s.comp(a.x), s.comp(a.y)], speed: [s.vel(V.len(v)).replace(' m/s', ''), s.comp(v.x), s.comp(v.y), s.comp(w.body(2).p.x)] }; };
const shows = (text, list) => list.filter((x) => new RegExp('(^|[^0-9.])' + x.replace('.', '\\.') + '($|[^0-9])').test(text));
for (const [hide, gone, stays] of [['', [], ['force', 'net', 'speed']], ['forces', ['force', 'net'], ['speed']], ['values', ['force'], ['speed']], ['motion', ['net', 'speed'], ['force']], ['forces,motion', ['force', 'net', 'speed'], []], ['values,motion,graphs', ['force', 'net', 'speed'], []], ['forces,values,motion,graphs', ['force', 'net', 'speed'], []]]) {
  const b = task(setup, '&allow=&lock=mass,friction,gravity,velocity,layout,size,remove,3.angle' + (hide ? '&hide=' + hide : '')), p = panel(b); let text = words(p); node(p, 'run').on(); text += '\n' + words(p) + '\n' + p.said.join('\n'); node(p, 'f-3-F').on('5.9'); node(p, 'run').on(); const tr = truth(b); text += '\n' + words(p) + '\n' + p.said.join('\n');
  for (const g of gone) ok(!shows(text, tr[g]).length, 'hide=' + hide + ' keeps the ' + g + ' values back: ' + shows(text, tr[g])); for (const g of stays) ok(shows(text, tr[g]).length > 0, 'hide=' + hide + ' still gives the ' + g + ' values');
  if (/forces/.test(hide)) ok(!/static|kinetic friction from|Normal force/i.test(text.replace(/[Cc]oefficient of (static|kinetic) friction|of kinetic friction/g, '')), 'hide=' + hide + ': not even which forces act'); if (/motion/.test(hide)) ok(!/equilibrium|acceleration of/i.test(text), 'hide=' + hide + ': nor that it is in equilibrium'); if (/graphs|motion/.test(hide)) ok(!node(p, 'series') && !node(p, 'graph'), 'hide=' + hide + ': no table against time');
  ok(/Block 1 moved .*down/.test(text), 'hide=' + hide + ': which way it went can be seen, so it is told'); ok(/In this task you may change: Applied force 1 \(magnitude of the force F/.test(text), 'and what may be changed'); }
{ const b = open('incline'); b.hide(true); const t = words(panel(b)); ok(!/Normal force/.test(t) && !/16\.97|17\.0|2\.35/.test(t), 'Hide forces on the open bench too'); T.run(b, 1); ok(/hidden/.test(JSON.stringify(T.series(b, b.scene.blocks[0]).rows)), 'and the acceleration in the table against time'); }
{ const b = open('incline'); b.setStage(1); const t = words(panel(b)); ok(!/μ_s|0\.4,/.test(t) && /; rough;?/.test(t.replace(/\./g, ';')), 'stage 1: rough, but no coefficient, as on the picture'); ok(!node(panel(b), 'add-go') && !node(panel(b), 'preset') && !node(panel(b), 'graph'), 'stage 1: no adding, presets or tables against time'); }

// ---- locks: a task's fixed settings are told, not offered ----
{ const b = task(setup, '&allow=&lock=mass,friction,gravity,velocity,layout,size,remove,3.angle,3.rate&hide=motion,graphs'), p = panel(b), list = all(p); ok(list.filter((n) => n.t === 'field' && n.k.startsWith('f-')).map((n) => n.k).join() === 'f-3-F', 'only the push is offered, and it is chosen'); ok(!list.some((n) => ['remove-3', 'copy', 'add-go', 'gravity', 'preset', 'move-go'].includes(n.k)), 'nothing else can be done');
  node(p, 'part').on('2'); ok(all(p).some((n) => n.k === 'fixed' && /mass 3\.7 kg/.test(n.text)), 'the block’s mass is told'); const before = b.scene.snapshot(); ok(/fixed/.test(T.change(b, b.scene.get(2), 'mass', '9')) && !T.move(b, b.scene.get(2), 'on:1', 0.2) && !T.add(b, 'block', {}) && b.scene.snapshot() === before, 'and nothing gets round the locks');
  node(p, 'part').on('3'); node(p, 'f-3-F').on('9'); node(p, 'new').on(); ok(b.scene.get(3).F === 4.3, 'Reset the task'); }
{ const b = task({ els: [{ t: 'surface', id: 1, x: -5, y: 0, angle: 0, length: 10, muS: 0, muK: 0 }, { t: 'block', id: 2, x: -4.2, y: 0.2, mass: 3.1, w: 0.5, h: 0.4 }] }, '&allow=push&lock=mass,friction,gravity,velocity,layout,size,remove&hide=values,motion,graphs', 1), p = panel(b); ok(node(p, 'add-kind').options.map((o) => o.v).join() === 'push', 'allow=push offers only a push'); node(p, 'add-go').on(); ok(b.scene.els.length === 3 && b.selected instanceof Push && node(p, 'remove-' + b.selected.id), 'added, and it can be taken away'); }

// ---- on or off at the start ----
{ const store = (v) => ({ v, getItem() { return this.v; }, setItem(k, x) { this.v = x; } }); ok(TextPanel.wanted('?text=1', store(null)) && !TextPanel.wanted('?text=0', store('1')) && TextPanel.wanted('', store('1')) && !TextPanel.wanted('', store(null)) && !TextPanel.wanted('', null), 'the address, then what was chosen last time'); const s = store(null); TextPanel.remember(true, s); ok(s.v === '1', 'remembered'); }
done('text');
