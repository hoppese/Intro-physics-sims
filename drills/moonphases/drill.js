// drills/moonphases/drill.js: PHYS 115 (astronomy) drill, "Moon phases". Three levels; each has a question maker (gen) and
// a checker (check). No page code here: the tests run it in Node. Pictures are lists of shapes (engine/scene.js); the
// Moon pictures use a few extra colors defined in this drill's index.html.
//
// The model (the course's own: bridge s1-03, homework s1-05, s1-06, s1-09): the Sun always lights half the Moon; the
// phase is how much of that half faces us. Elongation e = the Moon's angle from the Sun, counted the way the Moon goes
// round (counterclockwise seen from above the North Pole): 0° new, 90° first quarter, 180° full, 270° third quarter.
// The Moon runs e/15 hours behind the Sun, so it is highest at 12 h + e/15 (new at noon, first quarter at 6 p.m., full at
// midnight, third quarter at 6 a.m.), rises 6 hours before that and sets 6 hours after. Seen from the Northern
// Hemisphere a waxing Moon is lit on the right.
import { pick, shuffle, angleDiff, norm360, dirOf } from '../engine/rand.js';

export const TITLE = 'Moon phases';
// the astronomy drills' gentler medals (as in scaling/ and graphs/): optional extra credit
export const MEDALS = [
  { id: 'bronze', name: 'Bronze', streak: 3, credit: 0.5 },
  { id: 'silver', name: 'Silver', streak: 4, credit: 0.75 },
  { id: 'gold', name: 'Gold', streak: 5, credit: 1 },
];

export const PHASES = [
  { id: 'new', name: 'new Moon', e: 0 },
  { id: 'wxc', name: 'waxing crescent', e: 45 },
  { id: 'fq', name: 'first quarter', e: 90 },
  { id: 'wxg', name: 'waxing gibbous', e: 135 },
  { id: 'full', name: 'full Moon', e: 180 },
  { id: 'wng', name: 'waning gibbous', e: 225 },
  { id: 'tq', name: 'third quarter', e: 270 },
  { id: 'wnc', name: 'waning crescent', e: 315 },
];
const cap = (s) => s[0].toUpperCase() + s.slice(1);
/** "a first quarter Moon", "a new Moon", "a waxing crescent Moon". */
export const aMoon = (k) => { const n = PHASES[k].name; return /Moon$/.test(n) ? `a ${n}` : `a ${n} Moon`; };
/** The phase (index 0–7) for an elongation: new, quarters and full within 15°, the crescents and gibbous phases between. */
export function phaseAt(e) {
  const x = norm360(e);
  for (let k = 0; k < 8; k += 2) if (angleDiff(x, PHASES[k].e) <= 15) return k;
  return 2 * Math.floor(x / 90) + 1;
}

// ------------------------------------------------------------------ clock times, in 3-hour steps
/** When the Moon of phase k is highest, rises and sets (hours, 0–23). */
export const highest = (k) => (12 + PHASES[k].e / 15) % 24;
export const rises = (k) => (highest(k) + 18) % 24;
export const sets = (k) => (highest(k) + 6) % 24;
export const EVENT = { rise: rises, high: highest, set: sets };
export function clock(h) {
  const x = ((h % 24) + 24) % 24;
  if (x === 0) return 'midnight';
  if (x === 12) return 'noon';
  return x < 12 ? `${x} a.m.` : `${x - 12} p.m.`;
}
const clockNote = (h) => ({ 6: '6 a.m. (sunrise)', 18: '6 p.m. (sunset)' }[((h % 24) + 24) % 24] || clock(h));
/** Hours from a to b, folded into −12 < d ≤ 12. */
const hoursBetween = (a, b) => { let d = ((b - a) % 24 + 24) % 24; if (d > 12) d -= 24; return d; };

