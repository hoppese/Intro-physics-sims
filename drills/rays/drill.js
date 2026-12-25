// drills/rays/drill.js: "Draw the ray", ray optics. Five levels; each has a question maker (gen) and a checker (check).
// No page code here: the tests run it in Node. Pictures are lists of shapes (engine/scene.js); answers are rays drawn
// from a dot (engine/ray.js), and in level 5 a marker too.
//
// Every one-ray question carries q.ray = { A the dot, want the exact direction, rule, traps, side, why, ok }:
//   rule: { dir } (within TOL degrees), { through: P } (the half-line passes within PT_TOL of P) or { from: P } (it
//   leaves as if it came from P: its backward extension passes within PT_TOL of P);
//   traps: [direction, message, radius?]: the classic wrong rays; a wrong ray nearer a trap than the right answer (and
//   within its radius, TRAP by default) gets that mistake's message as its first sentence;
//   side: [direction, message]: a ray more than 90° from that direction is on the wrong side (through a mirror, back
//   through a lens), with its own message; bend (level 2 only): bent the wrong way at the surface.
//
// Notation follows the optics sims (lens-ray-tracer, mirror-ray-tracer, ray-optics, Optics Lab): light travels left to
// right, the object stands on the axis to the left; F the focal points, C the center of curvature; a thin lens is a line
// with arrowheads pointing out (converging) or in (diverging); an ideal curved mirror is drawn flat (where it reflects)
// with its ends curled the way it curves; n₁ sin θ₁ = n₂ sin θ₂ with angles from the normal; real or virtual, upright
// or inverted.
import { int, pick, rad, deg, angleDiff, norm360, dirOf } from '../engine/rand.js';
import { i, frac } from '../engine/math.js';
import { unit, refract, critical, thinOut, imageOf, along, distToLine, distToHalfLine, clipToView, cross } from '../engine/ray.js';

export const TITLE = 'Streak drill: draw the ray';
export const TOL = 4;       // degrees either side of a ray's right direction that still count
export const PT_TOL = 0.3;  // a ray that should pass through (or come from) a focal point: within this many grid squares
export const TRAP = 8;      // a wrong ray this close (degrees) to a classic mistake gets that mistake's message
export const IMG_TOL = 0.5; // level 5: the marker this close to the image tip (grid squares)

const add = (p, d, k = 1) => [p[0] + d[0] * k, p[1] + d[1] * k];
const r2 = (x) => Math.round(x * 100) / 100;
const signed = (a) => ((((a % 360) + 540) % 360) - 180); // an angle folded into -180 to 180
const rot = (p, R) => { const c = Math.cos(rad(R)), s = Math.sin(rad(R)); return [p[0] * c - p[1] * s, p[0] * s + p[1] * c]; };
const sub1 = (x) => `<sub>${x}</sub>`;
const TH = (k) => `θ${sub1(k)}`;

// ------------------------------------------------------------------ checking (shared by every level)
/** Does a ray from R.A in direction dir obey R's rule? */
export function obeys(R, dir) {
  const rl = R.rule;
  if (rl.through) return distToHalfLine(rl.through, R.A, dir) <= PT_TOL;
  if (rl.from) return along(rl.from, R.A, dir) < 0 && distToLine(rl.from, R.A, dir) <= PT_TOL;
  return angleDiff(dir, rl.dir) <= TOL;
}
/** Judge one drawn direction: { right } or { right: false, lead } with lead the first sentence for a classic mistake. */
export function judgeRay(R, dir) {
  if (obeys(R, dir)) return { right: true, lead: '' };
  const dW = angleDiff(dir, R.want);
  const hit = R.traps.map(([t, msg, rad = TRAP]) => [angleDiff(dir, t), msg, rad]).filter(([x, , rad]) => x <= rad && x < dW).sort((a, b) => a[0] - b[0])[0];
  if (hit) return { right: false, lead: hit[1] };
  if (R.side && angleDiff(dir, R.side[0]) > 90) return { right: false, lead: R.side[1] };
  const b = R.bend;
  if (b && angleDiff(dir, b.normal) <= 90) {
    const phi = Math.sign(Math.sin(rad(R.want - b.normal))) * signed(dir - b.normal); // + on the far side of the normal
    if (phi < -1) return { right: false, lead: b.cross };
    if (b.toward ? phi > b.th1 + 1 : phi < b.th1 - 1) return { right: false, lead: b.msg };
  }
  return { right: false, lead: '' };
}
const headFor = (from, to) => { const L = Math.hypot(to[0] - from[0], to[1] - from[1]); return L > 0 ? Math.min(0.5, 2.2 / L) : null; };
/** A ray from A to the edge of the view. */
const rayTo = (A, dir, view, c) => { const end = clipToView(A, dir, view); return { t: 'ray', from: A, to: end, c, head: headFor(A, end) }; };
/** The dashed backward extension of a ray from A that leaves as if it came from P: from A back past P. */
function backExt(A, dir, P, c) {
  const back = -along(P, A, dir);
  return { t: 'line', from: A, to: add(A, unit(dir + 180), back + 0.9), c: c + ' ext', dash: true };
}
/** The right answer drawn on the picture for one ray. */
function answerShapes(q, R) {
  const out = [rayTo(R.A, R.want, q.view, 'ans')];
  if (R.rule.from) out.push(backExt(R.A, R.want, R.rule.from, 'ans'));
  return out;
}
/** Levels 1 to 4: one ray, the answer { r: { dir } | null }. */
function checkOne(q, a) {
  const r = a?.r;
  if (!r) return { incomplete: 'Draw the ray first: drag from the dot.' };
  const R = q.ray, j = judgeRay(R, r.dir);
  if (j.right) return { right: true, reason: R.ok, ...(R.rule.from ? { after: [backExt(R.A, r.dir, R.rule.from, 'me')] } : {}) };
  return { right: false, reason: `${j.lead ? j.lead + ' ' : ''}${R.why}`, reveal: answerShapes(q, R), trap: j.lead || null };
}

