// drills/engine/sky.js: a piece of the real night sky as a flat picture, for the sky-quiz drills (constellations,
// brightstars, starhop). No page code here: the tests run it in Node. Each drill passes its own copy of the star data
// (its skydata.js, made by constellations/build-skydata.py), so this file holds only the geometry and the shapes.
//
// The picture is a stereographic projection centered on a point of the sky: shapes keep their look everywhere in the
// picture (it is conformal), and a field 60° to 70° across stretches by less than 10% at the edges, so the patterns
// stay recognizable (a flat gnomonic picture of that size stretched badly near the edges). As in the real sky seen from
// the inside, with north up, east is on the LEFT. A view can be turned (rot, degrees counterclockwise) and slid, so the
// pattern asked about is not always in the middle.

export const VIEW = [-7.4, -5, 7.4, 5]; // picture units (one unit is 34 SVG pixels; about 35 screen pixels on a laptop)
// The sky that is drawn reaches past the picture, so the student can zoom out and slide around (engine/scene.js zoom).
export const WIDE = [-11.84, -8, 11.84, 8];
const R = Math.PI / 180;
const r4 = (n) => Math.round(n * 1e4) / 1e4;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const vec = (ra, dec) => [Math.cos(dec * R) * Math.cos(ra * R), Math.cos(dec * R) * Math.sin(ra * R), Math.sin(dec * R)];
const unit = (v) => { const n = Math.hypot(...v) || 1; return v.map((x) => x / n); };

/** The data with its lookups added once: vectors, constellations by id, the stars of each stick figure. */
export function skyOf(mod) {
  const data = { STARS: mod.STARS, NAMES: mod.NAMES, CONS: mod.CONS };
  data.vecs = data.STARS.map(([ra, dec]) => vec(ra, dec));
  data.byId = Object.fromEntries(data.CONS.map((c) => [c.id, c]));
  data.figStars = Object.fromEntries(data.CONS.map((c) => [c.id, [...new Set(c.lines.flat())]]));
  return data;
}
/** A star's index from its proper name (throws for a name not in the data, so a typo fails the tests). */
export function starNamed(sky, name) {
  const i = sky.NAMES[name];
  if (i == null) throw new Error('no star called ' + name);
  return i;
}

/** A camera: center direction c (unit vector), turned rot degrees, sc picture units per radian near the center, slid by
 *  shift. proj(v) gives [x, y] in the picture, or null for a direction far behind (more than ~110° from the center). */
export function camera(c, rot = 0, sc = 12, shift = [0, 0]) {
  c = unit(c);
  const ra = Math.atan2(c[1], c[0]), dec = Math.asin(c[2]);
  const e = [-Math.sin(ra), Math.cos(ra), 0], n = [-Math.sin(dec) * Math.cos(ra), -Math.sin(dec) * Math.sin(ra), Math.cos(dec)];
  const cr = Math.cos(rot * R), sr = Math.sin(rot * R);
  const raw = (p) => {
    const z = dot(p, c);
    if (z < -0.35) return null;
    const k = 2 / (1 + z), X = -k * dot(p, e), Y = k * dot(p, n);
    return [X * cr - Y * sr, X * sr + Y * cr];
  };
  const proj = (p) => { const q = raw(p); return q && [r4(q[0] * sc + shift[0]), r4(q[1] * sc + shift[1])]; };
  return { c, rot, sc, shift, raw, proj };
}

export const inView = ([x, y], m = 0, view = VIEW) => x >= view[0] + m && x <= view[2] - m && y >= view[1] + m && y <= view[3] - m;

/** A camera that fits the stars `need` (indices) in the picture with margin m, turned rot, no closer than maxSc and no
 *  wider than minSc, slid at random (at most `slide` units) so the stars are not always in the middle. */
