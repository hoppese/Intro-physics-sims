// drills/motiongraphs/drill.js: Physics 1 drill, "Motion graphs" (1D kinematics: x, v_x and a_x against t). Four
// levels; each has a question maker (gen) and a checker (check). No page code here: the tests run it in Node.
// Most questions are answered by drawing a graph in pieces (engine/plot.js, input 'plot'), placing a dot, or sliding a
// marker; about a third of level 3 and a quarter of level 4 are chosen or typed. Marking is by shape, piece by piece
// (comparePlot): flat, up or down, steeper than the neighbor, above or below zero, where it crosses zero; values only
// where a question gives the numbers, and then with a tolerance of one grid step.
// Algebra-based: slope of x against t is v_x, slope of v_x against t is a_x, area under v_x against t is the change in x.
import { int, pick, shuffle, parseNumber } from '../engine/rand.js';
import { c, i, frac } from '../engine/math.js';
import { comparePlot, targetPts, targetValues, valueAt } from '../engine/plot.js';

export const TITLE = 'Motion graphs';
export const T = 10;                                   // every graph runs from 0 s to 10 s
export const TS = Array.from({ length: T + 1 }, (_, k) => k); // a dot every second
const X = i('x'), VX = c('v', 'x'), AX = c('a', 'x'), TT = i('t');
const MS2 = 'm/s<sup>2</sup>';
// graph names kept on one line (never broken at the dash)
const XT = `<span class="nw">${X}–${TT}</span>`, VT = `<span class="nw">${VX}–${TT}</span>`;

// ------------------------------------------------------------------ numbers and words
const r6 = (n) => Math.round(n * 1e6) / 1e6;
/** A number for words and labels: a real minus sign, no trailing zeros. */
export const fmt = (v) => (r6(v) < 0 ? '−' : '') + String(Math.abs(r6(v)));
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;

// ------------------------------------------------------------------ graph frames (scene units: 1 square = 1 s across)
// x: 0 to 8 m; v: −2.5 to 2.5 m/s; a: −1 to 1 m/s². h: the height in squares. A frame placed at height yb has
// oy (the scene height of the value 0) and ky (squares per unit).
export const FR = {
  x: { q: 'x', lo: 0, hi: 8, step: 0.5, grid: 1, lab: 2, h: 6, unit: 'm', sym: 'x', title: '{i:x} (m)' },
  x8: { q: 'x', lo: 0, hi: 8, step: 0.5, grid: 1, lab: 1, h: 8, unit: 'm', sym: 'x', title: '{i:x} (m)' },
  v: { q: 'v', lo: -2.5, hi: 2.5, step: 0.25, grid: 0.5, lab: 1, h: 6, unit: 'm/s', sym: 'v x', title: '{i:v}{s:x} (m/s)' },
  a: { q: 'a', lo: -1, hi: 1, step: 0.25, grid: 0.25, lab: 0.5, h: 6, unit: 'm/s²', sym: 'a x', title: '{i:a}{s:x} (m/s{p:2})' },
};
export function frame(name, yb = 0) {
  const fr = FR[name], ky = fr.h / (fr.hi - fr.lo);
  return { name, ...fr, kx: 1, ky: r6(ky), oy: r6(yb - fr.lo * ky), yb, yt: yb + fr.h };
}
const Y = (g, v) => r6(g.oy + v * g.ky);
export function frameShapes(g) {
  const sh = [];
  for (let v = g.lo; v <= g.hi + 1e-9; v = r6(v + g.grid)) sh.push({ t: 'line', from: [0, Y(g, v)], to: [T, Y(g, v)], c: 'grid2' });
  for (let t = 1; t <= T; t++) sh.push({ t: 'line', from: [t, g.yb], to: [t, g.yt], c: 'grid2' });
  const z = g.lo <= 0 && g.hi >= 0 ? Y(g, 0) : g.yb;
  sh.push({ t: 'arrow', from: [0, g.yb], to: [0, g.yt + 0.5], c: 'axis', w: 1.8 });
  sh.push({ t: 'arrow', from: [0, z], to: [T + 0.5, z], c: 'axis', w: 1.8 });
  for (let v = Math.ceil(g.lo / g.lab - 1e-9) * g.lab; v <= g.hi + 1e-9; v = r6(v + g.lab)) sh.push({ t: 'label', at: [-0.2, Y(g, v) - 0.05], s: fmt(v), c: 'tickl', anchor: 'end' });
  for (let t = 0; t <= T; t += 2) sh.push({ t: 'label', at: [t, g.yb - 0.6], s: String(t), c: 'tickl' });
  sh.push({ t: 'label', at: [0.2, g.yt + 0.75], s: g.title, c: 'axt', anchor: 'start' });
  sh.push({ t: 'label', at: [T + 0.4, g.yb - 0.6], s: '{i:t} (s)', c: 'axt', anchor: 'start' });
  return sh;
}
const viewOf = (bottom, top, below = 0) => [-1.5, r6(bottom.yb - 1.1 - below), T + 1.8, r6(top.yt + 1.25)];
/** Two graphs, one above the other: the given one on top, the one to draw below (same time axis). */
const stack = (given, drawn) => { const d = frame(drawn, 0), g = frame(given, d.yt + 2.4); return { d, g }; };
const plotSpec = (g, mode, extra = {}) => ({ type: 'plot', mode, ts: TS, kx: 1, ky: g.ky, oy: g.oy, lo: g.lo, hi: g.hi, step: g.step, sym: g.sym, unit: g.unit, start: 0, ...extra });
const curveOf = (pieces, g, cls) => ({ t: 'curve', pts: targetPts(pieces, g), c: cls });

/** Pieces from durations and slopes (or levels), starting at y0. kind 'line': continuous; 'steps': flat levels. */
export function buildPieces(durs, rates, y0, kind = 'line') {
  const out = []; let t = 0, y = y0;
  durs.forEach((d, k) => {
    if (kind === 'steps') out.push({ a: t, b: t + d, y0: rates[k], y1: rates[k] });
    else { out.push({ a: t, b: t + d, y0: r6(y), y1: r6(y + rates[k] * d) }); y += rates[k] * d; }
    t += d;
  });
  return out;
}
/** k whole-second durations, each at least `min`, adding up to T. */
export function durations(rng, k, min = 2) {
  const d = Array(k).fill(min);
  for (let left = T - k * min; left > 0; left--) d[int(rng, 0, k - 1)] += 1;
  return d;
}
const slopeOf = (p) => (p.b === p.a ? 0 : (p.y1 - p.y0) / (p.b - p.a));
const inRange = (pieces, lo, hi) => pieces.every((p) => p.y0 >= lo - 1e-9 && p.y0 <= hi + 1e-9 && p.y1 >= lo - 1e-9 && p.y1 <= hi + 1e-9);
const GOT = { flat: 'is flat', up: 'goes up', down: 'goes down', mixed: 'goes up and down', bent: 'bends instead of going straight (a steady change is a straight line)' };
const span = (p) => `From ${fmt(p.a)} s to ${fmt(p.b)} s`;
const span2 = (p) => `from ${fmt(p.a)} s to ${fmt(p.b)} s`;
const HOLLOW = 'Draw the whole graph: some dots are still hollow. Drag across it from 0 s to 10 s.';

