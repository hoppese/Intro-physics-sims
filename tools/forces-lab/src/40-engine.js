// =====================================================================
// World -- the bench in motion. Built from a Scene (its set-up), it moves
// the blocks forward in time and, at every instant, works out every force.
//
// Each block is a particle with a size: position, velocity, mass, and a tilt
// that follows whatever it rests on. At each instant the accelerations come
// from Newton's second law with the constraints the bench imposes:
//
//   contact   a block may not sink into a surface or another block: the normal force
//             n >= 0 keeps it out, and lets go when it would have to pull
//   friction  while a contact is not sliding, static friction holds it, up to mu_s n;
//             past that it slides, against kinetic friction mu_k n
//   rope      a taut rope may not stretch: tension T >= 0, and slack when it would push
//
// These are solved together, exactly (a small linear system, re-solved until every
// rule holds: see solve()), so a textbook problem gives the textbook answer.
// =====================================================================
class World {
  static TOL = 2e-3;          // m: a gap this small counts as touching
  static VEPS = 1e-4;         // m/s: a relative speed this small counts as at rest
  static H = 1 / 600;         // s: one step of the clock
  static FALL = BOARD.y0 - 3; // m: below this a block has left the bench
  static SIDE = 0.5;          // m: this far past either side of the bench, a block has left it

  constructor(scene) {
    this.g = scene.opts.g; this.t = 0; this.stopped = null; this.events = [];
    this.bodies = scene.blocks.map((b, i) => ({ el: b, id: b.id, i, m: b.mass, w: b.w, h: b.h, ang: b.angle, p: b.pos, v: { x: b.vx, y: b.vy }, gone: false }));
    this.byId = new Map(this.bodies.map((b) => [b.id, b]));
    this.surfaces = scene.ofType(Surface).map((s) => ({ el: s, id: s.id, a: s.a, b: s.b, t: s.dir, n: s.normal, len: s.length, muS: s.muS, muK: s.muK }));
    this.solids = this.surfaces.map((s) => World.solidOf(s)); World.bury(this.solids);
    this.fixed = new Map(); for (const e of scene.els) if (e instanceof Anchor || e instanceof Pulley) this.fixed.set(e.id, e);
    this.ropes = []; for (const r of scene.ofType(Rope)) { const g0 = this.route(r); if (g0) this.ropes.push({ el: r, id: r.id, from: r.from, to: r.to, via: r.via.map((id) => this.fixed.get(id)), wraps: g0.wraps, L0: g0.length + r.slack, taut: r.slack <= 0 }); }
    for (const r of this.ropes) { const g = this.route(r); r.geo = g; }
    this.springs = scene.ofType(Spring).map((s) => ({ el: s, id: s.id, from: s.from, to: s.to, k: s.k, rest: s.rest }));
    this.pushes = scene.ofType(Push).map((p) => ({ el: p, id: p.id, on: p.on, F0: p.F, rate: p.rate || 0, dir: V.polar(p.angle) }));
    this.W = 0; this.rec = [];   // work done so far by the applied forces; the recording (see record)
    this.modes = new Map();      // contact key -> 'stick' | 'slide'
    // (starting velocities a taut rope or a contact cannot allow -- a block typed moving away from the pulley that holds
    // it, or into the floor it rests on -- are put right by a jolt at t = 0, as they would be the instant the clock
    // started. The energy books start from the speeds as set up, so what the jolt takes shows as thermal energy.)
    this.notes = []; this.settle(); this.E0 = this.energy().E; this.impacts(); this.sol = this.solve(); this.record(); }
  // an applied force now: steady, or growing at `rate` newtons a second
  pushF(p, t) { return V.mul(p.dir, Math.max(0, p.F0 + p.rate * (t == null ? this.t : t))); }
  power(t) { let P = 0; for (const p of this.pushes) { const b = this.byId.get(p.on); if (b && !b.gone) P += V.dot(this.pushF(p, t), b.v); } return P; }

  // ---- positions of things ----
  posOf(id) { const b = this.byId.get(id); if (b) return b.p; const f = this.fixed.get(id); return f ? f.pos : null; }
  velOf(id) { const b = this.byId.get(id); return b ? b.v : { x: 0, y: 0 }; }
  route(r) { const rope = r.el || r, via = (r.via && r.via.length && r.via[0] && r.via[0].pos ? r.via : rope.via.map((id) => this.fixed.get(id)));
    const pa = this.posOf(rope.from), pb = this.posOf(rope.to); if (!pa || !pb || via.some((p) => !p)) return null;
    return Rope.route(pa, via.map((p) => ({ c: p.pos, r: p.r })), pb, r.wraps); }

