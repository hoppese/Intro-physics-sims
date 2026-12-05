// =====================================================================
// PolModel -- the Polarization bench worked out, for one setup (setup.pol).
//
//   chain      a source and up to eight polarizers or wave plates in a row
//              along the beam: the light after each (its intensity as a
//              fraction of the source's, and what kind of light it is), and
//              for a polarizer the component picture: the field before it,
//              the angle between that field and the axis, the part along the
//              axis that gets through (E cos θ) and the part that is absorbed
//   reflect    light meeting a flat surface (air onto water, glass, diamond):
//              the reflected and refracted beams, how much of each
//              polarization each carries (Fresnel), Brewster's angle, and
//              what polarizing sunglasses (axis vertical, which is in the
//              plane of incidence) let through of the reflection
// =====================================================================
class PolModel {
  constructor(p) { this.p = p; if (p.scene === 'reflect') this.surface(); else this.run(); }
  run() { const p = this.p; this.steps = Pol.chain(p.src, p.els); this.states = this.steps.map((s) => Pol.describe(s.st)); }
  // ---- the chain ----
  // the intensity after element i (0 = the source itself), as a fraction of the source's
  I(i) { return this.steps[i].I / this.steps[0].I; }
  get out() { return this.I(this.steps.length - 1); }
  // what a polarizer does to the light that reaches it: null for a plate, or when the light is unpolarized or dark
  parts(i) { const el = this.p.els[i], before = this.steps[i], desc = this.states[i]; if (!el || el.kind !== 'polarizer') return null;
    if (desc.kind === 'unpolarized') return { unpolarized: true, Iin: before.I / this.steps[0].I, Iout: this.I(i + 1), fraction: 0.5 };
    if (desc.kind !== 'linear') return { kind: desc.kind, Iin: before.I / this.steps[0].I, Iout: this.I(i + 1), fraction: before.I > 1e-15 ? this.steps[i + 1].I / before.I : 0 };
    let th = Math.abs(((el.angle - desc.angle) % 180 + 180) % 180); if (th > 90) th = 180 - th;
    const E = Math.sqrt(before.I / this.steps[0].I);
    return { kind: 'linear', Ein: E, angleIn: desc.angle, axis: el.angle, theta: th, along: E * Math.cos(th * Pol.RAD), across: E * Math.sin(th * Pol.RAD), Iin: E * E, Iout: this.I(i + 1), fraction: Math.cos(th * Pol.RAD) ** 2 }; }
  // ---- reflection ----
  surface() { const r = this.p.reflect, n1 = 1, n2 = r.n2, ti = r.theta * Pol.RAD, R = Fresnel.R(n1, n2, ti), tt = Fresnel.refract(n1, n2, ti);
    // what is coming in, split into s and p (unpolarized: half each)
    const inS = r.src === 'p' ? 0 : r.src === 's' ? 1 : 0.5, inP = r.src === 's' ? 0 : r.src === 'p' ? 1 : 0.5;
    const refl = { s: inS * R.s, p: inP * R.p }, tran = { s: inS * (1 - R.s), p: inP * (1 - R.p) }, dop = (x) => (x.s + x.p > 1e-15 ? Math.abs(x.s - x.p) / (x.s + x.p) : 0);
    this.refl = { ...refl, I: refl.s + refl.p, dop: dop(refl) }; this.tran = { ...tran, I: tran.s + tran.p, dop: dop(tran) };
    this.thetaB = Fresnel.brewster(n1, n2) / Pol.RAD; this.thetaT = tt == null ? null : tt / Pol.RAD; this.R = R;
    // sunglasses with a vertical axis pass the p part of the reflection (E in the plane of incidence)
    this.glasses = r.glasses ? { I: refl.p, fraction: this.refl.I > 1e-15 ? refl.p / this.refl.I : 0 } : null; }
  // R_s and R_p from 0° to 90°, for the graph
  static curve(n2, n) { const out = []; for (let i = 0; i <= n; i++) { const th = 89.95 * i / n, R = Fresnel.R(1, n2, th * Pol.RAD); out.push({ th, s: R.s, p: R.p }); } return out; }

  // ---- the summary's derived part ----
  derived() { const p = this.p, r6 = Num.r6;
    if (p.scene === 'reflect') { const r = p.reflect;
      return { scene: 'reflect', n1: 1, n2: r.n2, theta: r.theta, thetaBrewster: r6(this.thetaB), thetaRefracted: this.thetaT == null ? null : r6(this.thetaT), Rs: r6(this.R.s), Rp: r6(this.R.p), R: r6(this.R.avg),
        reflected: { I: r6(this.refl.I), s: r6(this.refl.s), p: r6(this.refl.p), polarization: this.refl.dop > 0.999 ? (this.refl.s >= this.refl.p ? 's' : 'p') : this.refl.dop < 1e-6 ? 'unpolarized' : 'partial', dop: r6(this.refl.dop) },
        refracted: { I: r6(this.tran.I), s: r6(this.tran.s), p: r6(this.tran.p), dop: r6(this.tran.dop) }, throughGlasses: this.glasses ? r6(this.glasses.I) : null }; }
    const stages = this.steps.map((s, i) => { const d = this.states[i]; return { id: i === 0 ? 'source' : p.els[i - 1].id, I: r6(this.I(i)), state: d.kind, angle: d.angle == null ? null : r6(d.angle), turn: d.turn, dop: r6(d.dop), ratio: r6(d.ratio) }; });
    const comps = p.els.map((e, i) => { const c = this.parts(i); return c && c.kind === 'linear' ? { id: e.id, theta: r6(c.theta), fraction: r6(c.fraction) } : null; }).filter(Boolean);
    return { scene: 'chain', I0: 1, out: r6(this.out), stages, polarizers: comps }; }
}
