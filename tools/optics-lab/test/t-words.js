// The text view and the picture's description (76-words.js, 09-text-pane.js): every part is there, what a task hides,
// covers or locks is hidden, covered or locked, and the controls do what the mouse does.
const K = require('./kit-pages.js'), { ok, near, done, Lab, TaskLink, Panel, ModePanel, TextPane, Words, A11y, PRESETS, MODE_PRESETS, PAGES, open, enc } = K;
const appOf = (lab) => { const said = [], app = { lab, bench: lab.bench, state: { text: true }, holdActions: {}, holdBtn: (key, fn) => ({ hold: key, onClick: fn }), run: (f) => () => f(), refresh() {}, setState(o) { Object.assign(app.state, typeof o === 'function' ? o(app.state) : o); }, setCanvas() {}, typeField() {}, endField() {}, a11y: { say: (t) => said.push(t) }, said };
  app.panel = new Panel(app); app.modePanel = new ModePanel(app); app.words = new Words(app); app.text = new TextPane(app, app.words); app.nodes = () => app.words.nodes(app.text); return app; };
const flat = (ns) => ns.flatMap((n) => (n.nodes ? [n, ...flat(n.nodes)] : [n]));
const textOf = (ns) => flat(ns).map((n) => [n.text, n.label, n.value, n.hint, n.caption, ...(n.items || []), ...(n.rows || []).flat(), ...(n.options || []).map((o) => o.l)].flat().filter((x) => x != null).join(' | ')).join('\n');
const all = (app) => textOf(app.nodes()) + '\n' + app.words.describe(), find = (app, k) => flat(app.nodes()).find((n) => n.k === k);
const bad = (t) => (t.match(/.{0,25}(undefined|NaN|\[object|\\|null).{0,12}/) || [''])[0];

// every preset of every mode reads as English, with every part in the list
for (const p of [...PRESETS, ...MODE_PRESETS]) { const lab = new Lab(); lab.load(p.key); const app = appOf(lab), t = all(app); ok(!bad(t), p.key + ': readable (' + bad(t) + ')'); const ks = app.nodes().map((n) => n.k); ok(new Set(ks).size === ks.length, p.key + ': keys are unique');
  if (lab.mode === 'rays') for (const e of lab.bench.scene.els) { find(app, 'part-' + e.id).on(); ok(lab.bench.selId === e.id && find(app, 'part-' + e.id).pressed, p.key + ': ' + e.id + ' can be chosen'); ok(!bad(all(app)), p.key + '/' + e.id + ': readable (' + bad(all(app)) + ')'); }
  if (lab.mode === 'pol' && lab.setup.pol.scene === 'chain') for (const e of lab.setup.pol.els) { find(app, 'part-' + e.id).on(); ok(lab.sel === e.id, p.key + ': ' + e.id + ' can be chosen'); } }
for (const k of Object.keys(PAGES)) { const app = appOf(open(PAGES[k])); ok(!bad(all(app)), 'page ' + k + ': readable (' + bad(all(app)) + ')'); }

// an object and a lens from nothing, by the text view alone: the image distance is said
{ const lab = new Lab(); lab.load('lens'); const app = appOf(lab); find(app, 'over').on(); ok(lab.bench.scene.isEmpty, 'cleared'); const add = (w) => find(app, 'adds').nodes.find((n) => w.test(n.label)).on();
  add(/^Object/); find(app, 'f-x').on('-30'); find(app, 'f-y').on('0'); ok(lab.bench.scene.els[0].x === -30, 'the object is placed'); add(/Converging lens/i); find(app, 'f-x').on('0'); find(app, 'f-y').on('0'); find(app, 'f-f').on('10');
  const t = all(app); ok(/d i = 15 centimeters/.test(t), 'd_i is said'); ok(/real/.test(t) && /inverted/.test(t), 'and that it is real and inverted'); find(app, 'tape-go').on(); ok(/30 centimeters/.test(app.said[app.said.length - 1]), 'the tape: ' + app.said[app.said.length - 1]);
  find(app, 'undo').on(); near(lab.bench.scene.els[1].f, 20, 1e-9, 'one typed number is one undo step'); }

// images hidden or covered: no number of theirs is said anywhere, and the spot on a screen has no size
const taskOf = (setup, o) => new Lab().open(TaskLink.read('?task=1&setup=' + enc(setup) + '&lock=' + (o.lock || '') + '&hide=' + (o.hide || '') + (o.allow == null ? '' : '&allow=' + o.allow) + (o.cover ? '&cover=' + o.cover : '') + (o.stage ? '&stage=' + o.stage : '')));
const SET = { mode: 'rays', rays: { els: [{ t: 'object', id: 1, x: -31, y: 0, nm: 0, height: 7 }, { t: 'lens', id: 2, x: 0, y: 0, f: 13, height: 46 }, { t: 'screen', id: 3, x: 40, y: 0, angle: 0, height: 60 }] } };   // d_i = 22.4
for (const o of [{ hide: 'images' }, { cover: 'images' }]) { const lab = taskOf(SET, { lock: 'real,chroma,add,1,3,2.x', stage: 4, ...o }), app = appOf(lab); lab.bench.select(lab.bench.scene.get(2)); const t = all(app); ok(!/22\.4|d i|inverted|at \(/.test(t), JSON.stringify(o) + ': nothing of the image'); ok(/spot on Screen 1, having crossed/.test(t), 'but what the eye sees is there: ' + (t.match(/they land.*/) || [''])[0]);
  ok(!app.words.marks().some((m) => /Image/.test(m.l)), 'the tape does not find it'); ok(find(app, 'f-f') && !find(app, 'f-x') && !find(app, 'remove') && !find(app, 'adds'), 'only what is free is offered'); ok(/x 0 centimeters/.test(find(app, 'fixed').text), 'a fixed number the card shows is said to be fixed');
  find(app, 'f-f').on('17.4657'); ok(/one point on Screen 1/.test(all(app)), 'sharp: one point: ' + (all(app).match(/they .* on Screen.*/) || [''])[0]); }
{ const lab = taskOf(SET, { lock: '2.f' }), app = appOf(lab); lab.bench.hide(true); ok(!/22\.4|they land/.test(all(app)) && /rays are hidden/.test(all(app)), 'rays hidden: only said to be hidden'); ok(app.words.lines().filter((l) => /^r/.test(l.v)).every((l) => /\.0$/.test(l.v)), 'and the angle tool has only their first stretch'); }

// Waves: hidden read-outs, the cursors, a fringe found
{ const S = { mode: 'waves', waves: { src: { kind: 'laser', nm: 633 }, ap: { kind: 'double', d: 2.5e-4, a: 4e-5 }, L: 2 } }, lab = taskOf(S, { lock: 'wavelength,distance,width,aperture.kind,source,lens', hide: 'spacing,position,angle,width', stage: 5 }), app = appOf(lab), t = all(app);
  ok(!/5\.06/.test(t) && !/0\.145/.test(t), 'the spacing and the angle are not said'); ok(/hidden/.test(t), 'but that they are hidden is'); ok(find(app, 'f-Slit spacing-0') && !flat(app.nodes()).some((n) => n.t === 'field' && /Wavelength|Screen distance/.test(n.label)), 'only the spacing is free'); find(app, 'f-Slit spacing-0').on('0.4'); near(lab.setup.waves.ap.d, 4e-4, 1e-9, 'and can be typed');
  find(app, 'curA').on('0.6'); find(app, 'nA1false').on(); near(lab.cursors.A, 633e-9 * 2 / 4e-4, 1e-4, 'cursor A steps to the next bright fringe'); ok(/bright/.test(app.said[app.said.length - 1]), 'and says so');
  const cov = new Lab().open(TaskLink.read('?' + PAGES.lambda + '&cover=wavelength')), c = appOf(cov); ok(!/633/.test(all(c)), 'a covered wavelength is not said'); ok(!!find(c, 'covers'), 'its Show button is there');
  const lk = appOf(taskOf(S, { lock: 'tools,view' })); ok(!find(lk, 'cursors') && !find(lk, 'zoom'), 'tools and view locked: no cursors to move, no zoom'); }
// Polarization: meters hidden, the free angle typed, the locked ones not
{ const S = { mode: 'pol', pol: { scene: 'chain', src: { kind: 'unpol' }, els: [{ id: 'p1', kind: 'polarizer', angle: 0 }, { id: 'p2', kind: 'polarizer', angle: 80 }] } }, lab = taskOf(S, { lock: 'p1,add,source,scene,wavelength', hide: 'angle,out,meters', stage: 6 }), app = appOf(lab), t = all(app);
  ok(!/1\.5\d? percent|50 percent/.test(t) && /reads hidden/.test(t), 'no meter is said'); ok(!find(app, 'a-p1') && find(app, 'a-p2') && !find(app, 'adds') && !find(app, 'rm-p2'), 'only P2 turns'); find(app, 'a-p2').on('31'); near(lab.setup.pol.els[1].angle, 31, 1e-9, 'it turns'); }
{ const lab = new Lab(); lab.load('three'); lab.setView('3d'); const app = appOf(lab), y = lab.cam.yaw; find(app, 'tr').on(); near(lab.cam.yaw, y + 15, 1e-9, 'the 3D view turns'); }
done('t-words');