  // ---- contacts: where blocks touch surfaces and each other ----
  // { key, i, j (another body, or null for a fixed surface), n (from j into i), t, gap, muS, muK, sup (the tilt it would give) }
  // Every solid is solid all through, the whole time: a ramp is its whole wedge, any other surface its slab (the face and
  // a 0.1 m back: ends and underside too), a block its whole box, tilted or not. A block meets a solid on one of the
  // solid's faces (while its centre is over that face: so a block coming off one support onto the next, down a ramp
  // onto the floor, changes over where its centre crosses), or on one of the solid's corners (on the block's own face: a
  // block sliding off a table's edge rides on the corner until it is clear of it). What it meets is always the way in
  // that the block has gone least far: the contact is real only when that face or corner is where the two shapes are
  // nearest (otherwise the overlap is a block changing over between two supports, and is left alone, as it always was).
  contacts() { const out = [], B = this.bodies.filter((b) => !b.gone);
    for (const b of B) { const u = V.polar(b.ang), v = V.left(u), box = { u, v, ext: (n) => Math.abs(V.dot(n, u)) * b.w / 2 + Math.abs(V.dot(n, v)) * b.h / 2 }, mine = [];
      for (const S of this.solids) { const c = this.meet(b, box, S); if (c) mine.push(c); }
      // (two solids that make one flat surface where the block touches, a table's top and the top of the leg under its
      // edge, hold it up once: by the surface whose own face it is, else by a face rather than a corner)
      const rank = (c) => (c.work ? 0 : c.corner ? 2 : 1);
      for (const c of mine) if (!mine.some((d) => d !== c && V.dot(d.n, c.n) > 0.9999 && Math.abs(d.gap - c.gap) < 1e-6 && (rank(d) < rank(c) || (rank(d) === rank(c) && d.by.id < c.by.id)))) out.push(c);
      for (const o of B) { if (o === b) continue;
        if (Math.abs(Angle.diff(o.ang, b.ang)) > 0.5) { const c = this.meetBlock(b, box, o); if (c) out.push(c); continue; }
        const ou = V.polar(o.ang), ov = V.left(ou), r = V.sub(b.p, o.p), ru = V.dot(r, ou), rv = V.dot(r, ov);
        const gu = Math.abs(ru) - (b.w + o.w) / 2, gv = Math.abs(rv) - (b.h + o.h) / 2;
        if (gu > World.TOL || gv > World.TOL) continue;
        // (touching along the face that is least overlapped; edge to edge counts only if they overlap along it)
        const top = gv >= gu; if (top ? gu > -1e-3 : gv > -1e-3) continue;
        const n = top ? V.mul(ov, rv >= 0 ? 1 : -1) : V.mul(ou, ru >= 0 ? 1 : -1), base = top ? (rv >= 0 ? o : b) : (o.id < b.id ? o : b);
        if (b.id < o.id && out.some((c) => c.j === b && c.i === o)) continue;
        out.push({ key: 'b' + o.id + ':' + b.id, i: b, j: o, n, t: V.mul(V.left(n), -1), gap: top ? gv : gu, muS: World.muS(base.el), muK: base.el.muK, sup: n.y > 0.5 ? o.ang : null, by: o.el }); } }
    // (a pair is one contact, from the lower id's side)
    const seen = new Set(); return out.filter((c) => { if (!c.j) return true; const k = Math.min(c.i.id, c.j.id) + '-' + Math.max(c.i.id, c.j.id); if (seen.has(k)) return false; seen.add(k); return true; }); }

  // A surface's solid as the engine meets it: a convex polygon, each face { a, t, n (out), len }, with t such that
  // n = left(t) (the surface's own working face exactly as the surface has it), and the corners that stick out.
  static solidOf(s) { let pts = s.el.solid(); let area = 0; for (let i = 0; i < pts.length; i++) area += V.cross(pts[i], pts[(i + 1) % pts.length]); if (area < 0) pts = pts.slice().reverse();
    const faces = pts.map((p, i) => { const j = (i + 1) % pts.length, a = pts[j], b = p, len = V.dist(a, b), t = V.mul(V.sub(b, a), 1 / len);
      if (V.dist(a, s.a) < 1e-9 && V.dist(b, s.b) < 1e-9) return { a: s.a, t: s.t, n: s.n, len: s.len, work: true, ia: j, ib: i };
      if (V.dist(a, s.b) < 1e-9 && V.dist(b, s.a) < 1e-9) return { a: s.a, t: s.t, n: s.n, len: s.len, work: true, ia: i, ib: j };
      return { a, t, n: V.left(t), len, ia: j, ib: i }; });
    return { s, id: s.id, pts, faces, corners: pts.map((p) => ({ p, live: true })) }; }
  // A corner where one of its faces runs on into another solid (a ramp's foot on the floor, a floor's end under a ramp,
  // a wall standing on a floor) is not a corner anything meets: there the two solids make one surface, bent inwards.
  static bury(solids) { for (const S of solids) S.corners.forEach((c, i) => { const n = S.pts.length;
      c.live = ![S.faces[(i + n - 1) % n], S.faces[i]].some((f) => { const other = V.dist(S.pts[f.ia], c.p) < 1e-9 ? S.pts[f.ib] : S.pts[f.ia], q = V.add(V.at(c.p, V.unit(V.sub(c.p, other)), 1e-3), V.mul(f.n, 1e-6));
        return solids.some((T) => T !== S && World.inside(q, T)); }); }); }
  // Block b against solid S: the contact, or null.
  meet(b, box, S) { const c = b.p, ext = box.ext, axes = [box.u, V.mul(box.u, -1), box.v, V.mul(box.v, -1)];
    // how far apart they are: the largest separation along any face's normal or the block's own axes (negative: overlap)
    let apart = -Infinity; const most = (m) => { let hi = -Infinity; for (const p of S.pts) hi = Math.max(hi, V.dot(p, m)); return hi; };
    for (const f of S.faces) apart = Math.max(apart, V.dot(V.sub(c, f.a), f.n) - ext(f.n));
    for (const m of axes) apart = Math.max(apart, V.dot(c, m) - most(m) - ext(m));
    if (apart > World.TOL) return null;
    let best = null;
    // (a face meets the block while the block's centre is over it; past an end where it runs on into another solid, also
    // while the block's lowest corner is still over it: a block coming down a ramp meets the floor with its front corner)
    for (const f of S.faces) { const along = V.dot(V.sub(c, f.a), f.t), end = along < -1e-9 ? f.ia : along > f.len + 1e-9 ? f.ib : -1;
      if (end >= 0) { if (S.corners[end].live) continue; let lo = null; for (const p of b.el.corners(c, b.ang)) if (!lo || V.dot(p, f.n) < V.dot(lo, f.n)) lo = p; const at = V.dot(V.sub(lo, f.a), f.t); if (at < -1e-9 || at > f.len + 1e-9) continue; }
      const gap = V.dot(V.sub(c, f.a), f.n) - ext(f.n); if (!best || gap > best.rank + 1e-12) best = { gap, rank: gap, n: f.n, t: f.t, face: f }; }
    for (const m of axes) { const hi = most(m), across = Math.abs(V.dot(m, box.u)) > 0.5, half = across ? b.h / 2 : b.w / 2, side = across ? box.v : box.u, deep = across ? b.w / 2 : b.h / 2;
      const k = S.corners.find((q) => q.live && V.dot(q.p, m) >= hi - 1e-9 && Math.abs(V.dot(V.sub(q.p, c), side)) <= half + 1e-9); if (!k) continue;
      const rank = V.dot(c, m) - hi - ext(m); let gap = rank, n = m, pivot = false;
      // Over the edge: a block whose centre has gone past the corner it rests on (no solid is under its centre) tips
      // over that corner. It turns about the corner, which stays at the middle of its bottom face: its
      // centre keeps its distance from the corner (n points from the corner to the centre) and its tilt turns with n.
      // Slow, it tips over and falls; fast, it flies off (the corner cannot pull it round). A tipping block turns about
      // the corner without slipping on it, so there is no friction there. (Not on a block's sides.)
      if (m.y > 0.5 && V.dot(V.sub(c, k.p), m) > 0 && !this.solids.some((T) => World.inside(V.at(c, m, -(deep + 0.01)), T))) { const d = V.sub(c, k.p), r = V.len(d); if (r > 1e-9) { n = V.mul(d, 1 / r); gap = r - deep; pivot = { m, r }; } }
      if (!best || rank > best.rank + 1e-9) best = { gap, rank, n, t: V.mul(V.left(n), -1), corner: k.p, pivot }; }
    // (the nearest way in, by the shapes as they are; a tipping block's own gap is measured round the corner)
    if (!best || best.gap > World.TOL || best.rank < apart - 1e-7) return null;
    const s = S.s, up = best.n.y > 0.5, pv = best.pivot, vt = pv ? V.dot(b.v, best.t) : 0;
    return { key: 's' + s.id + ':' + b.id, i: b, j: null, n: best.n, t: best.t, gap: best.gap, muS: pv ? 0 : World.muS(s), muK: pv ? 0 : s.muK, by: s.el, corner: best.corner || null, work: !!(best.face && best.face.work),
      sup: up ? (pv ? Angle.diff(0, b.ang + Angle.diff(Angle.of(pv.m), Angle.of(best.n))) : best.corner ? b.ang : World.tilt(best.t)) : null, pivot: !!pv, curv: pv ? vt * vt / pv.r : 0 }; }
  static inside(q, S) { return S.faces.every((f) => V.dot(V.sub(q, f.a), f.n) < -1e-9); }
  // Two blocks tilted differently: they meet where their boxes are nearest (the axis of least overlap of the two boxes).
  meetBlock(b, box, o) { const ou = V.polar(o.ang), ov = V.left(ou), oext = (n) => Math.abs(V.dot(n, ou)) * o.w / 2 + Math.abs(V.dot(n, ov)) * o.h / 2, r = V.sub(b.p, o.p);
    let best = null; for (const m of [ou, ov, box.u, box.v]) for (const sg of [1, -1]) { const n = V.mul(m, sg), gap = V.dot(r, n) - oext(n) - box.ext(n); if (!best || gap > best.gap) best = { gap, n, own: m === box.u || m === box.v }; }
    if (best.gap > World.TOL) return null; const n = best.n, base = n.y > 0.5 ? o : n.y < -0.5 ? b : (o.id < b.id ? o : b);
    return { key: 'b' + o.id + ':' + b.id, i: b, j: o, n, t: V.mul(V.left(n), -1), gap: best.gap, muS: World.muS(base.el), muK: base.el.muK, sup: n.y > 0.5 ? (best.own ? b.ang : o.ang) : null, by: o.el }; }
  // Static friction is never weaker than kinetic: a μk typed bigger than μs counts as μs too. (The other way, a block that
  // broke free at μs and then felt more friction sliding would stop, stick, break free again... and chatter for ever.)
  static muS(o) { return Math.max(o.muS, o.muK); }
  // the tilt a block takes on a face with this direction: between -90 and 90 degrees
  static tilt(t) { let a = Angle.of(t); if (a > 90) a -= 180; if (a <= -90) a += 180; return Math.abs(a) < 1e-9 ? 0 : a; }
  rel(c, vecOf) { const a = vecOf(c.i), b = c.j ? vecOf(c.j) : { x: 0, y: 0 }; return V.sub(a, b); }

