// drills/engine/ray.js: the "draw the ray" answer, for ray optics. The student drags from a marked dot (where the incoming
// ray meets a mirror, a surface or a lens) and the ray follows the finger or mouse; it is always drawn as a half-line to
// the edge of the picture. Directions snap to whole degrees, so honest sloppiness is forgiven by the checker, not the snap.
// Each answer ray is a "slot":
//   { id, at: [x, y] the dot, aria: words for screen readers,
//     normal: degrees (optional: while drawn, the ray's angle from this normal line is shown next to it) }
// value() gives { id: null | { dir } } with dir in degrees (0 = +x, counterclockwise), plus img: null | [x, y] when there
// is a marker.
// opts.marker: { aria, start: [x, y] } adds a draggable point marker ("mark where the image is"). With a marker, a drag
// that starts near a dot draws that dot's ray, and one that starts anywhere else puts the marker there.
// opts.extras(value) -> shapes: drawn under the rays whenever they change (e.g. dashed back-extensions).
// Keyboard: Tab to a dot; an arrow key makes the ray, then Left and Right turn it (1°, Shift 10°); Delete removes it.
// Tab on to the marker: the arrow keys move it (0.1, Shift 0.5); Delete removes it. Enter checks.
//
// The geometry helpers come first and touch no page, so the drills' checkers and the tests use them in Node.
import { rayEl } from './scene.js';
import { dirOf, norm360, angleDiff, rad, deg } from './rand.js';

export const RAY_STEP = 1;    // degrees: the snap for drawn rays
export const MARK_STEP = 0.1; // the marker's keyboard step

// ------------------------------------------------------------------ geometry (pure)
export const unit = (d) => [Math.cos(rad(d)), Math.sin(rad(d))];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];

/** The direction of a ray after it reflects from a surface whose normal is `normal` (either way around). */
export function reflect(dir, normal) {
  const d = unit(dir), n = unit(normal), k = 2 * dot(d, n);
  return dirOf(d[0] - k * n[0], d[1] - k * n[1]);
}
/** Snell's law: the direction of a ray going from index n1 into index n2 across a surface with this normal (either way
 *  around). null when it cannot get through (total internal reflection). */
export function refract(dir, normal, n1, n2) {
  const d = unit(dir);
  let n = unit(normal);
  if (dot(d, n) < 0) n = [-n[0], -n[1]]; // n now points the way the light goes, into the second material
  const c1 = dot(d, n), s1 = Math.sqrt(Math.max(0, 1 - c1 * c1));
  if (s1 < 1e-12) return norm360(dir);
  const s2 = (n1 / n2) * s1;
  if (s2 > 1 + 1e-12) return null;
  const c2 = Math.sqrt(Math.max(0, 1 - s2 * s2)), t = [(d[0] - c1 * n[0]) / s1, (d[1] - c1 * n[1]) / s1];
  return dirOf(c2 * n[0] + s2 * t[0], c2 * n[1] + s2 * t[1]);
}
/** The angle (0 to 90) between a direction and a normal line. */
export const fromNormal = (dir, normal) => Math.min(angleDiff(dir, normal), angleDiff(dir, normal + 180));
/** The critical angle going from n1 into a smaller n2 (null when n2 is not smaller). */
export const critical = (n1, n2) => (n1 > n2 ? deg(Math.asin(n2 / n1)) : null);

// A thin lens or an ideal curved mirror stands at x = 0 with its axis along y = 0, and the light arrives traveling to
// the right. f > 0 is a converging lens or a concave mirror, f < 0 a diverging lens or a convex mirror (the mirror's
// focal point is then behind it, at x = -f). Every ray obeys the lens or mirror equation, however far from the axis.
/** The direction a ray leaves in, given the direction it arrives in (going right) and the height y where it hits. */
export function thinOut(dirIn, y, f, mirror = false) {
  const u = Math.tan(rad(dirIn)) - y / f; // the slope after the lens; a mirror sends the same line back to the left
  return mirror ? dirOf(-1, u) : dirOf(1, u);
}
/** The image of a point at distance s in front of the element and height h: { x, y, real } (null for s = f). */
export function imageOf(s, h, f, mirror = false) {
  if (Math.abs(s - f) < 1e-9) return null;
  const sp = (s * f) / (s - f);
  return { x: mirror ? -sp : sp, y: (-h * sp) / s, sp, real: sp > 0 };
}

