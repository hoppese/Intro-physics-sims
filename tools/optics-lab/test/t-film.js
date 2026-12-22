// Thin films: the physics against hand values, the flips, iridescence, the presets, the task protocol (locks, hide words,
// load, the summary and a worked goal test), the panel, and the canvas labels (none on another, none off the canvas) at
// three sizes. Hand values (2026-12-07): soap film n = 1.33 in air, thinnest bright film for 550 nm at t = 550/(4·1.33)
// = 103.4 nm; MgF₂ (1.38) on glass (1.52), darkest for 550 nm at t = 550/(4·1.38) = 99.6 nm, R = 1.26%; an air wedge's
// dark fringes λ/2 apart.
const L = require('./load-modes.js'), { ok, near, rel, done, Lab, TaskLink, Setup, MODE_PRESETS, MODE_PRESET, ModePanel, fakeCtx } = L;
const { Film, FilmModel, FilmRenderer, Bridge } = L;
const q = (o) => '?' + Object.entries(o).map(([k, v]) => k + '=' + encodeURIComponent(v)).join('&');
const open = (o) => new Lab().open(TaskLink.read(q(o)));
const code = (s) => Setup.encode(Setup.normalize(s));
const fo = (n1, n2, n3, t, theta) => ({ n1, n2, n3, t, theta: theta || 0 });
// the thickness (nm) of the first maximum or minimum of R in (lo, hi), by a fine scan then golden-section
const ext = (o, nm, lo, hi, sign) => { let best = lo, bv = -Infinity; for (let t = lo; t <= hi; t += 0.05) { const v = sign * Film.R({ ...o, t }, nm).R; if (v > bv) { bv = v; best = t; } } return { t: best, R: sign * bv }; };

// ---- Fresnel at normal incidence: a bare surface ----
{ const r = (n1, n2) => ((n1 - n2) / (n1 + n2)) ** 2; near(Film.R(fo(1, 1.52, 1.52, 100), 550).R, r(1, 1.52), 1e-12, 'a film the same as the glass under it: just the glass, 4.26%');
  near(Film.R(fo(1, 1.33, 1, 0), 550).R, 0, 1e-12, 'a film of zero thickness reflects nothing'); near(Film.R(fo(1.33, 1.33, 1.33, 300), 550).R, 0, 1e-12, 'no change of index: no reflection'); }
// ---- soap film in air: one flip ----
{ const o = fo(1, 1.33, 1, 0), mx = ext(o, 550, 50, 150, 1); near(mx.t, 550 / (4 * 1.33), 0.06, 'soap: thinnest bright film for 550 nm at 103.4 nm');
  const r = (1 - 1.33) / 2.33, Rmax = (2 * Math.abs(r) / (1 + r * r)) ** 2; near(mx.R, Rmax, 1e-6, 'and it reflects (2r/(1 + r²))² = ' + (Rmax * 100).toFixed(2) + '%');
  ok(Film.R({ ...o, t: 5 }, 550).R < 0.002 && Film.R({ ...o, t: 1 }, 550).R < 1e-4, 'soap: dark as t → 0');
  for (let t = 0; t <= 2000; t += 1) { const ph = Film.phase({ ...o, t }, 550); if (ph.verdict === 'bright') ok(Film.R({ ...o, t }, 550).R > 0.8 * Rmax, 'bright means near the most it reflects, t = ' + t); if (ph.verdict === 'dark') ok(Film.R({ ...o, t }, 550).R < 0.2 * Rmax, 'dark means near none, t = ' + t); }
  const ph = Film.phase({ ...o, t: 103.38 }, 550); ok(ph.oneFlip && ph.verdict === 'bright', 'the textbook condition: one flip, 2nt = ½λ is bright'); near(ph.waves, 0.5, 1e-3, '2nt = 0.5 λ');
  const f = Film.flips(o); ok(f.top === 'flip' && f.bottom === 'no' && f.count === 1, 'soap: flipped at the top (n up), not at the bottom (n down)'); }
