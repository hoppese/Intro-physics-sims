// drills/engine/vform.js: how a vector is given, and how its components are asked for, in the vector games (components,
// vecmag, vecadd, vecunit). Seth, 2026-12-16: mix the ways a vector comes, as it does in class and on tests:
//   given    'pic'  only drawn (read it from the picture; only where the question can honestly be answered that way)
//            'sep'  separate statements: F_x = −5.9 N, F_y = 4.6 N
//            'ang'  the arrowed vector in angle brackets: F⃗ = ⟨−5.9, 4.6⟩ N
//            'hat'  the arrowed vector in unit-vector form: F⃗ = (−5.9 x̂ + 4.6 ŷ) N  (x̂, ŷ, never i, j with hats)
//   answer   'plain' a box for F_x and a box for F_y; 'ang' ⟨[ ], [ ]⟩; 'hat' ([ ] x̂ + [ ] ŷ)
//   magnitude 'bars' |F⃗| or 'plain' F (italic, no arrow; never bold)
// Every choice is dealt with the engine's dealer (engine/rand.js), one deck per kind of choice and level, so the forms
// come up evenly and never twice in a row. A choice of two simply takes turns, so in a level whose kind of question
// alternates, a two-way choice is dealt over each kind's own count (otherwise each kind would always get the same one).
// A round may weight a form (ctx.prefer, e.g. { hat: 2 }: core/rounds.js); a weighted deck holds the form twice, and
// the dealer then keeps it from coming twice in a row within a deck and nearly always at the seam between decks.
// No page code here, so the tests run it in Node. The question's `given` (lines of HTML) is shown by engine/question.js
// in a "Given" block at the top of the right-hand column.
import { dealer } from './rand.js';
import { v, c, i, hat, MINUS } from './math.js';

export const XH = hat('x');
export const YH = hat('y');   // (one name per `export const`: the page bundler, afterclass/build.py, reads one)
export const GIVEN_FORMS = ['pic', 'sep', 'ang', 'hat'];
export const SYMBOL_FORMS = ['sep', 'ang', 'hat'];
export const ANSWER_FORMS = ['plain', 'ang', 'hat'];
export const VECTOR_FORMS = ['ang', 'hat'];
export const MAG_FORMS = ['bars', 'plain'];

/** Deal one of `list` for question number k (default ctx.n) from the deck named `tag`. Each tag has its own deck, so two
 *  choices in one question are not tied together. ctx.prefer weights an item (shown more often) only where the list
 *  can still be dealt without the same item twice in a row. */
export function dealOne(ctx, tag, list, k = ctx?.n ?? 0) {
  const w = ctx?.prefer || {};
  const full = list.flatMap((x) => Array(Math.max(1, Math.round(w[x] || 1))).fill(x));
  const ok = full.length > list.length && full.every((x) => 2 * full.filter((y) => y === x).length <= full.length);
  return dealer(`${ctx?.seed ?? ''}|vform|${tag}`, Math.max(0, k))(ok ? full : list);
}

const neg = (s) => /^[−-]/.test(s);
const abs = (s) => String(s).replace(/^[−-]\s*/, '');
const tail = (u) => (u ? ` ${u}` : '');
/** "a x̂ + b ŷ" from two numbers already written (a minus in front of b becomes "− b"). */
export const hatSum = (a, b) => `${a} ${XH} ${neg(b) ? MINUS : '+'} ${abs(b)} ${YH}`;
/** The magnitude of L⃗ as |L⃗| or L. */
export const magSym = (L, form) => (form === 'bars' ? `|${v(L)}|` : i(L));
/** The same in the pictures' label markup. */
export const magLbl = (L, form) => (form === 'bars' ? `|{v:${L}}|` : `{i:${L}}`);

/** Lines for the Given block: vector L with components a and b (already written as text, e.g. '−5.9'), unit u ('' for
 *  none). 'pic' gives one short line; the caller adds the scale. */
export function givenLines(L, a, b, u, form) {
  if (form === 'pic') return [{ note: true, html: `Read ${v(L)} from the picture.` }];
  if (form === 'sep') return [`${c(L, 'x')} = ${a}${tail(u)}`, `${c(L, 'y')} = ${b}${tail(u)}`];
  return [vecText(L, a, b, u, form)];
}
/** The vector in one line, in form 'ang' or 'hat' (or 'sep': both components). */
export function vecText(L, a, b, u, form) {
  if (form === 'sep' || form === 'pic' || form === 'plain') return `${c(L, 'x')} = ${a}${tail(u)} and ${c(L, 'y')} = ${b}${tail(u)}`;
  const lhs = L ? `${v(L)} = ` : '';
  if (form === 'hat') return lhs + (u ? `(${hatSum(a, b)}) ${u}` : hatSum(a, b));
  return `${lhs}⟨${a}, ${b}⟩${tail(u)}`;
}
/** The components alone, in form 'ang' or 'hat', with no name in front: ⟨a, b⟩ or a x̂ + b ŷ (in parentheses if a unit follows). */
export const compsText = (a, b, u, form) => vecText('', a, b, u, form === 'hat' ? 'hat' : 'ang');

const slot = (s) => `<span class="slot">${s}</span>`;
/** An equation with a box for each component (engine/sort.js), in answer form 'plain', 'ang' or 'hat'. In 'plain'
 *  the cards carry the unit; in the others the unit follows the bracket, so the cards are bare numbers (cardText). */
export function slotEquation(L, form, u, A = 'A', B = 'B') {
  if (form === 'ang') return `${v(L)} = ⟨${slot(A)}, ${slot(B)}⟩${tail(u)}`;
  if (form === 'hat') return `${v(L)} = (${slot(A)} ${XH} + ${slot(B)} ${YH})${tail(u)}`;
  return `${c(L, 'x')} = ${slot(A)} &nbsp; ${c(L, 'y')} = ${slot(B)}`;
}
export const cardText = (num, u, form) => (form === 'plain' ? `${num}${tail(u)}` : num);

/** Typed components laid out as the answer form asks (engine/question.js, input 'numbers' with an equation): `{{id}}`
 *  marks where each box goes. Returns { fields, equation } (no equation for 'plain': a labeled box per component). */
export function fieldEquation(L, form, u, ids = ['x', 'y'], { unitless = false } = {}) {
  const fields = ids.map((id, k) => ({ id, label: `${c(L, k ? 'y' : 'x')} =`, unit: u, aria: `${L} ${k ? 'y' : 'x'}-component` }));
  if (form === 'plain') return { fields };
  const lhs = unitless ? hat(L) : v(L);
  const eq = form === 'hat'
    ? `${lhs} = ${u ? '(' : ''}{{${ids[0]}}} ${XH} + {{${ids[1]}}} ${YH}${u ? `) ${u}` : ''}`
    : `${lhs} = ⟨{{${ids[0]}}}, {{${ids[1]}}}⟩${tail(u)}`;
  return { fields, equation: eq };
}
