// =====================================================================
// Tank -- the hydrostatics scene: vessels of different shapes standing on a
// floor, each filled to its own level (or all joined at the bottom, so they
// share one), a U-tube manometer, and pressure probes that can go anywhere.
//
//   p = p0 + ρ g h       h = depth below the free surface of the liquid the
//                          probe is in; the shape of the vessel never enters.
//
// Every vessel is Tank.DEPTH deep (into the page), so its bottom area is
// width × depth and the liquid's volume is depth × the area of its outline.
// A U-tube's left arm can be closed onto a bulb of gas at a gauge pressure,
// and its right arm can carry a column of oil on top of the main liquid:
// its two levels then follow from equal pressure at equal depth.
//
// The setup (the share-link format) is plain JSON:
//   { connected, vessels: [{ id, shape, x, w, H, fill, gas?, oil? }], probes: [{ id, x, y }] }
// x is the centre of a vessel's bottom, w its bottom width (a U-tube's arm
// width), H its height, fill the liquid's height above its bottom (m);
// gas is a gauge pressure in Pa (absent: the arm is open), oil a height (m).
// =====================================================================
class Tank {
  static DEPTH = 0.10;           // m, into the page
  static PIPE = 0.03;            // m, the bore of the pipe joining connected vessels
  static OIL = 920;              // kg/m³, the U-tube's second liquid
  static SHAPES = [['straight', 'Straight'], ['funnel', 'Funnel'], ['bottle', 'Bottle'], ['slant', 'Slanted'], ['utube', 'U-tube']];
  static LIMITS = { x: [-3, 6], w: [0.03, 0.6], H: [0.1, 20], fill: [0.01, 20], gas: [-30000, 30000], oil: [0, 3] };

  // the short name a layer's depth goes by: h_oil, h_water, ...
  static layerName(key) { return { oil: 'oil', water: 'water', salt: 'salt', alcohol: 'alcohol', glycerin: 'glycerin', mercury: 'mercury' }[key] || 'liquid'; }

  constructor(set, env) { this.set = set; this.env = env; }
  get vessels() { return this.set.vessels; }
  get probes() { return this.set.probes; }
  get rho() { return this.env.rho; }
  get open() { return this.vessels.filter((v) => v.shape !== 'utube'); }
  get joined() { return !!this.set.connected && this.open.length >= 2; }

  // ---- shapes: the inside outline as rows [y, x_left, x_right] from the bottom up (not for a U-tube) ----
  static rows(v) { const { x, w, H } = v, h = w / 2;
    switch (v.shape) {
      case 'funnel': return [[0, x - h, x + h], [H, x - 2.6 * h, x + 2.6 * h]];
      case 'bottle': { const n = Math.max(0.3 * h, 0.012); return [[0, x - h, x + h], [0.45 * H, x - h, x + h], [0.68 * H, x - n, x + n], [H, x - n, x + n]]; }
      case 'slant': { const s = 0.5 * H; return [[0, x - h, x + h], [H, x - h + s, x + h + s]]; }
      default: return [[0, x - h, x + h], [H, x - h, x + h]];
    } }
  // the inside's left and right edge at height y
  static edges(v, y) { const R = Tank.rows(v); if (y <= R[0][0]) return [R[0][1], R[0][2]]; for (let i = 1; i < R.length; i++) if (y <= R[i][0]) { const a = R[i - 1], b = R[i], u = (y - a[0]) / (b[0] - a[0] || 1); return [a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]; }
    const L = R[R.length - 1]; return [L[1], L[2]]; }
  // the cross-section's area from the bottom up to y (exact: the outline is straight between rows)
  static area(v, y) { const R = Tank.rows(v); let A = 0; for (let i = 1; i < R.length && R[i - 1][0] < y; i++) { const a = R[i - 1], top = Math.min(y, R[i][0]), wa = a[2] - a[1], wb = Tank.edges(v, top), wt = wb[1] - wb[0]; A += (wa + wt) / 2 * (top - a[0]); } return A; }
  // a U-tube's arms: centres and half-width
  static arms(v) { const s = 1.25 * v.w; return { L: v.x - s, R: v.x + s, h: v.w / 2 }; }
  // the inside outline, as points (for drawing and for "is this point inside")
  static outline(v) { if (v.shape === 'utube') { const a = Tank.arms(v), H = v.H, c = v.w; return [{ x: a.L - a.h, y: 0 }, { x: a.L - a.h, y: H }, { x: a.L + a.h, y: H }, { x: a.L + a.h, y: c }, { x: a.R - a.h, y: c }, { x: a.R - a.h, y: H }, { x: a.R + a.h, y: H }, { x: a.R + a.h, y: 0 }]; }
    const R = Tank.rows(v); return [...R.map((r) => ({ x: r[1], y: r[0] })), ...R.slice().reverse().map((r) => ({ x: r[2], y: r[0] }))]; }
  static extent(v) { const o = Tank.outline(v); return { x0: Math.min(...o.map((p) => p.x)), x1: Math.max(...o.map((p) => p.x)) }; }

