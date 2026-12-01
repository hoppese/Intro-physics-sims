// drills/engine/rand.js: seeded random numbers and small angle helpers shared by every drill. No page code here,
// so the tests can run it in Node.

/** A seeded random generator (mulberry32) from any string: the same string always gives the same numbers. */
export function seeded(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** A whole number from lo to hi, both included. */
export const int = (rng, lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
export const pick = (rng, list) => list[Math.floor(rng() * list.length)];
export function shuffle(rng, list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export const rad = (d) => (d * Math.PI) / 180;
export const deg = (r) => (r * 180) / Math.PI;
/** An angle folded into 0 ≤ a < 360. */
export const norm360 = (a) => ((a % 360) + 360) % 360;
/** The smaller angle between two directions, 0 to 180. */
export const angleDiff = (a, b) => { const d = norm360(a - b); return d > 180 ? 360 - d : d; };
/** Direction of (x, y) in degrees, counterclockwise from +x, 0 ≤ a < 360. */
export const dirOf = (x, y) => norm360(deg(Math.atan2(y, x)));
/** How far a direction is from the nearest axis (0 to 45). */
export const offAxis = (a) => { const m = norm360(a) % 90; return Math.min(m, 90 - m); };

/** Read a number a student typed: allows a typographic or ASCII minus, a leading +, spaces, a decimal comma, and a unit after it. */
export function parseNumber(s) {
  if (s == null) return NaN;
  let t = String(s).trim().replace(/[−–—‒]/g, '-').replace(/\s+/g, '');
  t = t.replace(/^(\+|-)?(\d*),(\d+)/, '$1$2.$3');
  const m = t.match(/^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)([a-zA-Z/²]*)$/i);
  return m ? Number(m[1]) : NaN;
}
