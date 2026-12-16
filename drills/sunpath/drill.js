// drills/sunpath/drill.js: PHYS 115 (astronomy) drill, "The Sun's path through the year". Three levels; each has a
// question maker (gen) and a checker (check). No page code here: the tests run it in Node.
//
// The picture is the usual textbook sky dome: the ground is a disk seen from a little above and behind you, the sky a
// dome over it, and each day's path of the Sun a tilted arc across it (book: Seasons, "The Sun's path through the year").
// Everything is computed, not drawn by hand: the Sun at declination δ (+23.5° on the June solstice, 0° at the
// equinoxes, −23.5° on the December solstice) seen from latitude φ, hour by hour. So at 40° N the noon Sun is 73.5° high
// in June, 50° at the equinoxes and 26.5° in December; the June Sun rises about 31° north of east and the day lasts
// about 15 hours, the December Sun rises about 31° south of east with about 9 hours of day; at the equinoxes it rises due
// east, sets due west, and day and night are 12 hours each, everywhere. (Sunlight bent by the air and the Sun's own
// width add a few minutes; they are left out.) At the equator every day is 12 hours long. At 40° S the seasons swap.
//
// Answers: slide a marker up and down beside the dome and the day's path moves with it (engine/shape.js, a stop's
// `draw`); slide a marker along the horizon to where the Sun rises or sets; slide a marker to the length of the day.
// After every answer the right path is drawn and the Sun runs along it from sunrise to sunset (scene.js `trail`).
import { pick } from '../engine/rand.js';

export const TITLE = 'The Sun\'s path through the year';
export const MEDALS = [
  { id: 'bronze', name: 'Bronze', streak: 3, credit: 0.5 },
  { id: 'silver', name: 'Silver', streak: 4, credit: 0.75 },
  { id: 'gold', name: 'Gold', streak: 5, credit: 1 },
];
export const TILT = 23.5;
export const DAYS = {
  june: { dec: TILT, name: 'the June solstice', short: 'June solstice' },
  equinox: { dec: 0, name: 'an equinox', short: 'Equinox' },
  december: { dec: -TILT, name: 'the December solstice', short: 'December solstice' },
};
export const PLACES = {
  north: { lat: 40, words: '40° N (Richmond, Indiana)', face: 'south' },
  equator: { lat: 0, words: 'the equator', face: 'south' },
  south: { lat: -40, words: '40° S (like Wellington, New Zealand)', face: 'north' },
};

// ------------------------------------------------------------------ the sky
const rad = (d) => (d * Math.PI) / 180, deg = (r) => (r * 180) / Math.PI;
/** The Sun's direction (east, north, up) at latitude lat, declination dec, hour angle h (degrees; 0 at noon, + after). */
export function sunDir(lat, dec, h) {
  const [p, d, H] = [rad(lat), rad(dec), rad(h)];
  return [-Math.cos(d) * Math.sin(H), Math.sin(d) * Math.cos(p) - Math.cos(d) * Math.sin(p) * Math.cos(H), Math.sin(d) * Math.sin(p) + Math.cos(d) * Math.cos(p) * Math.cos(H)];
}
/** Half the time the Sun is up, as an hour angle in degrees (0 to 180). */
export function halfDay(lat, dec) {
  const c = -Math.tan(rad(lat)) * Math.tan(rad(dec));
  return c <= -1 ? 180 : c >= 1 ? 0 : deg(Math.acos(c));
}
/** Hours of daylight. */
export const dayLength = (lat, dec) => (2 * halfDay(lat, dec)) / 15;
/** The azimuth (0 north, 90 east) where the Sun rises; it sets at 360 minus this. */
export function riseAz(lat, dec) { const v = sunDir(lat, dec, -halfDay(lat, dec)); return (deg(Math.atan2(v[0], v[1])) + 360) % 360; }
/** How high the noon Sun is (degrees). */
export const noonAlt = (lat, dec) => 90 - Math.abs(lat - dec);
/** north of east, due east or south of east, from an azimuth (and for setting: of west). */
export const sideOf = (az) => { const a = az > 180 ? 360 - az : az; return Math.abs(a - 90) < 3 ? 'due' : a < 90 ? 'north' : 'south'; };