// ------------------------------------------------------------------ Moon pictures
const R6 = (n) => Math.round(n * 1000) / 1000;
/** The lit part of the Moon as seen from the Northern Hemisphere: a closed outline (unit disk), or null at new Moon. */
export function litOutline(e, n = 16) {
  const x = norm360(e);
  if (angleDiff(x, 0) < 1) return null;
  const waxing = x < 180, ee = waxing ? x : 360 - x, a = Math.cos((ee * Math.PI) / 180), sx = waxing ? 1 : -1, pts = [];
  for (let k = 0; k <= n; k++) { const t = -Math.PI / 2 + (Math.PI * k) / n; pts.push([R6(sx * Math.cos(t)), R6(Math.sin(t))]); } // the bright limb
  for (let k = n - 1; k >= 1; k--) { const t = -Math.PI / 2 + (Math.PI * k) / n; pts.push([R6(sx * a * Math.cos(t)), R6(Math.sin(t))]); } // the terminator
  return pts;
}
/** The Moon as we see it (phase e) at `at`, radius r, as scene shapes. */
export function moonFace(at, r, e, extra = '', turn = 0) {
  const out = [{ t: 'circle', at, r, c: 'moondark ' + extra }];
  const lit = litOutline(e), c = Math.cos(turn), sn = Math.sin(turn);   // turn: the picture turned counterclockwise (radians)
  if (lit) out.push({ t: 'poly', pts: lit.map(([x, y]) => [at[0] + (x * c - y * sn) * r, at[1] + (x * sn + y * c) * r]), c: 'moonlit' });
  out.push({ t: 'circle', at, r, c: 'moonrim' });
  return out;
}
/** The same picture as a small inline SVG, for prompts. */
export function moonIcon(e, px = 34, label = '') {
  const lit = litOutline(e);
  const d = lit ? 'M' + lit.map(([x, y]) => `${x} ${-y}`).join('L') + 'Z' : '';
  return `<svg class="mi" viewBox="-1.15 -1.15 2.3 2.3" width="${px}" height="${px}" role="img" aria-label="${label || 'the Moon as we see it'}">`
    + `<circle class="dk" r="1"/>${d ? `<path class="lt" d="${d}"/>` : ''}<circle class="rm" r="1"/></svg>`;
}
const pictured = (k) => `<span class="nw">${moonIcon(PHASES[k].e, 34, PHASES[k].name)}</span>`;
/** A body seen from above, half lit by the Sun (direction sunAng): shapes. */
function halfLit(at, r, sunAng, dark, lit) {
  const pts = [];
  for (let k = 0; k <= 16; k++) { const a = ((sunAng - 90 + (180 * k) / 16) * Math.PI) / 180; pts.push([at[0] + r * Math.cos(a), at[1] + r * Math.sin(a)]); }
  return [{ t: 'circle', at, r, c: dark }, { t: 'poly', pts, c: lit }, { t: 'circle', at, r, c: 'moonrim' }];
}
const dirv = (a) => [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)];
const add = (p, d, k = 1) => [p[0] + d[0] * k, p[1] + d[1] * k];

// ------------------------------------------------------------------ the top view: Earth, the orbit, sunlight
export const ORBIT = 4.3;
const MOON_R = 0.55;
/** The view from above the North Pole with the Sun in direction sunAng (degrees). */
function topView(sunAng) {
  const u = dirv(sunAng), w = dirv(sunAng + 90);
  const rays = [-3.6, 0, 3.6].map((s) => ({ t: 'arrow', from: add(add([0, 0], u, 7.6), w, s), to: add(add([0, 0], u, 5.7), w, s), c: 'sunray', w: 2.4 }));
  return [
    ...rays,
    { t: 'label', at: add(add([0, 0], u, 6.65), w, 1.85), s: 'sunlight', c: 'mute' },
    { t: 'circle', at: [0, 0], r: ORBIT, c: 'orbit', dash: true },
    // the way the Moon goes round: counterclockwise, drawn on the night side between first and third quarter
    { t: 'arc', at: [0, 0], r: ORBIT + 0.95, a0: sunAng + 150, a1: sunAng + 210, c: 'sense', head: true },
    ...halfLit([0, 0], 1.05, sunAng, 'earthnight', 'earthday'),
    { t: 'label', at: add([0, 0], u, -1.75), s: 'Earth', c: 'mute' },
  ];
}
const TOPVIEW = [-8, -6.2, 8, 6.2];
// The same top view drawn smaller and higher, to leave room under it for the row of phases: the whole question then
// fits in the height of the other pictures, with nothing to scroll down to (Seth, 2026-12-15).
const PICK_S = 0.62, PICK_UP = 2.25, PICK_ROW = -3.05;
const small = (p) => [p[0] * PICK_S, p[1] * PICK_S + PICK_UP];
const shrink = (shapes) => shapes.map((sh) => { const o = { ...sh };
  for (const key of ['at', 'from', 'to']) if (o[key]) o[key] = small(o[key]);
  if (o.pts) o.pts = o.pts.map(small);
  if (o.r) o.r *= PICK_S;
  return o; });
