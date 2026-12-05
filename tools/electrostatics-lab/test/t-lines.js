// Field lines: counts, symmetry, density, and the rules at conductors.
const L = require('./load.js'), { Scene, Part, Field, FieldLines, Shape, V, ok, near, done } = L;
const cm = (x) => x / 100, nC = (q) => q * 1e-9, px = 0.3 / 560, win = { x0: -0.15, y0: -0.107, x1: 0.15, y1: 0.107 };
const mk = (parts) => { const s = new Scene(); for (const p of parts) s.add(Part.from(p)); return s; };
const run = (parts, o) => { const f = new Field(mk(parts)); const fl = new FieldLines(f, win, px, o); const r = fl.run(); return { f, fl, lines: r.lines, N: r.N }; };
const pts = (l) => { const out = []; for (let i = 0; i < l.pts.length; i += 3) out.push({ x: l.pts[i], y: l.pts[i + 1] }); return out; };
const ends = (l) => { const p = pts(l); return [p[0], p[p.length - 1]]; };

// ---- one charge: N lines per nC, evenly spread round it ----
{ const { lines, fl } = run([{ k: 'charge', x: 0, y: 0, q: nC(4) }]); const n = Math.round(FieldLines.PER * 4 * fl.boost);
  ok(lines.length === n, 'a lone 4 nC charge has PER lines per nC (x' + fl.boost + ' for a picture this sparse): ' + lines.length);
  const ang = lines.map((l) => { const p = pts(l)[3]; return Math.atan2(p.y, p.x); }).sort((a, b) => a - b), gaps = ang.map((a, i) => (i ? a - ang[i - 1] : a + 2 * Math.PI - ang[ang.length - 1]));
  ok(Math.max(...gaps) / Math.min(...gaps) < 1.05, 'evenly spaced round it'); ok(lines.every((l) => { const e = ends(l)[1]; return e.x < win.x0 || e.x > win.x1 || e.y < win.y0 || e.y > win.y1; }), 'every line runs out of the picture'); }
{ const a = run([{ k: 'charge', x: 0, y: 0, q: nC(8) }]), b = run([{ k: 'charge', x: 0, y: 0, q: nC(8) }], {}); ok(a.lines.length === b.lines.length, 'the same bench gives the same lines');
  const s = new Scene(); s.add(Part.from({ k: 'charge', x: 0, y: 0, q: 8e-6 })); s.opts.unit = 'µC'; const c = new FieldLines(new Field(s), win, px).run(); ok(c.lines.length === a.lines.length, 'counted per µC when the page counts in µC'); }

// ---- a dipole: lines go from + to −, and the picture is mirror-symmetric ----
{ const { lines } = run([{ k: 'charge', x: cm(-3), y: 0, q: nC(4) }, { k: 'charge', x: cm(3), y: 0, q: nC(-4) }]);
  const E = lines.map(ends).map(([a, b]) => [a, b]); let worst = 0;
  for (const l of lines) { const p = pts(l), m = p.map((q) => ({ x: -q.x, y: q.y })); // the mirror of a line, run the other way
    let best = Infinity; for (const k of lines) { const q = pts(k); let d = 0; for (const s of [0.25, 0.5, 0.75]) { const a = m[Math.floor(s * (m.length - 1))]; let nd = Infinity; for (const b of q) nd = Math.min(nd, Math.hypot(a.x - b.x, a.y - b.y)); d = Math.max(d, nd); } best = Math.min(best, d); }
    worst = Math.max(worst, best); }
  ok(worst < 3 * px, 'a dipole’s lines are mirror-symmetric left to right (worst ' + (worst / px).toFixed(2) + ' px)'); void E;
  const into = lines.filter((l) => { const e = ends(l); return Math.hypot(e[0].x - cm(3), e[0].y) < 1e-9 || Math.hypot(e[1].x - cm(3), e[1].y) < 1e-9; }).length;
  ok(into === FieldLines.PER * 4, 'all ' + FieldLines.PER * 4 + ' of the − charge’s lines end on it (' + into + ')');
  // crowded where the field is strong: lines crossing a 2 cm piece of the bisector near the pair and further out
  const cross = (y0, y1) => lines.filter((l) => { const p = pts(l); for (let i = 1; i < p.length; i++) if ((p[i - 1].x < 0) !== (p[i].x < 0)) { const y = p[i].y; if (y > y0 && y < y1) return true; } return false; }).length;
  ok(cross(-cm(1), cm(1)) >= 2 * cross(cm(5), cm(7)), 'denser where the field is stronger (' + cross(-cm(1), cm(1)) + ' vs ' + cross(cm(5), cm(7)) + ')'); }

