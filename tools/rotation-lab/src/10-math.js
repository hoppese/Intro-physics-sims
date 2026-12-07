// =====================================================================
// Small helpers every other file leans on: 2D vectors (V), angles (Angle),
// and number formatting (Fmt). SI throughout: m, kg, s, N, rad (angles a
// student types are in degrees). Counter-clockwise is positive, so a
// positive torque or angular velocity points out of the page.
// =====================================================================
const V = {
  O: { x: 0, y: 0 },
  add: (a, b) => ({ x: a.x + b.x, y: a.y + b.y }),
  sub: (a, b) => ({ x: a.x - b.x, y: a.y - b.y }),
  mul: (a, k) => ({ x: a.x * k, y: a.y * k }),
  dot: (a, b) => a.x * b.x + a.y * b.y,
  cross: (a, b) => a.x * b.y - a.y * b.x,
  len: (a) => Math.hypot(a.x, a.y),
  dist: (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  unit: (a) => { const l = Math.hypot(a.x, a.y) || 1; return { x: a.x / l, y: a.y / l }; },
  left: (a) => ({ x: -a.y, y: a.x }),
  at: (p, d, t) => ({ x: p.x + d.x * t, y: p.y + d.y * t }),
  // the unit vector at `deg` degrees (times r); multiples of 90 come out exact
  polar(deg, r) { const t = deg * Math.PI / 180, k = r == null ? 1 : r, fix = (v) => (Math.abs(v) < 1e-15 ? 0 : Math.abs(Math.abs(v) - 1) < 1e-15 ? Math.sign(v) : v);
    return { x: fix(Math.cos(t)) * k, y: fix(Math.sin(t)) * k }; },
  rot(a, rad) { const c = Math.cos(rad), s = Math.sin(rad); return { x: a.x * c - a.y * s, y: a.x * s + a.y * c }; },
  toSeg(p, a, b) { const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy; let t = l2 ? ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2 : 0; t = Math.max(0, Math.min(1, t));
    return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy); },
};

const Angle = {
  rad: (deg) => deg * Math.PI / 180,
  deg: (rad) => rad * 180 / Math.PI,
  of: (v) => Math.atan2(v.y, v.x) * 180 / Math.PI,
  // sine and cosine of an angle in degrees, exact at multiples of 90 (sin 180° is 0, not 1.2e-16)
  sin(deg) { const v = Math.sin(deg * Math.PI / 180); return Math.abs(v) < 1e-15 ? 0 : Math.abs(Math.abs(v) - 1) < 1e-15 ? Math.sign(v) : v; },
  cos(deg) { const v = Math.cos(deg * Math.PI / 180); return Math.abs(v) < 1e-15 ? 0 : Math.abs(Math.abs(v) - 1) < 1e-15 ? Math.sign(v) : v; },
  // into (-180, 180]
  wrap(deg) { let a = deg % 360; if (a <= -180) a += 360; if (a > 180) a -= 360; return Math.round(a * 1e6) / 1e6; },
};

const Fmt = {
  MINUS: '−',
  none: '– – –',
  HIDE: '•••',
  num(x, d) { if (!isFinite(x)) return Fmt.none; const p = Math.pow(10, d == null ? 2 : d), r = Math.round(x * p) / p; return (r < 0 ? Fmt.MINUS : '') + String(Math.abs(r)); },
  fix(x, d) { if (!isFinite(x)) return Fmt.none; const s = Math.abs(x).toFixed(d == null ? 2 : d); return (x < 0 && Number(s) !== 0 ? Fmt.MINUS : '') + s; },
  // three significant figures (n), the way a worked answer is quoted; never "-0", never e-notation
  sig(x, n) { if (!isFinite(x)) return Fmt.none; if (Math.abs(x) < 1e-12) return '0'; n = n || 3; const d = Math.max(0, n - 1 - Math.floor(Math.log10(Math.abs(x) * (1 + 1e-12)))); return Fmt.fix(x, Math.min(d, 6)); },
  // a value with its unit; anything under `tiny` reads 0
  q(x, unit, n, tiny) { return Fmt.sig(Math.abs(x) < (tiny || 5e-7) ? 0 : x, n) + (unit ? ' ' + unit : ''); },
  deg(x, d) { return Fmt.fix(x, d == null ? 0 : d) + '°'; },
  time(t) { return Fmt.fix(t, 2) + ' s'; },
  // a number for a text box: plain digits, at most 4 decimals, a hyphen minus (it is typed back in)
  plain(x) { if (!isFinite(x)) return ''; const r = Math.round(x * 1e4) / 1e4; return String(Math.abs(r) < 1e-9 ? 0 : r); },
  // six significant figures, for the state summary
  r6(x) { return !isFinite(x) ? null : Math.abs(x) < 1e-12 ? 0 : Number(Number(x).toPrecision(6)); },
};