const sideOf = { 0: 'right', 180: 'left', 90: 'top', 270: 'bottom' };

// the row of eight phase pictures, as a track (slide the marker to the phase): new, crescent, quarter, ... in order
const ROW_DX = 1.8, ROW_DROP = 2; // the marker stands on a line under the pictures, its head just below them
function phaseRow(y) {
  const shapes = [], stops = [];
  PHASES.forEach((p, k) => {
    const x = (k - 3.5) * ROW_DX;
    shapes.push(...moonFace([x, y], 0.62, p.e));
    stops.push({ at: [x, y - ROW_DROP], v: k, say: cap(p.name) });
  });
  shapes.unshift({ t: 'line', from: [-3.5 * ROW_DX - 0.4, y - ROW_DROP], to: [3.5 * ROW_DX + 0.4, y - ROW_DROP], c: 'track' });
  return { shapes, stops };
}
const ringAt = (at, r = 0.85) => ({ t: 'circle', at, r, c: 'ansring' });
const rowAt = (k, y) => [(k - 3.5) * ROW_DX, y];

// ------------------------------------------------------------------ the reasons
const ANGLE_WORDS = (k) => (k === 0 ? 'in line with the Sun, on the Sun\'s side of us' : k === 4 ? 'on the far side of us from the Sun'
  : `${PHASES[k].e}° around from the Sun, counting counterclockwise (the way it goes)`);
function phaseReason(k, gotK) {
  const p = PHASES[k];
  let lead = '';
  if (gotK != null && gotK !== k) {
    if (norm360(PHASES[gotK].e + PHASES[k].e) === 0 && k % 4 !== 0) lead = 'Waxing and waning are swapped: the Moon goes round counterclockwise, so the waxing phases come first after new Moon. ';
    else if (angleDiff(PHASES[gotK].e, p.e) === 180) lead = k % 4 === 0 ? 'New and full are swapped. ' : 'That phase belongs on the opposite side of the orbit. ';
  }
  const seen = k === 0 ? 'its lit half faces away from us, so we see none of it'
    : k === 4 ? 'its lit half faces us, so we see all of it'
      : k % 2 === 0 ? 'we see half of its lit half: half the disk' : k === 1 || k === 7 ? 'we see only a sliver of its lit half' : 'we see most of its lit half';
  return `${lead}The Sun always lights the half of the Moon that faces the Sun. Here the Moon is ${ANGLE_WORDS(k)}, so ${seen}: ${aMoon(k)}.`;
}
// a sentence ends with one period, also after "a.m." and "p.m."
const stop = (s) => (s.endsWith('.') ? s : s + '.');
function timeReason(k) {
  if (k === 0) return 'A new Moon is in line with the Sun, so it keeps the Sun\'s hours: it rises about 6 a.m., is highest about noon and sets about 6 p.m.';
  const e = PHASES[k].e, lag = e <= 180 ? `${e}° around from the Sun, so it runs ${e / 15} hours behind the Sun`
    : `${360 - e}° short of catching up with the Sun again, so it runs ${(360 - e) / 15} hours ahead of the Sun`;
  return stop(`${cap(aMoon(k))} is ${lag}: it rises about ${clockNote(rises(k))}, is highest about ${clockNote(highest(k))} and sets about ${clockNote(sets(k))}`);
}

