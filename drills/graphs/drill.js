// drills/graphs/drill.js: PHYS 115 (astronomy) drill B, "Reading graphs". Three levels; each has a question maker (gen)
// and a checker (check). No page code here: the tests run it in Node. The big picture is a list of shapes for
// engine/scene.js; the small graphs in level 1's answers are plain SVG strings (sketch()).
// Optional extra credit: gentler medals (3/4/5 in a row = 50/75/100%) and base 0.
import { int, pick, shuffle, parseNumber } from '../engine/rand.js';
import { i, frac } from '../engine/math.js';

export const TITLE = 'Reading graphs';
export const MEDALS = [
  { id: 'bronze', name: 'Bronze', streak: 3, credit: 0.5 },
  { id: 'silver', name: 'Silver', streak: 4, credit: 0.75 },
  { id: 'gold', name: 'Gold', streak: 5, credit: 1 },
];
export const TOL = 0.05; // level 3: within 5%

// ------------------------------------------------------------------ the four shapes of graph
// line: a straight line through the origin; fall: a curve that drops and levels off; rise: a curve that bends upward,
// steeper and steeper; flat: a level line.
export const FAMS = ['line', 'fall', 'rise', 'flat'];
const SHAPE_WORDS = {
  line: 'a straight line through the origin (double one, double the other)',
  fall: 'a curve that falls (one goes up, the other goes down)',
  rise: 'a curve that bends upward, steeper and steeper',
  flat: 'a flat line (it does not change)',
};
// a shape on 0 ≤ t ≤ 1, giving heights 0 to 1
const curveFn = { line: (t) => 0.86 * t, inv: (t) => 0.115 / t, invsq: (t) => 0.02 / (t * t), flat: () => 0.5, rise: (t, p) => 0.92 * t ** p };
function curvePts(rel, n = 48) {
  const out = [];
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    let y;
    if (rel.fam === 'fall') { if (t === 0) continue; y = curveFn[rel.kind](t); if (y > 0.96) continue; }
    else if (rel.fam === 'rise') y = curveFn.rise(t, rel.pow);
    else y = curveFn[rel.fam](t);
    out.push([t, y]);
  }
  return out;
}

