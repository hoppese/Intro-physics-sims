// drills/skymotion/drill.js: PHYS 115 (astronomy) drill, "Which way do the stars move?". Three levels; each has a
// question maker (gen) and a checker (check). No page code here: the tests run it in Node.
//
// The sky is computed, not drawn by hand: a star is a direction in the observer's frame (east, north, up), the sky turns
// once a day about the celestial pole (east to west, because the Earth turns west to east), and the picture is the
// view facing north, east, south or west (a gnomonic projection, so the horizon is a straight line). The right answer
// is the direction, in the picture, from where the star is now to where it is one hour (15°) later.
// Course sources: bridge s1-01 and s1-02 (the sky turns around the celestial pole; looking north from Richmond the stars
// circle Polaris counterclockwise; facing east they rise at a slant; facing south they cross from left to right).
import { pick, angleDiff, norm360, dirOf } from '../engine/rand.js';

export const TITLE = 'Which way do the stars move?';
export const MEDALS = [
  { id: 'bronze', name: 'Bronze', streak: 3, credit: 0.5 },
  { id: 'silver', name: 'Silver', streak: 4, credit: 0.75 },
  { id: 'gold', name: 'Gold', streak: 5, credit: 1 },
];
export const TOL = 25; // degrees either side of the star's real direction that still count as right

export const PLACES = {
  north: { lat: 40, words: '40° N (like Richmond)' },
  equator: { lat: 0, words: 'the equator' },
  south: { lat: -40, words: '40° S (like Wellington, New Zealand)' },
};
export const FACES = { north: 0, east: 90, south: 180, west: 270 };
const LEFT = { north: 'west', east: 'north', south: 'east', west: 'south' };
const RIGHT = { north: 'east', east: 'south', south: 'west', west: 'north' };

// ------------------------------------------------------------------ the sky as vectors (east, north, up)
const rad = (d) => (d * Math.PI) / 180;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** A direction from altitude and azimuth (degrees; azimuth 0 north, 90 east). */
export const fromAltAz = (alt, az) => [Math.cos(rad(alt)) * Math.sin(rad(az)), Math.cos(rad(alt)) * Math.cos(rad(az)), Math.sin(rad(alt))];
/** The north celestial pole at latitude lat (below the northern horizon when lat < 0). */
export const pole = (lat) => [0, Math.cos(rad(lat)), Math.sin(rad(lat))];
/** Where direction p is after the sky turns for `hours` (east to west: clockwise seen from above the north celestial pole). */
export function turn(p, lat, hours) {
  const k = pole(lat).map((x) => -x), t = rad(15 * hours), c = Math.cos(t), s = Math.sin(t), kxp = cross(k, p), kp = dot(k, p);
  return [0, 1, 2].map((i) => p[i] * c + kxp[i] * s + k[i] * kp * (1 - c));
}
export const altOf = (p) => (Math.asin(Math.max(-1, Math.min(1, p[2]))) * 180) / Math.PI;

// ------------------------------------------------------------------ the picture: facing az, looking up h0
export const SC = 6; // picture units per unit of tan(angle from the center)
export function camera(faceAz, h0, sc = SC) {
  const c = fromAltAz(h0, faceAz), r = [Math.cos(rad(faceAz)), -Math.sin(rad(faceAz)), 0], u = cross(r, c);
  return { c, r, u, h0, sc, proj: (p) => { const z = dot(p, c); return z <= 0.05 ? null : [(sc * dot(p, r)) / z, (sc * dot(p, u)) / z]; } };
}
const r6 = (n) => Math.round(n * 1e6) / 1e6;
const VIEW = [-7.4, -4.7, 7.4, 5.6];
/** Does the pole (north or south) show in this view? Returns its place in the picture, or null. */
function poleIn(cam, lat) {
  for (const sgn of [1, -1]) {
    const P = pole(lat).map((x) => x * sgn);
    if (P[2] < -0.01) continue;
    const xy = cam.proj(P);
    if (xy && Math.abs(xy[0]) < 6.5 && xy[1] < 5) return { xy, which: sgn > 0 ? 'north' : 'south' };
  }
  return null;
}