export function frame(sky, rng, need, { rot = 0, maxSc = 12, minSc = 7, m = 0.9, slide = [2.6, 1.6], view = VIEW } = {}) {
  const c = unit(need.reduce((s, i) => s.map((x, k) => x + sky.vecs[i][k]), [0, 0, 0]));
  const cam0 = camera(c, rot, 1);
  const pts = need.map((i) => cam0.raw(sky.vecs[i]));
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const W = view[2] - view[0] - 2 * m, H = view[3] - view[1] - 2 * m;
  const sc = Math.max(minSc, Math.min(maxSc, W / Math.max(1e-6, x1 - x0), H / Math.max(1e-6, y1 - y0)));
  // the slide that keeps the box [x0..x1] x [y0..y1] (scaled) inside the picture, at most `slide` from centering the box
  const range = (lo, hi, vlo, vhi, lim) => { const c0 = (vlo + vhi) / 2 - ((lo + hi) / 2) * sc; return [Math.max(vlo + m - lo * sc, c0 - lim), Math.min(vhi - m - hi * sc, c0 + lim)]; };
  const [sx0, sx1] = range(x0, x1, view[0], view[2], slide[0]), [sy0, sy1] = range(y0, y1, view[1], view[3], slide[1]);
  const pickIn = (a, b) => (a <= b ? a + rng() * (b - a) : (a + b) / 2);
  return camera(c, rot, sc, [r4(pickIn(sx0, sx1)), r4(pickIn(sy0, sy1))]);
}

/** Every star in the picture: [{ i, xy, mag }], brightest first. */
export function starsIn(sky, cam, view = VIEW) {
  const out = [];
  sky.STARS.forEach((s, i) => { const xy = cam.proj(sky.vecs[i]); if (xy && inView(xy, -0.2, view)) out.push({ i, xy, mag: s[2] }); });
  return out;
}
/** The stars around the picture (inside WIDE but outside `view`), only to be drawn: [{ xy, mag, bv }]. */
export function starsAround(sky, cam, view = VIEW, wide = WIDE) {
  const out = [];
  sky.STARS.forEach((s, i) => { const xy = cam.proj(sky.vecs[i]); if (xy && inView(xy, -0.2, wide) && !inView(xy, -0.2, view)) out.push({ xy, mag: s[2], bv: s[3] }); });
  return out;
}
/** A star's color from its B-V color index, exactly as Seth's planetarium draws it (astro-labs planetarium
 *  js/render/stars.js): the color of a hot body at the star's temperature, pulled 42% toward white because real star
 *  colors are subtle to the eye. Fourteen steps of 0.2 in B-V (BIN), one soft sprite for each in the picture. */
export const BV0 = -0.4, BV_STEP = 0.2, BV_N = 14;
export const bvBin = (bv = 0.6) => Math.max(0, Math.min(BV_N - 1, Math.round(((Number.isFinite(bv) ? bv : 0.6) - BV0) / BV_STEP)));
export function bvRgb(bv) {
  bv = Math.max(-0.4, Math.min(2, bv));
  const t = 46 * (1 / (0.92 * bv + 1.7) + 1 / (0.92 * bv + 0.62)), cl = (v) => Math.max(0, Math.min(255, v));
  const r = t <= 66 ? 255 : 329.698727446 * (t - 60) ** -0.1332047592;
  const g = t <= 66 ? 99.4708025861 * Math.log(t) - 161.1195681661 : 288.1221695283 * (t - 60) ** -0.0755148492;
  const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  return [r, g, b].map((v) => Math.round(cl(v) * 0.58 + 255 * 0.42));
}
export const starColor = (bv = 0.6) => '#' + bvRgb(BV0 + bvBin(bv) * BV_STEP).map((v) => v.toString(16).padStart(2, '0')).join('');
/** How a star is drawn: the planetarium's soft disc, with its sizes spread a little wider so that a small, wide picture
 *  still shows the bright stars of a pattern standing out from the field. The bright core has radius
 *  0.7 + 0.42 d^1.35 pixels (at most 11), d being how many magnitudes brighter than LIMIT the star is; within 2
 *  magnitudes of the limit it also fades. Returns { r: the core radius in picture units, o: opacity }. */
export const LIMIT = 5.4, PX = 34;
export function starLook(mag) {
  const d = Math.max(0, LIMIT - mag);
  return { r: r4(Math.min(11, 0.7 + 0.42 * d ** 1.35) / PX), o: d < 2 ? Math.round((0.1 + 0.9 * (d / 2)) * 100) / 100 : 1 };
}
/** A star's dot radius (picture units) from its magnitude: Sirius about 0.3, a magnitude-5 star about 0.035. */
export const starR = (mag) => r4(Math.max(0.035, 0.05 + 0.042 * (4.6 - Math.max(-1.5, mag))));

