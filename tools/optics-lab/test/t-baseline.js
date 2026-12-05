// The ray bench is unchanged: every preset and a sample of old share links give the same scene, the same traced light,
// the same images and the same side panel as they did before the Waves and Polarization modes were added.
// baseline-rays.json was captured from the code as it was on 2026-12-05, before any of that work (see its "made").
const path = require('path'), fs = require('fs'), crypto = require('crypto');
const L = require('./load.js'), { ok, done, PRESETS, Scene, Tracer, Workbench, Panel, ShareLink } = L;
const M = require('./load-modes.js');
const base = JSON.parse(fs.readFileSync(path.join(__dirname, 'baseline-rays.json'), 'utf8'));
const R = (x) => (typeof x === 'number' ? (isFinite(x) ? Math.round(x * 1e9) / 1e9 : String(x)) : x);
const deep = (o) => { if (typeof o === 'function') return undefined; if (o === null || typeof o !== 'object') return R(o); if (Array.isArray(o)) return o.map((x) => deep(x)); const out = {}; for (const k of Object.keys(o)) { if (k === 'el' || k === 'scene') continue; const v = deep(o[k]); if (v !== undefined) out[k] = v; } return out; };
const trace = (s) => { const r = Tracer.trace(s); return { segs: deep(r.segs), images: deep(r.images.map((i) => ({ no: i.no, kind: i.kind, focus: i.focus, p: i.p, s: i.s, sp: i.sp, m: i.m, foot: i.foot || null, el: i.el, src: i.src }))), spots: deep(r.spots), stats: deep(r.stats) }; };
const sha = (o) => crypto.createHash('sha1').update(JSON.stringify(o)).digest('hex');
const app = { state: {}, big: false, run: (f) => () => f(), setState() {}, setCanvas() {}, refresh() {}, typeField() {}, endField() {}, copyShare() {}, submitBug() {} };
const panelOf = (b) => { app.bench = b; return deep(new Panel(app).all()); };
ok(base.presets.length === 14 && base.links.length === 42, 'the baseline has every preset and the sample of links');
for (const p of base.presets) { const P = PRESETS.find((q) => q.key === p.key); ok(!!P && P.label === p.label, p.key + ': still a preset, same name');
  const s = Scene.from({ els: P.els, opts: P.opts }), t = trace(s); ok(s.snapshot() === p.snapshot, p.key + ': same scene'); ok(s.encode() === p.code, p.key + ': same share code');
  ok(sha(t) === p.traceSha, p.key + ': same traced light (every segment)'); ok(JSON.stringify(t.images) === JSON.stringify(p.images), p.key + ': same images, s, s′ and m'); ok(JSON.stringify(t.stats) === JSON.stringify(p.stats), p.key + ': same counts');
  const b = new Workbench(); b.loadPreset(p.key); ok(sha(deep(b.snapshot())) === p.benchSnapshotSha, p.key + ': the page reports the same simState');
  ok(R(b.view.zoom) === p.view.zoom && R(b.view.cx) === p.view.cx && R(b.view.cy) === p.view.cy, p.key + ': same view');
  const panels = []; for (const hidden of [false, true]) { b.hide(hidden); for (const el of [null, ...b.scene.els]) { b.select(el); panels.push(sha(panelOf(b))); } }
  ok(JSON.stringify(panels) === JSON.stringify(p.panels), p.key + ': the side panel shows the same, whatever is selected or hidden'); }
for (const l of base.links) { const link = ShareLink.read(l.query), sc = ShareLink.scene(link); ok(link.hide === l.hide, l.name + ': same hide flag');
  ok((sc ? sc.snapshot() : null) === l.snapshot, l.name + ': opens the same scene'); ok((sc ? sha(trace(sc)) : null) === l.traceSha, l.name + ': traces the same'); }
// ... and the lab opens each old link in Rays, exactly as the page used to (ShareLink.read / ShareLink.scene, else the lens preset)
for (const l of base.links) { const lab = new M.Lab().open(M.TaskLink.read(l.query)), want = l.snapshot || M.Scene.from({ els: M.PRESET('lens').els }).snapshot();
  ok(lab.mode === 'rays', l.name + ': the lab opens in Rays'); ok(lab.bench.scene.snapshot() === want, l.name + ': with the same bench'); ok(lab.bench.hidden === l.hide, l.name + ': hidden as before');
  ok(!lab.task && lab.locks.size === 0 && !lab.bench.ruled, l.name + ': and no task limits'); }
done('t-baseline');
