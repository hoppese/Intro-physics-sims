// Every preset loads, shares, and shows what its note promises; no number a student reads is exactly 1.
const L = require('./load.js'), { Workbench, PRESETS, PRESET, Scene, Summary, PHYS, Fmt, V, ok, near, rel, done } = L;
const K = PHYS.K;
const load = (key) => { const b = new Workbench(); b.view.resize(560, 400); ok(b.loadPreset(key), key + ': loads'); return b; };
ok(PRESETS.length >= 12, 'about a dozen presets (' + PRESETS.length + ')'); ok(new Set(PRESETS.map((p) => p.key)).size === PRESETS.length, 'with different keys');
for (const p of PRESETS) { const b = load(p.key), text = b.scene.text();
  ok(p.note && p.note.length > 20 && p.note.length < 240, p.key + ': one line to notice'); ok(!/\bk\b\s*[=q]|kq/.test(p.note), p.key + ': never k for 1/(4πε₀)');
  const again = Scene.decode(b.scene.encode()); ok(again && again.text() === text, p.key + ': a share link gives back the same bench');
  const s = Summary.state(b); ok(JSON.stringify(s).length < 50000, p.key + ': state summary is small');
  // nothing a student reads comes out at exactly 1 (as shown, to three figures)
  const nums = []; const walk = (o, k) => { if (typeof o === 'number' && !/^(x|y|q|q0|Q|R|L|d|angle|axisAngle|fieldAngle|size|sigma|E|plates|count)$/.test(k)) nums.push([k, o]); else if (o && typeof o === 'object') for (const kk of Object.keys(o)) walk(o[kk], kk); }; walk(s.derived, '');
  const ones = nums.filter(([, x]) => x && /^[−-]?1(\.00)?(×10.*)?$/.test(Fmt.sci(x))); ok(!ones.length, p.key + ': no derived value is exactly 1 ' + JSON.stringify(ones));
  const b2 = new Workbench(); b2.view.resize(560, 400); b2.replace(again); ok(b2.scene.parts.length === b.scene.parts.length, p.key + ': loads from its link'); }

