// The engine against answers worked out by hand: every classic of a first course in forces.
const { V, Angle, Fmt, Scene, World, ok, near, done } = require('./load.js');
const g = 9.8, rad = Angle.rad;
const world = (els, opts) => new World(Scene.from({ els, opts }));
// a block resting on a surface, `along` metres from its start
const on = (s, along, b) => { const t = V.polar(s.angle), n = V.left(t), h = b.h == null ? 0.3 : b.h, c = V.add(V.at({ x: s.x, y: s.y }, t, along), V.mul(n, h / 2));
  return { t: 'block', ...b, x: c.x, y: c.y, angle: World.tilt(t) }; };
const kinds = (w, id) => w.forcesOn(id).map((f) => f.kind).sort().join(',');
const mag = (w, id, kind) => w.forcesOn(id).filter((f) => f.kind === kind).reduce((s, f) => s + V.len(f.F), 0);
const run = (w, t) => { w.advance(t); return w; };
const PRESET_WORLD = (key) => { const P = require('./load.js').PRESETS.find((p) => p.key === key); return new World(Scene.from({ els: P.els, opts: P.opts })); };

// ---- a block on an incline ----
for (const th of [15, 30, 50]) { const s = { t: 'surface', id: 1, x: 0, y: 0, angle: th, length: 4, muS: 0, muK: 0 };
  const w = world([s, on(s, 2, { id: 2, mass: 3 })]), a = w.accel(2), down = V.mul(V.polar(th), -1);
  near(V.dot(a, down), g * Math.sin(rad(th)), 1e-9, 'frictionless incline: a = g sin(theta), theta=' + th); near(V.dot(a, V.polar(th + 90)), 0, 1e-9, 'and no acceleration off the surface');
  near(mag(w, 2, 'normal'), 3 * g * Math.cos(rad(th)), 1e-9, 'n = m g cos(theta)'); ok(kinds(w, 2) === 'normal,weight', 'only weight and normal on a frictionless incline: ' + kinds(w, 2));
  // the block slides, and keeps to the surface
  run(w, 0.5); const b = w.body(2); near(V.dot(b.v, down), g * Math.sin(rad(th)) * 0.5, 1e-6, 'speed after 0.5 s'); near(V.dot(V.sub(b.p, { x: 0, y: 0 }), V.polar(th + 90)), 0.15, 1e-6, 'still resting on it'); }
for (const [th, muS, muK] of [[30, 0.2, 0.15], [30, 0.7, 0.5], [20, 0.36, 0.3], [40, 0.5, 0.42]]) {
  const s = { t: 'surface', id: 1, x: 0, y: 0, angle: th, length: 4, muS, muK }, w = world([s, on(s, 2.5, { id: 2, mass: 2 })]), a = V.dot(w.accel(2), V.mul(V.polar(th), -1)), tag = ' theta=' + th + ' muS=' + muS;
  if (Math.tan(rad(th)) <= muS) { near(a, 0, 1e-9, 'static friction holds it' + tag); near(mag(w, 2, 'static'), 2 * g * Math.sin(rad(th)), 1e-9, 'with f_s = m g sin(theta), not mu_s n' + tag); ok(kinds(w, 2) === 'normal,static,weight', 'static' + tag);
    run(w, 1); near(V.len(w.body(2).v), 0, 1e-9, 'and it stays put' + tag); }
  else { near(a, g * (Math.sin(rad(th)) - muK * Math.cos(rad(th))), 1e-9, 'it slides: a = g(sin - mu_k cos)' + tag); near(mag(w, 2, 'kinetic'), muK * 2 * g * Math.cos(rad(th)), 1e-9, 'f_k = mu_k n' + tag);
    run(w, 0.3); near(V.dot(w.accel(2), V.mul(V.polar(th), -1)), g * (Math.sin(rad(th)) - muK * Math.cos(rad(th))), 1e-6, 'and keeps that acceleration while sliding' + tag); } }

// ---- a block sliding to a stop on a level floor ----
{ const s = { t: 'surface', id: 1, x: -5, y: 0, angle: 0, length: 10, muS: 0.4, muK: 0.25 }, w = world([s, on(s, 2, { id: 2, mass: 1.5, vx: 3 })]);
  near(w.accel(2).x, -0.25 * g, 1e-9, 'sliding: a = -mu_k g'); const t = 3 / (0.25 * g); run(w, t + 0.5);
  near(w.body(2).v.x, 0, 1e-9, 'it stops'); near(w.body(2).p.x, -3 + 9 / (2 * 0.25 * g), 2e-3, 'after v^2 / (2 mu_k g)'); ok(kinds(w, 2) === 'normal,weight', 'and then only weight and normal act: ' + kinds(w, 2)); }

// ---- Atwood's machine ----
for (const [m1, m2] of [[2, 3], [5, 1.5], [1.2, 1.8]]) { const w = world([{ t: 'pulley', id: 1, x: 0, y: 3, r: 0.3 }, { t: 'block', id: 2, x: -0.3, y: 1.5, mass: m1 }, { t: 'block', id: 3, x: 0.3, y: 1.2, mass: m2 },
    { t: 'rope', id: 4, from: 2, to: 3, via: [1] }]), a = (m2 - m1) * g / (m1 + m2), T = 2 * m1 * m2 * g / (m1 + m2), tag = ' m1=' + m1 + ' m2=' + m2;
  near(w.accel(2).y, a, 1e-9, 'Atwood: a = (m2 - m1) g / (m1 + m2)' + tag); near(w.accel(3).y, -a, 1e-9, 'the other way for the other block' + tag); near(w.tension(4), T, 1e-9, 'T = 2 m1 m2 g / (m1 + m2)' + tag);
  ok(kinds(w, 2) === 'tension,weight', 'a hanging block: weight and tension' + tag);
  const E0 = w.energy().E; run(w, 0.4); near(w.body(2).v.y, a * 0.4, 1e-4, 'speed after 0.4 s' + tag); near(w.energy().E, E0, 2e-3 * Math.abs(E0) + 1e-3, 'energy is conserved' + tag); near(w.tension(4), T, 1e-6, 'tension unchanged while moving' + tag); }

