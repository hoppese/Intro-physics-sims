// drills/engine/scene.js: draws a level's picture into an SVG. Levels describe pictures as plain lists of shapes in
// "math" coordinates (x to the right, y up, 1 = one grid square), so the level code never touches the page.
//
// Shapes: { t: 'grid' | 'axes' | 'arrow' | 'ray' | 'line' | 'curve' | 'trail' | 'arc' | 'circle' | 'poly' | 'label' | 'corner', ... } (see draw()).
// Labels use a tiny markup: {v:A} a vector (italic, arrow over it), {h:x} a unit vector (italic, hat over it: x̂, F̂),
// {i:A} italic, {s:x} italic subscript, {p:5} a power,
// other text plain. A stacked fraction is its own shape: { t: 'frac', at, top, bot, c }.

export const S = 34; // pixels per grid square in the SVG's own units
const NS = 'http://www.w3.org/2000/svg';
const px = ([x, y]) => [x * S, -y * S];
const f = (n) => Math.round(n * 10) / 10;
const f2 = (n) => Math.round(n * 100) / 100;
const el = (tag, attrs = {}) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) if (v != null) e.setAttribute(k, v); return e; };

/** The view after zooming by `k` (k > 1 shows less) about the math point `at`, kept inside `limit` and no closer than
 *  `maxIn` times the first view. Pure, so the tests can run it. Views are [x0, y0, x1, y1]. */
export function zoomedView(cur, home, limit, at, k, maxIn = 4) {
  const hw = home[2] - home[0], hh = home[3] - home[1], lw = limit[2] - limit[0];
  const w = Math.max(hw / maxIn, Math.min(lw, (cur[2] - cur[0]) / k)), h = w * hh / hw;
  const tx = (at[0] - cur[0]) / (cur[2] - cur[0]), ty = (at[1] - cur[1]) / (cur[3] - cur[1]);
  return clampView([at[0] - tx * w, at[1] - ty * h, at[0] - tx * w + w, at[1] - ty * h + h], limit);
}
/** A view slid back inside `limit` (its size unchanged; centered if it is bigger than the limit). */
export function clampView(v, limit) {
  const w = v[2] - v[0], h = v[3] - v[1];
  const x = w >= limit[2] - limit[0] ? (limit[0] + limit[2] - w) / 2 : Math.max(limit[0], Math.min(limit[2] - w, v[0]));
  const y = h >= limit[3] - limit[1] ? (limit[1] + limit[3] - h) / 2 : Math.max(limit[1], Math.min(limit[3] - h, v[1]));
  return [x, y, x + w, y + h];
}

/** opts.zoom: a bigger view the student may zoom out to and slide around in (the wheel, a pinch, a drag, or the
 *  scene's zoomBy / resetView, which the page's + and - buttons call). A press that turned into a drag or a pinch is
 *  reported by wasGesture(), so an input that takes taps can ignore it. */