// ------------------------------------------------------------------ levels 1 and 2: turning and flipping a picture
// Levels 1 and 2 are built in one standard position (surface along the x axis, the light arriving from the upper left,
// the dot at the origin), then flipped (sy: upside down, sx: left-right), turned by R degrees and moved to `at`.
function frame({ R = 0, sx = 1, sy = 1, at = [0, 0] }) {
  const d = (a) => { let b = sy < 0 ? -a : a; b = sx < 0 ? 180 - b : b; return norm360(b + R); };
  const p = (q) => add(rot([sx * q[0], sy * q[1]], R), at);
  const shape = (sh) => {
    const o = { ...sh };
    for (const k of ['from', 'to', 'at']) if (o[k]) o[k] = p(o[k]);
    if (o.pts) o.pts = o.pts.map(p);
    if (o.t === 'arc') { o.a0 = d(sh.a0); o.a1 = o.a0 + signed(d(sh.a1) - o.a0); }
    return o;
  };
  return { d, p, shapes: (list) => list.map(shape) };
}
/** Where an incoming ray starts: back from A along its direction, most of the way to the edge (at most 5.5). */
function incomingStart(A, dirIn, view) {
  const E = clipToView(A, dirIn + 180, view), L = Math.min(5.5, 0.9 * Math.hypot(E[0] - A[0], E[1] - A[1]));
  return add(A, unit(dirIn + 180), L);
}
/** The angle between the normal (direction nd) and a ray direction rd, marked with an arc at A. */
const angleArc = (A, nd, rd, th, c = 'ang', r = 1.5) => ({ t: 'arc', at: A, r, a0: nd, a1: nd + signed(rd - nd), c, label: `${th}°`, lr: 0.6 });

// ------------------------------------------------------------------ level 1: a flat mirror
const M_SURF = `Measure both angles from the normal (the dashed line), not from the mirror's surface.`;
const M_BACK = `It only bounces straight back if it hits the mirror head-on, along the normal.`;
const M_THRU = `Light cannot go through a mirror: it bounces back off the shiny side.`;
const V1 = [-8, -4.2, 8, 4.2];
const L1 = {
  id: 'flat', title: 'Flat mirror',
  intro: `Measure angles from the <b>normal</b>, the dashed line perpendicular to the mirror. The reflected ray leaves at the same angle as the incoming one, on the other side of the normal.`,
  gen(rng) {
    const th = pick(rng, [...Array.from({ length: 26 }, (_, k) => 15 + k), ...Array.from({ length: 21 }, (_, k) => 50 + k)]); // 15° to 70°, never 41° to 49°
    const R = norm360(pick(rng, [0, 90, 180, 270]) + pick(rng, [0, 0, 1, -1]) * int(rng, 10, 25)), sx = pick(rng, [1, -1]);
    const F = frame({ R, sx, at: rot([0, -1.5], R) }), A = F.p([0, 0]);
    // standard position: mirror along y = 0 facing up, light arriving down and to the right at th from the normal
    const dirIn = F.d(270 + th), nrm = F.d(90), want = F.d(90 - th);
    const hatch = [];
    for (let x = -14; x <= 14; x += 0.6) hatch.push({ t: 'line', from: [x, 0], to: [x - 0.45, -0.45], c: 'hatch' });
    const scene = [
      ...F.shapes([{ t: 'poly', pts: [[-30, 0], [30, 0], [30, -30], [-30, -30]], c: 'wall' }, ...hatch, { t: 'line', from: [-30, 0], to: [30, 0], c: 'mirror' },
        { t: 'line', from: [0, 0], to: [0, 4.2], c: 'normal', dash: true }]),
      { t: 'ray', from: incomingStart(A, dirIn, V1), to: A, c: 'inc' }, angleArc(A, nrm, dirIn + 180, th)];
    return {
      key: `${R}|${sx}|${th}`, id: 'flat', view: V1, scene,
      prompt: `Light hits a flat mirror ${th}° from the normal (dashed). Draw the reflected ray from the dot.`,
      alt: `A flat mirror, shaded behind, with its normal drawn dashed at the dot. The incoming ray arrives ${th}° from the normal.`,
      ray: { A, want, rule: { dir: want }, th,
        traps: [[F.d(th), M_SURF], [F.d(90 + th), M_BACK]], side: [nrm, M_THRU],
        why: `The angle of reflection equals the angle of incidence, both from the normal: ${th}° on the other side of it.`,
        ok: `${th}° in, ${th}° out, both from the normal.` },
      input: { type: 'rays', slots: [{ id: 'r', at: A, aria: 'The reflected ray' }] },
    };
  },
  check(q, a) {
    const res = checkOne(q, a);
    if (res.reveal) res.reveal.push(angleArc(q.ray.A, q.ray.side[0], q.ray.want, q.ray.th, 'ans', 1.9));
    return res;
  },
};