// ---- a block on a table pulled by a hanging block ----
for (const [m1, m2, muS, muK] of [[4, 1, 0, 0], [4, 2.5, 0.3, 0.2], [4, 1, 0.3, 0.2], [3, 1.2, 0.4, 0.3]]) {
  const tbl = { t: 'surface', id: 1, x: -3, y: 1, angle: 0, length: 3, muS, muK }, b1 = on(tbl, 1.5, { id: 2, mass: m1 }), r = 0.08;
  const w = world([tbl, b1, { t: 'pulley', id: 3, x: 0.1, y: b1.y - r, r }, { t: 'block', id: 4, x: 0.1 + r, y: 0.3, mass: m2 }, { t: 'rope', id: 5, from: 2, to: 4, via: [3] }]), tag = ' m1=' + m1 + ' m2=' + m2 + ' mu=' + muS;
  if (m2 <= muS * m1) { near(w.accel(2).x, 0, 1e-9, 'held by static friction' + tag); near(w.tension(5), m2 * g, 1e-9, 'T = m2 g' + tag); near(mag(w, 2, 'static'), m2 * g, 1e-9, 'f_s = m2 g' + tag); }
  else { const a = (m2 - muK * m1) * g / (m1 + m2); near(w.accel(2).x, a, 1e-9, 'a = (m2 - mu_k m1) g / (m1 + m2)' + tag); near(w.accel(4).y, -a, 1e-9, 'the hanging block falls as fast' + tag);
    near(w.tension(5), m2 * (g - a), 1e-9, 'T = m2 (g - a)' + tag); run(w, 0.5); near(w.body(2).v.x, a * 0.5, 1e-4, 'speed after 0.5 s' + tag); } }

// ---- a block on an incline pulled up by a hanging block over a pulley at the top ----
{ const th = 30, s = { t: 'surface', id: 1, x: -3, y: 0, angle: th, length: 3, muS: 0.2, muK: 0.1 }, top = V.at({ x: -3, y: 0 }, V.polar(th), 3), r = 0.08, b1 = on(s, 1.5, { id: 2, mass: 2 });
  // the pulley sits so that the rope leaves the block parallel to the incline
  const pc = V.add(V.at(V.add(top, V.mul(V.polar(th + 90), 0.15)), V.polar(th), 0.1), V.mul(V.polar(th + 90), -r));
  const w = world([s, b1, { t: 'pulley', id: 3, x: pc.x, y: pc.y, r }, { t: 'block', id: 4, x: pc.x + 0.5, y: pc.y - 1.2, mass: 2.4 }, { t: 'rope', id: 5, from: 2, to: 4, via: [3] }]);
  // (the hanging block hangs straight down from the pulley's far side)
  const hang = w.body(4); hang.p = { x: w.ropes[0].geo.pts[w.ropes[0].geo.pts.length - 2].x, y: hang.p.y };
  // (0.2 m wide, so that it hangs clear of the back of the ramp's wedge: the default 0.4 m block would rub on it)
  const w2 = world([s, b1, { t: 'pulley', id: 3, x: pc.x, y: pc.y, r }, { t: 'block', id: 4, x: hang.p.x, y: pc.y - 1.2, mass: 2.4, w: 0.2 }, { t: 'rope', id: 5, from: 2, to: 4, via: [3] }]);
  const a = (2.4 - 2 * Math.sin(rad(th)) - 0.1 * 2 * Math.cos(rad(th))) * g / 4.4;
  near(V.dot(w2.accel(2), V.polar(th)), a, 2e-3, 'incline + hanging mass: a = (m2 - m1 sin - mu_k m1 cos) g / (m1 + m2)'); }

// ---- two blocks pushed together ----
{ const fl = { t: 'surface', id: 1, x: -5, y: 0, angle: 0, length: 10, muS: 0, muK: 0 }, A = on(fl, 3, { id: 2, mass: 3, w: 0.4 }), B = on(fl, 3.4, { id: 3, mass: 1.5, w: 0.4 });
  const w = world([fl, A, B, { t: 'push', id: 4, on: 2, F: 9, angle: 0 }]);
  near(w.accel(2).x, 9 / 4.5, 1e-9, 'pushed pair: a = F / (m1 + m2)'); near(w.accel(3).x, 9 / 4.5, 1e-9, 'both blocks together'); const floorN = w.forcesOn(3).filter((f) => f.kind === 'normal' && f.by && f.by.type === 'surface'); near(floorN.length ? floorN[0].F.y : NaN, 1.5 * g, 1e-9, 'block 2 feels the floor... ' + JSON.stringify(w.forcesOn(3).map((f) => [f.kind, f.by && f.by.type, Fmt.point(f.F, 3)])));
  const contact = w.forcesOn(3).filter((f) => f.kind === 'normal' && Math.abs(f.F.x) > 1e-9); ok(contact.length === 1, 'and a push from block 1'); near(contact[0].F.x, 1.5 * 9 / 4.5, 1e-9, 'of m2 F / (m1 + m2)');
  const back = w.forcesOn(2).filter((f) => f.kind === 'normal' && Math.abs(f.F.x) > 1e-9); near(back[0].F.x, -1.5 * 9 / 4.5, 1e-9, 'Newton\'s third law: block 1 is pushed back as hard'); }

// ---- stacked blocks, the bottom one pulled ----
for (const F of [6, 20, 40]) { const fl = { t: 'surface', id: 1, x: -5, y: 0, angle: 0, length: 10, muS: 0, muK: 0 }, m1 = 3, m2 = 1, muS = 0.5, muK = 0.3;
  const bot = on(fl, 3, { id: 2, mass: m1, w: 1, h: 0.3, muS, muK }), topB = { t: 'block', id: 3, x: bot.x, y: bot.y + 0.3, mass: m2, w: 0.4, h: 0.3 };
  const w = world([fl, bot, topB, { t: 'push', id: 4, on: 2, F, angle: 0 }]), tag = ' F=' + F;
  if (F / (m1 + m2) <= muS * g) { near(w.accel(2).x, F / (m1 + m2), 1e-9, 'stacked, no slipping: a = F / (m1 + m2)' + tag); near(w.accel(3).x, F / (m1 + m2), 1e-9, 'the top block keeps up' + tag); near(mag(w, 3, 'static'), m2 * F / (m1 + m2), 1e-9, 'pulled along by static friction m2 a' + tag); }
  else { near(w.accel(3).x, muK * g, 1e-9, 'the top block slips: a = mu_k g' + tag); near(w.accel(2).x, (F - muK * m2 * g) / m1, 1e-9, 'the bottom one: (F - mu_k m2 g) / m1' + tag); ok(mag(w, 3, 'kinetic') > 0, 'kinetic friction between them' + tag); } }

