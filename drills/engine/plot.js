// drills/engine/plot.js: input `plot`, a graph drawn against time in pieces, and the pure marking helpers for it.
//
// plot   Draw a graph against time on a grid (motion graphs: x, v_x or a_x against t).
//        spec: { ts: [the times of the dots, s], kx, ky (scene units per second and per unit of the quantity), oy (the
//        scene height of the value 0; default 0), lo, hi (the range of the quantity), step (its snap), mode, fixFirst,
//        start (where an unset dot waits: a value, or one per dot), sym, unit (for screen readers: 'x', 'm'), aria }
//   mode 'line'   a dot at each time ts[k], joined by straight lines: a graph with no jumps (x against t; v against t
//                 when it changes steadily). fixFirst: the first dot is given (start[0]) and cannot move.
//   mode 'steps'  one flat level for each time step, from ts[k] to ts[k + 1], with its dot in the middle: a graph of
//                 flat pieces that may jump (v against t for walking in steady pieces; a against t).
//   Every dot starts unset (hollow); a drag across the picture sets the dot under the finger to the finger's height and
//   fills in any dots it skipped, so one sweep draws the whole graph (line: each dot takes the height of the finger's
//   path at the dot's time; steps: only while the finger is over the middle
//   part of a step, so drawing the jump at a step's edge moves neither neighbor). value(): the values (null for a dot still unset),
//   or null until a dot is set. Keyboard: Tab to a dot; Up and Down move it (Shift: 4 steps; the first press sets an
//   unset dot where it waits); Left and Right go to the next dot; Enter checks.
//
// Marking (comparePlot) is by shape, piece by piece, never pixel by pixel: which pieces are flat, go up or go down; a
// piece that should be steeper than its neighbor is; values above or below zero; where the graph crosses zero; and,
// only when a question asks for it, values, the start or the end value within a tolerance.

// ------------------------------------------------------------------ pure helpers (no page: tested in Node)
const r6 = (n) => Math.round(n * 1e6) / 1e6;
const snapV = (y, step, lo, hi) => r6(Math.max(lo, Math.min(hi, Math.round(y / step) * step)));

/** A target graph is a list of pieces { a, b (times), y0, y1 (values at a and b; equal for a flat piece) }. Its value at t. */
export function valueAt(pieces, t) {
  for (const p of pieces) if (t >= p.a - 1e-9 && t <= p.b + 1e-9) return p.b === p.a ? p.y0 : p.y0 + ((p.y1 - p.y0) * (t - p.a)) / (p.b - p.a);
  return NaN;
}
/** The target's own values at the dots: 'line' one per time, 'steps' one per time step (the level in its middle). */
export function targetValues(pieces, ts, mode) {
  if (mode === 'steps') return ts.slice(0, -1).map((t, k) => r6(valueAt(pieces, (t + ts[k + 1]) / 2)));
  return ts.map((t) => r6(valueAt(pieces, t)));
}
/** Which way a run of values goes: 'flat' (all within `flat` of the first), 'up', 'down' (a wiggle back of up to
 *  `wiggle` between neighbors is forgiven), or 'mixed'. */
export function dirOfRun(vals, flat, wiggle) {
  const first = vals[0], last = vals[vals.length - 1];
  if (vals.every((v) => Math.abs(v - first) <= flat + 1e-9)) return 'flat';
  const d = vals.slice(1).map((v, k) => v - vals[k]);
  if (last - first > flat && d.every((x) => x >= -wiggle - 1e-9)) return 'up';
  if (first - last > flat && d.every((x) => x <= wiggle + 1e-9)) return 'down';
  return 'mixed';
}
const sgn = (v, zero) => (v > zero ? 1 : v < -zero ? -1 : 0);
/** Where a graph through the points (ts[k], ys[k]) crosses or touches zero (linear in between). */
export function zeroCrossings(ts, ys) {
  const out = [];
  for (let k = 0; k + 1 < ys.length; k++) {
    const a = ys[k], b = ys[k + 1];
    if (a === 0 && k > 0 && ys[k - 1] !== 0) out.push(ts[k]);
    else if (a * b < 0) out.push(ts[k] + ((ts[k + 1] - ts[k]) * a) / (a - b));
  }
  if (ys[ys.length - 1] === 0 && ys.length > 1 && ys[ys.length - 2] !== 0) out.push(ts[ts.length - 1]);
  return out.map(r6);
}
/** The dot indices of a piece: 'line' the dots from a to b, 'steps' the time steps inside [a, b]. */
export function pieceIdx(ts, p, mode) {
  const out = [];
  if (mode === 'steps') { for (let k = 0; k + 1 < ts.length; k++) if (ts[k] >= p.a - 1e-9 && ts[k + 1] <= p.b + 1e-9) out.push(k); }
  else for (let k = 0; k < ts.length; k++) if (ts[k] >= p.a - 1e-9 && ts[k] <= p.b + 1e-9) out.push(k);
  return out;
}
const tdir = (p, flat) => (Math.abs(p.y1 - p.y0) <= flat ? 'flat' : p.y1 > p.y0 ? 'up' : 'down');

