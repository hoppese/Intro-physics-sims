// =====================================================================
// Count -- exact counting with BigInt. Nothing here is rounded.
//   coins:       ways to get h heads from N coins            N! / (h! (N-h)!)
//   oscillators: ways to put q units in N oscillators        (q+N-1)! / (q! (N-1)!)
// =====================================================================
const Count = {
  choose(n, k) { if (k < 0 || k > n) return 0n; k = Math.min(k, n - k); let c = 1n; for (let i = 1; i <= k; i++) c = c * BigInt(n - k + i) / BigInt(i); return c; },
  coins(N, h) { return Count.choose(N, h); },
  units(N, q) { return N < 1 ? (q === 0 ? 1n : 0n) : Count.choose(q + N - 1, N - 1); },
  // ways for q = 0..Q in N oscillators, each from the one before
  row(N, Q) { const r = [1n]; for (let q = 0; q < Q; q++) r.push(r[q] * BigInt(q + N) / BigInt(q + 1)); return r; },
  // ways for every split: index = units in A
  splits(NA, NB, q) { const a = Count.row(NA, q), b = Count.row(NB, q); return a.map((w, i) => w * b[q - i]); },
  // every arrangement of q units in N oscillators, as arrays (for small cases only)
  list(N, q) { if (N === 1) return [[q]]; const out = []; for (let k = q; k >= 0; k--) for (const r of Count.list(N - 1, q - k)) out.push([k, ...r]); return out; },
  // natural log of a count, however big (entropy, in units of k_B)
  ln(b) { if (b <= 0n) return -Infinity; const s = b.toString(), k = Math.max(0, s.length - 16); return Math.log(Number(s.slice(0, s.length - k))) + k * Math.LN10; },
  // the factor by which N oscillators' ways grow when they get one more unit: (q+N)/(q+1)
  grow(N, q) { return (q + N) / (q + 1); },
  // a / b as a number, when both may be far too big for one
  ratio(a, b) { if (b === 0n) return 0; const n = 10n ** 15n; if (a <= b * 1000n) return Number(a * n / b) / 1e15; return Number(a / b); },
};

const Num = {
  SUP: { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' },
  // 1234567 -> "1,234,567"; from ten digits on, "1.23×10¹²" (rounded for reading; the count itself is exact)
  big(b) { const s = b.toString(); if (s.length <= 9) return s.replace(/\B(?=(\d{3})+$)/g, ','); let e = s.length - 1, m = Math.round(Number(s.slice(0, 5)) / 100); if (m >= 1000) { m = 100; e++; }
    return (m / 100).toFixed(2) + '×10' + String(e).replace(/\d/g, (d) => Num.SUP[d]); },
  exact(b) { return b.toString().length <= 9; },
  // a share as a percentage that never reads 0 or 100 unless it is
  pct(a, b) { if (a === b) return '100 %'; const p = Count.ratio(a, b) * 100; if (a === 0n) return '0 %'; if (p < 0.01) return '< 0.01 %'; if (p > 99.99) return '> 99.99 %'; return (p >= 10 ? p.toFixed(1) : p.toFixed(2)) + ' %'; },
  // a plain number to three figures
  sig(x) { return x >= 999.5 ? Num.big(BigInt(Math.round(x))) : x === 0 ? '0' : x < 0.001 ? 'less than 0.001' : x.toPrecision(3); },
};
