// =====================================================================
// Graphs -- the strip under the bench. Time graphs show the last few
// seconds up to the furthest time reached; the gold line is the moment on
// the bench, and dragging along a time graph takes the bench back to that
// moment (Lab.seek). Hovering reads off the value under the pointer (the
// cursor: a measuring tool, so it stays when the Values switch is off).
//   osc      x, v, a · energy against time · energy against position · resonance curve
//   string   the snapshot y(x) beside y(t) of the dot · y(t) alone
//   ripple   y(t) at the detector P · intensity along the screen line
//   sound    s(x) and Δp(x) in the tube · beats · what each listener hears
// =====================================================================
class Graphs {
  static C = { bg: '#0f1722', panel: '#121c28', grid: 'rgba(255,255,255,0.06)', zero: 'rgba(255,255,255,0.28)', text: '#8fa1b3', ink: '#dfe7ef', cursor: '#f0c860', hover: '#9fd0ff' };
  static OSC = ['#7fd6ff', '#ffb35c', '#c9a0ff'];
  static M = { l: 54, r: 12, t: 6, b: 20, gap: 7 };
  static tabs(lab) { const k = lab.kind, s = lab.setup;
    if (k === 'osc') { const sel = s.osc.parts.find((p) => p.id === lab.sel) || s.osc.parts[0], out = [['motion', 'x, v, a', 'Displacement, velocity and acceleration against time']]; if (lab.vis('energy')) out.push(['energy', 'Energy', 'Kinetic, potential and total energy against time'], ['ux', 'Energy vs x', 'Potential energy against displacement, and the total E']);
      if (sel.kind !== 'pendulum' && sel.F0 > 0) out.push(['resonance', 'Resonance', 'Steady amplitude against driving frequency']); return out; }
    if (k === 'string') return [['both', 'y(x) and y(t)', 'The snapshot of the whole string, and the motion of the dot'], ['yt', 'y(t) only', 'The motion of the dot, wider']];
    if (k === 'ripple') return [['detector', 'y(t) at P', 'The water’s height at the detector P against time'], ['screen', 'Along the screen', 'How strongly the water moves along the screen line (time-averaged)']];
    if (k === 'tube') return [['tube', 's(x) and Δp(x)', 'Displacement of the air and change in pressure along the tube']];
    if (k === 'beats') return [['beats', 'Beats', 'The two waves and their sum']];
    return [['doppler', 'What they hear', 'The pressure each listener hears against time']]; }
  static step(span, n) { const raw = span / Math.max(1, n), p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; }
  static range(vals) { let lo = Infinity, hi = -Infinity; for (const v of vals) { if (!isFinite(v)) continue; if (v < lo) lo = v; if (v > hi) hi = v; } if (!isFinite(lo)) return [-1, 1]; lo = Math.min(lo, 0); hi = Math.max(hi, 0); if (hi - lo < 1e-12) return [-1, 1]; const pad = (hi - lo) * 0.08; return [lo < 0 ? lo - pad : lo, hi > 0 ? hi + pad : hi]; }
  static sym(lo, hi) { const m = Math.max(Math.abs(lo), Math.abs(hi)) || 1; return [-m, m]; }