// ------------------------------------------------------------------ level 2: refraction (and total internal reflection)
export const MAT = { air: { n: '1.00', fill: null }, water: { n: '1.33', fill: 'water' }, glass: { n: '1.50', fill: 'glass' } };
const V2 = [-8, -4.4, 8, 4.4];
const R_STRAIGHT = `It does bend: light changes direction where it crosses into a material with a different ${i('n')}.`;
const R_SURF = `Measure the angles from the normal (the dashed line), not from the surface.`;
const R_CROSS = `The ray carries on to the far side of the normal; it does not stay on the side it came in on.`;
/** Pick a refraction question: indices, angle, and whether it is total internal reflection. Avoids cases where the
 *  answer would sit within a few degrees of a classic mistake (little bending, θ₂ near 45°, θ₁ near the critical angle). */
export function pickRefraction(rng) {
  for (;;) {
    const inward = rng() < 0.4, mat = pick(rng, ['water', 'glass']), m1 = inward ? 'air' : mat, m2 = inward ? mat : 'air';
    const n1 = +MAT[m1].n, n2 = +MAT[m2].n, thc = critical(n1, n2), tir = !inward && rng() < 0.4;
    const th1 = tir ? int(rng, Math.ceil(thc) + 5, 75) : inward ? int(rng, 20, 75) : int(rng, 10, Math.floor(thc) - 5);
    if (tir) { if (Math.abs(90 - 2 * th1) >= 8) return { m1, m2, n1, n2, th1, thc, tir }; continue; }
    const th2 = deg(Math.asin((n1 / n2) * Math.sin(rad(th1))));
    if (Math.abs(th2 - th1) >= 8 && th2 <= 78 && Math.abs(90 - 2 * th2) >= 8) return { m1, m2, n1, n2, th1, th2, thc, tir };
  }
}
const L2 = {
  id: 'refract', title: 'Refraction',
  intro: `Snell's law: ${i('n')}<sub>1</sub> sin θ<sub>1</sub> = ${i('n')}<sub>2</sub> sin θ<sub>2</sub>, angles from the normal; into a bigger ${i('n')} the ray bends toward the normal, into a smaller one away from it. Going into a smaller ${i('n')} past the critical angle, no light gets through: it all reflects.`,
  gen(rng) {
    const P = pickRefraction(rng), { m1, m2, n1, n2, th1, th2, thc, tir } = P, sx = pick(rng, [1, -1]), sy = m1 === 'air' ? 1 : -1;
    // standard position: material 1 above y = 0, the light arriving down and to the right; leaving water or glass, the
    // picture is turned upside down so the water or glass is always below
    const F = frame({ sx, sy }), A = [0, 0], dirIn = F.d(270 + th1), into = F.d(270);
    const want = tir ? F.d(90 - th1) : F.d(270 + th2);
    const fill = MAT[m1].fill || MAT[m2].fill, P0 = incomingStart(A, dirIn, V2), side = Math.sign(P0[0]) || 1;
    const lab = (m, x, y) => ({ t: 'label', at: [x, y], s: `${m}, {i:n} = ${MAT[m].n}`, c: 'mute', anchor: x > 0 ? 'end' : 'start' });
    const scene = [
      ...F.shapes([{ t: 'poly', pts: MAT[m1].fill ? [[-30, 0], [30, 0], [30, 30], [-30, 30]] : [[-30, 0], [30, 0], [30, -30], [-30, -30]], c: fill },
        { t: 'line', from: [-30, 0], to: [30, 0], c: 'surface' }, { t: 'line', from: [0, -4.4], to: [0, 4.4], c: 'normal', dash: true }]),
      { t: 'ray', from: P0, to: A, c: 'inc' }, angleArc(A, F.d(90), dirIn + 180, th1),
      lab(m1, -side * 7.7, sy * 3.75 - (sy < 0 ? 0.25 : 0)), lab(m2, side * 7.7, -sy * 3.75 - (sy > 0 ? 0.25 : 0))];
    const c = thc == null ? '' : thc.toFixed(1);
    const ray = tir
      ? { A, want, rule: { dir: want },
        traps: [[F.d(th1), R_SURF], [F.d(90 + th1), `It only reflects straight back if it hits the surface head-on, along the normal.`]],
        side: [F.d(90), `No light gets out at this angle: it all reflects.`],
        why: `The critical angle is θ<sub>c</sub> = ${c}° (sin θ<sub>c</sub> = ${frac(MAT[m2].n, MAT[m1].n)}); ${th1}° is past it, so all the light reflects at ${th1}°.`,
        ok: `Past the critical angle: all of it reflects, at ${th1}° from the normal.` }
      : { A, want, rule: { dir: want },
        traps: [[dirIn, R_STRAIGHT, 2.5], [F.d(90 - th1), m1 === 'air'
          ? `That is the reflection; going into a bigger ${i('n')}, light always gets through, so draw the ray in the ${m2}.`
          : `That is the reflection; ${th1}° is less than the critical angle (${c}°), so light gets out into the air.`],
        ...(Math.abs(90 - th2 - th1) >= 5 ? [[F.d(360 - th2), R_SURF]] : [])],
        side: [into, `Here the light does get through: draw the ray that crosses into the ${m2}.`],
        bend: { normal: into, th1, toward: n2 > n1, cross: R_CROSS,
          msg: n2 > n1 ? `Going into ${m2} (bigger ${i('n')}), light bends toward the normal, not away from it.` : `Coming out into ${m2} (smaller ${i('n')}), light bends away from the normal, not toward it.` },
        why: `Snell's law: ${MAT[m1].n} sin ${th1}° = ${MAT[m2].n} sin θ<sub>2</sub>, so θ<sub>2</sub> = ${th2.toFixed(1)}° from the normal.`,
        ok: `θ<sub>2</sub> = ${th2.toFixed(1)}°: bent ${n2 > n1 ? 'toward' : 'away from'} the normal.` };
    return {
      key: `${m1}${m2}|${th1}|${sx}`, id: tir ? 'tir' : m1 === 'air' ? 'in' : 'out', tir, th1, th2: tir ? null : th2, n1, n2, view: V2, scene, ray,
      prompt: `Draw the ray that crosses into the ${m2}, or the reflected ray if no light can get through.`,
      alt: `The flat surface between ${m1} (n = ${MAT[m1].n}) and ${m2} (n = ${MAT[m2].n}), with the normal dashed through the dot. The incoming ray, in the ${m1}, arrives ${th1}° from the normal.`,
      input: { type: 'rays', hint: 'Drag from the dot: the ray follows your finger, and its angle from the normal shows beside it. Drag again to change it.',
        slots: [{ id: 'r', at: A, aria: 'The ray leaving the dot', normal: into }] },
    };
  },
  check(q, a) {
    const res = checkOne(q, a);
    // side[0] is the normal on the side the light leaves on (into the new material, or back for a reflection)
    if (res.reveal) res.reveal.push(angleArc(q.ray.A, q.ray.side[0], q.ray.want, q.tir ? q.th1 : q.th2.toFixed(1), 'ans', 2.1));
    return res;
  },
};