// ------------------------------------------------------------------ one situation: place, facing, and the textbook answer
/** The kind of motion seen: 'circle' (around a pole), 'rise', 'set', or 'across'. */
export function motionKind(place, face) {
  const lat = PLACES[place].lat;
  if (face === 'east') return 'rise';
  if (face === 'west') return 'set';
  if (lat === 0) return 'circle';
  return (lat > 0) === (face === 'north') ? 'circle' : 'across';
}
/** Clockwise or counterclockwise around the pole you see (face north: the north pole; south: the south pole). */
export const circleSense = (face) => (face === 'north' ? 'counterclockwise' : 'clockwise');
/** The slant of rising (and setting) paths in the picture: 'right', 'straight', 'left'. */
export function slant(place, face) {
  const lat = PLACES[place].lat;
  if (lat === 0) return 'straight';
  // rising paths lean toward the equator side of the sky (south from the north, north from the south); setting
  // paths slide down toward the pole side
  const towardSouth = lat > 0;
  if (face === 'east') return towardSouth ? 'right' : 'left';
  return towardSouth ? 'right' : 'left'; // setting paths slide down toward the pole side: north, on your right facing west
}
/** Across the sky (facing the equator side): stars go from east to west, which is left to right facing south. */
export const acrossWay = (face) => (face === 'south' ? 'left to right' : 'right to left');

function reasonFor(place, face) {
  const where = PLACES[place].words, lat = PLACES[place].lat, k = motionKind(place, face);
  if (k === 'circle') {
    if (lat === 0) return face === 'north'
      ? 'At the equator the north celestial pole sits on the horizon, due north. The stars circle it counterclockwise, so you see the top halves of the circles: rising on the right (east), setting on the left (west).'
      : 'At the equator the south celestial pole sits on the horizon, due south. The stars circle it clockwise, so you see the top halves of the circles: rising on the left (east), setting on the right (west).';
    return face === 'north'
      ? `From ${where}, facing north, the stars circle the north celestial pole (near Polaris) counterclockwise, once a day.`
      : `From ${where}, facing south, the stars circle the south celestial pole clockwise, once a day. (No bright star marks that pole.)`;
  }
  if (k === 'across') return face === 'south'
    ? `Facing south from ${where}, east is on your left and west on your right. Stars rise on the left, are highest due south, and set on the right: they move left to right.`
    : `From ${where} the Sun and the stars cross the northern sky. Facing north, east is on your right and west on your left, so they move right to left: rising on the right, highest due north, setting on the left.`;
  const sl = slant(place, face);
  if (k === 'rise') return lat === 0
    ? 'At the equator the celestial poles sit on the north and south horizon, so stars rise straight up in the east.'
    : `Stars rise in the east. From ${where} their paths lean toward the ${lat > 0 ? 'south' : 'north'}, which is on your ${sl} when you face east: up and to the ${sl}.`;
  return lat === 0
    ? 'At the equator the celestial poles sit on the north and south horizon, so stars set straight down in the west.'
    : `Stars set in the west. From ${where} they slide down toward the ${lat > 0 ? 'north' : 'south'}, which is on your ${sl} when you face west: down and to the ${sl}.`;
}

// the textbook direction (degrees in the picture) for rising and setting views, used to keep every star a fair example
const SLANT_DIR = { rise: { right: 50, straight: 90, left: 130 }, set: { right: 310, straight: 270, left: 230 } };