/** Signed distance along a ray from A (direction dir) to the foot of the perpendicular from P: + ahead, - behind. */
export const along = (P, A, dir) => dot(sub(P, A), unit(dir));
/** How far P is from the whole line through A in direction dir. */
export function distToLine(P, A, dir) { const u = unit(dir), w = sub(P, A); return Math.abs(w[0] * u[1] - w[1] * u[0]); }
/** How far P is from the half-line that starts at A and runs in direction dir. */
export function distToHalfLine(P, A, dir) { const w = sub(P, A); return along(P, A, dir) <= 0 ? Math.hypot(...w) : distToLine(P, A, dir); }
/** Does the half-line from A pass within tol of P? */
export const passesNear = (P, A, dir, tol) => distToHalfLine(P, A, dir) <= tol;
/** Is the direction parallel to the axis direction (either way along it) within tol degrees? */
export const isParallel = (dir, axis, tol) => fromNormal(dir, axis) <= tol;
/** Where the half-line from A (inside the view) leaves the view [x0, y0, x1, y1]. */
export function clipToView(A, dir, view) {
  const [x0, y0, x1, y1] = view, u = unit(dir);
  const tx = u[0] > 1e-12 ? (x1 - A[0]) / u[0] : u[0] < -1e-12 ? (x0 - A[0]) / u[0] : Infinity;
  const ty = u[1] > 1e-12 ? (y1 - A[1]) / u[1] : u[1] < -1e-12 ? (y0 - A[1]) / u[1] : Infinity;
  const t = Math.max(0, Math.min(tx, ty));
  return [A[0] + u[0] * t, A[1] + u[1] * t];
}
/** Where the lines of two rays cross: { p, t1, t2 } with t the signed distance from each ray's start (+ ahead), or null
 *  when they are (nearly) parallel. */
export function cross(A1, d1, A2, d2) {
  const u = unit(d1), v = unit(d2), den = u[0] * v[1] - u[1] * v[0];
  if (Math.abs(den) < 1e-9) return null;
  const w = sub(A2, A1), t1 = (w[0] * v[1] - w[1] * v[0]) / den, t2 = (w[0] * u[1] - w[1] * u[0]) / den;
  return { p: [A1[0] + u[0] * t1, A1[1] + u[1] * t1], t1, t2 };
}
/** A drag (dx, dy) from the dot as a ray, its direction snapped to RAY_STEP; null when the drag is too short to count. */
export function snapRay(dx, dy) {
  if (Math.hypot(dx, dy) < 0.35) return null;
  return { dir: norm360(Math.round(dirOf(dx, dy) / RAY_STEP) * RAY_STEP) };
}
/** A direction in words, for screen readers: "30° above the horizontal, going right". */
export function rayWords(dir) {
  const d = norm360(Math.round(dir)), right = d <= 90 || d >= 270, off = right ? (d <= 90 ? d : d - 360) : 180 - d;
  if (Math.abs(off) === 90) return off > 0 ? 'straight up' : 'straight down';
  if (off === 0) return `straight to the ${right ? 'right' : 'left'}`;
  return `${Math.abs(off)}° ${off > 0 ? 'above' : 'below'} the horizontal, going ${right ? 'right' : 'left'}`;
}

// ------------------------------------------------------------------ the page part
const NS = 'http://www.w3.org/2000/svg', S = 34;
const svgEl = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };
const DOT_GRAB = 1.0;  // with a marker, a drag must start this close to a dot to draw its ray
const RAY_GRAB = 0.5;  // without one, a drag this close to a drawn ray re-aims that ray