// ------------------------------------------------------------------ levels 3 to 5: lenses and curved mirrors
export const ELEMENTS = {
  conv: { lens: true, name: 'converging lens', sign: 1 },
  div: { lens: true, name: 'diverging lens', sign: -1 },
  concave: { lens: false, name: 'concave mirror', sign: 1 },
  convex: { lens: false, name: 'convex mirror', sign: -1 },
};
const EH = 4.3; // the drawn half-height of a lens or mirror
const tri = (tip, d) => { const u = unit(d), n = [-u[1], u[0]], b = add(tip, u, -0.48); return { t: 'poly', pts: [tip, add(b, n, 0.24), add(b, n, -0.24)], c: 'lenshead' }; };
const fpt = (x, s) => [{ t: 'circle', at: [x, 0], r: 0.11, c: 'fpt' }, { t: 'label', at: [x, -0.62], s, c: 'flbl' }];
/** The element at x = 0, its focal points (and C for a concave mirror), the axis, and the object arrow. */
function bench(kind, f, s, h, view) {
  const E = ELEMENTS[kind], F = Math.abs(f), out = [{ t: 'line', from: [view[0], 0], to: [view[2], 0], c: 'axisln' }];
  if (E.lens) {
    const conv = kind === 'conv';
    out.push({ t: 'line', from: [0, -EH], to: [0, EH], c: 'lens' }, tri(conv ? [0, EH + 0.1] : [0, EH], conv ? 90 : 270), tri(conv ? [0, -EH - 0.1] : [0, -EH], conv ? 270 : 90), ...fpt(-F, 'F'), ...fpt(F, 'F'));
  } else {
    const c = kind === 'concave' ? -1 : 1; // the ends curl toward the light for a concave mirror, away for a convex one
    for (let y = -EH + 0.15; y < EH; y += 0.55) out.push({ t: 'line', from: [0.05, y], to: [0.5, y + 0.45], c: 'hatch' });
    out.push({ t: 'line', from: [0, -EH], to: [0, EH], c: 'mirror' },
      { t: 'curve', pts: [[0, EH], [0.12 * c, EH + 0.3], [0.42 * c, EH + 0.6]], c: 'mirror' }, { t: 'curve', pts: [[0, -EH], [0.12 * c, -EH - 0.3], [0.42 * c, -EH - 0.6]], c: 'mirror' });
    out.push(...(f > 0 ? [...fpt(-F, 'F'), ...fpt(-2 * F, 'C')] : fpt(F, 'F')));
  }
  out.push(E.lens ? { t: 'label', at: [0, EH + 0.75], s: E.name, c: 'mute' } : { t: 'label', at: [-0.5, EH + 0.55], s: E.name, c: 'mute', anchor: 'end' });
  // the object's name goes one line lower when a focal point's letter sits under it, so the two never overlap
  const marks = E.lens ? [-F, F] : f > 0 ? [-F, -2 * F] : [F], crowded = marks.some((x) => Math.abs(x + s) < 1.4);
  out.push({ t: 'arrow', from: [-s, 0], to: [-s, h], c: 'obj', w: 3 }, { t: 'label', at: [-s, crowded ? -1.3 : -0.62], s: 'object', c: 'mute' });
  return out;
}
/** The picture's edges: everything that matters (object, F, C, the image when wanted) inside, 19 to 22 wide (wide and
 *  low, so the page fits a laptop screen without scrolling). */