  // ---- levels ----
  // the free surface of an open vessel (joined vessels share the first one's)
  level(v) { if (this.joined && v.shape !== 'utube') return this.open[0].fill; return v.fill; }
  oilOK() { return this.rho > Tank.OIL + 1; }
  // a U-tube: its left level, the top of the main liquid in the right arm, the oil on top, the pressure above the left arm
  utube(v) { const g = this.env.g, p0 = this.env.p0, ho = this.oilOK() ? (v.oil || 0) : 0, pg = v.gas == null ? 0 : v.gas;
    const d = (Tank.OIL * g * ho - pg) / (this.rho * g); return { yL: v.fill + d / 2, yR: v.fill - d / 2, oil: ho, pL: p0 + pg, closed: v.gas != null, d }; }
  // the most the gas or the oil can be, with both levels kept in the straight part of the arms
  // (the level difference d = yL − yR must keep yL in [lo, H], yR ≥ lo and the oil's top yR + oil ≤ H, where lo is the top of the bend)
  utubeRange(v, key) { const g = this.env.g, rho = this.rho, lo = v.w + 0.005, f = v.fill, H = v.H;
    const dmax = Math.min(2 * (H - f), 2 * (f - lo));
    if (key === 'gas') { const ho = this.oilOK() ? (v.oil || 0) : 0, base = Tank.OIL * g * ho, dmin = Math.max(2 * (lo - f), 2 * (f + ho - H));
      return dmax < dmin ? [0, 0] : [base - dmax * rho * g, base - dmin * rho * g]; }
    if (!this.oilOK()) return [0, 0];
    const pg = v.gas == null ? 0 : v.gas, k = Tank.OIL / rho, up1 = (dmax * rho * g + pg) / (Tank.OIL * g), up2 = (2 * (H - f) - pg / (rho * g)) / (2 - k), low = (2 * (lo - f) * rho * g + pg) / (Tank.OIL * g);
    const hi = Math.min(up1, up2); return hi < Math.max(0, low) ? [0, 0] : [Math.max(0, low), hi]; }

  // ---- where a point is, and the pressure there ----
  inside(v, p) { if (v.shape === 'utube') { const a = Tank.arms(v); if (p.y < 0 || p.y > v.H) return false; return Math.abs(p.x - a.L) <= a.h || Math.abs(p.x - a.R) <= a.h || (p.y <= v.w && p.x >= a.L - a.h && p.x <= a.R + a.h); }
    if (p.y < 0 || p.y > v.H) return false; const [l, r] = Tank.edges(v, p.y); return p.x >= l && p.x <= r; }
  // the joining pipe(s): one bore along the floor between neighbouring open vessels
  pipes() { if (!this.joined) return []; const vs = this.open.slice().sort((a, b) => a.x - b.x), out = [];
    for (let i = 1; i < vs.length; i++) out.push({ x0: Tank.edges(vs[i - 1], 0)[1], x1: Tank.edges(vs[i], 0)[0], y0: 0, y1: Tank.PIPE }); return out.filter((q) => q.x1 > q.x0); }
  // { p, gauge, where: liquid | oil | gas | air | vacuum, vessel, surface: y of the top of the liquid the point is in, h: depth below it, rho,
  //   ps: the pressure at that top, layers: [{ key, rho, h }] the liquids above the point from the top down (two under a U-tube's oil),
  //   top: y of the free surface over them all }
  at(p) { const env = this.env, g = env.g, p0 = env.p0, rho = this.rho, air = { p: p0, gauge: 0, where: p0 > 0 ? 'air' : 'vacuum', vessel: null, surface: null, h: 0, rho: 0, layers: [], top: null };
    for (const v of this.vessels) { if (!this.inside(v, p)) continue;
      if (v.shape === 'utube') { const u = this.utube(v), a = Tank.arms(v), left = Math.abs(p.x - a.L) <= a.h && p.y > v.w, right = Math.abs(p.x - a.R) <= a.h && p.y > v.w;
        if (left && p.y > u.yL) return { ...air, p: u.pL, gauge: u.pL - p0, where: u.closed ? 'gas' : air.where, vessel: v.id };
        if (right && p.y > u.yR) { if (p.y <= u.yR + u.oil) { const pp = p0 + Tank.OIL * g * (u.yR + u.oil - p.y); return { p: pp, gauge: pp - p0, where: 'oil', vessel: v.id, surface: u.yR + u.oil, h: u.yR + u.oil - p.y, rho: Tank.OIL, ps: p0, layers: [{ key: 'oil', rho: Tank.OIL, h: u.yR + u.oil - p.y }], top: u.yR + u.oil }; } return { ...air, vessel: v.id }; }
        const pp = u.pL + rho * g * (u.yL - p.y), inLeft = Math.abs(p.x - a.L) <= a.h, s = inLeft ? u.yL : u.yR;
        // under the oil: two layers above the point, so p = p₀ + ρ_oil g h_oil + ρ g h_liquid (h alone, measured from the boundary, is not the whole story)
        const layers = !inLeft && u.oil > 0 ? [{ key: 'oil', rho: Tank.OIL, h: u.oil }, { key: env.liquid || 'liquid', rho, h: s - p.y }] : [{ key: env.liquid || 'liquid', rho, h: s - p.y }];
        return { p: pp, gauge: pp - p0, where: 'liquid', vessel: v.id, surface: s, h: s - p.y, rho, ps: pp - rho * g * (s - p.y), layers, top: s + (layers.length > 1 ? u.oil : 0) }; }
      const L = this.level(v); if (p.y > L) return { ...air, vessel: v.id };
      const pp = p0 + rho * g * (L - p.y); return { p: pp, gauge: pp - p0, where: 'liquid', vessel: v.id, surface: L, h: L - p.y, rho, ps: p0, layers: [{ key: env.liquid || 'liquid', rho, h: L - p.y }], top: L }; }
    for (const q of this.pipes()) if (p.x >= q.x0 && p.x <= q.x1 && p.y >= q.y0 && p.y <= q.y1) { const L = this.open[0].fill, pp = p0 + rho * g * (L - p.y); return { p: pp, gauge: pp - p0, where: 'liquid', vessel: 'pipe', surface: L, h: L - p.y, rho, ps: p0, layers: [{ key: env.liquid || 'liquid', rho, h: L - p.y }], top: L }; }
    return air; }

