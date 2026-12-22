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

/**
 * Dealing instead of drawing: deal(list) hands out the items of `list` like cards from a shuffled deck, so every item
 * comes up once before any comes up again, and never the same one twice in a row (also not across two decks, and not
 * when the list holds an item several times to make it more common). Question n of a level always gets the same card
 * for the same seedBase, so a reloaded page shows the same question.
 */
export function dealer(seedBase, n) {
  const clash = (a) => a.some((x, i) => i > 0 && x === a[i - 1]);
  // one deck: shuffled until no two neighbors are alike (a list with repeats may need a few tries)
  const deck = (list, b) => {
    const rng = seeded(`${seedBase}|deck|${list.length}|${b}`);
    let a = shuffle(rng, list);
    for (let t = 0; t < 80 && clash(a); t++) a = shuffle(rng, list);
    return a;
  };
  return (list) => {
    const L = list.length; if (L < 2) return list[0];
    // two different items simply take turns, from a start of this seed's own (a deck of two cannot hide a seam)
    if (L === 2 && list[0] !== list[1]) return list[(n + Math.floor(seeded(`${seedBase}|two`)() * 2)) % 2];
    const b = Math.floor(n / L), k = n % L, d = deck(list, b);
    // the first card of a deck must differ from the last card of the deck before: swap it with a later card (never
    // the last one, so that the next deck's check still sees this deck's true last card)
    if (b > 0 && d[0] === deck(list, b - 1)[L - 1]) {
      for (let j = 1; j < L - 1; j++) {
        if (d[j] === d[0] || d[j - 1] === d[0] || d[j + 1] === d[0] || (j > 1 && d[1] === d[j])) continue;
        [d[0], d[j]] = [d[j], d[0]]; break;
      }
      // a short deck (three cards) has no card to swap in above: swap the first two instead, if that makes no new pair
      // (added 2026-12-16 for the core-skill rounds, which deal among three or four games; before, such a seam repeated)
      if (d[0] === deck(list, b - 1)[L - 1] && L > 2 && d[1] !== d[0] && d[2] !== d[0]) [d[0], d[1]] = [d[1], d[0]];
    }
    return d[k];
  };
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