// ------------------------------------------------------------------ level 1: a story in pieces → x against t; read an x–t graph
export const WHO = [
  { who: 'a student', ref: 'the classroom door', short: 'the door', away: 'walks away from the door', back: 'walks toward the door', still: 'stands still' },
  { who: 'a dog', ref: 'its kennel', short: 'the kennel', away: 'trots away from the kennel', back: 'trots toward the kennel', still: 'sits still' },
  { who: 'a robot vacuum', ref: 'its charging dock', short: 'the dock', away: 'rolls away from the dock', back: 'rolls toward the dock', still: 'stops' },
  { who: 'a shopper', ref: 'the store entrance', short: 'the entrance', away: 'walks away from the entrance', back: 'walks toward the entrance', still: 'stops at a shelf' },
  { who: 'a mail carrier', ref: 'the mail truck', short: 'the truck', away: 'walks away from the truck', back: 'walks toward the truck', still: 'stops at a mailbox' },
  { who: 'a tortoise', ref: 'its pond', short: 'the pond', away: 'plods away from the pond', back: 'plods toward the pond', still: 'stops for a leaf' },
  { who: 'a skater', ref: 'the rink gate', short: 'the gate', away: 'glides away from the gate', back: 'glides toward the gate', still: 'stands still' },
  { who: 'a toy train', ref: 'its station', short: 'the station', away: 'rolls away from the station', back: 'rolls toward the station', still: 'stops' },
];
// s still, a away, b back; S slowly, F quickly (the only stories where one moving piece is steeper than another)
export const STORIES = ['s a s', 'a s b', 's b s', 'a b', 'b a', 'aS aF', 'aF aS s', 'bF s aS', 's aF bS', 'a s a', 'b s b'].map((s) => s.split(' '));
const THE = (who) => who.replace(/^a /, 'the ');   // "a student" -> "the student" (never "it")
const SPEED = { S: 0.5, F: 1.5 };
function storyPieces(rng, tpl) {
  for (let tries = 0; tries < 400; tries++) {
    const durs = durations(rng, tpl.length), n = pick(rng, [0.75, 1.5]), x0 = int(rng, 0, 8);
    const rates = tpl.map((c0) => (c0[0] === 's' ? 0 : (c0[0] === 'a' ? 1 : -1) * (SPEED[c0[1]] ?? n)));
    const pieces = buildPieces(durs, rates, x0);
    if (!inRange(pieces, 0, 8)) continue;
    if (pieces.some((p, k) => rates[k] !== 0 && Math.abs(p.y1 - p.y0) < 1.5)) continue;
    if (pieces.some((p) => !near(p.y1 * 2, Math.round(p.y1 * 2)))) continue; // ends on the 0.5 m snap
    return { durs, rates, x0, pieces: pieces.map((p, k) => ({ ...p, w: tpl[k] })) };
  }
  return null;
}
const pieceWords = (w, P) => {
  const how = { S: 'slowly', F: 'quickly' }[w[1]] || 'at a steady pace';
  return w[0] === 's' ? P.still : `${w[0] === 'a' ? P.away : P.back} ${how}`;
};
const L1_FEATURES = ['rest', 'fast', 'back', 'turn'];
export const FEATURE_ASK = {
  rest: 'at rest', fast: 'moving fastest', back: `moving in the −${X} direction`, turn: 'turning around',
};
function markGraph(rng, feature) {
  const SL = [0, 0.5, -0.5, 0.75, -0.75, 1.5, -1.5, 2, -2];
  for (let tries = 0; tries < 4000; tries++) {
    const durs = durations(rng, 4), rates = durs.map(() => pick(rng, SL)), x0 = int(rng, 0, 8);
    const pieces = buildPieces(durs, rates, x0);
    if (!inRange(pieces, 0, 8) || rates.some((r, k) => r !== 0 && Math.abs(r * durs[k]) < 1)) continue;
    if (rates.some((r, k) => k > 0 && r === rates[k - 1])) continue; // every corner is a real change
    if (pieces.some((p) => !near(p.y1 * 4, Math.round(p.y1 * 4)))) continue;
    const abs = rates.map(Math.abs), flats = rates.filter((r) => r === 0).length, backs = rates.filter((r) => r < 0).length;
    let target = null;
    if (feature === 'rest' && flats === 1) target = rates.indexOf(0);
    if (feature === 'back' && backs === 1) target = rates.findIndex((r) => r < 0);
    if (feature === 'fast') { const m = Math.max(...abs), k = abs.indexOf(m); if (abs.every((v, j) => j === k || v * 2 <= m)) target = k; }
    if (feature === 'turn' && flats === 0) {
      const turns = rates.map((r, k) => (k > 0 && r * rates[k - 1] < 0 ? k : -1)).filter((k) => k > 0);
      if (turns.length === 1) target = turns[0]; // the corner at the start of this piece
    }
    if (target == null) continue;
    return { durs, rates, x0, pieces, target };
  }
  return null;
}
const L1 = {
  recent: 6, id: 'story', title: 'Story to graph',
  intro: `${X} is the position along a straight line, and an ${XT} graph shows it against time. Standing still: a flat line. Moving at a steady pace: a straight line that goes up (moving in +${X}) or down (moving in −${X}). Faster means steeper. Some questions ask you to draw the graph, some to put a dot on it.`,
  gen(rng, ctx) {
    if (ctx.n % 2 === 0) {
      let tpl, P, made, key;
      do { tpl = pick(rng, STORIES); P = pick(rng, WHO); made = storyPieces(rng, tpl); key = `story|${tpl.join('')}|${made.durs.join('')}|${made.x0}`; } while (key === ctx.prevKey);
      const g = frame('x'), parts = made.pieces.map((p) => `${pieceWords(p.w, P)} for ${p.b - p.a} s`);
      const list = parts.length === 2 ? `${parts[0]}, then ${parts[1]}` : `${parts[0]}, then ${parts[1]}, then ${parts[2]}`;
      return {
        key, subject: P.who, kind: 'story', who: WHO.indexOf(P), tpl, pieces: made.pieces, x0: made.x0, geo: g, view: viewOf(g, g), scene: frameShapes(g),
        prompt: `${X} is the distance from ${P.ref}. At ${TT} = 0, ${P.who} is at ${X} = ${made.x0} m. Then ${THE(P.who)} ${list}. Draw the ${XT} graph.`,
        alt: `An empty graph of x in meters against t in seconds, with the first dot at ${made.x0} m.`,
        input: plotSpec(g, 'line', { fixFirst: true, start: made.x0, aria: 'Position dot', hint: 'Drag across the graph from left to right: each dot follows your finger. The first dot is given.' }),
      };
    }
    let feature, made, key;
    do { feature = L1_FEATURES[(Math.floor(ctx.n / 2) + int(rng, 0, 3)) % 4]; made = markGraph(rng, feature); key = `mark|${feature}|${made.rates.join(',')}|${made.durs.join('')}|${made.x0}`; } while (key === ctx.prevKey);
    const g = frame('x'), P = pick(rng, WHO);
    return {
      key, kind: 'mark', feature, pieces: made.pieces, target: made.target, geo: g, view: viewOf(g, g),
      scene: [...frameShapes(g), curveOf(made.pieces, g, 'gplot')],
      prompt: `The graph shows the position ${X} of ${P.who} (${X} is the distance from ${P.ref}). Put the dot on the graph at a time when ${THE(P.who)} is <b>${FEATURE_ASK[feature]}</b>${feature === 'back' ? ` (toward ${X} = 0, ${P.short})` : ''}.`,
      alt: 'A graph of x in meters against t in seconds made of four straight pieces.',
      input: { type: 'point', box: [0, g.yb, T, g.yt], step: 0.5, start: [5, Y(g, 4)], aria: 'Dot on the graph', hint: 'Tap the graph line to put a dot there, then drag it to move it.' },
    };
  },
  check(q, a) {
    if (q.kind === 'story') return checkStory(q, a);
    if (!a) return { incomplete: 'Put the dot on the graph first.' };
    const g = q.geo, t = a[0], on = Math.abs(a[1] - Y(g, valueAt(q.pieces, t))) <= 0.75;
    if (!on) return { incomplete: 'Put the dot on the graph line, at the time you choose.' };
    const p = q.pieces[q.target], v = slopeOf(p);
    let right, what;
    if (q.feature === 'turn') {
      right = Math.abs(t - p.a) <= 0.5;
      what = `It turns around where ${X} stops ${v < 0 ? 'growing and starts shrinking' : 'shrinking and starts growing'}: the ${v < 0 ? 'peak' : 'dip'} at ${fmt(p.a)} s.`;
    } else {
      right = t >= p.a - 1e-9 && t <= p.b + 1e-9;
      what = {
        rest: `At rest, ${X} does not change: the flat piece, ${span2(p)}.`,
        fast: `Fastest is where the line is steepest (${X} changes most each second): ${span2(p)}, ${fmt(Math.abs(v))} m/s.`,
        back: `Moving in −${X}, ${X} gets smaller: the piece that goes down, ${span2(p)}.`,
      }[q.feature];
    }
    if (right) return { right, reason: what };
    const reveal = q.feature === 'turn'
      ? [{ t: 'circle', at: [p.a, Y(g, p.y0)], r: 0.3, c: 'dot ans' }]
      : [{ t: 'line', from: [p.a, Y(g, p.y0)], to: [p.b, Y(g, p.y1)], c: 'ans thick' }];
    let lead = '';
    if (q.feature === 'fast' && q.pieces.some((r) => t > r.a && t < r.b && slopeOf(r) === 0)) lead = 'Nothing moves there at all. ';
    if (q.feature === 'rest' && q.pieces.some((r) => t > r.a && t < r.b && slopeOf(r) !== 0)) lead = `There ${X} is changing, so that is not at rest. `;
    return { right, reveal, reason: lead + what };
  },
};
function checkStory(q, a) {
  if (!a) return { incomplete: 'Drag across the graph to draw it first.' };
  if (a.some((v) => v == null)) return { incomplete: HOLLOW };
  const res = comparePlot(q.pieces, a, { mode: 'line', ts: TS, step: 0.5 });
  const P = WHO[q.who];
  if (res.ok) return { right: true, reason: `Flat while standing still, a line going up while moving away, down while moving toward ${X} = 0; steeper is faster.` };
  const reveal = [curveOf(q.pieces, q.geo, 'plot ans')], is = res.issue;
  if (is.kind === 'steep') {
    const p = q.pieces[is.piece], o = q.pieces[is.other];
    return { right: false, reveal, reason: `It moves faster ${span2(p)} than ${span2(o)}, so that piece of the line must be steeper.` };
  }
  const p = q.pieces[is.piece], said = pieceWords(p.w, P);
  const want = { flat: `${X} does not change, so the graph is flat there`, up: `${X} grows steadily: a straight line going up`, down: `${X} gets smaller steadily: a straight line going down` }[is.want];
  const lead = is.got === 'flat' && is.want !== 'flat' ? `Moving at a steady pace still changes ${X}; a flat ${XT} line means standing still. ` : '';
  return { right: false, reveal, reason: `${lead}${span(p)} ${P.who} ${said}: ${want}. Yours ${GOT[is.got]} there.` };
}

