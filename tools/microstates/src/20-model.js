// =====================================================================
// Model -- what is on the page. Three activities ("modes"):
//   coins  N coins, each heads or tails
//   block  one block of N oscillators holding q energy units, and a log of the microstates seen
//   two    blocks A and B (NA and NB oscillators) sharing q units, which can hop
// No drawing and no DOM here.
//
// The hop: pick two different oscillators at random, all pairs alike; if the first has a unit, one moves to the
// second. Every step is as likely as its reverse, so in the long run every microstate is equally likely. (Picking
// a random UNIT instead would favor some microstates over others.) An attempt with nothing to move counts as time.
// =====================================================================
const MODES = ['coins', 'block', 'two'];
const LIMIT = { coins: { N: [1, 100] }, block: { N: [1, 8], q: [0, 12] }, two: { NA: [1, 500], NB: [1, 500], q: [0, 1000] } };
const DEFAULT = { v: 1, mode: 'coins', coins: { N: 4 }, block: { N: 3, q: 3 }, two: { NA: 3, NB: 3, q: 6 } };
const PRESETS = [
  { key: 'small', label: '3 and 3 oscillators, 6 units', two: { NA: 3, NB: 3, q: 6 } },
  { key: 'uneven', label: '3 and 6 oscillators, 12 units', two: { NA: 3, NB: 6, q: 12 } },
  { key: 'medium', label: '30 and 30 oscillators, 60 units', two: { NA: 30, NB: 30, q: 60 } },
  { key: 'mixed', label: '10 and 40 oscillators, 100 units', two: { NA: 10, NB: 40, q: 100 } },
  { key: 'large', label: '300 and 300 oscillators, 600 units', two: { NA: 300, NB: 300, q: 600 } },
];
const whole = (x, lo, hi, d) => { const n = typeof x === 'number' ? x : parseInt(x, 10); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : d; };
const SEEN_MAX = 3000;

class Model {
  constructor(setup, rnd) { this.rnd = rnd || Math.random; this.rev = 0; this.events = []; this.load(setup || DEFAULT); this.base = this.setup; }

  // ---- a setup in, a setup out (the same format as links and tasks)
  static clean(o) { o = o && typeof o === 'object' ? o : {}; const D = DEFAULT, L = LIMIT, s = { v: 1, mode: MODES.includes(o.mode) ? o.mode : D.mode };
    const c = o.coins || {}, N = whole(c.N, ...L.coins.N, Array.isArray(c.heads) && c.heads.length ? whole(c.heads.length, ...L.coins.N) : D.coins.N);
    s.coins = { N, heads: Array.from({ length: N }, (_, i) => (Array.isArray(c.heads) && c.heads[i] ? 1 : 0)) };
    const b = o.block || {}, bn = whole(b.N, ...L.block.N, D.block.N), bq = whole(b.q, ...L.block.q, D.block.q), fits = (u, n, q) => Array.isArray(u) && u.length === n && u.every((x) => Number.isInteger(x) && x >= 0) && u.reduce((a, x) => a + x, 0) === q;
    s.block = { N: bn, q: bq, units: fits(b.units, bn, bq) ? b.units.slice() : Model.heap(bn, bq), seen: [] };
    const seen = new Set(); for (const u of Array.isArray(b.seen) ? b.seen.slice(0, SEEN_MAX) : []) if (fits(u, bn, bq) && !seen.has(u.join())) { seen.add(u.join()); s.block.seen.push(u.slice()); }
    if (!seen.has(s.block.units.join())) s.block.seen.push(s.block.units.slice());
    const t = o.two || {}, NA = whole(t.NA, ...L.two.NA, D.two.NA), NB = whole(t.NB, ...L.two.NB, D.two.NB), q = whole(t.q, ...L.two.q, D.two.q);
    let u = t.units; if (!fits(u, NA + NB, q)) { const qA = whole(t.qA, 0, q, q); u = [...Model.spread(NA, qA), ...Model.spread(NB, q - qA)]; }
    s.two = { NA, NB, q, units: u.slice() }; return s; }
  static heap(N, q) { const u = new Array(N).fill(0); u[0] = q; return u; }
  static spread(N, q) { return Array.from({ length: N }, (_, i) => Math.floor(q / N) + (i < q % N ? 1 : 0)); }
  load(o) { const s = Model.clean(o); this.mode = s.mode; this.coins = s.coins; this.block = s.block; this.two = s.two; this.running = false; this.clearRecord(); this.bump(); }
  get setup() { return JSON.parse(JSON.stringify({ v: 1, mode: this.mode, coins: this.coins, block: this.block, two: this.two })); }
  bump() { this.rev++; }
  event(name) { this.events.push(name); }
  clearRecord() { this.flips = new Array(this.coins.N + 1).fill(0); this.flipCount = 0; this.stay = new Array(this.two.q + 1).fill(0); this.stay[this.qA] = 0; this.hops = 0; this.trace = [this.qA]; this.last = null; this.bump(); }