  draw(g, lab, W, H) { this.g = g; this.W = W; this.H = H; this.area = null; this.reads = []; g.fillStyle = Graphs.C.bg; g.fillRect(0, 0, W, H); const kind = lab.graph; if (!kind || kind === 'off') return;
    if (!lab.vis('graph')) return this.note('Graphs are off for this task.'); this.lab = lab; const w = lab.world; this.plots = [];
    if ((kind === 'energy' || kind === 'ux') && !lab.vis('energy')) return this.note('The energies are hidden in this task: the x, v, a graphs are here.');
    if (kind === 'motion' || kind === 'energy') return this.oscTime(lab, kind); if (kind === 'ux') return this.ux(lab); if (kind === 'resonance') return this.resonance(lab);
    if (kind === 'both' || kind === 'yt') return this.string(lab, kind);
    if (kind === 'detector') return this.detector(lab); if (kind === 'screen') return this.screen(lab);
    if (kind === 'tube') return this.tube(lab); if (kind === 'beats') return this.beats(lab); if (kind === 'doppler') return this.doppler(lab); }
  note(text) { const g = this.g; g.fillStyle = Graphs.C.text; g.font = "500 12px 'Source Sans 3', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, this.W / 2, this.H / 2); }
  // the window of time shown: [t0, t1]
  win(span) { const lab = this.lab, end = Math.max(span, lab.reached); return [end - span, end]; }
  // rows of curves against a shared horizontal axis. row: { title: [sym, unit], series: [{ f(u) | pts, col, name, dash, glow }], lo, hi }
  rows(list, x0v, x1v, o) { o = o || {}; const M = Graphs.M, H = this.H, n = list.length, hh = (H - M.t - M.b - (n - 1) * M.gap) / n, rc0 = o.rect || { x0: M.l, x1: this.W - M.r };
    const X = (u) => rc0.x0 + (rc0.x1 - rc0.x0) * (u - x0v) / (x1v - x0v); const out = [];
    list.forEach((row, i) => { const rc = { x0: rc0.x0, x1: rc0.x1, y0: M.t + i * (hh + M.gap), y1: M.t + i * (hh + M.gap) + hh }; out.push(this.plot(rc, row, X, x0v, x1v, { last: i === n - 1, xlab: o.xlab, cur: o.cur, upto: o.upto, xfmt: o.xfmt })); });
    if (o.time) this.area = { x0: rc0.x0, x1: rc0.x1, t0: x0v, t1: x1v, max: o.upto }; return out; }
  plot(rc, row, X, x0v, x1v, o) { const g = this.g, C = Graphs.C, N = Math.max(60, Math.round((rc.x1 - rc.x0) * 1.5)), cols = row.series.map((s) => { if (s.pts) return s.pts; const p = []; for (let i = 0; i <= N; i++) { const u = x0v + (x1v - x0v) * i / N; if (o.upto != null && u > o.upto + 1e-12) break; p.push([u, s.f(u)]); } return p; });
    let [lo, hi] = row.lo != null ? [row.lo, row.hi] : Graphs.range(cols.flat().map((q) => q[1])); if (row.symmetric) [lo, hi] = Graphs.sym(lo, hi); const hh = rc.y1 - rc.y0; if (hh > 28) hi = lo + (hi - lo) * hh / (hh - 15);
    const Y = (v) => rc.y1 - (rc.y1 - rc.y0) * (v - lo) / (hi - lo); g.fillStyle = C.panel; g.fillRect(rc.x0, rc.y0, rc.x1 - rc.x0, rc.y1 - rc.y0); g.lineWidth = 1;
    const xs = Graphs.step(x1v - x0v, Math.max(2, Math.floor((rc.x1 - rc.x0) / 55))); g.strokeStyle = C.grid; g.beginPath(); for (let u = Math.ceil(x0v / xs - 1e-9) * xs; u <= x1v + 1e-9; u += xs) { const x = Math.round(X(u)) + 0.5; g.moveTo(x, rc.y0); g.lineTo(x, rc.y1); } g.stroke();
    const vs = Graphs.step(hi - lo, Math.max(2, Math.floor((rc.y1 - rc.y0) / 20))); g.font = "10.5px 'JetBrains Mono', monospace"; g.fillStyle = C.text; g.textAlign = 'right'; g.textBaseline = 'middle';
    for (let v = Math.ceil(lo / vs) * vs; v <= hi + 1e-9; v += vs) { const y = Math.round(Y(v)) + 0.5, zero = Math.abs(v) < vs * 1e-6; g.strokeStyle = zero ? C.zero : C.grid; g.beginPath(); g.moveTo(rc.x0, y); g.lineTo(rc.x1, y); g.stroke(); if (y > rc.y0 + 15 && y < rc.y1 - 4) g.fillText(Fmt.tick(v, vs), rc.x0 - 4, y); }
    if (o.last) { g.textAlign = 'center'; g.textBaseline = 'top'; for (let u = Math.ceil(x0v / xs - 1e-9) * xs; u <= x1v + 1e-9; u += xs) { const x = X(u); if (x > rc.x0 + 8 && x < rc.x1 - 44) g.fillText(Fmt.tick(u, xs), x, rc.y1 + 3); } g.textAlign = 'right'; g.fillText(o.xlab || 't (s)', rc.x1, rc.y1 + 3 + 0); }
    g.save(); g.beginPath(); g.rect(rc.x0, rc.y0, rc.x1 - rc.x0, rc.y1 - rc.y0); g.clip();
    row.series.forEach((s, k) => { const p = cols[k]; g.strokeStyle = s.col; g.lineWidth = s.width || 1.8; g.globalAlpha = s.alpha || 1; g.setLineDash(s.dash || []); if (s.glow) { g.shadowColor = s.col; g.shadowBlur = 6; }
      g.beginPath(); let on = false; for (const [u, v] of p) { if (!isFinite(v)) { on = false; continue; } const x = X(u), y = Y(v); if (on) g.lineTo(x, y); else { g.moveTo(x, y); on = true; } } g.stroke(); g.shadowBlur = 0; g.globalAlpha = 1; g.setLineDash([]);
      if (s.dots) { g.fillStyle = s.col; for (const [u, v] of p) { g.beginPath(); g.arc(X(u), Y(v), 3.2, 0, TAU); g.fill(); } } });
    if (o.cur != null) { const x = X(o.cur); g.strokeStyle = C.cursor; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, rc.y0); g.lineTo(x, rc.y1); g.stroke(); }
    if (row.marks) for (const m of row.marks) { const x = X(m.u); g.strokeStyle = m.col || C.cursor; g.lineWidth = 1.5; g.setLineDash(m.dash || []); g.beginPath(); g.moveTo(x, rc.y0); g.lineTo(x, rc.y1); g.stroke(); g.setLineDash([]); }
    g.restore();
    // the row's title and legend, on a plate so no curve runs under the words
    const t = row.title; g.textAlign = 'left'; g.textBaseline = 'top'; let at = rc.x0 + 6, wd = 0; g.font = "italic 600 13px 'Source Serif 4', serif"; wd += g.measureText(t[0]).width + 4; g.font = "11px 'JetBrains Mono', monospace"; wd += g.measureText('(' + t[1] + ')').width + 10;
    g.font = "600 11px 'Source Sans 3', sans-serif"; for (const s of row.series) if (s.name) wd += 22 + g.measureText(s.name).width; g.fillStyle = 'rgba(18,28,40,0.88)'; g.fillRect(rc.x0 + 2, rc.y0 + 1, wd + 6, 16);
    g.font = "italic 600 13px 'Source Serif 4', serif"; g.fillStyle = C.ink; g.fillText(t[0], at, rc.y0 + 2); at += g.measureText(t[0]).width + 4; if (t[1]) { g.font = "11px 'JetBrains Mono', monospace"; g.fillStyle = C.text; g.fillText('(' + t[1] + ')', at, rc.y0 + 4); at += g.measureText('(' + t[1] + ')').width + 10; }
    g.font = "600 11px 'Source Sans 3', sans-serif"; for (const s of row.series) { if (!s.name) continue; g.fillStyle = s.col; g.fillRect(at, rc.y0 + 8, 10, 3); g.fillText(s.name, at + 13, rc.y0 + 3); at += 22 + g.measureText(s.name).width; }
    return { rc, X, Y, lo, hi, cols }; }
  // the time at canvas x, or null off the time graphs
  timeAt(x) { const a = this.area; if (!a) return null; return clamp(a.t0 + (x - a.x0) / (a.x1 - a.x0) * (a.t1 - a.t0), Math.max(0, a.t0), a.max == null ? a.t1 : a.max); }
  // the cursor: what the graphs read at canvas x (drawn by the component's hover)
  hover(g, x, y) { if (!this.plots || !this.plots.length) return; const C = Graphs.C; for (const P of this.plots) { const rc = P.rc; if (x < rc.x0 || x > rc.x1 || y < rc.y0 - 2 || y > rc.y1 + 2) continue;
      const u = P.inv ? P.inv(x) : null; if (u == null) continue; const vals = P.cols.map((c) => { let best = null, bd = Infinity; for (const q of c) { const d = Math.abs(q[0] - u); if (d < bd) { bd = d; best = q; } } return best; }).filter(Boolean);
      g.save(); g.strokeStyle = C.hover; g.globalAlpha = 0.8; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(x + 0.5, rc.y0); g.lineTo(x + 0.5, rc.y1); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
      const txt = (P.ufmt ? P.ufmt(u) : Fmt.sig(u, 3)) + '   ' + vals.map((q) => (P.vfmt ? P.vfmt(q[1]) : Fmt.sig(q[1], 3))).join(', '); g.font = "600 11px 'JetBrains Mono', monospace"; const tw = g.measureText(txt).width, bx = clamp(x + 8, rc.x0 + 2, rc.x1 - tw - 10);
      g.fillStyle = 'rgba(8,13,20,0.92)'; g.fillRect(bx, rc.y1 - 19, tw + 8, 17); g.fillStyle = C.hover; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(txt, bx + 4, rc.y1 - 10); g.restore(); } }
  keep(list, x0v, x1v, ufmt, vfmt) { this.plots = list.map((P) => ({ ...P, inv: (x) => x0v + (x - P.rc.x0) / (P.rc.x1 - P.rc.x0) * (x1v - x0v), ufmt, vfmt })); }