// ---- a block pressed against a wall ----
for (const [F, muS] of [[40, 0.6], [20, 0.6]]) { const m = 2, wall = { t: 'surface', id: 1, x: 0, y: 0, angle: 90, length: 3, muS, muK: 0.4 }, w = world([wall, { t: 'block', id: 2, x: -0.2, y: 1.5, mass: m, w: 0.4 }, { t: 'push', id: 3, on: 2, F, angle: 0 }]), tag = ' F=' + F;
  if (muS * F >= m * g) { near(V.len(w.accel(2)), 0, 1e-9, 'pressed against a wall: static friction holds it' + tag); near(mag(w, 2, 'static'), m * g, 1e-9, 'f_s = m g' + tag); near(mag(w, 2, 'normal'), F, 1e-9, 'n = F' + tag); }
  else { near(w.accel(2).y, -(g - 0.4 * F / m), 1e-9, 'it slides down: a = g - mu_k F / m' + tag); } }

// the wall's normal force is the push; static friction holds the block while mu_s F >= m g; otherwise a = g - mu_k F / m
// (walls facing left and right, over a range of masses and coefficients, against the hand calculation, at rest and after sliding)
{ const mk = (o) => { const L = o.right ? -1 : 1, wall = o.right ? { x: 0, y: 6, angle: 270 } : { x: 0, y: 0, angle: 90 };
    return world([{ t: 'surface', id: 1, ...wall, length: 6, muS: o.muS, muK: o.muK }, { t: 'block', id: 2, x: -0.2 * L, y: 4.5, mass: o.m, w: 0.4 }, { t: 'push', id: 3, on: 2, F: o.F, angle: o.angle == null ? (o.right ? 180 : 0) : o.angle }]); };
  const fx = (w, kind) => { const f = w.forcesOn(2).find((q) => q.kind === kind); return f ? f.F : { x: 0, y: 0 }; };
  let held = 0, slid = 0; for (const right of [false, true]) for (const m of [0.7, 2, 5.5]) for (const F of [6, 23, 47, 130]) for (const [muS, muK] of [[0.35, 0.2], [0.6, 0.45]]) { const w = mk({ right, m, F, muS, muK }), tag = ' (' + [right ? 'right' : 'left', m, F, muS] + ')';
    near(fx(w, 'normal').x, right ? F : -F, 1e-9, 'the wall pushes back with exactly the push' + tag); near(fx(w, 'normal').y, 0, 1e-12, 'straight out of the wall' + tag);
    if (muS * F >= m * g) { held++; near(fx(w, 'static').y, m * g, 1e-9, 'held: f_s = m g, up' + tag); ok(!fx(w, 'kinetic').y, 'no kinetic friction' + tag); run(w, 0.5); near(w.body(2).p.y, 4.5, 1e-9, 'it does not move' + tag); }
    else { slid++; const a = g - muK * F / m; near(fx(w, 'kinetic').y, muK * F, 1e-9, 'sliding: f_k = mu_k F, up' + tag); near(w.accel(2).y, -a, 1e-9, 'a = g - mu_k F / m' + tag); run(w, 0.4); near(w.body(2).p.y, 4.5 - a * 0.08, 1e-6, 'it has slid a t^2 / 2' + tag); near(w.body(2).p.x, right ? 0.2 : -0.2, 1e-9, 'still against the wall' + tag); } }
  ok(held >= 12 && slid >= 12, 'both cases met (' + held + ' held, ' + slid + ' slid)');
  // on the edge of slipping: a hair more push than m g / mu_s holds, a hair less slides
  const F0 = 2 * g / 0.6; near(mk({ m: 2, F: F0 * 1.0001, muS: 0.6, muK: 0.4 }).accel(2).y, 0, 1e-9, 'just enough push holds it'); ok(mk({ m: 2, F: F0 * 0.9999, muS: 0.6, muK: 0.4 }).accel(2).y < -3, 'just too little, and it slides');
  // no friction: it falls as if the wall were not there, but the wall still pushes back
  const s = mk({ m: 2, F: 40, muS: 0, muK: 0 }); near(s.accel(2).y, -g, 1e-9, 'a frictionless wall cannot hold it up'); near(fx(s, 'normal').x, -40, 1e-9, 'but still pushes back');
  // a slanted push: only its horizontal part presses; f_s makes up the rest, up or down
  for (const [F, th] of [[40, 20], [40, 50], [30, -25]]) { const w = mk({ m: 2, F, muS: 0.9, muK: 0.4, angle: th }), need = 2 * g - F * Math.sin(rad(th)); near(fx(w, 'normal').x, -F * Math.cos(rad(th)), 1e-9, 'slanted push ' + th + ': F_N = F cos'); ok(Math.abs(need) <= 0.9 * F * Math.cos(rad(th)) ? Math.abs(fx(w, 'static').y - need) < 1e-9 : Math.abs(w.accel(2).y) > 0.01, 'and f_s is what is missing (' + need.toFixed(1) + ' N)'); }
  // pulled away from the wall it leaves: no normal force
  const p = mk({ m: 2, F: 10, muS: 0.6, muK: 0.4, angle: 180 }); ok(kinds(p, 2) === 'applied,weight', 'pulled away: no force from the wall'); }
// a crate on a floor pushed into a wall: two normal forces, each what its own direction needs, rough floor or not
for (const mu of [[0, 0], [0.4, 0.3]]) { const fl = { t: 'surface', id: 1, x: -4, y: 0, angle: 0, length: 4, muS: mu[0], muK: mu[1] }, w = world([fl, { t: 'surface', id: 2, x: 0, y: 0, angle: 90, length: 2, muS: 0, muK: 0 }, { t: 'block', id: 3, x: -0.3, y: 0.25, mass: 3, w: 0.6, h: 0.5 }, { t: 'push', id: 4, on: 3, F: 18, angle: 0 }]);
  const by = (id) => w.forcesOn(3).filter((f) => f.kind === 'normal' && f.by.id === id).reduce((s, f) => V.add(s, f.F), { x: 0, y: 0 }); near(by(1).y, 3 * g, 1e-9, 'floor and wall: the floor holds it up'); near(V.len(w.accel(3)), 0, 1e-9, 'and it stays'); if (!mu[0]) near(by(2).x, -18, 1e-9, 'the wall pushes back 18 N');
  run(w, 1); near(V.len(w.body(3).v), 0, 1e-9, 'for good'); }