/** Compare a drawn graph `ys` (from the plot input: no nulls) with the target pieces. Returns { ok, issue, dirs } where
 *  issue (the first thing wrong, or null) is one of
 *    { kind: 'start' | 'end', want, got }                       the first or last value is off by more than the tolerance
 *    { kind: 'dir', piece, want, got }                          a piece goes the wrong way ('line'), or got 'bent': it goes
 *                                                               the right way but is far from straight (opts.straight: false
 *                                                               turns that check off)
 *    { kind: 'sign', piece, want, got, t }                      above zero where it should be below, or the other way, or zero
 *    { kind: 'cross', want, got }                               it crosses zero in the wrong place (or not at all)
 *    { kind: 'steep', piece, other }                            piece should be steeper than its neighbor `other` and is not
 *    { kind: 'value', piece, want, got, t }                     a value off by more than the tolerance
 *  opts: { mode, ts, step, flat (default step), wiggle (default step), sign (check signs where the target is at least this
 *  far from zero), cross (a crossing of zero within this many seconds), steep (a neighbor this many times steeper
 *  must look steeper; 0 for no check; default 1.8), values (tolerance: every dot), ends (tolerance: dots at piece ends),
 *  start, end (tolerances) }. */
export function comparePlot(pieces, ys, opts) {
  const { mode = 'line', ts, step } = opts, flat = opts.flat ?? step, wiggle = opts.wiggle ?? step;
  const want = targetValues(pieces, ts, mode);
  const fail = (issue) => ({ ok: false, issue, dirs });
  const dirs = pieces.map((p) => (mode === 'line' ? dirOfRun(pieceIdx(ts, p, mode).map((k) => ys[k]), flat, wiggle) : null));
  if (opts.start != null && Math.abs(ys[0] - want[0]) > opts.start + 1e-9) return fail({ kind: 'start', want: want[0], got: ys[0] });
  // 1. which way each piece goes (line graphs)
  if (mode === 'line') {
    for (let i = 0; i < pieces.length; i++) { const w = tdir(pieces[i], flat); if (dirs[i] !== w) return fail({ kind: 'dir', piece: i, want: w, got: dirs[i] }); }
    // a steady piece is a straight line: the dots may stray from the straight line between the piece's ends by two snap
    // steps, or by 35% of the piece's change if that is more, but not by more (all the change in one jump is not steady)
    if (opts.straight !== false) {
      for (let i = 0; i < pieces.length; i++) {
        const idx = pieceIdx(ts, pieces[i], mode), k0 = idx[0], k1 = idx[idx.length - 1], d = ys[k1] - ys[k0];
        if (dirs[i] === 'flat' || idx.length < 3) continue;
        const dev = Math.max(...idx.map((k) => Math.abs(ys[k] - (ys[k0] + (d * (ts[k] - ts[k0])) / (ts[k1] - ts[k0])))));
        if (dev > Math.max(2 * step, 0.35 * Math.abs(d)) + 1e-9) return fail({ kind: 'dir', piece: i, want: dirs[i], got: 'bent' });
      }
    }
  }
  // 2. above or below zero
  if (opts.sign != null) {
    for (let i = 0; i < pieces.length; i++) {
      for (const k of pieceIdx(ts, pieces[i], mode)) {
        const w = want[k];
        const z = mode === 'steps' ? 1e-9 : 0;
        if (Math.abs(w) < opts.sign - 1e-9 && !(mode === 'steps' && w === 0)) continue;
        if (sgn(ys[k], z) !== sgn(w, z)) return fail({ kind: 'sign', piece: i, want: sgn(w, z), got: sgn(ys[k], z), t: mode === 'steps' ? ts[k] : ts[k] });
      }
    }
  }
  // 3. where it crosses zero
  if (opts.cross != null && mode === 'line') {
    const wc = zeroCrossings(ts, want).filter((t) => t > ts[0] && t < ts[ts.length - 1]), gc = zeroCrossings(ts, ys);
    for (const t of wc) if (!gc.some((g) => Math.abs(g - t) <= opts.cross + 1e-9)) return fail({ kind: 'cross', want: t, got: gc });
  }
  // 4. steeper or shallower than the neighbor (or, for steps, a bigger or smaller level)
  const steep = opts.steep ?? 1.8;
  if (steep) {
    const size = (i, vals) => { const p = pieces[i], idx = pieceIdx(ts, p, mode); return mode === 'line' ? Math.abs(vals[idx[idx.length - 1]] - vals[idx[0]]) / (p.b - p.a) : Math.abs(idx.reduce((s, k) => s + vals[k], 0) / idx.length); };
    for (let i = 0; i + 1 < pieces.length; i++) {
      const a = size(i, want), b = size(i + 1, want);
      if (a < 1e-9 || b < 1e-9) continue;
      const [big, small] = a >= b * steep ? [i, i + 1] : b >= a * steep ? [i + 1, i] : [null, null];
      if (big == null) continue;
      if (!(size(big, ys) > size(small, ys) + 1e-9)) return fail({ kind: 'steep', piece: big, other: small });
    }
  }
  // 5. values, when the question asks for them
  const tol = opts.values ?? opts.ends;
  if (tol != null) {
    for (let i = 0; i < pieces.length; i++) {
      const idx = pieceIdx(ts, pieces[i], mode), use = opts.values != null || mode === 'steps' ? idx : [idx[0], idx[idx.length - 1]];
      for (const k of use) if (Math.abs(ys[k] - want[k]) > tol + 1e-9) return fail({ kind: 'value', piece: i, want: want[k], got: ys[k], t: ts[k] });
    }
  }
  const n = mode === 'steps' ? want.length - 1 : ys.length - 1;
  if (opts.end != null && Math.abs(ys[n] - want[n]) > opts.end + 1e-9) return fail({ kind: 'end', want: want[n], got: ys[n] });
  return { ok: true, issue: null, dirs };
}