  // ---- the oscillator ----
  oscSel(lab) { const w = lab.world; return w.get(lab.sel) || w.list[0]; }
  oscTime(lab, kind) { const w = lab.world, o = this.oscSel(lab), many = w.list.length > 1, me = Graphs.OSC[w.list.indexOf(o)], who = many ? { name: (o.kind === 'pendulum' ? 'pendulum ' : 'spring ') + (w.list.indexOf(o) + 1) } : {}, span = Math.max(6, 4 * (isFinite(o.T) ? o.T : o.T0)), [t0, t1] = this.win(span), up = lab.reached, pend = o.kind === 'pendulum', cm = (v) => v * 100;
    let rows; const others = w.list.length > 1 ? w.list.map((q, i) => ({ f: (t) => cm(q.at(t).x), col: Graphs.OSC[i], glow: q === o, width: q === o ? 2 : 1.3, alpha: q === o ? 1 : 0.75, name: String(i + 1) })) : [{ f: (t) => cm(o.at(t).x), col: '#7fd6ff', glow: true }];
    if (kind === 'motion') rows = [{ title: [w.list.length > 1 ? 'x, s' : pend ? 's' : 'x', 'cm'], series: others, symmetric: true }, { title: ['v', 'cm/s'], series: [{ f: (t) => cm(o.at(t).v), col: many ? me : '#9fe6b8', ...who }], symmetric: true }, { title: ['a', pend ? 'cm/s² (along the arc)' : 'cm/s²'], series: [{ f: (t) => cm(o.at(t).a), col: many ? me : '#ffb35c', ...who }], symmetric: true }];
    else { const E0 = o.E0; rows = [{ title: ['E', 'J'], series: [{ f: (t) => o.at(t).K, col: '#6cb8ff', name: 'K' }, o.kind === 'spring' ? { f: (t) => o.at(t).Us, col: '#7fd68f', name: 'U spring' } : o.kind === 'hang' ? { f: (t) => o.at(t).U, col: '#7fd68f', name: 'U spring + gravity (from the middle)' } : { f: (t) => o.at(t).Ug, col: '#c9a0ff', name: 'U gravity' }, { f: (t) => o.at(t).E, col: '#f0e4c0', name: 'E total', dash: [5, 4] }], lo: 0, hi: E0 * 1.05 + 1e-9 }]; }
    const P = this.rows(rows, t0, t1, { cur: w.t, upto: up, time: true }); this.keep(P, t0, t1, (u) => 't = ' + Fmt.fix(u, 3) + ' s'); }
  ux(lab) { const o = this.oscSel(lab), w = lab.world, q = o.at(w.t), A = Math.max(0.02, o.kind === 'pendulum' ? o.L * Math.abs(o.th0) : Math.abs(o.p.x0) + 2 * (o.Ap || 0)) * 1.15, E = o.E0, cm = 100;
    const rows = [{ title: ['E', 'J'], series: [{ f: (x) => o.U(x / cm), col: '#7fd68f', name: o.kind === 'pendulum' ? 'U gravity' : o.kind === 'hang' ? 'U spring + gravity (from the middle)' : 'U spring' }, { f: () => E, col: '#f0e4c0', name: 'E', dash: [5, 4] }], lo: 0, hi: Math.max(E, o.U(-A), o.U(A)) * 1.08 + 1e-9,
      marks: [{ u: q.x * cm, col: '#7fd6ff' }] }];
    const P = this.rows(rows, -A * cm, A * cm, { xlab: (o.kind === 'pendulum' ? 's' : 'x') + ' (cm)' }); this.keep(P, -A * cm, A * cm, (u) => 'x = ' + Fmt.sig(u, 3) + ' cm');
    // the kinetic energy as the gap between U and E at the mass
    const r = P[0], x = r.X(q.x * cm), yU = r.Y(o.U(q.x)), yE = r.Y(q.E), g = this.g; g.strokeStyle = '#6cb8ff'; g.lineWidth = 4; g.beginPath(); g.moveTo(x, yU); g.lineTo(x, yE); g.stroke(); g.fillStyle = '#7fd6ff'; g.beginPath(); g.arc(x, yU, 4, 0, TAU); g.fill();
    g.font = "600 11px 'Source Sans 3', sans-serif"; g.fillStyle = '#6cb8ff'; g.textAlign = 'left'; g.textBaseline = 'middle'; if (Math.abs(yU - yE) > 14) g.fillText('K', x + 6, (yU + yE) / 2); }
  resonance(lab) { const o = this.oscSel(lab), w = lab.world; if (!o.driven) return this.note('Switch the driving force on to see resonance.'); const f0 = o.w0 / TAU, fmax = 2.4 * f0, cm = 100;
    // (a measured point: once the start-up has died away, the biggest swing over the last cycle)
    const key = [o.p.m, o.p.k, o.p.b, o.p.F0].join(); if (lab.resKey !== key) { lab.resKey = key; lab.resPts = {}; }
    const settle = o.p.b > 0 ? 8 * o.p.m / o.p.b : Infinity; if (w.t > settle && w.t > 3 / o.p.fd) { let big = 0; for (let k = 0; k <= 60; k++) big = Math.max(big, Math.abs(o.at(w.t - k / (60 * o.p.fd)).x)); lab.resPts[o.p.fd.toFixed(2)] = [o.p.fd, big * cm]; }
    const pts = Object.values(lab.resPts).sort((a, b) => a[0] - b[0]), theory = lab.hides('resonance') ? [] : [{ f: (f) => o.steady(f) * cm, col: '#f0c860', name: 'steady amplitude' }];
    const top = Math.max(o.steady(o.fPeak || f0) * cm, ...pts.map((p) => p[1]), 0.5) * 1.1;
    const P = this.rows([{ title: ['A', 'cm'], series: [...theory, { pts, col: '#7fd6ff', name: 'measured', width: 0, dots: true }], lo: 0, hi: top, marks: [{ u: o.p.fd, col: '#9fe6b8', dash: [4, 3] }] }], 0.02, fmax, { xlab: 'f_d (Hz)' });
    this.keep(P, 0.02, fmax, (u) => 'f_d = ' + Fmt.sig(u, 3) + ' Hz', (v) => Fmt.sig(v, 3) + ' cm');
    if (!(w.t > settle)) { const g = this.g; g.font = "500 11.5px 'Source Sans 3', sans-serif"; g.fillStyle = Graphs.C.text; g.textAlign = 'right'; g.textBaseline = 'top'; g.fillText(isFinite(settle) ? 'measured once the start-up dies away (t > ' + Fmt.sig(settle, 2) + ' s)' : 'no damping: the swing keeps growing at resonance', this.W - 16, 24); } }

