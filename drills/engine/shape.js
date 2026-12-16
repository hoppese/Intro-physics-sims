// drills/engine/shape.js: three more "act on the picture" answers, all drawn in the question's SVG scene.
//
// sketch  Shape a graph. A row of points at fixed x positions, each moved up or down; a drag across the picture sets the
//         point under the finger to the finger's height (so one sweep sketches the whole curve).
//         spec: { xs: [x...], y0, y1 (the lowest and highest heights), step (height snap), start (a height, or one per
//         point), aria }. value(): the heights, or null until the student has moved one.
//         Keyboard: Tab to a point; Up and Down move it (Shift: 4 steps); Left and Right go to the next point.
// point   Put a dot somewhere on a grid. spec: { box: [x0, y0, x1, y1], step (snap), start: [x, y] (where the keyboard
//         puts it first), from: [x, y] (optional: a line is drawn from here through the dot to the edge of the box), aria }.
//         value(): [x, y] or null. Keyboard: Tab to the dot; the arrow keys move it (Shift: 4 steps).
// track   Slide a marker along a row of stops. spec: { stops: [{ at: [x, y], v, say, draw }], start (index), aria, axis }.
//         value(): the stop's v, or null until the student has moved it (moving away and back again counts). Keyboard:
//         Left and Right (or Down and Up) move one stop, Home and End go to the ends. Optional, added 2026-12-15 for the
//         astronomy drills (a track without them works exactly as before): a stop's `draw` is a list of scene shapes drawn
//         under the marker while it is at that stop (so dragging changes the picture: an arc that moves, fists laid down);
//         `axis` 'y' picks the stop nearest the finger's height, 'xy' the nearest stop in the plane ('x', the default,
//         the nearest across).
// All three: Enter checks; opts { live, onChange(), onSubmit() }. The helpers at the top touch no page (tested in Node).

// ------------------------------------------------------------------ pure helpers
const r6 = (n) => Math.round(n * 1e6) / 1e6;
/** Snap y to the step and keep it between lo and hi. */
export const snapTo = (y, step, lo, hi) => r6(Math.max(lo, Math.min(hi, Math.round(y / step) * step)));
/** The index of the x nearest to x. */
export const nearestIndex = (xs, x) => { let b = 0; for (let k = 1; k < xs.length; k++) if (Math.abs(xs[k] - x) < Math.abs(xs[b] - x)) b = k; return b; };
/** A drag that jumped from point a (index, height) to point b: every point in between gets a height on the straight line. */
export function fillBetween(ys, a, ya, b, yb, snap) {
  const out = ys.slice(), lo = Math.min(a, b), hi = Math.max(a, b);
  for (let k = lo; k <= hi; k++) out[k] = snap(a === b ? yb : ya + ((yb - ya) * (k - a)) / (b - a));
  return out;
}
/** Where the half-line from A through P leaves the box [x0, y0, x1, y1]. */
export function toEdge(A, P, box) {
  const d = [P[0] - A[0], P[1] - A[1]], L = Math.hypot(...d);
  if (L < 1e-9) return P;
  const tx = d[0] > 1e-12 ? (box[2] - A[0]) / d[0] : d[0] < -1e-12 ? (box[0] - A[0]) / d[0] : Infinity;
  const ty = d[1] > 1e-12 ? (box[3] - A[1]) / d[1] : d[1] < -1e-12 ? (box[1] - A[1]) / d[1] : Infinity;
  const t = Math.max(1, Math.min(tx, ty));
  return [A[0] + d[0] * t, A[1] + d[1] * t];
}

// ------------------------------------------------------------------ the page part
const NS = 'http://www.w3.org/2000/svg', S = 34;
const svgEl = (tag, attrs = {}) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) if (v != null) e.setAttribute(k, v); return e; };
const P = (p) => [+(p[0] * S).toFixed(1), +(-p[1] * S).toFixed(1)];

