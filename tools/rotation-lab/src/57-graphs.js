// =====================================================================
// Graphs -- the strip under the bench.
//   turntable  rotation: θ, ω, α against time   ·  spin: I, L, K against time
//   ramp       speeds: v of every object (the race)  ·  energy: where one object's energy is
//   beam       torques: each force's torque about P, as bars, and their sum  ·  tilt: θ, ω, α
// The gold line is the moment on the bench; dragging along a time graph
// takes the bench back to that moment (Lab.seek).
// =====================================================================
class Graphs {
  static H = 196;
  static C = { bg: '#0f1722', grid: 'rgba(255,255,255,0.06)', zero: 'rgba(255,255,255,0.26)', text: '#8fa1b3', ink: '#dfe7ef', cursor: '#f0c860' };
  static M = { l: 60, r: 14, t: 8, b: 22, gap: 8 };
  static TABS = {
    turntable: [['rotation', 'θ, ω, α', 'Angle turned, angular velocity and angular acceleration against time'], ['spin', 'I, L, K', 'Moment of inertia, angular momentum and kinetic energy against time']],
    ramp: [['race', 'Speeds', 'The speed of every object against time'], ['energy', 'Energy', 'Where the picked object’s energy is: moving, spinning, height, heat']],
    beam: [['torques', 'Torques', 'Each force’s torque about P (counter-clockwise +), and their sum'], ['tilt', 'θ, ω, α', 'The beam’s tilt, angular velocity and angular acceleration against time']],
  };
  static step(span, n) { const raw = span / Math.max(1, n), p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; }
  static range(vals) { let lo = 0, hi = 0; for (const v of vals) { if (!isFinite(v)) continue; if (v < lo) lo = v; if (v > hi) hi = v; } if (hi - lo < 1e-9) return [-1, 1]; const pad = (hi - lo) * 0.1; return [lo < 0 ? lo - pad : lo, hi > 0 ? hi + pad : hi]; }

