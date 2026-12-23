// A loop given a speed v: its EMF at this instant against −N ΔΦ/Δt (the flux of the shifted loop) and against BLv by hand, the
// direction of the induced current against Lenz's law, and what the panel and a task see of it.
const L = require('./load.js'), { Workbench, Scene, Field, Loop, Panel, Task, Summary, Renderer, V, ok, near, rel, done } = L;
const cm = 0.01, BOX = { k: 'uniform', id: 'B0', B: 0.08, tilt: -90, region: 1, x: 0, y: 0, w: 12 * cm, h: 12 * cm };
const open = (parts) => { const b = new Workbench(); b.view.resize(588, 420); b.replace(Scene.from({ v: 1, parts })); return b; }, emf = (b) => b.forces().loops[0].emf;
const loop = (o) => ({ k: 'loop', id: 'L1', x: 0, y: 0, tilt: 90, R: 3 * cm, N: 1, I: 0, v: 0.5, vang: 0, ...o });
// square loop, one side in the field: ε = N B (2R) v
for (const [side, x, way] of [['in', -7, 1], ['out', 7, -1]]) for (const s of [1, -1]) for (const N of [1, 25]) { const b = open([{ ...BOX, tilt: -90 * s }, loop({ shape: 'square', x: x * cm, N })]), e = emf(b); rel(Math.abs(e), N * 0.08 * 0.06 * 0.5, 1e-9, 'square loop going ' + side + ': NBLv');
  ok(Math.sign(e) === way * s, 'Lenz: B ' + (s > 0 ? 'into' : 'out of') + ' the page, going ' + side + ': ' + (way * s > 0 ? 'counterclockwise' : 'clockwise')); ok(Renderer.emfWay(b.scene.get('L1'), e) === (way * s > 0 ? 'counterclockwise' : 'clockwise'), 'and in words');
  const f = open([{ ...BOX, tilt: -90 * s }, loop({ shape: 'square', x: x * cm, N, tilt: -90 })]); near(emf(f), -e, 1e-12, 'the other axis: the opposite sign'); ok(Renderer.emfWay(f.scene.get('L1'), emf(f)) === Renderer.emfWay(b.scene.get('L1'), e), 'but the same way round'); }
// against −N ΔΦ/Δt, where the field is smooth (a wire beside the loop, a magnet, a tilted loop)
{ const flux = (b, dt) => { const lp = b.scene.get('L1'), q = Object.create(lp); const d = V.mul(lp.vel, dt); Object.defineProperty(q, 'pos', { value: V.add(lp.pos, d) }); return b.field.flux(q); }, dt = 1e-5;
  for (const [src, o, what] of [[{ k: 'wire', id: 'w1', x: 0, y: 0, tilt: 0, ang: 90, I: 20 }, { x: 0.08, vang: 0 }, 'moving away from a wire'], [{ k: 'wire', id: 'w1', x: 0, y: 0, tilt: 0, ang: 90, I: 20 }, { x: 0.08, vang: 180, N: 40 }, 'moving toward a wire'],
    [{ k: 'magnet', id: 'mag1', x: 0, y: 0, ang: 0 }, { x: 0.09, tilt: 0, ang: 0, vang: 180 }, 'coming up to a magnet, face on'], [{ k: 'magnet', id: 'mag1', x: 0, y: 0, ang: 0 }, { x: 0.08, y: 0.03, tilt: 30, ang: 20, vang: 100 }, 'tilted, past a magnet']])
    { const b = open([src, loop(o)]), lp = b.scene.get('L1'); rel(emf(b), -lp.N * (flux(b, dt) - flux(b, -dt)) / (2 * dt), 2e-4, what + ': ε = −N ΔΦ/Δt'); } }
// all of it in the field, none of it, along the edge, at rest
for (const [o, what] of [[{ x: 0 }, 'all inside'], [{ x: 0.2 }, 'all outside'], [{ x: 0.06, vang: 90 }, 'sliding along the edge'], [{ x: 0.06, v: 0 }, 'at rest']]) ok(emf(open([BOX, loop(o)])) === 0, what + ': no EMF');
for (const x of [4, 5, 6, 7, 8]) rel(Math.abs(emf(open([BOX, loop({ x: x * cm })]))), 0.08 * 2 * Math.sqrt(9 - (6 - x) ** 2) * cm * 0.5, 6e-3, 'a circle leaving at x = ' + x + ' cm: B times the chord times v');
// ---- the panel and the task ----
const card = (b) => new Panel({ bench: b, state: {}, run: (f) => f, refresh() {}, setState() {}, setCanvas() {}, typeField() {}, endField() {} }).all();
{ const plain = { k: 'loop', id: 'L1', x: 0.05, y: 0, tilt: 90, R: 0.03, N: 1, I: 0 }, b = open([BOX, plain]); ok(!('v' in b.scene.toJSON().parts[1]), 'a loop at rest stores no speed: old links read and write the same'); b.select('L1'); ok(!card(b).readRows.some((r) => /varepsilon/.test(r.tex)), 'and says nothing of an EMF'); ok(!('emf' in Summary.state(b).derived.forces.loops.L1), 'nor does its summary');
  b.type('v', '40'); b.type('vang', '180'); const v = card(b); ok(v.readRows.find((r) => /varepsilon/.test(r.tex)).val === '1.81 mV', 'with a speed: its EMF'); ok(v.readRows.find((r) => /induced/.test(r.tex)).val === 'counterclockwise', 'and which way the current runs');
  const s = Scene.decode(b.scene.encode()).get('L1'); ok(s.v === 0.4 && s.vang === 180, 'a link carries them'); b.type('v', '9999'); ok(b.scene.get('L1').v === 5, 'at most 5 m/s'); }
{ const code = Scene.from({ v: 1, parts: [BOX, loop({ x: 0.06, v: 0.2 })] }).encode(), b = new Workbench(); b.view.resize(588, 420); b.applyTask(Task.read('?task=1&allow=&lock=B0,L1.x,L1.y,L1.z,L1.ang,L1.tilt,L1.R,L1.N,L1.I,L1.shape,add,remove,view&hide=emf&setup=' + code)); b.select('L1');
  ok(card(b).readRows.filter((r) => /varepsilon|induced/.test(r.tex)).every((r) => r.val === '•••'), 'hide=emf hides the EMF and the direction'); b.type('R', '5'); ok(b.scene.get('L1').R === 0.03, 'a locked setting stays'); b.type('v', '60'); b.type('vang', '180'); const st = Summary.state(b); rel(st.derived.forces.loops.L1.emf, 0.08 * 0.06 * 0.6, 6e-3, 'the summary has the EMF'); near(st.parts[1].v.x, -0.6, 1e-9, 'and the velocity'); ok(st.changed.keys.join() === 'L1.v,L1.vang', 'and what changed'); }
done('t-induction');