  // ---- the forces that do not depend on the constraints ----
  applied() { const F = this.bodies.map((b) => ({ x: 0, y: -b.m * this.g })), list = this.bodies.map((b) => [{ kind: 'weight', F: { x: 0, y: -b.m * this.g } }]);
    for (const s of this.springs) { const pa = this.posOf(s.from), pb = this.posOf(s.to); if (!pa || !pb) continue; const d = V.sub(pb, pa), l = V.len(d); if (l < 1e-9) continue;
      const f = V.mul(d, s.k * (l - s.rest) / l), A = this.byId.get(s.from), Bb = this.byId.get(s.to);
      if (A && !A.gone) { F[A.i] = V.add(F[A.i], f); list[A.i].push({ kind: 'spring', F: f, by: s.el }); }
      if (Bb && !Bb.gone) { F[Bb.i] = V.sub(F[Bb.i], f); list[Bb.i].push({ kind: 'spring', F: V.mul(f, -1), by: s.el }); } }
    for (const p of this.pushes) { const b = this.byId.get(p.on); if (!b || b.gone) continue; const f = this.pushF(p); F[b.i] = V.add(F[b.i], f); list[b.i].push({ kind: 'applied', F: f, by: p.el }); }
    return { F, list }; }

  // the rope's rate of lengthening, and its second derivative apart from the accelerations
  ropeState(r) { const g = this.route(r); if (!g) return null; r.geo = g;
    const A = this.byId.get(r.from), B = this.byId.get(r.to), vA = A ? A.v : { x: 0, y: 0 }, vB = B ? B.v : { x: 0, y: 0 };
    // dL/dx at each end: moving an end toward where the rope pulls it shortens the rope
    const gA = V.mul(g.pullA, -1), gB = V.mul(g.pullB, -1), Ldot = (A ? V.dot(gA, vA) : 0) + (B ? V.dot(gB, vB) : 0);
    const bend = (vrel, d, leg) => { const along = V.dot(vrel, d); return Math.max(0, V.dot(vrel, vrel) - along * along) / Math.max(leg, 1e-6); };
    let curv = 0; if (g.direct) curv = bend(V.sub(vA, vB), g.pullA, g.legA); else { if (A) curv += bend(vA, g.pullA, g.legA); if (B) curv += bend(vB, g.pullB, g.legB); }
    return { g, A: A && !A.gone ? A : null, B: B && !B.gone ? B : null, gA, gB, L: g.length, Ldot, curv }; }