/** Shared plumbing: pointer capture on the svg, a press that starts a drag, keyboard stops. */
function pointerDrag(scene, isLocked, onPress, onMove, onEnd) {
  const svg = scene.svg;
  let drag = null;
  svg.addEventListener('pointerdown', (ev) => {
    if (isLocked() || ev.button > 0) return;
    drag = { id: ev.pointerId };
    try { svg.setPointerCapture(ev.pointerId); } catch { /* ignore */ }
    ev.preventDefault();
    onPress(scene.fromEvent(ev));
  });
  svg.addEventListener('pointermove', (ev) => { if (drag && ev.pointerId === drag.id) onMove(scene.fromEvent(ev)); });
  const end = (ev) => { if (drag && ev.pointerId === drag.id) { drag = null; onEnd?.(); } };
  svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
}
function keyStop(keys, at, label, onFocus, onBlur, onKey) {
  const k = svgEl('circle', { cx: P(at)[0], cy: P(at)[1], r: 16, class: 'keystop', tabindex: '0', role: 'button', 'aria-label': label });
  k.addEventListener('focus', onFocus); k.addEventListener('blur', onBlur); k.addEventListener('keydown', onKey);
  keys.append(k);
  return k;
}
const moveStop = (k, at) => { k.setAttribute('cx', P(at)[0]); k.setAttribute('cy', P(at)[1]); };

/** Shape a graph (see the top of the file). */
export function mountSketch(scene, spec, opts = {}) {
  const { xs, y0, y1, step } = spec, n = xs.length;
  const snap = (y) => snapTo(y, step, y0, y1);
  let ys = Array.isArray(spec.start) ? spec.start.slice() : xs.map(() => (spec.start ?? y0));
  let touched = false, locked = false, focusK = -1, last = null;
  const g = scene.layers.input, keys = scene.layers.keys;
  const say = (t) => { if (opts.live) opts.live.textContent = t; };
  const words = (k) => `Point ${k + 1} of ${n}: height ${ys[k]}.`;

  function paint() {
    g.replaceChildren();
    g.append(svgEl('polyline', { points: xs.map((x, k) => P([x, ys[k]]).join(',')).join(' '), class: 'ln plot me' }));
    xs.forEach((x, k) => g.append(svgEl('circle', { cx: P([x, ys[k]])[0], cy: P([x, ys[k]])[1], r: k === focusK ? 9 : 7, class: 'handle' + (k === focusK ? ' focus' : '') + (locked ? ' done' : '') })));
    stops.forEach((s, k) => moveStop(s, [xs[k], ys[k]]));
  }
  function set(next) { ys = next; touched = true; paint(); opts.onChange?.(); }

  keys.replaceChildren();
  const stops = xs.map((x, k) => keyStop(keys, [x, ys[k]], `${spec.aria || 'Graph point'} ${k + 1} of ${n}. Up and Down move it, Left and Right go to the next point, Enter checks.`,
    () => { focusK = k; paint(); }, () => { if (focusK === k) focusK = -1; paint(); }, (ev) => onKey(ev, k)));
  function onKey(ev, k) {
    if (ev.key === 'Enter') { ev.preventDefault(); opts.onSubmit?.(); return; }
    if (locked) return;
    if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') { ev.preventDefault(); stops[Math.max(0, Math.min(n - 1, k + (ev.key === 'ArrowLeft' ? -1 : 1)))].focus(); return; }
    const d = { ArrowUp: 1, ArrowDown: -1, PageUp: 4, PageDown: -4 }[ev.key];
    if (!d) return;
    ev.preventDefault();
    const next = ys.slice(); next[k] = snap(ys[k] + d * step * (ev.shiftKey ? 4 : 1));
    set(next); say(words(k));
  }
  pointerDrag(scene, () => locked,
    (p) => { const k = nearestIndex(xs, p[0]); last = [k, snap(p[1])]; const next = ys.slice(); next[k] = last[1]; set(next); },
    (p) => { const k = nearestIndex(xs, p[0]), y = snap(p[1]); set(fillBetween(ys, last[0], last[1], k, y, snap)); last = [k, y]; },
    () => say(`Graph sketched: heights ${ys.join(', ')}.`));
  paint();
  return {
    value: () => (touched ? ys.slice() : null),
    lock() { locked = true; focusK = -1; paint(); stops.forEach((s) => s.setAttribute('tabindex', '-1')); },
    focus() { stops[0]?.focus(); },
  };
}

