// drills/skyangles/drill.js: PHYS 115 (astronomy) drill, "Angles in the sky". Three levels; each has a question maker
// (gen) and a checker (check). No page code here: the tests run it in Node.
//
// The course's hand ruler (book: Angles, and Scale): held at arm's length, a finger is about 1° wide, a fist about 10°,
// a spread hand (thumb to little finger) about 20°. The Moon and the Sun are each about ½° across. Polaris sits close to
// the north celestial pole, so its height above the northern horizon is your latitude (book: The sky); from the Southern
// Hemisphere it never rises. Twice as far, half the angle (the small-angle rule, said in words only).
//
// Answers are given by laying fists (a marker slides away from one object and fists are laid down behind it), by tapping
// where something is, by laying Moons across a finger, fist or hand, and by resizing or moving an object. Every
// slider stop carries its own drawing (engine/shape.js), so the picture changes as the marker moves.
import { pick, int } from '../engine/rand.js';

export const TITLE = 'Angles in the sky';
export const MEDALS = [
  { id: 'bronze', name: 'Bronze', streak: 3, credit: 0.5 },
  { id: 'silver', name: 'Silver', streak: 4, credit: 0.75 },
  { id: 'gold', name: 'Gold', streak: 5, credit: 1 },
];
export const HAND = { finger: 1, fist: 10, hand: 20 }; // degrees at arm's length
export const MOON_DEG = 0.5;

const half = (x) => { const w = Math.floor(x + 1e-9), f = x - w > 0.25 ? '½' : ''; return w === 0 && f ? '½' : `${w}${f}`; };
/** "2½ fists", "1 fist", "½ a fist". */
export const units = (x, u) => (Math.abs(x - 0.5) < 1e-9 ? `half a ${u}` : `${half(x)} ${u}${Math.abs(x - 1) < 1e-9 ? '' : 's'}`);

// ------------------------------------------------------------------ shapes
/** A fist seen from behind at arm's length: w wide, its left edge at x, centered on y (or, turned, laid upward). */
function fistAt(x, y, w, cls, turned = false) {
  const h = w * 0.8;
  if (turned) { // laid upward: the fist's width runs up the picture
    const x0 = x - h / 2, out = [{ t: 'poly', pts: [[x0, y], [x0 + h, y], [x0 + h, y + w], [x0, y + w]], c: 'fist ' + cls }];
    for (let k = 1; k < 4; k++) out.push({ t: 'line', from: [x0 + h * 0.62, y + (w * k) / 4], to: [x0 + h, y + (w * k) / 4], c: 'knuckle' });
    return out;
  }
  const out = [{ t: 'poly', pts: [[x, y - h / 2], [x + w, y - h / 2], [x + w, y + h / 2], [x, y + h / 2]], c: 'fist ' + cls }];
  for (let k = 1; k < 4; k++) out.push({ t: 'line', from: [x + (w * k) / 4, y + h / 2], to: [x + (w * k) / 4, y + h / 2 - h * 0.38], c: 'knuckle' });
  return out;
}
/** n fists (n a multiple of ½) laid end to end from x0 in direction dir (±1), each w wide, at height y; or upward. */
function fistRow(x0, y, n, w, dir, cls, up = false) {
  const out = [];
  for (let j = 0; j < Math.ceil(n - 1e-9); j++) {
    const part = Math.min(1, n - j);
    if (up) { const s = fistAt(x0, y + j * w, w, cls, true); if (part < 1) s[0].pts = s[0].pts.map(([px, py]) => [px, Math.min(py, y + j * w + w * part)]); out.push(...(part < 1 ? [s[0]] : s)); }
    else {
      const left = dir > 0 ? x0 + j * w : x0 - (j + part) * w;
      const s = fistAt(left, y, w * part, cls);
      out.push(...(part < 1 ? [s[0]] : s));
    }
  }
  return out;
}
const body = (at, name) => {
  if (name === 'the Moon') return [{ t: 'circle', at, r: 0.17, c: 'moonb' }];
  return [{ t: 'circle', at, r: name.startsWith('a ') ? 0.1 : 0.13, c: 'planet' }];
};
const nameLabel = (at, name, dy = 0.55) => ({ t: 'label', at: [at[0], at[1] + dy], s: name.replace(/^a /, ''), c: 'small' });