  // ---- the constrained solve ----
  // Returns { a: accelerations, forces: per body [{ kind, F, by }], contacts, ropes: [{ rope, T }] }.
  solve() { const N = this.bodies.length, ext = this.applied(), cs = this.contacts(), rs = this.ropes.map((r) => ({ r, s: this.ropeState(r) })).filter((x) => x.s);
    const vrel = (c) => this.rel(c, (b) => b.v);
    // the starting guess: touching contacts closed (sliding if they are sliding), ropes taut if at full length
    for (const c of cs) { const vn = V.dot(vrel(c), c.n), vt = V.dot(vrel(c), c.t);
      c.on = c.gap <= World.TOL && vn <= World.VEPS * 10; const was = this.modes.get(c.key);
      c.mode = Math.abs(vt) > World.VEPS ? 'slide' : was === 'slide-start' ? 'slide' : 'stick'; c.s = Math.abs(vt) > World.VEPS ? Math.sign(vt) : (this.modes.get(c.key + ':s') || 0); }
    for (const x of rs) x.on = x.s.L >= x.r.L0 - World.TOL;
    let best = null, seen = new Set();
    for (let iter = 0; iter < 40; iter++) {
      const key = cs.map((c) => (c.on ? c.mode[1] + (c.s > 0 ? '+' : '-') : 'o')).join('') + '|' + rs.map((x) => (x.on ? 'T' : 's')).join('');
      if (seen.has(key)) break; seen.add(key);
      const sol = this.system(N, ext.F, cs, rs); if (!sol) break; best = sol;
      // the worst broken rule, and its fix
      let worst = 0, fix = null; const bad = (amount, f) => { if (amount > worst + 1e-12) { worst = amount; fix = f; } };
      for (const c of cs) { const k = sol.k.get(c);
        if (c.on) { const ln = sol.lam[k.n]; if (ln < -1e-9) bad(-ln, () => { c.on = false; });
          else if (c.mode === 'stick') { const lt = sol.lam[k.t], lim = c.muS * Math.max(0, ln);
            // (too much friction asked for: first see whether any is needed at all, as with blocks side by side; if so, it slides)
            if (Math.abs(lt) > lim + 1e-9) bad(Math.abs(lt) - lim, () => { if (!this.needless(c, N, ext.F, cs, rs)) { c.mode = 'slide'; c.s = -Math.sign(lt); } }); }
          else { const at = V.dot(this.rel(c, (b) => sol.a[b.i]), c.t), vt = V.dot(vrel(c), c.t);
            // starting to slide from rest: the friction must not drive it backwards
            if (Math.abs(vt) <= World.VEPS && at * c.s < -1e-9) bad(-at * c.s, () => { c.mode = 'stick'; }); } }
        else if (c.gap <= World.TOL) { const an = V.dot(this.rel(c, (b) => sol.a[b.i]), c.n), vn = V.dot(vrel(c), c.n); if (vn <= World.VEPS && an + (c.curv || 0) < -1e-9) bad(-an - (c.curv || 0), () => { c.on = true; }); } }
      for (const x of rs) { const T = x.on ? sol.lam[sol.k.get(x)] : 0;
        if (x.on && T < -1e-9) bad(-T, () => { x.on = false; });
        else if (!x.on && x.s.L >= x.r.L0 - World.TOL && x.s.Ldot >= -World.VEPS) { const Ldd = (x.s.A ? V.dot(x.s.gA, sol.a[x.s.A.i]) : 0) + (x.s.B ? V.dot(x.s.gB, sol.a[x.s.B.i]) : 0) + x.s.curv; if (Ldd > 1e-9) bad(Ldd, () => { x.on = true; }); } }
      if (!fix) break; fix(); }
    if (!best) best = this.system(N, ext.F, [], []) || { a: this.bodies.map(() => ({ x: 0, y: 0 })), lam: [], k: new Map() };
    // Static friction is only as big as it has to be. Where it is not needed at all (a block at rest on a level floor;
    // two blocks pushed side by side, whose faces nothing drags up or down) the answer is no friction, not some
    // share of the load that the equations would also allow.
    else for (const c of cs) if (c.on && c.mode === 'stick' && this.needless(c, N, ext.F, cs, rs)) best = this.system(N, ext.F, cs, rs);
    // remember how each contact was, and write out every force
    const forces = ext.list.map((l) => l.slice()), ropes = [];
    for (const c of cs) { this.modes.set(c.key, c.on ? c.mode : null); this.modes.set(c.key + ':s', c.s); if (!c.on || !best.k.has(c)) continue; const k = best.k.get(c), ln = best.lam[k.n];
      const fn = V.mul(c.n, ln), ft = c.mode === 'stick' ? V.mul(c.t, best.lam[k.t]) : c.mode === 'slide' ? V.mul(c.t, -c.muK * c.s * ln) : { x: 0, y: 0 }, kindF = c.mode === 'slide' ? 'kinetic' : 'static';
      if (c.mode === 'free') c.mode = 'stick';
      forces[c.i.i].push({ kind: 'normal', F: fn, by: c.by }, { kind: kindF, F: ft, by: c.by });
      if (c.j) forces[c.j.i].push({ kind: 'normal', F: V.mul(fn, -1), by: c.i.el }, { kind: kindF, F: V.mul(ft, -1), by: c.i.el }); }
    for (const x of rs) { x.r.taut = x.on || x.s.L >= x.r.L0 - World.TOL; const T = x.on && best.k.has(x) ? Math.max(0, best.lam[best.k.get(x)]) : 0; ropes.push({ rope: x.r, T, taut: x.on });
      if (x.on) { if (x.s.A) forces[x.s.A.i].push({ kind: 'tension', F: V.mul(x.s.g.pullA, T), by: x.r.el }); if (x.s.B) forces[x.s.B.i].push({ kind: 'tension', F: V.mul(x.s.g.pullB, T), by: x.r.el }); } }
    for (const b of this.bodies) if (b.gone) { best.a[b.i] = { x: 0, y: 0 }; forces[b.i] = []; }
    return { a: best.a, forces, contacts: cs.filter((c) => c.on), ropes }; }