// ---- anti-reflection coating: two flips ----
{ const o = fo(1, 1.38, 1.52, 0), mn = ext(o, 550, 50, 150, -1); near(mn.t, 550 / (4 * 1.38), 0.06, 'MgF₂ on glass: darkest at 99.6 nm for 550 nm'); near(mn.R, 0.01260, 5e-5, 'and it leaves about 1.26%');
  const n = Math.sqrt(1.52), ideal = ext(fo(1, n, 1.52, 0), 550, 50, 150, -1); ok(ideal.R < 1e-6, 'with n = √(n₁n₃) the minimum is zero'); ok(Film.flips(o).count === 2, 'two flips');
  ok(Film.phase({ ...o, t: 99.64 }, 550).verdict === 'dark' && Film.phase({ ...o, t: 199.3 }, 550).verdict === 'bright', 'two flips: dark at 2nt = ½λ, bright at 2nt = λ'); }
// ---- oil on water, and a film between its neighbours: the conditions swap as predicted ----
{ const oil = fo(1, 1.45, 1.33, 0); ok(Film.flips(oil).count === 1, 'oil (1.45) on water (1.33): one flip'); near(ext(oil, 600, 50, 160, 1).t, 600 / (4 * 1.45), 0.06, 'so its thinnest bright film is λ/(4n)');
  const onGlass = fo(1, 1.45, 1.6, 0); ok(Film.flips(onGlass).count === 2, 'oil on a glass of 1.60: two flips'); near(ext(onGlass, 600, 50, 160, -1).t, 600 / (4 * 1.45), 0.06, 'and there λ/(4n) is the darkest');
  ok(Film.condition(oil).bright === 'm+1/2' && Film.condition(onGlass).bright === 'm', 'the conditions swap');
  const sw = Film.flips(fo(1.6, 1.45, 1, 0)); ok(sw.count === 0, 'turned over (glass above, air below): no flips'); }
// ---- the air wedge: dark where the plates touch, fringes λ/2 apart in thickness ----
{ const o = fo(1.52, 1, 1.52, 0); ok(Film.flips(o).count === 1 && Film.flips(o).bottom === 'flip', 'air wedge: one flip, at the bottom'); const th = Film.thicknesses(o, 589, 2500);
  near(th.dark[0].t, 0, 1e-9, 'dark where they touch'); for (let i = 1; i < th.dark.length; i++) near(th.dark[i].t - th.dark[i - 1].t, 589 / 2, 1e-9, 'neighbouring dark fringes λ/2 apart, ' + i);
  for (const d of th.dark) ok(Film.R({ ...o, t: d.t }, 589).R < 1e-4, 'really dark at t = ' + d.t.toFixed(1)); }
// ---- iridescence: at a bigger angle the extra path is shorter and the bright wavelength moves toward blue ----
{ const peak = (theta) => { let best = 0, bR = -1; for (let nm = 380; nm <= 520; nm += 0.25) { const R = Film.R(fo(1, 1.33, 1, 450, theta), nm).R; if (R > bR) { bR = R; best = nm; } } return best; };
  const p0 = peak(0), p30 = peak(30), p60 = peak(60); near(p0, 2 * 1.33 * 450 / 2.5, 0.6, 'the m = 2 peak at normal incidence is at 2nt/2.5 = 478.8 nm');
  const c30 = Math.sqrt(1 - (Math.sin(30 * Math.PI / 180) / 1.33) ** 2); near(p30, 2 * 1.33 * 450 * c30 / 2.5, 1.5, 'at 30° it is at 2nt cos θ₂/2.5');
  ok(p0 > p30 && p30 > p60, 'and it moves toward blue as the angle grows (' + p0 + ' → ' + p30 + ' → ' + p60 + ' nm)');
  const m = new FilmModel(Setup.normalize({ mode: 'film', film: { t: 4.5e-7, theta: 0 } }).film), m2 = new FilmModel(Setup.normalize({ mode: 'film', film: { t: 4.5e-7, theta: 45 } }).film);
  ok(m.swatch.join() !== m2.swatch.join(), 'the white-light colour changes with angle'); near(Film.phase(fo(1, 1.33, 1, 450, 30), 550).opd, 2 * 1.33 * 450 * c30, 1e-9, 'the path difference at an angle is 2n₂t cos θ₂');
  // s and p: at an angle they differ; unpolarized is their average
  const R = Film.R(fo(1, 1.33, 1, 300, 50), 550); ok(Math.abs(R.Rs - R.Rp) > 1e-3 && Math.abs(R.R - (R.Rs + R.Rp) / 2) < 1e-15, 'at 50°: R is the average of R_s and R_p'); }