// ------------------------------------------------------------------ the relationships (all from "Equations to know")
const E = {
  hubble: `${i('v')} = ${i('H')}<sub>0</sub>${i('d')}`, photon: `${i('E')} = ${i('hf')}`, gas: `${i('P')} = ${frac(i('NkT'), i('V'))}`,
  grav: `${i('F')} = ${frac(`${i('G')}${i('m')}<sub>1</sub>${i('m')}<sub>2</sub>`, `${i('r')}<sup>2</sup>`)}`, flux: `${i('F')} = ${frac(i('L'), `4π${i('r')}<sup>2</sup>`)}`,
  wien: `${i('λ')}<sub>max</sub> = ${frac(i('b'), i('T'))}`, parallax: `${i('d')} = ${frac(1, i('p'))}`, wave: `${i('c')} = ${i('fλ')}`,
  sb: `${i('F')} = ${i('σT')}<sup>4</sup>`, kepler: `${i('P')}<sup>2</sup> = ${i('a')}<sup>3</sup>`, vol: `${i('V')} = ${frac(4, 3)}π${i('r')}<sup>3</sup>`,
  lum: `${i('L')} = ${i('A')}${i('F')}, with ${i('A')} = 4π${i('R')}<sup>2</sup>`,
};
export const REL = [
  { id: 'hubble', y: 'Galaxy speed', x: 'Distance to galaxy', fam: 'line', eq: E.hubble, means: 'a galaxy twice as far away moves away twice as fast.' },
  { id: 'photon', y: 'Photon energy', x: 'Frequency', fam: 'line', eq: E.photon, means: 'light with twice the frequency has photons with twice the energy.' },
  { id: 'gas', y: 'Gas pressure', x: 'Gas temperature', fam: 'line', eq: E.gas, means: 'in a sealed tank, twice the temperature (in kelvin) gives twice the pressure.' },
  { id: 'gravm', y: 'Force of gravity', x: 'Mass of planet', fam: 'line', eq: E.grav, means: 'twice the mass pulls twice as hard.' },
  { id: 'gravr', y: 'Force of gravity', x: 'Separation', fam: 'fall', kind: 'invsq', eq: E.grav, means: 'farther apart, the pull gets weaker: twice as far, a quarter of the force.' },
  { id: 'flux', y: 'Flux', x: 'Distance to star', fam: 'fall', kind: 'invsq', eq: E.flux, means: 'the same star looks dimmer from farther away: twice as far, a quarter as bright.' },
  { id: 'wien', y: 'Peak wavelength', x: 'Temperature', fam: 'fall', kind: 'inv', eq: E.wien, means: 'hotter blackbodies peak at shorter wavelengths: hotter is bluer.' },
  { id: 'parallax', y: 'Parallax angle', x: 'Distance to star', fam: 'fall', kind: 'inv', eq: E.parallax, means: 'closer stars have bigger parallax angles.' },
  { id: 'wave', y: 'Wavelength', x: 'Frequency', fam: 'fall', kind: 'inv', eq: E.wave, means: 'higher frequency means shorter wavelength.' },
  { id: 'sb', y: 'Flux', x: 'Temperature', fam: 'rise', pow: 4, eq: E.sb, means: 'hotter blackbodies are much brighter: twice the temperature, 16 times the flux.' },
  { id: 'kepler', y: 'Orbital period', x: 'Orbit size', fam: 'rise', pow: 1.5, eq: E.kepler, means: 'planets farther out have longer years, and the year grows faster than the orbit.' },
  { id: 'vol', y: 'Volume of a sphere', x: 'Radius', fam: 'rise', pow: 3, eq: E.vol, means: 'twice the radius gives 8 times the volume.' },
  { id: 'lum', y: 'Luminosity', x: 'Star radius', fam: 'rise', pow: 2, eq: E.lum, means: 'at the same temperature, a bigger star gives off more light: twice the radius, 4 times the luminosity.' },
  { id: 'light', y: 'Speed of light', x: 'Wavelength', fam: 'flat', eq: `${i('c')} is the same for all light`, means: 'all light, of any wavelength, travels at the same speed.' },
];
const byId = (id) => REL.find((r) => r.id === id);

// ------------------------------------------------------------------ a small sketched graph as an SVG string (level 1)
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
export function sketch(fam, yName, xName) {
  const ox = 30, oy = 104, w = 160, h = 84;
  const rel = { fam, kind: 'inv', pow: 3 };
  const pts = curvePts(rel).map(([t, y]) => `${(ox + 4 + t * (w - 8)).toFixed(1)},${(oy - y * h).toFixed(1)}`).join(' ');
  return `<svg class="tile" viewBox="0 0 200 132" role="img" aria-label="Graph of ${esc(yName)} against ${esc(xName)}: ${SHAPE_WORDS[fam]}">`
    + `<path class="tax" d="M${ox} ${oy}H${ox + w + 4}M${ox} ${oy}V${oy - h - 8}"/>`
    + `<path class="taxh" d="M${ox + w + 10} ${oy}l-8 -4v8zM${ox} ${oy - h - 14}l-4 8h8z"/>`
    + `<polyline class="tcurve" points="${pts}"/>`
    + `<text class="tl" x="${ox + 6}" y="${oy - h - 4}">${esc(yName)}</text>`
    + `<text class="tl" x="${ox + w / 2}" y="${oy + 20}" text-anchor="middle">${esc(xName)}</text></svg>`;
}

// ------------------------------------------------------------------ sketching a graph (levels 1 and 2)
// Six dots at fixed places along the bottom, each moved up or down (engine/shape.js, input 'sketch'); the sketch is judged
// by its shape only (shapeOf), never point by point. Kepler's law is left out of sketching: its curve bends too gently
// to tell from a straight line by eye.
export const SK = { W: 8, Ht: 6, xs: [0, 1.6, 3.2, 4.8, 6.4, 8], step: 0.25 };
export const SKETCHABLE = REL.filter((r) => r.id !== 'kepler');
/** The shape of a sketch (heights at SK.xs): 'flat', 'line' (straight up from 0), 'offset' (straight up, not from 0),
 *  'rise' (up, bending upward), 'levels' (up, bending over), 'fall' (down), 'small' (hardly changes), 'mixed' (up and
 *  down), or 'empty' (still lying on the bottom axis). Tolerances are in squares of the 8-by-6 graph. */
