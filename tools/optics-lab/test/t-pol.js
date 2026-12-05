// The Polarization mode's physics: Malus, unpolarized light, wave plates, circular light, Fresnel and Brewster.
const L = require('./load-modes.js'), { ok, near, done, Pol, Fresnel, PolModel, Setup, MODE_PRESETS } = L;
const chain = (src, els) => new PolModel(Setup.pol({ scene: 'chain', src, els: els.map((e, i) => (typeof e === 'number' ? { id: 'p' + (i + 1), kind: 'polarizer', angle: e } : e)) }));
const C2 = (deg) => Math.cos(deg * Math.PI / 180) ** 2;

// ---- Malus's law: I = I0 cos²θ for every angle ----
for (const src of [0, 20, 90, 137]) for (const ax of [0, 15, 30, 45, 60, 89, 90, 120, 175]) { const m = chain({ kind: 'linear', angle: src }, [ax]); near(m.out, C2(ax - src), 1e-12, 'Malus: light at ' + src + '°, axis at ' + ax + '°'); }
{ const m = chain({ kind: 'linear', angle: 0 }, [30]); near(m.out, 0.75, 1e-12, 'malus preset: 75%'); const c = m.parts(0); near(c.theta, 30, 1e-9, 'the angle between E and the axis'); near(c.along, Math.cos(Math.PI / 6), 1e-12, 'E cos θ gets through'); near(c.across, 0.5, 1e-12, 'E sin θ is absorbed'); near(c.along ** 2 + c.across ** 2, 1, 1e-12, 'the two components make up E'); }
// ---- unpolarized light: half through the first polarizer at any angle; two and three polarizers ----
for (const ax of [0, 20, 33.5, 90, 151]) near(chain({ kind: 'unpol' }, [ax]).out, 0.5, 1e-12, 'unpolarized: half through a polarizer at ' + ax + '°');
for (const [a, b] of [[0, 35], [10, 70], [0, 90], [45, 45]]) near(chain({ kind: 'unpol' }, [a, b]).out, 0.5 * C2(b - a), 1e-12, 'two polarizers ' + a + '° and ' + b + '°');
near(chain({ kind: 'unpol' }, [0, 90]).out, 0, 1e-15, 'crossed: nothing');
near(chain({ kind: 'unpol' }, [0, 45, 90]).out, 0.125, 1e-12, 'three polarizers 0/45/90: I0/8');
for (const mid of [10, 30, 60, 75]) near(chain({ kind: 'unpol' }, [0, mid, 90]).out, 0.5 * C2(mid) * C2(90 - mid), 1e-12, 'three polarizers with the middle at ' + mid + '°');
{ let best = 0, at = 0; for (let a = 0; a <= 90; a += 0.5) { const v = chain({ kind: 'unpol' }, [0, a, 90]).out; if (v > best) { best = v; at = a; } } near(at, 45, 1e-9, 'the most light gets through with the middle at 45°'); }
{ const m = chain({ kind: 'unpol' }, [0, 15, 30, 45, 60, 75, 90]); near(m.out, 0.5 * C2(15) ** 6, 1e-12, 'many small turns'); near(m.out / 0.5, 0.6597, 0.0005, 'lose only a third'); }
{ const m = chain({ kind: 'unpol' }, [0, 45, 90]), d = m.derived(); ok(d.stages.length === 4 && d.stages[1].state === 'linear' && d.stages[1].angle === 0 && d.stages[2].angle === 45, 'each stage is described');
  ok(m.parts(0).unpolarized && m.parts(1).theta === 45 && m.parts(2).theta === 45, 'the component picture of each polarizer'); ok(d.polarizers.length === 2, 'two polarizers with a component picture'); }