/** One constellation's stick figure in the picture: { id, name, segs: [[a, b], ...], pts: [xy...], hull, box, center }. */
export function figure(sky, cam, id) {
  const con = sky.byId[id];
  if (!con) throw new Error('no constellation ' + id);
  const segs = [];
  for (const l of con.lines) for (let k = 1; k < l.length; k++) {
    const a = cam.proj(sky.vecs[l[k - 1]]), b = cam.proj(sky.vecs[l[k]]);
    if (a && b) segs.push([a, b]);
  }
  const pts = sky.figStars[id].map((i) => cam.proj(sky.vecs[i])).filter(Boolean);
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const box = pts.length ? [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] : null;
  return { id, name: con.name, segs, pts, hull: hull(pts), box, center: box ? [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2] : null };
}
/** Is the whole figure in the picture (with margin m)? */
export const figureInView = (f, m = 0.3, view = VIEW) => f.pts.length > 0 && f.pts.every((p) => inView(p, m, view));

/** The convex hull of points (counterclockwise). */
export function hull(pts) {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (const q of p.slice().reverse()) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
/** Distance from point q to segment ab. */
export function segDist(q, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
  const t = L2 ? Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / L2)) : 0;
  return Math.hypot(q[0] - a[0] - t * dx, q[1] - a[1] - t * dy);
}
/** How far q is outside polygon h (0 when inside). */
export function outside(q, h) {
  if (!h.length) return Infinity;
  if (h.length === 1) return Math.hypot(q[0] - h[0][0], q[1] - h[0][1]);
  let inside = h.length >= 3, d = Infinity;
  for (let k = 0; k < h.length; k++) {
    const a = h[k], b = h[(k + 1) % h.length];
    if ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]) < 0) inside = false;
    d = Math.min(d, segDist(q, a, b));
  }
  return inside ? 0 : d;
}
/** Distance from q to the nearest line of a figure (or its single star). */
export const lineDist = (q, f) => Math.min(...f.segs.map(([a, b]) => segDist(q, a, b)), ...f.pts.map((p) => Math.hypot(q[0] - p[0], q[1] - p[1])));

export const TAP_MARGIN = 0.7; // picture units (about 25 screen pixels) around a pattern that still count as tapping it
/** The constellation a tap lands in: the figures whose outline (grown by TAP_MARGIN) holds the tap, the nearest lines
 *  first. Returns ids, best first (empty: empty sky). */
export function tappedFigures(figs, q, margin = TAP_MARGIN) {
  return figs.filter((f) => f.pts.length && outside(q, f.hull) <= margin)
    .map((f) => [f.id, outside(q, f.hull) + 0.25 * lineDist(q, f)]).sort((a, b) => a[1] - b[1]).map((x) => x[0]);
}

/** Where `to` is from `from` in the picture, in words to put before the other thing: "above", "down and to the left of", ... */
export function dirWords(from, to) {
  const a = ((Math.atan2(to[1] - from[1], to[0] - from[0]) / R) + 360) % 360;
  return ['to the right of', 'up and to the right of', 'above', 'up and to the left of', 'to the left of', 'down and to the left of', 'below', 'down and to the right of'][Math.round(a / 45) % 8];
}

/** The star a tap means: the nearest star brighter than magnitude 3.2 within 1 unit, or else any star within 0.45. */
export function tappedStar(stars, q) {
  const d = (s) => Math.hypot(s.xy[0] - q[0], s.xy[1] - q[1]);
  const bright = stars.filter((s) => s.mag <= 3.2 && d(s) <= 1).sort((a, b) => d(a) - d(b));
  if (bright.length) return bright[0];
  const any = stars.filter((s) => d(s) <= 0.45).sort((a, b) => d(a) - d(b));
  return any[0] || null;
}

// ------------------------------------------------------------------ shapes for the scene (engine/scene.js)
/** The sky: a dark ground reaching to WIDE, and every star as a soft disc in its own color (scene shape 'star'). sky: the data (for the colors of
 *  the stars given by index); around: the stars outside the picture (starsAround), seen only after zooming out. */
export function skyShapes(stars, view = VIEW, { sky = null, around = [] } = {}) {
  const [x0, y0, x1, y1] = [Math.min(view[0], WIDE[0]), Math.min(view[1], WIDE[1]), Math.max(view[2], WIDE[2]), Math.max(view[3], WIDE[3])];
  const bv = (s) => s.bv ?? (sky && s.i != null ? sky.STARS[s.i][3] : undefined);
  const star = (s) => ({ t: 'star', at: s.xy, ...starLook(s.mag), bin: bvBin(bv(s)), fill: starColor(bv(s)), c: 'sstar' });
  return [{ t: 'poly', pts: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], c: 'skyfill' }, ...around.map(star), ...stars.slice().reverse().map(star)];
}
/** A dashed ring that holds a pattern without giving it away: a good deal bigger than the pattern (but no bigger than
 *  most of the picture), and off-center (the pattern is somewhere inside, not in the middle). f: a figure (or { pts }). */