// ---- two like charges: no line crosses the plane between them ----
{ const { lines } = run([{ k: 'charge', x: cm(-4), y: 0, q: nC(4) }, { k: 'charge', x: cm(4), y: 0, q: nC(4) }]);
  ok(lines.every((l) => { const p = pts(l), left = p[0].x < 0; return p.every((q) => (left ? q.x < 1.5 * px : q.x > -1.5 * px)); }), 'lines from like charges never cross the plane midway between them'); }

// ---- the same picture turned: the lines turn with it ----
{ const a = run([{ k: 'charge', x: cm(-3), y: cm(1), q: nC(5) }, { k: 'charge', x: cm(3), y: cm(-1), q: nC(-2) }]), b = run([{ k: 'charge', x: cm(-1), y: cm(-3), q: nC(5) }, { k: 'charge', x: cm(1), y: cm(3), q: nC(-2) }]);
  const startDirs = (r, rot) => r.lines.filter((l) => { const p = pts(l)[0]; return Math.hypot(p.x - (rot ? -cm(1) : -cm(3)), p.y - (rot ? -cm(3) : cm(1))) < 1e-9; }).map((l) => { const p = pts(l), c = p[0], q = p[3]; let a = Math.atan2(q.y - c.y, q.x - c.x) - (rot ? Math.PI / 2 : 0); return ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI); }).sort((x, y) => x - y);
  const da = startDirs(a, false), db = startDirs(b, true); ok(da.length === db.length && da.every((x, i) => Math.min(Math.abs(x - db[i]), 2 * Math.PI - Math.abs(x - db[i])) < 1e-6), 'turning the bench a quarter turn turns every line with it'); }

// ---- a conductor: no line inside the metal; lines meet it at right angles; a neutral one passes on what it takes in ----
{ const r = run([{ k: 'conductor', x: 0, y: 0, R: cm(4) }, { k: 'charge', x: cm(9), y: 0, q: nC(5) }]), b = r.f.scene.ofKind('conductor')[0];
  ok(r.lines.every((l) => pts(l).every((p) => { const d = Math.hypot(p.x, p.y); return d > cm(4) - 1.5 * px || Shape.region(b, p.x, p.y) !== 'material'; })), 'no line goes into the metal');
  let worst = 0, n = 0; for (const l of r.lines) for (const [p, q] of [[pts(l)[0], pts(l)[1]], [pts(l)[pts(l).length - 1], pts(l)[pts(l).length - 2]]]) { const d = Math.hypot(p.x, p.y); if (Math.abs(d - cm(4)) > 2 * px) continue; n++;
      const t = V.unit(V.sub(q, p)), nn = V.unit(p); worst = Math.max(worst, Math.acos(Math.min(1, Math.abs(V.dot(t, nn)))) * 180 / Math.PI); }
  ok(n > 10 && worst < 20, 'lines meet the surface at right angles (' + n + ' ends, worst ' + worst.toFixed(1) + '° off)');
  const w = [...r.fl.walls.values()][0]; ok(Math.abs(w.out - w.arrivals.length) <= 1, 'the neutral conductor sends on as many lines as arrive on it (' + w.arrivals.length + ' in, ' + w.out + ' out)'); }
{ const r = run([{ k: 'conductor', x: 0, y: 0, R: cm(6), cav: 0.5 }, { k: 'charge', x: cm(11), y: cm(2), q: nC(6) }]), b = r.f.scene.ofKind('conductor')[0];
  ok(r.lines.every((l) => pts(l).every((p) => Shape.region(b, p.x, p.y) !== 'cavity')), 'shielding: no line gets into the empty cavity'); }
{ const r = run([{ k: 'conductor', x: 0, y: 0, R: cm(6), cav: 0.5 }, { k: 'charge', x: cm(1), y: 0, q: nC(4) }]), b = r.f.scene.ofKind('conductor')[0];
  const inCav = r.lines.filter((l) => Shape.region(b, pts(l)[2].x, pts(l)[2].y) === 'cavity').length, out = r.lines.filter((l) => Shape.region(b, pts(l)[2].x, pts(l)[2].y) === 'outside').length;
  ok(inCav > 0 && Math.abs(inCav - out) <= 1, 'a charge in a cavity: as many lines leave the outside as the charge sends to the wall (' + inCav + ', ' + out + ')'); }

