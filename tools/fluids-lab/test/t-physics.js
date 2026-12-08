// The physics against hand calculations: pressure at depth, the same h in different shapes, U-tubes,
// floating fractions, apparent weight, the level rise, the bobbing integrator, continuity, Bernoulli,
// Torricelli (steady and draining), the roof, and the gas (kinetic energy and pressure from wall hits).
const L = require('./load.js'), { Tank, Float, Flow, Gas, Bench, ATM, KB, AIR, ok, near, done } = L;
const env = (rho, planet) => { const P = L.Data.planet(planet || 'earth'); return { g: P[2], p0: P[3], rho: rho || 1000, colour: '#3f8fd8', liquidName: 'Water' }; };
const g = 9.8;

// ---- pressure at depth ----
{ const T = new Tank({ connected: false, vessels: [{ id: 'v1', shape: 'straight', x: 0, w: 0.5, H: 1, fill: 0.8 }], probes: [] }, env());
  for (const d of [0, 0.1, 0.37, 0.8]) { const a = T.at({ x: 0.05, y: 0.8 - d }); near(a.p, ATM + 1000 * g * d, 1e-9, 'water, ' + d + ' m down: p = p0 + rho g h'); near(a.h, d, 1e-12, 'and the depth it reports'); ok(a.where === 'liquid', 'in the liquid'); }
  const air = T.at({ x: 0.05, y: 0.9 }); near(air.p, ATM, 1e-9, 'above the surface: p0'); ok(air.where === 'air', 'in the air'); near(T.at({ x: 3, y: 0.2 }).p, ATM, 1e-9, 'outside every vessel: p0');
  const salt = new Tank(T.set, env(1025)); near(salt.at({ x: 0, y: 0.3 }).p - ATM, 1025 * g * 0.5, 1e-9, 'salt water: rho = 1025');
  const moon = new Tank(T.set, env(1000, 'moon')); near(moon.at({ x: 0, y: 0.3 }).p, 1000 * 1.62 * 0.5, 1e-9, 'on the Moon: no air, g = 1.62'); ok(moon.at({ x: 0, y: 0.95 }).where === 'vacuum', 'and a vacuum above'); }

// ---- only h matters: every shape, filled to the same height, the same pressure at the same depth ----
{ const shapes = ['straight', 'funnel', 'bottle', 'slant'], vs = shapes.map((s, i) => ({ id: 'v' + i, shape: s, x: i * 0.6, w: 0.16, H: 0.5, fill: 0.35 })), T = new Tank({ connected: false, vessels: vs, probes: [] }, env());
  for (const v of vs) { const e = Tank.edges(v, 0.05); near(T.at({ x: (e[0] + e[1]) / 2, y: 0.05 }).p, ATM + 1000 * g * 0.30, 1e-9, v.shape + ': 30 cm down, the same pressure'); }
  // the push on the bottom is p A whatever the shape; the liquid's weight is not
  const I = vs.map((v) => T.info(v)); for (const x of I) near(x.Fbottom, 1000 * g * 0.35 * 0.16 * Tank.DEPTH, 1e-9, 'the bottom feels rho g h A');
  near(I[0].FG, I[0].Fbottom, 1e-9, 'straight: the bottom holds exactly the liquid’s weight'); ok(I[1].FG > I[1].Fbottom * 1.5, 'funnel: the liquid weighs more than the bottom feels (the walls hold the rest)');
  ok(I[2].FG < I[2].Fbottom, 'bottle: the liquid weighs less than the bottom feels'); near(I[3].FG, I[3].Fbottom, 1e-9, 'slanted tube of even width: the same as straight');
  // the funnel's volume by hand: a trapezoid 0.16 m wide at the bottom, widening 2.6× over 0.5 m
  const top = 0.16 + (2.6 * 0.16 - 0.16) * 0.35 / 0.5; near(I[1].V, (0.16 + top) / 2 * 0.35 * Tank.DEPTH, 1e-12, 'funnel volume: (w_bottom + w_top)/2 × h × depth');
  // joined at the bottom, they share one level (the first one's)
  const J = new Tank({ connected: true, vessels: vs.map((v, i) => ({ ...v, fill: 0.2 + 0.05 * i })), probes: [] }, env()); for (const v of J.vessels) near(J.level(v), 0.2, 1e-12, 'joined: one level');
  const q = J.pipes()[0]; near(J.at({ x: (q.x0 + q.x1) / 2, y: 0.01 }).p, ATM + 1000 * g * 0.19, 1e-9, 'and the pressure in the joining pipe follows the same h'); }