/** Put a dot on a grid (see the top of the file). */
export function mountPoint(scene, spec, opts = {}) {
  const { box, step } = spec;
  const snap = (p) => [snapTo(p[0], step, box[0], box[2]), snapTo(p[1], step, box[1], box[3])];
  // spec.lasso (a radius, in picture units): the marker is a circle of that size, there from the start, that the
  // student drags (or taps to move) to put around something
  let at = spec.lasso ? spec.start.slice() : null, locked = false, focus = false;
  const g = scene.layers.input, keys = scene.layers.keys;
  const say = (t) => { if (opts.live) opts.live.textContent = t; };
  function paint() {
    g.replaceChildren();
    const p = at || spec.start;
    if (at && spec.from) { const e = toEdge(spec.from, at, box); g.append(svgEl('line', { x1: P(spec.from)[0], y1: P(spec.from)[1], x2: P(e)[0], y2: P(e)[1], class: 'ln plot me' })); }
    if (at || focus) {
      const [x, y] = P(p), m = svgEl('g', { class: 'pin' + (at ? '' : ' ghost') + (focus ? ' focus' : '') + (locked ? ' done' : '') });
      if (spec.lasso) m.append(svgEl('circle', { cx: x, cy: y, r: +(spec.lasso * S).toFixed(1), class: 'lasso' }), svgEl('circle', { cx: x, cy: y, r: 3, class: 'core' }));
      else m.append(svgEl('circle', { cx: x, cy: y, r: 15, class: 'ring' }), svgEl('circle', { cx: x, cy: y, r: 6.5, class: 'core' }));
      g.append(m);
    }
    moveStop(stop, p);
  }
  function set(p) { at = p; paint(); opts.onChange?.(); }
  keys.replaceChildren();
  const stop = keyStop(keys, spec.start, `${spec.aria || 'Dot'}. The arrow keys move it, Enter checks.`, () => { focus = true; paint(); }, () => { focus = false; paint(); }, (ev) => {
    if (ev.key === 'Enter') { ev.preventDefault(); opts.onSubmit?.(); return; }
    if (locked) return;
    const d = { ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowLeft: [-1, 0], ArrowDown: [0, -1] }[ev.key];
    if (!d) return;
    ev.preventDefault();
    const k = step * (ev.shiftKey ? 4 : 1), p = at || spec.start;
    set(snap(at ? [p[0] + d[0] * k, p[1] + d[1] * k] : p));
    say(`Dot at ${at[0]}, ${at[1]} on the grid.`);
  });
  if (spec.tapOnly) {
    // a picture the student can also drag and pinch (scene zoom): only a press let go without moving places the dot
    let down = null, pull = null;
    if (spec.lasso && scene.hooks) scene.hooks.claim = (p) => !locked && at && Math.hypot(p[0] - at[0], p[1] - at[1]) <= spec.lasso;
    scene.svg.addEventListener('pointerdown', (ev) => {
      if (locked || ev.button > 0) return;
      down = ev.pointerId;
      const p = scene.fromEvent(ev);
      pull = spec.lasso && at && Math.hypot(p[0] - at[0], p[1] - at[1]) <= spec.lasso ? { id: ev.pointerId, d: [at[0] - p[0], at[1] - p[1]], moved: false } : null;
    });
    scene.svg.addEventListener('pointermove', (ev) => {
      if (!pull || pull.id !== ev.pointerId || locked) return;
      const p = scene.fromEvent(ev); pull.moved = true; set(snap([p[0] + pull.d[0], p[1] + pull.d[1]]));
    });
    scene.svg.addEventListener('pointercancel', () => { pull = null; down = null; });
    scene.svg.addEventListener('pointerup', (ev) => {
      if (down !== ev.pointerId) return;
      down = null;
      const dragged = pull?.moved; pull = null;
      if (dragged) { say('Circle moved.'); return; }
      if (locked || scene.wasGesture?.()) return;
      set(snap(scene.fromEvent(ev))); say('Dot placed.');
    });
  } else pointerDrag(scene, () => locked, (p) => set(snap(p)), (p) => set(snap(p)), () => say(at ? `Dot at ${at[0]}, ${at[1]} on the grid.` : ''));
  paint();
  return {
    value: () => (at ? at.slice() : null),
    lock() { locked = true; paint(); stop.setAttribute('tabindex', '-1'); },
    focus() { stop.focus(); },
  };
}