/** One step of a finger sweeping across a line graph: every movable dot whose x lies between the finger's last point
 *  `from` and its new point `to` ([x, value]) takes the value of the straight path between them at that x; the dot
 *  nearest `to`, if within `near` of it, takes the finger's value. Returns the new values (the same array if nothing changed). */
export function sweepLine(ys, xs, movable, from, to, snap, near) {
  const out = ys.slice(); let changed = false;
  const put = (k, v) => { const s = snap(v); if (out[k] !== s) { out[k] = s; changed = true; } };
  const lo = Math.min(from[0], to[0]), hi = Math.max(from[0], to[0]);
  for (const k of movable) {
    if (xs[k] < lo - 1e-9 || xs[k] > hi + 1e-9) continue;
    put(k, hi - lo < 1e-9 ? to[1] : from[1] + ((to[1] - from[1]) * (xs[k] - from[0])) / (to[0] - from[0]));
  }
  let b = movable[0]; for (const k of movable) if (Math.abs(xs[k] - to[0]) < Math.abs(xs[b] - to[0])) b = k;
  if (Math.abs(xs[b] - to[0]) <= near + 1e-9) put(b, to[1]);
  return changed ? out : ys;
}

/** The scene points of a target graph (for showing the right answer): 'line' a polyline, 'steps' flat pieces with the
 *  jumps between them. */