// ---- U-tubes ----
{ const T = new Tank({ connected: false, vessels: [{ id: 'u', shape: 'utube', x: 0, w: 0.05, H: 0.9, fill: 0.45, gas: 2940, oil: 0 }], probes: [] }, env()), u = T.utube(T.vessels[0]);
  near(u.yR - u.yL, 2940 / (1000 * g), 1e-12, 'manometer: delta h = p_gauge / (rho g) = 0.300 m'); near(u.yL + u.yR, 0.9, 1e-12, 'the liquid’s volume is kept');
  const A = Tank.arms(T.vessels[0]); near(T.at({ x: A.L, y: 0.2 }).p, T.at({ x: A.R, y: 0.2 }).p, 1e-9, 'equal pressure at equal depth in both arms'); near(T.at({ x: A.L, y: 0.6 }).p, ATM + 2940, 1e-9, 'the gas above the left level');
  const O = new Tank({ connected: false, vessels: [{ id: 'u', shape: 'utube', x: 0, w: 0.05, H: 0.6, fill: 0.3, gas: null, oil: 0.12 }], probes: [] }, env()), o = O.utube(O.vessels[0]);
  near(o.yL - o.yR, 920 * 0.12 / 1000, 1e-12, 'oil on water: rho_oil h_oil = rho_water delta h'); near(O.at({ x: Tank.arms(O.vessels[0]).R, y: o.yR }).p, ATM + 920 * g * 0.12, 1e-9, 'the pressure under the oil');
  const B = new Tank({ connected: false, vessels: [{ id: 'u', shape: 'utube', x: 0, w: 0.04, H: 1, fill: 0.5, gas: -ATM, oil: 0 }], probes: [] }, env(13600)), bb = B.utube(B.vessels[0]);
  near(bb.yL - bb.yR, ATM / (13600 * g), 1e-12, 'barometer: p0 = rho g h, 0.760 m of mercury'); near(B.at({ x: Tank.arms(B.vessels[0]).L, y: 0.95 }).p, 0, 1e-9, 'a vacuum above it');
  const r = T.utubeRange(T.vessels[0], 'gas'); ok(r[0] < 0 && r[1] > 2940, 'the gas range allows the preset'); const v2 = { ...T.vessels[0], gas: r[1] }; const u2 = T.utube(v2); ok(u2.yL >= 0.05 && u2.yR <= 0.9 + 1e-9, 'at its top end the levels stay in the arms'); }