export function makeScene(svg, view, opts = {}) {
  let cur = view.slice();
  const show = () => svg.setAttribute('viewBox', `${f(cur[0] * S)} ${f(-cur[3] * S)} ${f((cur[2] - cur[0]) * S)} ${f((cur[3] - cur[1]) * S)}`);
  show();
  svg.replaceChildren();
  const layers = {};
  for (const name of ['base', 'reveal', 'input', 'keys']) svg.append(layers[name] = el('g', { class: 'ly-' + name }));
  const limit = opts.zoom || null;
  let gesture = false;
  const api = {};
  const hooks = {};
  if (limit) {
    const fromXY = (x, y) => { const pt = svg.createSVGPoint(); pt.x = x; pt.y = y; const m = svg.getScreenCTM(); if (!m) return [0, 0]; const p = pt.matrixTransform(m.inverse()); return [p.x / S, -p.y / S]; };
    const set = (v) => { cur = v; show(); opts.onView?.(cur); };
    api.zoomBy = (k, at = [(cur[0] + cur[2]) / 2, (cur[1] + cur[3]) / 2]) => set(zoomedView(cur, view, limit, at, k));
    api.resetView = () => set(view.slice());
    api.viewNow = () => cur.slice();
    svg.addEventListener('wheel', (ev) => { ev.preventDefault(); api.zoomBy(Math.exp(-ev.deltaY * (ev.ctrlKey ? 0.012 : 0.0022)), fromXY(ev.clientX, ev.clientY)); }, { passive: false });
    const ptrs = new Map(); let grab = null, pinch = null;
    // hooks.claim(point): an input may take a press for itself (dragging its own marker); the sky then does not slide
    svg.addEventListener('pointerdown', (ev) => {
      if (ev.button > 0) return;
      ptrs.set(ev.pointerId, [ev.clientX, ev.clientY]);
      if (ptrs.size === 1) { gesture = false; const at = fromXY(ev.clientX, ev.clientY); grab = hooks.claim?.(at) ? null : { x: ev.clientX, y: ev.clientY, at, on: false }; pinch = null; }
      else if (ptrs.size === 2) { gesture = true; grab = null; const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1 }; }
      try { svg.setPointerCapture(ev.pointerId); } catch { /* ignore */ }
    }, true);
    svg.addEventListener('pointermove', (ev) => {
      if (!ptrs.has(ev.pointerId)) return;
      ptrs.set(ev.pointerId, [ev.clientX, ev.clientY]);
      if (pinch && ptrs.size === 2) {
        const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
        api.zoomBy(d / pinch.d, fromXY((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)); pinch.d = d;
      } else if (grab) {
        if (!grab.on && Math.hypot(ev.clientX - grab.x, ev.clientY - grab.y) > 7) { grab.on = true; gesture = true; svg.classList.add('panning'); }
        if (grab.on) { const p = fromXY(ev.clientX, ev.clientY); set(clampView([cur[0] + grab.at[0] - p[0], cur[1] + grab.at[1] - p[1], cur[2] + grab.at[0] - p[0], cur[3] + grab.at[1] - p[1]], limit)); }
      }
    }, true);
    const up = (ev) => { ptrs.delete(ev.pointerId); if (ptrs.size < 2) pinch = null; if (!ptrs.size) { grab = null; svg.classList.remove('panning'); } };
    svg.addEventListener('pointerup', up, true); svg.addEventListener('pointercancel', up, true);
  }
  return {
    svg, layers, ...api, hooks, zoomable: !!limit, wasGesture: () => gesture,
    /** pointer event -> math coordinates */
    fromEvent(ev) {
      const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
      const m = svg.getScreenCTM(); if (!m) return [0, 0];
      const p = pt.matrixTransform(m.inverse());
      return [p.x / S, -p.y / S];
    },
    draw(shapes, layer = 'base') { const g = layers[layer]; for (const s of shapes) draw(g, s); if (!limit) keepIn(g, svg); fixVectors(g); },
    clear(layer) { layers[layer].replaceChildren(); },
  };
}

/** One arrow as SVG: a shaft and a solid head (no markers, so the head always matches the color). */
export function arrowEl(from, to, cls, width = 3) {
  const [ax, ay] = px(from), [bx, by] = px(to);
  const L = Math.hypot(bx - ax, by - ay), g = el('g', { class: 'arrow ' + (cls || '') });
  if (L < 1) return g;
  const ux = (bx - ax) / L, uy = (by - ay) / L, hl = Math.min(14 + width, L * 0.6), hw = 5.5 + width;
  const sx = bx - ux * hl * 0.85, sy = by - uy * hl * 0.85;
  g.append(el('line', { x1: f(ax), y1: f(ay), x2: f(sx), y2: f(sy), 'stroke-width': width }));
  g.append(el('polygon', { points: [[bx, by], [bx - ux * hl - uy * hw, by - uy * hl + ux * hw], [bx - ux * hl + uy * hw, by - uy * hl - ux * hw]].map((p) => p.map(f).join(',')).join(' ') }));
  return g;
}

/** One light ray as SVG: a line with a small arrowhead part-way along it (at fraction `head` of its length; null for
 *  none), so the way the light goes shows without a big head at the end. */