function viewFor(kind, f, s, im) {
  const E = ELEMENTS[kind], F = Math.abs(f);
  let x0 = Math.min(-s, kind === 'concave' ? -2 * F : -F, im ? im.x : 0) - 1.3;
  let x1 = E.lens ? Math.max(F + 2.5, im ? im.x + 1.8 : 0, 5) : Math.max(2.4, kind === 'convex' ? F + 1.2 : 0, im ? im.x + 1.2 : 0);
  if (x1 - x0 < 19) { if (E.lens) { const pad = (19 - x1 + x0) / 2; x0 -= pad; x1 += pad; } else x0 = x1 - 19; }
  return [r2(x0), -5, r2(x1), 5.5];
}

const NOT_BENT = `The lens does not bend a ray through its center.`;
const L_FWD = `Light goes on through a lens: draw the ray on the far side.`;
const M_BACKSIDE = `Light cannot go through a mirror: it bounces back off the front.`;
const VERTEX = `At the center of the mirror the ray reflects at an equal angle on the other side of the axis.`;
/** One principal ray from the object's tip (-s, h): 'par' parallel to the axis, 'mid' through the center of the lens
 *  or mirror, 'foc' through the near focal point (or aimed at the far one). null when that ray does not make a good
 *  question here (too close to the axis, a classic mistake too close to the answer). */
