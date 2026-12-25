// The ray bench is unchanged: every preset and a sample of old share links give the same scene, the same traced light,
// the same images and the same side panel as they did before the Waves and Polarization modes were added.
// baseline-rays.json was captured from the code as it was on 2026-12-05, before any of that work (see its "made").
const path = require('path'), fs = require('fs'), crypto = require('crypto');
const L = require('./load.js'), { ok, done, PRESETS, Scene, Tracer, Workbench, Panel, ShareLink } = L;
const M = require('./load-modes.js');
const base = JSON.parse(fs.readFileSync(path.join(__dirname, 'baseline-rays.json'), 'utf8'));
// Changes made on purpose since the baseline was captured (Seth's decisions of 2026-12-07). Each names the preset or link,
// what changed, and why; everything else must still match the baseline exactly, and these must match their new value.
const REVISED = {
  'every-element': { trace: '5f3fac5749e8969312c6ae0e56dc6f6b7ca1b197', why: 'A1: object 5 sits below lens 6, so its ray through F missed the lens; it is now aimed at the lens' },
  periscope: { panels: '46fd2d9ba71fd3778298dfd28509f59546ca9a16', why: 'A2: the beam leaves the prism parallel; the panel now says the image is at infinity instead of "neither cross nor spread"' } };
const revised = (name, what, sha, want) => { const r = REVISED[name]; if (r && r[what]) { if (r[what] === '?') console.log('REVISED ' + name + ' ' + what + ' = ' + sha); return r[what] === sha; } return sha === want; };
const R = (x) => (typeof x === 'number' ? (isFinite(x) ? Math.round(x * 1e9) / 1e9 : String(x)) : x);
const deep = (o) => { if (typeof o === 'function') return undefined; if (o === null || typeof o !== 'object') return R(o); if (Array.isArray(o)) return o.map((x) => deep(x)); const out = {}; for (const k of Object.keys(o)) { if (k === 'el' || k === 'scene') continue; const v = deep(o[k]); if (v !== undefined) out[k] = v; } return out; };
const trace = (s) => { const r = Tracer.trace(s); return { segs: deep(r.segs), images: deep(r.images.map((i) => ({ no: i.no, kind: i.kind, focus: i.focus, p: i.p, s: i.s, sp: i.sp, m: i.m, foot: i.foot || null, el: i.el, src: i.src }))), spots: deep(r.spots), stats: deep(r.stats) }; };
const sha = (o) => crypto.createHash('sha1').update(JSON.stringify(o)).digest('hex');
const app = { state: {}, big: false, run: (f) => () => f(), setState() {}, setCanvas() {}, refresh() {}, typeField() {}, endField() {}, copyShare() {}, submitBug() {} };
// 2026-12-16 (Seth, after the Fall 2026 semester): object and image distances are now written d_o and d_i, not s and s'.
// The panel is compared in the old notation, so this check still proves that nothing else on it changed.
const OLD_NOTATION = [['\\dfrac{1}{d_\\text{o}} + \\dfrac{1}{d_\\text{i}}', '\\dfrac{1}{s} + \\dfrac{1}{s\'}'], ['-\\dfrac{d_\\text{i}}{d_\\text{o}}', '-\\dfrac{s\'}{s}'], ['d_\\text{o} = ', 's = '], ['d_\\text{i} = ', 's\' = ']];
// 2026-12-18: American spelling on screen (color, center, centimeter). Compared in the old spelling, as above.
const OLD_SPELLING = [['Every color at once', 'Every colour at once'], ['centered on Angle', 'centred on Angle'], ['ray of one color', 'ray of one colour'], ['ray of every color', 'ray of every colour'],
  ['Centered on', 'Centred on'], ['The centimeter grid', 'The centimetre grid'], ['at the center of the flat face', 'at the centre of the flat face'],
  ['so each color has its own focal length', 'so each colour has its own focal length'], ['each color gets its own focal length', 'each colour gets its own focal length'], ['Each color has its own focal length', 'Each colour has its own focal length']];
// 2026-12-24: for screen readers each box has a spoken name (aria) and each toggle says whether it is on (--lit in its style,
// which draws nothing), and gray lettering is darker so that it can be read. Compared without them, as above.
const OLD_LOOK = [["#66707a", "#9aa2ab"], ["--lit:0;", ""], ["--lit:1;", ""]];
const asBefore = (o) => (typeof o === 'string' ? (o === 'Color' ? 'Colour' : [...OLD_NOTATION, ...OLD_SPELLING, ...OLD_LOOK].reduce((s, [now, was]) => s.split(now).join(was), o)) : Array.isArray(o) ? o.map(asBefore) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).filter(([k]) => k !== 'aria').map(([k, v]) => [k, asBefore(v)])) : o);
const panelOf = (b) => { app.bench = b; return asBefore(deep(new Panel(app).all())); };
ok(base.presets.length === 14 && base.links.length === 42, 'the baseline has every preset and the sample of links');
for (const p of base.presets) { const P = PRESETS.find((q) => q.key === p.key); ok(!!P && P.label === p.label, p.key + ': still a preset, same name');
  const s = Scene.from({ els: P.els, opts: P.opts }), t = trace(s); ok(s.snapshot() === p.snapshot, p.key + ': same scene'); ok(s.encode() === p.code, p.key + ': same share code');
  ok(revised(p.key, 'trace', sha(t), p.traceSha), p.key + ': same traced light (every segment)'); ok(JSON.stringify(t.images) === JSON.stringify(p.images), p.key + ': same images, s, s′ and m'); ok(JSON.stringify(t.stats) === JSON.stringify(p.stats), p.key + ': same counts');
  const b = new Workbench(); b.loadPreset(p.key); ok(sha(deep(b.snapshot())) === p.benchSnapshotSha, p.key + ': the page reports the same simState');
  ok(R(b.view.zoom) === p.view.zoom && R(b.view.cx) === p.view.cx && R(b.view.cy) === p.view.cy, p.key + ': same view');
  const panels = []; for (const hidden of [false, true]) { b.hide(hidden); for (const el of [null, ...b.scene.els]) { b.select(el); panels.push(sha(panelOf(b))); } }
  ok(revised(p.key, 'panels', sha(panels), sha(p.panels)), p.key + ': the side panel shows the same, whatever is selected or hidden'); }
for (const l of base.links) { const link = ShareLink.read(l.query), sc = ShareLink.scene(link); ok(link.hide === l.hide, l.name + ': same hide flag');
  ok((sc ? sc.snapshot() : null) === l.snapshot, l.name + ': opens the same scene'); ok(revised(l.name, 'trace', sc ? sha(trace(sc)) : null, l.traceSha), l.name + ': traces the same'); }
// ... and the bench opens each old link in Rays, exactly as the page used to (ShareLink.read / ShareLink.scene, else the lens preset)
for (const l of base.links) { const lab = new M.Lab().open(M.TaskLink.read(l.query)), want = l.snapshot || M.Scene.from({ els: M.PRESET('lens').els }).snapshot();
  ok(lab.mode === 'rays', l.name + ': the bench opens in Rays'); ok(lab.bench.scene.snapshot() === want, l.name + ': with the same bench'); ok(lab.bench.hidden === l.hide, l.name + ': hidden as before');
  ok(!lab.task && lab.locks.size === 0 && !lab.bench.ruled, l.name + ': and no task limits'); }
done('t-baseline');