// ------------------------------------------------------------------ level 1: make the phase (top view)
const DAYS = { 1: 4, 2: 7, 3: 11, 4: 15, 5: 18, 6: 22, 7: 26 }; // about how many days after new Moon
const L1 = {
  id: 'make', title: 'Make the phase',
  intro: `Seen from above the North Pole, the Moon goes around the Earth counterclockwise. Sunlight comes from one side, so the Sun always lights the half of the Moon that faces it. The phase is how much of that lit half faces us.`,
  gen(rng, ctx) {
    const kind = ['place', 'pick', 'days'][ctx.n % 3];
    const sunAng = pick(rng, [0, 180]);
    const prevK = +(String(ctx.prevKey || '').split('|')[2] ?? -1);
    if (kind === 'pick') {
      const k = pick(rng, [0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 4, 6].filter((x) => x !== prevK));
      const ang = sunAng + PHASES[k].e, P = small(add([0, 0], dirv(ang), ORBIT)), row = phaseRow(PICK_ROW);
      return {
        key: `pick|${sunAng}|${k}`, kind, sunAng, k, P,
        prompt: `Sunlight comes from the ${sideOf[sunAng]}. The Moon is where it is drawn. What phase do we see from Earth? Slide the marker to it.`,
        alt: `The Earth and the Moon's orbit seen from above, sunlight from the ${sideOf[sunAng]}, and a row of eight Moon phases.`,
        view: [-8, -6.2, 8, 6.2],
        scene: [...shrink(topView(sunAng)).filter((x) => x.s !== 'Earth'), { t: 'label', at: add(small([0, 0]), dirv(sunAng), -1.5), s: 'Earth', c: 'mute' }, ...halfLit(P, 0.42, sunAng, 'moondark', 'moonlit'), { t: 'label', at: add(P, dirv(ang), 0.95), s: 'Moon', c: 'mute' }, ...row.shapes],
        input: { type: 'track', stops: row.stops, start: 0, aria: 'Phase marker', idle: 'Slide the marker to the phase.', hint: 'Slide the marker along the row of phases.' },
      };
    }
    // new, the quarters and full come up twice as often as the crescents and gibbous phases
    const k = pick(rng, (kind === 'days' ? [1, 2, 3, 4, 5, 6, 7, 2, 4, 6] : [0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 4, 6]).filter((x) => x !== prevK));
    const prompt = kind === 'days'
      ? `It is about ${DAYS[k]} days after new Moon (new Moon to new Moon takes about 29½ days). Sunlight comes from the ${sideOf[sunAng]}. Put the Moon on its orbit.`
      : `Sunlight comes from the ${sideOf[sunAng]}. Put the Moon on its orbit where we see ${aMoon(k)} ${pictured(k)}.`;
    return {
      key: `${kind}|${sunAng}|${k}`, kind, sunAng, k,
      prompt,
      alt: `The Earth and the Moon's orbit seen from above, sunlight from the ${sideOf[sunAng]}.`,
      view: TOPVIEW,
      scene: topView(sunAng),
      input: { type: 'point', box: [-7.6, -6, 7.6, 6], step: 0.25, start: [0, -ORBIT], aria: 'The Moon', hint: 'Tap the orbit (the dashed circle) where the Moon must be. Drag to move it.' },
    };
  },
  check(q, a) {
    const k = q.k, want = q.sunAng + PHASES[k].e, P = add([0, 0], dirv(want), ORBIT);
    const reveal = [...halfLit(P, MOON_R, q.sunAng, 'moondark', 'moonlit'), ringAt(P, 0.9), { t: 'line', from: [0, 0], to: P, c: 'ans', dash: true }];
    if (q.kind === 'pick') {
      if (a == null) return { incomplete: 'Slide the marker to a phase first.' };
      if (a === k) return { right: true, reason: `${cap(aMoon(k))}.` };
      return { right: false, reason: phaseReason(k, a), reveal: [ringAt(rowAt(k, PICK_ROW)), { t: 'line', from: small([0, 0]), to: q.P, c: 'ans', dash: true }] };
    }
    if (!a) return { incomplete: 'Tap the orbit to put the Moon on it.' };
    const r = Math.hypot(a[0], a[1]);
    if (r < 2.4) return { incomplete: 'Put the Moon on its orbit, the dashed circle, not on the Earth.' };
    const got = phaseAt(dirOf(a[0], a[1]) - q.sunAng);
    const days = q.kind === 'days' ? `About ${DAYS[k]} days is ${['', 'about a sixth', 'about a quarter', 'a bit over a third', 'about half', 'a bit over half', 'about three quarters', 'most'][k]} of the way round from new Moon. ` : '';
    if (got === k) return { right: true, reason: `${days}${cap(aMoon(k))}.` };
    return { right: false, reason: days + phaseReason(k, got), reveal };
  },
};