// ------------------------------------------------------------------ level 1: fists along the horizon and up from it
const D1 = 5; // degrees per picture square
const V1 = [-8.2, -2.1, 8.2, 7.4];
const OBJ = ['the Moon', 'Jupiter', 'Venus', 'Mars', 'Saturn', 'a bright star'];
function landscape(rng, deg = D1) {
  const sh = [{ t: 'poly', pts: [[-8.2, 0], [8.2, 0], [8.2, -2.1], [-8.2, -2.1]], c: 'groundfill' }, { t: 'line', from: [-8.2, 0], to: [8.2, 0], c: 'surface' }];
  for (const x of [int(rng, -7, -4), int(rng, 3, 7)]) sh.push({ t: 'poly', pts: [[x - 0.45, 0], [x + 0.45, 0], [x, 1.3]], c: 'tree' });
  // the ruler the student carries: a fist at arm's length, drawn to the picture's scale
  sh.push(...fistAt(-7.9, -1.15, 10 / deg, 'ref'), { t: 'label', at: [-7.6 + 10 / deg, -1.15], s: 'your fist at arm\'s length: 10°', c: 'small', anchor: 'start' });
  return sh;
}
function layAcross(rng, prevKey) {
  let A, B, ang, dir, y, nameA, nameB, key;
  for (let tryNo = 0; tryNo < 30; tryNo++) {
    ang = 5 * int(rng, 3, 12); dir = pick(rng, [1, -1]); y = 0.5 * int(rng, 5, 11);
    const span = ang / D1, x0 = dir > 0 ? -7.4 + 3.4 * rng() : 7.4 - 3.4 * rng();
    A = [x0, y]; B = [x0 + dir * span, y];
    if (Math.abs(B[0]) > 7.6) continue;
    [nameA, nameB] = [pick(rng, OBJ), pick(rng, OBJ)]; if (nameA === nameB) continue;
    key = `across|${ang}|${nameA}|${nameB}`; if (key !== prevKey) break;
  }
  const stops = [];
  for (let j = 0; ; j++) { const x = A[0] + dir * j, deg = j * D1; if (Math.abs(x) > 7.9) break; // one square = 5° = half a fist
    stops.push({ at: [x, y - 1.85], v: deg, say: j ? `${units(deg / 10, 'fist')}: about ${deg}°` : 'No fists yet', draw: j ? [...fistRow(A[0], y - 0.95, deg / 10, 10 / D1, dir, 'me'), { t: 'line', from: [x, y - 0.1], to: [x, y], c: 'reach' }] : [] }); }
  return {
    key, kind: 'across', ang, A, B, dir, y,
    prompt: `About how far apart in the sky are ${nameA} and ${nameB}? Lay fists from ${nameA}: slide the marker until the fists reach ${nameB}.`,
    alt: `A horizon with ${nameA} and ${nameB} at the same height, and a fist drawn to scale for reference.`,
    view: V1, scene: [...landscape(rng), ...body(A, nameA), nameLabel(A, nameA), ...body(B, nameB), nameLabel(B, nameB)],
    input: { type: 'track', stops, start: 0, aria: 'Fist marker', idle: 'Slide the marker to lay fists.', hint: 'Each stop adds half a fist (5°).' },
  };
}
function layUp(rng, prevKey) {
  let ang, x, name, key;
  for (let tryNo = 0; tryNo < 30; tryNo++) { ang = 5 * int(rng, 3, 13); x = int(rng, -4, 5) + 0.5; name = pick(rng, OBJ); key = `up|${ang}|${name}`; if (key !== prevKey) break; }
  const P = [x, ang / 10], stops = []; // 10° a square here, so the stack can reach 70°
  for (let deg = 0; deg <= 70; deg += 5) stops.push({ at: [x + 1.1, deg / 10], v: deg, say: deg ? `${units(deg / 10, 'fist')}: about ${deg}°` : 'No fists yet', draw: deg ? fistRow(x, 0, deg / 10, 1, 1, 'me', true) : [] });
  return {
    key, kind: 'up', ang, P,
    prompt: `About how high above the horizon is ${name}? Stack fists up from the horizon: slide the marker up until the fists reach ${name}.`,
    alt: `A horizon with ${name} above it, and a fist drawn to scale for reference.`,
    view: V1, scene: [...landscape(rng, 10), ...body(P, name), { t: 'label', at: [P[0] - 0.55, P[1]], s: name.replace(/^a /, ''), c: 'small', anchor: 'end' }],
    input: { type: 'track', axis: 'y', stops, start: 0, aria: 'Fist marker', idle: 'Slide the marker up to stack fists.', hint: 'Each stop adds half a fist (5°).' },
  };
}
function placeIt(rng, prevKey) {
  let A, n, way, name, other, key, B;
  for (let tryNo = 0; tryNo < 40; tryNo++) {
    name = pick(rng, OBJ); other = pick(rng, OBJ.filter((o) => o !== name));
    way = pick(rng, ['left', 'right', 'above']); n = 0.5 * int(rng, 2, way === 'above' ? 7 : 9);
    A = way === 'above' ? [int(rng, -5, 5), 0.5 * int(rng, 2, 4)] : [way === 'right' ? -6 + 2 * rng() : 6 - 2 * rng(), 0.5 * int(rng, 3, 9)];
    const d = (n * 10) / D1; B = way === 'above' ? [A[0], A[1] + d] : [A[0] + (way === 'right' ? d : -d), A[1]];
    if (Math.abs(B[0]) > 7.4 || B[1] > 6.8) continue;
    key = `place|${name}|${way}|${n}`; if (key !== prevKey) break;
  }
  return {
    key, kind: 'place', A, B, n, way, name, other,
    prompt: `${other[0].toUpperCase() + other.slice(1)} is ${units(n, 'fist')} ${way === 'above' ? 'straight above' : `to the ${way} of`} ${name}${way === 'above' ? '' : ', at the same height'}. Tap where ${other} is.`,
    alt: `A horizon with ${name} in the sky, and a fist drawn to scale for reference.`,
    view: V1, scene: [...landscape(rng), ...body(A, name), nameLabel(A, name, way === 'above' ? -0.55 : 0.55)],
    input: { type: 'point', box: [-8, -2, 8, 7.2], step: 0.25, start: [0, 3], aria: other, hint: `Tap the sky where ${other} is. Drag to move it.` },
  };
}
function checkLay(q, a) {
  if (a == null) return { incomplete: 'Slide the marker to lay down fists first.' };
  const want = q.ang, fists = units(want / 10, 'fist');
  const after = q.kind === 'up' ? fistRow(q.P[0], 0, want / 10, 1, 1, 'ans', true) : fistRow(q.A[0], q.y - 0.95, want / 10, 10 / D1, q.dir, 'ans');
  const why = `It takes ${fists} to get there: about ${want}° (a fist at arm's length is about 10°).`;
  if (Math.abs(a - want) <= 5) return { right: true, reason: why, after };
  const lead = a > want ? 'Too many fists. ' : 'Not enough fists. ';
  return { right: false, reason: `${lead}${why}`, reveal: [], after };
}
function checkPlace(q, a) {
  if (!a) return { incomplete: `Tap the sky to put ${q.other} there.` };
  const d = [(a[0] - q.B[0]) * D1, (a[1] - q.B[1]) * D1];
  const along = q.way === 'above' ? d[1] : q.way === 'right' ? d[0] : -d[0], across = q.way === 'above' ? d[0] : d[1];
  const dir = q.way === 'above' ? 1 : q.way === 'right' ? 1 : -1;
  const after = [...(q.way === 'above' ? fistRow(q.A[0], q.A[1], q.n, 10 / D1, 1, 'ans', true) : fistRow(q.A[0], q.A[1] - 0.95, q.n, 10 / D1, dir, 'ans')), ...body(q.B, q.other), { t: 'circle', at: q.B, r: 0.45, c: 'ansring' }, nameLabel(q.B, q.other)];
  const why = `${units(q.n, 'fist')} is about ${q.n * 10}°: lay that many fists from ${q.name}.`;
  if (Math.abs(along) <= 6 && Math.abs(across) <= 6) return { right: true, reason: why[0].toUpperCase() + why.slice(1), after };
  let lead = '';
  if (q.way !== 'above' && Math.sign(a[0] - q.A[0]) === -dir) lead = 'Wrong side. ';
  else if (along < -6) lead = 'Not far enough. ';
  else if (along > 6) lead = 'Too far. ';
  else lead = 'Keep to the line. ';
  return { right: false, reason: lead + why[0].toUpperCase() + why.slice(1), reveal: [], after };
}
const L1 = {
  id: 'fists', title: 'Fists and fingers',
  intro: 'At arm\'s length, a finger is about 1° wide, a fist about 10°, a spread hand about 20°. The fist in each picture is drawn to the picture\'s scale.',
  gen(rng, ctx) { const p = ctx.prevKey || ''; return [layAcross, layUp, placeIt][ctx.n % 3](rng, p); },
  check: (q, a) => (q.kind === 'place' ? checkPlace(q, a) : checkLay(q, a)),
};