/** Make one question's sky: a marked star and its direction over the next hour, a few other stars, the pole if seen. */
export function makeSky(rng, place, face) {
  const lat = PLACES[place].lat, k = motionKind(place, face), faceAz = FACES[face];
  const circling = k === 'circle' && lat !== 0;
  // Facing east or west the picture is a narrow piece of sky straight ahead (about 26° either side, up to about 32°),
  // so the rising or setting stars all slant the same way and none of the northern or southern sky's arcs creep in
  // (Seth, 2026-12-15). Facing north or south it is the wide view, where the arcs belong.
  const narrow = k === 'rise' || k === 'set';
  // Facing the equator side (south from 40° N), and north or south from the equator, the picture is the lower sky,
  // up to about 50°: nearer the zenith a flat picture of the sky stretches, and stars that are really going down
  // toward the west looked as if they were climbing (Seth, 2026-12-15). Around a pole it stays the wide view.
  const cam = narrow ? camera(faceAz, 12.5, 15) : circling ? camera(faceAz, 30) : camera(faceAz, 18, 9);
  const P = poleIn(cam, lat);
  const horizonY = r6(-cam.sc * Math.tan(rad(cam.h0)));
  let star = null;
  for (let tryNo = 0; tryNo < 400 && !star; tryNo++) {
    const low = k === 'rise' || k === 'set';
    const alt = low ? 5 + rng() * 20 : circling ? 10 + rng() * 52 : 8 + rng() * 36, daz = (rng() * 2 - 1) * (low ? 17 : circling ? 40 : 32);
    const p = fromAltAz(alt, faceAz + daz), q = turn(p, lat, 1);
    const a = cam.proj(p), b = cam.proj(q);
    if (!a || !b) continue;
    if (Math.abs(a[0]) > 5.6 || a[1] > 4.8 || a[1] < horizonY + 0.5) continue;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (narrow && (Math.abs(b[0]) > 7 || b[1] > 5.3 || b[1] < horizonY + 0.2)) continue; // an hour later it is still in the picture
    if (len < 0.6) continue; // close to a pole: hardly moves in an hour
    if (P && Math.hypot(a[0] - P.xy[0], a[1] - P.xy[1]) < 1.4) continue;
    const want = dirOf(b[0] - a[0], b[1] - a[1]);
    if (low && angleDiff(want, SLANT_DIR[k][slant(place, face)]) > 12) continue;
    if (k === 'across' && Math.abs(a[0]) < 0.8 && angleDiff(want, face === 'south' ? 0 : 180) > 15) continue;
    star = { at: [r6(a[0]), r6(a[1])], later: [r6(b[0]), r6(b[1])], want: r6(want) };
  }
  if (!star) throw new Error(`no star found for ${place} ${face}`);
  // a few other stars, away from the marked one
  const others = [];
  for (let tryNo = 0; tryNo < 500 && others.length < (narrow ? 46 : 30); tryNo++) {   // about twice as many as at first: less empty sky (Seth, 2026-12-15)
    const xy = [r6(-7 + rng() * 14), r6(horizonY + 0.4 + rng() * (5.3 - horizonY))];
    if (Math.hypot(xy[0] - star.at[0], xy[1] - star.at[1]) < 2.2) continue;
    if (P && Math.hypot(xy[0] - P.xy[0], xy[1] - P.xy[1]) < 0.8) continue;
    others.push(xy);
  }
  // how this part of the sky really moves (Seth, 2026-12-15: make the stars themselves move and leave trails): each
  // star in the picture is taken as a real direction in the sky, the sky is turned for two hours, and its path is
  // kept for as long as it stays in the picture and above the horizon. Played after an answer (trailShapes).
  const inv = ([x, y]) => { const v = [0, 1, 2].map((k) => cam.c[k] + (x / cam.sc) * cam.r[k] + (y / cam.sc) * cam.u[k]), n = Math.hypot(...v); return v.map((q) => q / n); };
  const trails = [];
  for (const xy of [star.at, ...others]) {
    const p0 = inv(xy), pts = [];
    const span = narrow ? 1.2 : 2;   // hours of sky played: less in the narrow view, where an hour crosses much of the picture
    for (let h = 0; h <= span + 0.001; h += span / 20) {
      const q = cam.proj(turn(p0, lat, h));
      if (!q || Math.abs(q[0]) > 7.3 || q[1] > 5.5 || q[1] < horizonY) break;
      pts.push([r6(q[0]), r6(q[1])]);
    }
    if (pts.length >= 3) trails.push(pts);
  }
  return { P, horizonY, star, others, trails };
}
/** The moving stars: each runs along its path, drawing its trail (the circled star first, a little heavier). */
const trailShapes = (sky, marked = true) => (sky.trails || []).map((pts, k) => ({ t: 'trail', pts, c: k || !marked ? 'startrail' : 'startrail main', r: k || !marked ? 0.07 : 0.13, dur: 6 }));