/** Slide a marker along a row of stops (see the top of the file). */
export function mountTrack(scene, spec, opts = {}) {
  const { stops } = spec;
  let idx = spec.start ?? 0, touched = false, locked = false, focus = false;
  const g = scene.layers.input, keys = scene.layers.keys;
  const say = (t) => { if (opts.live) opts.live.textContent = t; };
  const words = () => (stops[idx].say || String(stops[idx].v)).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  function paint() {
    g.replaceChildren();
    if (stops[idx].draw && scene.draw) scene.draw(stops[idx].draw, 'input'); // this stop's picture, under the marker
    const [x, y] = P(stops[idx].at), m = svgEl('g', { class: 'slider' + (touched ? '' : ' ghost') + (focus ? ' focus' : '') + (locked ? ' done' : '') });
    m.append(svgEl('line', { x1: x, y1: y - 30, x2: x, y2: y + 8 }), svgEl('polygon', { points: `${x - 11},${y - 44} ${x + 11},${y - 44} ${x},${y - 26}` }), svgEl('circle', { cx: x, cy: y, r: 8 }));
    g.append(m);
    moveStop(stop, stops[idx].at);
  }
  function set(i) { idx = Math.max(0, Math.min(stops.length - 1, i)); touched = true; paint(); opts.onChange?.(stops[idx]); }
  const nearest = spec.axis === 'y' ? (p) => nearestIndex(stops.map((s) => s.at[1]), p[1])
    : spec.axis === 'xy' ? (p) => { let b = 0; stops.forEach((s, k) => { if (Math.hypot(s.at[0] - p[0], s.at[1] - p[1]) < Math.hypot(stops[b].at[0] - p[0], stops[b].at[1] - p[1])) b = k; }); return b; }
      : (p) => nearestIndex(stops.map((s) => s.at[0]), p[0]);
  keys.replaceChildren();
  const stop = keyStop(keys, stops[idx].at, `${spec.aria || 'Marker'}. Left and Right move it, Enter checks.`, () => { focus = true; paint(); }, () => { focus = false; paint(); }, (ev) => {
    if (ev.key === 'Enter') { ev.preventDefault(); opts.onSubmit?.(); return; }
    if (locked) return;
    const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[ev.key];
    if (ev.key === 'Home') { ev.preventDefault(); set(0); } else if (ev.key === 'End') { ev.preventDefault(); set(stops.length - 1); } else if (d) { ev.preventDefault(); set(idx + d); } else return;
    say(words());
  });
  pointerDrag(scene, () => locked, (p) => set(nearest(p)), (p) => set(nearest(p)), () => say(words()));
  paint();
  return {
    value: () => (touched ? stops[idx].v : null),
    lock() { locked = true; paint(); stop.setAttribute('tabindex', '-1'); },
    focus() { stop.focus(); },
  };
}
