// =====================================================================
// Small helpers every other file leans on: 2D vectors (V), number
// formatting (Fmt) and a few constants. SI throughout (m, kg, s, N, Hz);
// the panel shows lengths in cm where that reads better, but every number
// stored or reported is SI.
// =====================================================================
const TAU = 2 * Math.PI;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const r6 = (x) => (typeof x === 'number' ? (isFinite(x) ? (Math.abs(x) < 1e-12 ? 0 : Number(x.toPrecision(6))) : null) : x);
const V = {
  add: (a, b) => ({ x: a.x + b.x, y: a.y + b.y }),
  sub: (a, b) => ({ x: a.x - b.x, y: a.y - b.y }),
  mul: (a, k) => ({ x: a.x * k, y: a.y * k }),
  dot: (a, b) => a.x * b.x + a.y * b.y,
  len: (a) => Math.hypot(a.x, a.y),
  dist: (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  unit: (a) => { const l = Math.hypot(a.x, a.y) || 1; return { x: a.x / l, y: a.y / l }; },
  left: (a) => ({ x: -a.y, y: a.x }),
  at: (p, d, t) => ({ x: p.x + d.x * t, y: p.y + d.y * t }),
};
// the arithmetic-geometric mean (for the pendulum's exact period: T = T₀ / agm(1, cos(θ₀/2)))
const agm = (a, b) => { for (let i = 0; i < 40 && Math.abs(a - b) > 1e-15 * a; i++) [a, b] = [(a + b) / 2, Math.sqrt(a * b)]; return (a + b) / 2; };

const Fmt = {
  MINUS: '−', none: '–', HIDE: '•••',
  fix(x, d) { if (!isFinite(x)) return Fmt.none; const s = Math.abs(x).toFixed(d == null ? 2 : d); return (x < 0 && Number(s) !== 0 ? Fmt.MINUS : '') + s; },
  // n significant figures; never "-0", never e-notation (×10ⁿ outside 10⁻³ .. 10⁶)
  sig(x, n) { if (!isFinite(x)) return Fmt.none; n = n || 3; if (Math.abs(x) < 1e-12) return '0'; const e = Math.floor(Math.log10(Math.abs(x) * (1 + 1e-12)));
    if (e < -3 || e > 6) { const m = x / Math.pow(10, e); return Fmt.fix(m, n - 1) + '×10' + Fmt.sup(e); }
    return Fmt.fix(x, clamp(n - 1 - e, 0, 6)); },
  sup(e) { const d = '⁰¹²³⁴⁵⁶⁷⁸⁹'; return (e < 0 ? '⁻' : '') + String(Math.abs(e)).split('').map((c) => d[+c]).join(''); },
  q(x, unit, n) { return Fmt.sig(x, n) + (unit ? ' ' + unit : ''); },
  // a length: cm under a metre, else m (mm under 1 cm)
  len(m, n) { const a = Math.abs(m); if (a < 1e-12) return '0 cm'; if (a < 0.01) return Fmt.sig(m * 1000, n || 3) + ' mm'; if (a < 1) return Fmt.sig(m * 100, n || 3) + ' cm'; return Fmt.sig(m, n || 3) + ' m'; },
  cm(m, n) { return Fmt.sig(m * 100, n || 3) + ' cm'; },
  mm(m, n) { return Fmt.sig(m * 1000, n || 3) + ' mm'; },
  time(s, n) { const a = Math.abs(s); if (a < 1e-12) return '0 s'; if (a < 0.1) return Fmt.sig(s * 1000, n || 3) + ' ms'; return Fmt.sig(s, n || 3) + ' s'; },
  hz(f, n) { return Fmt.sig(f, n || 3) + ' Hz'; },
  deg(x, d) { return Fmt.fix(x, d == null ? 0 : d) + '°'; },
  J(x, n) { const a = Math.abs(x); if (a < 1e-12) return '0 J'; if (a < 0.1) return Fmt.sig(x * 1000, n || 3) + ' mJ'; return Fmt.sig(x, n || 3) + ' J'; },
  // the clock (fixed width so the buttons beside it never move)
  clock(t) { return t < 10 ? Fmt.fix(t, 3) + ' s' : t < 1000 ? Fmt.fix(t, 2) + ' s' : Fmt.fix(t, 0) + ' s'; },
  // a number for a text box: plain digits, hyphen minus (it is typed back in)
  plain(x, d) { if (!isFinite(x)) return ''; const p = Math.pow(10, d == null ? 4 : d), r = Math.round(x * p) / p; return String(Math.abs(r) < 1e-12 ? 0 : r); },
  // a tick number: as many decimals as the step needs
  tick(x, step) { const d = Math.max(0, Math.ceil(-Math.log10(step) - 1e-9)); return Fmt.fix(Math.abs(x) < step * 1e-6 ? 0 : x, Math.min(6, d)); },
  ord(n) { return n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'); },
};