// ---- under a U-tube's oil, each layer adds its own rho g h: the depth from the boundary alone is not enough (2026-12-07) ----
{ for (const oil of [0.12, 0.05]) { const O = new Tank({ connected: false, vessels: [{ id: 'u', shape: 'utube', x: 0, w: 0.05, H: 0.6, fill: 0.3, gas: null, oil }], probes: [] }, { ...env(), liquid: 'water' }), o = O.utube(O.vessels[0]), R = Tank.arms(O.vessels[0]).R;
    for (const y of [o.yR + oil / 2, o.yR - 0.005, 0.1]) { const a = O.at({ x: R, y }), sum = a.layers.reduce((t, l) => t + l.rho * g * l.h, 0);
      near(a.p, ATM + sum, 1e-9, 'oil ' + oil + ', y ' + y.toFixed(3) + ': p = p0 + sum of rho g h over the layers');
      near(a.layers.reduce((t, l) => t + l.h, 0), o.yR + oil - y, 1e-12, 'and the layers add up to the depth below the top of the oil');
      if (y > o.yR) ok(a.where === 'oil' && a.layers.length === 1 && a.layers[0].key === 'oil', 'in the oil: one layer, plain p = p0 + rho_oil g h');
      else { ok(a.where === 'liquid' && a.layers.length === 2 && a.layers[0].key === 'oil' && a.layers[1].key === 'water', 'under the oil: oil, then water');
        near(a.layers[0].h, oil, 1e-12, 'h_oil is the whole oil column'); near(a.layers[1].h, o.yR - y, 1e-12, 'h_water is the depth below the boundary');
        ok(Math.abs(a.p - (ATM + 1000 * g * a.h)) > 100, 'and p0 + rho_water g h_water alone falls short by the oil'); } }
    const left = O.at({ x: Tank.arms(O.vessels[0]).L, y: 0.1 }); ok(left.layers.length === 1, 'the open left arm: one liquid'); near(left.p, ATM + 1000 * g * left.h, 1e-9, 'and plain p = p0 + rho g h there'); } }

// ---- floating, sinking, hanging ----
{ const make = (blocks, rho, fill) => new Float({ W: 0.9, H: 0.5, D: 0.2, fill: fill || 0.3, blocks }, env(rho));
  for (const [mat, rhoB, rhoL] of [['pine', 500, 1000], ['ice', 917, 1000], ['ice', 917, 1025], ['oak', 750, 789], ['steel', 7850, 13600], ['cork', 240, 920]]) {
    const F = make([{ id: 'b', mat, rho: rhoB, w: 0.1, h: 0.12, d: 0.1, x: 0.4, y: null }], rhoL), s = F.state(F.bodies[0]);
    near(s.under, rhoB / rhoL, 1e-9, mat + ' in ' + rhoL + ': floats with rho_b/rho_l under'); near(s.FB, s.FG, 1e-9 * s.FG, mat + ': F_B = F_G'); ok(s.what === 'floating', mat + ': floating'); }
  // the level rises by V_sub / A_tank
  { const F = make([{ id: 'b', mat: 'pine', rho: 500, w: 0.15, h: 0.15, d: 0.15, x: 0.4, y: null }]), s = F.state(F.bodies[0]); near(F.h - 0.3, s.Vsub / (0.9 * 0.2), 1e-12, 'level rise = V_sub / A_tank'); near(s.Vsub, 500 * 0.15 ** 3 / 1000, 1e-12, 'V_sub = m / rho_liquid'); }
  // sinks: rests on the bottom, F_N = F_G - F_B
  { const F = make([{ id: 'b', mat: 'steel', rho: 7850, w: 0.08, h: 0.08, d: 0.08, x: 0.4, y: null }]), s = F.state(F.bodies[0]), V = 0.08 ** 3; near(F.bodies[0].y, 0, 1e-12, 'steel sinks to the bottom');
    near(s.FB, 1000 * g * V, 1e-9, 'all of it under'); near(s.S, (7850 - 1000) * g * V, 1e-9, 'F_N = F_G - F_B'); ok(s.support === 'normal' && s.what === 'on the bottom', 'resting on the bottom'); }
  // a dense-ish block in a tank too shallow to float it: grounded, F_N makes up the rest
  { const F = make([{ id: 'b', mat: 'ice', rho: 917, w: 0.1, h: 0.25, d: 0.1, x: 0.4, y: null }], 1000, 0.12), s = F.state(F.bodies[0]); near(F.bodies[0].y, 0, 1e-12, 'too shallow to float: it sits on the bottom'); near(s.S, s.FG - s.FB, 1e-9, 'with F_N = F_G - F_B'); }
  // on a scale: F_T = F_G - F_B, in air, half under, all under
  { const V = 0.08 ** 3, FG = 2700 * V * g; for (const [y, sub] of [[0.4, 0], [0.3 - 0.04, 0.04], [0.1, 0.08]]) { const F = make([{ id: 'b', mat: 'aluminum', rho: 2700, w: 0.08, h: 0.08, d: 0.08, x: 0.4, y, hang: true }]), s = F.state(F.bodies[0]);
      const subNow = F.h - y; near(s.FT === undefined ? s.S : s.S, FG - 1000 * g * 0.08 * 0.08 * Math.max(0, Math.min(0.08, subNow)), 1e-9, 'scale with ' + sub + ' m under: F_T = F_G - F_B'); ok(s.support === 'tension', 'the string holds it'); }
    const F = make([{ id: 'b', mat: 'aluminum', rho: 2700, w: 0.08, h: 0.08, d: 0.08, x: 0.4, y: 0.1, hang: true }]); near(F.state(F.bodies[0]).S, (2700 - 1000) * g * V, 1e-9, 'all under: the scale reads (rho_b - rho_l) V g = 8.53 N');
    near(F.state(F.bodies[0]).S, 8.53, 0.005, 'the worked example: 8.53 N'); }
  // a floating block on a scale lowered past where it floats: the string goes slack
  { const F = make([{ id: 'b', mat: 'pine', rho: 500, w: 0.1, h: 0.1, d: 0.1, x: 0.4, y: 0.15, hang: true }]), b = F.bodies[0], s = F.state(b); ok(s.S === 0 && b.y > 0.15, 'pine on a scale lowered into water floats up: the string is slack'); near(s.under, 0.5, 1e-9, 'and floats half under'); }
  // the level with several blocks, solved exactly: A h - sum V_sub(h) = V_liquid
  { const F = make([{ id: 'a', mat: 'pine', rho: 500, w: 0.1, h: 0.1, d: 0.1, x: 0.2, y: null }, { id: 'b', mat: 'steel', rho: 7850, w: 0.1, h: 0.1, d: 0.1, x: 0.5, y: null }, { id: 'c', mat: 'aluminum', rho: 2700, w: 0.1, h: 0.1, d: 0.1, x: 0.75, y: 0.35, hang: true }]);
    const Vsub = F.bodies.reduce((s, b) => s + F.state(b).Vsub, 0); near(F.At * F.h - Vsub, F.Vliq, 1e-15, 'three blocks: the liquid’s volume is kept'); }
}

