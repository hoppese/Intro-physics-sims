// drills/engine/bars.js: input `bars`, "drag each bar to its height" (energy bar charts, the new-versus-old bar of a
// proportion). Drawn in the question's SVG scene, like the inputs in shape.js.
//
// spec: { bars: [{ id, x (center), w (width), name (for screen readers), start (value; default 0) }],
//         lo, hi (the range of values), step (the snap, in values), ky (scene units per value), oy (the scene height of
//         the value 0; default 0), unit (words after a value, for screen readers and the number above the bar: ' J'),
//         show (true: the bar's value is written above it while it is moved), fmt(v) (optional: how a value is written),
//         aria }
// value(): { id: value } for every bar, or null until one has been moved (a bar left where it starts still counts once
// another has been moved, so a right answer of 0 needs no touch).
// Mouse or finger: press anywhere in a bar's column (half way to the next bar, the full height of the chart) and drag up
// or down; the bar's top follows the finger. Keyboard: Tab to a bar; Up and Down change it (Shift: 4 steps); Left and
// Right go to the next bar; Enter checks. The pure helpers at the top touch no page (tested in Node).

const r6 = (n) => Math.round(n * 1e6) / 1e6;
/** A value snapped to the step and kept inside lo..hi. */
export const snapBar = (v, step, lo, hi) => r6(Math.max(lo, Math.min(hi, Math.round(v / step) * step)));
/** The bar whose column holds scene x (the nearest center), or -1 when x is beyond the outer bars by more than half a gap. */
export function barAt(bars, x) {
  if (!bars.length) return -1;
  let b = 0;
  for (let k = 1; k < bars.length; k++) if (Math.abs(bars[k].x - x) < Math.abs(bars[b].x - x)) b = k;
  const gap = bars.length > 1 ? Math.min(...bars.slice(1).map((s, k) => Math.abs(s.x - bars[k].x))) : (bars[0].w || 1) * 2;
  return Math.abs(bars[b].x - x) <= gap / 2 + 1e-9 ? b : -1;
}

const NS = 'http://www.w3.org/2000/svg', S = 34;
const svgEl = (tag, attrs = {}) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) if (v != null) e.setAttribute(k, v); return e; };
const P = (p) => [+(p[0] * S).toFixed(1), +(-p[1] * S).toFixed(1)];

export function mountBars(scene, spec, opts = {}) {
  const { bars, lo, hi, step, ky } = spec, oy = spec.oy || 0, n = bars.length;
  const snap = (v) => snapBar(v, step, lo, hi);
  const vals = bars.map((b) => snap(b.start ?? 0));
  const fmt = spec.fmt || ((v) => String(+v.toFixed(6)).replace('-', '−'));
  let touched = false, locked = false, focusK = -1, dragK = -1;
  const g = scene.layers.input, keys = scene.layers.keys, svg = scene.svg;
  const say = (t) => { if (opts.live) opts.live.textContent = t; };
  const words = (k) => `${bars[k].name || 'Bar ' + (k + 1)}: ${fmt(vals[k])}${spec.unit || ''}.`;
  const top = (k) => oy + vals[k] * ky;

  function paint() {
    g.replaceChildren();
    bars.forEach((b, k) => {
      const w = b.w || 1, y = top(k), x0 = b.x - w / 2;
      const [px0, py0] = P([x0, Math.max(y, oy)]), h = Math.abs(y - oy) * S;
      const cls = 'ubar' + (k === focusK || k === dragK ? ' focus' : '') + (locked ? ' done' : '');
      if (h > 0.5) g.append(svgEl('rect', { x: px0, y: py0, width: +(w * S).toFixed(1), height: +h.toFixed(1), class: cls }));
      // the handle: a thick line across the top with a grip, always there (also at 0) so the bar can be grabbed
      const [hx0, hy] = P([x0 - 0.08, y]), [hx1] = P([x0 + w + 0.08, y]);
      g.append(svgEl('line', { x1: hx0, y1: hy, x2: hx1, y2: hy, class: 'ubartop' + (k === focusK ? ' focus' : '') + (locked ? ' done' : '') }));
      if (!locked) { const [gx] = P([b.x, y]); g.append(svgEl('path', { d: `M${gx - 7} ${hy - 4}H${gx + 7}M${gx - 7} ${hy + 4}H${gx + 7}`, class: 'ubargrip' })); }
      if (spec.show && touched) {
        const ty = vals[k] >= 0 ? y + 0.45 : y - 0.75, [tx, tyy] = P([b.x, ty]);
        const t = svgEl('text', { x: tx, y: tyy + 5, class: 'lbl ubarval', 'text-anchor': 'middle' }); t.textContent = fmt(vals[k]);
        g.append(t);
      }
      if (stops[k]) { moveStop(stops[k], [b.x, y]); valueOf(stops[k], k); }
    });
  }
  const moveStop = (s, at) => { s.setAttribute('cx', P(at)[0]); s.setAttribute('cy', P(at)[1]); };
  // the slider's value, which a screen reader says when it changes
  function valueOf(s, k) { s.setAttribute('aria-valuenow', String(vals[k])); s.setAttribute('aria-valuetext', `${fmt(vals[k])}${spec.unit || ''}`); }
  function set(k, v) { vals[k] = snap(v); touched = true; paint(); opts.onChange?.(); }

  keys.replaceChildren();
  const stops = bars.map((b, k) => {
    const s = svgEl('circle', { r: 16, class: 'keystop', tabindex: '0', role: 'slider', 'aria-valuemin': lo, 'aria-valuemax': hi, 'aria-valuenow': vals[k], 'aria-orientation': 'vertical', 'aria-label': `${b.name || 'Bar ' + (k + 1)}. Up and Down change it, Left and Right go to the next bar, Enter checks.` });
    s.addEventListener('focus', () => { focusK = k; paint(); });
    s.addEventListener('blur', () => { if (focusK === k) focusK = -1; paint(); });
    s.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') { ev.preventDefault(); opts.onSubmit?.(); return; }
      if (locked) return;
      if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') { ev.preventDefault(); stops[Math.max(0, Math.min(n - 1, k + (ev.key === 'ArrowLeft' ? -1 : 1)))].focus(); return; }
      const d = { ArrowUp: 1, ArrowDown: -1, PageUp: 4, PageDown: -4 }[ev.key];
      if (!d) return;
      ev.preventDefault();
      set(k, vals[k] + d * step * (ev.shiftKey ? 4 : 1));
    });
    keys.append(s);
    return s;
  });

  let drag = null;
  svg.addEventListener('pointerdown', (ev) => {
    if (locked || ev.button > 0) return;
    const p = scene.fromEvent(ev), k = barAt(bars, p[0]);
    if (k < 0) return;
    drag = { id: ev.pointerId }; dragK = k;
    try { svg.setPointerCapture(ev.pointerId); } catch { /* ignore */ }
    ev.preventDefault();
    set(k, (p[1] - oy) / ky);
  });
  svg.addEventListener('pointermove', (ev) => { if (drag && ev.pointerId === drag.id) set(dragK, (scene.fromEvent(ev)[1] - oy) / ky); });
  const end = (ev) => { if (drag && ev.pointerId === drag.id) { drag = null; const k = dragK; dragK = -1; paint(); say(words(k)); } };
  svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);

  paint();
  return {
    value: () => (touched ? Object.fromEntries(bars.map((b, k) => [b.id, vals[k]])) : null),
    lock() { locked = true; focusK = -1; paint(); stops.forEach((s) => s.setAttribute('tabindex', '-1')); },
    focus() { stops[0]?.focus(); },
  };
}