  // ---- the string ----
  string(lab, kind) { const w = lab.world, S = lab.setup.string, R = w.rec, cm = 100, M = Graphs.M, W = this.W, up = lab.reached;
    const amp = Math.max(0.02, ...Array.from(w.env).map(Math.abs), S.left.kind === 'hand' ? 0.06 : 0) * 1.2 * cm;
    let rect = { x0: M.l, x1: W - M.r };
    if (kind === 'both') { const mid = Math.round(W * 0.5), yx = { x0: M.l, x1: mid - 18 }; rect = { x0: mid + 42, x1: W - M.r };
      const pts = []; for (let i = 0; i <= w.N; i += Math.max(1, Math.floor(w.N / 300))) pts.push([w.x[i], w.y(i) * cm]);
      const parts = lab.show.parts && w.ch.length > 1 ? w.ch.map((c, k) => { const p = []; for (let i = 0; i <= w.N; i += Math.max(1, Math.floor(w.N / 300))) p.push([w.x[i], c.y[i] * cm]); return { pts: p, col: ['#ffb35c', '#c9a0ff', '#9fe6b8'][k % 3], alpha: 0.55, width: 1.2 }; }) : [];
      const P1 = this.rows([{ title: ['y', 'cm'], series0: 0, series: [...parts, { pts, col: '#7fd6ff', glow: true }], lo: -amp, hi: amp, marks: [{ u: S.marker, col: '#ff7a9a', dash: [3, 3] }] }], 0, S.L, { rect: yx, xlab: 'x (m)' });
      this.keepBoth = { P1, L: S.L }; }
    // (a steady wave that is let out at the far end: about eight cycles, so that one can be read off)
    const span = S.left.kind === 'sine' && S.right.kind === 'absorb' ? clamp(8 / S.left.f, 1, 8) : 4, [t0, t1] = this.win(span), pts = []; for (let i = 0; i < R.t.length; i++) if (R.t[i] >= t0 - 1e-9 && R.t[i] <= w.t + 1e-9) pts.push([R.t[i], R.y[i] * cm]);
    const ahead = []; for (let i = 0; i < R.t.length; i++) if (R.t[i] > w.t && R.t[i] >= t0) ahead.push([R.t[i], R.y[i] * cm]);
    const P2 = this.rows([{ title: ['y', 'cm, pink dot'], series: [{ pts, col: '#ff7a9a', glow: true }, { pts: ahead, col: '#ff7a9a', alpha: 0.3 }], lo: -amp, hi: amp }], t0, t1, { rect, cur: w.t, time: true, upto: up });
    this.keep(P2, t0, t1, (u) => 't = ' + Fmt.fix(u, 3) + ' s', (v) => Fmt.sig(v, 3) + ' cm');
    if (kind === 'both') { const P1 = this.keepBoth.P1; this.plots.push(...P1.map((P) => ({ ...P, inv: (x) => (x - P.rc.x0) / (P.rc.x1 - P.rc.x0) * S.L, ufmt: (u) => 'x = ' + Fmt.sig(u, 3) + ' m', vfmt: (v) => Fmt.sig(v, 3) + ' cm' }))); } }