// ---- the bobbing: RK4 settles exactly where the statics say, and (with no damping) bobs at 2 pi sqrt(m/k) ----
{ const set = { W: 0.9, H: 0.5, D: 0.2, fill: 0.3, blocks: [{ id: 'b', mat: 'pine', rho: 500, w: 0.14, h: 0.14, d: 0.14, x: 0.45, y: 0.08 }] }, F = new Float(set, env()), S = new Float({ ...set, blocks: [{ ...set.blocks[0], y: null }] }, env());
  F.advance(40); near(F.bodies[0].y, S.bodies[0].y, 1e-6, 'let go under water, it settles where F_B = F_G'); ok(F.ended && F.events.some((e) => e.name === 'settled'), 'and the run ends, settled'); ok(F.t < 40, 'within 40 s (' + F.t.toFixed(1) + ' s)');
  const z = Float.ZETA; Float.ZETA = 0; const yEq = S.bodies[0].y, U = new Float({ ...set, blocks: [{ ...set.blocks[0], y: yEq - 0.01 }] }, env()), el = U.bodies[0].el, a = 0.14 * 0.14, k = 1000 * g * a / (1 - a / U.At), T = 2 * Math.PI * Math.sqrt(Float.mass(el) / k);
  const ups = []; let prev = U.bodies[0].v; for (let i = 0; i < 6000; i++) { U.step(Float.DT); const v = U.bodies[0].v; if (prev < 0 && v >= 0) ups.push(U.t - Float.DT * v / (v - prev)); prev = v; }
  near(ups[3] - ups[2], T, 2e-4, 'undamped, it bobs with period 2 pi sqrt(m/k), k = rho g a/(1 - a/A) = ' + T.toFixed(4) + ' s');
  let lo = Infinity; for (let i = 0; i < 3000; i++) { U.step(Float.DT); lo = Math.min(lo, U.bodies[0].y); } near(lo, yEq - 0.01, 1e-6, 'and keeps its amplitude (no energy lost)'); Float.ZETA = z;
  // dropped from the air, it falls in, bobs and floats at rest
  const D = new Float({ ...set, blocks: [{ ...set.blocks[0], y: 0.45 }] }, env()); D.advance(60); near(D.bodies[0].y, yEq, 1e-6, 'dropped in from above, it ends floating at rest');
  const St = new Float({ ...set, blocks: [{ ...set.blocks[0], mat: 'steel', rho: 7850, y: 0.4 }] }, env()); St.advance(10); near(St.bodies[0].y, 0, 1e-12, 'steel dropped in lands on the bottom'); ok(St.events.some((e) => e.name === 'land'), 'with a landing event'); }