// ------------------------------------------------------------------ the picture: the dome seen from behind you, a little above
const R = 5.3, EL = rad(28); // dome radius; how far above the horizon we look from
/** A direction (east, north, up) in the picture. Facing south, east is on the left; facing north, on the right. */
export function proj(v, face) {
  const s = face === 'south' ? 1 : -1; // facing north turns the picture around
  return [-s * v[0] * R, (-s * v[1] * Math.sin(EL) + v[2] * Math.cos(EL)) * R];
}
const r3 = (n) => Math.round(n * 1000) / 1000;
const P = (v, face) => proj(v, face).map(r3);
const azDir = (az) => [Math.sin(rad(az)), Math.cos(rad(az)), 0];
/** The part of the day's path that is above the horizon, sunrise to sunset, as picture points. */
export function arcPts(lat, dec, face, n = 40) {
  const h0 = halfDay(lat, dec), out = [];
  for (let k = 0; k <= n; k++) out.push(P(sunDir(lat, dec, -h0 + (2 * h0 * k) / n), face));
  return out;
}
const SIDE_X = 7.75; // the slider beside the dome
function domeScene(place) {
  const face = PLACES[place].face, sh = [];
  const ground = []; for (let a = 0; a <= 360; a += 6) ground.push(P(azDir(a), face));
  sh.push({ t: 'poly', pts: ground, c: 'groundfill' }, { t: 'curve', pts: ground, c: 'surface' });
  const dome = []; for (let a = 0; a <= 180; a += 6) dome.push([r3(R * Math.cos(rad(a))), r3(R * Math.sin(rad(a)))]);
  sh.push({ t: 'curve', pts: dome, c: 'domeln' });
  for (const [az, w] of [[0, 'north'], [90, 'east'], [180, 'south'], [270, 'west']]) {
    const p = P(azDir(az), face), out = [p[0] * 1.1, p[1] * 1.13 + (p[1] < -0.5 ? -0.35 : p[1] > 0.5 ? 0.3 : -0.1)];
    sh.push({ t: 'label', at: out, s: w, c: 'small' });
  }
  sh.push({ t: 'line', from: [0, 0], to: [0, 0.55], c: 'person' }, { t: 'circle', at: [0, 0.75], r: 0.18, c: 'head' });
  return sh;
}
const sunPathShape = (lat, dec, face, cls) => ({ t: 'curve', pts: arcPts(lat, dec, face), c: 'sunpath ' + cls });
const sunAt = (p, cls) => ({ t: 'circle', at: p, r: 0.28, c: 'sundot ' + cls });
const trail = (lat, dec, face) => ({ t: 'trail', pts: arcPts(lat, dec, face, 60), c: 'suntrail', r: 0.26, dur: 4 });
const ARC_DECS = [-TILT, -TILT / 2, 0, TILT / 2, TILT];
const VIEW = [-7.6, -3.4, 8.5, 6.0];

