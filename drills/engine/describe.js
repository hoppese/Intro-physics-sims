// drills/engine/describe.js: a picture's shapes said in words, for a screen reader, when the question has no `alt` of its
// own. It says only what the picture shows (the labeled arrows, marked angles, dots, the way something goes around, the
// other lettering), never the answer: a question's scene is what is drawn BEFORE an answer. Pure: tested in Node.

/** A label's markup in plain words: '{v:F}{s:G}' -> 'F sub G', '10{p:-3}' -> '10 to the -3', '{h:x}' -> 'x-hat'. */
export const plain = (s) => String(s ?? '').replace(/\{(v|h|i|s|p):([^}]*)\}/g, (_, k, t) => (k === 's' ? ` sub ${t}` : k === 'p' ? ` to the ${t}` : k === 'h' ? `${t}-hat` : t)).replace(/\s+/g, ' ').trim();

const deg = (dx, dy) => (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360;
const n1 = (x) => String(+(Math.round(x * 10) / 10).toFixed(1)).replace('-', '−').replace(/^−0$/, '0');
const at = (p) => `(${n1(p[0])}, ${n1(p[1])})`;
const EXACT = { 0: 'right', 90: 'up', 180: 'left', 270: 'down' };
/** A direction in words: 'up', 'right and up, about 30° above horizontal' (to the nearest 5°, as good as an eye). */
export function toward(dx, dy) {
  const a = (Math.round(deg(dx, dy) / 5) * 5) % 360;
  if (EXACT[a]) return EXACT[a];
  const up = a < 180, right = a < 90 || a > 270, steep = Math.min(a % 180, 180 - (a % 180));
  return `${right ? 'right' : 'left'} and ${up ? 'up' : 'down'}, about ${steep}° ${up ? 'above' : 'below'} horizontal`;
}
const side = (dx, dy) => ['right', 'upper right', 'top', 'upper left', 'left', 'lower left', 'bottom', 'lower right'][Math.round(deg(dx, dy) / 45) % 8];
const THINGS = { ramp: 'a ramp', wall: 'a wall', water: 'water' };   // shapes worth naming; people and trucks are in the question's words

export function describe(scene) {
  const out = [], used = new Set(), grid = scene.some((s) => s.t === 'grid'), labels = scene.filter((s) => s.t === 'label');
  const near = (p) => labels.filter((l) => !/tick|ax/.test(l.c || '')).map((l) => [Math.hypot(l.at[0] - p[0], l.at[1] - p[1]), l]).filter(([d]) => d < 1.3).sort((a, b) => a[0] - b[0])[0]?.[1];
  const pivot = scene.find((s) => s.t === 'circle' && s.c === 'center')?.at;
  // the end of the arrow that is on the turning thing: a marked point there, else the nearer end to the pivot
  const touches = (s) => {
    const gap = (p) => Math.hypot(p[0] - pivot[0], p[1] - pivot[1]), dots = scene.filter((c) => c.t === 'circle' && c.at !== pivot && c.r < 0.5);
    const p = [s.to, s.from].find((e) => dots.some((c) => Math.hypot(c.at[0] - e[0], c.at[1] - e[1]) < 0.25)) || (gap(s.to) < gap(s.from) ? s.to : s.from);
    return gap(p) < 0.3 ? null : [gap(p), side(p[0] - pivot[0], p[1] - pivot[1])];
  };
  if (grid) out.push(`a square grid${scene.some((s) => s.t === 'axes') ? ' with x and y axes through (0, 0)' : ''} (places are counted in its squares)`);
  else if (scene.some((s) => s.t === 'axes')) out.push('x and y axes');
  for (const s of scene) {
    if (s.t === 'poly' && THINGS[s.c] && !used.has(s.c)) {
      used.add(s.c);
      let t = THINGS[s.c];
      if (s.c === 'ramp') { const top = s.pts.reduce((a, p) => (p[1] > a[1] ? p : a)), mid = s.pts.reduce((a, p) => a + p[0], 0) / s.pts.length; t += ` that rises to the ${top[0] > mid ? 'right' : 'left'}`; }
      out.push(t);
    } else if (s.t === 'arrow' && (s.label || s.c === 'given')) {
      // a force on something that turns: its letter may stand by itself near an end, and where it acts matters
      const l = s.label ? null : near(s.from) || near(s.to), turn = s.c === 'given' && pivot && touches(s);
      if (l) used.add(l);
      out.push(`an arrow${s.label || l ? ` labeled ${plain(s.label || l.s)}` : ''} ${grid ? `from ${at(s.from)} to ${at(s.to)}` : `pointing ${toward(s.to[0] - s.from[0], s.to[1] - s.from[1])}`}${turn ? `, acting ${n1(turn[0])} units from the pivot, on its ${turn[1]} side` : ''}`);
    } else if (s.t === 'arc' && s.label) {
      out.push(`an angle labeled ${plain(s.label)}, from the line pointing ${toward(Math.cos(s.a0 * Math.PI / 180), Math.sin(s.a0 * Math.PI / 180))}, turning ${s.a1 > s.a0 ? 'counterclockwise' : 'clockwise'}`);
    } else if (s.t === 'arc' && s.head && s.c === 'sense') out.push(`an arrow showing it goes around ${s.a1 > s.a0 ? 'counterclockwise' : 'clockwise'}`);
    else if (s.t === 'circle' && grid) {
      const l = near(s.at); if (l) used.add(l);
      if (l || s.c === 'ball') out.push(`a dot${l ? ` labeled ${plain(l.s)}` : ''} at ${at(s.at)}`);
    } else if (s.t === 'circle' && (s.c === 'obj' || s.c === 'ball')) {
      const round = scene.find((c) => c.t === 'circle' && c !== s && c.r > 1.5 && Math.abs(Math.hypot(s.at[0] - c.at[0], s.at[1] - c.at[1]) - c.r) < 0.3);
      if (round) { const dx = s.at[0] - round.at[0], dy = s.at[1] - round.at[1]; out.push(`the object on the circle at the ${side(dx, dy)}; from the center toward it is ${toward(dx, dy)}`); }
    }
  }
  const ticks = scene.filter((s) => /tick|axt/.test(s.c || '') && (s.t === 'label' || s.t === 'frac')).map((s) => (s.t === 'frac' ? `${plain(s.top)}/${plain(s.bot)}` : plain(s.s)));
  const rest = labels.filter((l) => !used.has(l) && !/tick|axt|axl/.test(l.c || '')).map((l) => plain(l.s)).filter(Boolean);
  if (ticks.length) out.push(`lettering on the axis or scale: ${ticks.join(', ')}`);
  if (rest.length) out.push(`${out.length ? 'other ' : 'this '}lettering: ${[...new Set(rest.map((t) => t.replace(/,$/, '')))].join(', ')}`);
  return out.length ? `The picture shows ${out.join('; ')}.` : 'A drawing of the situation in the question, with no lettering.';
}

/** What a drawn answer arrow is now, in words (slot and value as in arrow.js). */
export function arrowSaid(s, v) {
  const name = s.aria || 'Arrow', q = (n) => `${n1(Math.abs(n))} square${Math.abs(n) === 1 ? '' : 's'}`;
  if (!v) return `${name} removed.`;
  if (s.grid) return `${name} drawn: ${[v.x && `${q(v.x)} ${v.x > 0 ? 'right' : 'left'}`, v.y && `${q(v.y)} ${v.y > 0 ? 'up' : 'down'}`].filter(Boolean).join(', ')}.`;
  return `${name} drawn: pointing ${toward(v.x, v.y)}${s.step || s.axis != null ? `, ${q(v.len)} long` : ''}.`;
}