// ---- circular and elliptical light ----
for (const turn of ['cw', 'ccw']) for (const ax of [0, 25, 70, 90, 163]) near(chain({ kind: 'circular', turn }, [ax]).out, 0.5, 1e-12, 'circular (' + turn + ') through a polarizer at ' + ax + '°: half');
{ const d = Pol.describe(Pol.source({ kind: 'circular', turn: 'cw' })); ok(d.kind === 'circular' && d.turn === 'cw', 'circular, clockwise');
  // the field really turns clockwise as you look toward the source: up, then to the viewer's right (−h, since +h is to the left)
  const st = Pol.source({ kind: 'circular', turn: 'cw' }), a = Pol.field(st, 0), b = Pol.field(st, 0.3); ok(a.v > 0.7 && Math.abs(a.h) < 1e-9 && b.h < 0, 'clockwise means up, then right, looking toward the source');
  for (let k = 0; k < 12; k++) { const f = Pol.field(st, k * 0.5); near(f.v * f.v + f.h * f.h, 0.5, 1e-12, 'circular: |E| stays the same'); } }
{ const src = { kind: 'elliptical', angle: 30, ratio: 0.5, turn: 'ccw' }, d = Pol.describe(Pol.source(src)); ok(d.kind === 'elliptical' && d.turn === 'ccw', 'elliptical, counter-clockwise'); near(d.angle, 30, 1e-6, 'long axis at 30°'); near(d.ratio, 0.5, 1e-9, 'axes 1 : 0.5');
  near(chain(src, [30]).out, 0.8, 1e-12, 'along the long axis: a²/(a² + b²) = 0.8'); near(chain(src, [120]).out, 0.2, 1e-12, 'along the short axis: 0.2'); }

// ---- wave plates ----
{ const m = chain({ kind: 'linear', angle: 45 }, [{ id: 'w1', kind: 'quarter', angle: 0 }]); ok(m.states[1].kind === 'circular', 'quarter-wave plate at 45° to the light: circular'); near(m.out, 1 - 0, 1e-12, 'a plate absorbs nothing');
  const back = chain({ kind: 'linear', angle: 45 }, [{ id: 'w1', kind: 'quarter', angle: 0 }, { id: 'w2', kind: 'quarter', angle: 0 }]); ok(back.states[2].kind === 'linear' && Math.abs(back.states[2].angle - 135) < 1e-6, 'two quarter-wave plates make a half-wave plate: 45° → 135°');
  const q = chain({ kind: 'linear', angle: 0 }, [{ id: 'w1', kind: 'quarter', angle: 0 }]); ok(q.states[1].kind === 'linear' && Math.abs(q.states[1].angle) < 1e-6, 'light along the axis passes unchanged');
  for (const a of [10, 20, 35]) { const h = chain({ kind: 'linear', angle: a }, [{ id: 'w1', kind: 'half', angle: 0 }]); near(h.states[1].angle, 180 - a, 1e-6, 'half-wave plate mirrors ' + a + '° to ' + (180 - a) + '°'); }
  const u = chain({ kind: 'unpol' }, [{ id: 'w1', kind: 'quarter', angle: 30 }]); ok(u.states[1].kind === 'unpolarized', 'unpolarized light stays unpolarized through a plate');
  near(chain({ kind: 'linear', angle: 20 }, [{ id: 'w1', kind: 'half', angle: 0 }, 140]).out, C2(20), 1e-12, 'halfwave preset: cos²20°'); }

// ---- Fresnel and Brewster ----
for (const n2 of [1.333, 1.52, 2.42]) { const R0 = ((n2 - 1) / (n2 + 1)) ** 2, R = Fresnel.R(1, n2, 0); near(R.s, R0, 1e-12, 'normal incidence R_s, n = ' + n2); near(R.p, R0, 1e-12, 'normal incidence R_p, n = ' + n2);
  const tb = Fresnel.brewster(1, n2); near(Math.tan(tb), n2, 1e-12, 'tan θ_B = n₂/n₁'); const Rb = Fresnel.R(1, n2, tb); near(Rb.p, 0, 1e-20, 'no p reflection at Brewster (n = ' + n2 + ')'); ok(Rb.s > 0.05, 's still reflects');
  const tt = Fresnel.refract(1, n2, tb); near(tb + tt, Math.PI / 2, 1e-12, 'at Brewster the reflected and refracted beams are 90° apart');
  for (const th of [20, 40, 70]) ok(Fresnel.R(1, n2, th * Math.PI / 180).s > Fresnel.R(1, n2, th * Math.PI / 180).p, 'R_s > R_p at ' + th + '°');
  near(Fresnel.R(1, n2, 89.999 * Math.PI / 180).s, 1, 2e-4, 'grazing: everything reflects'); }