// ------------------------------------------------------------------ level 2: slope of x–t is v_x; v_x–t back to x–t
export const V2 = [0, 0.5, -0.5, 0.75, -0.75, 1.5, -1.5, 2, -2]; // never exactly 1 m/s
function xtPieces(rng, { flatOK = true, wholeMetres = true } = {}) {
  for (let tries = 0; tries < 4000; tries++) {
    const durs = durations(rng, 3), rates = durs.map(() => pick(rng, V2)), x0 = int(rng, 0, 8);
    if (rates.filter((r) => r !== 0).length < 2 || rates.some((r, k) => k > 0 && r === rates[k - 1])) continue;
    if (!flatOK && rates.includes(0)) continue;
    const pieces = buildPieces(durs, rates, x0);
    if (!inRange(pieces, 0, 8)) continue;
    if (pieces.some((p, k) => rates[k] !== 0 && Math.abs(p.y1 - p.y0) < 1.5)) continue;
    if (pieces.some((p) => !near(p.y1 * (wholeMetres ? 1 : 2), Math.round(p.y1 * (wholeMetres ? 1 : 2))))) continue;
    return { durs, rates, x0, pieces };
  }
  return null;
}
const vPieces = (made) => buildPieces(made.durs, made.rates, 0, 'steps');
const areaTerm = (v, d) => `${v < 0 ? '(' + fmt(v) + ' m/s)' : fmt(v) + ' m/s'} × ${d} s`;
const L2 = {
  id: 'slope', title: 'Slope is velocity',
  intro: `The slope of an ${XT} graph is the velocity: ${VX} = ${frac(`change in ${X}`, `change in ${TT}`)}. Going up, ${VX} is positive; going down, negative; flat, zero. The other way around: the area under a ${VT} graph is the change in ${X} (area below the axis counts as negative).`,
  gen(rng, ctx) {
    const kind = ctx.n % 2 === 0 ? 'xv' : 'vx';
    let made, key;
    do { made = xtPieces(rng, { wholeMetres: kind === 'xv' }); key = `${kind}|${made.rates.join(',')}|${made.durs.join('')}|${made.x0}`; } while (key === ctx.prevKey);
    if (kind === 'xv') {
      const { d, g } = stack('x', 'v');
      return {
        key, kind, pieces: vPieces(made), xPieces: made.pieces, geo: d, view: viewOf(d, g),
        scene: [...frameShapes(g), curveOf(made.pieces, g, 'gplot'), ...frameShapes(d)],
        prompt: `The top graph shows a cart's position ${X}. Draw its velocity ${VX} on the bottom graph: one flat level for each second.`,
        alt: 'Top: a graph of x against t in three straight pieces. Bottom: an empty graph of v x against t.',
        input: plotSpec(d, 'steps', { aria: 'Velocity level', hint: 'Drag across the bottom graph: each level follows your finger. Work out the slope of each piece first.' }),
      };
    }
    const { d, g } = stack('v', 'x');
    const vp = vPieces(made);
    return {
      key, kind, pieces: made.pieces, vPieces: vp, x0: made.x0, geo: d, view: viewOf(d, g),
      scene: [...frameShapes(g), curveOf(vp, g, 'gplot'), ...frameShapes(d)],
      prompt: `The top graph shows a cart's velocity ${VX}. At ${TT} = 0 it is at ${X} = ${made.x0} m. Draw its position ${X} on the bottom graph.`,
      alt: `Top: a graph of v x against t in three flat steps. Bottom: an empty graph of x against t, its first dot at ${made.x0} m.`,
      input: plotSpec(d, 'line', { fixFirst: true, start: made.x0, aria: 'Position dot', hint: 'Drag across the bottom graph from left to right. The first dot is given.' }),
    };
  },
  check(q, a) {
    if (!a) return { incomplete: 'Drag across the bottom graph to draw it first.' };
    if (a.some((v) => v == null)) return { incomplete: HOLLOW };
    const reveal = [curveOf(q.pieces, q.geo, 'plot ans')];
    if (q.kind === 'xv') {
      const res = comparePlot(q.pieces, a, { mode: 'steps', ts: TS, step: 0.25, sign: 0, values: 0.25, steep: 0 });
      if (res.ok) return { right: true, reason: `Each level is the slope of that piece of ${XT}: ${q.xPieces.map((p) => `${fmt(slopeOf(p))} m/s`).join(', then ')}.` };
      const mids = TS.slice(0, -1).map((t) => valueAt(q.xPieces, t + 0.5));
      const copied = a.filter((v, k) => Math.abs(v - Math.min(2.5, mids[k])) <= 0.5).length >= 8;
      const is = res.issue, xp = q.xPieces[is.piece], dx = r6(xp.y1 - xp.y0), dt = xp.b - xp.a, v = slopeOf(xp);
      const lead = copied ? `That copies the ${XT} graph: ${VX} is its slope, not its height. ` : '';
      let main;
      if (v === 0) main = `${span(xp)} ${X} stays at ${fmt(xp.y0)} m, so ${VX} = 0.`;
      else if (is.kind === 'sign') main = `${span(xp)} ${X} goes ${v > 0 ? 'up' : 'down'}, so ${VX} is ${v > 0 ? 'positive (above the axis)' : 'negative (below the axis)'}: <span class="ratio">${VX} = ${frac(`${fmt(dx)} m`, `${dt} s`)} = ${fmt(v)} m/s</span>.`;
      else main = `${span(xp)} ${X} changes by ${fmt(dx)} m in ${dt} s: <span class="ratio">${VX} = ${frac(`${fmt(dx)} m`, `${dt} s`)} = ${fmt(v)} m/s</span>. Yours is ${fmt(is.got)} m/s.`;
      return { right: false, reveal, reason: lead + main };
    }
    const res = comparePlot(q.pieces, a, { mode: 'line', ts: TS, step: 0.5, end: 0.5 });
    const xEnd = q.pieces[q.pieces.length - 1].y1, terms = q.vPieces.map((p) => areaTerm(p.y0, p.b - p.a));
    if (res.ok) return { right: true, reason: `Area under ${VT}: ${terms.join(' + ')} = ${fmt(xEnd - q.x0)} m, so ${X} ends at ${fmt(xEnd)} m.` };
    const is = res.issue;
    if (is.kind === 'end') return { right: false, reveal, reason: `The change in ${X} is the area under the ${VT} graph: ${terms.join(' + ')} = ${fmt(xEnd - q.x0)} m. So ${X} ends at ${q.x0} m + (${fmt(xEnd - q.x0)} m) = ${fmt(xEnd)} m; yours ends at ${fmt(is.got)} m.` };
    if (is.kind === 'steep') {
      const p = q.vPieces[is.piece], o = q.vPieces[is.other];
      return { right: false, reveal, reason: `The cart is faster ${span2(p)} (${fmt(Math.abs(p.y0))} m/s) than ${span2(o)} (${fmt(Math.abs(o.y0))} m/s), so that piece of ${XT} must be steeper.` };
    }
    const p = q.vPieces[is.piece], v = p.y0;
    const lead = is.got === 'flat' && v !== 0 ? `A steady ${VX} that is not zero makes ${X} change steadily: a sloped line, not a flat one. ` : '';
    const want = v === 0 ? `${VX} = 0, so ${X} stays the same: a flat line` : v > 0 ? `${VX} is positive (${fmt(v)} m/s), so ${X} grows: a straight line going up` : `${VX} is negative (${fmt(v)} m/s), so ${X} gets smaller: a straight line going down`;
    return { right: false, reveal, reason: `${lead}${span(p)} ${want}. Yours ${GOT[is.got]} there.` };
  },
};