// ---- past the critical angle (glass above an air gap): all reflected, unless the gap is very thin ----
{ ok(Film.theta2(fo(1.52, 1, 1.52, 500, 60)) === null && Film.phase(fo(1.52, 1, 1.52, 500, 60), 589).verdict === 'total reflection', 'glass → air at 60°: none gets in');
  ok(Film.R(fo(1.52, 1, 1.52, 1000, 60), 589).R > 0.999 && Film.R(fo(1.52, 1, 1.52, 5, 60), 589).R < 0.05, 'a thick gap reflects it all; a 5 nm gap lets it tunnel through');
  for (const th of [0, 20, 40, 60, 75]) for (const t of [0, 30, 100, 400, 3000]) { const R = Film.R(fo(1.52, 1, 1.33, t, th), 600); ok(isFinite(R.R) && R.R >= 0 && R.R <= 1 + 1e-12, 'R stays between 0 and 1, θ = ' + th + ', t = ' + t); } }
// ---- energy: what is not reflected is transmitted (no absorption): R ≤ 1, and with n1 = n3 = n2 nothing reflects ----
{ for (const nm of [400, 550, 700]) ok(Film.R(fo(1.33, 1.33, 1.33, 400, 30), nm).R < 1e-15, 'one medium throughout: nothing reflected, ' + nm); }

// ---- the setup: defaults, clamps, materials, share code ----
{ const s = Setup.normalize({ mode: 'film', film: { n1: 9, n2: 0.2, t: -5, nm: 1e4, theta: 99, look: 'x', light: 'uv' } }).film;
  ok(s.n1 === 2.5 && s.n2 === 1 && s.t === 0 && s.nm === 750 && s.theta === 75 && s.look === 'one' && s.light === 'white', 'bad numbers are clamped to the controls\' ranges');
  ok(s.m1 === null && s.m2 === 'air', 'a name stays only while its index is the one set');
  const back = Setup.normalize(Setup.decode(code({ mode: 'film', film: MODE_PRESET('oilwater').film }))); ok(back.mode === 'film' && back.film.n2 === 1.45 && back.film.m3 === 'water' && back.film.m2 === 'oil', 'a film setup round-trips through a share code');
  ok(Setup.normalize({ film: { n2: 1.4 } }).mode === 'film', 'a setup with only a film is a film setup'); }