// ------------------------------------------------------------------ level 2: when is it up?
// a 24-hour line from midnight to midnight with day and night shaded; stops every 3 hours (both ends are midnight)
const TX = (h) => -6.6 + (13.2 * h) / 24;
function timeline() {
  const shapes = [
    { t: 'poly', pts: [[TX(0), 0], [TX(6), 0], [TX(6), 1.3], [TX(0), 1.3]], c: 'nightband' },
    { t: 'poly', pts: [[TX(6), 0], [TX(18), 0], [TX(18), 1.3], [TX(6), 1.3]], c: 'dayband' },
    { t: 'poly', pts: [[TX(18), 0], [TX(24), 0], [TX(24), 1.3], [TX(18), 1.3]], c: 'nightband' },
    { t: 'line', from: [TX(0), 0], to: [TX(24), 0], c: 'track' },
    { t: 'label', at: [TX(6), 1.85], s: 'sunrise', c: 'small' }, { t: 'label', at: [TX(18), 1.85], s: 'sunset', c: 'small' },
    { t: 'circle', at: [TX(12), 0.65], r: 0.32, c: 'sun' },
  ];
  for (let h = 0; h <= 24; h += 3) shapes.push({ t: 'line', from: [TX(h), -0.25], to: [TX(h), h % 6 ? 0.2 : 0.35], c: 'tick' });
  for (const h of [0, 6, 12, 18, 24]) shapes.push({ t: 'label', at: [TX(h) + (h === 0 ? -0.45 : h === 24 ? 0.45 : 0), -1.6], s: clock(h), c: 'tickl', anchor: h === 0 ? 'start' : h === 24 ? 'end' : 'middle' });
  const stops = [];
  for (let h = 0; h <= 24; h += 3) stops.push({ at: [TX(h), 0], v: h % 24, say: cap(clock(h)) });
  return { shapes, stops };
}
const L2 = {
  id: 'when', title: 'When is it up?',
  intro: `Every day the sky, the Sun and the Moon with it, turns from east to west. The Sun rises about 6 a.m., is highest about noon and sets about 6 p.m. A Moon that is a quarter of the way around from the Sun keeps hours a quarter of a day (6 hours) later.`,
  gen(rng, ctx) {
    const prev = String(ctx.prevKey || '');
    if (ctx.n % 2 === 0) {
      const ev = pick(rng, ['rise', 'high', 'set']);
      const k = pick(rng, [0, 1, 2, 3, 4, 5, 6, 7].filter((x) => `time|${ev}|${x}` !== prev));
      const tl = timeline();
      return {
        key: `time|${ev}|${k}`, kind: 'time', ev, k, want: EVENT[ev](k),
        prompt: ev === 'high' ? `About when is ${aMoon(k)} ${pictured(k)} highest in the sky? Slide the marker to the time.`
          : `About when does ${aMoon(k)} ${pictured(k)} ${ev}? Slide the marker to the time.`,
        alt: 'A day from midnight to midnight, with the daytime from sunrise to sunset shaded.',
        view: [-7.4, -2.3, 7.4, 2.4], scene: tl.shapes,
        input: { type: 'track', stops: tl.stops, start: 4, aria: 'Clock marker', idle: 'Slide the marker to a time.', hint: 'Slide the marker along the day.' },
      };
    }
    // the reverse: a time and an event, which phase? (never the new Moon: we cannot see it)
    const ev = pick(rng, ['rise', 'high', 'high', 'set']);
    const k = pick(rng, [1, 2, 3, 4, 5, 6, 7].filter((x) => `phase|${ev}|${x}` !== prev));
    const t = EVENT[ev](k), row = phaseRow(0);
    const said = { rise: 'rises in the east', high: 'is highest in the sky', set: 'sets in the west' }[ev];
    return {
      key: `phase|${ev}|${k}`, kind: 'phase', ev, k, t,
      prompt: `At about ${clock(t)}, a Moon ${said}. What phase is it? Slide the marker to it.`,
      alt: 'A row of the eight Moon phases.',
      view: [-7.8, -2.5, 7.8, 0.9], scene: row.shapes,
      input: { type: 'track', stops: row.stops, start: 0, aria: 'Phase marker', idle: 'Slide the marker to the phase.', hint: 'Slide the marker along the row of phases.' },
    };
  },
  check(q, a) {
    if (a == null) return { incomplete: 'Slide the marker first.' };
    if (q.kind === 'phase') {
      if (a === q.k) return { right: true, reason: timeReason(q.k) };
      let lead = '';
      if (norm360(PHASES[a].e + PHASES[q.k].e) === 0) lead = 'Waxing and waning are swapped. ';
      else if (q.ev !== 'high' && EVENT[q.ev === 'rise' ? 'set' : 'rise'](a) === q.t) lead = 'Rising and setting are swapped. ';
      return { right: false, reason: `${lead}${timeReason(q.k)}`, reveal: [ringAt(rowAt(q.k, 0))] };
    }
    if (a === q.want) return { right: true, reason: timeReason(q.k) };
    let lead = '';
    if (q.ev !== 'high' && a === EVENT[q.ev === 'rise' ? 'set' : 'rise'](q.k)) lead = q.ev === 'rise' ? 'That is when it sets, not when it rises. ' : 'That is when it rises, not when it sets. ';
    else if (q.k % 4 !== 0 && a === EVENT[q.ev](8 - q.k) && a !== (q.want + 12) % 24) lead = `That is the time for ${aMoon(8 - q.k)}: waxing and waning are swapped. `;
    else if (a === (q.want + 12) % 24) lead = '12 hours off. ';
    const x = TX(q.want === 0 && a > 12 ? 24 : q.want);
    return { right: false, reason: `${lead}${timeReason(q.k)}`, reveal: [{ t: 'line', from: [x, -0.6], to: [x, 1.5], c: 'ans thick' }, { t: 'circle', at: [x, 0], r: 0.3, c: 'ansdot' }] };
  },
};