// ------------------------------------------------------------------ level 3: speeding up and slowing down
// Stories for the v_x–t graph (straight pieces: steady acceleration). Each piece: [duration, v at the start, v at the
// end, what happens in words]. The cart moves along a track; +x is to the right.
function story3(rng) {
  const V = pick(rng, [1.5, 2]), v0 = 0.5; // 'faster' always really speeds up
  const d3 = durations(rng, 3), d2 = durations(rng, 2, 3);
  // turning around: speed V0 at t = 0, zero at tc, the same steady rate after (the end speed stays on the graph and is never 1 m/s)
  const [V0, tc] = pick(rng, [[2, 5], [1.5, 5], [1.5, 4], [2, 8]]), vEnd = r6((-V0 * (T - tc)) / tc);
  const S = [
    { id: 'go', start: 'from rest', pieces: [[d3[0], 0, V, 'speeds up steadily to'], [d3[1], V, V, 'rolls at a steady'], [d3[2], V, 0, 'slows down steadily to a stop']],
      text: `starts from rest and speeds up steadily to ${fmt(V)} m/s in ${d3[0]} s (moving in +${X}), rolls at a steady ${fmt(V)} m/s for ${d3[1]} s, then slows down steadily to a stop in ${d3[2]} s` },
    { id: 'goneg', start: 'from rest', pieces: [[d3[0], 0, -V], [d3[1], -V, -V], [d3[2], -V, 0]],
      text: `starts from rest and speeds up steadily to ${fmt(V)} m/s in ${d3[0]} s, moving in the −${X} direction; it keeps that speed for ${d3[1]} s, then slows down steadily to a stop in ${d3[2]} s` },
    { id: 'ramp', cross: true, pieces: [[tc, V0, 0], [T - tc, 0, vEnd]],
      text: `is pushed up a ramp (+${X} is up the ramp). At ${TT} = 0 it moves up at ${fmt(V0)} m/s. It slows down steadily, stops at ${TT} = ${tc} s, then rolls back down, speeding up at the same steady rate` },
    { id: 'fan', cross: true, pieces: [[tc, -V0, 0], [T - tc, 0, -vEnd]],
      text: `has a fan that pushes it toward +${X}. At ${TT} = 0 it moves in the −${X} direction at ${fmt(V0)} m/s. It slows down steadily, stops at ${TT} = ${tc} s, then speeds up in the +${X} direction at the same steady rate` },
    { id: 'faster', pieces: [[d2[0], v0, V], [d2[1], V, V]],
      text: `moves in +${X} at ${fmt(v0)} m/s at ${TT} = 0, speeds up steadily to ${fmt(V)} m/s in ${d2[0]} s, then keeps that speed` },
    { id: 'brake', pieces: [[d3[0], -V, -V], [d3[1], -V, 0], [d3[2], 0, 0]],
      text: `moves in the −${X} direction at a steady ${fmt(V)} m/s for ${d3[0]} s, slows down steadily to a stop in ${d3[1]} s, then stays at rest` },
  ];
  return S;
}
export const STORY3_IDS = ['go', 'goneg', 'ramp', 'fan', 'faster', 'brake'];
function asPieces(list) { let t = 0; return list.map(([d, y0, y1]) => { const p = { a: t, b: t + d, y0: r6(y0), y1: r6(y1) }; t += d; return p; }); }
// v_x–t graphs for drawing a_x: straight pieces with v on the 0.5 m/s grid at whole seconds, slopes 0, ±0.25, ±0.5, ±0.75
export const A3 = [0, 0.25, -0.25, 0.5, -0.5, 0.75, -0.75];
function vtPieces(rng) {
  for (let tries = 0; tries < 6000; tries++) {
    const k = pick(rng, [2, 3, 3]), durs = durations(rng, k), rates = durs.map(() => pick(rng, A3)), v0 = pick(rng, [-2, -1.5, -0.5, 0, 0.5, 1.5, 2]);
    if (rates.some((r, j) => j > 0 && r === rates[j - 1]) || rates.filter((r) => r !== 0).length < 2) continue;
    const pieces = buildPieces(durs, rates, v0);
    if (!inRange(pieces, -2, 2) || pieces.some((p) => !near(p.y1 * 2, Math.round(p.y1 * 2)))) continue;
    // something below zero, and a piece that slows down (speed falls): the case students get backwards
    if (!pieces.some((p) => p.y0 < 0 || p.y1 < 0)) continue;
    if (!pieces.some((p) => slopeOf(p) !== 0 && Math.abs(p.y1) < Math.abs(p.y0) && p.y0 * p.y1 >= 0)) continue;
    return { durs, rates, v0, pieces };
  }
  return null;
}
// the curved x–t graphs (steady acceleration) and the v_x–t lines that match them
export const CURVES = {
  upRest: { x: (t) => 1 + 0.065 * t * t, v: [0, 1], says: `speeds up from rest, moving in +${X}` },
  upStop: { x: (t) => 1 + 1.3 * t - 0.065 * t * t, v: [1, 0], says: `slows down to a stop, moving in +${X}` },
  downRest: { x: (t) => 7.5 - 0.065 * t * t, v: [0, -1], says: `speeds up from rest, moving in −${X}` },
  downStop: { x: (t) => 7.5 - 1.3 * t + 0.065 * t * t, v: [-1, 0], says: `slows down to a stop, moving in −${X}` },
  hill: { x: (t) => 1 + 2.6 * t - 0.26 * t * t, v: [1, -1], says: `moves in +${X}, slows down, turns around at the top and speeds up in −${X}` },
  valley: { x: (t) => 7.5 - 2.6 * t + 0.26 * t * t, v: [-1, 1], says: `moves in −${X}, slows down, turns around at the bottom and speeds up in +${X}` },
};
const MIRROR = { upRest: 'downRest', downRest: 'upRest', upStop: 'downStop', downStop: 'upStop', hill: 'valley', valley: 'hill' };
const TIME_FLIP = { upRest: 'upStop', upStop: 'upRest', downRest: 'downStop', downStop: 'downRest', hill: 'valley', valley: 'hill' };
/** A small v_x–t graph as an SVG string (a tile to pick). shape: a CURVES id (straight v line), or 'copy:<id>' (the x–t curve itself). */
export function vtTile(shape) {
  const ox = 30, w = 150, top = 14, h = 92, mid = top + h / 2;
  let pts, words;
  if (shape.startsWith('copy:')) {
    const f = CURVES[shape.slice(5)].x;
    pts = Array.from({ length: 21 }, (_, k) => { const t = k / 2; return [ox + 4 + (t / T) * (w - 8), mid + h / 2 - (f(t) / 8.5) * h]; });
    words = 'a curve';
  } else {
    const [a, b] = CURVES[shape].v;
    pts = [[ox + 4, mid - a * (h / 2 - 8)], [ox + w - 4, mid - b * (h / 2 - 8)]];
    words = `a straight line from ${a > 0 ? 'above' : a < 0 ? 'below' : 'on'} the axis to ${b > 0 ? 'above' : b < 0 ? 'below' : 'on'} it`;
  }
  return `<svg class="tile" viewBox="0 0 200 124" role="img" aria-label="v x against t: ${words}">`
    + `<path class="tax" d="M${ox} ${top + h}V${top - 6}"/><path class="taxh" d="M${ox} ${top - 12}l-4 8h8z"/>`
    + `<path class="tax" d="M${ox} ${mid}H${ox + w + 4}"/><path class="taxh" d="M${ox + w + 10} ${mid}l-8 -4v8z"/>`
    + `<polyline class="tcurve" points="${pts.map((p) => p.map((n) => n.toFixed(1)).join(',')).join(' ')}"/>`
    + `<text class="tl" x="${ox + 6}" y="${top - 1}"><tspan font-style="italic">v</tspan><tspan font-style="italic" font-size="10" dy="4">x</tspan></text>`
    + `<text class="tl" x="${ox + w + 2}" y="${mid + 18}" font-style="italic">t</text></svg>`;
}
export const SIGN_CASES = [
  { dir: 1, ch: 'speeds up' }, { dir: 1, ch: 'slows down' }, { dir: -1, ch: 'speeds up' }, { dir: -1, ch: 'slows down' }, { dir: -1, ch: 'slows down' }, { dir: 1, ch: 'keeps a steady speed' }, { dir: -1, ch: 'keeps a steady speed' },
];
export const SIGN_OPTS = [`positive: ${AX} points in +${X}`, `negative: ${AX} points in −${X}`, `zero`];
const SIGN_WHO = ['A cart on a track', 'A cyclist on a straight road', 'A bus on a straight street', 'A runner on a straight path'];
const L3 = {
  id: 'accel', title: 'Speeding up and slowing down',
  intro: `With a steady acceleration, ${VX} changes steadily: a straight sloped line on the ${VT} graph, and a curve on the ${XT} graph. ${AX} is the slope of ${VT}. Careful with signs: speeding up, ${AX} has the same sign as ${VX}; slowing down, the opposite sign. So moving in −${X} and slowing down means ${AX} is positive.`,
  gen(rng, ctx) {
    const kind = ['story', 'va', 'pick'][ctx.n % 3];
    if (kind === 'story') {
      let s, key;
      do { const all = story3(rng); s = pick(rng, all); key = `story|${s.id}|${s.pieces.map((p) => p.slice(0, 3).join(',')).join(';')}`; } while (key === ctx.prevKey);
      const g = frame('v'), pieces = asPieces(s.pieces);
      return {
        key, kind, story: s.id, cross: !!s.cross, pieces, geo: g, view: viewOf(g, g), scene: frameShapes(g),
        prompt: `A cart on a straight track ${s.text}. Draw its ${VT} graph.`,
        alt: 'An empty graph of v x in meters per second against t in seconds.',
        input: plotSpec(g, 'line', { aria: 'Velocity dot', hint: 'Drag across the graph from left to right: each dot follows your finger. Below the axis is negative.' }),
      };
    }
    if (kind === 'va') {
      let made, key;
      do { made = vtPieces(rng); key = `va|${made.rates.join(',')}|${made.durs.join('')}|${made.v0}`; } while (key === ctx.prevKey);
      const { d, g } = stack('v', 'a');
      return {
        key, kind, pieces: buildPieces(made.durs, made.rates, 0, 'steps'), vPieces: made.pieces, geo: d, view: viewOf(d, g),
        scene: [...frameShapes(g), curveOf(made.pieces, g, 'gplot'), ...frameShapes(d)],
        prompt: `The top graph shows a cart's velocity ${VX}. Draw its acceleration ${AX} on the bottom graph: one flat level for each second.`,
        alt: 'Top: a graph of v x against t in straight pieces. Bottom: an empty graph of a x against t.',
        input: plotSpec(d, 'steps', { aria: 'Acceleration level', hint: 'Drag across the bottom graph: each level follows your finger. The slope of each piece of the top graph is the level.' }),
      };
    }
    // chosen: alternately the v_x–t graph for a curved x–t graph (pictures), and the sign of a_x from words
    if (Math.floor(ctx.n / 3) % 2 === 0) {
      let id, key;
      do { id = pick(rng, Object.keys(CURVES)); key = `tile|${id}`; } while (key === ctx.prevKey);
      const others = shuffle(rng, Object.keys(CURVES).filter((k) => k !== id && k !== MIRROR[id] && k !== TIME_FLIP[id]));
      const opts = shuffle(rng, [id, 'copy:' + id, MIRROR[id], TIME_FLIP[id] !== MIRROR[id] ? TIME_FLIP[id] : others[0]]);
      const g = frame('x'), f = CURVES[id].x;
      return {
        key, kind: 'tile', curve: id, shapes: opts, answer: opts.indexOf(id), geo: g, view: viewOf(g, g),
        scene: [...frameShapes(g), { t: 'curve', pts: Array.from({ length: 41 }, (_, k) => [k / 4, Y(g, f(k / 4))]), c: 'gplot' }],
        prompt: `The ${XT} graph of a cart is curved: its acceleration is steady. Which ${VT} graph goes with it?`,
        alt: 'A curved graph of x against t.',
        input: { type: 'choice', tiles: true, options: opts.map(vtTile) },
      };
    }
    let cs, who, key;
    do { cs = pick(rng, SIGN_CASES); who = pick(rng, SIGN_WHO); key = `sign|${cs.dir}|${cs.ch}|${who}`; } while (key === ctx.prevKey);
    const ans = cs.ch.startsWith('keeps') ? 2 : (cs.ch === 'speeds up' ? cs.dir : -cs.dir) > 0 ? 0 : 1;
    return {
      key, subject: who, kind: 'sign', dir: cs.dir, ch: cs.ch, answer: ans,
      prompt: `${who} moves in the ${cs.dir > 0 ? '+' : '−'}${X} direction and ${cs.ch}. What is the sign of its acceleration ${AX}?`,
      input: { type: 'choice', options: SIGN_OPTS },
    };
  },
  check(q, a) {
    if (q.kind === 'tile' || q.kind === 'sign') {
      if (a == null || a < 0) return { incomplete: 'Choose one of the answers first.' };
      const right = a === q.answer;
      if (q.kind === 'sign') {
        const why = q.ch.startsWith('keeps') ? `A steady speed in a straight line means ${VX} does not change, so ${AX} = 0.`
          : q.ch === 'speeds up' ? `Speeding up, ${AX} points the same way as the motion: ${q.dir > 0 ? '+' : '−'}${X}, so ${AX} is ${q.dir > 0 ? 'positive' : 'negative'}.`
            : `Slowing down, ${AX} points opposite to the motion: the motion is in ${q.dir > 0 ? '+' : '−'}${X}, so ${AX} is ${q.dir > 0 ? 'negative' : 'positive'}.`;
        return { right, reason: why };
      }
      const cv = CURVES[q.curve], [v0, v1] = cv.v;
      const why = `The cart ${cv.says}. ${VX} is the slope of ${XT}: it starts ${v0 > 0 ? 'positive' : v0 < 0 ? 'negative' : 'at zero (flat start)'} and ends ${v1 > 0 ? 'positive' : v1 < 0 ? 'negative' : 'at zero (flat end)'}, changing steadily: a straight line.`;
      if (right) return { right, reason: why };
      const pickd = q.shapes[a] || '';
      const lead = pickd.startsWith('copy:') ? `That is the ${XT} curve again; ${VX} is its slope. ` : '';
      return { right, reason: lead + why };
    }
    if (!a) return { incomplete: q.kind === 'va' ? 'Drag across the bottom graph to draw it first.' : 'Drag across the graph to draw it first.' };
    if (a.some((v) => v == null)) return { incomplete: HOLLOW };
    const reveal = [curveOf(q.pieces, q.geo, 'plot ans')];
    if (q.kind === 'va') {
      const res = comparePlot(q.pieces, a, { mode: 'steps', ts: TS, step: 0.25, sign: 0, values: 0.25, steep: 0 });
      if (res.ok) return { right: true, reason: `Each level is the slope of that piece of ${VT}: ${q.vPieces.map((p) => `${fmt(slopeOf(p))} ${MS2}`).join(', then ')}.` };
      const mids = TS.slice(0, -1).map((t) => valueAt(q.vPieces, t + 0.5));
      const copied = a.filter((v, k) => Math.abs(v - Math.max(-1, Math.min(1, mids[k]))) <= 0.25).length >= 8;
      const is = res.issue, vp = q.vPieces[is.piece], dv = r6(vp.y1 - vp.y0), dt = vp.b - vp.a, A = slopeOf(vp);
      const slowing = A !== 0 && Math.abs(vp.y1) < Math.abs(vp.y0) && vp.y0 * vp.y1 >= 0, neg = vp.y0 < 0 || vp.y1 < 0;
      const note = slowing ? `: moving in ${neg ? '−' : '+'}${X} and slowing down` : A !== 0 && vp.y0 * vp.y1 >= 0 ? `: moving in ${neg ? '−' : '+'}${X} and speeding up` : '';
      const lead = copied ? `That copies the ${VT} graph: ${AX} is its slope, not its height. ` : '';
      const ratio = `<span class="ratio">${AX} = ${frac(`${fmt(dv)} m/s`, `${dt} s`)} = ${fmt(A)} ${MS2}</span>`;
      let main;
      if (A === 0) main = `${span(vp)} ${VX} stays at ${fmt(vp.y0)} m/s, so ${AX} = 0.`;
      else if (is.kind === 'sign') main = `${span(vp)} ${VX} goes ${A > 0 ? 'up' : 'down'} (from ${fmt(vp.y0)} to ${fmt(vp.y1)} m/s${note}), so ${AX} is ${A > 0 ? 'positive' : 'negative'}: ${ratio}.`;
      else main = `${span(vp)} ${VX} changes by ${fmt(dv)} m/s in ${dt} s: ${ratio}. Yours is ${fmt(is.got)} ${MS2}.`;
      return { right: false, reveal, reason: lead + main };
    }
    // story → v_x–t
    const startTol = q.pieces[0].y0 === 0 ? 0.25 : 0.5;
    const res = comparePlot(q.pieces, a, { mode: 'line', ts: TS, step: 0.25, sign: 0.5, cross: q.cross ? 0.75 : null, start: startTol, ends: 0.5 });
    if (res.ok) return { right: true, reason: `Steady speeding up or slowing down: ${VX} changes steadily, a straight sloped line; steady speed: flat. Below the axis is motion in −${X}.` };
    const is = res.issue, p = q.pieces[is.piece ?? 0];
    const moving = (pp) => (pp.y0 + pp.y1 > 0 ? `+${X}` : `−${X}`);
    let reason;
    if (is.kind === 'start') reason = `At ${TT} = 0, ${VX} = ${fmt(is.want)} m/s${is.want === 0 ? ' (it starts from rest)' : ''}; yours starts at ${fmt(is.got)} m/s.`;
    else if (is.kind === 'dir') {
      const what = is.want === 'flat' ? `the speed is steady, so ${VX} stays the same: a flat line`
        : `${VX} ${is.want === 'up' ? 'goes up' : 'goes down'} steadily: a straight line ${is.want === 'up' ? 'rising' : 'falling'} (${fmt(p.y0)} to ${fmt(p.y1)} m/s${p.y0 + p.y1 < 0 ? `; below the axis, ${Math.abs(p.y1) > Math.abs(p.y0) ? 'speeding up in −' + X + ' makes ' + VX + ' more negative' : 'slowing down in −' + X + ' brings ' + VX + ' up toward zero'}` : ''})`;
      const lead = is.want === 'flat' && is.got !== 'flat' ? `Steady speed means ${VX} does not change (a rising line is what ${X} does). ` : '';
      reason = `${lead}${span(p)} ${what}. Yours ${GOT[is.got]} there.`;
    } else if (is.kind === 'sign') reason = `${span(p)} the cart moves in ${moving(p)}, so ${VX} is ${p.y0 + p.y1 > 0 ? 'positive (above the axis)' : 'negative (below the axis)'}.`;
    else if (is.kind === 'cross') reason = `The cart turns around at ${TT} = ${fmt(is.want)} s, so ${VX} passes through zero there; yours ${is.got.length ? `crosses at ${fmt(is.got[0])} s` : 'never crosses zero'}.`;
    else if (is.kind === 'steep') reason = `${VX} changes faster ${span2(p)} (in fewer seconds), so that piece must be steeper.`;
    else reason = `At ${TT} = ${fmt(is.t)} s, ${VX} = ${fmt(is.want)} m/s; yours is ${fmt(is.got)} m/s.`;
    return { right: false, reveal, reason };
  },
};