// ------------------------------------------------------------------ the three kinds of question
function arcQuestion(rng, place, prevKey, byHours) {
  let day, key;
  for (let t = 0; t < 20; t++) { day = pick(rng, Object.keys(DAYS)); key = `arc|${place}|${day}|${byHours ? 'h' : 'd'}`; if (key !== prevKey) break; }
  const { lat, face, words } = PLACES[place], hours = Math.round(dayLength(lat, DAYS[day].dec));
  // the stops run up the right-hand side; the arc on each is drawn as the marker reaches it
  const order = ARC_DECS.slice().sort((a, b) => noonAlt(lat, a) - noonAlt(lat, b) || a - b);
  const stops = order.map((dec, j) => ({ at: [SIDE_X, 0.4 + j * 1.15], v: dec, say: 'Move the marker up and down to move the path', draw: [sunPathShape(lat, dec, face, 'me')] }));
  return {
    key, kind: 'arc', place, day, byHours, want: DAYS[day].dec,
    prompt: byHours ? `From ${words}, facing ${face}: drag the Sun's path for the day with about ${hours} hours of daylight.`
      : `From ${words}, facing ${face}: drag the Sun's path to where it runs on ${DAYS[day].name}.`,
    alt: `A sky dome over the ground seen from behind you, facing ${face}; a slider on the right moves the Sun's path.`,
    view: VIEW, scene: [...domeScene(place), { t: 'line', from: [SIDE_X, 0.4], to: [SIDE_X, 0.4 + 4 * 1.15], c: 'track' }],
    input: { type: 'track', axis: 'y', stops, start: 2, aria: 'Path marker', idle: 'Slide the marker up and down.', hint: 'Slide the marker on the right up and down: the path follows.' },
  };
}
const RISE_AZ = [45, 67.5, 90, 112.5, 135];
const AZ_WORDS = { 45: 'northeast', 67.5: 'a little north of east', 90: 'due east', 112.5: 'a little south of east', 135: 'southeast' };
const SET_WORDS = { 45: 'northwest', 67.5: 'a little north of west', 90: 'due west', 112.5: 'a little south of west', 135: 'southwest' };
function riseQuestion(rng, place, prevKey) {
  let day, ev, key;
  for (let t = 0; t < 20; t++) { day = pick(rng, Object.keys(DAYS)); ev = pick(rng, ['rise', 'set']); key = `${ev}|${place}|${day}`; if (key !== prevKey) break; }
  const { face, words } = PLACES[place];
  const stops = RISE_AZ.map((a) => { const az = ev === 'rise' ? a : 360 - a; const p = P(azDir(az), face);
    return { at: p, v: a, say: cap(ev === 'rise' ? AZ_WORDS[a] : SET_WORDS[a]), draw: [{ t: 'line', from: [0, 0], to: p, c: 'aim' }] }; });
  return {
    key, kind: 'rise', place, day, ev,
    prompt: `From ${words}, facing ${face}: where does the Sun ${ev} on ${DAYS[day].name}? Slide the marker along the horizon.`,
    alt: `A sky dome over the ground seen from behind you, facing ${face}.`,
    view: VIEW, scene: domeScene(place),
    input: { type: 'track', axis: 'xy', stops, start: 2, aria: `${ev === 'rise' ? 'Sunrise' : 'Sunset'} marker`, idle: 'Slide the marker along the horizon.', hint: `Slide the marker along the ${ev === 'rise' ? 'east' : 'west'} side of the horizon.` },
  };
}
const HOURS = [8, 9, 10, 11, 12, 13, 14, 15, 16];
function hoursQuestion(rng, place, prevKey) {
  let day, key;
  for (let t = 0; t < 20; t++) { day = pick(rng, Object.keys(DAYS)); key = `hours|${place}|${day}`; if (key !== prevKey) break; }
  const { lat, face, words } = PLACES[place], dec = DAYS[day].dec;
  const stops = HOURS.map((hh, j) => ({ at: [SIDE_X, -2.6 + j * 1.05], v: hh, say: `${hh} hours of daylight, ${24 - hh} of night` }));
  const ticks = HOURS.flatMap((hh, j) => [{ t: 'line', from: [SIDE_X - 0.2, -2.6 + j * 1.05], to: [SIDE_X + 0.2, -2.6 + j * 1.05], c: 'tick' }, { t: 'label', at: [SIDE_X - 0.35, -2.6 + j * 1.05], s: `${hh} h`, c: 'tickl', anchor: 'end' }]);
  return {
    key, kind: 'hours', place, day,
    prompt: `From ${words}, facing ${face}, this is the Sun's path on ${DAYS[day].name}. About how many hours is the Sun up? Slide the marker.`,
    alt: `A sky dome with the Sun's path for ${DAYS[day].name}, and a scale of hours on the right.`,
    view: VIEW, scene: [...domeScene(place), sunPathShape(lat, dec, face, 'given'), { t: 'line', from: [SIDE_X, -2.6], to: [SIDE_X, -2.6 + 8 * 1.05], c: 'track' }, ...ticks],
    input: { type: 'track', axis: 'y', stops, start: 4, aria: 'Hours marker', idle: 'Slide the marker to the hours of daylight.', hint: 'Slide the marker up and down the scale of hours.' },
  };
}
const cap = (s) => s[0].toUpperCase() + s.slice(1);