  // Can this sticking contact do without friction? (Nothing then slides along it, and every other rule still holds.)
  // If so it is left frictionless ('free') and true is returned.
  needless(c, N, F, cs, rs) { c.mode = 'free'; const s2 = this.system(N, F, cs, rs);
    const fine = s2 && Math.abs(V.dot(this.rel(c, (b) => s2.a[b.i]), c.t)) < 1e-9 && cs.every((d) => !d.on || s2.lam[s2.k.get(d).n] > -1e-9) && rs.every((x) => !x.on || s2.lam[s2.k.get(x)] > -1e-9);
    if (!fine) c.mode = 'stick'; return !!fine; }

  // One linear solve for a given set of active constraints:
  //   m a_i - (constraint forces on i) = (other forces on i)      for every block
  //   (each active constraint's acceleration condition)            for every constraint
  system(N, F, cs, rs) { const cons = [];
    for (const c of cs) { if (!c.on) continue;
      const ncol = c.mode === 'slide' ? V.sub(c.n, V.mul(c.t, c.muK * c.s)) : c.n, vn = V.dot(this.rel(c, (b) => b.v), c.n);
      cons.push({ owner: c, part: 'n', row: [[c.i, c.n], c.j && [c.j, V.mul(c.n, -1)]], col: [[c.i, ncol], c.j && [c.j, V.mul(ncol, -1)]], rhs: -(c.curv || 0) - 20 * vn });
      if (c.mode === 'stick') cons.push({ owner: c, part: 't', row: [[c.i, c.t], c.j && [c.j, V.mul(c.t, -1)]], col: [[c.i, c.t], c.j && [c.j, V.mul(c.t, -1)]], rhs: -20 * V.dot(this.rel(c, (b) => b.v), c.t) }); }
    for (const x of rs) { if (!x.on) continue; const s = x.s, terms = [s.A && [s.A, s.gA], s.B && [s.B, s.gB]];
      // (the rope's length is held at L0: a drift past it is pulled back gently. A rope a whisker short is not pushed
      // out: a rope cannot push, and with both ends at rest on something that would ask the impossible of them)
      cons.push({ owner: x, part: 'T', row: terms, col: terms.map((tm) => tm && [tm[0], V.mul(tm[1], -1)]), rhs: -s.curv - 20 * s.Ldot - 100 * Math.max(0, s.L - x.r.L0) }); }
    // Where constraints say the same thing twice (two blocks side by side on one floor: the friction between them
    // could be anything), the answer taken is the one with the smallest constraint forces. Each pass gives every
    // constraint a whisker of give (EPS) toward the last pass's answer; a few passes make it exact.
    const n = 2 * N + cons.length, EPS = 1e-7; let z = null, prev = new Float64Array(cons.length);
    for (let pass = 0; pass < 8; pass++) { const M = Array.from({ length: n }, () => new Float64Array(n + 1));
      for (const b of this.bodies) { M[2 * b.i][2 * b.i] = b.m; M[2 * b.i + 1][2 * b.i + 1] = b.m; M[2 * b.i][n] = F[b.i].x; M[2 * b.i + 1][n] = F[b.i].y; }
      cons.forEach((k, q) => { const r = 2 * N + q;
        for (const e of k.col) if (e) { M[2 * e[0].i][r] -= e[1].x; M[2 * e[0].i + 1][r] -= e[1].y; }
        for (const e of k.row) if (e) { M[r][2 * e[0].i] += e[1].x; M[r][2 * e[0].i + 1] += e[1].y; }
        M[r][r] = -EPS; M[r][n] = k.rhs - EPS * prev[q]; });
      const zz = World.gauss(M, n); if (!zz) return null; let change = 0;
      for (let q = 0; q < cons.length; q++) { change = Math.max(change, Math.abs(zz[2 * N + q] - prev[q])); prev[q] = zz[2 * N + q]; }
      z = zz; if (change < 1e-12 * (1 + Math.max(0, ...Array.from(prev, Math.abs)))) break; }
    const a = this.bodies.map((b) => ({ x: z[2 * b.i], y: z[2 * b.i + 1] })), lam = Array.from(z.slice(2 * N)), kmap = new Map();
    cons.forEach((k, q) => { if (k.part === 'T') kmap.set(k.owner, q); else { const e = kmap.get(k.owner) || {}; e[k.part] = q; kmap.set(k.owner, e); } });
    return { a, lam, k: kmap }; }

  static gauss(M, n) { for (let c = 0; c < n; c++) { let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
      if (Math.abs(M[p][c]) < 1e-14) return null; if (p !== c) { const t = M[p]; M[p] = M[c]; M[c] = t; }
      const d = M[c][c]; for (let r = 0; r < n; r++) { if (r === c) continue; const f = M[r][c] / d; if (f === 0) continue; const Rr = M[r], Rc = M[c]; for (let k = c; k <= n; k++) Rr[k] -= f * Rc[k]; } }
    const z = new Float64Array(n); for (let i = 0; i < n; i++) z[i] = M[i][n] / M[i][i]; return z; }