// ------------------------------------------------------------------ level 4: with numbers
export const KINDS4 = ['line', 'meet', 'area', 'typed'];
export const V4 = [0.5, -0.5, 0.75, -0.75, 1.25, -1.25, 1.5, -1.5, 2, -2];
/** Where the line x = x0 + v t leaves the box 0 ≤ t ≤ 10, 0 ≤ x ≤ 8 (the end of the drawn line). */
export function lineEnd(x0, v) {
  let t = T;
  if (v > 0) t = Math.min(T, (8 - x0) / v); else if (v < 0) t = Math.min(T, x0 / -v);
  return [r6(t), r6(x0 + v * t)];
}
function meetMade(rng) {
  for (let tries = 0; tries < 4000; tries++) {
    const tc = int(rng, 2, 8), xc = int(rng, 2, 7), vA = pick(rng, V4), vB = pick(rng, V4.concat([0]));
    if (tc === xc || vA === vB || Math.abs(vA - vB) < 0.75) continue;
    const xA = r6(xc - vA * tc), xB = r6(xc - vB * tc);
    if (xA < 0 || xA > 8 || xB < 0 || xB > 8 || Math.abs(xA - xB) < 1.5) continue;
    if (!near(xA * 2, Math.round(xA * 2)) || !near(xB * 2, Math.round(xB * 2))) continue;
    return { tc, xc, vA, vB, xA, xB };
  }
  return null;
}
function areaMade(rng) {
  const VV = [0, 0.5, 1.5, 2, -0.5, -1.5, -2];
  for (let tries = 0; tries < 6000; tries++) {
    const k = pick(rng, [2, 3]), durs = durations(rng, k), vs = Array.from({ length: k + 1 }, () => pick(rng, VV));
    const kind = durs.map(() => (rng() < 0.5 ? 'ramp' : 'flat'));
    const pieces = []; let t = 0;
    durs.forEach((d, j) => { const y0 = kind[j] === 'flat' ? vs[j + 1] : vs[j], y1 = vs[j + 1]; pieces.push({ a: t, b: t + d, y0, y1 }); t += d; });
    if (pieces.some((p) => p.y0 * p.y1 < 0)) continue;                 // no piece crosses zero
    if (pieces.every((p) => p.y0 === 0 && p.y1 === 0)) continue;
    if (pieces.some((p, j) => j > 0 && p.y0 === pieces[j - 1].y0 && p.y1 === pieces[j - 1].y1 && p.y0 === p.y1)) continue;
    const areas = pieces.map((p) => r6(((p.y0 + p.y1) / 2) * (p.b - p.a)));
    const D = r6(areas.reduce((s, x) => s + x, 0));
    if (!Number.isInteger(D) || Math.abs(D) === 1 || D === 0 || Math.abs(D) > 10) continue;
    if (areas.some((x) => !Number.isInteger(x * 2))) continue;
    return { pieces, areas, D };
  }
  return null;
}
function typedMade(rng) {
  const made = xtPieces(rng, { flatOK: true, wholeMetres: true });
  return { ...made, ask: pick(rng, made.rates.map((r, j) => j).filter((j) => made.rates[j] !== 0)) };
}
export const TOL4 = 0.03;
const L4 = {
  id: 'numbers', title: 'With numbers',
  intro: `Now read and draw with numbers. The slope of ${XT} is ${VX} = ${frac('rise', 'run')}, in m/s. Two motions meet where their ${XT} graphs cross. The change in position Δ${X} is the area between the ${VT} graph and the ${TT} axis (below the axis counts as negative).`,
  gen(rng, ctx) {
    const kind = KINDS4[ctx.n % KINDS4.length];
    const g = frame('x8');
    if (kind === 'line') {
      let v, x0, key;
      do { v = pick(rng, V4); x0 = v > 0 ? int(rng, 0, 3) : int(rng, 5, 8); key = `line|${v}|${x0}`; } while (key === ctx.prevKey || [2, 3, 4, 5, 6].includes(x0) && x0 === Math.abs(v));
      return {
        key, kind, v, x0, geo: g, view: viewOf(g, g), scene: [...frameShapes(g), { t: 'circle', at: [0, Y(g, x0)], r: 0.16, c: 'dot' }],
        prompt: `A cart starts at ${X} = ${x0} m and moves at a steady ${VX} = ${fmt(v)} m/s. Draw its ${XT} graph: the line starts at the dot on the ${X} axis; drag from that dot to set its slope.`,
        alt: `An empty grid of x in meters against t in seconds, with a dot at x = ${x0} m.`,
        input: { type: 'point', box: [0, g.yb, T, g.yt], step: 0.5, start: [4, Y(g, x0)], from: [0, Y(g, x0)], aria: 'Dot that sets the line', hint: 'Drag from the starting dot: the line runs from the start through it. Grid crossings are easiest to read.' },
      };
    }
    if (kind === 'meet') {
      let m, key;
      do { m = meetMade(rng); key = `meet|${m.tc}|${m.xc}|${m.vA}|${m.vB}`; } while (key === ctx.prevKey);
      const eA = lineEnd(m.xA, m.vA), eB = lineEnd(m.xB, m.vB);
      return {
        key, kind, ...m, geo: g, view: viewOf(g, g),
        scene: [...frameShapes(g), { t: 'line', from: [0, Y(g, m.xA)], to: [eA[0], Y(g, eA[1])], c: 'gplot' }, { t: 'line', from: [0, Y(g, m.xB)], to: [eB[0], Y(g, eB[1])], c: 'gplot2' },
          { t: 'label', at: [eA[0] - 0.35, Y(g, eA[1]) + (m.vA >= 0 ? -0.55 : 0.45)], s: 'A', c: 'gl halo', anchor: 'end' }, { t: 'label', at: [eB[0] - 0.35, Y(g, eB[1]) + (m.vB >= 0 ? -0.55 : 0.45)], s: 'B', c: 'gl2 halo', anchor: 'end' }],
        prompt: `Two walkers, A and B, move along the same straight hallway. Their ${XT} graphs are shown. Put the dot where and when they meet.`,
        alt: 'Two straight lines, A and B, on a grid of x in meters against t in seconds.',
        input: { type: 'point', box: [0, g.yb, T, g.yt], step: 0.5, start: [5, Y(g, 4)], aria: 'Dot where they meet', hint: 'Tap or drag to put the dot.' },
      };
    }
    if (kind === 'area') {
      let m, key;
      do { m = areaMade(rng); key = `area|${m.pieces.map((p) => `${p.b}:${p.y0},${p.y1}`).join(';')}`; } while (key === ctx.prevKey);
      const v = frame('v'), rulerY = v.yb - 2.5;
      const lo = -12, ruler = Array.from({ length: 25 }, (_, k) => lo + k);   // both signs, always: the line must not give the sign away
      const xs = (d) => r6((d - lo) * (T / 24));
      const sc = [...frameShapes(v), curveOf(m.pieces, v, 'gplot'),
        { t: 'line', from: [0, rulerY], to: [T, rulerY], c: 'track' },
        ...ruler.map((d) => ({ t: 'line', from: [xs(d), rulerY - (d % 2 === 0 ? 0.22 : 0.12)], to: [xs(d), rulerY + (d % 2 === 0 ? 0.22 : 0.12)], c: 'tick' })),
        ...ruler.filter((d) => d % 4 === 0).map((d) => ({ t: 'label', at: [xs(d), rulerY - 0.75], s: fmt(d), c: 'tickl' })),
        { t: 'label', at: [T + 0.4, rulerY - 0.1], s: 'Δ{i:x} (m)', c: 'axt', anchor: 'start' }];
      return {
        key, kind, pieces: m.pieces, areas: m.areas, answer: m.D, geo: v, ruler: [lo, rulerY], view: [-1.5, r6(rulerY - 1.3), T + 2.6, r6(v.yt + 1.25)], scene: sc,
        prompt: `The graph shows a cart's velocity ${VX}. What is its change in position Δ${X} from ${TT} = 0 to ${TT} = 10 s? Slide the marker to it.`,
        alt: 'A graph of v x against t, and below it a number line of change in position in meters with a marker.',
        input: { type: 'track', stops: ruler.map((d) => ({ at: [xs(d), rulerY], v: d, say: `Δ${X} = ${fmt(d)} m` })), start: ruler.indexOf(0), aria: 'Change in position marker', idle: 'Slide the marker to Δ<i>x</i>.', hint: 'Drag the marker along the number line.' },
      };
    }
    let m, key;
    do { m = typedMade(rng); key = `typed|${m.rates.join(',')}|${m.durs.join('')}|${m.x0}|${m.ask}`; } while (key === ctx.prevKey);
    const p = m.pieces[m.ask];
    return {
      key, kind, pieces: m.pieces, ask: m.ask, answer: slopeOf(p), geo: g, view: viewOf(g, g), scene: [...frameShapes(g), curveOf(m.pieces, g, 'gplot')],
      prompt: `The graph shows a cart's position ${X}. What is its velocity ${VX} from ${TT} = ${p.a} s to ${TT} = ${p.b} s? Include the sign.`,
      alt: 'A graph of x in meters against t in seconds in three straight pieces.',
      input: { type: 'numbers', fields: [{ id: 'v', label: `${VX} =`, unit: 'm/s', aria: 'The velocity' }], hint: 'Type a number; use - for a minus sign.' },
    };
  },
  check(q, a) {
    const g = q.geo;
    if (q.kind === 'line') {
      if (!a) return { incomplete: 'Drag the dot to draw the line first.' };
      if (a[0] < 0.5) return { incomplete: 'Move the dot to the right, away from the x axis, so the line has a slope.' };
      const got = r6((a[1] - Y(g, q.x0)) / g.ky / a[0]), right = Math.abs(got - q.v) <= TOL4 * 2 * Math.abs(q.v);
      const run = q.v === 0.75 || q.v === -0.75 || q.v === 1.25 || q.v === -1.25 ? 4 : 2, rise = r6(q.v * run), end = lineEnd(q.x0, q.v);
      if (right) return { right, reason: `In ${run} s ${X} changes by ${fmt(rise)} m: ${fmt(q.v)} m/s.` };
      const at = [run, Y(g, q.x0 + rise)];
      const reveal = [{ t: 'line', from: [0, Y(g, q.x0)], to: [end[0], Y(g, end[1])], c: 'plot ans' }, { t: 'line', from: [0, Y(g, q.x0)], to: [run, Y(g, q.x0)], c: 'ans' }, { t: 'line', from: [run, Y(g, q.x0)], to: at, c: 'ans' }, { t: 'circle', at, r: 0.18, c: 'dot ans' }];
      const lead = Math.sign(got) !== Math.sign(q.v) ? (q.v < 0 ? `${VX} is negative, so ${X} gets smaller: the line goes down. ` : `${VX} is positive, so the line goes up. `) : Math.abs(got) > Math.abs(q.v) ? 'Too steep. ' : 'Not steep enough. ';
      return { right, reveal, reason: `${lead}Yours has a slope of ${fmt(+got.toPrecision(3))} m/s. <span class="ratio">${VX} = ${frac(`${fmt(rise)} m`, `${run} s`)} = ${fmt(q.v)} m/s</span>: in ${run} s, ${X} goes from ${q.x0} m to ${fmt(q.x0 + rise)} m.` };
    }
    if (q.kind === 'meet') {
      if (!a) return { incomplete: 'Put the dot on the graph first.' };
      const right = Math.hypot(a[0] - q.tc, (a[1] - Y(g, q.xc)) / g.ky) <= 0.55;
      const why = `They meet where their graphs cross: at ${TT} = ${q.tc} s both are at ${X} = ${q.xc} m.`;
      if (right) return { right, reason: why };
      const t = a[0], xa = q.xA + q.vA * t, xb = q.xB + q.vB * t, x = (a[1] - g.oy) / g.ky;
      const lead = Math.abs(x - xa) <= 0.5 || Math.abs(x - xb) <= 0.5 ? `At ${fmt(t)} s only one of them is there. ` : '';
      return { right, reveal: [{ t: 'circle', at: [q.tc, Y(g, q.xc)], r: 0.25, c: 'dot ans' }, { t: 'line', from: [q.tc, g.yb], to: [q.tc, Y(g, q.xc)], c: 'ans', dash: true }, { t: 'line', from: [0, Y(g, q.xc)], to: [q.tc, Y(g, q.xc)], c: 'ans', dash: true }], reason: lead + why };
    }
    if (q.kind === 'area') {
      if (a == null) return { incomplete: 'Slide the marker first.' };
      const right = a === q.answer;
      const terms = q.pieces.map((p, k) => {
        const d = p.b - p.a, A = q.areas[k];
        return p.y0 === p.y1 ? `${areaTerm(p.y0, d)} = ${fmt(A)} m` : `½ × (${fmt(p.y0)} + ${fmt(p.y1)}) m/s × ${d} s = ${fmt(A)} m`;
      });
      const why = `Δ${X} is the area between the graph and the ${TT} axis, piece by piece: ${terms.join('; ')}. Together: ${fmt(q.answer)} m.`;
      if (right) return { right, reason: `${fmt(q.answer)} m. ${why}` };
      const distance = r6(q.areas.reduce((s, x) => s + Math.abs(x), 0));
      const lead = q.areas.some((x) => x < 0) && q.areas.some((x) => x > 0) && a === distance ? `That adds the part below the axis as if the cart went forward; below the axis it moves in −${X}, so that area counts as negative. ` : '';
      const [lo, ry] = q.ruler, xr = r6((q.answer - lo) * (T / 24));
      const reveal = [...q.pieces.filter((p) => p.y0 || p.y1).map((p) => ({ t: 'poly', pts: [[p.a, Y(g, 0)], [p.a, Y(g, p.y0)], [p.b, Y(g, p.y1)], [p.b, Y(g, 0)]], c: 'area' })),
        { t: 'line', from: [xr, ry - 0.45], to: [xr, ry + 0.45], c: 'ans thick' }];
      return { right, reveal, reason: lead + why };
    }
    const got = parseNumber(a?.v);
    if (!Number.isFinite(got)) return { incomplete: 'Type a number in the box first.' };
    const v = q.answer, p = q.pieces[q.ask], dx = r6(p.y1 - p.y0), dt = p.b - p.a;
    const right = Math.abs(got - v) <= TOL4 * Math.abs(v);
    const why = `<span class="ratio">${VX} = ${frac(`${fmt(dx)} m`, `${dt} s`)} = ${fmt(v)} m/s</span>: from ${p.a} s to ${p.b} s, ${X} goes from ${fmt(p.y0)} m to ${fmt(p.y1)} m.`;
    if (right) return { right, reason: why };
    let lead = '';
    if (Math.abs(got + v) <= TOL4 * Math.abs(v)) lead = `Check the sign: ${X} ${v < 0 ? 'gets smaller, so ' + VX + ' is negative' : 'grows, so ' + VX + ' is positive'}. `;
    else if (Math.abs(Math.abs(got) - Math.abs(dt / dx)) <= 0.02) lead = `That is run over rise; slope is ${frac('rise', 'run')}. `;
    else if (Math.abs(got - dx) <= 1e-9) lead = `That is the change in ${X}; divide by the time it took. `;
    else if (near(got, p.y1) || near(got, p.y0)) lead = `That is a position read off the graph; ${VX} is the slope. `;
    return { right, reveal: [{ t: 'line', from: [p.a, Y(g, p.y0)], to: [p.b, Y(g, p.y1)], c: 'ans thick' }], reason: lead + why };
  },
};

export default { id: 'motiongraphs', title: TITLE, levels: [L1, L2, L3, L4] };
export { targetValues };