export function hintRing(rng, f, view = VIEW) {
  const xs = f.pts.map((p) => p[0]), ys = f.pts.map((p) => p[1]);
  const c = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  const rf = Math.max(...f.pts.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1])));
  const r = r4(Math.max(rf + 0.6, Math.min(4.6, Math.max(2.5, rf * 1.35 + 0.7)))), slack = r - rf - 0.45, a = rng() * 2 * Math.PI, d = slack * (0.45 + 0.55 * rng());
  return { t: 'circle', at: [r4(c[0] + d * Math.cos(a)), r4(c[1] + d * Math.sin(a))], r, c: 'hintring', dash: true };
}
/** For "put the circle around the pattern": a circle just big enough to hold the pattern f with a little room (r), a
 *  dashed box to search in (a good deal bigger, the pattern somewhere inside it, not in the middle), and where the
 *  circle starts (inside the box, at the corner farthest from the pattern, so never already on it). */
export function lassoFor(rng, f, view = VIEW) {
  const xs = f.pts.map((p) => p[0]), ys = f.pts.map((p) => p[1]);
  const c = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  const rf = Math.max(...f.pts.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1])));
  const r = r4(Math.max(1.1, rf + 0.5));
  const hw = Math.min((view[2] - view[0]) / 2 - 0.25, Math.max(r + 1.8, r * 1.6)), hh = Math.min((view[3] - view[1]) / 2 - 0.25, Math.max(r + 1.2, r * 1.35));
  // the box's middle: anywhere that keeps the pattern's circle inside the box and the box inside the picture
  const lo = [Math.max(view[0] + 0.25 + hw, c[0] - (hw - r - 0.1)), Math.max(view[1] + 0.25 + hh, c[1] - (hh - r - 0.1))];
  const hi = [Math.min(view[2] - 0.25 - hw, c[0] + (hw - r - 0.1)), Math.min(view[3] - 0.25 - hh, c[1] + (hh - r - 0.1))];
  const b = [lo[0] + Math.max(0, hi[0] - lo[0]) * rng(), lo[1] + Math.max(0, hi[1] - lo[1]) * rng()];
  // the circle starts inside the box, at the corner farthest from the pattern
  const ix = Math.max(0, hw - r), iy = Math.max(0, hh - r);
  const start = [c[0] > b[0] ? b[0] - ix : b[0] + ix, c[1] > b[1] ? b[1] - iy : b[1] + iy];
  // (a pattern at the edge of the picture: the box stops at the edge, but still holds every star)
  const box = [Math.max(view[0] + 0.1, Math.min(b[0] - hw, Math.min(...xs) - 0.3)), Math.max(view[1] + 0.1, Math.min(b[1] - hh, Math.min(...ys) - 0.3)),
    Math.min(view[2] - 0.1, Math.max(b[0] + hw, Math.max(...xs) + 0.3)), Math.min(view[3] - 0.1, Math.max(b[1] + hh, Math.max(...ys) + 0.3))];
  return { r, box: box.map(r4), start: start.map(r4) };
}
/** Is every star of the pattern inside the circle (center a, radius r)? A star just on the line counts. */
export const lassoed = (f, a, r) => f.pts.every((p) => Math.hypot(p[0] - a[0], p[1] - a[1]) <= r + 0.12);
/** A stick figure's lines (c: 'conline', 'conline ans', 'conline me', 'conline faint'). */
export const figShapes = (f, c = 'conline') => f.segs.map(([a, b]) => ({ t: 'line', from: a, to: b, c }));
// Help that fades (Seth, 2026-12-31): the lines drawn BEFORE the answer grow fainter as the streak grows, and a miss brings
// them all back. By the medals: from 0 in a row 'full', from 1 'faint', from bronze 'least' (barely there), from silver, so
// for the question that wins gold and every one after it, 'none'. The picture after an answer always shows the lines.
export const HELP_LINES = { full: 'conline', faint: 'conline faint', least: 'conline least', none: null };
export function lineHelp(streak = 0, medals = []) {
  const [bronze = 3, silver = 4] = medals.map((m) => m.streak);
  return streak >= silver ? 'none' : streak >= bronze ? 'least' : streak >= 1 ? 'faint' : 'full';
}
/** Names for several figures, placed so they do not overlap: items [{ f, text, c }] in order of importance (the first
 *  gets the best place). Each name goes under its pattern, else over it, beside it, or in its middle, whichever is free
 *  and inside the picture; a name with no free place is left out (only faint ones should be). Uses only the part of the
 *  pattern that is in the picture. */