// ---- presets: each loads, its numbers are realistic and none lands on exactly 1 ----
const FP = MODE_PRESETS.filter((p) => p.mode === 'film'); ok(FP.length === 8, 'eight Thin films presets');
for (const p of FP) { const lab = open({ preset: p.key }), m = lab.film, d = m.derived(); ok(lab.mode === 'film' && lab.presetKey.film === p.key, p.key + ': opens in Thin films');
  for (const [k, v] of Object.entries(d)) if (typeof v === 'number' && !['n1', 'n2', 'n3'].includes(k)) ok(Math.abs(v - 1) > 1e-6, p.key + ': ' + k + ' is not exactly 1');
  ok(Math.abs(d.pathInWavelengths - Math.round(d.pathInWavelengths)) > 1e-4 || d.pathInWavelengths === 0, p.key + ': the path is not a whole number of wavelengths on the nose');
  ok(p.note.length > 20 && p.note.length < 170, p.key + ': one line on what to notice'); }
{ const c = open({ preset: 'coating' }).film; near(c.Rnow.R, 0.0126, 3e-4, 'coating preset: about 1.3%'); ok(c.ph.verdict === 'dark', 'coating preset: dark');
  const w = open({ preset: 'airwedge' }); ok(w.film.flips.count === 1 && w.film.derived().wedge && Math.abs(w.film.derived().wedge.fringeSpacing - 294.5e-9) < 1e-12, 'air wedge preset: fringes 294.5 nm apart');
  const wh = open({ preset: 'which' }); ok(wh.values === false && wh.film.ph.verdict === 'dark', 'Which is it?: opens with the values hidden (it is dark)');
  wh.load('soap'); ok(wh.values === true, 'and the next preset shows them again'); }

// ---- the bench: edits, swap, materials, undo ----
{ const lab = open({ preset: 'soap' }); ok(lab.setField('film', 't', 103) && Math.abs(lab.setup.film.t - 1.03e-7) < 1e-18, 'thickness typed in nm, stored in m');
  ok(lab.choose('material', '3:glass') && lab.setup.film.n3 === 1.52 && lab.setup.film.m3 === 'glass', 'a material sets its index and name');
  const before = lab.film.flips.count; ok(lab.choose('swap') && lab.setup.film.n1 === 1.52 && lab.setup.film.n3 === 1 && lab.setup.film.m1 === 'glass', 'swap turns the film over');
  ok(before === 2 && lab.film.flips.count === 0, 'and the flips go from two to none'); ok(lab.setField('film', 'n2', 1.4) && lab.setup.film.m2 === null, 'typing another index drops the name');
  ok(lab.undo() && lab.setup.film.n2 === 1.33, 'undo'); ok(lab.setField('film', 'theta', 200) === true && lab.setup.film.theta === 75, 'the angle is clamped to 75°'); }

