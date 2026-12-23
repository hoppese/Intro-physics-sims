// What the t-cover and t-stage suites share: the benches of the Physics 2 pages (classes 34 to 40), a stand-in for the page
// around the bench, and everything the canvas writes. (Not a suite itself.)
const L = require('./load-modes.js'), { Lab, TaskLink, ModePanel, Panel, WaveRenderer, PolRenderer, FilmRenderer, Renderer, PointerTool, fakeCtx } = L;
const enc = (o) => Buffer.from(JSON.stringify(o)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const rays = (els, opts) => 'setup=' + enc({ mode: 'rays', rays: { els, opts } }), waves = (ap, preset) => 'setup=' + enc({ mode: 'waves', waves: { src: { kind: 'laser', nm: 633 }, ap, L: 2 }, preset }), chain = (a, preset) => 'setup=' + enc({ mode: 'pol', preset, pol: { scene: 'chain', src: { kind: 'unpol' }, els: a.map((x, i) => ({ id: 'p' + (i + 1), kind: 'polarizer', angle: x })) } });
const PAGES = {
  block: rays([{ t: 'laser', id: 1, x: -23.14, y: 27.58, angle: -50, nm: 532 }, { t: 'block', id: 2, x: 0, y: -20, angle: 0, n: 1.33, spread: 0, width: 100, height: 40 }], { angles: 1 }),
  edge: rays([{ t: 'laser', id: 1, x: 0, y: -42, angle: 90, nm: 532 }, { t: 'half', id: 2, x: 0, y: 0, angle: 290, n: 1.5, spread: 0, radius: 24 }], { angles: 1 }),
  draw: rays([{ t: 'object', id: 1, x: -42, y: 0, nm: 0, height: 9 }, { t: 'lens', id: 2, x: 0, y: 0, f: 16, height: 44 }]),
  spoon: rays([{ t: 'object', id: 1, x: -30, y: 0, nm: 0, height: 7 }, { t: 'mirror', id: 2, x: 30, y: 0, angle: 180, flat: 0, f: 22, height: 50 }]),
  div: rays([{ t: 'object', id: 1, x: -30, y: 0, nm: 0, height: 12 }, { t: 'lens', id: 2, x: 0, y: 0, f: -15, height: 44 }]),
  both: rays([{ t: 'object', id: 1, x: -50, y: 0, nm: 0, height: 5 }, { t: 'lens', id: 2, x: -30, y: 0, f: 12, height: 40 }, { t: 'lens', id: 3, x: 14, y: 0, f: 10, height: 50 }]),
  eye: rays([{ t: 'beam', id: 1, x: -58, y: 0, nm: 0, width: 14, count: 5 }, { t: 'lens', id: 2, x: -12, y: 0, f: -30, height: 26 }, { t: 'lens', id: 3, x: 0, y: 0, f: 20, height: 34 }, { t: 'screen', id: 4, x: 26, y: 0, angle: 0, height: 34 }]),
  lambda: waves({ kind: 'double', d: 2.5e-4, a: 4e-5 }), one: waves({ kind: 'single', a: 8e-5 }, 'oneslit'), two: chain([0, 30], 'twopol'), three: chain([0, 30, 90], 'three') };
const open = (q) => new Lab().open(TaskLink.read('?' + q));
const app = (lab, o) => ({ lab, bench: lab.bench, state: {}, big: false, run: (f) => () => f(), refresh() {}, setState() {}, setCanvas() {}, typeField() {}, endField() {}, ...o });
const panel = (lab, o) => { const a = app(lab, o), base = new Panel(a).all(); return { ...base, ...new ModePanel(a).all(base) }; };
const said = (lab, w, h) => { const g = fakeCtx(); w = w || 560; h = h || 400; let r; if (lab.mode === 'rays') { lab.bench.view.resize(w, h); r = new Renderer(); r.draw(g, lab.bench, new PointerTool(lab.bench)); } else { r = lab.mode === 'waves' ? new WaveRenderer() : lab.mode === 'pol' ? new PolRenderer() : new FilmRenderer(); r.draw(g, lab, w, h); } return g._t.map((t) => t.t); };
module.exports = { ...L, enc, PAGES, open, panel, said, names: (l) => (l || []).filter((x) => !x.header && !x.isHead).map((x) => x.label).join('|') };