  // ---- moving on in time ----
  advance(dt) { if (this.stopped) return false; const last = this.rec[this.rec.length - 1]; if (last && last.t > this.t + 1e-9) this.rec = this.rec.filter((r) => r.t <= this.t + 1e-9); const n = Math.max(1, Math.round(dt / World.H)); for (let k = 0; k < n && !this.stopped; k++) this.steps(World.H); return true; }
  // One tick of the clock, cut into as many smaller steps as it takes for no block to move more than REACH in one: a fast
  // block meets a solid on its way instead of stepping past or through it (a slab and the thinnest block are 0.2 m
  // through together, so every overlap is caught on the side it came in by).
  static REACH = 0.03;
  steps(h) { let d = 0; for (const b of this.bodies) { if (b.gone) continue; const a = this.sol.a[b.i] || { x: 0, y: 0 }; d = Math.max(d, V.len(b.v) * h + V.len(a) * h * h / 2); }
    const k = Math.min(64, Math.max(1, Math.ceil(d / World.REACH - 1e-9))); for (let i = 0; i < k && !this.stopped; i++) this.step(h / k); }
  // Velocity Verlet: move with the acceleration at the start of the step, then take the velocity on with the
  // average of the accelerations at the start and the end. Exact when the forces are steady (most of a course in
  // forces), and it does not let a spring gain energy.
  step(h) { this.impacts(); const P0 = this.power(), sol = this.sol = this.solve(), v0 = this.bodies.map((b) => ({ ...b.v }));
    for (const b of this.bodies) { if (b.gone) continue; const a = sol.a[b.i]; b.p = { x: b.p.x + b.v.x * h + a.x * h * h / 2, y: b.p.y + b.v.y * h + a.y * h * h / 2 }; b.v = { x: b.v.x + a.x * h, y: b.v.y + a.y * h }; }
    // (a slide that comes to a stop within the step is stopped first: friction cannot take it on the other way)
    const stops = sol.contacts.filter((c) => this.modes.get(c.key) === 'slide' && V.dot(this.rel(c, (b) => b.v), c.t) * c.s <= 0);
    if (stops.length) this.stopSlides(stops, sol.contacts);
    else { const end = this.solve();
      for (const b of this.bodies) { if (b.gone) continue; const a0 = sol.a[b.i], a1 = end.a[b.i]; b.v = { x: v0[b.i].x + (a0.x + a1.x) * h / 2, y: v0[b.i].y + (a0.y + a1.y) * h / 2 }; } }
    // kinetic friction stops a slide; it does not start one the other way
    const ends = sol.contacts.filter((c) => this.modes.get(c.key) === 'slide' && V.dot(this.rel(c, (b) => b.v), c.t) * c.s <= 0);   // (it has come to a stop within this step)
    if (ends.length) this.stopSlides(ends, sol.contacts);
    this.t += h; this.W += (P0 + this.power()) * h / 2; this.settle(); this.check(); this.impacts(); this.sol = this.solve();
    if (Math.floor(this.t * World.REC + 1e-6) > Math.floor(this.rec[this.rec.length - 1].t * World.REC + 1e-6)) this.record(); }

