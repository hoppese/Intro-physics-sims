// drills/engine/arrow.js: the "draw an arrow" answer. The student drags from a marked dot; the arrow follows the finger
// or mouse. Directions snap to 5° steps. Each answer arrow is a "slot":
//   { id, at: [x, y] start point, name: label markup,
//     axis: degrees (optional: the arrow must lie along this line, either way; its signed length is what counts),
//     step: length snap in grid squares (optional; without it only the direction counts and the length is free),
//     maxLen, keyLen: the length a keyboard-made arrow starts at,
//     grid: optional snap for the TIP: its x and y each snap to this many grid squares, so the arrow can end on any
//           grid point (for "draw the vector with these components"); maxLen then limits each component }
// value() gives { id: null | { x, y, len, dir, along } } with x, y the arrow's components, dir in degrees (0 = +x,
// counterclockwise) and along = signed length along the slot's axis.
// Keyboard: Tab to an arrow's dot; arrow keys make it / turn it / change its length; Delete removes it; Enter checks.
// opts.exclusive: only one slot may hold an arrow (drawing one removes the others), for "which object does it act on?".
import { arrowEl, labelEl, fixVectors } from './scene.js';
import { dirOf, norm360, angleDiff, rad } from './rand.js';

export const DIR_STEP = 5;

/** Snap a drag (dx, dy) for one slot. Returns null when the drag is too short to count. Pure: tested in Node. */
export function snap(slot, dx, dy) {
  const max = slot.maxLen || 9;
  if (slot.grid) {
    const g = slot.grid, cl = (n) => Math.max(-max, Math.min(max, Math.round(n / g) * g));
    const x = cl(dx), y = cl(dy);
    if (Math.abs(x) < g / 2 && Math.abs(y) < g / 2) return null;
    return fromXY(x, y);
  }
  if (slot.axis != null) {
    const u = [Math.cos(rad(slot.axis)), Math.sin(rad(slot.axis))], step = slot.step || 0.5;
    let along = Math.round((dx * u[0] + dy * u[1]) / step) * step;
    along = Math.max(-max, Math.min(max, along));
    if (Math.abs(along) < step / 2) return null;
    return fromAlong(slot, along);
  }
  const L = Math.hypot(dx, dy);
  if (L < 0.35) return null;
  const dir = norm360(Math.round(dirOf(dx, dy) / DIR_STEP) * DIR_STEP);
  let len = Math.min(max, Math.max(slot.minLen || 1, L));
  if (slot.step) len = Math.max(slot.step, Math.round(len / slot.step) * slot.step);
  return fromDir(dir, len);
}
const r6 = (n) => Math.round(n * 1e6) / 1e6;
function fromAlong(slot, along) {
  const u = [Math.cos(rad(slot.axis)), Math.sin(rad(slot.axis))];
  return { x: r6(u[0] * along), y: r6(u[1] * along), len: r6(Math.abs(along)), dir: norm360(along >= 0 ? slot.axis : slot.axis + 180), along: r6(along) };
}
const fromXY = (x, y) => { const len = r6(Math.hypot(x, y)); return { x: r6(x), y: r6(y), len, dir: dirOf(x, y), along: len }; };
const fromDir = (dir, len) => ({ x: r6(Math.cos(rad(dir)) * len), y: r6(Math.sin(rad(dir)) * len), len: r6(len), dir, along: r6(len) });

/** Which slot a drag from a shared start point belongs to: the one whose line is closest to the drag's direction. */
export function chooseSlot(slots, dx, dy) {
  if (slots.length === 1) return slots[0];
  const d = dirOf(dx, dy);
  let best = slots[0], bd = 999;
  for (const s of slots) { const a = s.axis == null ? 0 : Math.min(angleDiff(d, s.axis), angleDiff(d, s.axis + 180)); if (a < bd) { bd = a; best = s; } }
  return best;
}

