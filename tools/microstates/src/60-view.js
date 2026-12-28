// =====================================================================
// View -- the canvases: ways for every macrostate as bars (with what the run has actually done as an outline), the
// entropies as curves (optional layer), the units in A as time passes, and a big block as a grid of oscillators.
// =====================================================================
const View = {
  C: { bg: '#0f1a25', bar: '#4f8fce', now: '#f2b632', seen: '#8ee0a8', text: '#e9f0f6', dim: '#b4c1cd', grid: '#2b3b4a', A: '#f0a070', B: '#7fbdf0' },
  size(c) { const d = window.devicePixelRatio || 1, w = Math.round(c.clientWidth), h = Math.round(c.clientHeight); if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); } const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = View.C.bg; g.fillRect(0, 0, w, h); return { g, w, h }; },
  step(n, room) { for (const s of [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000]) if (n / s <= room) return s; return 1000; },
  font(g, bold, size) { g.font = (bold ? '600 ' : '') + size + 'px system-ui,sans-serif'; },
  ticks(g, o, n, L, bw, y, w, h) { g.strokeStyle = View.C.dim; g.lineWidth = 1; g.beginPath(); g.moveTo(L, y + 0.5); g.lineTo(L + n * bw, y + 0.5); g.stroke(); View.font(g, 0, 12); g.fillStyle = View.C.dim; g.textAlign = 'center';
    const st = View.step(n - 1, n * bw / 34); for (let i = 0; i < n; i += st) { const m = g.measureText(String(i)).width / 2 + 2; g.fillText(String(i), Math.min(w - m, Math.max(m, L + (i + 0.5) * bw)), y + 15); } g.fillText(o.xlab, w / 2, h - 8); },
  // o: { ways: BigInt[], max, now, seen: number[] | null (counts), xlab, title }
  bars(c, o) { const { g, w, h } = View.size(c), C = View.C, n = o.ways.length, L = 10, R = 10, T = 46, B = 38, W = w - L - R, H = h - T - B, bw = W / n, few = bw >= 26;
    const tot = o.seen ? o.seen.reduce((a, b) => a + b, 0) : 0, by = Math.ceil(n / 75), seen = []; // with many bars the record is averaged over a few neighbors
    if (tot) for (let i = 0; i < n; i += by) { const part = o.seen.slice(i, i + by), v = part.reduce((a, b) => a + b, 0) / part.length; for (const _ of part) seen.push(v); }
    let sum = 0n; for (const x of o.ways) sum += x; const peak = Count.ratio(o.max, sum), top = Math.max(1, tot ? Math.max(...seen) / tot / peak : 0), y = (r) => H * r / top;
    g.textBaseline = 'middle'; View.font(g, 1, 13); g.fillStyle = C.text; g.textAlign = 'left'; g.fillText(o.title, L, 13); const tw = g.measureText(o.title).width;
    if (tot) { View.font(g, 0, 12); g.fillStyle = C.seen; const t = 'green: how often it has happened'; if (g.measureText(t).width + tw + 20 < W) { g.textAlign = 'right'; g.fillText(t, w - R, 13); } else g.fillText(t, L, 29); }
    for (let i = 0; i < n; i++) { const x = L + i * bw, bh = Math.max(0.5, y(Count.ratio(o.ways[i], o.max))), gap = Math.min(4, bw * 0.16), bb = i === o.now ? Math.max(3, bw - 2 * gap) : bw - 2 * gap;
      g.fillStyle = i === o.now ? C.now : C.bar; g.fillRect(x + bw / 2 - bb / 2, T + H - bh, bb, bh); const sh = tot && seen[i] ? y(seen[i] / tot / peak) : 0;
      if (sh && by === 1 && bw > 6) { g.strokeStyle = C.seen; g.lineWidth = 2; g.strokeRect(x + gap + 1, T + H - sh, bw - 2 * gap - 2, sh); }
      if (few) { const s = Num.big(o.ways[i]); View.font(g, 1, 12); if (g.measureText(s).width < bw + 2) { g.fillStyle = C.text; g.textAlign = 'center'; g.fillText(s, x + bw / 2, T + H - Math.max(bh, sh) - 8); } } }
    if (tot && (by > 1 || bw <= 6)) { g.strokeStyle = C.seen; g.lineWidth = 2; g.beginPath(); for (let i = 0; i < n; i++) { const yy = T + H - y(seen[i] / tot / peak); if (i) g.lineTo(L + i * bw, yy); else g.moveTo(L, yy); g.lineTo(L + (i + 1) * bw, yy); } g.stroke(); }
    if (!few) { const x = L + (o.now + 0.5) * bw; g.fillStyle = C.now; g.beginPath(); g.moveTo(x, T + H + 1); g.lineTo(x - 5, T + H + 8); g.lineTo(x + 5, T + H + 8); g.fill(); }
    View.ticks(g, o, n, L, bw, T + H, w, h); View.geo = { L, bw, n }; },
  // the optional entropy picture: ln of the ways of A, of B and of both, for every split
  curves(c, o) { const { g, w, h } = View.size(c), C = View.C, n = o.SA.length, L = 10, R = 10, T = 36, B = 38, W = w - L - R, H = h - T - B, bw = W / n, S = o.SA.map((x, i) => x + o.SB[i]), top = Math.max(1, ...S), X = (i) => L + (i + 0.5) * bw, Y = (v) => T + H * (1 - v / top);
    g.textBaseline = 'middle'; View.font(g, 1, 13); g.textAlign = 'left'; let x = L; for (const [t, col] of [['Entropy:', C.text], ['A', C.A], ['B', C.B], ['A + B', C.now]]) { g.fillStyle = col; g.fillText(t, x, 13); x += g.measureText(t).width + 14; }
    for (const [s, col] of [[o.SA, C.A], [o.SB, C.B], [S, C.now]]) { g.strokeStyle = col; g.lineWidth = 2.5; g.beginPath(); s.forEach((v, i) => (i ? g.lineTo(X(i), Y(v)) : g.moveTo(X(i), Y(v)))); g.stroke(); g.fillStyle = col; g.beginPath(); g.arc(X(o.now), Y(s[o.now]), 5, 0, 7); g.fill(); }
    View.ticks(g, o, n, L, bw, T + H, w, h); View.geo = { L, bw, n }; },
  hitBar(px) { const o = View.geo; if (!o) return -1; const i = Math.floor((px - o.L) / o.bw); return i >= 0 && i < o.n ? i : -1; },
  trace(c, o) { const { g, w, h } = View.size(c), C = View.C, L = 40, R = 10, T = 24, B = 10, H = h - T - B, y = (v) => T + H * (1 - (o.q ? v / o.q : 0)); g.textBaseline = 'middle';
    View.font(g, 1, 13); g.fillStyle = C.text; g.textAlign = 'left'; g.fillText('Units in A, as time passes →', L, 10);
    View.font(g, 0, 12); g.fillStyle = C.dim; g.textAlign = 'right'; for (const v of [0, o.q]) { g.fillText(String(v), L - 5, y(v)); g.strokeStyle = C.grid; g.lineWidth = 1; g.beginPath(); g.moveTo(L, y(v)); g.lineTo(w - R, y(v)); g.stroke(); }
    if (o.best != null) { g.strokeStyle = C.bar; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(L, y(o.best)); g.lineTo(w - R, y(o.best)); g.stroke(); g.setLineDash([]); }
    const n = o.t.length, X = (i) => L + (w - L - R - 5) * i / Math.max(60, n - 1); g.strokeStyle = C.now; g.lineWidth = 2; g.lineJoin = 'round'; g.beginPath(); o.t.forEach((v, i) => { if (i) g.lineTo(X(i), y(v)); else g.moveTo(X(i), y(v)); }); g.stroke();
    g.fillStyle = C.now; g.beginPath(); g.arc(X(n - 1), y(o.t[n - 1]), 4, 0, 7); g.fill(); },
  // one square for each oscillator, brighter with more units; `full` units is the brightest
  grid(c, units, full) { const { g, w, h } = View.size(c), n = units.length; let col = 1; while (col * Math.floor(h / (w / col)) < n && col < 1000) col++; const s = Math.min(w / col, 34);
    for (let i = 0; i < n; i++) { const k = Math.min(1, units[i] / full), x = (i % col) * s, y = Math.floor(i / col) * s; g.fillStyle = units[i] ? `rgb(${Math.round(80 + 175 * k)},${Math.round(66 + 141 * k)},${Math.round(50 + 70 * k)})` : '#223140'; g.fillRect(x + 0.5, y + 0.5, s - 1, s - 1);
      if (s >= 17) { g.fillStyle = k > 0.45 ? '#1d1503' : '#f2e6cf'; View.font(g, 1, Math.max(11, Math.min(13, s * 0.6))); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(units[i]), x + s / 2, y + s / 2 + 0.5); } } },
};