// ---- springs ----
{ const fl = { t: 'surface', id: 1, x: -5, y: 0, angle: 0, length: 10, muS: 0, muK: 0 }, k = 50, m = 2, x0 = 0.3, b = on(fl, 5 + x0, { id: 3, mass: m });
  const w = world([fl, { t: 'anchor', id: 2, x: -1, y: b.y }, b, { t: 'spring', id: 4, from: 2, to: 3, k, rest: 1 }]);
  near(w.accel(3).x, -k * x0 / m, 1e-9, 'Hooke: a = -k x / m'); let last = w.body(3).v.x, t0 = null, crossings = [];
  for (let i = 0; i < 4000 && crossings.length < 3; i++) { w.step(World.H); const v = w.body(3).v.x; if (last < 0 && v >= 0 || last > 0 && v <= 0) crossings.push(w.t); last = v; }
  near(crossings[2] - crossings[0], 2 * Math.PI * Math.sqrt(m / k), 2e-3, 'period 2 pi sqrt(m / k)'); near(w.body(3).p.x, -0.3, 1e-3, 'at the far end again, a period on, with no energy gained'); }
{ const k = 40, m = 1.6, w = world([{ t: 'anchor', id: 1, x: 0, y: 4 }, { t: 'block', id: 2, x: 0, y: 4 - 1 - m * g / k, mass: m }, { t: 'spring', id: 3, from: 1, to: 2, k, rest: 1 }]);
  near(V.len(w.accel(2)), 0, 1e-9, 'a hanging spring at rest stretches m g / k'); }

// ---- free flight, and landing ----
{ const w = world([{ t: 'block', id: 1, x: 0, y: 4, vx: 2, vy: 3 }]); run(w, 0.5); near(w.body(1).p.x, 1, 1e-9, 'projectile: x = v_x t'); near(w.body(1).p.y, 4 + 1.5 - g * 0.125, 1e-9, 'y = y0 + v_y t - g t^2 / 2'); }
{ const w = world([{ t: 'surface', id: 1, x: -3, y: 0, angle: 0, length: 6, muS: 0.5, muK: 0.4 }, { t: 'block', id: 2, x: 0, y: 2, mass: 2 }]); run(w, 1);
  near(w.body(2).p.y, 0.15, 1e-6, 'a dropped block lands on the floor'); near(V.len(w.body(2).v), 0, 1e-6, 'and stops there'); near(mag(w, 2, 'normal'), 2 * g, 1e-6, 'and then n = m g'); }
{ const tbl = { t: 'surface', id: 1, x: -2, y: 1, angle: 0, length: 2, muS: 0, muK: 0 }, w = world([tbl, on(tbl, 1.8, { id: 2, mass: 1, vx: 1.5 })]); run(w, 0.5);
  ok(w.body(2).p.x > 0.5 && w.body(2).p.y < 1, 'a block sliding off a table edge falls: ' + Fmt.point(w.body(2).p, 2)); }

// ---- a pendulum ----
{ const L = 1.2, th = 8, w = world([{ t: 'anchor', id: 1, x: 0, y: 4 }, { t: 'block', id: 2, x: L * Math.sin(rad(th)), y: 4 - L * Math.cos(rad(th)), mass: 1, w: 0.1, h: 0.1 }, { t: 'rope', id: 3, from: 1, to: 2, via: [] }]);
  let last = w.body(2).v.x, cr = []; for (let i = 0; i < 5000 && cr.length < 3; i++) { w.step(World.H); const v = w.body(2).v.x; if (last < 0 && v >= 0 || last > 0 && v <= 0) cr.push(w.t); last = v; }
  near(cr[2] - cr[0], 2 * Math.PI * Math.sqrt(L / g) * (1 + rad(th) ** 2 / 16), 3e-3, 'a block on a rope swings with the pendulum period');
  near(V.dist(w.body(2).p, { x: 0, y: 4 }), L, 1e-4, 'and its rope keeps its length'); }

// ---- a rope that goes slack ----
{ const fl = { t: 'surface', id: 1, x: -5, y: 0, angle: 0, length: 10, muS: 0, muK: 0 }, b = on(fl, 6, { id: 3, mass: 1, vx: -1 });
  const w = world([fl, { t: 'anchor', id: 2, x: 0, y: b.y }, b, { t: 'rope', id: 4, from: 2, to: 3, via: [] }]); run(w, 0.5);
  near(w.body(3).v.x, -1, 1e-9, 'moving toward its anchor, the rope goes slack and pulls nothing'); near(w.tension(4), 0, 1e-12, 'T = 0');
  const w2 = world([fl, { t: 'anchor', id: 2, x: 0, y: b.y }, { ...b, vx: 1 }, { t: 'rope', id: 4, from: 2, to: 3, via: [] }]); run(w2, 0.1);
  near(w2.body(3).v.x, 0, 1e-4, 'moving away, the rope snaps taut and stops it'); }

// ---- a taut rope a whisker short, both its ends at rest on something (regression, 2026-12-07) ----
// The ramp-with-a-pulley preset: the hanging block lands, the ramp block bounces to a stop. The rope ends up a fraction of
// a millimetre short of its length; the drift correction used to push it back out, which no resting block could do, and
// the block was left "sliding" at zero speed with kinetic friction and a net force for ever.
{ const P = require('./load.js').PRESET('rampPulley'), w = new World(Scene.from({ els: P.els })); run(w, 5);
  const b = w.body(2), a = w.accel(2); near(V.len(b.v), 0, 1e-9, 'ramp + pulley, landed: the ramp block is at rest'); near(V.len(a), 0, 1e-6, 'and its acceleration is zero');
  ok(!w.forcesOn(2).some((f) => f.kind === 'kinetic'), 'no kinetic friction on a block at rest'); near(w.tension(5), 3 * g * Math.sin(rad(30)), 1e-6, 'T = m g sin(theta): static friction is not needed'); }