  draw(g, lab, W, H) { const C = Graphs.C; this.g = g; this.W = W; this.H = H; this.area = null; g.fillStyle = C.bg; g.fillRect(0, 0, W, H);
    const kind = lab.graph, w = lab.world; if (!kind || kind === 'off') return;
    // (a task that hides the values hides the graphs too, unless it shows them: they carry numbers, and the faint rest of the run)
    if (lab.hidden || !lab.vis('graphs') || (!lab.vis('values') && !lab.showKeys.has('graphs'))) { this.note(lab.task ? 'Graphs hidden for this task.' : 'Graphs hidden: predict first, then press Show values.'); return; }
    if (kind === 'torques') return this.torques(lab);
    const R = w.rec, M = Graphs.M; if (!R.length) return; const tEnd = R[R.length - 1].t, ts = Graphs.step(Math.max(tEnd, 2), 6), tmax = Math.max(2, Math.ceil(tEnd / ts - 1e-9) * ts);
    this.area = { x0: M.l, x1: W - M.r, tmax }; this.cur = w.t; const col = (vals) => vals;
    const rows = (list) => { const hh = (H - M.t - M.b - (list.length - 1) * M.gap) / list.length; list.forEach((row, k) => this.plot({ x0: M.l, x1: W - M.r, y0: M.t + k * (hh + M.gap), y1: M.t + k * (hh + M.gap) + hh }, R, row.series, { last: k === list.length - 1, title: row.title, legend: row.legend })); };
    if (kind === 'rotation') return rows([{ title: ['θ', 'rad'], series: [{ vals: R.map((r) => r.th), col: '#9fe6b8' }] }, { title: ['ω', 'rad/s'], series: [{ vals: R.map((r) => r.w), col: Renderer.C.spin }] }, { title: ['α', 'rad/s²'], series: [{ vals: R.map((r) => r.a), col: '#ffb35c' }] }]);
    if (kind === 'spin') return rows([{ title: ['I', 'kg·m²'], series: [{ vals: R.map((r) => r.I), col: '#9fb3c6' }] }, { title: ['L', 'kg·m²/s'], series: [{ vals: R.map((r) => r.L), col: Renderer.C.mom }] }, { title: ['K', 'J'], series: [{ vals: R.map((r) => r.K), col: '#ff9f6b' }] }]);
    if (kind === 'tilt') return rows([{ title: ['θ', '°'], series: [{ vals: R.map((r) => Angle.deg(r.phi)), col: '#9fe6b8' }] }, { title: ['ω', 'rad/s'], series: [{ vals: R.map((r) => r.w), col: Renderer.C.spin }] }, { title: ['α', 'rad/s²'], series: [{ vals: R.map((r) => r.a), col: '#ffb35c' }] }]);
    if (kind === 'race') { const series = w.bodies.map((b, i) => ({ vals: R.map((r) => r.b[i].v), col: Renderer.shade(Renderer.colour(b.lane), 1.3), name: lab.labels.get(b.id).sub })); if (!series.length) return this.note('Add something to roll: + Add.');
      return rows([{ title: ['v', 'm/s'], series, legend: true }]); }
    if (kind === 'energy') { const i = Math.max(0, w.bodies.findIndex((b) => b.id === lab.sel)), b = w.bodies[i]; if (!b) return this.note('Add something to roll: + Add.'); const E0 = w.E0[i];
      const ser = [{ vals: R.map((r) => r.b[i].K), col: '#6cb8ff', name: 'K moving' }, { vals: R.map((r) => r.b[i].Kr), col: '#c9a0ff', name: 'K spinning', dash: [6, 4] }, { vals: R.map((r) => r.b[i].U), col: '#7fd68f', name: 'U height' }];
      // heat: from skidding, and (once it reaches the end) in the sand that catches it
      const skid = R.map((r) => E0 - r.b[i].K - r.b[i].Kr - r.b[i].U - (r.b[i].S || 0)), sand = R.map((r) => r.b[i].S || 0);
      if (skid.some((x) => x > 1e-6)) ser.push({ vals: skid, col: '#ff9f6b', name: 'heat, skidding' });
      if (sand.some((x) => x > 1e-6)) ser.push({ vals: sand, col: '#e0c07a', name: 'heat in sand' });
      return rows([{ title: ['E', 'J'], series: ser, legend: true, of: lab.labels.get(b.id).name }]); } }
  note(text) { const g = this.g; g.fillStyle = Graphs.C.text; g.font = "500 12px 'Source Sans 3', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, this.W / 2, this.H / 2); }
  // one panel: series over time
  plot(rc, R, series, o) { const g = this.g, C = Graphs.C, tmax = this.area.tmax, X = (t) => rc.x0 + (rc.x1 - rc.x0) * t / tmax, vals = []; for (const s of series) for (const v of s.vals) vals.push(v);
    // (room above the data for the row's title, so no curve runs under it)
    let [lo, hi] = Graphs.range(vals); const hh = rc.y1 - rc.y0; if (o.title && hh > 40) hi = lo + (hi - lo) * hh / (hh - 18); const Y = (v) => rc.y1 - (rc.y1 - rc.y0) * (v - lo) / (hi - lo);
    g.fillStyle = '#121c28'; g.fillRect(rc.x0, rc.y0, rc.x1 - rc.x0, rc.y1 - rc.y0); g.lineWidth = 1; g.strokeStyle = C.grid;
    const ts = Graphs.step(tmax, 6); g.beginPath(); for (let t = 0; t <= tmax + 1e-9; t += ts) { const x = Math.round(X(t)) + 0.5; g.moveTo(x, rc.y0); g.lineTo(x, rc.y1); } g.stroke();
    const vs = Graphs.step(hi - lo, Math.max(2, Math.floor((rc.y1 - rc.y0) / 18))); g.font = "10.5px 'JetBrains Mono', monospace"; g.fillStyle = C.text; g.textAlign = 'right'; g.textBaseline = 'middle';
    for (let v = Math.ceil(lo / vs) * vs; v <= hi + 1e-9; v += vs) { const y = Math.round(Y(v)) + 0.5; g.strokeStyle = Math.abs(v) < vs * 1e-6 ? C.zero : C.grid; g.beginPath(); g.moveTo(rc.x0, y); g.lineTo(rc.x1, y); g.stroke(); if (y > rc.y0 + 5 && y < rc.y1 - 5) g.fillText(Fmt.sig(Math.abs(v) < vs * 1e-6 ? 0 : v, 3), rc.x0 - 5, y); }
    if (o.last) { g.textAlign = 'center'; g.textBaseline = 'top'; for (let t = 0; t <= tmax + 1e-9; t += ts) g.fillText(Fmt.num(t, 2), X(t), rc.y1 + 4); g.textAlign = 'right'; g.fillText('t (s)', rc.x0 - 6, rc.y1 + 4); }
    g.lineJoin = 'round'; for (const s of series) { g.strokeStyle = s.col; g.lineWidth = 2; g.setLineDash(s.dash || []); g.beginPath(); let on = false; R.forEach((r, i) => { const v = s.vals[i]; if (!isFinite(v) || r.t > this.cur + 1e-9) return; const x = X(r.t), y = Y(v); if (on) g.lineTo(x, y); else { g.moveTo(x, y); on = true; } }); g.stroke();
      g.globalAlpha = 0.3; g.beginPath(); on = false; R.forEach((r, i) => { const v = s.vals[i]; if (!isFinite(v) || r.t < this.cur - 1e-9) return; const x = X(r.t), y = Y(v); if (on) g.lineTo(x, y); else { g.moveTo(x, y); on = true; } }); g.stroke(); g.globalAlpha = 1; g.setLineDash([]); }
    const x = X(this.cur); g.strokeStyle = C.cursor; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, rc.y0); g.lineTo(x, rc.y1); g.stroke();
    // the panel's title, and a legend for several series
    g.textAlign = 'left'; g.textBaseline = 'top'; let at = rc.x0 + 6; const t = o.title;
    // (on a plate, so a curve running along the top does not cross the words)
    if (t || o.legend) { g.font = "11px 'JetBrains Mono', monospace"; let wd = t ? 26 + g.measureText('(' + t[1] + ')').width : 0; g.font = "600 11px 'Source Sans 3', sans-serif"; if (o.legend) for (const s of series) if (s.name) wd += 23 + g.measureText(s.name).width; g.fillStyle = 'rgba(18,28,40,0.88)'; g.fillRect(rc.x0 + 2, rc.y0 + 1, wd + 8, 17); }
    if (t) { g.font = "italic 600 13px 'Source Serif 4', serif"; g.fillStyle = C.ink; g.fillText(t[0], at, rc.y0 + 3); at += g.measureText(t[0]).width + 4; g.font = "11px 'JetBrains Mono', monospace"; g.fillStyle = C.text; g.fillText('(' + t[1] + ')', at, rc.y0 + 5); at += g.measureText('(' + t[1] + ')').width + 12; }
    if (o.legend) { g.font = "600 11px 'Source Sans 3', sans-serif"; for (const s of series) { if (!s.name) continue; g.fillStyle = s.col; g.fillRect(at, rc.y0 + 9, 10, 3); g.fillText(s.name, at + 13, rc.y0 + 4); at += 13 + g.measureText(s.name).width + 10; } } }
  // the time at canvas x, or null off the graphs
  timeAt(x) { const a = this.area; if (!a) return null; return Math.max(0, Math.min(a.tmax, (x - a.x0) / (a.x1 - a.x0) * a.tmax)); }