export function rayEl(from, to, cls, head = 0.5, dash = false) {
  const [ax, ay] = px(from), [bx, by] = px(to);
  const L = Math.hypot(bx - ax, by - ay), g = el('g', { class: 'ray ' + (cls || '') });
  g.append(el('line', { x1: f(ax), y1: f(ay), x2: f(bx), y2: f(by), 'stroke-dasharray': dash ? '7 5' : null }));
  if (head != null && L > 30) {
    const ux = (bx - ax) / L, uy = (by - ay) / L, tx = ax + ux * (L * head + 6), ty = ay + uy * (L * head + 6);
    g.append(el('polygon', { points: [[tx, ty], [tx - ux * 12 - uy * 5.5, ty - uy * 12 + ux * 5.5], [tx - ux * 12 + uy * 5.5, ty - uy * 12 - ux * 5.5]].map((p) => p.map(f).join(',')).join(' ') }));
  }
  return g;
}

/** A label with the tiny markup, centerd (or anchored) at a math point. */
export function labelEl(at, text, cls = '', anchor = 'middle') {
  const [x, y] = px(at);
  const t = el('text', { x: f(x), y: f(y + 5), class: 'lbl ' + cls, 'text-anchor': anchor });
  const vecs = [], hats = []; let idx = 0, sub = 0;
  for (const m of String(text).matchAll(/\{(v|h|i|s|p):([^}]*)\}|([^{]+)/g)) {
    const [, kind, inner, plain] = m;
    const sp = el('tspan');
    if (plain != null) { sp.textContent = plain; } else { sp.textContent = inner; if (kind !== 's' && kind !== 'p') sp.setAttribute('font-style', 'italic'); }
    if (kind === 's') { sp.setAttribute('font-style', 'italic'); sp.setAttribute('dy', '5'); sp.setAttribute('font-size', '0.75em'); sub = 5; }
    else if (kind === 'p') { sp.setAttribute('dy', '-7'); sp.setAttribute('font-size', '0.72em'); sub = -7; } // a power: 10{p:5}
    else if (sub) { sp.setAttribute('dy', String(-sub)); sub = 0; }
    if (kind === 'v') vecs.push(idx);
    if (kind === 'h') hats.push(idx);
    idx += (plain ?? inner).length;
    t.append(sp);
  }
  if (vecs.length) t.dataset.vecs = vecs.join(',');
  if (hats.length) t.dataset.hats = hats.join(',');
  // a label naming a vector is italic and not bold (arrow, never bold: Seth's rule); the arrow or hat is drawn above it
  if (vecs.length || hats.length) t.style.fontWeight = '400';
  return t;
}

/** How far a label from a to b must slide to lie inside lo to hi (0 when it does already, or cannot). Pure. */
export function slideIn(a, b, lo, hi) { return b - a > hi - lo ? 0 : a < lo ? lo - a : b > hi ? hi - b : 0; }
/** Labels that would be cut off at the edge of the picture slide back inside it (a long value beside an arrow near the edge). */
function keepIn(g, svg) {
  const m = svg.getScreenCTM && svg.getScreenCTM(), r = svg.getBoundingClientRect(); if (!m || !m.a || !r.width) return;
  const lo = (r.left - m.e) / m.a, hi = (r.right - m.e) / m.a, top = (r.top - m.f) / m.d, bot = (r.bottom - m.f) / m.d; // what the frame really shows: often wider than the view
  for (const t of g.querySelectorAll('text.lbl')) {
    if (!t.isConnected || !t.getBBox || t.dataset.in) continue;
    let b; try { b = t.getBBox(); } catch { continue; }
    if (!b.width) continue;
    t.dataset.in = '1';
    const dx = slideIn(b.x, b.x + b.width, lo + 3, hi - 3), dy = slideIn(b.y, b.y + b.height, top + 1, bot - 1);
    if (dx) t.setAttribute('x', f(+t.getAttribute('x') + dx)); if (dy) t.setAttribute('y', f(+t.getAttribute('y') + dy));
  }
}

