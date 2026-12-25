// =====================================================================
// TextBench -- the bench in words and numbers, for the text view: what is on it, the forces on a block, what happened
// in a run, values against time, and the ways of putting something down without a mouse ("on Ramp 1, in the middle").
// It reads the same Workbench and World as the picture, and hides exactly what the picture hides: `bench.hidden` (Hide
// forces, or a task's hide=forces), `bench.noValues` (hide=values), hide=motion, hide=graphs, and what a stage has not
// reached. Where the numbers are hidden but the picture still shows the thing itself (an arrow, a block sliding), it says
// in words what can be seen: which way, not how much. Never add a read-out here without its test in t-text.js.
// =====================================================================
const TextBench = {
  // ---- small words ----
  num: (x, d) => Fmt.num(Math.abs(x) < 1e-9 ? 0 : x, d == null ? 3 : d),
  cap: (s) => s.charAt(0).toUpperCase() + s.slice(1),
  and: (list) => (list.length < 2 ? list.join('') : list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1]),
  label: (b, id) => { const e = b.scene.get(id); return e ? b.scene.label(e) : 'something'; },
  hidesMotion: (b) => !!(b.task && b.task.rules.hides('motion')),
  // which way a vector points: in words, and (unless `plain`) with its angle. `on`: the surface it is told against, if tilted.
  way(v, on, plain) { if (V.len(v) < 1e-9) return 'none'; const a = Angle.wrap(Angle.of(v)), near = (x) => Math.abs(Angle.diff(a, x)) < 0.05;
    for (const [x, w] of [[0, 'to the right'], [90, 'straight up'], [180, 'to the left'], [270, 'straight down']]) if (near(x)) return w;
    if (on && on.kind === 'Ramp') { const L = on.scene.label(on), up = on.dir.y > 0 ? on.angle : Angle.wrap(on.angle + 180), q = Angle.of(on.normal);
      if (near(up)) return 'up the slope of ' + L; if (near(up + 180)) return 'down the slope of ' + L; if (near(q)) return 'perpendicular to ' + L + ', away from it'; if (near(q + 180)) return 'perpendicular to ' + L + ', into it'; }
    const side = v.x > 0 ? 'to the right' : 'to the left', off = a > 180 ? 360 - a : a, h = off > 90 ? 180 - off : off;
    return plain ? (v.y > 0 ? 'up and ' : 'down and ') + side : Fmt.num(h, 1) + '° ' + (v.y > 0 ? 'above' : 'below') + ' horizontal, ' + side; },
  // ---- what touches what ----
  // what a block rests on or leans against as the bench is set up
  supports(b, k) { const on = b.scene.els.filter((o) => o !== k && (o instanceof Surface || o instanceof Block) && b.riders(o).some((r) => r.k === k)), walls = [];
    for (const s of b.scene.ofType(Surface)) { if (on.includes(s) || s.normal.y >= 0.2) continue; const rel = V.sub(k.pos, s.a), along = V.dot(rel, s.dir), n = s.normal, u = k.u, v = k.v, ext = Math.abs(V.dot(n, u)) * k.w / 2 + Math.abs(V.dot(n, v)) * k.h / 2;
      if (along > 0 && along < s.length && Math.abs(V.dot(rel, n) - ext) <= World.TOL) walls.push(s); }
    return { on, walls }; },
  // what a block is touching at the bench's present time: elements
  touching(b, id) { const w = b.world, body = w.body(id), out = []; if (!body || body.gone) return out;
    for (const c of w.contacts()) { if (c.gap > World.TOL || (c.i !== body && c.j !== body)) continue; const o = c.i === body ? (c.j ? c.j.el : c.by) : c.i.el, el = o && b.scene.get(o.id); if (el && !out.includes(el)) out.push(el); }
    return out; },
  // the surface under a block now (to tell directions against), or null
  under(b, id) { return TextBench.touching(b, id).find((e) => e instanceof Surface && e.kind === 'Ramp') || null; },
  resting(b, id) { const L = (e) => b.scene.label(e), me = b.world.body(id), below = [], beside = [], above = [];
    for (const e of TextBench.touching(b, id)) { if (e instanceof Surface) (e.normal.y > 0.2 ? below : beside).push(L(e)); else { const o = b.world.body(e.id), d = V.dot(V.sub(me.p, o.p), V.left(V.polar(o.ang))); (Math.abs(d) < (me.h + o.h) / 2 - World.TOL * 2 ? beside : d > 0 ? below : above).push(L(e)); } }
    return TextBench.and([below.length ? 'on ' + TextBench.and(below) : '', beside.length ? 'against ' + TextBench.and(beside) : '', above.length ? 'under ' + TextBench.and(above) : ''].filter(Boolean)) || 'touching nothing'; },

  // ---- what is on the bench, as set up: one line for each part ----
  describe(b, el) { const T = TextBench, n = T.num, L = (id) => T.label(b, id), at = (p) => 'x = ' + n(p.x) + ' m, y = ' + n(p.y) + ' m', start = b.has('start'), out = [];
    const mu = () => (!(el.muS || el.muK) ? 'no friction' : b.has('friction') ? 'coefficient of static friction μ_s = ' + n(el.muS) + ', of kinetic friction μ_k = ' + n(el.muK) : 'rough');
    if (el instanceof Block) { const s = T.supports(b, el), v = { x: el.vx, y: el.vy }, top = b.riders(el).map((r) => b.scene.label(r.k)), tied = b.scene.links.filter((l) => !(l instanceof Push) && l.joins(el.id)).map((l) => b.scene.label(l));
      out.push(n(el.mass) + ' kg', s.on.length ? 'on ' + T.and(s.on.map((x) => b.scene.label(x))) : s.walls.length || tied.length ? '' : 'in the air', s.walls.length ? 'against ' + T.and(s.walls.map((x) => b.scene.label(x))) : '', tied.length ? 'tied to ' + T.and(tied) : '');
      out.push(V.len(v) < 1e-9 ? 'starts at rest' : 'starts out moving ' + T.way(v, s.on.find((x) => x instanceof Surface), T.hidesMotion(b) && !start) + (T.hidesMotion(b) && !start ? '' : ' at ' + Fmt.vel(V.len(v))));
      if (top.length && b.has('friction')) out.push('friction with ' + T.and(top) + ' on top of it: μ_s = ' + n(el.muS) + ', μ_k = ' + n(el.muK));
      if (start) out.push('center at ' + at(el.pos)); }
    else if (el instanceof Surface) { const k = el.kind, A = el.a, B = el.b, [lo, hi] = A.y < B.y ? [A, B] : [B, A], [l, r] = A.x < B.x ? [A, B] : [B, A];
      if (k === 'Ramp') out.push(n(el.slope, 1) + '° incline that rises to the ' + (hi.x > lo.x ? 'right' : 'left'));
      else if (k === 'Wall') out.push('vertical, facing ' + (el.normal.x < 0 ? 'left' : 'right')); else if (k === 'Ceiling') out.push('level, facing down'); else if (k === 'Floor') out.push('level'); else out.push('a face at ' + n(el.angle, 1) + '°');
      out.push(n(el.length) + ' m long', k === 'Ceiling' && !(el.muS || el.muK) ? '' : mu());
      if (start) out.push(k === 'Ramp' ? 'low end at ' + at(lo) + '; high end at ' + at(hi) : k === 'Wall' ? 'at x = ' + n(lo.x) + ' m, from y = ' + n(lo.y) + ' m up to y = ' + n(hi.y) + ' m' : 'from x = ' + n(l.x) + ' m to x = ' + n(r.x) + ' m, at y = ' + n(lo.y) + ' m'); }
    else if (el instanceof Pulley) { if (start) out.push('fixed at ' + at(el.pos), 'radius ' + n(el.r) + ' m'); else out.push('fixed in place'); }
    else if (el instanceof Anchor) out.push('a fixed point' + (start ? ' at ' + at(el.pos) : ''));
    else if (el instanceof Rope) out.push('from ' + L(el.from) + (el.via.length ? ' over ' + T.and(el.via.map(L)) : '') + ' to ' + L(el.to), el.slack > 0 ? n(el.slack) + ' m of slack' : 'taut');
    else if (el instanceof Spring) out.push('between ' + L(el.from) + ' and ' + L(el.to), ...(b.has('springs') ? ['spring constant k = ' + n(el.k) + ' N/m', 'natural length ' + n(el.rest) + ' m'] : []));
    else if (el instanceof Push) { const k = b.scene.get(el.on), s = k && T.supports(b, k).on.find((x) => x instanceof Surface); out.push(n(el.F) + ' N on ' + L(el.on) + ', pointing ' + T.way(V.polar(el.angle), s), el.rate ? 'growing by ' + n(el.rate) + ' N each second' : ''); }
    return b.scene.label(el) + ': ' + out.filter(Boolean).join('; ') + '.'; },
  parts: (b) => b.scene.els.map((el) => TextBench.describe(b, el)),

  // ---- the forces on a block, one row for each kind and agent, as the panel lists them ----
  // { hidden: why not, or '' ; caption, head, rows }
  forces(b, el) { const T = TextBench, w = b.world, body = w.body(el.id), name = b.scene.label(el), caption = 'Forces on ' + name + ' at t = ' + Fmt.time(b.time), no = (hidden) => ({ hidden, caption, head: [], rows: [] });
    if (!body || body.gone) return no(name + ' has left the bench.');
    if (b.hidden) return no(b.canShow ? 'The forces on ' + name + ' are hidden. Draw the free-body diagram first, then press Show forces.' : 'The forces on ' + name + ' are hidden for this task.');
    const list = []; for (const f of w.forcesOn(el.id)) { const by = f.by ? f.by.id : 0, e = list.find((x) => x.kind === f.kind && x.by === by); if (e) e.F = V.add(e.F, f.F); else list.push({ kind: f.kind, by, F: { ...f.F } }); }
    const on = T.under(b, el.id), sym = (k) => { const [l, s] = Panel.SYM[k] || ['F', '']; return l + (s ? '_' + s : ''); }, comp = (x) => Fmt.comp(x), split = !b.noValues && !!on && b.scene.opts.components && b.has('view.components');
    const up = on ? V.mul(on.dir, on.dir.y > 0 ? 1 : -1) : null, row = (what, s, F) => [what + ', ' + s, T.way(F, on, b.noValues), ...(b.noValues ? [] : [Fmt.N(V.len(F)), comp(F.x), comp(F.y), ...(split ? [comp(V.dot(F, up)), comp(V.dot(F, on.normal))] : [])])];
    const rows = list.map((f) => row(T.cap(Panel.WHAT[f.kind]) + (f.kind === 'weight' ? ' from the Earth' : f.by && f.kind !== 'applied' ? ' from ' + T.label(b, f.by) : list.filter((x) => x.kind === f.kind).length > 1 ? ' (' + T.label(b, f.by) + ')' : ''), sym(f.kind), f.F));
    if (Math.abs(b.scene.opts.g - 9.8) > 1e-9 && rows.length) rows[0][0] = rows[0][0].replace(' from the Earth', '');
    if (!T.hidesMotion(b)) { const net = V.mul(w.accel(el.id), body.m); rows.push(row('Net force', 'F_net', V.len(net) < 5e-4 ? { x: 0, y: 0 } : net)); }
    return { hidden: '', caption, head: ['Force', 'Direction', ...(b.noValues ? [] : ['Magnitude (N)', 'x component (N)', 'y component (N)', ...(split ? ['Up the slope (N)', 'Away from the slope (N)'] : [])])], rows: rows.map((r) => (b.noValues ? r : [r[0], r[1], r[2].replace(' N', ''), ...r.slice(3)])) }; },

  // ---- how every block moves at the present time (null: the task hides it) ----
  // (a row for each quantity and a column for each block: narrow enough to read without scrolling sideways)
  motion(b) { if (TextBench.hidesMotion(b)) return null; const w = b.world, c = (x, tiny) => Fmt.comp(x, tiny), H = 'hidden', q = ['Position x (m)', 'Position y (m)', 'Velocity v_x (m/s)', 'Velocity v_y (m/s)', 'Acceleration a_x (m/s²)', 'Acceleration a_y (m/s²)', 'Magnitude of acceleration (m/s²)', 'Where it is'],
      cols = w.bodies.map((x) => { const L = TextBench.label(b, x.id); if (x.gone) return [L, ...Array(7).fill('none'), 'has left the bench']; const a = w.accel(x.id);
        return [L, c(x.p.x), c(x.p.y), c(x.v.x, 5e-5), c(x.v.y, 5e-5), ...(b.hidden ? [H, H, H] : [c(a.x, 5e-5), c(a.y, 5e-5), Fmt.acc(V.len(a)).replace(' m/s²', '')]), TextBench.resting(b, x.id)]; });
    return { caption: 'Motion at t = ' + Fmt.time(b.time), head: ['Quantity', ...cols.map((c) => c[0])], rows: q.map((name, i) => [name, ...cols.map((c) => c[i + 1])]) }; },
  // ropes and springs now: lines, or none where the picture gives no number
  links(b) { const w = b.world, out = [], mum = b.hidden || b.noValues;
    if (!mum) for (const r of w.sol.ropes) out.push('The tension in ' + TextBench.label(b, r.rope.id) + ' is ' + Fmt.N(r.T) + (r.taut ? '' : ' (it is slack)') + '.');
    for (const s of w.springs) { const p = w.posOf(s.from), q = w.posOf(s.to); if (!p || !q) continue; const x = V.dist(p, q) - s.rest; out.push(TextBench.label(b, s.id) + ' is ' + (Math.abs(x) < 5e-4 ? 'at its natural length' : (x > 0 ? 'stretched' : 'compressed') + ' by ' + Fmt.m(Math.abs(x)) + (mum ? '' : ' and ' + (x > 0 ? 'pulls' : 'pushes') + ' with ' + Fmt.N(s.k * Math.abs(x)))) + '.'); }
    return out; },
  // everything balanced? said only where the picture's summary says it
  equilibrium(b) { const w = b.world; return !b.hidden && !TextBench.hidesMotion(b) && b.has('summary') && w.bodies.some((x) => !x.gone) && w.bodies.every((x) => x.gone || (V.len(x.v) < 1e-6 && V.len(w.accel(x.id)) < 1e-6)); },
  // one line on a block now, to say after a change: its net force and acceleration, where they may be seen
  brief(b, el) { el = el instanceof Block ? el : (el instanceof Push && b.scene.get(el.on)) || b.scene.blocks[0]; if (!el || b.hidden || TextBench.hidesMotion(b)) return ''; const body = b.world.body(el.id); if (!body || body.gone) return '';
    const a = b.world.accel(el.id), m = V.len(a), L = b.scene.label(el); return m < 5e-5 ? 'The acceleration of ' + L + ' is 0.' : 'The acceleration of ' + L + ' is ' + Fmt.acc(m) + ', ' + TextBench.way(a, TextBench.under(b, el.id)) + '.'; },

  // ---- a run in sentences, from time t0 to now ----
  SEEN: 0.02,      // m, m/s: smaller than this cannot be seen in the picture, so where the numbers are hidden it is not told either
  report(b, t0) { const T = TextBench, w = b.world, R = w.rec, r0 = w.at(t0 || 0), t = Fmt.time(w.t), veil = T.hidesMotion(b), out = [];
    w.bodies.forEach((x, i) => { const L = T.label(b, x.id), from = r0.b[i]; if (from.gone) return; if (x.gone) return; const d = V.sub(x.p, from.p), far = V.len(d), v = V.len(x.v), slow = veil ? T.SEEN : World.VEPS, on = T.under(b, x.id);
      const still = v < slow, top = Math.max(...R.filter((r) => r.t >= r0.t - 1e-9 && r.t <= w.t + 1e-9).map((r) => V.dist(r.b[i].p, from.p)));
      if (top < (veil ? T.SEEN : 5e-4)) { out.push(L + (still ? ' stayed at rest.' : ' has hardly moved yet.')); return; }
      let stop = ''; if (still && !veil) { let j = R.length - 1; while (j > 0 && (R[j].t > w.t + 1e-9 || V.len(R[j].b[i].v) < World.VEPS)) j--; stop = ' at about t = ' + Fmt.time(R[Math.min(R.length - 1, j + 1)].t); }
      out.push(L + (far < (veil ? T.SEEN : 5e-4) ? ' moved and is back where it was' : ' moved ' + (veil ? '' : Fmt.m(far) + ', ') + T.way(d, on, veil)) + (still ? ' and ' + (stop ? 'came to rest' + stop : 'is at rest') : ' and is moving ' + (veil ? '' : 'at ' + Fmt.vel(v) + ', ') + T.way(x.v, on, veil)) + '. It is ' + T.resting(b, x.id) + '.'); });
    // (which block slid over which: seen in the picture as one falling behind the other)
    for (const x of w.bodies) for (const e of T.touching(b, x.id)) { if (!(e instanceof Block) || e.id < x.id) continue; const y = w.body(e.id), rel = (p, q, ang) => V.dot(V.sub(p, q), V.polar(ang)), s = rel(x.p, y.p, y.ang) - rel(r0.b[x.i].p, r0.b[y.i].p, r0.b[y.i].ang); if (Math.abs(s) < T.SEEN) continue;
      const upper = V.dot(V.sub(x.p, y.p), V.left(V.polar(y.ang))) > 0 ? x : y, lower = upper === x ? y : x, k = upper === x ? s : -s; out.push(T.label(b, upper.id) + ' slid ' + (k > 0 ? 'to the right' : 'to the left') + ' over ' + T.label(b, lower.id) + '; they did not move together.'); }
    for (const e of w.events) if (e.t >= (t0 || 0) - 1e-9) out.push(T.label(b, e.id) + ' ' + e.text + '.');
    for (const n of w.notes) if (n.t >= (t0 || 0) - 1e-9) { const s = b.noteText(n); if (!out.includes(s)) out.push(s); }
    if (w.stopped && w.stopped.id) out.push(T.label(b, w.stopped.id) + ' ' + w.stopped.text + ', so the clock stopped.');
    else if (w.stopped) out.push('The clock stopped: ' + w.stopped.text + '.');
    return 'At t = ' + t + ': ' + out.join(' '); },

  // ---- values against time, in place of the graphs (null: no graph to stand for, or the task hides it) ----
  // `el`: the block. The columns are the curves of the graph that is chosen (bench.graph, bench.axis).
  STEPS: [0.1, 0.25, 0.5, 1, 2, 5, 10, 20], ROWS: 12,
  times(T1) { if (!(T1 > 0)) return [0]; const s = TextBench.STEPS.find((x) => T1 / x <= TextBench.ROWS + 1e-9) || T1 / TextBench.ROWS, pick = T1 >= 1.5 ? Math.max(0.5, s) : s, out = []; for (let t = 0; t < T1 - 1e-6; t += pick) out.push(t); if (out.length > 1 && T1 - out[out.length - 1] < pick * 0.2) out.pop(); return [...out, T1]; },
  series(b, el) { const T = TextBench, R = b.task && b.task.rules, w = b.world, kind = b.graph; if (!kind || !b.hasGraph(kind) || (R && (R.hides('graphs') || R.hides('motion'))) || !el) return null;
    const i = w.bodies.findIndex((x) => x.id === el.id); if (i < 0) return null; const L = b.scene.label(el), end = w.rec[w.rec.length - 1].t, ts = T.times(end).map((t) => w.at(t)), time = (r) => Fmt.num(r.t, 2), c = (x) => Fmt.comp(x);
    if (kind === 'motion') { const ax = Graphs.along(b, w.rec, i), l = ax.l, val = (r, f) => (r.b[i].gone ? 'gone' : c(f(r.b[i])));
      const which = l === 's' ? 'along the surface, ' + (T.way(ax.u, T.supports(b, el).on.find((x) => x instanceof Surface)) + ' being positive') : 'along ' + l;
      return { caption: 'Motion of ' + L + ' against time, ' + which, head: ['Time (s)', 'Position ' + l + ' (m)', 'Velocity v_' + l + ' (m/s)', 'Acceleration a_' + l + ' (m/s²)'], rows: ts.map((r) => [time(r), val(r, (x) => V.dot(V.sub(x.p, ax.o), ax.u)), val(r, (x) => V.dot(x.v, ax.u)), b.hidden ? 'hidden' : val(r, (x) => V.dot(x.a, ax.u))]) }; }
    if (kind === 'forces') { if (b.hidden || b.noValues) return null; const keys = new Map(); for (const r of ts) for (const f of r.f[i]) if (!keys.has(f.kind + '|' + f.by)) keys.set(f.kind + '|' + f.by, f);
      return { caption: 'Magnitudes of the forces on ' + L + ' against time', head: ['Time (s)', ...[...keys.values()].map((f) => T.cap(Panel.WHAT[f.kind]) + (f.by && f.kind !== 'applied' ? ' from ' + T.label(b, f.by) : '') + ' (N)'), 'Net force (N)'],
        rows: ts.map((r) => [time(r), ...[...keys.keys()].map((k) => { const f = r.f[i].filter((x) => x.kind + '|' + x.by === k); return f.length ? c(V.len(f.reduce((s, x) => V.add(s, x.F), { x: 0, y: 0 }))) : 'not acting'; }), r.b[i].gone ? 'gone' : c(w.bodies[i].m * V.len(r.b[i].a))]) }; }
    const off = Graphs.ugZero(w), cols = [['K', 'Kinetic energy K (J)'], ['Ug', 'Gravitational potential energy U_g (J)'], ['Us', 'Spring potential energy U_s (J)'], ['th', 'Thermal energy E_th (J)'], ['W', 'Work by applied forces (J)']].filter(([k]) => k === 'K' || k === 'Ug' || w.rec.some((r) => Math.abs(r.e[k]) > 1e-6));
    return { caption: 'Energy of everything on the bench against time (U_g is zero at the lowest point each block reaches)', head: ['Time (s)', ...cols.map((x) => x[1]), 'Total energy (J)'], rows: ts.map((r) => [time(r), ...cols.map(([k]) => c(r.e[k] - (k === 'Ug' ? off : 0))), c(r.e.K + r.e.Ug - off + r.e.Us + r.e.th)]) }; },

  // ---- the clock: run on for `sec` seconds at once (no waiting), stopping where the picture's clock would ----
  MAXRUN: 10,
  run(b, sec) { if (!b.scene.blocks.length) return 'There is no block on the bench, so nothing can move. Add a block first.';
    if (b.world.stopped) b.reset(); const t0 = b.time, goal = t0 + sec, speed = b.speed; b.speed = 1; b.play();
    try { while (b.playing && b.time < goal - 1e-6) b.tick(Math.min(1 / 60, Math.max(World.H, goal - b.time))); } finally { b.speed = speed; }
    b.pause(); return TextBench.report(b, t0); },
  // look at the bench at time t: back in the run, or run on to it
  look(b, t) { const R = b.world.rec, end = R[R.length - 1].t; if (t > end + 1e-6 && !b.world.stopped) { b.seek(end); return TextBench.run(b, Math.min(TextBench.MAXRUN, t - end)); } b.seek(Math.min(t, end)); return 'Showing the bench at t = ' + Fmt.time(b.time) + '.'; },

  // ---- putting things down by name ----
  // the ways to place a part of this Add-menu kind: [{ v, l }], the likeliest first
  places(b, key, self) { const sc = b.scene, L = (e) => sc.label(e), out = [], S = sc.ofType(Surface), P = sc.ofType(Pulley);
    if (key === 'block') { for (const s of S) if (s.normal.y > 0.2) out.push({ v: 'on:' + s.id, l: 'On ' + L(s) }); for (const k of sc.blocks) if (k !== self) out.push({ v: 'on:' + k.id, l: 'On top of ' + L(k) });
      for (const p of P) out.push({ v: 'right:' + p.id, l: 'Hanging below ' + L(p) + ', on its right side' }, { v: 'left:' + p.id, l: 'Hanging below ' + L(p) + ', on its left side' });
      for (const a of sc.ofType(Anchor)) out.push({ v: 'below:' + a.id, l: 'Hanging below ' + L(a) }); for (const s of S) if (s.kind === 'Wall') out.push({ v: 'wall:' + s.id, l: 'Against ' + L(s) }); }
    if (key === 'pulley') for (const s of S) { if (!(s.normal.y > 0.2)) continue; const right = s.a.x < s.b.x ? 'b' : 'a'; if (s.kind === 'Ramp') out.push({ v: (s.a.y > s.b.y ? 'a' : 'b') + ':' + s.id, l: 'At the top end of ' + L(s) }); else out.push({ v: right + ':' + s.id, l: 'At the right end of ' + L(s) }, { v: (right === 'a' ? 'b' : 'a') + ':' + s.id, l: 'At the left end of ' + L(s) }); }
    if (key === 'anchor') for (const s of S) out.push({ v: 'mid:' + s.id, l: 'At the middle of ' + L(s) });
    if (key === 'ramp') for (const s of S) if (s.kind === 'Floor') out.push({ v: 'foot:' + s.id, l: 'Rising to the right from the right end of ' + L(s) });
    if (key === 'floor') for (const s of S) if (s.kind === 'Ramp') out.push({ v: 'meet:' + s.id, l: 'Leading away from the low end of ' + L(s) });
    out.push({ v: '', l: key === 'block' ? 'In the open, touching nothing' : 'In the open' }); return out; },
  // where `where` puts the element: { x, y, angle } (angle: only for a block); d: meters from the surface's low (or left) end
  spot(b, el, where, d) { const [how, id] = String(where || '').split(':'), o = b.scene.get(+id), r6 = (p, angle) => ({ x: Math.round(p.x * 1e6) / 1e6, y: Math.round(p.y * 1e6) / 1e6, angle }); if (!o) return null;
    if (how === 'on' && o instanceof Surface) { const low = Math.abs(o.a.y - o.b.y) > 1e-9 ? o.a.y < o.b.y : o.a.x < o.b.x, s = d == null || !isFinite(d) ? o.length / 2 : Math.max(0, Math.min(o.length, d)); return r6(V.add(V.at(o.a, o.dir, low ? s : o.length - s), V.mul(o.normal, el.h / 2)), World.tilt(o.dir)); }
    if (how === 'on') return r6(V.add(o.pos, V.mul(o.v, (o.h + el.h) / 2)), o.angle);
    if (how === 'right' || how === 'left') return r6({ x: o.x + (how === 'right' ? 1 : -1) * o.r, y: o.y - 0.9 }, 0);
    if (how === 'below') return r6({ x: o.x, y: o.y - 1.2 }, 0);
    if (how === 'wall') return r6(V.add(V.at(o.a, o.dir, o.length / 2), V.mul(o.normal, el.w / 2)), 0);
    if (how === 'a' || how === 'b') { const end = how === 'a' ? o.a : o.b, t = V.mul(o.dir, how === 'a' ? -1 : 1), k = b.riders(o)[0], h = k ? k.k.h : 0.3; return r6(V.add(V.at(end, t, el.r * 0.6 + 0.04), V.mul(o.normal, h / 2 - el.r))); }
    if (how === 'mid') return r6(V.at(o.a, o.dir, o.length / 2));
    if (how === 'foot') return r6(o.a.x < o.b.x ? o.b : o.a);
    if (how === 'meet') { const A = o.a, B = o.b, [lo, hi] = A.y < B.y ? [A, B] : [B, A]; return r6({ x: hi.x > lo.x ? lo.x - el.length : lo.x, y: lo.y }); }
    return null; },
  set(el, p) { if (p.angle != null && el instanceof Block) el.set('angle', p.angle); el.set('x', p.x); el.set('y', p.y); },
  // add a part: o = { where, from, to, over: [ids], on }. Returns the element, or null (the bench has said why)
  add(b, key, o) { const m = ADD_MENU.find((x) => x.key === key); o = o || {}; if (!m || !b.canAdd(key)) { b.say(TaskRules.NO); return null; }
    const n = b.scene.els.length; if (b.scene.full) { b.say('The bench holds ' + Scene.MAX + ' things. Remove one to add another.'); return null; }
    if (m.link) { const picks = key === 'push' ? [o.on] : [o.from, ...(key === 'rope' ? o.over || [] : []), o.to]; b.startLink(m.link); for (const id of picks) { const el = b.scene.get(+id); if (!el) { b.say('Choose what to join first.'); break; } if (!b.pickLink(el)) break; } b.cancelLink(); return b.scene.els.length > n ? b.selected : null; }
    const p = Element.from(m.make), at = TextBench.spot(b, p, o.where, o.d); if (!at) return b.add(key);
    return b.edit((s) => { b.fresh(s); const el = Element.from(m.make); TextBench.set(el, at); s.add(el); b.selId = el.id; return el; }); },
  mayMove: (b, el) => el instanceof Block && b.canMove(el) && b.can(el, 'angle') && (b.has('start') || !!(b.task && !b.task.rules.own(el))),
  move(b, el, where, d) { if (!TextBench.mayMove(b, el)) { b.say(TaskRules.NO); return false; } const at = TextBench.spot(b, el, where, d); if (!at) return false; b.edit(() => TextBench.set(el, at)); return true; },

  // ---- the settings of a part, in words: [{ key, label, value, min, max, unit, open }] (open: it may be changed) ----
  UNIT: { m: 'meters', kg: 'kilograms', N: 'newtons', 'N/m': 'newtons per meter', 'N/s': 'newtons per second', 'm/s': 'meters per second', '°': 'degrees' },
  NAME: { block: { mass: 'Mass', x: 'Starting position x of the center', y: 'Starting position y of the center', w: 'Width', h: 'Height', angle: 'Tilt', vx: 'Starting velocity v_x', vy: 'Starting velocity v_y' },
    surface: { x: 'Position x of the starting end', y: 'Position y of the starting end', angle: 'Angle', length: 'Length' }, pulley: { x: 'Position x', y: 'Position y', r: 'Radius' }, anchor: { x: 'Position x', y: 'Position y' },
    rope: { slack: 'Slack' }, spring: { k: 'Spring constant k', rest: 'Natural length' }, push: { F: 'Magnitude of the force F', angle: 'Direction', rate: 'How fast it grows' } },
  settings(b, el) { const own = !(el instanceof Block) || b.riders(el).length > 0;
    return el.fields().filter((s) => b.has(Stage.field(el, s.key)) && (own || (s.key !== 'muS' && s.key !== 'muK'))).map((s) => { const mu = s.key === 'muS' ? 'Coefficient of static friction μ_s' : s.key === 'muK' ? 'Coefficient of kinetic friction μ_k' : '', name = mu ? mu + (el instanceof Block ? ' with what rests on it' : '') : (TextBench.NAME[el.type] || {})[s.key] || s.label;
      return { key: s.key, name, unit: TextBench.UNIT[s.unit] || s.unit || '', short: s.unit || '', value: Math.round(el[s.key] * 1000) / 1000, min: s.min, max: s.max, wrap: !!s.wrap, open: b.can(el, s.key) }; }); },
  hint(b, el, s) { if (!s.open) return ''; if (s.key === 'angle' && el instanceof Surface) return 'Counterclockwise from the positive x direction. 0 is a floor, 30 a ramp that rises to the right, 330 a ramp that rises to the left, 90 a wall facing left, 180 a ceiling.';
    if (s.key === 'angle' && el instanceof Push) { const k = b.scene.get(el.on), r = k && TextBench.supports(b, k).on.find((x) => x instanceof Surface && x.kind === 'Ramp'); return 'Counterclockwise from the positive x direction: 0 is to the right, 90 up, 180 to the left, 270 down.' + (r ? ' Up the slope of ' + b.scene.label(r) + ' is ' + Fmt.num(r.dir.y > 0 ? r.angle : Angle.wrap(r.angle + 180), 2) + '.' : ''); }
    return 'From ' + Fmt.num(s.min, 2) + ' to ' + Fmt.num(s.max, 2) + '.'; },
  // a typed number, or NaN: a real minus sign and a decimal comma are read too
  parse(text) { const t = String(text).trim().replace(/[−–]/g, '-').replace(/^(-?\d*),(\d+)$/, '$1.$2').replace(/\s*(kg|m\/s|N\/m|N\/s|N|m|°|degrees?|newtons?|meters?|kilograms?)$/i, ''); return /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(t) ? Number(t) : NaN; },
  // commit a typed value; returns what to say
  change(b, el, key, text) { const T = TextBench, s = T.settings(b, el).find((x) => x.key === key), v = T.parse(text); if (!s || !s.open) return TaskRules.NO; const val = () => T.num(T.settings(b, el).find((x) => x.key === key).value) + (s.short === '°' ? '°' : s.short ? ' ' + s.short : ''), name = T.cap(s.name);
    if (!isFinite(v)) return 'That is not a number. ' + name + ' is still ' + val() + '.'; const ran = b.started; if (b.selId !== el.id) b.select(el); b.type(key, v); b.endTyping(); const now = b.scene.get(el.id) || el;
    return (!s.wrap && (v < s.min || v > s.max) ? name + ' goes from ' + T.num(s.min) + ' to ' + T.num(s.max) + ' here. ' : '') + name + ' of ' + b.scene.label(now) + ' is now ' + val() + '.' + (ran ? ' The clock is back at zero.' : '') + (T.brief(b, now) ? ' ' + T.brief(b, now) : ''); },
  // what a task leaves for the student to do, in a sentence ('' on the open bench)
  mayChange(b) { if (!b.task) return ''; const T = TextBench, out = []; for (const el of b.scene.els) { const f = T.settings(b, el).filter((s) => s.open).map((s) => s.name.charAt(0).toLowerCase() + s.name.slice(1)); if (f.length) out.push(b.scene.label(el) + ' (' + T.and(f) + ')'); }
    const add = ADD_MENU.filter((m) => b.task.rules.allow && b.canAdd(m.key)).map((m) => m.label.toLowerCase());
    return [out.length ? 'In this task you may change: ' + out.join('; ') + '.' : '', add.length ? 'You may add: ' + T.and(add) + '.' : ''].filter(Boolean).join(' ') || 'In this task nothing on the bench may be changed.'; },
  // the part to show first under "Change a part": the first that may be changed in a task, else the first block
  first(b) { return (b.task && b.scene.els.find((el) => TextBench.settings(b, el).some((s) => s.open))) || b.scene.blocks[0] || b.scene.els[0] || null; },
};