  // ---- the recording: every 1/REC s of the run, what the graphs and the motion diagram need, and enough to
  // put the bench back to that moment (restore). Up to MAXREC seconds. ----
  static REC = 60;
  static MAXREC = 120;
  record() { if (this.t > World.MAXREC) return; const sol = this.sol, e = this.energy();
    this.rec.push({ t: this.t, e: { K: e.K, Ug: e.Ug, Us: e.Us, W: this.W, th: Math.max(0, this.E0 + this.W - e.E) },
      b: this.bodies.map((b) => ({ p: { ...b.p }, v: { ...b.v }, a: { ...sol.a[b.i] }, ang: b.ang, gone: b.gone })),
      f: this.bodies.map((b) => (b.gone ? [] : this.forcesOn(b.id).map((f) => ({ k: f.kind + '|' + (f.by ? f.by.id : ''), kind: f.kind, by: f.by ? f.by.id : 0, F: { ...f.F } })))),
      T: this.ropes.map((r) => this.tension(r.id) || 0),
      s: { modes: [...this.modes], taut: this.ropes.map((r) => r.taut), stopped: this.stopped, nev: this.events.length, W: this.W } }); }
  // back to a recorded moment (the recording itself is kept until the clock runs on from there)
  restore(r) { if (!r) return; this.t = r.t; this.bodies.forEach((b, i) => { const x = r.b[i]; b.p = { ...x.p }; b.v = { ...x.v }; b.ang = x.ang; b.gone = x.gone; });
    this.modes = new Map(r.s.modes); this.ropes.forEach((rp, i) => { rp.taut = r.s.taut[i]; }); this.stopped = r.s.stopped; this.events = this.events.slice(0, r.s.nev); this.notes = this.notes.filter((x) => x.t <= r.t + 1e-9); this.W = r.s.W; this.sol = this.solve(); }
  at(t) { const R = this.rec; if (!R.length) return null; let lo = 0, hi = R.length - 1; if (t <= R[0].t) return R[0]; if (t >= R[hi].t) return R[hi];
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (R[m].t <= t) lo = m; else hi = m; } return t - R[lo].t <= R[hi].t - t ? R[lo] : R[hi]; }
  // Slides that have come to a stop: each is stopped, and becomes a sticking contact. What is stuck to a block (by static
  // friction, a block riding on it) stops with it: a pair sliding together on a rough floor stops as one, and the top
  // block is not left creeping on the bottom one. A few passes, since stopping one contact can start another.
  stopSlides(stops, contacts) { for (let pass = 0; pass < 8; pass++) { let worst = 0;
      for (const c of stops) { const vt = V.dot(this.rel(c, (b) => b.v), c.t); this.modes.set(c.key, 'stick'); if (Math.abs(vt) < 1e-12) continue; worst = Math.max(worst, Math.abs(vt)); this.stopSlide(c, vt, contacts); }
      if (worst < 1e-9) break; } }
  // the blocks held to b by sticking block-to-block contacts (b among them)
  stuckTo(b, contacts) { const out = new Set([b]); let grew = true;
    while (grew) { grew = false; for (const c of contacts || []) { if (!c.j || this.modes.get(c.key) !== 'stick') continue; const inI = out.has(c.i), inJ = out.has(c.j); if (inI !== inJ) { out.add(inI ? c.j : c.i); grew = true; } } }
    return [...out]; }
  stopSlide(c, vt, contacts) { const Gi = this.stuckTo(c.i, contacts), mass = (G) => G.reduce((m, b) => m + b.m, 0);
    if (!c.j) { for (const b of Gi) b.v = V.sub(b.v, V.mul(c.t, vt)); return; }
    let Gj = this.stuckTo(c.j, contacts); const shared = Gi.some((b) => Gj.includes(b)), A = shared ? [c.i] : Gi; if (shared) Gj = [c.j];
    const mi = mass(A), mj = mass(Gj); for (const b of A) b.v = V.sub(b.v, V.mul(c.t, vt * mj / (mi + mj))); for (const b of Gj) b.v = V.add(b.v, V.mul(c.t, vt * mi / (mi + mj))); }
  // A block that lands (or hits a wall), or a rope that jerks taut, loses the speed that would break the rule: a perfectly
  // inelastic jolt, done as impulses passed back and forth until every contact and rope is satisfied.
  //   landing   the normal impulse J_n stops the approach; the surface also grips with a friction impulse against the
  //             sliding, up to mu_k J_n and never more than stops the slide (impact friction; none on a frictionless face)
  //   rope      an impulsive tension along the rope, the same size at both ends of an ideal rope over ideal pulleys, so
  //             the two ends leave with one speed along the rope (momentum along the rope is kept)
  // What the jolt takes from the kinetic energy shows as thermal energy (the books: E0 + W - E). A rope that jerks taut
  // noticeably is noted (this.notes), for the bench to tell the student.
  // The impulses are accumulated per contact and per rope and may be taken back (never below zero, and friction never past
  // mu_k times the normal impulse), so that a contact, a rope and friction acting on one block at once all come out exact
  // (sequential impulses; the projected Gauss-Seidel solution of the inelastic jolt).
  impacts() { const cs = this.contacts().filter((c) => c.gap <= World.TOL), vrel = (c) => this.rel(c, (b) => b.v);
    // (only when something breaks a rule: a resting bench is left exactly as it is)
    const rs = this.ropes.map((r) => ({ r, s: this.ropeState(r) })).filter((x) => x.s && x.s.L >= x.r.L0 - World.TOL);
    if (!cs.some((c) => V.dot(vrel(c), c.n) < -World.VEPS) && !rs.some((x) => x.s.Ldot > World.VEPS)) return;
    const N = new Map(), Tt = new Map(), R = new Map(), jerked = new Set();
    for (const x of rs) if (x.s.Ldot > World.JERK) jerked.add(x.r);
    for (let it = 0; it < 400; it++) { let worst = 0;
      for (const c of cs) { const wi = 1 / c.i.m, wj = c.j ? 1 / c.j.m : 0, w = wi + wj, n0 = N.get(c) || 0, n1 = Math.max(0, n0 - V.dot(vrel(c), c.n) / w), dn = n1 - n0;
        if (dn) { c.i.v = V.add(c.i.v, V.mul(c.n, dn * wi)); if (c.j) c.j.v = V.sub(c.j.v, V.mul(c.n, dn * wj)); N.set(c, n1); worst = Math.max(worst, Math.abs(dn) * w); }
        if (c.muK > 0) { const t0 = Tt.get(c) || 0, lim = c.muK * n1, t1 = Math.max(-lim, Math.min(lim, t0 - V.dot(vrel(c), c.t) / w)), dt = t1 - t0;
          if (dt) { c.i.v = V.add(c.i.v, V.mul(c.t, dt * wi)); if (c.j) c.j.v = V.sub(c.j.v, V.mul(c.t, dt * wj)); Tt.set(c, t1); worst = Math.max(worst, Math.abs(dt) * w); } } }
      for (const x of rs) { const s = this.ropeState(x.r); if (!s) continue; const w = (s.A ? V.dot(s.gA, s.gA) / s.A.m : 0) + (s.B ? V.dot(s.gB, s.gB) / s.B.m : 0); if (w <= 0) continue;
        const p0 = R.get(x.r) || 0, p1 = Math.max(0, p0 + s.Ldot / w), dp = p1 - p0; if (!dp) continue;
        if (s.A) s.A.v = V.sub(s.A.v, V.mul(s.gA, dp / s.A.m)); if (s.B) s.B.v = V.sub(s.B.v, V.mul(s.gB, dp / s.B.m)); R.set(x.r, p1); worst = Math.max(worst, Math.abs(dp) * w); }
      if (worst < 1e-12) break; }
    for (const x of rs) if ((R.get(x.r) || 0) > 0) x.r.taut = true;
    for (const r of jerked) if ((R.get(r) || 0) > 0) { const s = this.ropeState(r); this.notes.push({ t: this.t, what: 'jerk', id: r.id, ends: s ? [s.A, s.B].filter(Boolean).map((b) => b.id) : [] }); } }
  // The tilt a block takes from what it rests on, unless at that tilt it would be inside another solid: a block coming
  // down a ramp onto the floor, its front corner on the floor and its back still on the ramp, turns only as far as it can
  // (it rocks over from the ramp's tilt to the floor's as it goes, instead of being level while half inside the ramp).
  lean(b, best) { const want = best.sup, cur = b.ang, d = Angle.diff(cur, want); if (Math.abs(d) < 1e-9) return want;
    // (turned, it stays down on what it rests on: it turns about where it touches, not about its centre)
    const n = best.n, ext = (a) => { const u = V.polar(a), v = V.left(u); return Math.abs(V.dot(n, u)) * b.w / 2 + Math.abs(V.dot(n, v)) * b.h / 2; }, c0 = b.p;
    const seat = (a) => (best.corner || best.j ? c0 : V.at(c0, n, ext(a) - ext(cur) - best.gap));
    const others = this.solids.filter((S) => S.s.el !== best.by), deep = (a) => { b.p = seat(a); const m = others.reduce((x, S) => Math.max(x, World.depth(b, a, S.pts)), 0); b.p = c0; return m; };
    // (and never deeper in than it is now)
    const ok = Math.max(1e-4, deep(cur)); let f = 1;
    if (deep(want) > ok) { let lo = 0, hi = 1; for (let k = 0; k < 30; k++) { const mid = (lo + hi) / 2; if (deep(cur + d * mid) <= ok) lo = mid; else hi = mid; } f = lo; }
    if (f < 1) { b.p = seat(cur + d * f); return Angle.diff(0, cur + d * f); }
    return want; }
  // how far block b at tilt `ang` is inside the convex polygon pts (0 if it is clear of it)
  static depth(b, ang, pts) { const R = b.el.corners(b.p, ang); let o = Infinity;
    for (const P of [R, pts]) for (let i = 0; i < P.length; i++) { const e = V.sub(P[(i + 1) % P.length], P[i]), l = V.len(e); if (l < 1e-12) continue; const n = { x: -e.y / l, y: e.x / l };
      let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity; for (const p of R) { const x = V.dot(p, n); a0 = Math.min(a0, x); a1 = Math.max(a1, x); } for (const p of pts) { const x = V.dot(p, n); b0 = Math.min(b0, x); b1 = Math.max(b1, x); }
      o = Math.min(o, a1 - b0, b1 - a0); if (o <= 0) return 0; } return o; }
  // A block in the air that has just come off a corner (flown off a table's edge, or tipped over it and let go) keeps its
  // bottom face clear of that corner: if the corner would be inside it, it turns, the least it can, so that the corner is on
  // its bottom face (it goes over nose down). Nothing but its tilt changes.
  clear(b) { const u = V.polar(b.ang), v = V.left(u);
    for (const S of this.solids) for (const k of S.corners) { if (!k.live) continue; const d = V.sub(k.p, b.p), du = V.dot(d, u), dv = V.dot(d, v);
      if (dv >= -1e-9 || Math.abs(du) >= b.w / 2 - 1e-9 || dv <= -b.h / 2 + 1e-9) continue;
      // the tilts at which the line of the bottom face goes through the corner: sin(gamma - phi) = -h / (2 |d|)
      const r = V.len(d), q = b.h / (2 * r); if (q > 1) continue; const gam = Angle.of(d), a1 = gam + Angle.deg(Math.asin(q)), a2 = gam + 180 - Angle.deg(Math.asin(q));
      const best = [a1, a2].map((a) => Angle.diff(b.ang, a)).sort((x, y) => Math.abs(x) - Math.abs(y))[0]; if (Math.abs(best) < 75) b.ang = Angle.diff(0, b.ang + best); } }
  static JERK = 0.05;   // m/s: a rope that jerks taut faster than this is worth telling the student about
  // positions back onto the rules (nothing sunk into anything or hovering just off it, no rope longer than itself), and tilts onto supports
  settle() { for (let it = 0; it < 6; it++) {
      for (const b of this.bodies) { if (b.gone) continue; let best = null; for (const c of this.contacts()) if (c.i === b && c.sup !== null && c.gap <= World.TOL && (!best || c.n.y > best.n.y)) best = c; if (best) b.ang = this.lean(b, best); else this.clear(b); }
      // (a block resting within TOL of a face is set down onto it: left hanging at the edge of TOL it would flicker
      // between touching and not, and a rope tied to it between taut and slack)
      for (const c of this.contacts()) { const vn = V.dot(this.rel(c, (b) => b.v), c.n); if (c.gap === 0 || (c.gap > 0 && Math.abs(vn) > World.VEPS)) continue; const d = -c.gap, wi = 1 / c.i.m, wj = c.j ? 1 / c.j.m : 0;
        c.i.p = V.add(c.i.p, V.mul(c.n, d * wi / (wi + wj))); if (c.j) c.j.p = V.sub(c.j.p, V.mul(c.n, d * wj / (wi + wj))); }
      for (const r of this.ropes) { const s = this.ropeState(r); if (!s) continue; const ex = s.L - r.L0;
        // (too long: pulled in. A whisker short but counted taut and still: let out by its free ends, those not resting on anything)
        let A = s.A, B = s.B; if (ex <= 1e-7) { if (ex >= -1e-7 || ex < -World.TOL || !r.taut || Math.abs(s.Ldot) > World.VEPS) continue;
          const rests = (b) => this.contacts().some((c) => (c.i === b || c.j === b) && c.gap <= World.TOL); if (A && rests(A)) A = null; if (B && rests(B)) B = null; }
        const w = (A ? V.dot(s.gA, s.gA) / A.m : 0) + (B ? V.dot(s.gB, s.gB) / B.m : 0); if (w <= 0) continue; const P = ex / w;
        if (A) A.p = V.sub(A.p, V.mul(s.gA, P / A.m)); if (B) B.p = V.sub(B.p, V.mul(s.gB, P / B.m)); } } }
  // the clock stops when a block runs into a pulley; a block that falls away or goes off the side has left the bench
  check() { for (const r of this.ropes) { const g = r.geo; if (!g || g.direct) continue;
      for (const [end, leg] of [[r.from, g.legA], [r.to, g.legB]]) { const b = this.byId.get(end); if (!b || b.gone) continue; if (leg < Math.min(b.w, b.h) / 2 + 0.01) { this.stopped = { why: 'pulley', id: b.id, text: 'reached the pulley' }; return; } } }
    for (const b of this.bodies) { if (b.gone) continue; const text = b.p.y < World.FALL ? 'fell off the bench' : b.p.x < BOARD.x0 - World.SIDE || b.p.x > BOARD.x1 + World.SIDE ? 'went off the side of the bench' : null; if (!text) continue;
      // (the last one to go off the side, still on its floor, ends the run with its last numbers standing, so that the energies still add up)
      if (this.contacts().some((c) => (c.i === b || c.j === b) && c.gap <= World.TOL) && this.bodies.every((x) => x === b || x.gone)) { this.events.push({ t: this.t, id: b.id, text }); this.stopped = { why: 'gone', text: 'it ' + text }; return; }
      // (what it carries away leaves the energy books with it: it does not turn into heat)
      this.E0 -= b.m * V.dot(b.v, b.v) / 2 + b.m * this.g * b.p.y; b.gone = true; b.v = { x: 0, y: 0 }; this.events.push({ t: this.t, id: b.id, text });
      if (this.bodies.every((x) => x.gone)) this.stopped = { why: 'gone', text: 'everything has left the bench' }; } }

  // ---- read-outs ----
  body(id) { return this.byId.get(id) || null; }
  forcesOn(id) { const b = this.byId.get(id); return b ? this.sol.forces[b.i].filter((f) => f.kind === 'weight' || f.kind === 'normal' || V.len(f.F) > 1e-6) : []; }
  accel(id) { const b = this.byId.get(id); return b ? this.sol.a[b.i] : null; }
  tension(ropeId) { const r = this.sol.ropes.find((x) => x.rope.id === ropeId); return r ? r.T : null; }
  // kinetic, gravitational (zero at y = 0) and spring energy
  energy() { let K = 0, Ug = 0, Us = 0; for (const b of this.bodies) { if (b.gone) continue; K += b.m * V.dot(b.v, b.v) / 2; Ug += b.m * this.g * b.p.y; }
    for (const s of this.springs) { const pa = this.posOf(s.from), pb = this.posOf(s.to); if (pa && pb) { const x = V.dist(pa, pb) - s.rest; Us += s.k * x * x / 2; } } return { K, Ug, Us, U: Ug + Us, E: K + Ug + Us }; }
}