// ---- what the notes promise ----
{ const b = load('coulomb'), f = b.field, F1 = f.forceOn('q1').net, F2 = f.forceOn('q2').net; near(F1.x + F2.x, 0, 1e-18, 'coulomb: equal and opposite'); near(F1.y + F2.y, 0, 1e-18, 'coulomb: equal and opposite (y)');
  rel(Math.hypot(F1.x, F1.y), K * 15e-18 / (0.08 ** 2 + 0.04 ** 2), 1e-12, 'coulomb: 1/(4πε₀)|q₁q₂|/r²'); }
{ const b = load('superpose'), s = Summary.state(b).derived.P; rel(s.E.mag, 5991.8, 2e-4, 'superpose: the worked example’s |E|'); near(s.V, 0, 1e-6, 'superpose: V = 0 at P'); near(s.E.angle, 53.13, 0.02, 'superpose: at 53°'); }
{ const b = load('null'); const fa = b.fieldAt(b.scene.probe.x, b.scene.probe.y); ok(fa.zero, 'null: the field at P is zero'); ok(b.field.V(b.scene.probe.x, b.scene.probe.y) > 100, 'null: but V is not'); }
{ const b = load('like'); const f = b.field, E = f.E(0, 0); ok(Math.hypot(E.x, E.y) < 1e-9, 'like charges: zero field midway'); }
{ const b = load('square'); const f = b.field; ok(Math.hypot(f.E(0, 0).x, f.E(0, 0).y) < 1e-9, 'square: zero field at the centre');
  for (const c of b.scene.charges) { const F = f.forceOn(c.id).net, out = V.unit(c.pos); ok(Math.abs(V.dot(V.unit(F), out) - 1) < 1e-12, 'square: ' + c.id + ' pushed straight out along the diagonal'); } }
{ const b = load('dipole'); ok(b.field.forceOn('q1').net.x > 0, 'dipole: the charges attract'); }
{ const b = load('ring'), P = b.scene.probe, f = b.field; rel(f.E(P.x, P.y).x, K * 8e-9 * 0.03 / (0.03 ** 2 + 0.04 ** 2) ** 1.5, 1e-9, 'ring: the on-axis formula'); }
{ const b = load('rod'), f = b.field; const near1 = f.E(0, 0.01).y, near2 = f.E(0, 0.02).y, far1 = f.E(0, 0.5).y, far2 = f.E(0, 1).y;
  ok(near1 / near2 < 2.2 && near1 / near2 > 1.6, 'rod: close to it, doubling the distance roughly halves E (' + (near1 / near2).toFixed(2) + ')'); rel(far1 / far2, 4, 0.03, 'rod: far away, like a point charge (1/r²)'); }
{ const b = load('plates'), f = b.field, pl = b.scene.ofKind('plates')[0], E = f.E(0, 0); const ideal = pl.sigma / PHYS.EPS0;
  ok(E.y < 0 && Math.abs(E.x) < 1e-6 * ideal, 'plates: straight from + (top) to − (bottom)'); ok(-E.y > 0.8 * ideal && -E.y < ideal, 'plates: a little under σ/ε₀ (' + (-E.y / ideal).toFixed(3) + ')');
  ok(Math.hypot(f.E(0, 0.08).x, f.E(0, 0.08).y) < 0.1 * ideal, 'plates: weak outside'); const vm = b.scene.volt, dV = f.V(vm.bx, vm.by) - f.V(vm.ax, vm.ay); rel(dV, f.E(vm.ax, 0).y * 0.03, 0.01, 'plates: ΔV = E d'); }
{ const b = load('sphere'); ok(b.fieldAt(b.scene.probe.x, b.scene.probe.y).inMetal, 'sphere: P is in the metal, where E = 0'); ok(b.field.forceOn('q1').net.x < 0, 'sphere: the charge is pulled toward the neutral metal');
  const sg = b.field.sigmaAlong(b.field.conds[0], 0); ok(sg.find((s) => Math.abs(s.th) < 0.2).s < 0 && sg.find((s) => Math.abs(s.th - Math.PI) < 0.2).s > 0, 'sphere: − on the near side, + on the far side'); }
{ const b = load('potato'); ok(b.fieldAt(b.scene.probe.x, b.scene.probe.y).inMetal, 'potato: P in the metal reads E = 0'); }
{ const b = load('cage'); const fa = b.fieldAt(b.scene.probe.x, b.scene.probe.y); ok(!fa.inMetal && fa.zero, 'cage: in the empty cavity E = 0 (the charge’s field and the induced charge’s cancel)'); ok(fa.parts.length === 2, 'cage: and both parts are shown'); }
{ const b = load('condins'), f = b.field, c = b.scene.ofKind('conductor')[0], i = b.scene.ofKind('insulator')[0]; ok(b.fieldAt(c.x + 0.01, c.y).inMetal, 'condins: inside the metal E = 0');
  const e = f.E(i.x + 0.0175, i.y), e2 = f.E(i.x, i.y); ok(Math.hypot(e.x, e.y) > 5 * Math.hypot(e2.x, e2.y), 'condins: inside the insulator E grows from its centre'); }
{ const b = load('gauss'), g = Summary.state(b).derived.gauss; rel(g.flux, g.QencOverEps0, 0.01, 'gauss: flux = Q_enc/ε₀'); rel(g.Qenc, 1.5e-9, 1e-6, 'gauss: Q_enc = +1.5 nC'); }
{ const b = load('work'), d = Summary.state(b).derived.voltmeter; rel(d.W, 2e-9 * d.dV, 1e-5, 'work: W = q₀ ΔV'); ok(d.dV < 0 && d.W < 0, 'work: B is further from the + charge, so ΔV < 0'); }
{ const b = load('energy'), U = b.field.energy().pairs; rel(U, K * (6e-18 / 0.08 - 8e-18 / Math.hypot(0.04, 0.06) - 12e-18 / Math.hypot(0.04, 0.06)), 1e-12, 'energy: the sum over the three pairs'); }
done('t-presets');