export function principal(kind, f, s, h, type) {
  const E = ELEMENTS[kind], mirror = !E.lens, T = [-s, h];
  if (type === 'foc' && f > 0 && s <= f) return null;
  const A = type === 'par' ? [0, h] : type === 'mid' ? [0, 0] : [0, (-h * f) / (s - f)];
  if (type === 'foc' && (Math.abs(A[1]) < 0.8 || Math.abs(A[1]) > 3.4)) return null;
  const dIn = dirOf(A[0] - T[0], A[1] - T[1]);
  if (type === 'mid' && angleDiff(dIn, 0) < 12) return null;
  const want = thinOut(dIn, A[1], f, mirror), K = mirror ? [-f, 0] : [f, 0]; // K: where a parallel ray goes (or seems to come from)
  const toward = (P) => dirOf(P[0] - A[0], P[1] - A[1]), away = (P) => dirOf(A[0] - P[0], A[1] - P[1]);
  let traps, why, ok;
  if (type === 'mid') {
    if (E.lens) { traps = [[0, NOT_BENT]]; why = `At its center a thin lens is like a thin flat sheet of glass, so the ray goes straight on.`; ok = `Straight through the center, unbent.`; }
    else { traps = [[dIn + 180, `It only comes straight back if it hits the mirror head-on, along the axis.`], [180, `Only a ray that arrives along the axis reflects back along it.`]]; why = VERTEX; ok = `Equal angles on either side of the axis.`; }
  } else if (kind === 'conv') {
    if (type === 'par') { traps = [[away([-f, 0]), `That is what a diverging lens does.`], [0, `A lens does bend a ray that arrives parallel to the axis.`]]; why = `A ray parallel to the axis leaves a converging lens through the focal point on the far side.`; ok = `Through the far focal point.`; }
    else { traps = [[toward([f, 0]), `Not through the other focal point.`], [dIn, `The lens does bend this ray.`]]; why = `A ray through the near focal point leaves a converging lens parallel to the axis.`; ok = `Parallel to the axis.`; }
  } else if (kind === 'div') {
    if (type === 'par') { traps = [[toward([-f, 0]), `That is what a converging lens does.`], [0, `A lens does bend a ray that arrives parallel to the axis, and a diverging lens bends it away from the axis.`]]; why = `A ray parallel to the axis leaves a diverging lens as if it came from the near focal point (the dashed line).`; ok = `Spread out, as if from the near focal point.`; }
    else { traps = [[dIn, `The lens does bend this ray.`]]; why = `A ray aimed at the far focal point leaves a diverging lens parallel to the axis.`; ok = `Parallel to the axis.`; }
  } else if (kind === 'concave') {
    if (type === 'par') { traps = [[toward([-2 * f, 0]), `Not through C: F is halfway between the mirror and C.`], [180, `A curved mirror does not reflect like a flat one.`]]; why = `A ray parallel to the axis reflects from a concave mirror through F.`; ok = `Through F.`; }
    else { traps = [[norm360(dIn + 180), `It does not go back through F.`]]; why = `A ray through F reflects from a concave mirror parallel to the axis.`; ok = `Parallel to the axis.`; }
  } else { // convex
    if (type === 'par') { traps = [[toward([f, 0]), `That is what a concave mirror does.`], [180, `A curved mirror does not reflect like a flat one.`]]; why = `A ray parallel to the axis reflects from a convex mirror as if it came from F behind the mirror (the dashed line).`; ok = `Spread out, as if from F behind the mirror.`; }
    else { traps = [[norm360(dIn + 180), `It does not come straight back.`]]; why = `A ray aimed at F behind a convex mirror reflects parallel to the axis.`; ok = `Parallel to the axis.`; }
  }
  const rule = type === 'par' ? (f > 0 ? { through: K } : { from: K }) : { dir: want };
  const R = { A, T, dIn, want, rule, traps: traps.map(([t, m]) => [norm360(t), m]), side: mirror ? [180, M_BACKSIDE] : [0, L_FWD], why, ok, type };
  // every classic mistake must be well clear of the right answer, and must not itself count as right
  for (const [t] of R.traps) if (angleDiff(t, want) < TOL + 4 || obeys(R, t)) return null;
  if (rule.through && Math.hypot(K[0] - A[0], K[1] - A[1]) < 2) return null;
  return R;
}
const RAY_WORDS = {
  par: () => 'traveling parallel to the axis',
  mid: (E) => `heading for the center of the ${E.lens ? 'lens' : 'mirror'}`,
  foc: (E, f) => (f > 0 ? 'passing through the near F' : E.lens ? 'aimed at the F on the far side' : 'aimed at F behind the mirror'),
};
/** An incoming ray drawn from the tip to the dot; a dashed aim line when it is aimed at a focal point beyond the element. */
function incoming(R, f) {
  const out = [{ t: 'ray', from: R.T, to: R.A, c: 'inc' }];
  if (R.type === 'foc' && f < 0) { const P = [-f, 0]; out.push({ t: 'line', from: R.A, to: add(R.A, [P[0] - R.A[0], P[1] - R.A[1]], 1.2), c: 'aim', dash: true }); }
  return out;
}
const F_CHOICES = [3, 3.5, 4, 4.5, 5], H_CHOICES = [1.5, 2, 2.5, 3];
/** Object distance s (in half squares) for the kind: beyond F (and clear of 2F) for converging elements, anywhere
 *  sensible for diverging ones. */