  // ---- coins
  get heads() { return this.coins.heads.reduce((a, x) => a + x, 0); }
  setCoins(N) { N = whole(N, ...LIMIT.coins.N, this.coins.N); if (N === this.coins.N) return; this.coins = { N, heads: Array.from({ length: N }, (_, i) => this.coins.heads[i] || 0) }; this.clearRecord(); }
  turn(i) { this.coins.heads[i] = this.coins.heads[i] ? 0 : 1; this.bump(); }
  flipAll(times = 1) { for (let k = 0; k < times; k++) { for (let i = 0; i < this.coins.N; i++) this.coins.heads[i] = this.rnd() < 0.5 ? 1 : 0; this.flips[this.heads]++; this.flipCount++; } this.bump(); }

  // ---- one block
  setBlock(k, v) { const n = whole(v, ...LIMIT.block[k], this.block[k]); if (n === this.block[k]) return; const o = { ...this.block, [k]: n }; this.block = { N: o.N, q: o.q, units: Model.heap(o.N, o.q), seen: [Model.heap(o.N, o.q)] }; this.last = null; this.bump(); }
  note() { const k = this.block.units.join(); if (this.block.seen.length < SEEN_MAX && !this.block.seen.some((u) => u.join() === k)) this.block.seen.push(this.block.units.slice()); }

  // ---- two blocks
  get qA() { let s = 0; for (let i = 0; i < this.two.NA; i++) s += this.two.units[i]; return s; }
  setTwo(o) { const was = this.two, L = LIMIT.two, t = { NA: whole(o.NA, ...L.NA, was.NA), NB: whole(o.NB, ...L.NB, was.NB), q: whole(o.q, ...L.q, was.q) };
    if (t.NA === was.NA && t.NB === was.NB && t.q === was.q) return; const qA = o.qA == null ? (this.qA === was.q ? t.q : Math.min(t.q, this.qA)) : whole(o.qA, 0, t.q, t.q);
    this.two = { ...t, units: [...Model.spread(t.NA, qA), ...Model.spread(t.NB, t.q - qA)] }; this.clearRecord(); }
  // so many units in A, spread evenly inside each block: a fresh start
  setSplit(qA) { const t = this.two; qA = whole(qA, 0, t.q, this.qA); t.units = [...Model.spread(t.NA, qA), ...Model.spread(t.NB, t.q - qA)]; this.clearRecord(); }
  // one unit across: from the fullest oscillator of one block to the emptiest of the other
  cross(toB) { const { NA, NB, units } = this.two, from = toB ? [0, NA] : [NA, NA + NB], to = toB ? [NA, NA + NB] : [0, NA]; let f = -1, g = -1;
    for (let i = from[0]; i < from[1]; i++) if (units[i] > 0 && (f < 0 || units[i] > units[f])) f = i; for (let i = to[0]; i < to[1]; i++) if (g < 0 || units[i] < units[g]) g = i;
    return f >= 0 && this.move(f, g); }
  // one unit by hand, in the open activity (block or two)
  move(i, j) { const u = this.mode === 'block' ? this.block.units : this.two.units; if (i === j || !(u[i] > 0) || !(j in u)) return false; u[i]--; u[j]++; this.last = j;
    if (this.mode === 'block') this.note(); else { this.trace.push(this.qA); this.trim(); } this.bump(); return true; }
  // n random hops (attempts); the time spent at each split is counted
  hop(n = 1) { const blk = this.mode === 'block', u = blk ? this.block.units : this.two.units, N = u.length, NA = this.two.NA; if (N < 2) return; let qA = this.qA;
    for (let k = 0; k < n; k++) { const i = Math.floor(this.rnd() * N); let j = Math.floor(this.rnd() * (N - 1)); if (j >= i) j++;
      if (u[i] > 0) { u[i]--; u[j]++; this.last = j; if (blk) this.note(); else qA += (j < NA) - (i < NA); }
      if (!blk) { this.stay[qA]++; this.hops++; } }
    if (!blk) { this.trace.push(qA); this.trim(); } this.bump(); }
  trim() { if (this.trace.length > 1200) this.trace = this.trace.filter((_, i) => i % 2 === 0); }