/** Put the answer arrows on a scene. opts: { onChange(), onSubmit(), describe(slot, v) -> words for screen readers } */
export function mountArrows(scene, slots, opts = {}) {
  const vals = Object.fromEntries(slots.map((s) => [s.id, null]));
  let locked = false, drag = null, focusId = null;
  const svg = scene.svg, g = scene.layers.input, keys = scene.layers.keys;
  const live = opts.live;

  function paint() {
    g.replaceChildren();
    const starts = new Map();
    for (const s of slots) starts.set(s.at.join(','), s.at);
    for (const s of slots) {
      const v = vals[s.id];
      if (!v) continue;
      const tip = [s.at[0] + v.x, s.at[1] + v.y];
      const a = arrowEl(s.at, tip, 'me' + (focusId === s.id ? ' focus' : ''), 3.4);
      g.append(a);
      if (s.name) {
        const L = v.len || 1, ux = v.x / L, uy = v.y / L;
        g.append(labelEl([tip[0] + ux * 0.55 + (s.lx || 0), tip[1] + uy * 0.55 + (s.ly || 0)], s.name, 'me'));
      }
    }
    fixVectors(g); // arrows over vector letters in answer labels such as {v:n}
    for (const at of starts.values()) {
      const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      c.setAttribute('cx', at[0] * 34); c.setAttribute('cy', -at[1] * 34); c.setAttribute('r', 7); c.setAttribute('class', 'start' + (locked ? ' done' : ''));
      g.append(c);
    }
  }

  // one keyboard stop per slot (an invisible ring around its start dot)
  keys.replaceChildren();
  for (const s of slots) {
    const k = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    k.setAttribute('cx', s.at[0] * 34); k.setAttribute('cy', -s.at[1] * 34); k.setAttribute('r', 13);
    k.setAttribute('class', 'keystop'); k.setAttribute('tabindex', '0'); k.setAttribute('role', 'button');
    k.setAttribute('aria-label', (s.aria || 'Answer arrow') + '. Use the arrow keys to draw it, Enter to check.');
    k.addEventListener('focus', () => { focusId = s.id; paint(); });
    k.addEventListener('blur', () => { if (focusId === s.id) focusId = null; paint(); });
    k.addEventListener('keydown', (ev) => onKey(ev, s));
    keys.append(k);
  }

  function set(s, v) {
    vals[s.id] = v;
    if (v && opts.exclusive) for (const o of slots) if (o !== s) vals[o.id] = null;
    paint(); opts.onChange?.();
    if (live) live.textContent = opts.describe ? opts.describe(s, v) : '';
  }

  function onKey(ev, s) {
    if (ev.key === 'Enter') { ev.preventDefault(); opts.onSubmit?.(); return; }
    if (locked) return;
    const v = vals[s.id], big = ev.shiftKey;
    if (ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); set(s, null); return; }
    const k = { ArrowRight: 0, ArrowUp: 90, ArrowLeft: 180, ArrowDown: 270 }[ev.key];
    if (k == null) return;
    ev.preventDefault();
    if (s.grid) {
      // the tip moves one grid step at a time; a new arrow starts one step out
      const g = s.grid * (big ? 2 : 1), max = s.maxLen || 9, [ux, uy] = { 0: [1, 0], 90: [0, 1], 180: [-1, 0], 270: [0, -1] }[k];
      const x = Math.max(-max, Math.min(max, (v ? v.x : 0) + ux * g)), y = Math.max(-max, Math.min(max, (v ? v.y : 0) + uy * g));
      set(s, Math.abs(x) < s.grid / 2 && Math.abs(y) < s.grid / 2 ? null : fromXY(x, y));
      return;
    }
    if (s.axis != null) {
      const step = s.step || 0.5, plus = ev.key === 'ArrowRight' || ev.key === 'ArrowUp';
      const along = (v ? v.along : 0) + (plus ? 1 : -1) * step * (big ? 5 : 1);
      set(s, Math.abs(along) < step / 2 ? null : fromAlong(s, Math.max(-(s.maxLen || 9), Math.min(s.maxLen || 9, along))));
      return;
    }
    if (!v) { set(s, fromDir(k, s.keyLen || 3)); return; }
    if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') {
      const turn = (ev.key === 'ArrowLeft' ? 1 : -1) * DIR_STEP * (big ? 3 : 1);
      set(s, fromDir(norm360(v.dir + turn), v.len));
    } else if (s.step) {
      const len = Math.max(s.step, Math.min(s.maxLen || 9, v.len + (ev.key === 'ArrowUp' ? 1 : -1) * s.step * (big ? 5 : 1)));
      set(s, fromDir(v.dir, len));
    }
  }

  svg.addEventListener('pointerdown', (ev) => {
    if (locked || ev.button > 0) return;
    const p = scene.fromEvent(ev);
    // grab an existing arrow by its tip, or start a new one from the nearest start dot
    let grab = null;
    for (const s of slots) { const v = vals[s.id]; if (v && Math.hypot(p[0] - s.at[0] - v.x, p[1] - s.at[1] - v.y) < 0.7) grab = s; }
    let at = slots[0].at, bd = Infinity;
    for (const s of slots) { const d = Math.hypot(p[0] - s.at[0], p[1] - s.at[1]); if (d < bd) { bd = d; at = s.at; } }
    drag = { id: ev.pointerId, at: grab ? grab.at : at, slot: grab, fixed: !!grab, prev: { ...vals } };
    try { svg.setPointerCapture(ev.pointerId); } catch { /* ignore */ }
    ev.preventDefault();
    move(p);
  });
  function move(p) {
    const dx = p[0] - drag.at[0], dy = p[1] - drag.at[1];
    const here = slots.filter((s) => s.at[0] === drag.at[0] && s.at[1] === drag.at[1]);
    // until the drag has gone a little way, it may still switch between arrows that share this start dot
    if (!drag.fixed) { drag.slot = chooseSlot(here, dx, dy); if (Math.hypot(dx, dy) > 0.9) drag.fixed = true; }
    for (const s of here) if (s !== drag.slot) vals[s.id] = drag.prev[s.id];
    set(drag.slot, snap(drag.slot, dx, dy) ?? drag.prev[drag.slot.id]);
  }
  svg.addEventListener('pointermove', (ev) => { if (drag && ev.pointerId === drag.id) move(scene.fromEvent(ev)); });
  const end = (ev) => {
    if (!drag || ev.pointerId !== drag.id) return;
    // after drawing with a mouse or pen, the arrow keys go on with the same arrow (the press itself moves no focus)
    const k = keys.querySelectorAll('.keystop')[slots.indexOf(drag.slot)];
    drag = null;
    if (k && !locked && ev.type === 'pointerup' && ev.pointerType !== 'touch') k.focus({ preventScroll: true });
  };
  svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);

  paint();
  return {
    value: () => ({ ...vals }),
    complete: () => slots.every((s) => vals[s.id]),
    /** Remove every arrow (used by the "it is zero" answer). */
    clear() { for (const s of slots) vals[s.id] = null; paint(); opts.onChange?.(); },
    lock() { locked = true; paint(); for (const k of keys.querySelectorAll('.keystop')) k.setAttribute('tabindex', '-1'); },
    focus() { keys.querySelector('.keystop')?.focus(); },
  };
}