// ---- two stacked blocks sliding together stop together (regression, 2026-12-07) ----
// The floor contact stopped the bottom block alone; the top one, stuck to it, kept a whisker of speed, and the pair was
// left trading that whisker back and forth for ever: at rest, yet with kinetic friction and accelerations of metres per s².
{ const fl = { t: 'surface', id: 1, x: -5, y: 0, angle: 0, length: 10, muS: 0.108, muK: 0.108 }, lo = on(fl, 5, { id: 3, mass: 5, vx: 1.68 }), hi = { ...lo, id: 4, y: lo.y + 0.3 };
  const w = world([fl, lo, hi]); run(w, 0.5); near(w.body(4).v.x, w.body(3).v.x, 1e-9, 'stacked pair on a rough floor: they slide as one'); run(w, 2);
  ok([3, 4].every((id) => V.len(w.body(id).v) < 1e-9 && V.len(w.accel(id)) < 1e-9), 'and stop as one: both at rest, no acceleration');
  ok(![3, 4].some((id) => w.forcesOn(id).some((f) => f.kind === 'kinetic')), 'no kinetic friction once stopped'); }

// ---- μk typed bigger than μs (regression, 2026-12-07): static friction counts as at least μk, so nothing chatters ----
{ const fl = { t: 'surface', id: 1, x: -5, y: 0, angle: 0, length: 10, muS: 0.1, muK: 0.5 }, b = on(fl, 5, { id: 2, mass: 2 });
  const w = world([fl, b, { t: 'push', id: 3, on: 2, F: 6, angle: 0 }]); run(w, 1); near(V.len(w.body(2).v), 0, 1e-9, 'pushed with 6 N, between μs m g (1.96 N) and μk m g (9.8 N): it does not move');
  near(V.len(w.accel(2)), 0, 1e-9, 'and its acceleration is zero (it used to chatter between sliding and sticking)'); near(mag(w, 2, 'static'), 6, 1e-9, 'static friction 6 N holds it');
  const r = { t: 'surface', id: 1, x: -4, y: 0, angle: 30, length: 3, muS: 0.25, muK: 0.25 }, lo = on(r, 1.5, { id: 3, mass: 3, w: 0.8, h: 0.3, muS: 0, muK: 0.3 }), n = V.polar(120);
  const hi = { t: 'block', id: 4, mass: 100, w: 0.3, h: 0.3, x: lo.x + n.x * 0.3, y: lo.y + n.y * 0.3, angle: 30 }, w2 = world([r, lo, hi]); run(w2, 0.5);
  const down = V.mul(V.polar(30), -1), a3 = V.dot(w2.accel(3), down), a4 = V.dot(w2.accel(4), down), want = 9.8 * (0.5 - 0.25 * Math.cos(rad(30)));
  near(a3, want, 1e-6, '100 kg on 3 kg on a ramp, faces μs 0 < μk 0.3: they slide down together, a = g (sin θ − μk cos θ)'); near(a4, want, 1e-6, 'the top block too'); }

// ---- A rope that jerks taut (Seth, 2026-12-07): starting speeds a taut rope cannot allow, or a slack rope pulled tight,
// end in a perfectly inelastic jerk. The impulse is the same size at both ends (ideal rope, ideal pulley), so the ends
// leave with one speed along the rope, from momentum along it; the kinetic energy lost shows as thermal energy, and the
// tension is never the impulsive one. Hand calculations: ----
{ const thermal = (w) => w.E0 + w.W - w.energy().E;
  // (1) frictionless table, the 4 kg block sent away from the pulley at 3 m/s, 1.5 kg hanging at rest: they leave at
  // 4 x 3 / 5.5 = 2.1818 m/s together, losing 18 - 0.5 x 5.5 x 2.1818^2 = 4.909 J; then T = m1 m2 g / (m1 + m2) = 10.69 N
  const tbl = { t: 'surface', id: 1, x: -3, y: 1, angle: 0, length: 3, muS: 0, muK: 0 };
  const w = world([tbl, on(tbl, 1.5, { id: 2, mass: 4, vx: -3 }), { t: 'pulley', id: 3, x: 0.1, y: 1.07, r: 0.08 }, { t: 'block', id: 4, x: 0.18, y: 0.3, mass: 1.5 }, { t: 'rope', id: 5, from: 2, to: 4, via: [3] }]);
  near(w.body(2).v.x, -12 / 5.5, 1e-9, 'jerk at the start: the table block leaves at m1 v / (m1 + m2)'); near(w.body(4).v.y, 12 / 5.5, 1e-9, 'and the hanging block rises at the same speed');
  near(thermal(w), 18 - 0.5 * 5.5 * (12 / 5.5) ** 2, 1e-9, 'the kinetic energy lost (4.909 J) is thermal energy at t = 0'); near(w.tension(5), 4 * 1.5 * g / 5.5, 1e-9, 'and the tension is the ordinary one (10.69 N), never the jerk');
  ok(w.notes.length === 1 && w.notes[0].what === 'jerk' && w.notes[0].t === 0 && w.notes[0].ends.join() === '2,4', 'the jerk is noted, at t = 0, for both blocks');
  const E = w.energy().E + thermal(w); run(w, 0.3); near(w.energy().E + thermal(w), E, 1e-9, 'and the books balance afterwards');
  // the example found in testing: the table preset with the table block typed at -20 m/s. 4 x 20 / 5.5 = 14.545 m/s; T = 8.55 N
  const P = require('./load.js').PRESET('table'), els = JSON.parse(JSON.stringify(P.els)); els.find((e) => e.id === 2).vx = -20; const w2 = world(els);
  near(w2.body(2).v.x, -80 / 5.5, 1e-9, 'table preset at -20 m/s: 14.545 m/s after the jerk'); near(w2.tension(5), 1.5 * (g - (1.5 * g + 0.2 * 4 * g) / 5.5), 1e-9, 'tension 8.55 N (the block slows at (m2 g + mu_k m1 g) / (m1 + m2)), not hundreds');
  near(thermal(w2), 800 - 0.5 * 5.5 * (80 / 5.5) ** 2, 1e-9, '218.2 J lost in the jerk');
  // (2) Atwood, 2 kg and 3 kg, the 3 kg block thrown up at 2 m/s: the rope goes slack (tension zero), the 2 kg block falls
  // freely, and at t = 2/g the slack is gone with the 2 kg block moving down at 2 m/s and the 3 kg at rest. They leave at
  // 2 x 2 / 5 = 0.8 m/s, losing 4 - 1.6 = 2.4 J.
  const w3 = world([{ t: 'pulley', id: 1, x: 0, y: 3, r: 0.3 }, { t: 'block', id: 2, x: -0.3, y: 1.5, mass: 2 }, { t: 'block', id: 3, x: 0.3, y: 1.2, mass: 3, vy: 2 }, { t: 'rope', id: 4, from: 2, to: 3, via: [1] }]);
  ok(w3.tension(4) === 0 && !w3.sol.ropes[0].taut && w3.notes.length === 0, 'thrown so the rope goes slack: no tension, no jerk at the start'); near(w3.accel(2).y, -g, 1e-9, 'the 2 kg block falls freely');
  let maxT = 0; while (!w3.notes.length && w3.t < 0.4) { run(w3, 1 / 600); maxT = Math.max(maxT, w3.tension(4)); }
  near(w3.notes.length && w3.notes[0].t, 2 / g, 2e-3, 'the rope jerks taut at t = 2/g'); near(w3.body(2).v.y, -0.8, 0.01, 'the 2 kg block then moves down at 0.8 m/s'); near(w3.body(3).v.y, 0.8, 0.01, 'and the 3 kg block up at 0.8 m/s');
  near(thermal(w3), 2.4, 0.05, '2.4 J lost in the jerk (the rope counts as taut 2 mm early)'); ok(maxT < 2 * 2 * 3 * g / 5, 'the tension shown is never the impulsive one: ' + maxT);
  near(w3.tension(4), 2 * 2 * 3 * g / 5, 1e-6, 'after it, the Atwood tension 2 m1 m2 g / (m1 + m2)');
  // (3) a pendulum bob sent outward (1.5 m/s across, 2 m/s straight away from the anchor): the rope takes the 2 m/s; m (2^2)/2 = 2.4 J
  const w4 = world([{ t: 'anchor', id: 1, x: 0, y: 3 }, { t: 'block', id: 2, x: 0, y: 1.5, mass: 1.2, w: 0.2, h: 0.2, vx: 1.5, vy: -2 }, { t: 'rope', id: 3, from: 1, to: 2, via: [] }]);
  near(w4.body(2).v.x, 1.5, 1e-9, 'pendulum: the speed across the rope is kept'); near(w4.body(2).v.y, 0, 1e-9, 'the speed along it is gone'); near(thermal(w4), 2.4, 1e-9, '2.4 J lost');
  near(w4.tension(3), 1.2 * (g + 1.5 * 1.5 / 1.5), 1e-9, 'T = m g + m v^2 / L, not the jerk');
  // (4) the rope runs down from a block on a rough floor (mu_k 0.5) to a pulley below: the jerk also presses the block into
  // the floor, so the floor's normal impulse J = -u_y P and friction 0.5 J act in the same instant. With u the rope's
  // direction at the block and v0 = -3 m/s: P = -u_x v0 / (1/m2 + u_x (u_x - mu u_y) / m1), and the ends move at one speed.
  const w5 = world([{ t: 'surface', id: 1, x: -4, y: 1, angle: 0, length: 4, muS: 0.6, muK: 0.5 }, { t: 'block', id: 2, x: -2, y: 1.15, mass: 2, vx: -3 }, { t: 'pulley', id: 3, x: 0.5, y: 0.2, r: 0.1 },
    { t: 'block', id: 4, x: 0.6, y: -0.5, mass: 1 }, { t: 'rope', id: 5, from: 2, to: 4, via: [3] }]), u = w5.ropes[0].geo.pullA, Pj = 3 * u.x / (1 + u.x * (u.x - 0.5 * u.y) / 2);
  near(w5.body(4).v.y, Pj, 1e-9, 'rope into a rough floor: the hanging block leaves at P / m2 (' + Pj.toFixed(4) + ' m/s)'); near(w5.body(2).v.x, -3 + (u.x - 0.5 * u.y) * Pj / 2, 1e-9, 'the block keeps -3 + (u_x - mu u_y) P / m1');
  near(w5.body(2).v.y, 0, 1e-9, 'and stays on the floor'); near(-u.x * w5.body(2).v.x - w5.body(4).v.y, 0, 1e-9, 'the ends move at one speed along the rope'); }

