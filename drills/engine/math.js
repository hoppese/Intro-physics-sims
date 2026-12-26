// drills/engine/math.js: little HTML snippets for math in sentences. Vectors get an arrow over an italic letter (never
// bold); components are italic with an italic subscript; fractions are stacked.

export const v = (letter) => `<span class="v">${letter}</span>`;
/** A unit vector: a hat over an italic letter (x̂, ŷ, ẑ for the axes; F̂ for the unit vector along F⃗). The hat is drawn
 *  by CSS (.hv), not a precomposed letter, so every letter gets the same hat. Low letters (x, y, z, u...) carry it lower. */
export const hat = (letter) => `<span class="hv${/^[acemnorsuvwxyz]$/.test(letter) ? ' lo' : ''}">${letter}</span>`;
/** Math HTML as plain words for a screen reader or a card's short name: x̂ becomes "x-hat", F⃗ stays "F". */
// (a fraction, its two halves being bare spans side by side, is said "top over bottom")
export const plain = (html) => String(html).replace(/<\/span><span>/g, ' over ').replace(/<span class="hv[^"]*">([^<]*)<\/span>/g, '$1-hat').replace(/<[^>]+>/g, '');
export const c = (letter, sub) => `<i>${letter}</i><sub><i>${sub}</i></sub>`;
export const i = (s) => `<i>${s}</i>`;
export const frac = (top, bottom) => `<span class="frac"><span>${top}</span><span>${bottom}</span></span>`;
export const MINUS = '−';
/** A number for display: a real minus sign, trailing zeros kept to the given decimals. */
export const num = (x, dp) => (x < 0 ? MINUS : '') + Math.abs(x).toFixed(dp);
/** Significant figures, written out plainly (no exponents for the sizes used here). */
export function sig(x, n) {
  if (x === 0) return '0';
  const dp = Math.max(0, n - 1 - Math.floor(Math.log10(Math.abs(x))));
  return num(Number(x.toFixed(dp)), dp);
}