// ------------------------------------------------------------------ level 2: the Moon, the Sun and Polaris
// (a) how many Moons fit across a finger, a fist or a spread hand (laid side by side: each stop draws that many)
const D2 = 1.5; // degrees per square
const V2 = [-8.2, -4.4, 8.2, 4.6];
const COUNTS = [1, 2, 5, 10, 20, 40, 80];
export const MOONS_ACROSS = { finger: 2, fist: 20, hand: 40 };
function handShape(what) {
  const w = HAND[what] / D2, x0 = -7.6, y = 1.2, h = what === 'finger' ? 4.4 : what === 'fist' ? w * 0.8 : 5.2;
  const out = [{ t: 'poly', pts: [[x0, y - h / 2], [x0 + w, y - h / 2], [x0 + w, y + h / 2], [x0, y + h / 2]], c: 'fist ref' }];
  if (what === 'fist') for (let k = 1; k < 4; k++) out.push({ t: 'line', from: [x0 + (w * k) / 4, y + h / 2], to: [x0 + (w * k) / 4, y + h / 2 - h * 0.38], c: 'knuckle' });
  if (what === 'hand') for (let k = 1; k < 5; k++) out.push({ t: 'line', from: [x0 + (w * k) / 5, y + h / 2], to: [x0 + (w * k) / 5, y + h / 2 - h * 0.55], c: 'knuckle' });
  out.push({ t: 'label', at: [x0 + Math.max(w, 2.6) / 2 + (what === 'finger' ? 1.1 : 0), y + h / 2 + 0.5], s: what === 'finger' ? 'your finger' : what === 'fist' ? 'your fist' : 'your spread hand', c: 'small', anchor: what === 'finger' ? 'start' : 'middle' });
  return out;
}
const moonRow = (n, cls, body = 'moonb') => { const r = MOON_DEG / D2 / 2, out = []; for (let j = 0; j < n; j++) { const x = -7.6 + r + 2 * r * j; if (x > 8.4) break; out.push({ t: 'circle', at: [x, 1.2], r, c: `${body} ${cls}` }); } return out; };
function moonsAcross(rng, prevKey) {
  let what, sun, key;
  for (let tryNo = 0; tryNo < 20; tryNo++) { what = pick(rng, ['finger', 'fist', 'hand']); sun = rng() < 0.3; key = `count|${what}|${sun}`; if (key !== prevKey) break; }
  const thing = sun ? 'Sun' : 'Moon', dx = 13 / (COUNTS.length - 1);
  return {
    key, kind: 'count', what, sun, want: MOONS_ACROSS[what],
    prompt: `${sun ? 'The Sun looks about as big as the Moon in our sky (never look at it directly). ' : ''}How many full ${thing}s, side by side, would fit across your ${what === 'hand' ? 'spread hand' : what} at arm's length? Slide the marker to lay them.`,
    alt: `Your ${what} at arm's length, drawn to scale, with ${thing}s to lay across it.`,
    view: V2, scene: [...handShape(what), { t: 'line', from: [-6.9, -3], to: [6.9, -3], c: 'track' }],
    input: { type: 'track', start: 0, aria: `${thing} counter`, idle: `Slide the marker to lay ${thing}s.`, hint: `Each ${thing} is drawn to scale.`,
      stops: COUNTS.map((n, j) => ({ at: [-6.5 + j * dx, -3], v: n, say: `${n} ${thing}${n === 1 ? '' : 's'}`, draw: moonRow(n, 'me', sun ? 'sunb' : 'moonb') })) },
  };
}
// (b) where is Polaris? facing north, 10° a square
const D3 = 10;
const V3 = [-8.2, -2.1, 8.2, 7.4];
export const PLACES = [
  { lat: 40, name: 'Richmond, Indiana (40° N)' }, { lat: 30, name: 'a place at 30° N' }, { lat: 20, name: 'a place at 20° N' },
  { lat: 50, name: 'a place at 50° N' }, { lat: 60, name: 'a place at 60° N' }, { lat: 0, name: 'the equator' },
  { lat: -35, name: 'a place at 35° S' },
];
function northScene(rng) {
  const sh = [{ t: 'poly', pts: [[-8.2, 0], [8.2, 0], [8.2, -2.1], [-8.2, -2.1]], c: 'groundfill' }, { t: 'line', from: [-8.2, 0], to: [8.2, 0], c: 'surface' },
    { t: 'label', at: [0, -0.6], s: 'north', c: 'small' }, { t: 'label', at: [-4.5, -0.6], s: 'northwest', c: 'small' }, { t: 'label', at: [4.5, -0.6], s: 'northeast', c: 'small' }];
  for (let k = 0; k < 14; k++) sh.push({ t: 'circle', at: [-7.8 + 15.6 * rng(), 0.4 + 6.6 * rng()], r: 0.05, c: 'bgstar' });
  sh.push(...fistAt(-7.9, -1.4, 10 / D3, 'ref'), { t: 'label', at: [-6.6, -1.4], s: 'your fist: 10°', c: 'small', anchor: 'start' });
  return sh;
}
const polaris = (at, cls = '') => [{ t: 'circle', at, r: 0.14, c: 'polaris ' + cls }];
function placePolaris(rng, prevKey) {
  let pl, key;
  for (let tryNo = 0; tryNo < 20; tryNo++) { pl = pick(rng, PLACES); key = `polaris|${pl.lat}`; if (key !== prevKey) break; }
  return {
    key, kind: 'polaris', lat: pl.lat,
    prompt: `You are at ${pl.name}, facing north. Where is Polaris, the North Star? Tap it in the sky, or on the ground if it is below the horizon.`,
    alt: 'The northern horizon, with a fist drawn to scale for reference.',
    view: V3, scene: northScene(rng),
    input: { type: 'point', box: [-8, -2, 8, 7.2], step: 0.25, start: [0, 3], aria: 'Polaris', hint: 'Tap where Polaris is. Drag to move it.' },
  };
}
// (c) Polaris is drawn: stack fists up to it to read your latitude
function readLatitude(rng, prevKey) {
  let lat, key;
  for (let tryNo = 0; tryNo < 20; tryNo++) { lat = 5 * int(rng, 3, 13); key = `lat|${lat}`; if (key !== prevKey) break; }
  const stops = [];
  for (let deg = 0; deg <= 70; deg += 5) stops.push({ at: [1.9, deg / D3], v: deg, say: deg ? `${units(deg / 10, 'fist')}: about ${deg}°, so latitude about ${deg}° N` : 'No fists yet', draw: deg ? fistRow(0.9, 0, deg / 10, 10 / D3, 1, 'me', true) : [] });
  return {
    key, kind: 'lat', lat,
    prompt: 'You face north and find Polaris, circled. What is your latitude? Stack fists up from the horizon to Polaris.',
    alt: 'The northern horizon with Polaris circled above it.',
    view: V3, scene: [...northScene(rng), ...polaris([0, lat / D3]), { t: 'circle', at: [0, lat / D3], r: 0.42, c: 'starring' }],
    input: { type: 'track', axis: 'y', stops, start: 0, aria: 'Fist marker', idle: 'Slide the marker up to stack fists.', hint: 'Each stop adds half a fist (5°).' },
  };
}
function check2(q, a) {
  if (q.kind === 'count') {
    if (a == null) return { incomplete: 'Slide the marker first.' };
    const thing = q.sun ? 'Sun' : 'Moon', after = moonRow(q.want, 'ans', q.sun ? 'sunb' : 'moonb');
    const why = `The ${thing} is about ½° across, and your ${q.what === 'hand' ? 'spread hand' : q.what} about ${HAND[q.what]}°: ${q.want} ${thing}s fit.`;
    if (a === q.want) return { right: true, reason: why, after };
    const lead = a < q.want ? `The ${thing} looks smaller than most people think. ` : '';
    return { right: false, reason: lead + why, reveal: [], after };
  }
  if (q.kind === 'lat') {
    if (a == null) return { incomplete: 'Slide the marker up to stack fists first.' };
    const after = fistRow(0.9, 0, q.lat / 10, 10 / D3, 1, 'ans', true);
    const why = `Polaris is ${units(q.lat / 10, 'fist')} up, about ${q.lat}°, and its height above the northern horizon is your latitude: about ${q.lat}° N.`;
    if (Math.abs(a - q.lat) <= 5) return { right: true, reason: why, after };
    return { right: false, reason: (a > q.lat ? 'Too many fists. ' : 'Not high enough. ') + why, reveal: [], after };
  }
  if (!a) return { incomplete: 'Tap where Polaris is.' };
  const below = q.lat < 0, P = below ? [0, -1.2] : [0, q.lat / D3];
  const after = below ? [{ t: 'label', at: [0, -1.25], s: 'Polaris: below the horizon', c: 'ans' }] : [...polaris(P, 'ans'), { t: 'circle', at: P, r: 0.45, c: 'ansring' }, ...(q.lat ? fistRow(1.1, 0, q.lat / 10, 10 / D3, 1, 'ans', true) : [])];
  const why = below ? 'Polaris is above the North Pole of the sky, so from the Southern Hemisphere it stays below the northern horizon: it never rises.'
    : q.lat === 0 ? 'At the equator, latitude 0°: Polaris sits right on the northern horizon.'
      : `Polaris's height above the northern horizon equals your latitude: ${q.lat}°, or ${units(q.lat / 10, 'fist')}, straight above north.`;
  const right = below ? a[1] < -0.2 : Math.abs(a[1] * D3 - q.lat) <= 5.5 && Math.abs(a[0] * D3) <= 15;
  if (right) return { right: true, reason: why, after };
  let lead = '';
  if (!below && a[1] < -0.2) lead = 'It is up. ';
  else if (below) lead = 'From south of the equator you cannot see it. ';
  else if (Math.abs(a[0] * D3) > 15) lead = 'It is due north, in the middle of the picture. ';
  else if (Math.abs(a[1] * D3 - (90 - q.lat)) <= 5 && q.lat !== 45) lead = 'That is 90° minus your latitude: Polaris\'s height <b>is</b> your latitude. ';
  return { right: false, reason: lead + why, reveal: [], after };
}
const L2 = {
  id: 'moonpolaris', title: 'The Moon, the Sun and Polaris',
  intro: 'The Moon and the Sun are each about ½° across: half a finger. Polaris\'s height above the northern horizon is your latitude.',
  gen(rng, ctx) { const p = ctx.prevKey || ''; return [moonsAcross, placePolaris, readLatitude][ctx.n % 3](rng, p); },
  check: check2,
};