// ------------------------------------------------------------------ level 3: where is it now? (facing south from 40° N)
// The path across the southern sky: rises due east (left), highest in the south, sets due west (right). Hours from the
// time it is highest, H: −6 rising, −3 partway up in the southeast, 0 highest, 3 partway down in the southwest, 6 setting.
const PW = 6.4, PH = 4.6;
export const pathAt = (H) => { const a = ((H + 6) * 15 * Math.PI) / 180; return [R6(-PW * Math.cos(a)) + 0, R6(PH * Math.sin(a)) + 0]; }; // (+ 0: no -0)
/** How far the Moon's picture is turned at H hours from highest: its lit side always faces the Sun, which is ahead of
 *  it along the path (toward the west) for a waxing Moon and behind it (toward the east) for a waning one. So the
 *  picture turns with the path: upright when highest, lit side down for a waning Moon rising, and for a waxing Moon
 *  setting (Seth, 2026-12-15). Radians, counterclockwise. */
export const skyTurn = (H) => { const a = ((H + 6) * 15 * Math.PI) / 180; return Math.atan2(PH * Math.cos(a), PW * Math.sin(a)); };
/** Where a dot in the picture is: { below: true } under the horizon, else { H } (hours from highest, −6 to 6). */
export function whereIs(p) {
  if (p[1] < -0.5) return { below: true };
  const y = Math.max(0, p[1]), a = Math.atan2(y / PH, -p[0] / PW);
  return { H: R6((a * 180) / Math.PI / 15 - 6), r: Math.hypot(p[0] / PW, y / PH) };
}
const WHERE_WORDS = { '-6': 'rising in the east', '-3': 'partway up in the southeast', 0: 'highest, in the south', 3: 'partway down in the southwest', 6: 'setting in the west' };
function skyScene(t) {
  const arc = []; for (let H = -6; H <= 6.001; H += 0.5) arc.push(pathAt(H));
  const sh = [
    { t: 'poly', pts: [[-7.6, 0], [7.6, 0], [7.6, -3], [-7.6, -3]], c: 'groundfill' },
    { t: 'line', from: [-7.6, 0], to: [7.6, 0], c: 'surface' },
    { t: 'curve', pts: arc, c: 'skypath', dash: true },
    { t: 'label', at: [-6.4, -0.75], s: 'east', c: 'small' }, { t: 'label', at: [0, -0.75], s: 'south', c: 'small' }, { t: 'label', at: [6.4, -0.75], s: 'west', c: 'small' },
    { t: 'label', at: [0, -2.05], s: 'below the horizon: not up', c: 'small' },
  ];
  const Hs = hoursBetween(12, t); // the Sun is highest at noon
  if (Math.abs(Hs) <= 6) sh.push({ t: 'circle', at: pathAt(Hs), r: 0.42, c: 'sun' }, { t: 'label', at: add(pathAt(Hs), [0, 1], 0.95), s: 'Sun', c: 'small' });
  return sh;
}
const L3 = {
  id: 'where', title: 'Where is it now?',
  intro: `You stand at 40° N (like Richmond), facing south: east is on your left, west on your right. The Sun and the Moon both cross the sky along the dashed path, rising in the east, highest in the south, setting in the west. The Sun is drawn when it is up.`,
  gen(rng, ctx) {
    const prev = String(ctx.prevKey || '');
    // a time every 3 hours and a phase (never new: we cannot see it); a fifth of the questions have it below the horizon
    const below = rng() < 0.2;
    const Hs = below ? [-12, -9, 9] : [-6, -3, 0, 3, 6];
    let k, t, H;
    for (let tryNo = 0; tryNo < 30; tryNo++) {
      k = pick(rng, [1, 2, 3, 4, 5, 6, 7]); H = pick(rng, Hs); t = (highest(k) + H + 48) % 24;
      if (!prev.includes(`|${k}|${t}`)) break;
    }
    const kind = ctx.n % 2 === 0 ? 'place' : 'phase';
    if (kind === 'place') {
      return {
        key: `place|${k}|${t}`, kind, k, t, H: Math.abs(H) > 6 ? null : H,
        prompt: `At ${clock(t)}, where is ${aMoon(k)} ${pictured(k)}? Put it in the sky, or on the ground if it is not up.`,
        alt: 'The southern sky from 40° N: east on the left, south in the middle, west on the right, the ground below.',
        view: [-7.6, -3, 7.6, 5.9], scene: skyScene(t),
        input: { type: 'point', box: [-7.4, -2.8, 7.4, 5.6], step: 0.25, start: [0, 2], aria: 'The Moon', hint: 'Tap the sky where the Moon is, or the ground if it is not up. Drag to move it.' },
      };
    }
    // the reverse: the Moon shown in the sky at a time; which phase? (only when it is up)
    if (Math.abs(H) > 6) { H = pick(rng, [-6, -3, 0, 3, 6]); t = (highest(k) + H + 48) % 24; }
    const row = phaseRow(-3.9), M = pathAt(H);
    return {
      key: `phase|${k}|${t}`, kind, k, t, H,
      prompt: `At ${clock(t)}, the Moon is where the circle is: ${WHERE_WORDS[H]}. What phase is it? Slide the marker to it.`,
      alt: 'The southern sky from 40° N with the Moon\'s place circled, and a row of the eight Moon phases.',
      view: [-7.8, -6.3, 7.8, 5.9], scene: [...skyScene(t).filter((s) => !(s.t === 'label' && /not up/.test(s.s))), { t: 'circle', at: M, r: 0.6, c: 'moonmark' }, ...row.shapes],
      input: { type: 'track', stops: row.stops, start: 0, aria: 'Phase marker', idle: 'Slide the marker to the phase.', hint: 'Slide the marker along the row of phases.' },
    };
  },
  check(q, a) {
    const k = q.k;
    const why = (lead) => `${lead}${timeReason(k)} So at ${clock(q.t)} it is ${q.H == null ? 'below the horizon' : WHERE_WORDS[q.H]}.`; // (clock words never end the sentence here)
    if (q.kind === 'phase') {
      if (a == null) return { incomplete: 'Slide the marker to a phase first.' };
      // after any answer the Moon is drawn where it is, as it looks there (turned so its lit side faces the Sun), and a
      // right answer stays on screen until Next question (Seth, 2026-12-15)
      const seen = moonFace(pathAt(q.H), 0.6, PHASES[k].e, '', skyTurn(q.H));
      if (a === k) return { right: true, stay: true, reason: why(''), after: seen };
      const lead = norm360(PHASES[a].e + PHASES[k].e) === 0 ? 'Waxing and waning are swapped: the sky turns from east to west, so a Moon in the east at this hour comes later in the month than one in the west. ' : '';
      return { right: false, reason: why(lead), reveal: [ringAt(rowAt(k, -3.9))], after: seen };
    }
    if (!a) return { incomplete: 'Tap the sky (or the ground) to put the Moon there.' };
    const w = whereIs(a);
    if (!w.below && w.r < 0.35) return { incomplete: 'Put the Moon on its path across the sky (the dashed arc), or on the ground if it is not up.' };
    // How close is close enough: a crescent or gibbous Moon is anything between a quarter and new or full, so its place
    // is a stretch of the path (2.5 hours either side, short of the neighboring quarter and full or new places 3 hours
    // away); new, the quarters and full are exact phases, 1.5 hours either side (Seth, 2026-12-15).
    const tol = k % 2 ? 2.5 : 1.5;
    const right = q.H == null ? !!w.below : !w.below && Math.abs(w.H - q.H) <= tol;
    const P = q.H == null ? [0, -1.4] : pathAt(q.H);
    const band = []; if (q.H != null) for (let H = Math.max(-6, q.H - tol); H <= Math.min(6, q.H + tol) + 1e-9; H += 0.25) band.push(pathAt(H));   // the stretch that counts
    const reveal = q.H == null ? [{ t: 'label', at: [0, -1.4], s: 'not up', c: 'ans' }, ringAt([0, -1.4], 0.7)] : [...moonFace(P, 0.5, PHASES[k].e, '', skyTurn(q.H)), ringAt(P, 0.8)];
    const after = q.H == null ? [] : [{ t: 'curve', pts: band, c: 'ansband' }];   // the shaded stretch, shown after any answer
    if (right) return { right: true, stay: true, reason: why(''), after: q.H == null ? after : [...after, ...moonFace(P, 0.5, PHASES[k].e, '', skyTurn(q.H))] };
    let lead = '';
    if (!w.below && q.H != null && Math.abs(q.H) >= 3 && Math.abs(w.H + q.H) <= 1.5) lead = 'East and west are swapped: everything in the sky moves from east (left) to west (right). ';
    else if (w.below && q.H != null) lead = 'It is up. ';
    else if (!w.below && q.H == null) lead = 'It is not up at this hour. ';
    return { right: false, reason: why(lead), reveal, after };
  },
};

export default { id: 'moonphases', title: TITLE, medals: MEDALS, base: 0, levels: [L1, L2, L3] };