// ---- flow in a pipe: continuity and Bernoulli ----
{ const set = { kind: 'pipe', pipe: { Q: 0.03, p1: 150000, L: 0.8, sections: [{ id: 's1', d: 0.2, y: 0.5 }, { id: 's2', d: 0.1, y: 0.5 }, { id: 's3', d: 0.16, y: 1.7 }, { id: 's4', d: 0.25, y: 0.2 }], gauges: [] } }, F = new Flow(set, env());
  const A = (d) => Math.PI * d * d / 4; set.pipe.sections.forEach((s, i) => { const q = F.point((i + 0.5) * 0.8); near(q.A * q.v, 0.03, 1e-12, 'section ' + (i + 1) + ': A v = Q'); near(q.v, 0.03 / A(s.d), 1e-12, 'v = Q / A'); });
  let worst = 0; const tot = F.point(0).total; for (let k = 0; k <= 400; k++) worst = Math.max(worst, Math.abs(F.point(3.2 * k / 400).total - tot)); near(worst, 0, 1e-8, 'p + ½ rho v² + rho g y is the same all along');
  const v1 = 0.03 / A(0.2), v2 = 0.03 / A(0.1); near(F.point(1.2).p, 150000 + 500 * (v1 * v1 - v2 * v2), 1e-8, 'the narrowing: p2 = p1 + ½ rho (v1² - v2²)'); near(150000 - F.point(1.2).p, 6839, 1, 'by hand: 6.84 kPa lower');
  const v3 = 0.03 / A(0.16); near(F.point(2.0).p, 150000 + 500 * (v1 * v1 - v3 * v3) - 1000 * g * 1.2, 1e-8, 'raised 1.2 m: rho g dy lower as well'); near(F.lowest().p, F.point(2.0).p, 1e-6, 'the lowest pressure is up high'); }
{ const F = new Flow({ kind: 'pipe', pipe: { Q: 0.12, p1: 30000, L: 0.8, sections: [{ id: 's1', d: 0.3, y: 0 }, { id: 's2', d: 0.05, y: 0 }], gauges: [] } }, env()); ok(F.lowest().p < 0 && F.derived().impossible, 'too fast a flow for the pressure: flagged impossible'); }
// the tracer dots: each one moves at the local speed, and as many pass every point each second
{ const F = new Flow({ kind: 'pipe', pipe: { Q: 0.03, p1: 150000, L: 0.8, sections: [{ id: 's1', d: 0.2, y: 0.5 }, { id: 's2', d: 0.1, y: 0.5 }], gauges: [] } }, env()); const q = F.dots.find((d) => d.x < 0.3), x0 = q.x; F.step(0.01); near(q.x - x0, 0.03 / (Math.PI * 0.01) * 0.01, 1e-9, 'a dot in the wide part moves v dt');
  const n1 = F.dots.filter((d) => d.x > 0.1 && d.x < 0.6).length / 0.5, n2 = F.dots.filter((d) => d.x > 0.9 && d.x < 1.4).length / 0.5; ok(Math.abs(n1 / n2 - 4) < 1.2, 'dots per metre in the wide part about 4 times the narrow part (' + (n1 / n2).toFixed(2) + ')'); }

