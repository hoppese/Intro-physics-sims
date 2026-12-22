// =====================================================================
// Small helpers every other file leans on: physical constants, 2D vectors
// (V), the complete elliptic integrals (for the ring), and number
// formatting (Fmt). Inside the bench everything is SI: metres, coulombs,
// newtons, volts. The page shows lengths in cm and charges in nC or µC.
// =====================================================================
const PHYS = {
  K: 8.9875517923e9,          // 1/(4πε₀) in N·m²/C² -- written out as 1/(4πε₀) wherever a student reads it, never as k
  EPS0: 8.8541878128e-12,     // ε₀ in C²/(N·m²)
};

const V = {
  // (z is optional everywhere: a vector without one lies in the page)
  add: (a, b) => ({ x: a.x + b.x, y: a.y + b.y, z: (a.z || 0) + (b.z || 0) }),
  sub: (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: (a.z || 0) - (b.z || 0) }),
  mul: (a, k) => ({ x: a.x * k, y: a.y * k, z: (a.z || 0) * k }),
  dot: (a, b) => a.x * b.x + a.y * b.y + (a.z || 0) * (b.z || 0),
  cross: (a, b) => ({ x: a.y * (b.z || 0) - (a.z || 0) * b.y, y: (a.z || 0) * b.x - a.x * (b.z || 0), z: a.x * b.y - a.y * b.x }),
  len: (a) => Math.hypot(a.x, a.y, a.z || 0),
  dist: (a, b) => Math.hypot(a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0)),
  unit: (a) => { const l = Math.hypot(a.x, a.y, a.z || 0) || 1; return { x: a.x / l, y: a.y / l, z: (a.z || 0) / l }; },
  polar(deg, r) { const t = deg * Math.PI / 180, k = r == null ? 1 : r, fix = (v) => (Math.abs(v) < 1e-15 ? 0 : Math.abs(Math.abs(v) - 1) < 1e-15 ? Math.sign(v) : v);
    return { x: fix(Math.cos(t)) * k, y: fix(Math.sin(t)) * k }; },
  // distance from p to the segment a-b, and where along it (0..1) the nearest point is
  toSeg(p, a, b) { const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy; let t = l2 ? ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2 : 0; t = Math.max(0, Math.min(1, t));
    return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy); },
};

// Complete elliptic integrals K(m), E(m) of parameter m = k², by the arithmetic-geometric mean (good to ~1e-15).
function ellipKE(m) { if (m >= 1) return [Infinity, 1]; let a = 1, b = Math.sqrt(1 - m), c = Math.sqrt(m), sum = 0.5 * m, p = 1;
  for (let i = 0; i < 30 && Math.abs(c) > 1e-16; i++) { const an = (a + b) / 2, bn = Math.sqrt(a * b); c = (a - b) / 2; p *= 2; sum += p * c * c / 2; a = an; b = bn; }
  const K = Math.PI / (2 * a); return [K, K * (1 - sum)]; }

const Fmt = {
  MINUS: '−',
  none: '– – –',
  SUP: { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻' },
  SUB: { '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉' },
  sup(n) { return String(n).split('').map((c) => Fmt.SUP[c] || c).join(''); },
  sub(n) { return String(n).split('').map((c) => Fmt.SUB[c] || c).join(''); },
  // x to at most d decimals, no trailing zeros, a real minus sign, never "-0"
  num(x, d) { if (!isFinite(x)) return Fmt.none; const p = Math.pow(10, d == null ? 2 : d), r = Math.round(x * p) / p; return (r < 0 ? Fmt.MINUS : '') + String(Math.abs(r)); },
  fix(x, d) { if (!isFinite(x)) return Fmt.none; const s = Math.abs(x).toFixed(d == null ? 2 : d); return (x < 0 && Number(s) !== 0 ? Fmt.MINUS : '') + s; },
  // three significant figures: plain between 0.01 and 9999, otherwise a.bc×10ⁿ (never e-notation)
  sci(x, n) { n = n || 3; if (!isFinite(x)) return Fmt.none; if (x === 0) return '0'; const a = Math.abs(x);
    if (a >= 0.01 && a < 9999.5) { const d = Math.max(0, n - 1 - Math.floor(Math.log10(a))); const s = Fmt.fix(x, Math.min(d, 4)); return s; }
    let e = Math.floor(Math.log10(a)), m = x / Math.pow(10, e); if (Math.abs(Number(Math.abs(m).toFixed(n - 1))) >= 10) { e++; m = x / Math.pow(10, e); }
    return Fmt.fix(m, n - 1) + '×10' + Fmt.sup(e); },
  // a value with its unit; anything tinier than `zero` (absolute) reads "0 unit"
  q(x, unit, zero) { if (!isFinite(x)) return Fmt.none; if (Math.abs(x) < (zero || 0)) return '0 ' + unit; const s = Fmt.sci(x); return (s === '0' || s === Fmt.MINUS + '0' ? '0' : s) + ' ' + unit; },
  // a vector ⟨x, y, 0⟩ with one shared power of ten outside the brackets
  vec(v, unit, zero) { const vz = v.z || 0; if (!isFinite(v.x) || !isFinite(v.y) || !isFinite(vz)) return Fmt.none + ' ' + unit; const big = Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(vz));
    if (big < (zero || 1e-300)) return '⟨ 0, 0, 0 ⟩ ' + unit;
    const e = big >= 0.01 && big < 9999.5 ? 0 : Math.floor(Math.log10(big)), k = Math.pow(10, e), c = (a) => { const r = a / k; if (Math.abs(r) < 5e-4 * (big / k)) return '0'; const d = Math.max(0, 2 - Math.floor(Math.log10(big / k))); return Fmt.fix(r, Math.min(d, 3)); };
    return '⟨ ' + c(v.x) + ', ' + c(v.y) + ', ' + (vz ? c(vz) : '0') + ' ⟩' + (e ? ' ×10' + Fmt.sup(e) : '') + ' ' + unit; },
  cm(m, d) { return Fmt.fix(m * 100, d == null ? 1 : d) + ' cm'; },
  deg(x, d) { return Fmt.fix(x, d == null ? 0 : d) + '°'; },
  HIDDEN: '•••',
};