export function shapeOf(ys, xs = SK.xs) {
  const n = ys.length, lo = Math.min(...ys), hi = Math.max(...ys), span = hi - lo;
  if (span <= 0.5) return ys.reduce((a, b) => a + b, 0) / n >= 0.5 ? 'flat' : 'empty';
  const d = ys.slice(1).map((y, k) => y - ys[k]);
  const up = d.every((x) => x >= -0.25), down = d.every((x) => x <= 0.25); // a wiggle of one snap step is forgiven
  if (!up && !down) return 'mixed';
  if (span < 1.5) return 'small';
  if (down) return ys[n - 1] < ys[0] ? 'fall' : 'mixed';
  if (ys[n - 1] <= ys[0]) return 'mixed';
  const rise = ys[n - 1] - ys[0], dev = ys.map((y, k) => y - (ys[0] + (rise * (xs[k] - xs[0])) / (xs[n - 1] - xs[0])));
  const sag = Math.max(0, ...dev.map((x) => -x)) / rise, bulge = Math.max(0, ...dev) / rise;
  if (sag <= 0.12 && bulge <= 0.12) return ys[0] <= 0.5 ? 'line' : 'offset';
  if (sag > 0.12 && bulge <= 0.08) return 'rise';
  if (bulge > 0.12 && sag <= 0.08) return 'levels';
  return 'mixed';
}
const SKETCH_LEAD = {
  offset: 'Straight, but it has to start at 0: none of one means none of the other. ',
  levels: 'That one bends over and levels off. ',
  mixed: 'That one goes up and down. ',
  small: 'That one hardly changes. ',
};
function sketchScene(rel) {
  const { W, Ht } = SK;
  return [
    ...SK.xs.map((x) => ({ t: 'line', from: [x, 0], to: [x, Ht], c: 'guide' })),
    { t: 'arrow', from: [0, 0], to: [W + 0.4, 0], c: 'axis', w: 1.8 },
    { t: 'arrow', from: [0, 0], to: [0, Ht + 0.4], c: 'axis', w: 1.8 },
    { t: 'label', at: [0.3, Ht + 0.55], s: rel.y, c: 'axt', anchor: 'start' },
    { t: 'label', at: [W / 2, -0.85], s: rel.x, c: 'axt' },
    { t: 'label', at: [-0.35, -0.45], s: '0', c: 'tickl' },
  ];
}
const VIEW_SK = [-1.2, -1.7, 9.6, 7.4];
function sketchQuestion(rng, ctx, kind, prompt) {
  let rel; do rel = pick(rng, SKETCHABLE); while (`${kind}|${rel.id}` === ctx.prevKey);
  return {
    key: `${kind}|${rel.id}`, kind, rel: rel.id, view: VIEW_SK, scene: sketchScene(rel), prompt: prompt(rel),
    input: { type: 'sketch', xs: SK.xs, y0: 0, y1: SK.Ht, step: SK.step, start: 0, aria: 'Graph dot' },
  };
}
function checkSketch(q, a) {
  if (!a) return { incomplete: 'Drag across the graph to sketch it first.' };
  const rel = byId(q.rel), got = shapeOf(a);
  if (got === 'empty') return { incomplete: 'Lift the dots off the bottom axis to sketch the graph.' };
  const right = got === rel.fam;
  if (right) return { right, reason: cap(rel.means) };
  const reveal = [{ t: 'curve', pts: curvePts(rel).map(([t, y]) => [t * SK.W, y * SK.Ht]), c: 'plot ans' }];
  return { right, reveal, reason: (SKETCH_LEAD[got] || '') + why1(rel), got };
}
const cap = (s) => s[0].toUpperCase() + s.slice(1);