export function placeNames(items, view = VIEW, avoid = [], blocked = []) {
  const taken = blocked.slice(), out = []; // blocked: boxes [x0, y0, x1, y1] already used (letter tags)
  // avoid: segments [[a, b], ...] no name may sit on (the highlighted lines)
  const clear = (b) => [0, 0.25, 0.5, 0.75, 1].every((k) => avoid.every(([p, q]) => segDist([b[0] + k * (b[2] - b[0]), (b[1] + b[3]) / 2], p, q) > 0.3));
  const fits = (b, own) => b[0] >= view[0] + 0.1 && b[2] <= view[2] - 0.1 && b[1] >= view[1] + 0.1 && b[3] <= view[3] - 0.1
    && taken.every((t) => b[2] < t[0] || b[0] > t[2] || b[3] < t[1] || b[1] > t[3]) && (own || clear(b));
  for (const { f, text, c, size = 0.25, own = false, must = false } of items) {
    const vis = f.pts.filter((p) => inView(p, 0, view));
    if (!vis.length) continue;
    const xs = vis.map((p) => p[0]), ys = vis.map((p) => p[1]);
    const bx = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], cx = (bx[0] + bx[2]) / 2, cy = (bx[1] + bx[3]) / 2;
    const w = text.length * size + 0.2, hh = 0.32;
    const cands = [[cx, bx[1] - 0.55], [cx, bx[3] + 0.55], [bx[0] - w / 2 - 0.25, cy], [bx[2] + w / 2 + 0.25, cy], [cx, cy]];
    // must: if no place is clear of the lines to avoid, take the first place that only keeps off the other names
    for (const loose of must && !own ? [false, true] : [own]) {
      const b = cands.map(([x, y]) => [x - w / 2, y - hh, x + w / 2, y + hh]).find((bb) => fits(bb, loose));
      if (!b) continue;
      taken.push(b); out.push({ t: 'label', at: [r4((b[0] + b[2]) / 2), r4((b[1] + b[3]) / 2 - 0.12)], s: text, c });
      break;
    }
  }
  return out;
}
/** Where to write a figure's name: under it, or over it when there is no room below; kept inside the picture. */
export function nameAt(f, view = VIEW, len = 8) {
  const half = Math.min(4, len * 0.13), x = Math.max(view[0] + half + 0.2, Math.min(view[2] - half - 0.2, f.center[0]));
  const below = f.box[1] - 0.6, above = f.box[3] + 0.6;
  return [x, below > view[1] + 0.4 ? below : Math.min(above, view[3] - 0.4)];
}
/** Where to put a letter tag (A, B) on a figure: beside one of its stars, as far from every outlined line as it can
 *  be (up to 0.7), inside the picture; higher places win ties. figs: all the outlined figures. */
export function tagAt(f, figs, view = VIEW) {
  let best = null, bestScore = -1;
  for (const p of f.pts) for (const [dx, dy] of [[-0.6, 0.6], [0.6, 0.6], [-0.6, -0.6], [0.6, -0.6], [0, 0.75], [-0.8, 0]]) {
    const q = [p[0] + dx, p[1] + dy];
    if (!inView(q, 0.45, view)) continue;
    const d = Math.min(0.7, ...figs.flatMap((g) => g.segs.map(([a, b]) => segDist(q, a, b))), ...figs.flatMap((g) => g.pts.map((s) => Math.hypot(q[0] - s[0], q[1] - s[1]))));
    const score = d + 0.01 * q[1];
    if (score > bestScore) { bestScore = score; best = q; }
  }
  return best ? [r4(best[0]), r4(best[1] - 0.2)] : f.center;
}
export const nameShape = (f, c = 'conname', text = f.name) => ({ t: 'label', at: nameAt(f, VIEW, text.length), s: text, c });
