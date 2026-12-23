// =====================================================================
// Small helpers every other file leans on: physical constants, 3D vectors
// (V), the complete elliptic integrals (the loop), Bulirsch's generalised
// complete elliptic integral cel (the solenoid and the bar magnet, after
// Derby & Olbert 2010), Gauss–Legendre nodes, and number formatting (Fmt).
// Inside the bench everything is SI: metres, amperes, tesla, coulombs,
// kilograms. The page shows lengths in cm and picks T, mT or µT for B.
// =====================================================================
const PHYS = {
  MU0: 4e-7 * Math.PI,        // μ₀ in T·m/A (written out as μ₀ = 4π×10⁻⁷ T·m/A wherever a student reads it)
  K0: 1e-7,                   // μ₀/(4π)
  E: 1.602176634e-19,         // elementary charge, C
  U: 1.66053906660e-27,       // atomic mass unit, kg
  MP: 1.67262192e-27, ME: 9.1093837e-31, MA: 6.6446573e-27,
  EARTH: 5.0e-5,              // a typical size of Earth's field, T
};

const V = {
  add: (a, b) => ({ x: a.x + b.x, y: a.y + b.y, z: (a.z || 0) + (b.z || 0) }),
  sub: (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: (a.z || 0) - (b.z || 0) }),
  mul: (a, k) => ({ x: a.x * k, y: a.y * k, z: (a.z || 0) * k }),
  dot: (a, b) => a.x * b.x + a.y * b.y + (a.z || 0) * (b.z || 0),
  cross: (a, b) => ({ x: a.y * (b.z || 0) - (a.z || 0) * b.y, y: (a.z || 0) * b.x - a.x * (b.z || 0), z: a.x * b.y - a.y * b.x }),
  len: (a) => Math.hypot(a.x, a.y, a.z || 0),
  dist: (a, b) => Math.hypot(a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0)),
  unit: (a) => { const l = Math.hypot(a.x, a.y, a.z || 0) || 1; return { x: a.x / l, y: a.y / l, z: (a.z || 0) / l }; },
  at: (p, d, t) => ({ x: p.x + d.x * t, y: p.y + d.y * t, z: (p.z || 0) + (d.z || 0) * t }),
  zero: () => ({ x: 0, y: 0, z: 0 }),
  // a direction from an angle in the page (from +x, degrees) and a tilt out of the page (degrees, +90 = +z)
  dir(ang, tilt) { const a = ang * Math.PI / 180, t = (tilt || 0) * Math.PI / 180, f = (v) => (Math.abs(v) < 1e-15 ? 0 : Math.abs(Math.abs(v) - 1) < 1e-15 ? Math.sign(v) : v);
    return { x: f(Math.cos(t) * Math.cos(a)), y: f(Math.cos(t) * Math.sin(a)), z: f(Math.sin(t)) }; },
  // two unit vectors at right angles to u (u, e1, e2 right-handed: e1 × e2 = u); e1 lies in the page when it can
  basis(u) { const e1 = Math.abs(u.z) > 0.999 ? { x: Math.sign(u.z) >= 0 ? 1 : 1, y: 0, z: 0 } : V.unit({ x: -u.y, y: u.x, z: 0 }); const e2 = V.cross(u, e1); return [e1, e2]; },
  toSeg2(p, a, b) { const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy; let t = l2 ? ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2 : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy); },
};

// Complete elliptic integrals K(m), E(m) of parameter m = k², by the arithmetic-geometric mean (good to ~1e-15).
function ellipKE(m) { if (m >= 1) return [Infinity, 1]; let a = 1, b = Math.sqrt(1 - m), c = Math.sqrt(m), sum = 0.5 * m, p = 1;
  for (let i = 0; i < 30 && Math.abs(c) > 1e-16; i++) { const an = (a + b) / 2, bn = Math.sqrt(a * b); c = (a - b) / 2; p *= 2; sum += p * c * c / 2; a = an; b = bn; }
  const K = Math.PI / (2 * a); return [K, K * (1 - sum)]; }

// Bulirsch's generalised complete elliptic integral
//   cel(kc, p, c, s) = ∫₀^{π/2} (c cos²φ + s sin²φ) / ((cos²φ + p sin²φ) √(cos²φ + kc² sin²φ)) dφ
// as written out in Derby & Olbert, Am. J. Phys. 78, 229 (2010). Checked against direct quadrature in t-physics.
function cel(kc, p, c, s) { if (kc === 0) return NaN; const tol = 1e-13; let k = Math.abs(kc), pp = p, cc = c, ss = s, em = 1, f, g, q;
  if (p > 0) { pp = Math.sqrt(p); ss = s / pp; }
  else { f = kc * kc; q = 1 - f; g = 1 - pp; f = f - pp; q = q * (ss - c * pp); pp = Math.sqrt(f / g); cc = (c - ss) / g; ss = -q / (g * g * pp) + cc * pp; }
  f = cc; cc = cc + ss / pp; g = k / pp; ss = 2 * (ss + f * g); pp = g + pp; g = em; em = k + em; let kk = k;
  for (let i = 0; i < 60 && Math.abs(g - k) > g * tol; i++) { k = 2 * Math.sqrt(kk); kk = k * em; f = cc; cc = cc + ss / pp; g = kk / pp; ss = 2 * (ss + f * g); pp = g + pp; g = em; em = k + em; }
  return (Math.PI / 2) * (ss + cc * em) / (em * (em + pp)); }