function pickS(rng, F, f, virt = false) {
  for (;;) {
    const s = int(rng, 4, 19) / 2;
    if (virt) { if (s <= 0.75 * F && s >= 2) return s; continue; }
    if (f > 0 ? s >= 1.3 * F && Math.abs(s - 2 * F) >= 0.4 * F : Math.abs(s - F) >= 0.5) return s;
  }
}
/** A one-ray question about the element `kind`: the ray type is picked too (never the same kind and type twice running). */
function oneRay(rng, ctx, kinds) {
  const prev = (ctx.prevKey || '').split('|')[0];
  const combos = kinds.flatMap((k) => ['par', 'mid', 'foc'].map((t) => `${k}-${t}`)).filter((c) => c !== prev);
  const id = pick(rng, combos), [kind, type] = id.split('-'), E = ELEMENTS[kind];
  for (;;) {
    const F = pick(rng, F_CHOICES), f = E.sign * F, h = pick(rng, H_CHOICES), s = pickS(rng, F, f);
    const R = principal(kind, f, s, h, type);
    if (!R) continue;
    const view = viewFor(kind, f, s);
    return {
      key: `${id}|${f}|${s}|${h}`, id, kind, f, s, h, view, ray: R,
      scene: [...bench(kind, f, s, h, view), ...incoming(R, f)],
      prompt: `Draw where the ray from the object's tip goes ${E.lens ? 'after the lens' : 'when it reflects'}, starting at the dot.`,
      alt: `A ${E.name} on a horizontal axis, its focal point${E.lens ? 's' : ''} marked F${kind === 'concave' ? ' and its center of curvature C' : ''}. An object arrow stands on the axis to the left. A ray from its tip, ${RAY_WORDS[type](E, f)}, reaches the ${E.lens ? 'lens' : 'mirror'} at the dot.`,
      input: { type: 'rays', slots: [{ id: 'r', at: R.A, aria: `The ray leaving the ${E.lens ? 'lens' : 'mirror'}` }] },
    };
  }
}
const L3 = {
  id: 'converging', title: 'Converging lens',
  intro: `Three rays from the tip of an object are easy to follow through a converging lens: parallel to the axis, it leaves through the far focal point F; through the center, it goes straight on. Through the near F, it leaves parallel to the axis.`,
  gen: (rng, ctx) => oneRay(rng, ctx, ['conv']),
  check: checkOne,
};
const L4 = {
  id: 'diverging', title: 'Diverging lens, mirrors',
  intro: `A diverging lens or convex mirror spreads light out: parallel in, out as if from F (dashed); aimed at the F beyond, out parallel. A concave mirror sends parallel rays through F and rays through F back parallel; at a mirror's center, equal angles either side of the axis.`,
  gen: (rng, ctx) => oneRay(rng, ctx, ['div', 'concave', 'convex']),
  check: checkOne,
};