  // ---- the ripple tank ----
  detector(lab) { const w = lab.world, P = lab.setup.ripple.P, [p0, q0] = w.phasor(P.x, P.y), span = Math.max(1.5, 5 / lab.setup.ripple.f), [t0, t1] = this.win(span), up = lab.reached, y = (t) => p0 * Math.cos(w.w * t) + q0 * Math.sin(w.w * t);
    const amp = Math.max(0.5, Math.hypot(p0, q0) * w.gain, 2) * 1.15, pp = w.pair, rows = [{ title: ['y', 'mm, the water at P'], series: [{ f: (t) => y(t) * (lab.setup.ripple.plane && lab.setup.ripple.barrier && P.x > lab.setup.ripple.barrier.x ? w.gain : 1), col: '#7fd6ff', glow: true }], lo: -amp, hi: amp }];
    if (pp && lab.show.paths && lab.vis('paths')) { const one = (s) => (t) => { const r = Math.hypot(P.x - s.x, P.y - s.y); return Math.cos(w.k * r + s.ph - w.w * t); }; if (!lab.setup.ripple.plane) rows[0].series.unshift({ f: one(pp[0]), col: '#5bd0e0', alpha: 0.45, width: 1.2, name: 'from S₁' }, { f: one(pp[1]), col: '#9aa8ff', alpha: 0.45, width: 1.2, name: 'from S₂' }); }
    const Q = this.rows(rows, t0, t1, { cur: w.t, upto: up, time: true }); this.keep(Q, t0, t1, (u) => 't = ' + Fmt.fix(u, 3) + ' s', (v) => Fmt.sig(v, 3) + ' mm'); }
  screen(lab) { const w = lab.world, xs = lab.setup.ripple.screen; if (w.arc) return this.arcGraph(lab); if (xs == null) return this.note('Switch the screen line on (pick the tank) to see the pattern along it.');
    const s = w.screen(xs, 300), cm = 100, pts = s.ys.map((y, i) => [y * cm, s.I[i]]), Py = lab.setup.ripple.P.y * cm, h = w.H / 2 * cm;
    const bar = w.bar, Lx = bar ? xs - bar.x : 0, marks = Math.abs(lab.setup.ripple.P.x - xs) < 0.01 ? [{ u: Py, col: '#f0c860' }] : [], extra = [];
    // one slit: where a sin θ = mλ meets the screen; two wide slits: one slit's envelope (sin β/β)², faint
    if (bar && Lx > 0.01 && w.single) for (const q of w.minima()) { const y = Lx * Math.tan(q.theta) * cm; if (Math.abs(y) < h) marks.push({ u: y, col: 'rgba(255,138,152,0.8)', dash: [4, 3] }); }
    // (the side bands of one slit are faint: a ×10 copy shows them, and that they really go dark at the marks)
    if (bar && Lx > 0.01 && w.single) extra.push({ pts: pts.map(([y, v]) => [y, Math.min(1.04, 10 * v)]), col: 'rgba(159,216,255,0.45)', width: 1.1, name: '×10' });
    if (bar && Lx > 0.01 && bar.n === 2 && !lab.hides('envelope')) extra.push({ f: (y) => w.envelope(Math.atan2(y / cm, Lx)), col: 'rgba(240,200,96,0.6)', dash: [5, 4], width: 1.2, name: 'one slit’s envelope' });
    const P = this.rows([{ title: ['I', 'relative'], series: [...extra, { pts, col: '#9fd8ff', glow: true }], lo: 0, hi: 1.05, marks }], -h, h, { xlab: 'y (cm)' });
    this.keep(P, -h, h, (u) => 'y = ' + Fmt.sig(u, 3) + ' cm', (v) => Fmt.fix(v, 2));
    // the old sim's screen strip: how bright the screen looks, along the bottom of the graph
    const r = P[0], g = this.g, sy = r.rc.y1 - 9; for (let i = 0; i < s.ys.length - 1; i++) { const x = r.X(s.ys[i] * cm), x2 = r.X(s.ys[i + 1] * cm), I = s.I[i]; g.fillStyle = 'rgb(' + Math.round(14 + I * 70) + ',' + Math.round(22 + I * 180) + ',' + Math.round(33 + I * 188) + ')'; g.fillRect(x, sy, x2 - x + 0.6, 8); }
    const miss = w.missingOrders().filter((m) => Math.abs(Lx * Math.tan(Math.asin(m * w.lambda / bar.d))) < w.H / 2), tx = w.single ? 'dashed: a sin θ = mλ (far from the slit)' : miss.length ? 'bright line m = ' + miss.join(', ') + ' falls on a minimum of one slit: missing' : bar && bar.n === 2 ? 'a bright line that falls on a minimum of the envelope is missing' : '';
    if (tx) { g.font = "500 11px 'Source Sans 3', sans-serif"; const tw = g.measureText(tx).width; g.fillStyle = 'rgba(18,28,40,0.88)'; g.fillRect(r.rc.x1 - tw - 10, r.rc.y0 + 1, tw + 8, 16); g.fillStyle = Graphs.C.ink; g.textAlign = 'right'; g.textBaseline = 'top'; g.fillText(tx, r.rc.x1 - 6, r.rc.y0 + 3); } }