function skyShapes(sky, place, face, { marked = true } = {}) {
  const y = sky.horizonY, sh = [
    { t: 'poly', pts: [[-7.4, y], [7.4, y], [7.4, 5.6], [-7.4, 5.6]], c: 'skyfill' },
    ...sky.others.map((xy, i) => ({ t: 'circle', at: xy, r: i % 3 ? 0.06 : 0.1, c: 'bgstar' })),
    { t: 'poly', pts: [[-7.4, y], [7.4, y], [7.4, -4.7], [-7.4, -4.7]], c: 'groundfill' },
    { t: 'line', from: [-7.4, y], to: [7.4, y], c: 'surface' },
    { t: 'label', at: [0, y - 0.75], s: face, c: 'axt' },
    { t: 'label', at: [-7.1, y - 0.75], s: `← ${LEFT[face]}`, c: 'small', anchor: 'start' },
    { t: 'label', at: [7.1, y - 0.75], s: `${RIGHT[face]} →`, c: 'small', anchor: 'end' },
  ];
  if (sky.P) {
    const [px, py] = sky.P.xy;
    sh.push({ t: 'line', from: [px - 0.3, py], to: [px + 0.3, py], c: 'polemark' }, { t: 'line', from: [px, py - 0.3], to: [px, py + 0.3], c: 'polemark' },
      { t: 'label', at: [px, py + (py > y + 0.6 ? 0.65 : 0.85)], s: `${sky.P.which} celestial pole`, c: 'small' });
  }
  if (marked) sh.push({ t: 'circle', at: sky.star.at, r: 0.2, c: 'star' }, { t: 'circle', at: sky.star.at, r: 0.45, c: 'starring' });
  return sh;
}

// ------------------------------------------------------------------ questions
const CHOICES = {
  circle: ['Counterclockwise', 'Clockwise'],
  rise: ['Up and to the right', 'Straight up', 'Up and to the left'],
  set: ['Down and to the right', 'Straight down', 'Down and to the left'],
  across: ['Left to right', 'Right to left'],
};
function rightChoice(place, face) {
  const k = motionKind(place, face);
  if (k === 'circle') return circleSense(face) === 'counterclockwise' ? 0 : 1;
  if (k === 'across') return acrossWay(face) === 'left to right' ? 0 : 1;
  return { right: 0, straight: 1, left: 2 }[slant(place, face)];
}
const ASK = {
  circle: (face) => `Which way do the stars circle the ${face === 'north' ? 'north' : 'south'} celestial pole?`,
  rise: () => 'Which way do stars move as they rise?',
  set: () => 'Which way do stars move as they set?',
  across: () => 'Which way do the stars cross this part of the sky?',
};