// ---- the task protocol ----
{ const setup = code({ mode: 'film', film: { n1: 1, n2: 1.33, n3: 1, t: 2.5e-7, nm: 550, light: 'laser', look: 'one' } });
  const lab = open({ task: 1, setup, lock: 'above,below,film.n2,wavelength,light,angle,look', hide: 'verdict,reflectance,graph,waves' });
  ok(lab.task && lab.mode === 'film', 'a task opens in Thin films'); ok(!lab.setMode('waves'), 'and has no way out');
  ok(!lab.setField('film', 'n1', 1.33) && !lab.choose('material', '3:glass') && !lab.choose('swap'), 'locked media: typing, chips and swap are refused');
  ok(!lab.setField('film', 'n2', 1.4) && !lab.setField('film', 'nm', 600) && !lab.choose('light', 'white') && !lab.setField('film', 'theta', 20) && !lab.choose('look', 'wedge'), 'n₂, λ, the light, the angle and the look are locked');
  ok(lab.setField('film', 't', 207), 'the thickness is free'); const s = lab.summary(); ok(s.changed.ids.includes('film') && s.changed.count === 1, 'changed: the film');
  ok(lab.hidden('verdict') && lab.hidden('reflectance') && !lab.hidden('flips'), 'hide words'); lab.peek('verdict'); ok(!lab.peeks.has('verdict'), 'in a task a hidden number cannot be peeked');
  // the worked goal: "the thinnest soap film that looks dark in 550 nm light, thicker than nothing"
  const goal = [{ test: (x) => x.changed.ids.includes('film'), say: 'Change the thickness.' }, { test: (x) => x.derived.verdict === 'dark', say: 'Not dark yet. How many flips? Then what must 2n₂t be?' }, { test: (x) => Math.abs(x.derived.t - 2.068e-7) < 3e-9, say: 'Dark, but not the thinnest dark film above zero.' }];
  const run = (x) => { for (const c of goal) if (!c.test(x)) return c.say; return 'done'; }; ok(run(lab.summary()) === 'done', 'the worked goal passes at t = 207 nm (2nt = λ)');
  lab.setField('film', 't', 103); ok(run(lab.summary()).startsWith('Not dark'), 'and gives the right feedback at 103 nm (bright)');
  // load: a saved setup that keeps the locks is taken; one that breaks them is refused
  ok(lab.loadSaved(code({ mode: 'film', film: { n1: 1, n2: 1.33, n3: 1, t: 3e-7, nm: 550, light: 'laser', look: 'one' } })) && Math.abs(lab.setup.film.t - 3e-7) < 1e-18, 'load: a lawful saved film');
  ok(!lab.loadSaved(code({ mode: 'film', film: { n1: 1, n2: 1.33, n3: 1.52, t: 3e-7, nm: 550, light: 'laser' } })) && lab.setup.film.n3 === 1, 'load: one with another medium below is refused');
  ok(!lab.loadSaved(code({ mode: 'waves', waves: {} })), 'load: another mode is refused');
  lab.restart(); ok(Math.abs(lab.setup.film.t - 2.5e-7) < 1e-18, 'Start over goes back to the task\'s setup');
  // a lock on a whole part, and the catch-all words
  const l2 = open({ task: 1, setup, lock: 'film' }); ok(!l2.setField('film', 't', 300) && !l2.setField('film', 'n2', 1.4) && l2.setField('film', 'nm', 600), 'lock=film: the film\'s index and thickness, nothing else');
  const l3 = open({ task: 1, setup, lock: 'all' }); ok(!l3.setField('film', 'nm', 600) && !l3.choose('graph', 'thickness'), 'lock=all'); const l4 = open({ task: 1, setup, lock: 'indices' }); ok(!l4.choose('swap') && l4.setField('film', 't', 300), 'lock=indices'); }