  // the semicircular screen unrolled by angle: intensity against θ, the strip "what you'd see", every bright fringe numbered
  arcGraph(lab) { const w = lab.world, s = w.arcScreen(361), deg = 180 / Math.PI, pts = s.th.map((t, i) => [t * deg, s.I[i]]), F = w.fringes(), Pth = lab.setup.ripple.arc.th;
    const marks = [{ u: Pth, col: '#f0c860' }]; if (lab.show.nodal && lab.vis('nodal')) for (const q of w.darks()) marks.push({ u: q.theta * deg, col: 'rgba(255,138,152,0.7)', dash: [4, 3] });
    const P = this.rows([{ title: ['I', 'relative'], series: [{ pts, col: '#9fd8ff', glow: true }], lo: 0, hi: 1.42, marks }], -90, 90, { xlab: 'θ (°)' }), r = P[0], g = this.g;
    this.keep(P, -90, 90, (u) => 'θ = ' + Fmt.fix(u, 1) + '°', (v) => Fmt.fix(v, 2));
    const sy = r.rc.y1 - 9; for (let i = 0; i < s.th.length - 1; i++) { const x = r.X(s.th[i] * deg), x2 = r.X(s.th[i + 1] * deg), I = s.I[i]; g.fillStyle = 'rgb(' + Math.round(14 + I * 70) + ',' + Math.round(22 + I * 180) + ',' + Math.round(33 + I * 188) + ')'; g.fillRect(x, sy, x2 - x + 0.6, 8); }
    // each bright fringe: a tick at its true angle and its m (thinned when they crowd)
    if (!lab.hides('count')) { g.font = "700 10.5px 'JetBrains Mono', monospace"; g.textAlign = 'center'; g.textBaseline = 'bottom'; let lastX = -1e9; const placed = [];
      for (const f of F.slice().sort((a, b) => Math.abs(a.m) - Math.abs(b.m))) { const x = r.X(f.theta * deg), txt = (f.m > 0 ? '+' : f.m < 0 ? '−' : '') + Math.abs(f.m); if (placed.some((q) => Math.abs(q - x) < 16)) continue; placed.push(x);
        g.fillStyle = f.grazing ? '#ffb35c' : '#f6dc8a'; g.fillRect(x - 0.75, r.Y(1.08), 1.5, 5); g.fillText(txt, clamp(x, r.rc.x0 + 6, r.rc.x1 - 6), r.Y(1.08) - 1); } }
    if (lab.values && !lab.hides('count') && w.pair) { const tx = w.coincide ? 'the sources coincide: no fringes' : Math.abs(w.dPhi) < 1e-9 ? 'mλ = d sin θ, sin θ ≤ 1: m ≤ d/λ = ' + Fmt.fix(w.d / w.lambda, 2) + ', ' + F.length + (F.length === 1 ? ' fringe' : ' fringes') : F.length + (F.length === 1 ? ' bright fringe' : ' bright fringes'); g.font = "500 11px 'Source Sans 3', sans-serif"; const tw = g.measureText(tx).width;
      g.fillStyle = 'rgba(18,28,40,0.88)'; g.fillRect(r.rc.x1 - tw - 10, r.rc.y0 + 1, tw + 8, 16); g.fillStyle = Graphs.C.ink; g.textAlign = 'right'; g.textBaseline = 'top'; g.fillText(tx, r.rc.x1 - 6, r.rc.y0 + 3); } }