export function targetPts(pieces, { kx = 1, ky = 1, oy = 0 } = {}) {
  const P = (t, v) => [r6(t * kx), r6(oy + v * ky)];
  const pts = [];
  for (const p of pieces) { pts.push(P(p.a, p.y0)); pts.push(P(p.b, p.y1)); }
  return pts.filter((q, k) => k === 0 || q[0] !== pts[k - 1][0] || q[1] !== pts[k - 1][1]);
}

// ------------------------------------------------------------------ the page part
const NS = 'http://www.w3.org/2000/svg', S = 34;
const svgEl = (tag, attrs = {}) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) if (v != null) e.setAttribute(k, v); return e; };
const P = (p) => [+(p[0] * S).toFixed(1), +(-p[1] * S).toFixed(1)];
const fmt = (v) => (v < 0 ? '−' : '') + String(Math.abs(r6(v)));

/** Draw a graph against time (see the top of the file). */
export function mountPlot(scene, spec, opts = {}) {
  const { ts, kx = 1, ky = 1, oy = 0, lo, hi, step, mode = 'line' } = spec;
  const steps = mode === 'steps', n = steps ? ts.length - 1 : ts.length;
  const xs = steps ? ts.slice(0, -1).map((t, k) => ((t + ts[k + 1]) / 2) * kx) : ts.map((t) => t * kx);
  const startOf = (k) => (Array.isArray(spec.start) ? spec.start[k] : spec.start ?? (lo <= 0 && hi >= 0 ? 0 : lo));
  const fixed = (k) => !!spec.fixFirst && !steps && k === 0;
  const snap = (v) => snapV(v, step, lo, hi);
  let ys = Array.from({ length: n }, (_, k) => (fixed(k) ? startOf(0) : null));
  let touched = false, locked = false, focusK = -1, last = null, finger = null;
  const g = scene.layers.input, keys = scene.layers.keys;
  const say = (t) => { if (opts.live) opts.live.textContent = t; };
  const sym = spec.sym || 'value', unit = spec.unit ? ' ' + spec.unit : '';
  const when = (k) => (steps ? `From ${fmt(ts[k])} s to ${fmt(ts[k + 1])} s` : `At ${fmt(ts[k])} s`);
  const words = (k) => `${when(k)}: ${sym} ${ys[k] == null ? 'not set' : '= ' + fmt(ys[k]) + unit}.`;
  const sy = (v) => oy + v * ky;
  const toV = (y) => (y - oy) / ky;

  function paint() {
    g.replaceChildren();
    if (steps) {
      ys.forEach((v, k) => {
        if (v == null) return;
        const a = P([ts[k] * kx, sy(v)]), b = P([ts[k + 1] * kx, sy(v)]);
        g.append(svgEl('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: 'ln plot me' }));
        const nb = ys[k + 1];
        if (nb != null && nb !== v) { const c = P([ts[k + 1] * kx, sy(nb)]); g.append(svgEl('line', { x1: b[0], y1: b[1], x2: c[0], y2: c[1], class: 'ln jump me' })); }
      });
    } else {
      for (let k = 0; k + 1 < n; k++) {
        if (ys[k] == null || ys[k + 1] == null) continue;
        const a = P([xs[k], sy(ys[k])]), b = P([xs[k + 1], sy(ys[k + 1])]);
        g.append(svgEl('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: 'ln plot me' }));
      }
    }
    xs.forEach((x, k) => {
      const v = ys[k] ?? startOf(k), [cx, cy] = P([x, sy(v)]);
      const cls = 'handle' + (ys[k] == null ? ' unset' : '') + (fixed(k) ? ' fixed' : '') + (k === focusK ? ' focus' : '') + (locked ? ' done' : '');
      g.append(svgEl('circle', { cx, cy, r: k === focusK ? 10 : 8, class: cls }));
    });
    stops.forEach((s, k) => { const p = P([xs[k], sy(ys[k] ?? startOf(k))]); s.setAttribute('cx', p[0]); s.setAttribute('cy', p[1]); });
  }
  function set(next) { ys = next; touched = true; paint(); opts.onChange?.(); }
  const movable = xs.map((_, k) => k).filter((k) => !fixed(k));
  const nearest = (x) => { let b = movable[0]; for (const k of movable) if (Math.abs(xs[k] - x) < Math.abs(xs[b] - x)) b = k; return b; };
  function fill(a, ya, b, yb) {
    const out = ys.slice(), l = Math.min(a, b), h = Math.max(a, b);
    for (let k = l; k <= h; k++) if (!fixed(k)) out[k] = snap(a === b ? yb : ya + ((yb - ya) * (k - a)) / (b - a));
    return out;
  }

  keys.replaceChildren();
  const stops = xs.map((x, k) => {
    const c = svgEl('circle', { r: 16, class: 'keystop', tabindex: fixed(k) ? null : '0', role: 'button',
      'aria-label': `${spec.aria || 'Graph dot'} ${k + 1} of ${n}, ${steps ? `from ${fmt(ts[k])} s to ${fmt(ts[k + 1])} s` : `at ${fmt(ts[k])} s`}${fixed(k) ? ' (given)' : ''}. Up and Down move it, Left and Right go to the next dot, Enter checks.` });
    c.addEventListener('focus', () => { focusK = k; paint(); });
    c.addEventListener('blur', () => { if (focusK === k) focusK = -1; paint(); });
    c.addEventListener('keydown', (ev) => onKey(ev, k));
    keys.append(c);
    return c;
  });
  function onKey(ev, k) {
    if (ev.key === 'Enter') { ev.preventDefault(); opts.onSubmit?.(); return; }
    if (locked) return;
    if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') {
      ev.preventDefault();
      const j = movable.indexOf(k) + (ev.key === 'ArrowLeft' ? -1 : 1);
      stops[movable[Math.max(0, Math.min(movable.length - 1, j))]].focus();
      return;
    }
    const d = { ArrowUp: 1, ArrowDown: -1, PageUp: 4, PageDown: -4 }[ev.key];
    if (!d || fixed(k)) return;
    ev.preventDefault();
    const next = ys.slice();
    next[k] = ys[k] == null ? snap(startOf(k)) : snap(ys[k] + d * step * (ev.shiftKey ? 4 : 1));
    set(next); say(words(k));
  }
  const pointerDrag = () => {
    const svg = scene.svg; let drag = null;
    svg.addEventListener('pointerdown', (ev) => {
      if (locked || ev.button > 0) return;
      drag = { id: ev.pointerId };
      try { svg.setPointerCapture(ev.pointerId); } catch { /* ignore */ }
      ev.preventDefault();
      const p = scene.fromEvent(ev), k = nearest(p[0]), v = snap(toV(p[1]));
      last = [k, v]; finger = [p[0], toV(p[1])];
      const next = ys.slice(); next[k] = v; set(next);
    });
    svg.addEventListener('pointermove', (ev) => {
      if (!drag || ev.pointerId !== drag.id) return;
      const p = scene.fromEvent(ev), k = nearest(p[0]), v = snap(toV(p[1]));
      if (!steps) {
        // line: each dot takes the height of the finger's path where it passes the dot's time (so a quick sweep is not
        // shifted later in time); a dot within 0.12 s of the finger follows it directly (moving one dot up or down)
        const to = [p[0], toV(p[1])], next = sweepLine(ys, xs, movable, finger, to, snap, 0.12 * kx);
        finger = to;
        if (next !== ys) set(next);
        return;
      }
      // steps: only the middle part of a time step sets its level, so the up-or-down stroke of a jump drawn at the
      // edge between two steps changes neither (a fast sweep still fills the steps it skipped)
      if (Math.abs(p[0] - xs[k]) > 0.3 * (ts[k + 1] - ts[k]) * kx) return;
      set(fill(last[0], last[1], k, v)); last = [k, v];
    });
    const end = (ev) => {
      if (!drag || ev.pointerId !== drag.id) return;
      drag = null;
      const unset = ys.filter((v) => v == null).length;
      say(unset ? `${unset} dot${unset === 1 ? '' : 's'} not set yet.` : `Graph drawn: ${ys.map(fmt).join(', ')}.`);
    };
    svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
  };
  pointerDrag();
  paint();
  return {
    value: () => (touched ? ys.slice() : null),
    lock() { locked = true; focusK = -1; paint(); stops.forEach((s) => s.setAttribute('tabindex', '-1')); },
    focus() { stops[movable[0]]?.focus(); },
  };
}