// ---- the summary: SI, six figures, small, stable ----
{ const lab = open({ preset: 'oilwater' }), s = lab.summary(), d = s.derived; ok(s.mode === 'film' && s.parts.map((p) => p.id).join() === 'above,film,below,light,view', 'parts');
  ok(s.parts[1].t === 4.2e-7 && s.parts[3].lambda === 5.5e-7 && s.parts[1].material === 'Oil', 'SI units, names');
  ok(d.flips.count === 1 && d.flips.top && !d.flips.bottom && d.condition.bright === 'm+1/2', 'flips and the condition'); rel(d.lambdaFilm, 550e-9 / 1.45, 1e-5, 'λ in the film');
  near(d.pathDifference, 2 * 1.45 * 420e-9, 1e-15, 'the path difference'); ok(d.colour && /^#[0-9a-f]{6}$/.test(d.colour.hex) && d.brightestLambda > 3.8e-7, 'white light: the colour and the brightest wavelength');
  ok(JSON.stringify(s).length < 5000, 'small: ' + JSON.stringify(s).length + ' bytes'); ok(JSON.stringify(lab.summary()) === JSON.stringify(s), 'stable');
  const st = []; const b = new Bridge(open({ task: 1, setup: code({ mode: 'film', film: {} }) }), (m) => st.push(m), null); b.start(); ok(st[0].type === 'ready' && st.find((m) => m.type === 'state').state.mode === 'film', 'the bridge sends a film state'); }

// ---- the panel: the flips in words, the condition, locks shown as text ----
{ const app = (lab) => ({ lab, state: {}, run: (f) => () => f(), setState() {}, refresh() {} });
  const lab = open({ preset: 'soap' }), v = new ModePanel(app(lab)).all({}); ok(v.isFilm && v.filmRows.length === 3 && v.filmMore.length === 4, 'the film panel: three media, thickness, angle, λ, light');
  ok(/higher n: flipped/.test(v.flipLines[0].text) && /lower n: not flipped/.test(v.flipLines[1].text) && /\(m \+ ½\)λ/.test(v.flipLines[2].text), 'the flips in words, and the condition they give');
  lab.choose('swap'); lab.choose('material', '1:glass'); const v2 = new ModePanel(app(lab)).all({}); ok(/lower n: not flipped/.test(v2.flipLines[0].text), 'it follows the indices');
  const t = open({ task: 1, setup: code({ mode: 'film', film: {} }), lock: 'above,thickness' }), vt = new ModePanel(app(t)).all({}); ok(vt.filmRows[0].locked && !vt.filmRows[0].open && vt.filmMore[0].locked && vt.filmRows[1].open, 'locked numbers are plain text');
  const h = open({ task: 1, setup: code({ mode: 'film', film: {} }), hide: 'flips' }), vh = new ModePanel(app(h)).all({}); ok(vh.flipLines.every((l) => !/flipped/.test(l.text)), 'hide=flips hides the flips'); }

// ---- the canvas: every preset, every look, three sizes; no label on another or off the canvas; nothing hidden leaks ----
for (const [w, hh] of [[560, 480], [700, 600], [366, 536]]) for (const p of FP) for (const look of ['one', 'wedge', 'patch']) for (const vals of [true, false]) {
  const lab = open({ preset: p.key }); lab.choose('look', look); if (!vals) lab.hide(true); const r = new FilmRenderer(), g = fakeCtx(); r.draw(g, lab, w, hh); const tag = p.key + ' ' + look + ' ' + w + 'x' + hh + (vals ? '' : ' hidden');
  const P = r.placed; let clash = ''; for (let i = 0; i < P.length; i++) { const a = P[i]; if (a.x0 < -0.5 || a.y0 < -0.5 || a.x1 > w + 0.5 || a.y1 > hh + 0.5) clash = a.str + ' off the canvas'; for (let j = i + 1; j < P.length; j++) { const c = P[j]; if (a.x0 < c.x1 - 0.5 && a.x1 > c.x0 + 0.5 && a.y0 < c.y1 - 0.5 && a.y1 > c.y0 + 0.5) clash = a.str + ' on ' + c.str; } }
  ok(!clash, 'labels clear, ' + tag + (clash ? ': ' + clash : '')); ok(g._t.every((t) => !/NaN|Infinity|undefined/.test(t.t)), 'no NaN on the canvas, ' + tag);
  ok(g._t.every((t) => { const m = /(\d+(?:\.\d+)?)px/.exec(t.font); return !m || +m[1] >= 10.5; }), 'no text under 10.5 px, ' + tag);
  if (!vals) ok(g._t.every((t) => !/R = |in step|out of step|flipped/.test(t.t)), 'values hidden: no verdict, R or flips on the canvas, ' + tag);
  if (vals && look === 'one' && p.key !== 'which') ok(g._t.some((t) => /flipped/.test(t.t)) && g._t.some((t) => /n up|n down|same n/.test(t.t)), 'the flips and why are on the canvas, ' + tag); }

// ---- big viewing angles (found by hand: at 73° the rays ran out of the scene into the waves picture) ----
for (const th of [0, 40, 55, 60, 75]) for (const p of FP) { const lab = open({ preset: p.key }); lab.choose('look', 'one'); lab.setField('film', 'theta', th); const r = new FilmRenderer(); r.draw(fakeCtx(), lab, 560, 480); const S = r.lay.S;
  ok(r.placed.filter((b) => b.y1 <= S.y1 + 0.5 && b.x0 < S.x1 - 0.5).every((b) => b.x1 <= S.x1 + 0.5), 'scene labels stay in the scene, ' + p.key + ' at ' + th + '°'); }
done('t-film');