  // ---- sound ----
  tube(lab) { const w = lab.world, L = w.L, n = 240, s = [], p = []; for (let i = 0; i <= n; i++) { const x = L * i / n; s.push([x * 100, w.disp(x)]); p.push([x * 100, w.press(x)]); }
    const nd = w.nodes(), marks = lab.show.nodes ? nd.disp.map((x) => ({ u: x * 100, col: 'rgba(255,214,107,0.55)', dash: [3, 3] })) : [];
    const env = (f) => (w.mode === 'standing' ? [1, -1].map((k) => ({ f: (u) => k * f(u / 100), col: 'rgba(200,214,228,0.45)', dash: [3, 4], width: 1 })) : []);
    const P = this.rows([{ title: ['s', '× ' + Fmt.sig(SoundSim.S0 * 1e6, 2) + ' µm: how far the air is pushed along'], series: [...env((x) => w.shape(x)), { pts: s, col: '#7fd6ff', glow: true }], lo: -1.15, hi: 1.15, marks }, { title: ['Δp', '× ' + Fmt.sig(w.pAmp, 2) + ' Pa: pressure above normal'], series: [...env((x) => w.pshape(x)), { pts: p, col: '#ff9f6b' }], lo: -1.15, hi: 1.15, marks }], 0, L * 100, { xlab: 'x (cm)' });
    this.keep(P, 0, L * 100, (u) => 'x = ' + Fmt.sig(u, 3) + ' cm', (v) => Fmt.fix(v, 2)); }
  beats(lab) { const w = lab.world, b = lab.setup.sound.beats, t = w.t, zw = 0.02, z0 = Math.max(0, t - zw), span = 2, [t0, t1] = this.win(span), up = lab.reached;
    const ms = (u) => u * 1000; const zoom = [{ f: (u) => w.beat(u / 1000)[0], col: '#5bd0e0', alpha: 0.7, width: 1.2 }, { f: (u) => w.beat(u / 1000)[1], col: '#9aa8ff', alpha: 0.7, width: 1.2 }, { f: (u) => w.beat(u / 1000)[0] + w.beat(u / 1000)[1], col: '#f0e4c0' }];
    const M = Graphs.M, mid = Math.round(this.W * 0.4);
    const P1 = this.rows([{ title: ['y', 'both, and sum: 20 ms'], series: zoom, lo: -2.2, hi: 2.2 }], ms(z0), ms(z0 + zw), { rect: { x0: M.l, x1: mid - 10 }, xlab: 't (ms)' });
    const dense = []; const N = 1600; for (let i = 0; i <= N; i++) { const u = t0 + (t1 - t0) * i / N; if (u > up) break; const [a, c] = w.beat(u); dense.push([u, a + c]); }
    const env = lab.hides('envelope') ? [] : [{ f: (u) => w.envelope(u), col: '#f0c860', dash: [4, 3], width: 1.2, name: 'loudness' }, { f: (u) => -w.envelope(u), col: '#f0c860', dash: [4, 3], width: 1.2 }];
    const P2 = this.rows([{ title: ['y', 'sum, last 2 s'], series: [{ pts: dense, col: '#e8eef4', width: 1, alpha: 0.85 }, ...env], lo: -2.3, hi: 2.3 }], t0, t1, { rect: { x0: mid + 40, x1: this.W - M.r }, cur: t, upto: up, time: true });
    this.keep(P2, t0, t1, (u) => 't = ' + Fmt.fix(u, 3) + ' s'); }
  doppler(lab) { const w = lab.world, D = SoundSim.DOP, tEnd = w.dopEnd, up = lab.reached;
    // the pressure a listener hears at time t: the crest phase of the moment the sound left the source
    const heardAt = (xL) => (t) => { let lo = -5, hi = t; const g = (te) => te + Math.abs(xL - w.srcX(te)) / w.v - t; if (g(t) < 0) return NaN; if (w.mach >= 1) { /* (several sounds can arrive at once: take the latest) */ }
      if (g(0) > 0) return NaN; lo = 0; for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (g(m) > 0) hi = m; else lo = m; } return Math.cos(TAU * lab.setup.sound.doppler.f * lo); };
    const P = this.rows([{ title: ['Δp', 'ahead (listener A)'], series: [{ f: heardAt(D.xa), col: '#7fd6ff' }], lo: -1.2, hi: 1.2 }, { title: ['Δp', 'behind (listener B)'], series: [{ f: heardAt(D.xb), col: '#ff9f6b' }], lo: -1.2, hi: 1.2 }], 0, tEnd, { cur: w.t, upto: up, time: true });
    this.keep(P, 0, tEnd, (u) => 't = ' + Fmt.fix(u, 3) + ' s'); }
}
