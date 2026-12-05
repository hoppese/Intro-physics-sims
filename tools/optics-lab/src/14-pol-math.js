// =====================================================================
// Polarization -- the numbers behind the Polarization mode.
//
//   Pol        a beam's state: an unpolarized part U and a polarized part
//              given by its Jones vector J = (J_v, J_h) (complex amplitudes
//              of the vertical and horizontal components). The intensity is
//              U + |J_v|² + |J_h|². What the elements do:
//                polarizer at φ    passes the component of E along its axis:
//                                  J → (J·p̂) p̂, and half of U, polarized along p̂
//                wave plate at φ   delays the component along its slow axis by
//                                  δ = 90° (quarter-wave) or 180° (half-wave);
//                                  unpolarized light stays unpolarized
//   Fresnel    reflection and transmission at a flat surface for the two
//              polarizations: s (E perpendicular to the plane of incidence)
//              and p (E in it); Brewster's angle tan θ_B = n₂/n₁
//
// Angles: φ from the vertical, counter-clockwise as you look along the beam
// toward the source. A field E(t) = Re(J e^{iωt}) at one place: with
// J = (1, i)/√2 the vector turns clockwise as you look toward the source.
// Complex numbers are [re, im].
// =====================================================================
const Cx = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1]],
  mul: (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]],
  scale: (a, k) => [a[0] * k, a[1] * k],
  conj: (a) => [a[0], -a[1]],
  abs2: (a) => a[0] * a[0] + a[1] * a[1],
  exp: (ph) => [Math.cos(ph), Math.sin(ph)],
};