// ------------------------------------------------------------------ level 3: farther looks smaller
// The top strip: an eye on the left and the object at its old distance (1 step) and at k steps; the bottom: how it looks,
// before and now, side by side. The student resizes the "now" disk, or moves the object along the strip.
const V4 = [-8.2, -4.3, 8.2, 5.6];
const EYE = [-7.7, 3.7], STEP = 1.6, OBJ_R = 0.32, LOOK_R = 0.75, BEFORE = [-3.6, -0.6], NOW = [3.2, -0.6];
export const FACTORS = [[1, 4], [1, 3], [1, 2], [1, 1], [2, 1], [3, 1]]; // how big it looks now, as a fraction
const fr = ([n, d]) => n / d;
const fWords = ([n, d]) => (n === d ? 'the same size' : d === 1 ? `${n === 2 ? 'twice' : `${n} times`} as big` : { 2: 'half', 3: 'a third', 4: 'a quarter' }[d] + ' as big');
const sight = (x, r, cls) => [{ t: 'line', from: EYE, to: [x, EYE[1] + r], c: 'sight ' + cls }, { t: 'line', from: EYE, to: [x, EYE[1] - r], c: 'sight ' + cls }];
const objAt = (m, cls) => { const x = EYE[0] + STEP * m; return [...sight(x, OBJ_R, cls), { t: 'circle', at: [x, EYE[1]], r: OBJ_R, c: 'ball ' + cls }]; };
const lookDisk = (f, at, cls) => [{ t: 'circle', at, r: Math.min(LOOK_R * f, 2.6), c: 'look ' + cls }];
function stripScene(extra = []) {
  const sh = [{ t: 'line', from: [EYE[0], EYE[1] - 1.1], to: [EYE[0] + STEP * 9.6, EYE[1] - 1.1], c: 'tick' }];
  for (let m = 1; m <= 9; m++) sh.push({ t: 'line', from: [EYE[0] + STEP * m, EYE[1] - 1.25], to: [EYE[0] + STEP * m, EYE[1] - 0.95], c: 'tick' });
  sh.push({ t: 'circle', at: EYE, r: 0.22, c: 'eye' }, { t: 'label', at: [EYE[0] + 0.1, EYE[1] - 1.7], s: 'you', c: 'small' });
  sh.push({ t: 'label', at: [BEFORE[0], BEFORE[1] + 2.65], s: 'how it looked', c: 'small' }, { t: 'label', at: [NOW[0], NOW[1] + 2.65], s: 'how it looks now', c: 'small' });
  sh.push(...lookDisk(1, BEFORE, 'old'));
  return [...sh, ...extra];
}
const THINGS = ['ball', 'balloon', 'moon of a planet', 'asteroid'];
function resize(rng, prevKey) {
  let k, thing, key;
  for (let tryNo = 0; tryNo < 20; tryNo++) { k = pick(rng, [[2, 1], [3, 1], [4, 1], [1, 2], [1, 3]]); thing = pick(rng, THINGS); key = `size|${k.join('/')}|${thing}`; if (key !== prevKey) break; }
  const m0 = k[1] === 1 ? 1 : 3, m1 = (m0 * k[0]) / k[1]; // the old and new distance, in steps
  const want = [k[1], k[0]], dx = 11.6 / (FACTORS.length - 1);
  const farther = k[0] > k[1];
  return {
    key, kind: 'size', k, want, m0, m1, thing,
    prompt: `The ${thing} moves from the gray place to the dashed one: ${farther ? `${k[0] === 2 ? 'twice' : `${k[0]} times`} as far from you` : `${k[1] === 2 ? 'half' : 'a third of'} the distance`}. How big does it look now? Slide the marker to size it.`,
    alt: 'You on the left, the object at its old distance and its new one; below, how it looked and how it looks now.',
    view: V4, scene: stripScene([...objAt(m0, 'old'), { t: 'circle', at: [EYE[0] + STEP * m1, EYE[1]], r: OBJ_R, c: 'ball dashed' }, { t: 'line', from: [-5.8, -3.6], to: [5.8, -3.6], c: 'track' }]),
    input: { type: 'track', start: 3, aria: 'Size marker', idle: 'Slide the marker to resize it.', hint: 'Left: smaller. Right: bigger.',
      stops: FACTORS.map((f, j) => ({ at: [-5.8 + j * dx, -3.6], v: f.join('/'), say: `It looks ${fWords(f)}`, draw: lookDisk(fr(f), NOW, 'me') })) },
  };
}
function move(rng, prevKey) {
  let f, thing, key;
  for (let tryNo = 0; tryNo < 20; tryNo++) { f = pick(rng, [[1, 2], [1, 3], [1, 4], [2, 1]]); thing = pick(rng, THINGS); key = `move|${f.join('/')}|${thing}`; if (key !== prevKey) break; }
  const m0 = f[0] === 2 ? 4 : 2, want = (m0 * f[1]) / f[0]; // steps from you
  const stops = [];
  for (let m = 1; m <= 9; m++) stops.push({ at: [EYE[0] + STEP * m, EYE[1] - 1.1], v: m, say: `${m === m0 ? 'Where it was' : m > m0 ? `${m / m0 === 2 ? 'Twice' : `${+(m / m0).toFixed(2)} times`} as far` : `${m * 2 === m0 ? 'Half' : `${m}/${m0} of`} the distance`}`, draw: [...objAt(m, 'me'), ...lookDisk(m0 / m, NOW, 'me')] });
  return {
    key, kind: 'move', f, m0, want, thing,
    prompt: `The ${thing} now looks ${fWords(f)} as it did (bottom). It is the same ${thing}. Where is it now? Slide the marker to move it.`,
    alt: 'You on the left, the object at its old distance; below, how it looked and how it looks now.',
    view: V4, scene: stripScene([...objAt(m0, 'old'), ...lookDisk(fr(f), [NOW[0], NOW[1]], 'target')]),
    input: { type: 'track', start: m0 - 1, aria: 'Distance marker', idle: 'Slide the marker to move it.', hint: 'Slide the marker along the line from you.', stops },
  };
}
export const SAME_LOOK = [
  { id: 'sun', prompt: 'The Sun is about 400 times as wide as the Moon, yet the two look the same size in our sky. How far away is the Sun, compared with the Moon?', want: 400,
    why: 'Same angle means the same size divided by distance: 400 times as wide must be 400 times as far.' },
  { id: 'plane', prompt: 'A jet 40 m long and a bird 40 cm long look the same size in the sky. How far away is the jet, compared with the bird?', want: 100,
    why: 'The jet is 100 times as long (40 m is 4,000 cm), so to look the same size it must be 100 times as far.' },
];
const SAME_STOPS = [1, 4, 10, 40, 100, 400, 4000];
function sameLook(rng, prevKey) {
  let c, key;
  for (let tryNo = 0; tryNo < 10; tryNo++) { c = pick(rng, SAME_LOOK); key = `same|${c.id}`; if (key !== prevKey) break; }
  const dx = 11.6 / (SAME_STOPS.length - 1), big = c.id === 'sun' ? 'Sun' : 'jet', small = c.id === 'sun' ? 'Moon' : 'bird';
  const sc = [{ t: 'circle', at: EYE, r: 0.22, c: 'eye' }, { t: 'label', at: [EYE[0] + 0.1, EYE[1] - 0.7], s: 'you', c: 'small' },
    { t: 'line', from: EYE, to: [7.8, EYE[1] + 1.5], c: 'sight old' }, { t: 'line', from: EYE, to: [7.8, EYE[1] - 1.5], c: 'sight old' },
    { t: 'circle', at: [EYE[0] + 1.6, EYE[1]], r: 0.15, c: 'ball old' }, { t: 'label', at: [EYE[0] + 1.6, EYE[1] - 0.75], s: small, c: 'small' },
    { t: 'label', at: [0, -1.1], s: 'not to scale', c: 'small' }, { t: 'line', from: [-5.8, -2.6], to: [5.8, -2.6], c: 'track' }];
  return {
    key, kind: 'same', c: c.id, want: c.want,
    prompt: c.prompt, alt: `You on the left, the ${small} close by, and the lines of sight that the ${big} must fill too.`,
    view: [-8.2, -3.5, 8.2, 5.6], scene: sc,
    input: { type: 'track', start: 0, aria: 'Distance factor marker', idle: 'Slide the marker to the answer.', hint: 'Slide the marker along the line.',
      stops: SAME_STOPS.map((n, j) => { const x = Math.min(EYE[0] + 1.6 + 0.6 * Math.log2(n) * 1.3, 7.3), r = 0.15 * (x - EYE[0]) / 1.6;
        return { at: [-5.8 + j * dx, -2.6], v: n, say: n === 1 ? 'The same distance' : `${n.toLocaleString('en-US')} times as far`, draw: [{ t: 'circle', at: [x, EYE[1]], r: Math.min(r, 1.45), c: 'ball me' }, { t: 'label', at: [x, EYE[1] - Math.min(r, 1.45) - 0.5], s: big, c: 'small' }] }; }) },
  };
}
function check3(q, a) {
  if (a == null) return { incomplete: 'Slide the marker first.' };
  if (q.kind === 'size') {
    const after = lookDisk(fr(q.want), NOW, 'ans');
    const farther = q.k[0] > q.k[1], kk = farther ? q.k[0] : q.k[1];
    const why = farther ? `${kk === 2 ? 'Twice' : `${kk} times`} as far, the same ${q.thing} looks ${kk === 2 ? 'half' : kk === 3 ? 'a third' : 'a quarter'} as big: the angle goes as size divided by distance.`
      : `${kk === 2 ? 'Half' : 'A third of'} the distance, it looks ${kk === 2 ? 'twice' : '3 times'} as big.`;
    if (a === q.want.join('/')) return { right: true, reason: why, after };
    const lead = a === q.k.join('/') ? 'Backward: farther looks smaller, closer looks bigger. ' : '';
    return { right: false, reason: lead + why, reveal: [], after };
  }
  if (q.kind === 'move') {
    const after = [...objAt(q.want, 'ans'), { t: 'circle', at: [EYE[0] + STEP * q.want, EYE[1]], r: 0.55, c: 'ansring' }];
    const n = q.f[1] / q.f[0];
    const why = n > 1 ? `To look ${fWords(q.f)}, the same ${q.thing} must be ${n === 2 ? 'twice' : `${n} times`} as far away.` : `To look twice as big, it must be at half the distance.`;
    if (a === q.want) return { right: true, reason: why, after };
    const lead = a === (q.m0 * q.f[0]) / q.f[1] ? 'Backward: smaller-looking means farther, not closer. ' : '';
    return { right: false, reason: lead + why, reveal: [], after };
  }
  const c = SAME_LOOK.find((x) => x.id === q.c), at = q.input.stops.find((st) => st.v === q.want);
  const after = at.draw.map((sh) => (sh.t === 'circle' ? { ...sh, c: 'ball ans' } : { ...sh, c: 'ans' }));
  if (a === q.want) return { right: true, reason: c.why, after };
  return { right: false, reason: (a < q.want ? 'Not far enough: it would look bigger than the ' + (q.c === 'sun' ? 'Moon. ' : 'bird. ') : 'Too far: it would look smaller. ') + c.why, reveal: [], after };
}
const L3 = {
  id: 'farther', title: 'Farther looks smaller',
  intro: 'How big something looks is its real size divided by its distance. The same thing twice as far away looks half as big.',
  gen(rng, ctx) { const p = ctx.prevKey || ''; return [resize, move, sameLook][ctx.n % 3](rng, p); },
  check: check3,
};

export default { id: 'skyangles', title: TITLE, medals: MEDALS, base: 0, levels: [L1, L2, L3] };