// ---- Torricelli ----
{ const set = { kind: 'leak', leak: { W: 0.5, D: 0.4, H: 1.2, stand: 0.6, h: 1.0, keep: true, holes: [{ id: 'h1', y: 0.2, d: 0.012 }, { id: 'h2', y: 0.5, d: 0.012 }, { id: 'h3', y: 0.8, d: 0.012 }] } }, F = new Flow(set, env());
  for (const hl of set.leak.holes) { const q = F.hole(hl), h = 1.0 - hl.y, Y = 0.6 + hl.y; near(q.v, Math.sqrt(2 * g * h), 1e-12, 'hole at ' + hl.y + ' m: v = sqrt(2 g h)'); near(q.R, 2 * Math.sqrt(h * Y), 1e-12, 'lands R = 2 sqrt(h Y) out'); }
  near(F.hole(set.leak.holes[0]).v, 3.96, 0.005, 'the preset’s lowest hole: 3.96 m/s'); F.advance(5); near(F.level, 1.0, 1e-12, 'kept full: the level stays');
  const one = { kind: 'leak', leak: { W: 0.25, D: 0.25, H: 1.2, stand: 0.6, h: 1.1, keep: false, holes: [{ id: 'h1', y: 0.05, d: 0.03 }] } }, D = new Flow(one, env()), aA = Math.PI * 0.000225 / 0.0625;
  D.advance(20); near(Math.sqrt(D.level - 0.05), Math.sqrt(1.05) - aA * Math.sqrt(g / 2) * D.t, 1e-9, 'draining: sqrt(h) falls in a straight line (RK4 against the exact answer)');
  D.advance(400); ok(D.ended && Math.abs(D.level - 0.05) < 1e-9, 'until the water is down to the hole'); ok(D.events.some((e) => e.name === 'drained'), 'with a drained event'); }

// ---- the roof ----
{ const F = new Flow({ kind: 'roof', roof: { v: 32, A: 120, m: 3500 } }, env()), R = F.roof(); near(R.dp, 0.5 * AIR * 32 * 32, 1e-9, 'roof: delta p = ½ rho_air v²'); near(R.F, 614.4 * 120, 1e-6, 'lift = delta p A = 73.7 kN'); near(R.FG, 34300, 1e-9, 'F_G = m g'); ok(R.lifts, 'lifted off');
  near(0.5 * AIR * R.vMin * R.vMin * 120, R.FG, 1e-6, 'v_lift makes the lift equal F_G'); }

// ---- the gas ----
{ const G = new Gas({ gas: 'n2', N: 100, T: 300, Lx: 20e-9, seed: 7 }, env()); near(G.meanKE, 1.5 * KB * 300, 1e-30, 'mean ½ m v² = (3/2) k T exactly');
  const mom = ['vx', 'vy', 'vz'].map((k) => G.mol.reduce((s, q) => s + q[k], 0)); ok(mom.every((p) => Math.abs(p) < 1e-9), 'no drift: total momentum zero'); near(G.vrms, Math.sqrt(3 * KB * 300 / G.m), 1e-9, 'v_rms = sqrt(3 k T / m)');
  // the pressure from wall hits, over a long time, against N k T / V
  let J = 0; const T0 = G.t; for (let i = 0; i < 40000; i++) { G.step(0.05e-12); J += G.hits[G.hits.length - 1][1]; } const pm = J / (G.wallArea * (G.t - T0));
  near(pm / G.theory, 1, 0.05, 'over 2 ns the walls feel N k T / V (' + (pm / 1000).toFixed(2) + ' vs ' + (G.theory / 1000).toFixed(2) + ' kPa)');
  near(G.meanKE, 1.5 * KB * 300, 1e-30, 'and the bounces keep the kinetic energy');
  G.setT(600); near(G.meanKE, 1.5 * KB * 600, 1e-30, 'heated to 600 K: the mean kinetic energy doubles'); near(G.theory, 2 * 100 * KB * 300 / G.V, 1e-6, 'and so does N k T / V');
  G.setLx(10e-9); ok(G.mol.every((q) => q.x >= 0 && q.x <= 10e-9), 'the piston pushed in: every molecule inside'); near(G.theory, 100 * KB * 600 / (10e-9 * 400e-18), 1e-6, 'half the volume, twice the pressure');
  const He = new Gas({ gas: 'he', N: 100, T: 300, Lx: 20e-9, seed: 7 }, env()); near(He.vrms / new Gas({ gas: 'n2', N: 100, T: 300, Lx: 20e-9, seed: 7 }, env()).vrms, Math.sqrt(28 / 4), 1e-9, 'helium moves sqrt(28/4) = 2.65 times faster'); }