/** Put the answer rays (and the marker, if any) on a scene. opts: { view, marker, extras, live, onChange(), onSubmit() } */
export function mountRays(scene, slots, opts = {}) {
  const vals = Object.fromEntries(slots.map((s) => [s.id, null]));
  const mk = opts.marker || null, view = opts.view, live = opts.live;
  let img = null, locked = false, drag = null, focusId = null;
  const svg = scene.svg, g = scene.layers.input, keys = scene.layers.keys;
  const value = () => (mk ? { ...vals, img } : { ...vals });
  const say = (t) => { if (live) live.textContent = t; };
  const rayDesc = (s) => (vals[s.id] ? `${s.aria || 'Ray'}: ${rayWords(vals[s.id].dir)}.` : `${s.aria || 'Ray'} removed.`);
  const imgDesc = () => (img ? `Marker at x = ${img[0].toFixed(1)}, y = ${img[1].toFixed(1)} (the axis is y = 0, the lens or mirror x = 0).` : 'Marker removed.');

  function paint() {
    g.replaceChildren();
    if (opts.extras) scene.draw(opts.extras(value()), 'input');
    for (const s of slots) {
      const v = vals[s.id];
      if (!v) continue;
      const end = clipToView(s.at, v.dir, view), len = Math.hypot(end[0] - s.at[0], end[1] - s.at[1]);
      g.append(rayEl(s.at, end, 'me' + (focusId === s.id ? ' focus' : ''), len > 0 ? Math.min(0.5, 2.2 / len) : null));
      if (s.normal != null) { // the angle from the normal, beside the ray
        const u = unit(v.dir), side = [-u[1], u[0]], at = [s.at[0] + u[0] * 2.1 + side[0] * 0.55, s.at[1] + u[1] * 2.1 + side[1] * 0.55];
        const t = svgEl('text', { x: (at[0] * S).toFixed(1), y: (-at[1] * S + 5).toFixed(1), class: 'lbl me halo', 'text-anchor': 'middle' });
        t.textContent = `${Math.round(fromNormal(v.dir, s.normal))}°`;
        g.append(t);
      }
    }
    for (const s of slots) g.append(svgEl('circle', { cx: s.at[0] * S, cy: -s.at[1] * S, r: 7, class: 'start' + (locked ? ' done' : '') }));
    if (mk && (img || focusId === 'img')) {
      const p = img || mk.start, m = svgEl('g', { class: 'marker me' + (img ? '' : ' ghost') + (focusId === 'img' ? ' focus' : '') });
      const [x, y] = [p[0] * S, -p[1] * S];
      m.append(svgEl('circle', { cx: x, cy: y, r: 11 }), svgEl('path', { d: `M${x - 7} ${y - 7}L${x + 7} ${y + 7}M${x - 7} ${y + 7}L${x + 7} ${y - 7}` }));
      g.append(m);
    }
    const ks = keys.querySelector('.keystop.mk');
    if (ks) { const p = img || mk.start; ks.setAttribute('cx', p[0] * S); ks.setAttribute('cy', -p[1] * S); }
  }

  // one keyboard stop per dot (an invisible ring around it), and one for the marker
  keys.replaceChildren();
  const stop = (at, label, id, cls = '') => {
    const k = svgEl('circle', { cx: at[0] * S, cy: -at[1] * S, r: 13, class: 'keystop' + cls, tabindex: '0', role: 'button', 'aria-label': label });
    k.addEventListener('focus', () => { focusId = id; paint(); });
    k.addEventListener('blur', () => { if (focusId === id) focusId = null; paint(); });
    keys.append(k);
    return k;
  };
  for (const s of slots) stop(s.at, (s.aria || 'Answer ray') + '. Use the arrow keys to draw it, Left and Right to turn it, Enter to check.', s.id).addEventListener('keydown', (ev) => onKey(ev, s));
  if (mk) stop(mk.start, (mk.aria || 'Marker') + '. Use the arrow keys to move it, Enter to check.', 'img', ' mk').addEventListener('keydown', onMarkKey);

  function set(s, v) { vals[s.id] = v; paint(); opts.onChange?.(); }
  function setImg(p) { img = p && [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100]; paint(); opts.onChange?.(); }
  const clampView = (p) => [Math.max(view[0], Math.min(view[2], p[0])), Math.max(view[1], Math.min(view[3], p[1]))];

  function onKey(ev, s) {
    if (ev.key === 'Enter') { ev.preventDefault(); opts.onSubmit?.(); return; }
    if (locked) return;
    const v = vals[s.id];
    if (ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); set(s, null); say(rayDesc(s)); return; }
    const k = { ArrowRight: 0, ArrowUp: 90, ArrowLeft: 180, ArrowDown: 270 }[ev.key];
    if (k == null) return;
    ev.preventDefault();
    if (!v) set(s, { dir: k });
    else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') set(s, { dir: norm360(v.dir + (ev.key === 'ArrowLeft' ? 1 : -1) * (ev.shiftKey ? 10 : RAY_STEP)) });
    else return;
    say(rayDesc(s));
  }
  function onMarkKey(ev) {
    if (ev.key === 'Enter') { ev.preventDefault(); opts.onSubmit?.(); return; }
    if (locked) return;
    if (ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); setImg(null); say(imgDesc()); return; }
    const d = { ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowLeft: [-1, 0], ArrowDown: [0, -1] }[ev.key];
    if (!d) return;
    ev.preventDefault();
    const st = ev.shiftKey ? 0.5 : MARK_STEP, p = img || mk.start;
    setImg(clampView(img ? [p[0] + d[0] * st, p[1] + d[1] * st] : p));
    say(imgDesc());
  }

  /** What a press at p grabs: a ray's slot, or 'img' for the marker. */
  function target(p) {
    const near = slots.map((s) => [Math.hypot(p[0] - s.at[0], p[1] - s.at[1]), s]).sort((a, b) => a[0] - b[0]);
    if (mk) {
      if (img && Math.hypot(p[0] - img[0], p[1] - img[1]) < 0.6) return 'img';
      return near[0][0] < DOT_GRAB ? near[0][1] : 'img';
    }
    if (near[0][0] < DOT_GRAB) return near[0][1];
    for (const s of slots) if (vals[s.id] && along(p, s.at, vals[s.id].dir) > 0 && distToLine(p, s.at, vals[s.id].dir) < RAY_GRAB) return s;
    return near[0][1];
  }
  svg.addEventListener('pointerdown', (ev) => {
    if (locked || ev.button > 0) return;
    const p = scene.fromEvent(ev);
    drag = { id: ev.pointerId, what: target(p) };
    try { svg.setPointerCapture(ev.pointerId); } catch { /* ignore */ }
    ev.preventDefault();
    move(p);
  });
  function move(p) {
    if (drag.what === 'img') { setImg(clampView(p)); return; }
    const s = drag.what, r = snapRay(p[0] - s.at[0], p[1] - s.at[1]);
    if (r) set(s, r);
  }
  svg.addEventListener('pointermove', (ev) => { if (drag && ev.pointerId === drag.id) move(scene.fromEvent(ev)); });
  const end = (ev) => {
    if (!drag || ev.pointerId !== drag.id) return;
    say(drag.what === 'img' ? imgDesc() : rayDesc(drag.what));
    // after drawing with a mouse or pen, the arrow keys go on with the same ray or marker
    const k = drag.what === 'img' ? keys.querySelector('.keystop.mk') : keys.querySelectorAll('.keystop')[slots.indexOf(drag.what)];
    drag = null;
    if (k && !locked && ev.type === 'pointerup' && ev.pointerType !== 'touch') k.focus({ preventScroll: true });
  };
  svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);

  paint();
  return {
    value,
    complete: () => slots.every((s) => vals[s.id]) && (!mk || !!img),
    clear() { for (const s of slots) vals[s.id] = null; img = null; paint(); opts.onChange?.(); },
    lock() { locked = true; paint(); for (const k of keys.querySelectorAll('.keystop')) k.setAttribute('tabindex', '-1'); },
    focus() { keys.querySelector('.keystop')?.focus(); },
  };
}