near(Fresnel.R(1, 1.52, 0).s, 0.0426, 0.0001, 'glass: 4.26% at normal incidence'); near(Fresnel.brewster(1, 1.52) * 180 / Math.PI, 56.66, 0.01, 'glass: θ_B = 56.7°'); near(Fresnel.brewster(1, 1.333) * 180 / Math.PI, 53.12, 0.01, 'water: θ_B = 53.1°');
{ const r = Fresnel.r(1, 1.52, 0.6), tt = Fresnel.refract(1, 1.52, 0.6), ts = 1 + r.s, tp = (1 - r.p) * (1 / 1.52) * 0 + (2 * Math.cos(0.6)) / (1.52 * Math.cos(0.6) + Math.cos(tt));
  near((1.52 * Math.cos(tt) / Math.cos(0.6)) * ts * ts + r.s * r.s, 1, 1e-12, 'energy: R_s + T_s = 1'); near((1.52 * Math.cos(tt) / Math.cos(0.6)) * tp * tp + r.p * r.p, 1, 1e-12, 'energy: R_p + T_p = 1'); }
// the reflection scene
{ const m = new PolModel(Setup.pol(MODE_PRESETS.find((p) => p.key === 'brewster').pol)), d = m.derived(); near(d.thetaBrewster, 56.66, 0.01, 'brewster preset'); ok(d.reflected.polarization === 's', 'brewster: the reflection is s-polarized'); ok(d.reflected.p < 1e-6, 'with no p left');
  near(d.reflected.I + d.refracted.I, 1, 1e-6, 'reflected + refracted = incoming'); ok(d.refracted.dop > 0 && d.refracted.dop < 0.2, 'the refracted beam is only partly polarized'); }
{ const g = new PolModel(Setup.pol(MODE_PRESETS.find((p) => p.key === 'glare').pol)).derived(); ok(g.throughGlasses < 1e-4 * g.reflected.I + 1e-12, 'sunglasses block glare at Brewster'); ok(g.reflected.I > 0.02, 'there is glare to block');
  const g2 = new PolModel(Setup.pol({ scene: 'reflect', reflect: { n2: 1.333, theta: 20, glasses: true } })).derived(); ok(g2.throughGlasses > 0.2 * g2.reflected.I, 'away from Brewster they block less'); }
{ const d = new PolModel(Setup.pol({ scene: 'reflect', reflect: { n2: 1.52, theta: 0 } })).derived(); near(d.R, 0.0426, 0.0001, 'normal incidence on glass: 4.26%'); ok(d.reflected.polarization === 'unpolarized', 'and still unpolarized'); }

// ---- the polarization presets ----
for (const p of MODE_PRESETS.filter((q) => q.mode === 'pol')) { const m = new PolModel(Setup.pol(p.pol)), d = m.derived(); ok(JSON.stringify(d).length < 4000, p.key + ': small summary');
  if (d.scene === 'chain') { ok(d.out >= 0 && d.out <= 1, p.key + ': a fraction'); ok(Math.abs(d.out - 1) > 1e-9, p.key + ': what comes out is not exactly all of it'); } }
{ const v = (k) => new PolModel(Setup.pol(MODE_PRESETS.find((p) => p.key === k).pol)).derived(); near(v('malus').out, 0.75, 1e-6, 'malus'); near(v('unpol').out, 0.5, 1e-6, 'unpol'); near(v('crossed').out, 0, 1e-15, 'crossed'); near(v('three').out, 0.125, 1e-6, 'three');
  near(v('twopol').out, 0.5 * C2(35), 1e-6, 'twopol'); near(v('circular').out, 0.5, 1e-6, 'circular'); near(v('quarter').out, 0.5, 1e-6, 'quarter: circular light through a polarizer'); near(v('ellipse').out, 0.8, 1e-6, 'ellipse'); }

done('t-pol');