  // the beam's torques about P, as bars
  torques(lab) { const g = this.g, C = Graphs.C, W = this.W, H = this.H, w = lab.world, xp = lab.setup.pivot, L = lab.labels;
    const list = w.torques(xp).filter((f) => V.len(f.F) > 1e-9), net = list.reduce((a, f) => a + f.tau, 0), bars = [...list.map((f) => ({ f, tau: f.tau })), { net: true, tau: net }];
    const top = 26, bot = H - 30, x0 = 66, x1 = W - 16, big = Math.max(1, ...bars.map((b) => Math.abs(b.tau))) * 1.35, mid = (top + bot) / 2, Y = (v) => mid - (bot - top) / 2 * v / big;
    g.fillStyle = '#121c28'; g.fillRect(x0, top, x1 - x0, bot - top); g.strokeStyle = C.zero; g.lineWidth = 1; g.beginPath(); g.moveTo(x0, mid + 0.5); g.lineTo(x1, mid + 0.5); g.stroke();
    g.font = "10.5px 'JetBrains Mono', monospace"; g.fillStyle = C.text; g.textAlign = 'right'; g.textBaseline = 'middle'; const st = Graphs.step(big, 2);
    for (let v = -Math.floor(big / st) * st; v <= big + 1e-9; v += st) { const y = Math.round(Y(v)) + 0.5; g.strokeStyle = Math.abs(v) < 1e-9 ? C.zero : C.grid; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); g.fillText(Fmt.sig(v, 3), x0 - 5, y); }
    g.textAlign = 'left'; g.textBaseline = 'top'; g.font = "italic 600 13px 'Source Serif 4', serif"; g.fillStyle = C.ink; g.fillText('τ', 8, 6); g.font = "11px 'JetBrains Mono', monospace"; g.fillStyle = C.text; g.fillText('(N·m) about P, counter-clockwise +', 20, 7);
    const n = bars.length, bw = Math.min(46, (x1 - x0) / n * 0.6), vals = lab.show.values;
    bars.forEach((b, i) => { const cx = x0 + (x1 - x0) * (i + 0.5) / n, y = Y(b.tau), col = b.net ? '#e8eef4' : b.f.kind === 'gravity' ? Renderer.C.gravity : b.f.kind === 'applied' ? Renderer.C.force : Renderer.C.normal;
      g.fillStyle = col; g.globalAlpha = b.net ? 0.9 : 0.85; g.fillRect(cx - bw / 2, Math.min(y, mid), bw, Math.max(1, Math.abs(y - mid))); g.globalAlpha = 1; if (b.net) { g.strokeStyle = '#f0c860'; g.lineWidth = 1.5; g.strokeRect(cx - bw / 2, Math.min(y, mid), bw, Math.max(1, Math.abs(y - mid))); }
      // (the symbol with a real subscript: F_G,A as F with "G,A" set small and low)
      const nm = b.net ? ['Στ', ''] : ['F', w.sub(b.f, L)];
      g.font = "italic 600 14px 'Source Serif 4', serif"; const w1 = g.measureText(nm[0]).width; g.font = "600 10.5px 'Source Serif 4', serif"; const w2 = nm[1] ? g.measureText(nm[1]).width + 1 : 0; let lx = cx - (w1 + w2) / 2;
      g.textAlign = 'left'; g.textBaseline = 'top'; g.fillStyle = b.net ? '#f0c860' : C.ink; g.font = (b.net ? '600 14px ' : "italic 600 14px ") + "'Source Serif 4', serif"; g.fillText(nm[0], lx, bot + 4); lx += w1 + 1;
      if (nm[1]) { g.font = "600 10.5px 'Source Serif 4', serif"; g.fillText(nm[1], lx, bot + 10); } g.textAlign = 'center';
      if (vals) { g.font = "10.5px 'JetBrains Mono', monospace"; g.fillStyle = C.text; g.textBaseline = b.tau >= 0 ? 'bottom' : 'top'; g.fillText(Fmt.sig(Math.abs(b.tau) < 1e-9 ? 0 : b.tau, 3), cx, b.tau >= 0 ? Math.min(y, mid) - 2 : Math.max(y, mid) + 2); } }); }
}