  // ---- the numbers
  splits() { const { NA, NB, q } = this.two, k = NA + '|' + NB + '|' + q; if (this._k !== k) { this._k = k; this._s = Count.splits(NA, NB, q); this._m = this._s.reduce((a, b) => (b > a ? b : a), 0n); this._t = Count.units(NA + NB, q); } return this._s; }
  info() { if (this.mode === 'coins') { const N = this.coins.N, h = this.heads; return { N, heads: h, ways: Count.coins(N, h), total: 2n ** BigInt(N) }; }
    if (this.mode === 'block') { const { N, q, units, seen } = this.block; return { N, q, units, ways: Count.units(N, q), found: seen.length }; }
    const s = this.splits(), { NA, NB, q } = this.two, a = this.qA; return { NA, NB, q, qA: a, qB: q - a, waysA: Count.units(NA, a), waysB: Count.units(NB, q - a), ways: s[a], total: this._t, max: this._m, most: s.map((w, i) => (w === this._m ? i : -1)).filter((i) => i >= 0),
      SA: Count.ln(Count.units(NA, a)), SB: Count.ln(Count.units(NB, q - a)), S: Count.ln(s[a]), growA: Count.grow(NA, a), growB: Count.grow(NB, q - a),
      toB: a > 0 ? Count.ratio(s[a - 1], s[a]) : null, toA: a < q ? Count.ratio(s[a + 1], s[a]) : null }; }
  // plain JSON for a page around it (counts beyond 2^53 go as text)
  summary() { const plain = (o) => JSON.parse(JSON.stringify(o, (k, v) => (typeof v === 'bigint' ? (v <= 9007199254740991n ? Number(v) : v.toString()) : v))), b = this.base, now = this.setup, m = this.mode;
    const pick = (s) => { const o = { ...s[m] }; delete o.seen; return JSON.stringify(o); }; const diff = b && (b.mode !== m || pick(b) !== pick(now)) || (m === 'block' && this.block.seen.length > 1);
    return { mode: m, parts: m === 'coins' ? [{ kind: 'coins', id: 'c', heads: this.coins.heads.slice() }] : m === 'block' ? [{ kind: 'block', id: 'A', N: this.block.N, units: this.block.units.slice() }]
      : [{ kind: 'block', id: 'A', N: this.two.NA, units: this.two.units.slice(0, this.two.NA) }, { kind: 'block', id: 'B', N: this.two.NB, units: this.two.units.slice(this.two.NA) }],
      derived: plain(this.info()), run: { running: this.running, t: this.hops, ended: false }, changed: { count: diff ? 1 : 0 } }; }
}