// Arrows over vector letters need the letters' real positions, so they are added once the text is on the page.
// A picture drawn while its step is still closed has no size, so its letters cannot be measured: the arrows and hats are put
// on as soon as it shows (without this the first picture of a streak could keep a vector's letter with no arrow).
const laidOut = (t) => { try { return t.getExtentOfChar(0).width > 0; } catch { return false; } };
const waiting = new WeakSet();
function later(t) {
  const svg = t.ownerSVGElement;
  if (!svg || waiting.has(svg) || typeof ResizeObserver === 'undefined') return;
  waiting.add(svg);
  const ro = new ResizeObserver(() => { if (!svg.getBoundingClientRect().width) return; ro.disconnect(); waiting.delete(svg); fixVectors(svg); });
  ro.observe(svg);
}
export function fixVectors(g) {
  for (const t of g.querySelectorAll('text[data-vecs]')) {
    if (!t.isConnected || !t.getExtentOfChar) continue;
    if (!laidOut(t)) { later(t); continue; }
    for (const i of t.dataset.vecs.split(',').map(Number)) {
      let b; try { b = t.getExtentOfChar(i); } catch { continue; }
      const grow = Math.max(0, 9 - b.width) / 2; // narrow letters such as f still get a readable arrow
      const x0 = b.x + 1.5 - grow, x1 = b.x + b.width + 1.5 + grow, y = b.y + 1;
      const a = el('path', { d: `M${f(x0)} ${f(y)}H${f(x1)}M${f(x1 - 4)} ${f(y - 3)}L${f(x1)} ${f(y)}L${f(x1 - 4)} ${f(y + 3)}`, class: 'vecbar ' + (t.getAttribute('class') || '') });
      t.after(a);
    }
    delete t.dataset.vecs;
  }
  for (const t of g.querySelectorAll('text[data-hats]')) {
    if (!t.isConnected || !t.getExtentOfChar) continue;
    if (!laidOut(t)) { later(t); continue; }
    for (const i of t.dataset.hats.split(',').map(Number)) {
      let b; try { b = t.getExtentOfChar(i); } catch { continue; }
      const low = /[acemnorsuvwxyz]/.test(t.textContent[i] || '');
      const mid = b.x + b.width / 2 + 1.2, y = b.y + (low ? 2 : 1);
      const a = el('path', { d: `M${f(mid - 4)} ${f(y + 1)}L${f(mid)} ${f(y - 3)}L${f(mid + 4)} ${f(y + 1)}`, class: 'vecbar ' + (t.getAttribute('class') || '') });
      t.after(a);
    }
    delete t.dataset.hats;
  }
}

const pt = (p) => px(p).map(f).join(',');
const dirv = (a) => [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)];
const add = (p, v, k = 1) => [p[0] + v[0] * k, p[1] + v[1] * k];