// 8-point Gauss–Legendre on [0, 1]: { t, w }
const GL8 = (() => { const x = [0.1834346424956498, 0.5255324099163290, 0.7966664774136267, 0.9602898564975363], w = [0.3626837833783620, 0.3137066458778873, 0.2223810344533745, 0.1012285362903763], out = [];
  for (let i = 0; i < 4; i++) { out.push({ t: 0.5 - x[i] / 2, w: w[i] / 2 }, { t: 0.5 + x[i] / 2, w: w[i] / 2 }); } return out; })();

const R6 = (x) => (typeof x === 'number' && isFinite(x) ? Number(x.toPrecision(6)) : x);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

const Fmt = {
  MINUS: '−',
  none: '– – –',
  HIDDEN: '•••',
  SUP: { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻' },
  SUB: { '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉' },
  sup(n) { return String(n).split('').map((c) => Fmt.SUP[c] || c).join(''); },
  sub(n) { return String(n).split('').map((c) => Fmt.SUB[c] || c).join(''); },
  num(x, d) { if (!isFinite(x)) return Fmt.none; const p = Math.pow(10, d == null ? 2 : d), r = Math.round(x * p) / p; return (r < 0 ? Fmt.MINUS : '') + String(Math.abs(r)); },
  fix(x, d) { if (!isFinite(x)) return Fmt.none; const s = Math.abs(x).toFixed(d == null ? 2 : d); return (x < 0 && Number(s) !== 0 ? Fmt.MINUS : '') + s; },
  // three significant figures: plain between 0.01 and 9999, otherwise a.bc×10ⁿ (never e-notation)
  sci(x, n) { n = n || 3; if (!isFinite(x)) return Fmt.none; if (x === 0) return '0'; const a = Math.abs(x);
    if (a >= 0.01 && a < 9999.5) { const d = Math.max(0, n - 1 - Math.floor(Math.log10(a))); return Fmt.fix(x, Math.min(d, 4)); }
    let e = Math.floor(Math.log10(a)), m = x / Math.pow(10, e); if (Math.abs(Number(Math.abs(m).toFixed(n - 1))) >= 10) { e++; m = x / Math.pow(10, e); }
    return Fmt.fix(m, n - 1) + '×10' + Fmt.sup(e); },
  // a uniform field that is set in mT is read in mT too (100 mT, not 0.100 T), up to a tesla
  B0(x) { const a = Math.abs(x); return a >= 1e-4 && a < 1 ? Fmt.sci(x * 1e3) + ' mT' : Fmt.B(x); },
  emf(x) { const a = Math.abs(x); return a >= 1e-4 && a < 1 ? Fmt.sci(x * 1e3) + ' mV' : a >= 1e-7 && a < 1e-4 ? Fmt.sci(x * 1e6) + ' µV' : Fmt.q(x, 'V', 1e-30); },
  q(x, unit, zero) { if (!isFinite(x)) return Fmt.none; if (Math.abs(x) < (zero || 0)) return '0 ' + unit; const s = Fmt.sci(x); return (s === '0' || s === Fmt.MINUS + '0' ? '0' : s) + ' ' + unit; },
  // the unit a field of size b is best read in
  bUnit(b) { b = Math.abs(b); return b >= 0.1 ? ['T', 1] : b >= 1e-4 ? ['mT', 1e3] : b >= 1e-7 || b === 0 ? ['µT', 1e6] : ['nT', 1e9]; },
  B(b, zero) { if (!isFinite(b)) return Fmt.none; if (Math.abs(b) < (zero == null ? 1e-12 : zero)) return '0 T'; const [u, k] = Fmt.bUnit(b); return Fmt.sci(b * k) + ' ' + u; },
  // a vector ⟨x, y, z⟩ in one unit; for B the unit follows the biggest part (T, mT, µT)
  vec(v, unit, zero) { const vz = v.z || 0; if (!isFinite(v.x) || !isFinite(v.y) || !isFinite(vz)) return Fmt.none + ' ' + unit; const big = Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(vz));
    if (big < (zero || 1e-300)) return '⟨ 0, 0, 0 ⟩ ' + unit;
    const e = big >= 0.01 && big < 9999.5 ? 0 : Math.floor(Math.log10(big)), k = Math.pow(10, e), c = (a) => { const r = a / k; if (Math.abs(r) < 5e-4 * (big / k)) return '0'; const d = Math.max(0, 2 - Math.floor(Math.log10(big / k))); return Fmt.fix(r, Math.min(d, 3)); };
    return '⟨ ' + c(v.x) + ', ' + c(v.y) + ', ' + c(vz) + ' ⟩' + (e ? ' ×10' + Fmt.sup(e) : '') + ' ' + unit; },
  Bvec(v, zero) { const big = Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(v.z || 0)); if (big < (zero == null ? 1e-12 : zero)) return '⟨ 0, 0, 0 ⟩ T'; const [u, k] = Fmt.bUnit(big); return Fmt.vec(V.mul(v, k), u); },
  cm(m, d) { return Fmt.fix(m * 100, d == null ? 1 : d) + ' cm'; },
  deg(x, d) { return Fmt.fix(x, d == null ? 0 : d) + '°'; },
  // a time with a sensible prefix
  time(t) { const a = Math.abs(t); if (a === 0) return '0 s'; if (a < 1e-6) return Fmt.sci(t * 1e9) + ' ns'; if (a < 1e-3) return Fmt.sci(t * 1e6) + ' µs'; if (a < 1) return Fmt.sci(t * 1e3) + ' ms'; return Fmt.sci(t) + ' s'; },
  speed(v) { return Fmt.q(v, 'm/s', 1e-9); },
};
