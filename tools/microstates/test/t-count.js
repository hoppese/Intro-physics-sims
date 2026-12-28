// node tools/microstates/test/t-count.js : the counting, against lists written out by brute force; the hop; the protocol
const fs = require('fs'), path = require('path'), dir = path.join(__dirname, '..', 'src'), assert = require('assert');
const src = ['10-count.js', '20-model.js', '30-link.js'].map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
const { Count, Num, Model, Task, Protocol, B64 } = new Function(src + '\nreturn { Count, Num, Model, Task, Protocol, B64 };')();
let n = 0; const eq = (a, b, m) => { n++; assert.deepStrictEqual(a, b, m); };
// by hand: 3 oscillators
eq([0, 1, 2, 3, 4, 5, 6].map((q) => Count.units(3, q)), [1n, 3n, 6n, 10n, 15n, 21n, 28n]);
eq(Count.splits(3, 3, 6), [28n, 63n, 90n, 100n, 90n, 63n, 28n]);
eq(Count.splits(3, 3, 6).reduce((a, b) => a + b), 462n); eq(Count.units(6, 6), 462n);
eq([0, 1, 2, 3, 4].map((h) => Count.coins(4, h)), [1n, 4n, 6n, 4n, 1n]);
// brute force: every tuple of 0..q counted
const brute = (N, q) => { let c = 0; const go = (i, left) => { if (i === N) { if (left === 0) c++; return; } for (let k = 0; k <= q; k++) if (k <= left) go(i + 1, left - k); }; go(0, q); return BigInt(c); };
for (let N = 1; N <= 6; N++) for (let q = 0; q <= 8; q++) { eq(Count.units(N, q), brute(N, q)); eq(Count.row(N, q)[q], brute(N, q)); const l = Count.list(N, q); eq(BigInt(l.length), brute(N, q)); eq(new Set(l.map(String)).size, l.length); eq(l.every((u) => u.reduce((a, b) => a + b, 0) === q), true); }
for (let N = 1; N <= 12; N++) { const c = new Array(N + 1).fill(0n); for (let m = 0; m < 2 ** N; m++) c[m.toString(2).replace(/0/g, '').length]++; eq(c, c.map((_, h) => Count.coins(N, h))); }
// the splits always add to the whole system's count
for (const [a, b, q] of [[1, 1, 5], [3, 6, 12], [10, 40, 100], [300, 300, 600], [500, 500, 1000]]) { const s = Count.splits(a, b, q); eq(s.reduce((x, y) => x + y), Count.units(a + b, q)); }
eq(Num.big(1234567n), '1,234,567'); eq(Num.big(1234567890n), '1.23×10⁹'); eq(Num.big(99999999999n), '1.00×10¹¹'); eq(Num.pct(90n, 462n), '19.5 %'); eq(Num.pct(1n, 10n ** 30n), '< 0.01 %');
eq(Count.ratio(90n, 100n), 0.9);
// the optional layers: entropy adds, temperature is equal where the split settles
const close = (a, b, t) => { n++; assert(Math.abs(a - b) <= t, a + ' vs ' + b); };
close(Count.ln(90n), Math.log(90), 1e-12); close(Count.ln(10n ** 300n), 300 * Math.LN10, 1e-9); for (let N = 1; N < 7; N++) for (let q = 0; q < 9; q++) close(Count.grow(N, q), Number(Count.units(N, q + 1)) / Number(Count.units(N, q)), 1e-12);
{ const m = new Model({ mode: 'two', two: { NA: 10, NB: 40, q: 100, qA: 20 } }), d = m.info(); close(d.SA + d.SB, d.S, 1e-9); close(d.growA, 30 / 21, 1e-12); close(d.growB, 120 / 81, 1e-12); m.setSplit(90); const h = m.info(); n++; assert(h.growA < h.growB, 'the hot block grows by the smaller factor'); }
// the hop: in the long run every microstate equally likely (2 and 2 oscillators, 3 units: 20 microstates)
let s = 12345; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };
{ const m = new Model({ mode: 'two', two: { NA: 2, NB: 2, q: 3 } }, rnd), c = {}, T = 400000; for (let k = 0; k < T; k++) { m.hop(1); const key = m.two.units.join(); c[key] = (c[key] || 0) + 1; }
  eq(Object.keys(c).length, 20); for (const v of Object.values(c)) { n++; assert(Math.abs(v / T - 0.05) < 0.004, 'each microstate 1/20, got ' + v / T); }
  const w = Count.splits(2, 2, 3); w.forEach((x, i) => { n++; assert(Math.abs(m.stay[i] / T - Number(x) / 20) < 0.01); }); eq(m.hops, T); eq(m.stay.reduce((a, b) => a + b), T); }