// ------------------------------------------------------------------ level 1: which graph? (pick one, or sketch it)
const why1 = (rel) => `${rel.eq}: ${rel.means} So the graph is ${SHAPE_WORDS[rel.fam]}.`;
const L1 = {
  id: 'which', title: 'Which graph?',
  intro: `Every law on your equation sheet has a shape. Straight line through the origin: double one, double the other. Falling curve: one goes up as the other goes down. Upward-bending curve: one grows faster and faster. Flat line: no change. Some questions ask you to pick the graph, some to sketch it.`,
  gen(rng, ctx) {
    if (ctx.n % 2 === 0) {
      return sketchQuestion(rng, ctx, 'draw', (rel) => `Sketch the graph of <b>${rel.y.toLowerCase()}</b> (going up) against <b>${rel.x.toLowerCase()}</b> (going across). <span class="hint">(${rel.eq})</span>`);
    }
    let rel; do rel = pick(rng, REL); while (rel.id === ctx.prevKey);
    const order = shuffle(rng, FAMS);
    return {
      key: rel.id, kind: 'pick', rel: rel.id, fams: order, answer: order.indexOf(rel.fam),
      prompt: `Which graph shows <b>${rel.y.toLowerCase()}</b> (going up) against <b>${rel.x.toLowerCase()}</b> (going across)? <span class="hint">(${rel.eq})</span>`,
      input: { type: 'choice', tiles: true, options: order.map((f) => sketch(f, rel.y, rel.x)) },
    };
  },
  check(q, a) {
    if (q.kind === 'draw') return checkSketch(q, a);
    if (a == null || a < 0) return { incomplete: 'Choose one of the graphs first.' };
    const rel = byId(q.rel), right = a === q.answer;
    return right ? { right, reason: `${rel.means[0].toUpperCase() + rel.means.slice(1)}` } : { right, reason: why1(rel) };
  },
};

// ------------------------------------------------------------------ level 2: read the trend, or name the axis
const VIEW2 = [-1.2, -1.7, 9.6, 7.4];
function graphScene(rel, yLabel, xLabel, hide) {
  const W = 8, Ht = 6;
  return [
    { t: 'arrow', from: [0, 0], to: [W + 0.4, 0], c: 'axis', w: 1.8 },
    { t: 'arrow', from: [0, 0], to: [0, Ht + 0.4], c: 'axis', w: 1.8 },
    { t: 'curve', pts: curvePts(rel).map(([t, y]) => [0.1 + t * (W - 0.2), y * Ht]), c: 'plot' },
    { t: 'label', at: [0.3, Ht + 0.55], s: yLabel, c: hide === 'y' ? 'ang' : 'axt', anchor: 'start' },
    { t: 'label', at: [W / 2, -0.85], s: xLabel, c: hide === 'x' ? 'ang' : 'axt' },
    { t: 'label', at: [-0.35, -0.45], s: '0', c: 'tickl' },
  ];
}
export const TRENDS = [
  ['line', 'goes up in step: twice as much gives twice as much'],
  ['rise', 'goes up faster and faster'],
  ['fall', 'goes down'],
  ['flat', 'stays the same'],
];
/** The y quantities that can be the answer for this shape: anything else is wrong whatever the x axis says. */
const fitsShape = (y, fam) => REL.some((r) => r.y === y && r.fam === fam);
const L2 = {
  id: 'read', title: 'Read the graph',
  intro: `A graph tells a story: read it from left to right. As the quantity along the bottom gets bigger, what does the one up the side do? It can go up in step, go up faster and faster, go down, or stay the same. Some questions give you the graph to read; others give you the story to sketch.`,
  gen(rng, ctx) {
    if (ctx.n % 2 === 0) {
      return sketchQuestion(rng, ctx, 'story', (rel) => `${cap(rel.means)} Sketch the graph of <b>${rel.y.toLowerCase()}</b> (going up) against <b>${rel.x.toLowerCase()}</b> (going across).`);
    }
    const kind = ctx.n % 4 === 1 ? 'trend' : 'label';
    let rel; do rel = pick(rng, REL); while (`${kind}|${rel.id}` === ctx.prevKey);
    if (kind === 'trend') {
      const order = shuffle(rng, TRENDS);
      return {
        key: `${kind}|${rel.id}`, kind, rel: rel.id, answer: order.findIndex(([f]) => f === rel.fam), view: VIEW2,
        scene: graphScene(rel, rel.y, rel.x),
        prompt: `Read the graph. As the ${rel.x.toLowerCase()} gets bigger, the ${rel.y.toLowerCase()} …`,
        input: { type: 'choice', options: order.map(([, s]) => s) },
      };
    }
    // name the vertical axis: same-x quantities with a different shape first (the tempting ones), then any that cannot fit
    const sameX = REL.filter((r) => r.x === rel.x && !fitsShape(r.y, rel.fam)).map((r) => r.y);
    const others = shuffle(rng, [...new Set(REL.map((r) => r.y))].filter((y) => !fitsShape(y, rel.fam) && !sameX.includes(y) && y !== rel.x));
    const wrong = [...new Set([...sameX, ...others])].slice(0, 3);
    const opts = shuffle(rng, [rel.y, ...wrong]);
    return {
      key: `${kind}|${rel.id}`, kind, rel: rel.id, answer: opts.indexOf(rel.y), optsY: opts, view: VIEW2,
      scene: graphScene(rel, '?', rel.x, 'y'),
      prompt: `This graph shows one law from your equation sheet, with <b>${rel.x.toLowerCase()}</b> along the bottom. What goes up the side, where the <b>?</b> is?`,
      input: { type: 'choice', options: opts },
    };
  },
  check(q, a) {
    if (q.kind === 'story') return checkSketch(q, a);
    if (a == null || a < 0) return { incomplete: 'Choose one of the answers first.' };
    const rel = byId(q.rel), right = a === q.answer;
    const reveal = q.kind === 'label' ? [{ t: 'label', at: [0.85, 6.55], s: `= ${rel.y}`, c: 'ans', anchor: 'start' }] : null;
    if (right) return { right, reason: `${rel.eq}: ${rel.means}` };
    const shape = `The graph is ${SHAPE_WORDS[rel.fam]}.`;
    return { right, reason: q.kind === 'trend' ? `${shape}<br>${rel.eq}: ${rel.means}` : `${shape} With ${rel.x.toLowerCase()} along the bottom, that is ${rel.eq}: ${rel.means}`, reveal };
  },
};