// ------------------------------------------------------------------ checking
const WHY_DAY = {
  june: 'On the June solstice the north leans most toward the Sun',
  equinox: 'At an equinox neither half of the Earth leans toward the Sun',
  december: 'On the December solstice the north leans most away from the Sun',
};
function pathWords(place, day) {
  const { lat } = PLACES[place], dec = DAYS[day].dec, h = dayLength(lat, dec), alt = Math.round(noonAlt(lat, dec) * 2) / 2, az = riseAz(lat, dec);
  const rise = sideOf(az) === 'due' ? 'rises due east and sets due west' : `rises ${sideOf(az)} of east and sets ${sideOf(az)} of west`;
  const noonSide = lat - dec > 0.1 ? 'south' : lat - dec < -0.1 ? 'north' : 'overhead';
  return `the Sun ${rise}, is ${alt === 90 ? 'straight overhead' : `${alt}° high in the ${noonSide}`} at noon, and is up about ${Math.round(h)} hours`;
}
function after(place, day) {
  const { lat, face } = PLACES[place], dec = DAYS[day].dec, pts = arcPts(lat, dec, face);
  return [sunPathShape(lat, dec, face, 'ans'), sunAt(pts[0], 'ans'), trail(lat, dec, face)];
}
export function check(q, a) {
  if (a == null) return { incomplete: 'Slide the marker first.' };
  const { lat } = PLACES[q.place], dec = DAYS[q.day].dec;
  const why = `${q.place === 'equator' ? 'At the equator' : q.place === 'south' ? 'At 40° S' : 'At 40° N'} on ${DAYS[q.day].name} ${pathWords(q.place, q.day)}.`;
  const lead0 = q.place === 'south' ? 'South of the equator the seasons are swapped: ' : '';
  if (q.kind === 'arc') {
    const right = a === q.want;
    const res = { right, after: after(q.place, q.day) };
    let lead = '';
    if (!right && a === -q.want && q.want !== 0) lead = q.place === 'south' ? 'Swapped: south of the equator, June is winter. ' : q.place === 'equator' ? 'Tilted the wrong way: in June the Sun is in the northern part of the sky. ' : 'June and December swapped. ';
    else if (!right && Math.abs(a) === TILT / 2) lead = 'Between the two: that is a day in spring or fall. ';
    return { ...res, reason: (right ? '' : lead) + why + (q.byHours ? '' : ` ${WHY_DAY[q.day]}.`), reveal: right ? undefined : [] };
  }
  if (q.kind === 'rise') {
    const az = riseAz(lat, dec), side = sideOf(az), aSide = sideOf(a);
    const ok = side === 'due' ? a === 90 : side === 'north' ? a < 90 : a > 90;
    const p = proj(azDir(q.ev === 'rise' ? az : 360 - az), PLACES[q.place].face);
    const res = { right: ok, after: [...after(q.place, q.day), { t: 'circle', at: p, r: 0.45, c: 'ansring' }] };
    const reason = why;
    let lead = '';
    if (!ok && side !== 'due' && aSide !== 'due' && aSide !== side) lead = 'North and south swapped. ';
    else if (!ok && side === 'due') lead = 'At an equinox it is exactly due east and due west, everywhere on the Earth. ';
    else if (!ok) lead = 'Only at the equinoxes is it due east. ';
    return { ...res, reason: (ok ? '' : lead) + reason, reveal: ok ? undefined : [] };
  }
  const h = dayLength(lat, dec), want = Math.round(h);
  const ok = q.place === 'equator' || q.day === 'equinox' ? a === 12 : Math.abs(a - want) <= 1;
  let lead = '';
  if (!ok && Math.abs(a - (24 - want)) <= 1 && want !== 12) lead = lead0 || 'Day and night swapped. ';
  const y = -2.6 + (want - 8) * 1.05, mark = [{ t: 'line', from: [SIDE_X - 0.5, y], to: [SIDE_X + 0.5, y], c: 'ans thick' }, { t: 'circle', at: [SIDE_X, y], r: 0.22, c: 'dot ans' }];
  return { right: ok, after: [...after(q.place, q.day), ...mark], reason: (ok ? '' : lead) + why, reveal: ok ? undefined : [] };
}

// ------------------------------------------------------------------ the levels
const L1 = {
  id: 'paths', title: 'Three paths (40° N)',
  intro: 'From Richmond (40° N), facing south. Every day the Sun crosses the sky on a path; through the year the path moves up and down.',
  gen(rng, ctx) { const p = ctx.prevKey || ''; return ctx.n % 2 === 0 ? arcQuestion(rng, 'north', p, false) : riseQuestion(rng, 'north', p); },
  check,
};
const L2 = {
  id: 'hours', title: 'How long is the day? (40° N)',
  intro: 'A long, high path means a long day; a short, low one a short day. At the equinoxes day and night are 12 hours each.',
  gen(rng, ctx) { const p = ctx.prevKey || ''; return ctx.n % 2 === 0 ? hoursQuestion(rng, 'north', p) : arcQuestion(rng, 'north', p, true); },
  check,
};
const L3 = {
  id: 'elsewhere', title: 'The equator and 40° S',
  intro: 'At the equator every day is 12 hours. South of the equator the seasons swap, and the noon Sun is in the north, so face north there.',
  gen(rng, ctx) {
    const p = ctx.prevKey || '', place = pick(rng, ['equator', 'south']);
    return [arcQuestion, riseQuestion, hoursQuestion][ctx.n % 3](rng, place, p, false);
  },
  check,
};

export default { id: 'sunpath', title: TITLE, medals: MEDALS, base: 0, levels: [L1, L2, L3] };