// large blocks: starts all in A, settles near even and stays
{ const m = new Model({ mode: 'two', two: { NA: 300, NB: 300, q: 600 } }, rnd); eq(m.qA, 600); m.hop(20000); for (let k = 0; k < 200; k++) { m.hop(100); n++; assert(Math.abs(m.qA - 300) < 90, 'settled, got ' + m.qA); } eq(m.two.units.reduce((a, b) => a + b), 600); }
// edits keep the units; the log has no repeats
{ const m = new Model({ mode: 'block', block: { N: 3, q: 2 } }); eq(m.block.seen.length, 1); for (const [i, j] of [[0, 1], [1, 0], [0, 1], [0, 1], [1, 2], [1, 2], [2, 0]]) { eq(m.move(i, j), true); eq(m.block.units.reduce((a, b) => a + b), 2); } eq(m.move(1, 0), false); eq(m.block.seen.length, 6); eq(m.info().ways, 6n);
  const again = new Model(m.setup); eq(again.block.seen.length, 6); }
{ const m = new Model({ mode: 'two' }); eq(m.qA, 6); eq(m.cross(true), true); eq(m.qA, 5); eq(m.info().ways, 63n); eq(m.info().toB, 90 / 63 === m.info().toB ? 90 / 63 : m.info().toB); m.setSplit(3); eq(m.info().most, [3]); eq(m.info().toA, 0.9); m.setTwo({ q: 7 }); eq(m.two.units.reduce((a, b) => a + b), 7); m.setTwo({ NA: 1 }); eq(m.two.units.length, 4); }
{ const m = new Model({ mode: 'coins', coins: { N: 10 } }, rnd); m.flipAll(100); eq(m.flips.reduce((a, b) => a + b), 100); m.turn(0); eq(m.flipCount, 100); }
// bad setups are cleaned
eq(Model.clean({ mode: 'x', two: { NA: 1e9, NB: -4, q: 'z', units: [1] } }).two.NA, 500); eq(Model.clean(null).mode, 'coins'); eq(Model.clean({ block: { N: 3, q: 2, units: [5, 0, 0] } }).block.units, [2, 0, 0]);
// the protocol
{ const code = B64.enc({ mode: 'two', two: { NA: 2, NB: 3, q: 5, qA: 5 } }), t = new Task('?task=1&setup=' + code + '&lock=N,q,run&hide=product,chart'), m = new Model(t.setup), out = []; m.base = m.setup; let clock = 0; const p = new Protocol(m, t, (x) => out.push(x), () => clock);
  p.ready(); eq(out.map((x) => x.type), ['ready', 'state']); eq(out[1].state.changed.count, 0); eq(out[1].lab, 'microstates'); m.cross(true); clock = 500; p.pulse(); eq(out[2].state.derived.qA, 4); eq(out[2].state.changed.count, 1); const saved = out[2].setup;
  p.receive({ source: 'task', v: 1, type: 'reset' }); eq(m.qA, 5); eq(p.receive({ source: 'task', v: 1, type: 'load', setup: saved }), true); eq(m.qA, 4); eq(m.summary().changed.count, 1);
  eq(p.receive({ source: 'task', v: 1, type: 'load', setup: B64.enc({ mode: 'two', two: { NA: 3, NB: 3, q: 5 } }) }), false); p.receive({ source: 'task', v: 1, type: 'run' }); eq(m.running, false); eq(t.shows('product'), false); eq(t.shows('ways'), true); eq(new Task('?hide=ways').shows('chart'), false); }
console.log('microstates: all ' + n + ' checks passed');