// ---- plates: straight, evenly spaced lines between them ----
{ const r = run([{ k: 'plates', x: 0, y: 0, ang: -90, L: cm(20), d: cm(4), sigma: 3e-8, n: 2 }]); const xs = [];
  for (const l of r.lines) { const p = pts(l); for (let i = 1; i < p.length; i++) if ((p[i - 1].y > 0) !== (p[i].y > 0) && Math.abs(p[i].x) < cm(6)) xs.push(p[i].x); }
  xs.sort((a, b) => a - b); const g = xs.slice(1).map((x, i) => x - xs[i]), mean = g.reduce((a, b) => a + b, 0) / g.length, sd = Math.sqrt(g.reduce((a, b) => a + (b - mean) ** 2, 0) / g.length);
  ok(xs.length >= 5 && sd / mean < 0.2, 'between the plates the lines are evenly spaced (' + xs.length + ' lines, spread ' + (sd / mean).toFixed(2) + ')');
  ok(r.lines.filter((l) => { const p = pts(l); return Math.abs(p[0].x) < cm(6) && p[0].y < cm(2) && p[0].y > 0; }).every((l) => { const p = pts(l); return Math.abs(p[p.length - 1].x - p[0].x) < cm(0.3); }), 'and straight across'); }
// ---- a uniform field on its own: parallel lines, evenly spaced ----
{ const r = run([{ k: 'uniform', E: 3000, ang: 0 }]); const ys = r.lines.map((l) => pts(l)[0].y).sort((a, b) => a - b), g = ys.slice(1).map((y, i) => y - ys[i]);
  ok(r.lines.length >= 6 && Math.max(...g) - Math.min(...g) < 1e-9 && r.lines.every((l) => pts(l).every((p, i, a) => Math.abs(p.y - a[0].y) < 1e-9)), 'a uniform field: straight parallel lines, evenly spaced'); }
// ---- never too many ----
{ const parts = []; for (let i = 0; i < 8; i++) parts.push({ k: 'charge', x: cm(-10 + 3 * i), y: cm(i % 2 ? 3 : -3), q: nC(i % 2 ? 50 : -50) }); const r = run(parts); ok(r.lines.length <= FieldLines.CAP + 60, 'eight 50 nC charges: the count is capped (' + r.lines.length + ')'); }
// ---- an insulator: its lines begin inside it ----
{ const r = run([{ k: 'insulator', x: 0, y: 0, R: cm(4), Q: nC(6) }]), b = r.f.scene.ofKind('insulator')[0]; const starts = r.lines.map((l) => pts(l)[0]);
  ok(starts.every((p) => Shape.region(b, p.x, p.y) !== 'outside'), 'a charged insulator’s lines start inside it'); const rs = starts.map((p) => Math.hypot(p.x, p.y) / cm(4)); ok(Math.min(...rs) < 0.75 && Math.max(...rs) > 0.85, 'at depths spread through it'); }
done('t-lines');