function makeLevel(id, title, intro, places) {
  return {
    id, title, intro,
    gen(rng, ctx) {
      const kind = ctx.n % 3 === 2 ? 'choose' : 'draw';
      const prev = String(ctx.prevKey || '').split('|');
      let place, face;
      for (let tryNo = 0; tryNo < 20; tryNo++) {
        place = pick(rng, places); face = pick(rng, Object.keys(FACES));
        if (!(prev[1] === place && prev[2] === face)) break;
      }
      const sky = makeSky(rng, place, face);
      const where = PLACES[place].words, mk = motionKind(place, face);
      const base = { place, face, sky, view: VIEW, alt: `The sky facing ${face} from ${where}, with the horizon at the bottom.` };
      if (kind === 'choose') {
        const options = CHOICES[mk];
        return { ...base, key: `choose|${place}|${face}`, kind, mk, options, answer: rightChoice(place, face),
          prompt: `You face <b>${face}</b> from <b>${where}</b>. ${ASK[mk](face)}`,
          scene: skyShapes(sky, place, face, { marked: false }), input: { type: 'choice', options } };
      }
      const s = sky.star;
      return { ...base, key: `draw|${place}|${face}|${s.at.map((x) => x.toFixed(1)).join(',')}`, kind, mk, want: s.want,
        prompt: `You face <b>${face}</b> from <b>${where}</b>. Draw the direction the circled star moves over the next hour.`,
        scene: skyShapes(sky, place, face),
        input: { type: 'arrows', slots: [{ id: 'd', at: s.at, maxLen: 3, minLen: 1, keyLen: 2, aria: 'The direction the star moves' }], hint: 'Drag from the circled star to draw the arrow. Drag again to change it.' } };
    },
    check(q, a) {
      const why = reasonFor(q.place, q.face);
      if (q.kind === 'choose') {
        if (a == null || a < 0) return { incomplete: 'Choose one answer first.' };
        const after = trailShapes(q.sky, false);   // no star is circled in these questions
        if (a === q.answer) return { right: true, reason: why, after };
        let lead = '';
        if (q.mk === 'circle' || q.mk === 'across') lead = 'The other way round: the sky turns from east to west. ';
        else if (Math.abs(a - q.answer) === 2) lead = 'That is the slant seen from the other hemisphere. ';
        return { right: false, reason: lead + why, after };
      }
      const d = a?.d;
      if (!d) return { incomplete: 'Draw an arrow first: drag from the star.' };
      const s = q.sky.star, off = angleDiff(d.dir, q.want);
      const moving = trailShapes(q.sky);
      if (off <= TOL) return { right: true, reason: why, after: moving };
      let lead = '';
      if (angleDiff(d.dir, q.want + 180) <= 35) lead = 'Right path, wrong way: the sky turns from east to west. ';
      else if ((q.mk === 'rise' || q.mk === 'set') && angleDiff(d.dir, 180 - q.want) <= TOL && slant(q.place, q.face) !== 'straight') lead = 'That is the slant seen from the other hemisphere. ';
      else if ((q.mk === 'rise' || q.mk === 'set') && slant(q.place, q.face) === 'straight' && angleDiff(d.dir, q.want) <= 60) lead = 'Not slanted: at the equator the paths are square to the horizon. ';
      const len = 2.2, tip = [s.at[0] + len * Math.cos(rad(q.want)), s.at[1] + len * Math.sin(rad(q.want))];
      return { right: false, reason: lead + why, reveal: [{ t: 'arrow', from: s.at, to: tip, c: 'ans' }, { t: 'circle', at: s.later, r: 0.16, c: 'ansdot' }], after: moving };
    },
  };
}

const L1 = makeLevel('north', 'Northern sky (40° N)',
  `The Earth turns west to east, so the whole sky turns east to west around the celestial pole, once a day. You stand at 40° N, like Richmond, where the north celestial pole (near Polaris) is 40° above the northern horizon.`,
  ['north']);
const L2 = makeLevel('southequator', 'The equator and the south',
  `The same sky seen from the equator, where both celestial poles sit on the horizon, and from 40° S, where the south celestial pole is 40° above the southern horizon and the north celestial pole is out of sight.`,
  ['equator', 'south']);
const L3 = makeLevel('anywhere', 'Anywhere',
  `North, the equator or south, facing any way. Picture where the celestial pole is, then which way the sky turns around it.`,
  ['north', 'equator', 'south']);

export default { id: 'skymotion', title: TITLE, medals: MEDALS, base: 0, levels: [L1, L2, L3] };