// ---- impact friction (Seth, 2026-12-07): landing on a rough surface, the surface grips with a friction impulse up to
// mu_k J_n, against the slide and never past stopping it. ----
{ const thermal = (w) => w.E0 + w.W - w.energy().E, fl = { t: 'surface', id: 1, x: -5, y: 0, angle: 0, length: 10, muS: 0.6, muK: 0.5 };
  // at t = 0: 4 m/s down, 3 m/s across on mu_k = 0.5: it leaves at 3 - 0.5 x 4 = 1 m/s across, losing 25 - 1 = 24 J (2 kg)
  let w = world([fl, on(fl, 2, { id: 2, mass: 2, vx: 3, vy: -4 })]); near(w.body(2).v.x, 1, 1e-9, 'landing at 4 m/s down and 3 m/s across, mu_k 0.5: 1 m/s across'); near(w.body(2).v.y, 0, 1e-9, 'no bounce');
  near(thermal(w), 24, 1e-9, 'the 24 J lost is thermal energy');
  // dropped from h = 16 / (2 g) with 3 m/s across: lands at 4 m/s (to within a step)
  w = world([fl, { t: 'block', id: 2, x: -3, y: 0.15 + 16 / (2 * g), mass: 2, vx: 3 }]); let vy = 0; while (w.t < 1) { vy = w.body(2).v.y; run(w, 1 / 600); if (w.t > 0.1 && Math.abs(w.body(2).v.y) < 1e-9) break; }
  near(w.body(2).v.x, 3 - 0.5 * (Math.abs(vy) + g / 600), 1e-9, 'dropped onto it: v_x after = 3 - mu_k |v_y| (' + (3 - 0.5 * Math.abs(vy)).toFixed(3) + ' m/s)'); near(Math.abs(vy), 4, 0.02, 'landing at 4 m/s');
  // only up to stopping the slide: 1 m/s across onto mu_k 0.5 at 4 m/s down stops it dead
  w = world([fl, on(fl, 2, { id: 2, mass: 2, vx: 1, vy: -4 })]); near(w.body(2).v.x, 0, 1e-12, 'a friction impulse never more than stops the slide');
  // frictionless: nothing changes across
  w = world([{ ...fl, muS: 0, muK: 0 }, on(fl, 2, { id: 2, mass: 2, vx: 3, vy: -4 })]); near(w.body(2).v.x, 3, 1e-12, 'mu = 0: the speed across is kept');
  // block on block: 1 kg landing at 4 m/s down, 3 m/s across on a 2 kg block (faces mu_k 0.3) on a frictionless floor.
  // J_n = 4 N s, friction impulse 0.3 x 4 = 1.2 N s: top 3 - 1.2 = 1.8 m/s, bottom 1.2 / 2 = 0.6 m/s (momentum 3 kept)
  w = world([{ ...fl, muS: 0, muK: 0 }, on(fl, 2, { id: 2, mass: 2, w: 1.2, muS: 0.4, muK: 0.3 }), { t: 'block', id: 3, x: -3, y: 0.45, mass: 1, vx: 3, vy: -4 }]);
  near(w.body(3).v.x, 1.8, 1e-4, 'block landing on a block: the top one leaves at 1.8 m/s'); near(w.body(2).v.x, 0.6, 1e-4, 'the bottom one is dragged to 0.6 m/s');
  near(w.body(3).v.x * 1 + w.body(2).v.x * 2, 3, 1e-9, 'momentum across is kept'); }