const Pol = {
  RAD: Math.PI / 180,
  // ---- sources ----
  // kind: 'unpol' | 'linear' (angle) | 'circular' (turn: 'cw' | 'ccw') | 'elliptical' (angle of the long axis, ratio b/a, turn)
  source(src) { const I = 1;
    if (src.kind === 'unpol') return { U: I, J: [[0, 0], [0, 0]] };
    if (src.kind === 'circular') { const s = src.turn === 'ccw' ? -1 : 1; return { U: 0, J: [[Math.SQRT1_2, 0], [0, s * Math.SQRT1_2]] }; }
    if (src.kind === 'elliptical') { // long axis along φ, short axis b/a of it, a quarter period apart
      const r = Num.clamp(src.ratio, 0, 1), a = 1 / Math.sqrt(1 + r * r), b = r * a, s = src.turn === 'ccw' ? -1 : 1, ph = src.angle * Pol.RAD;
      // in the axis frame (along, across) = (a, i s b); turned by φ into (vertical, horizontal)
      const c = Math.cos(ph), sn = Math.sin(ph); return { U: 0, J: [[a * c, -s * b * sn], [a * sn, s * b * c]] }; }
    const ph = (src.angle || 0) * Pol.RAD; return { U: 0, J: [[Math.cos(ph), 0], [Math.sin(ph), 0]] }; },
  intensity: (st) => st.U + Cx.abs2(st.J[0]) + Cx.abs2(st.J[1]),
  // ---- elements ----
  polarizer(st, deg) { const ph = deg * Pol.RAD, p = [Math.cos(ph), Math.sin(ph)], along = Cx.add(Cx.scale(st.J[0], p[0]), Cx.scale(st.J[1], p[1])), I = Cx.abs2(along) + st.U / 2;
    // the polarized and the (incoherent) unpolarized parts now both lie along p̂: together, linear light of intensity I along p̂
    // (the phase of the polarized part is kept, so a chain stays coherent; U adds in intensity)
    const amp = Math.sqrt(I), keep = Cx.abs2(along) > 1e-30 ? Cx.scale(along, amp / Math.sqrt(Cx.abs2(along))) : [amp, 0];
    return { U: 0, J: [Cx.scale(keep, p[0]), Cx.scale(keep, p[1])] }; },
  plate(st, deg, delta) { const ph = deg * Pol.RAD, f = [Math.cos(ph), Math.sin(ph)], s = [-Math.sin(ph), Math.cos(ph)];
    const jf = Cx.add(Cx.scale(st.J[0], f[0]), Cx.scale(st.J[1], f[1])), js = Cx.mul(Cx.add(Cx.scale(st.J[0], s[0]), Cx.scale(st.J[1], s[1])), Cx.exp(-delta));
    return { U: st.U, J: [Cx.add(Cx.scale(jf, f[0]), Cx.scale(js, s[0])), Cx.add(Cx.scale(jf, f[1]), Cx.scale(js, s[1]))] }; },
  apply(st, el) { if (el.kind === 'polarizer') return Pol.polarizer(st, el.angle); if (el.kind === 'quarter') return Pol.plate(st, el.angle, Math.PI / 2); if (el.kind === 'half') return Pol.plate(st, el.angle, Math.PI); return st; },
  // ---- describing a state ----
  stokes(st) { const a = st.J[0], b = st.J[1], ab = Cx.mul(Cx.conj(a), b), P = Cx.abs2(a) + Cx.abs2(b);
    return [st.U + P, Cx.abs2(a) - Cx.abs2(b), 2 * ab[0], 2 * ab[1]]; },
  // { kind: 'dark' | 'unpolarized' | 'partial' | 'linear' | 'circular' | 'elliptical', angle (deg, of the long axis, 0–180), turn: 'cw' | 'ccw' | null, dop, ratio (short/long axis) }
  describe(st) { const [S0, S1, S2, S3] = Pol.stokes(st); if (S0 < 1e-12) return { kind: 'dark', angle: null, turn: null, dop: 0, ratio: 0 };
    const Ip = Math.hypot(S1, S2, S3), dop = Ip / S0, ang = ((Math.atan2(S2, S1) / 2 / Pol.RAD) % 180 + 180) % 180, chi = 0.5 * Math.asin(Num.clamp(S3 / (Ip || 1), -1, 1)), ratio = Math.abs(Math.tan(chi));
    const turn = Math.abs(S3) / S0 < 1e-9 ? null : S3 > 0 ? 'cw' : 'ccw';
    let kind = dop < 1e-9 ? 'unpolarized' : dop < 0.999999 ? 'partial' : ratio < 1e-6 ? 'linear' : ratio > 0.999999 ? 'circular' : 'elliptical';
    return { kind, angle: kind === 'circular' || kind === 'unpolarized' ? null : Num.r6(ang) % 180, turn: kind === 'linear' || kind === 'unpolarized' ? null : turn, dop, ratio }; },
  // the field at a phase ωt (radians) of the polarized part: { v, h } (vertical, horizontal components)
  field(st, wt) { const e = Cx.exp(wt); return { v: Cx.mul(st.J[0], e)[0], h: Cx.mul(st.J[1], e)[0] }; },
  // the light after each element of a chain: [{ st, I }] (the source first)
  chain(src, els) { let st = Pol.source(src); const out = [{ st, I: Pol.intensity(st) }]; for (const el of els) { st = Pol.apply(st, el); out.push({ st, I: Pol.intensity(st) }); } return out; },
};

const Fresnel = {
  // angle of refraction (radians) or null past the critical angle
  refract(n1, n2, ti) { const s = n1 * Math.sin(ti) / n2; return Math.abs(s) > 1 ? null : Math.asin(s); },
  // amplitude coefficients (Hecht's sign convention)
  r(n1, n2, ti) { const tt = Fresnel.refract(n1, n2, ti); if (tt == null) return { s: 1, p: 1, tir: true }; const ci = Math.cos(ti), ct = Math.cos(tt);
    return { s: (n1 * ci - n2 * ct) / (n1 * ci + n2 * ct), p: (n2 * ci - n1 * ct) / (n2 * ci + n1 * ct), tir: false }; },
  // reflectances of each polarization, and of unpolarized light
  R(n1, n2, ti) { const r = Fresnel.r(n1, n2, ti); return { s: r.s * r.s, p: r.p * r.p, avg: (r.s * r.s + r.p * r.p) / 2, tir: r.tir }; },
  brewster: (n1, n2) => Math.atan(n2 / n1),
};