// ---- found while writing the leaky-tank, roof and gas tasks (2026-12-07) ----
// a leaky tank with no holes yet (a "build it" task starts so) keeps its level: it went to Infinity on Run
{ for (const keep of [true, false]) { const F = new Flow({ kind: 'leak', leak: { W: 0.5, D: 0.4, H: 1.2, stand: 0.6, h: 1, keep, holes: [] } }, env()); F.advance(2); ok(F.level === 1, 'no holes, ' + (keep ? 'kept full' : 'draining') + ': the level stays at 1 m (' + F.level + ')'); }
  // a tank that drains says so once per hole, and stops: "drained" came twice (the last step's level was a hair above the hole)
  const K = new Flow({ kind: 'leak', leak: { W: 0.5, D: 0.4, H: 1.2, stand: 0.6, h: 1.0, keep: false, holes: [{ id: 'h1', y: 0.2, d: 0.012 }, { id: 'h2', y: 0.5, d: 0.012 }, { id: 'h3', y: 0.8, d: 0.012 }] } }, env());
  for (let i = 0; i < 700 && !K.ended; i++) K.advance(1); ok(K.events.map((e) => e.name).join() === 'hole-dry,hole-dry,drained', 'draining: hole-dry, hole-dry, drained, once each (' + K.events.map((e) => e.name).join() + ')');
  near(K.level, 0.2, 1e-9, 'down to the lowest hole'); }
// the roof is on Earth: its air is Earth's (on the Moon the air above the roof was at −614 Pa, on Mars at −4.4 Pa)
{ const b = new Bench(); b.load({ scene: 'flow', planet: 'moon', flow: { kind: 'roof', roof: { v: 32, A: 120, m: 3500 } } }); ok(b.setup.planet === 'earth' && b.env.p0 === ATM, 'a roof set-up on the Moon opens on Earth');
  ok(!b.setPlanet('mars') && b.setup.planet === 'earth', 'and cannot be moved'); ok(b.model.roof().pOut > 0, 'the air above pushes with a positive pressure');
  b.load({ scene: 'flow', planet: 'moon', flow: { kind: 'leak' } }); ok(b.setup.planet === 'moon', 'a leaky tank can still go to the Moon');
  ok(b.sub.kind === 'leak' && b.sub.leak.holes.length === 3, '{ kind: leak } alone is filled in from the leaky-tank preset (it had no tank and crashed)'); }
// the gas's clock runs at 1 s on screen = 10 ps (whole 0.05 ps steps ran it 10% slow)
{ const b = new Bench(); b.loadPreset('gas'); b.play(); for (let i = 0; i < 60; i++) b.tick(1 / 60); near(b.time, 1e-11, 1e-17, 'one second on screen: 10 ps'); b.step(); near(b.time, 1e-11 + 1e-11 / 30, 1e-17, 'and Step adds 1/30 of that'); }

done('physics');