// ------------------------------------------------------------------ level 3: read a value or the slope off a line
// The plot area is 10 squares across and 8 up; each square is xStep across and yStep up. The line goes through the
// grid crossing (sx, sy), so it passes through a crossing every sx squares.
export const CTX3 = {
  hubble: { xName: 'Distance', xUnit: 'Mpc', yName: 'Speed', yUnit: 'km/s', xStep: 10, yStep: 1000, through: [[5, 3], [4, 3], [5, 4], [10, 7], [2, 1]],
    slopeUnit: 'km/s per Mpc', thing: 'galaxy', intro: 'galaxies: how fast each moves away from us against how far away it is (1 Mpc, a megaparsec, is about 3.3 million light-years)' },
  probe: { xName: 'Time', xUnit: 'days', yName: 'Distance from Earth', yUnit: 'million km', xStep: 1, yStep: 2, through: [[5, 4], [10, 7], [5, 3], [4, 3], [5, 2]],
    slopeUnit: 'million km per day', thing: 'probe', intro: 'a space probe: its distance from Earth against time' },
};
const lc = (s) => s[0].toLowerCase() + s.slice(1); // "Distance from Earth" -> "distance from Earth"
const fmt = (x) => (Math.abs(x - Math.round(x)) < 1e-9 ? String(Math.round(x)) : String(+x.toFixed(2)));
export const slopeOf = (c, [sx, sy]) => (sy * c.yStep) / (sx * c.xStep);
function graph3(c, through, extra = [], mode = '') { // mode 'bare': no line; 'nodots': the line without its dots
  const [sx, sy] = through, xEnd = 10, yEnd = Math.min(8, (sy / sx) * 10);
  const sc = [
    { t: 'grid', x0: 0, x1: 10, y0: 0, y1: 8 },
    { t: 'line', from: [0, 0], to: [10.3, 0], c: 'tick' }, { t: 'line', from: [0, 0], to: [0, 8.3], c: 'tick' },
  ];
  for (let x = 0; x <= 10; x += 2) sc.push({ t: 'label', at: [x, -0.65], s: fmt(x * c.xStep), c: 'tickl' });
  for (let y = 1; y <= 8; y++) sc.push({ t: 'label', at: [-0.25, y - 0.05], s: fmt(y * c.yStep), c: 'tickl', anchor: 'end' });
  sc.push({ t: 'label', at: [5, -1.55], s: `${c.xName} (${c.xUnit})`, c: 'axt' });
  sc.push({ t: 'label', at: [-0.2, 8.55], s: `${c.yName} (${c.yUnit})`, c: 'axt', anchor: 'start' });
  if (mode === 'bare') return [...sc, ...extra]; // a blank grid, for drawing the line
  sc.push({ t: 'line', from: [0, 0], to: [xEnd * Math.min(1, yEnd / ((sy / sx) * 10)), yEnd], c: 'plot' });
  if (mode !== 'nodots') for (let m = 1; m * sx <= 10 && m * sy <= 8; m++) sc.push({ t: 'circle', at: [m * sx, m * sy], r: 0.16, c: 'dot' });
  return [...sc, ...extra];
}
const VIEW3 = [-2.2, -2.1, 10.8, 9.1];
// Six kinds in turn: three typed (slope, read y, read x) and three done on the graph (put the dot on the line at a given
// y or x; draw the line for a given slope by dragging a dot, the line running from 0 through it).
export const KINDS3 = ['slope', 'markY', 'readY', 'drawLine', 'readX', 'markX'];
const DOT3 = { type: 'point', box: [0, 0, 10, 8], step: 0.5, start: [5, 4], aria: 'Dot on the graph' };
const L3 = {
  id: 'value', title: 'Read a value or a slope',
  intro: `Now the graph has numbers. To read a value, go from one axis straight to the line, then straight across (or down) to the other axis. The <b>slope</b> of a straight line is ${frac('rise', 'run')}: how much it goes up divided by how much it goes across, with both units. Sometimes you type the answer, sometimes you show it on the graph. Within 5% counts as right.`,
  gen(rng, ctx) {
    const kind = KINDS3[ctx.n % KINDS3.length];
    let id, c, th, m, key;
    do {
      id = pick(rng, Object.keys(CTX3)); c = CTX3[id]; th = pick(rng, c.through);
      const mMax = Math.min(Math.floor(10 / th[0]), Math.floor(8 / th[1]));
      m = kind === 'slope' || kind === 'drawLine' ? mMax : int(rng, 1, mMax);
      key = `${kind}|${id}|${th.join(',')}|${m}`;
    } while (key === ctx.prevKey || ((kind === 'slope' || kind === 'drawLine') && Math.abs(slopeOf(c, th) - 1) < 1e-9) || (kind !== 'slope' && kind !== 'drawLine' && m * th[0] * c.xStep === 1));
    const px = m * th[0], py = m * th[1], X = px * c.xStep, Y = py * c.yStep;
    const q = { key, kind, ctx: id, th, m, px, py, X, Y, view: VIEW3, scene: graph3(c, th) };
    if (kind === 'slope') {
      return { ...q, answer: slopeOf(c, th),
        prompt: `The graph shows ${c.intro}. What is the slope of the line? Give it in ${c.slopeUnit}.`,
        input: { type: 'numbers', fields: [{ id: 'v', label: 'slope =', unit: c.slopeUnit, aria: 'The slope' }], hint: 'Type a number; a decimal point is fine.' } };
    }
    if (kind === 'readY') {
      return { ...q, answer: Y,
        prompt: `The graph shows ${c.intro}. Read the graph: what is the ${lc(c.yName)} when the ${lc(c.xName)} is ${fmt(X)} ${c.xUnit}?`,
        input: { type: 'numbers', fields: [{ id: 'v', label: `${c.yName} =`, unit: c.yUnit, aria: c.yName }], hint: 'Type a number.' } };
    }
    if (kind === 'readX') {
      return { ...q, answer: X,
        prompt: `The graph shows ${c.intro}. Read the graph: what is the ${lc(c.xName)} when the ${lc(c.yName)} is ${fmt(Y)} ${c.yUnit}?`,
        input: { type: 'numbers', fields: [{ id: 'v', label: `${c.xName} =`, unit: c.xUnit, aria: c.xName }], hint: 'Type a number.' } };
    }
    if (kind === 'markY') {
      return { ...q, answer: [px, py], scene: graph3(c, th, [], 'nodots'),
        prompt: `The graph shows ${c.intro}. Put the dot on the line where the ${lc(c.yName)} is <b>${fmt(Y)} ${c.yUnit}</b>.`,
        input: { ...DOT3, hint: 'Tap or drag to put the dot on the line.' } };
    }
    if (kind === 'markX') {
      return { ...q, answer: [px, py], scene: graph3(c, th, [], 'nodots'),
        prompt: `The graph shows ${c.intro}. Put the dot on the line where the ${lc(c.xName)} is <b>${fmt(X)} ${c.xUnit}</b>.`,
        input: { ...DOT3, hint: 'Tap or drag to put the dot on the line.' } };
    }
    // drawLine: a blank grid; the line runs from 0 through the dot
    const S3 = slopeOf(c, th);
    return { ...q, answer: S3, scene: graph3(c, th, [], 'bare'),
      prompt: id === 'hubble'
        ? `Draw Hubble's law for a universe where the galaxies' speed grows by <b>${fmt(S3)} ${c.slopeUnit}</b> (that is ${i('H')}<sub>0</sub>, the slope). The line starts at 0: drag the dot to set it.`
        : `A space probe leaves Earth and moves away at a steady <b>${fmt(S3)} ${c.slopeUnit}</b> (the slope). Draw its graph: the line starts at 0; drag the dot to set it.`,
      input: { ...DOT3, step: 1, from: [0, 0], aria: 'Dot that sets the line', hint: 'Drag from the starting dot: the line runs from 0 through it. Grid crossings are easiest to read.' } };
  },
  check(q, a) {
    const c = CTX3[q.ctx], at = [q.px, q.py];
    const guide = [{ t: 'line', from: [q.px, 0], to: at, c: 'ans', dash: true }, { t: 'line', from: [0, q.py], to: at, c: 'ans', dash: true }, { t: 'circle', at, r: 0.2, c: 'dot ans' }];
    if (q.kind === 'markX' || q.kind === 'markY') {
      if (!a) return { incomplete: 'Put the dot on the graph first.' };
      const right = Math.hypot(a[0] - q.px, a[1] - q.py) <= 0.3;
      const onLine = Math.abs(a[1] - (a[0] * q.th[1]) / q.th[0]) <= 0.3;
      if (right) return { right, reason: `At ${fmt(q.X)} ${c.xUnit}, the line is at ${fmt(q.Y)} ${c.yUnit}.` };
      let lead = '';
      if (onLine) lead = `That point is on the line, but its ${lc(q.kind === 'markY' ? c.yName : c.xName)} is ${fmt(q.kind === 'markY' ? a[1] * c.yStep : a[0] * c.xStep)} ${q.kind === 'markY' ? c.yUnit : c.xUnit}. `;
      else if (q.kind === 'markY' && Math.abs(a[1] - q.py) <= 0.25) lead = 'Right height, but the dot must be on the line. ';
      else if (q.kind === 'markX' && Math.abs(a[0] - q.px) <= 0.25) lead = 'Right place across, but the dot must be on the line. ';
      const how = q.kind === 'markY'
        ? `Go across from ${fmt(q.Y)} ${c.yUnit} on the side axis to the line (each square up is ${fmt(c.yStep)} ${c.yUnit}, so ${q.py} squares up).`
        : `Go up from ${fmt(q.X)} ${c.xUnit} on the bottom axis to the line (each square across is ${fmt(c.xStep)} ${c.xUnit}, so ${q.px} squares across).`;
      return { right, reveal: guide, reason: lead + how };
    }
    if (q.kind === 'drawLine') {
      if (!a) return { incomplete: 'Drag the dot to draw the line first.' };
      if (a[0] < 0.5) return { incomplete: 'Move the dot to the right, away from the side axis, so the line has a slope.' };
      const got = (a[1] * c.yStep) / (a[0] * c.xStep), right = Math.abs(got - q.answer) <= TOL * q.answer;
      if (right) return { right, reason: `Your line goes up ${fmt(a[1] * c.yStep)} ${c.yUnit} for ${fmt(a[0] * c.xStep)} ${c.xUnit} across: ${fmt(q.answer)} ${c.slopeUnit}.` };
      const end = [Math.min(10, (8 * q.th[0]) / q.th[1]), Math.min(8, (10 * q.th[1]) / q.th[0])];
      const reveal = [{ t: 'line', from: [0, 0], to: end, c: 'plot ans' }, { t: 'line', from: [0, 0], to: [q.px, 0], c: 'ans' }, { t: 'line', from: [q.px, 0], to: at, c: 'ans' }, { t: 'circle', at, r: 0.2, c: 'dot ans' },
        { t: 'label', at: [q.px / 2, 0.45], s: 'run', c: 'ans' }, { t: 'label', at: [q.px + (q.px > 8 ? -0.25 : 0.25), q.py / 2], s: 'rise', c: 'ans', anchor: q.px > 8 ? 'end' : 'start' }];
      const lead = got > q.answer ? 'Too steep. ' : 'Not steep enough. ';
      return { right, reveal, reason: `${lead}Your line has a slope of ${fmt(+got.toPrecision(3))} ${c.slopeUnit}.<br>`
        + `<span class="ratio">${frac(`${fmt(q.Y)} ${c.yUnit}`, `${fmt(q.X)} ${c.xUnit}`)} = ${fmt(q.answer)} ${c.slopeUnit}</span>: the line goes through ${fmt(q.X)} ${c.xUnit} across and ${fmt(q.Y)} ${c.yUnit} up.` };
    }
    const got = parseNumber(String(a?.v ?? '').replace(/,(?=\d{3}\b)/g, ''));
    if (!Number.isFinite(got)) return { incomplete: 'Type a number in the box first.' };
    const right = Math.abs(got - q.answer) <= TOL * Math.abs(q.answer);
    if (q.kind === 'slope') {
      const s = fmt(q.answer);
      if (right) return { right, reason: `The slope is ${s} ${c.slopeUnit}.` };
      const tri = [{ t: 'line', from: [0, 0], to: [q.px, 0], c: 'ans' }, { t: 'line', from: [q.px, 0], to: at, c: 'ans' }, { t: 'circle', at, r: 0.2, c: 'dot ans' },
        { t: 'label', at: [q.px / 2, 0.45], s: 'run', c: 'ans' }, { t: 'label', at: [q.px + (q.px > 8 ? -0.25 : 0.25), q.py / 2], s: 'rise', c: 'ans', anchor: q.px > 8 ? 'end' : 'start' }];
      const flip = Math.abs(got - 1 / q.answer) <= TOL / q.answer ? 'That is run divided by rise: slope is rise over run. ' : '';
      return { right, reveal: tri, reason: `${flip}Take two points on the line far apart: (0, 0) and the dot at (${fmt(q.X)} ${c.xUnit}, ${fmt(q.Y)} ${c.yUnit}).<br>`
        + `<span class="ratio">slope = ${frac('rise', 'run')} = ${frac(`${fmt(q.Y)} ${c.yUnit}`, `${fmt(q.X)} ${c.xUnit}`)} = ${s} ${c.slopeUnit}</span>.` };
    }
    if (q.kind === 'readY') {
      if (right) return { right, reason: `At ${fmt(q.X)} ${c.xUnit}, the line is at ${fmt(q.Y)} ${c.yUnit}.` };
      return { right, reveal: guide, reason: `Go up from ${fmt(q.X)} ${c.xUnit} on the bottom axis to the line, then straight across to the side axis.<br>Each square up is ${fmt(c.yStep)} ${c.yUnit}, and the line is ${q.py} squares up: ${fmt(q.Y)} ${c.yUnit}.` };
    }
    if (right) return { right, reason: `At ${fmt(q.Y)} ${c.yUnit}, the line is at ${fmt(q.X)} ${c.xUnit}.` };
    return { right, reveal: guide, reason: `Go across from ${fmt(q.Y)} ${c.yUnit} on the side axis to the line, then straight down to the bottom axis.<br>Each square across is ${fmt(c.xStep)} ${c.xUnit}, and the line is ${q.px} squares across: ${fmt(q.X)} ${c.xUnit}.` };
  },
};

export default { id: 'graphs', title: TITLE, medals: MEDALS, base: 0, levels: [L1, L2, L3] };