  // ---- what a vessel's bottom feels, beside what its liquid weighs ("only h matters") ----
  info(v) { const g = this.env.g, rho = this.rho, D = Tank.DEPTH;
    if (v.shape === 'utube') { const u = this.utube(v); return { utube: true, ...u, dh: u.yL - u.yR, pBottom: u.pL + rho * g * u.yL }; }
    const L = this.level(v), [l, r] = Tank.edges(v, 0), A = (r - l) * D, V = Tank.area(v, Math.min(L, v.H)) * D, pg = rho * g * L;
    return { level: L, A, V, m: rho * V, FG: rho * V * g, pBottom: this.env.p0 + pg, gBottom: pg, Fbottom: pg * A }; }

  // ---- the summary ----
  parts() { return [...this.vessels.map((v) => ({ kind: 'vessel', id: v.id, shape: v.shape, x: r6(v.x), width: r6(v.w), height: r6(v.H), fill: r6(v.fill), ...(v.shape === 'utube' ? { gas: v.gas == null ? null : r6(v.gas), oil: r6(v.oil || 0) } : {}) })),
    ...this.probes.map((q) => ({ kind: 'probe', id: q.id, x: r6(q.x), y: r6(q.y) }))]; }
  derived() { const vs = this.vessels.map((v) => { const I = this.info(v);
      return I.utube ? { id: v.id, shape: 'utube', levelLeft: r6(I.yL), levelRight: r6(I.yR), oil: r6(I.oil), levelDifference: r6(I.dh), gasPressure: r6(I.pL), gasGauge: r6(I.pL - this.env.p0) }
        : { id: v.id, shape: v.shape, level: r6(I.level), bottomArea: r6(I.A), volume: r6(I.V), liquidMass: r6(I.m), liquidWeight: r6(I.FG), bottomPressure: r6(I.pBottom), bottomGauge: r6(I.gBottom), bottomForce: r6(I.Fbottom) }; });
    const probes = this.probes.map((q) => { const a = this.at(q); return { id: q.id, p: r6(a.p), gauge: r6(a.gauge), atm: r6(a.p / ATM), where: a.where, vessel: a.vessel, depth: r6(a.h),
      depthBelowSurface: a.layers.length ? r6(a.layers.reduce((t, l) => t + l.h, 0)) : null, layers: a.layers.map((l) => ({ liquid: l.key, rho: r6(l.rho), depth: r6(l.h) })) }; });
    return { vessels: vs, probes, connected: this.joined }; }

  // ---- what to show: the box the view fits ----
  bounds(vesselsOnly) { let x0 = Infinity, x1 = -Infinity, y1 = 0; for (const v of this.vessels) { const e = Tank.extent(v), bulb = v.shape === 'utube' && v.gas != null ? 0.06 + Math.max(0.05, 0.6 * v.w) + 0.06 : 0; x0 = Math.min(x0, e.x0 - bulb); x1 = Math.max(x1, e.x1); y1 = Math.max(y1, v.H + (bulb ? 0.1 : 0)); }
    if (!isFinite(x0)) { x0 = 0; x1 = 1; y1 = 0.5; }
    // (vessels only: where a probe may be dragged to; with the probes: what the view shows, so a probe typed far away is still seen)
    if (vesselsOnly) return { x0, x1, y0: 0, y1 };
    for (const q of this.probes) { x0 = Math.min(x0, q.x - 0.05); x1 = Math.max(x1, q.x + 0.05); y1 = Math.max(y1, q.y + 0.05); } return { x0, x1, y0: 0, y1 }; }
}