// ------------------------------------------------------------------ level 5: find the image
export const CASES5 = ['conv-real', 'conv-virtual', 'div', 'concave-real', 'concave-virtual', 'convex'];
const atWords = (A) => (A[1] === 0 ? 'the dot on the axis' : `the dot ${r2(Math.abs(A[1]))} ${A[1] > 0 ? 'above' : 'below'} the axis`);
/** The image arrow (dashed when virtual) and its label. */
function imageShapes(im, c) {
  return [{ t: 'arrow', from: [im.x, 0], to: [im.x, im.y], c, w: 3, dash: !im.real }, { t: 'label', at: [im.x + (im.x < 0 ? -0.3 : 0.3), im.y / 2], s: im.real ? 'real image' : 'virtual image', c, anchor: im.x < 0 ? 'end' : 'start' }];
}
const L5 = {
  id: 'image', title: 'Find the image',
  intro: `Draw where two rays from the object's tip go, then put the marker where they cross: that is the tip of the image. If the rays spread apart, the image is virtual, where their dashed back-extensions cross.`,
  gen(rng, ctx) {
    const prev = (ctx.prevKey || '').split('|')[0];
    const id = pick(rng, CASES5.filter((c) => c !== prev)), [kind, how] = id.split('-'), E = ELEMENTS[kind], virt = how === 'virtual';
    for (;;) {
      const F = pick(rng, F_CHOICES), f = E.sign * F, h = pick(rng, [1, ...H_CHOICES]), s = pickS(rng, F, f, virt);
      const im = imageOf(s, h, f, !E.lens);
      if (!im || Math.abs(im.y) < 0.8 || Math.abs(im.y) > 4.2 || Math.abs(im.x) < 1 || Math.abs(im.x) > 11) continue;
      if (Math.abs(Math.abs(im.x) - F) < 0.5 || Math.abs(Math.abs(im.x) - 2 * F) < 0.5) continue; // image on F or C: a giveaway
      if (Math.hypot(im.x + s, im.y - h) < 1.2) continue;
      const view = viewFor(kind, f, s, im);
      if (view[2] - view[0] > 22 || im.x < view[0] + 0.8 || im.x > view[2] - 0.8) continue;
      const pool = (f > 0 && virt) ? ['par', 'mid'] : ['par', 'mid', 'foc'];
      const types = pick(rng, pool.flatMap((a, k) => pool.slice(k + 1).map((b) => [a, b])));
      const rays = types.map((t) => principal(kind, f, s, h, t));
      if (rays.some((R) => !R)) continue;
      if (Math.abs(rays[0].A[1] - rays[1].A[1]) < 0.9) continue;
      const apart = angleDiff(rays[0].want, rays[1].want);
      if (Math.min(apart, 180 - apart) < 8) continue;
      im.x = r2(im.x); im.y = r2(im.y);
      return {
        key: `${id}|${types.join('')}|${f}|${s}|${h}`, id, kind, f, s, h, im, view, rays,
        scene: [...bench(kind, f, s, h, view), ...rays.flatMap((R) => incoming(R, f))],
        prompt: `Draw where both rays go ${E.lens ? 'after the lens' : 'when they reflect'}, then put the marker (×) on the image tip.`,
        alt: `A ${E.name} on a horizontal axis, its focal point${E.lens ? 's' : ''} marked F${kind === 'concave' ? ' and C' : ''}. An object arrow stands to the left. Two rays from its tip reach the ${E.lens ? 'lens' : 'mirror'}: one ${RAY_WORDS[types[0]](E, f)}, one ${RAY_WORDS[types[1]](E, f)}.`,
        input: { type: 'rays', hint: 'Drag from each dot to draw its ray. Then tap or drag anywhere else to put the marker (×) on the tip of the image.',
          slots: rays.map((R, k) => ({ id: 'r' + (k + 1), at: R.A, aria: `The ray from ${atWords(R.A)}` })),
          marker: { aria: 'The image marker', start: [r2(Math.round(((view[0] + view[2]) / 2) * 2) / 2), -2] } },
      };
    }
  },
  /** While drawing: once both rays are drawn and they spread apart, their dashed back-extensions. */
  extras(q, a) {
    if (!a?.r1 || !a?.r2) return [];
    const [A1, A2] = q.rays.map((R) => R.A), c = cross(A1, a.r1.dir, A2, a.r2.dir);
    if (c && c.t1 > 0.05 && c.t2 > 0.05) return [];
    return [[A1, a.r1.dir], [A2, a.r2.dir]].map(([A, d]) => ({ t: 'line', from: A, to: clipToView(A, d + 180, q.view), c: 'me ext', dash: true }));
  },
  check(q, a) {
    const drawn = [a?.r1, a?.r2];
    if (!drawn[0] || !drawn[1]) return { incomplete: 'Draw both rays first: drag from each dot.' };
    if (!a.img) return { incomplete: 'Now put the marker (×) on the tip of the image: tap or drag where it is.' };
    const im = q.im, E = ELEMENTS[q.kind];
    const reveal = [...q.rays.flatMap((R) => [rayTo(R.A, R.want, q.view, 'ans'), ...(im.real ? [] : [{ t: 'line', from: R.A, to: add([im.x, im.y], [im.x - R.A[0], im.y - R.A[1]], 0.06), c: 'ans ext', dash: true }])]), ...imageShapes(im, 'ans')];
    for (let k = 0; k < 2; k++) {
      const j = judgeRay(q.rays[k], drawn[k].dir);
      if (!j.right) return { right: false, reason: `${j.lead || `Your ray from ${atWords(q.rays[k].A)} is off.`} ${q.rays[k].why}`, reveal, trap: j.lead || 'ray' };
    }
    const kind = `${im.real ? 'real' : 'virtual'} and ${im.y * q.h > 0 ? 'upright' : 'inverted'}`;
    // Both rays count although each may be a few degrees off, so they can cross a little away from the exact image. A marker
    // on the student's own crossing is what the screen shows as right, and it counts too (student run-through, 2026-12-24).
    const mine = cross(q.rays[0].A, drawn[0].dir, q.rays[1].A, drawn[1].dir);
    const onMine = !!mine && (im.real ? mine.t1 > 0 && mine.t2 > 0 : mine.t1 < 0 && mine.t2 < 0) && Math.hypot(a.img[0] - mine.p[0], a.img[1] - mine.p[1]) <= IMG_TOL;
    if (onMine || Math.hypot(a.img[0] - im.x, a.img[1] - im.y) <= IMG_TOL) {
      return { right: true, reason: `The image is ${kind}: the rays ${im.real ? 'cross' : 'seem to come from'} there.`, after: imageShapes(im, 'ans') };
    }
    const outSide = E.lens ? a.img[0] > 0 : a.img[0] < 0; // on the side the light leaves on
    let lead, trap;
    if (!im.real && outSide) { lead = `These rays spread apart after the ${E.lens ? 'lens' : 'mirror'}, so they never meet there: the image is where their dashed back-extensions cross.`; trap = 'virtual-side'; }
    else if (im.real && !outSide) { lead = `These rays really cross after the ${E.lens ? 'lens' : 'mirror'}, so the image is real: it is where they meet.`; trap = 'real-side'; }
    else { lead = `Your rays are right, but the image tip is where they ${im.real ? 'cross' : 'seem to come from (where the dashed lines cross)'}.`; trap = 'near'; }
    return { right: false, reason: `${lead} It is ${kind}.`, reveal, trap };
  },
};

export default { id: 'rays', title: TITLE, levels: [L1, L2, L3, L4, L5] };