function draw(g, s) {
  switch (s.t) {
    case 'grid': {
      const gg = el('g', { class: 'grid' });
      for (let x = Math.ceil(s.x0); x <= s.x1; x++) gg.append(el('line', { x1: x * S, y1: -s.y0 * S, x2: x * S, y2: -s.y1 * S }));
      for (let y = Math.ceil(s.y0); y <= s.y1; y++) gg.append(el('line', { x1: s.x0 * S, y1: -y * S, x2: s.x1 * S, y2: -y * S }));
      g.append(gg); break;
    }
    case 'axes': {
      // axes through `at`, turned by `angle`; `len` is how far each half reaches; names label the + ends (and − ends if `both`)
      const at = s.at || [0, 0], a = s.angle || 0, L = s.len || 6, names = s.names || ['x', 'y'];
      const gg = el('g', { class: 'axes ' + (s.c || '') });
      [0, 90].forEach((off, k) => {
        const u = dirv(a + off);
        const hiPos = s.hi === '+' + names[k], hiNeg = s.hi === '−' + names[k];
        gg.append(el('line', { x1: px(add(at, u, -L))[0], y1: px(add(at, u, -L))[1], x2: px(at)[0], y2: px(at)[1], class: hiNeg ? 'hi' : s.dashNeg ? 'neg' : '' }));
        gg.append(arrowEl(at, add(at, u, L), hiPos ? 'axis hi' : 'axis', hiPos ? 2.6 : 1.6));
        gg.append(labelEl(add(at, u, L + 0.55), s.plus ? `+{i:${names[k]}}` : `{i:${names[k]}}`, hiPos ? 'axl hi' : 'axl'));
        if (s.both) gg.append(labelEl(add(at, u, -L - 0.55), `−{i:${names[k]}}`, hiNeg ? 'axl hi' : 'axl'));
      });
      g.append(gg); break;
    }
    case 'arrow': {
      const a = arrowEl(s.from, s.to, s.c, s.w || 3);
      if (s.dash) a.querySelector('line')?.setAttribute('stroke-dasharray', '6 5');
      g.append(a);
      if (s.label) {
        const d = [s.to[0] - s.from[0], s.to[1] - s.from[1]], L = Math.hypot(...d) || 1;
        const side = s.side ?? 1, off = s.off ?? 0.6;
        const n = [(-d[1] / L) * side, (d[0] / L) * side];
        const base = s.lpos === 'tip' ? add(s.to, d, 0.45 / L) : add(s.from, d, s.lpos ?? 0.55);
        g.append(labelEl(add(base, n, s.lpos === 'tip' ? 0 : off), s.label, s.c, s.anchor));
      }
      break;
    }
    case 'ray': g.append(rayEl(s.from, s.to, s.c, s.head === undefined ? 0.5 : s.head, s.dash)); break;
    case 'line': g.append(el('line', { x1: px(s.from)[0], y1: px(s.from)[1], x2: px(s.to)[0], y2: px(s.to)[1], class: 'ln ' + (s.c || ''), 'stroke-dasharray': s.dash ? '5 4' : null })); break;
    case 'arc': {
      // from angle a0 to a1 (degrees, counterclockwise from +x) at radius r; head: arrowhead at the a1 end
      const at = s.at || [0, 0], p0 = add(at, dirv(s.a0), s.r), p1 = add(at, dirv(s.a1), s.r);
      const sweep = s.a1 > s.a0 ? 0 : 1, big = Math.abs(s.a1 - s.a0) > 180 ? 1 : 0;
      const [x0, y0] = px(p0), [x1, y1] = px(p1);
      const gg = el('g', { class: 'arc ' + (s.c || '') });
      gg.append(el('path', { d: `M${f(x0)} ${f(y0)}A${f(s.r * S)} ${f(s.r * S)} 0 ${big} ${sweep} ${f(x1)} ${f(y1)}` }));
      if (s.head) {
        const sgn = s.a1 > s.a0 ? 1 : -1, tang = dirv(s.a1 + 90 * sgn), tip = add(p1, tang, 0.12);
        gg.append(arrowEl(add(tip, tang, -0.55), tip, 'archead', 2.2));
      }
      if (s.label) gg.append(labelEl(add(at, dirv((s.a0 + s.a1) / 2), s.r + (s.lr ?? 0.55)), s.label, s.c));
      g.append(gg); break;
    }
    case 'trail': {
      // something moving along a path and leaving its trail: the line is drawn on as a dot runs along it, over `dur`
      // seconds, then it rests and plays again (so the motion is seen, not only said). Where the page cannot animate,
      // or the reader has asked for less motion, the whole trail is simply drawn with the dot on its later end.
      const path = el('path', { d: 'M' + s.pts.map(pt).join(' L'), class: 'ln trail ' + (s.c || '') });
      const last = px(s.pts[s.pts.length - 1]);
      const dot = el('circle', { cx: f(last[0]), cy: f(last[1]), r: f((s.r || 0.09) * S), class: 'shape trailhead ' + (s.c || '') });
      g.append(path, dot);
      const still = typeof path.getTotalLength !== 'function' || typeof requestAnimationFrame !== 'function'
        || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
      if (!still) {
        const len = path.getTotalLength(), dur = (s.dur || 5) * 1000, rest = 1400;
        path.style.strokeDasharray = len;
        let t0 = null;
        const step = (now) => {
          if (!path.isConnected) return;
          if (t0 == null) t0 = now;
          const k = Math.min(1, ((now - t0) % (dur + rest)) / dur);
          path.style.strokeDashoffset = len * (1 - k);
          const at = path.getPointAtLength(len * k); dot.setAttribute('cx', at.x); dot.setAttribute('cy', at.y);
          requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }
      break;
    }
    case 'curve': g.append(el('polyline', { points: s.pts.map(pt).join(' '), class: 'ln ' + (s.c || ''), 'stroke-dasharray': s.dash ? '5 4' : null })); break;
    case 'circle': g.append(el('circle', { cx: px(s.at)[0], cy: px(s.at)[1], r: f(s.r * S), class: 'shape ' + (s.c || ''), 'stroke-dasharray': s.dash ? '6 6' : null, style: s.fill ? 'fill:' + s.fill : null })); break;
    case 'star': {
      // a star as the planetarium draws it: a soft disc, white at the very center, the star's color around it, fading
      // to nothing at 1/0.34 of the core radius r. One gradient for each color step, made once in the picture.
      const svg = g.ownerSVGElement, id = 'stargrad-' + s.bin;
      if (svg && !svg.querySelector('#' + id)) {
        let defs = svg.querySelector('defs'); if (!defs) svg.prepend(defs = el('defs'));
        const gr = el('radialGradient', { id });
        for (const [o, col, a] of [[0, '#fff', 1], [0.16, s.fill, 0.98], [0.3, s.fill, 0.55], [0.55, s.fill, 0.12], [1, s.fill, 0]]) gr.append(el('stop', { offset: o, 'stop-color': col, 'stop-opacity': a }));
        defs.append(gr);
      }
      g.append(el('circle', { cx: px(s.at)[0], cy: px(s.at)[1], r: f2((s.r / 0.34) * S), class: 'shape ' + (s.c || ''), style: `fill:url(#${id})`, opacity: s.o < 1 ? s.o : null })); // (style: the sheet's .shape fill would beat an attribute)
      break;
    }
    case 'box': g.append(el('rect', { x: px([s.box[0], s.box[3]])[0], y: px([s.box[0], s.box[3]])[1], width: f((s.box[2] - s.box[0]) * S), height: f((s.box[3] - s.box[1]) * S), rx: 10, class: 'shape ' + (s.c || ''), 'stroke-dasharray': s.dash ? '7 7' : null })); break;
    case 'poly': g.append(el('polygon', { points: s.pts.map(pt).join(' '), class: 'shape ' + (s.c || '') })); break;
    case 'label': g.append(labelEl(s.at, s.s, s.c, s.anchor)); break;
    case 'frac': {
      // a stacked fraction centered on `at`: top over bot with a bar between (never a slash)
      const gg = el('g', { class: 'fracl ' + (s.c || '') }), w = Math.max(String(s.top).replace(/\{p:[^}]*\}/g, '0').length, String(s.bot).replace(/\{p:[^}]*\}/g, '0').length) * 0.24 + 0.1;
      gg.append(labelEl([s.at[0], s.at[1] + 0.3], s.top, s.c), el('line', { x1: px([s.at[0] - w / 2, 0])[0], x2: px([s.at[0] + w / 2, 0])[0], y1: px(s.at)[1], y2: px(s.at)[1], class: 'fbar' }), labelEl([s.at[0], s.at[1] - 0.36], s.bot, s.c));
      g.append(gg); break;
    }
    case 'corner': {
      // a small square marking a right angle at `at`, between directions u and v (degrees)
      const k = s.size || 0.45, a = add(s.at, dirv(s.u), k), b = add(a, dirv(s.v), k), c = add(s.at, dirv(s.v), k);
      g.append(el('polyline', { points: [a, b, c].map(pt).join(' '), class: 'ln corner ' + (s.c || '') })); break;
    }
    default: break;
  }
}