// ---- nothing blows up ----
{ let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  for (let trial = 0; trial < 60; trial++) { const els = [{ t: 'surface', id: 1, x: -5, y: 0, angle: 0, length: 10, muS: rnd(), muK: rnd() * 0.5 }, { t: 'surface', id: 2, x: -4, y: 0, angle: 10 + rnd() * 50, length: 3, muS: rnd(), muK: rnd() * 0.5 }];
    for (let i = 0; i < 3; i++) els.push({ t: 'block', id: 10 + i, x: -4 + rnd() * 8, y: 0.2 + rnd() * 3, mass: 0.5 + rnd() * 4, vx: rnd() * 4 - 2 });
    els.push({ t: 'pulley', id: 20, x: rnd() * 2, y: 4, r: 0.1 }, { t: 'rope', id: 21, from: 10, to: 11, via: [20] }, { t: 'spring', id: 22, from: 11, to: 12, k: 20 + rnd() * 100, rest: 0.5 + rnd() });
    const w = world(els); run(w, 2); ok(w.bodies.every((b) => [b.p.x, b.p.y, b.v.x, b.v.y].every(isFinite)), 'finite after 2 s, trial ' + trial); } }

// ---- (2026-12-07, Seth: "nothing may pass through a solid") every solid is solid all through while the clock runs:
// a ramp's whole wedge, a surface's whole slab (ends and underside), every block's whole box, tilted or not ----
{ // how deep anything is inside anything (World.depth: separating axes), 0 if clear
  const deepest = (w) => { let m = 0; for (const b of w.bodies) if (!b.gone) { for (const S of w.solids) m = Math.max(m, World.depth(b, b.ang, S.pts)); for (const o of w.bodies) if (o !== b && !o.gone) m = Math.max(m, World.depth(b, b.ang, o.el.corners(o.p, o.ang))); } return m; };
  const watch = (w, T) => { let m = 0; for (let i = 0; i < Math.round(T * 600) && !w.stopped; i++) { w.steps(1 / 600); m = Math.max(m, deepest(w)); } return m; };
  const by = (w, id, kind, from) => w.forcesOn(id).filter((f) => f.kind === kind && (!from || (f.by && f.by.id === from))).reduce((s, f) => V.add(s, f.F), { x: 0, y: 0 });
  const heat = (w) => w.E0 + w.W - w.energy().E;
  // the back of a ramp's wedge: a 2 kg block slides at 3 m/s along a rough floor (mu_k 0.3) into it. It loses
  // mu_k m g d = 7.068 J to friction over the d = 1.202 m to the wedge, arrives at sqrt(9 - 2 (2.94)(1.202)) = 1.390 m/s, and
  // stops dead there (the last 1.932 J to heat): it does not go into the wedge.
  const ramp = { t: 'surface', id: 1, x: -2, y: 0, angle: 30, length: 3, muS: 0, muK: 0 }, hi = V.at({ x: -2, y: 0 }, V.polar(30), 3), fl = { t: 'surface', id: 2, x: hi.x, y: 0, angle: 0, length: 4, muS: 0.4, muK: 0.3 };
  { const w = world([ramp, fl, { t: 'block', id: 3, x: 2, y: 0.15, mass: 2, w: 0.4, h: 0.3, vx: -3 }]); const d = watch(w, 2), b = w.body(3);
    near(b.p.x, hi.x + 0.2, 1e-9, 'back of a wedge: the block stops against it'); near(V.len(b.v), 0, 1e-9, 'and stays stopped'); ok(d < 1e-6, 'never inside the wedge (deepest ' + d + ')');
    near(heat(w), 9, 1e-6, 'all 9 J of its kinetic energy is heat: friction 7.068 J, the stop 1.932 J'); }
  // pushed against it with 10 N: the wedge's back pushes back with F_N = 10 N, and the floor needs no friction
  { const w = world([ramp, fl, { t: 'block', id: 3, x: hi.x + 0.2, y: 0.15, mass: 2, w: 0.4, h: 0.3 }, { t: 'push', id: 4, on: 3, F: 10, angle: 180 }]); watch(w, 1);
    near(by(w, 3, 'normal', 1).x, 10, 1e-9, 'pushed into the back of the wedge: F_N = the push, 10 N'); near(by(w, 3, 'normal', 1).y, 0, 1e-9, 'horizontal');
    near(V.len(by(w, 3, 'static')), 0, 1e-9, 'no friction needed'); near(by(w, 3, 'normal', 2).y, 2 * g, 1e-9, 'the floor holds up m g'); near(w.body(3).p.x, hi.x + 0.2, 1e-9, 'it stays where it is'); }
  // a wall, from the front and from behind, at 20 m/s: stopped at the face (and the back of the 0.1 m slab)
  for (const [x0, vx, stop] of [[0, 20, 1.8], [4, -20, 2.3]]) { const w = world([{ t: 'surface', id: 1, x: 2, y: 0, angle: 90, length: 4 }, { t: 'block', id: 2, x: x0, y: 2, mass: 1, w: 0.4, h: 0.3, vx }]);
    const d = watch(w, 0.4); near(w.body(2).p.x, stop, 1e-9, 'a block thrown at a wall at ' + vx + ' m/s stops at it'); ok(d < 1e-6, 'and never goes into it (' + d + ')'); ok(heat(w) >= 200 - 1e-6, 'its 200 J of sideways kinetic energy is heat'); }
  // 2000 N on 50 g (40 000 m/s²): still stopped by the wall (the clock takes smaller steps while anything moves fast)
  { const w = world([{ t: 'surface', id: 1, x: 2, y: -1, angle: 90, length: 7 }, { t: 'block', id: 2, x: 0, y: 2, mass: 0.05, w: 0.1, h: 0.1 }, { t: 'push', id: 3, on: 2, F: 2000, angle: 0 }]);
    const d = watch(w, 0.3); near(w.body(2).p.x, 1.95, 1e-9, '2000 N on 50 g: held against the wall, not through it'); ok(d < 1e-6, 'never inside (' + d + ')'); near(by(w, 2, 'normal', 1).x, -2000, 1e-6, 'F_N = 2000 N'); }
  // falling onto a ramp's slope: lands, takes its tilt, and slides at g (sin - mu_k cos), as before
  { const r = { t: 'surface', id: 1, x: -2, y: 0, angle: 30, length: 4, muS: 0.3, muK: 0.2 }, w = world([r, { t: 'block', id: 2, x: 0, y: 2.5, mass: 2 }]); const d = watch(w, 0.9);
    near(w.body(2).ang, 30, 1e-9, 'a block dropped on a ramp lands with its tilt'); near(V.dot(w.accel(2), V.polar(210)), g * (0.5 - 0.2 * Math.cos(rad(30))), 1e-9, 'and slides at g (sin - mu_k cos) = 3.2026 m/s²'); ok(d < 1e-6, 'never inside the ramp'); }
  // up under a table: thrown up at 5 m/s from 0.75 m below it, it stops at the underside (centre 1.25 m), losing the
  // 0.5 (2)(25 - 2 (9.8)(0.75)) = 10.3 J it still had; pushed up with 30 N it is held there with F_N = 30 - 19.6 = 10.4 N, down
  const tbl = { t: 'surface', id: 1, x: -1, y: 1.5, angle: 0, length: 2 };
  { const w = world([tbl, { t: 'block', id: 2, x: 0, y: 0.5, mass: 2, vy: 5 }]); let top = -9; for (let i = 0; i < 300; i++) { w.steps(1 / 600); top = Math.max(top, w.body(2).p.y); }
    near(top, 1.25, 1e-9, 'thrown up under a table: stops at its underside'); near(heat(w), 10.3, 1e-6, 'the 10.3 J it hits with is heat'); }
  { const w = world([tbl, { t: 'block', id: 2, x: 0, y: 0.5, mass: 2 }, { t: 'push', id: 3, on: 2, F: 30, angle: 90 }]); const d = watch(w, 2);
    near(w.body(2).p.y, 1.25, 1e-9, 'pushed up: held against the underside'); near(by(w, 2, 'normal', 1).y, -10.4, 1e-9, 'F_N = F - m g = 10.4 N, down'); ok(d < 1e-6, 'never inside the table'); }
  // off a table's edge: slow, it tips over the corner and falls; fast, it flies off nose down. Never into the table.
  for (const v of [0.3, 1, 2.2]) { const w = world([{ t: 'surface', id: 1, x: -3, y: 1.5, angle: 0, length: 2.2, muS: 0, muK: 0 }, { t: 'surface', id: 2, x: -3, y: 0, angle: 0, length: 6 }, { t: 'block', id: 3, x: -1.2, y: 1.65, mass: 1, w: 0.4, h: 0.3, vx: v }]);
    let d = 0, least = 0; for (let i = 0; i < 3000 && !w.stopped; i++) { w.steps(1 / 600); d = Math.max(d, deepest(w)); least = Math.min(least, w.body(3).ang); }
    ok(d < 1e-6, 'off a table at ' + v + ' m/s: never inside the table (' + d + ')'); ok(least < -5, 'it goes over nose down (' + least.toFixed(1) + '°)'); near(w.body(3).p.y, 0.15, 1e-9, 'and ends on the floor'); near(w.body(3).ang, 0, 1e-9, 'level'); }
  // down a ramp onto the floor: it rocks over from the ramp's tilt to the floor's, and is never inside either
  { const b = PRESET_WORLD('incline'); let d = 0, mid = false; for (let i = 0; i < 3600; i++) { b.steps(1 / 600); d = Math.max(d, deepest(b)); const a = b.body(3).ang; if (a > 1 && a < 29) mid = true; }
    ok(d < 1e-6, 'Block on a ramp: never inside the ramp or the floor (' + d + ')'); ok(mid, 'it rocks over from 30° to level at the foot of the ramp'); }
  // a block sliding down a ramp into a block on the floor at its foot (two tilts): they meet, nothing goes in
  { const w = world([{ ...ramp, x: -2 }, { t: 'surface', id: 2, x: -5, y: 0, angle: 0, length: 3, muS: 0.4, muK: 0.3 }, { t: 'block', id: 3, x: -2.6, y: 0.2, mass: 2, w: 0.4, h: 0.4 },
    { t: 'block', id: 4, x: -2 + 2.5 * Math.cos(rad(30)) - 0.075, y: 1.25 + 0.15 * Math.cos(rad(30)), mass: 1, angle: 30 }]); const d = watch(w, 4);
    ok(d < 1e-6, 'a block down a ramp into another: nothing inside anything (' + d + ')'); ok(w.body(4).p.x - w.body(3).p.x >= 0.4 - 1e-6, 'it ends beside it'); near(heat(w), 1 * g * (1.25 + 0.15 * Math.cos(rad(30)) - 0.15), 1e-5, 'all of its m g h is heat by the end'); }
  // two blocks tilted differently meet face to corner in mid-air (no gravity): a perfectly inelastic collision, momentum kept
  { const w = new World(Scene.from({ els: [{ t: 'block', id: 1, x: 0, y: 3, mass: 1, angle: 25, vx: 6 }, { t: 'block', id: 2, x: 1, y: 3, mass: 1 }], opts: { g: 0 } })); const d = watch(w, 0.5);
    near(w.body(1).v.x, 3, 1e-9, 'tilted into level: both at 3 m/s'); near(w.body(2).v.x, 3, 1e-9, 'momentum kept'); near(heat(w), 9, 1e-9, 'half the kinetic energy, 9 J, is heat'); ok(d < 1e-6, 'never inside each other'); }
  // and every preset, run for 6 s: nothing ever inside anything
  for (const p of require('./load.js').PRESETS) { const w = PRESET_WORLD(p.key), d = watch(w, 6); ok(d < 1e-6, p.key + ': nothing inside a solid while it runs (' + d + ')'); } }

done('engine');
