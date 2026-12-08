// Every preset loads exactly, runs, survives a share link, keeps its summary small,
// and gives the numbers its note promises (as the note writes them).
const L = require('./load.js'), { Bench, PRESETS, B64, Link, Fmt, Float, ATM, ok, near, done } = L;
const load = (key) => { const b = new Bench(); ok(b.loadPreset(key), key + ': loads'); return b; };

for (const p of PRESETS) { const b = load(p.key), s = b.summary(), json = JSON.stringify(s);
  ok(json.length < 50000, p.key + ': state summary is small (' + json.length + ' bytes)');
  ok(JSON.stringify(Bench.clean(p.setup)) === JSON.stringify(b.setup), p.key + ': loads as written (nothing clamped)');
  const back = B64.dec(B64.enc(b.setup)); const b2 = new Bench(); b2.load(back); ok(JSON.stringify(b2.summary().derived) === JSON.stringify(s.derived), p.key + ': survives a share link');
  ok(p.label && p.note && p.note.length < 170, p.key + ': has a label and a one-line note');
  ok(!/(^|[^\d.,])1(\.0+)? ?(m\/s|N|s|kPa|Pa|m|cm|L|kg|atm|J)\b/.test(p.note), p.key + ': no quantity of exactly 1 in the note');
  ok(s.changed.count === 0, p.key + ': nothing changed yet');
  if (b.hasClock) { b.play(); for (let i = 0; i < 120; i++) b.tick(1 / 60); const s2 = b.summary(); ok(JSON.stringify(s2).length < 50000 && isFinite(s2.run.t) && (s2.run.t > 0 || s2.run.ended), p.key + ': runs'); }
  ok(!/e[-+]?\d/.test(JSON.stringify(Object.values(b.fields(b.selId)).map((f) => Fmt.fix(f.value, 2)))), p.key + ': no e-notation in its fields'); }

const d = (key) => load(key).summary().derived;
// pressure
{ const D = d('depth'); ok(Fmt.p(D.probes[0].p) === '105.7 kPa' && Fmt.p(1000 * 9.8 * 0.1) === '980 Pa', 'depth: 105.7 kPa at 45 cm; 0.980 kPa per 10 cm'); near(D.probes[0].depth, 0.45, 1e-9, 'depth: the probe is 45 cm down'); }
{ const D = d('shapes'); ok(D.vessels.every((v) => Fmt.p(v.bottomPressure) === '104.7 kPa'), 'shapes: every bottom at 104.7 kPa'); const w = D.vessels.map((v) => v.liquidWeight); ok(new Set(w.map((x) => x.toFixed(3))).size >= 3, 'shapes: the liquids weigh different amounts');
  near(D.probes[0].p, D.probes[1].p, 1e-9, 'shapes: the two probes, same depth, same pressure'); ok(D.probes.every((q) => Fmt.p(q.p) === '104.7 kPa'), 'shapes: the probes, at the bottoms, read the 104.7 kPa the note quotes'); }
{ const D = d('connected'); ok(D.connected && D.vessels.every((v) => v.level === D.vessels[0].level), 'connected: one level'); }
{ const D = d('manometer'); ok(Fmt.len(Math.abs(D.vessels[0].levelDifference)) === '30.0 cm' && Fmt.p(D.vessels[0].gasGauge) === '2.94 kPa', 'manometer: 2.94 kPa, 30.0 cm'); }
{ const D = d('oilwater'), v = D.vessels[0]; ok(Fmt.len(v.levelDifference) === '11.0 cm', 'oilwater: 11.0 cm of water'); ok(Fmt.len(v.levelRight + v.oil - v.levelLeft) === '0.960 cm', 'oilwater: oil top 0.96 cm higher (' + Fmt.len(v.levelRight + v.oil - v.levelLeft) + ')'); }
{ const D = d('barometer'); ok(Fmt.len(D.vessels[0].levelDifference) === '76.0 cm', 'barometer: 76.0 cm'); ok(D.vessels[0].gasPressure === 0, 'barometer: a vacuum'); }
{ const D = d('deep'); ok(Fmt.p(D.probes[0].p) === '252.0 kPa' && Fmt.p(D.probes[0].gauge) === '150.7 kPa' && Fmt.atm(D.probes[0].p) === '2.49 atm', 'deep: 252.0 kPa = 101.3 + 150.7, 2.49 atm (' + Fmt.p(D.probes[0].p) + ')'); near(D.probes[0].depth, 15, 1e-9, 'deep: 15 m down'); }
// buoyancy
{ const D = d('float'); ok(Fmt.pct(D.blocks[0].submergedFraction) === '50.0%' && Fmt.pct(D.blocks[1].submergedFraction) === '91.7%', 'float: pine 50.0%, ice 91.7% under'); ok(D.blocks[2].state === 'on the bottom', 'float: steel sinks'); }
{ const b = load('scale'), D = b.summary().derived.blocks[0]; ok(Fmt.N(D.scaleReading) === '13.5 N' && D.submergedVolume === 0, 'scale: 13.5 N in air');
  const el = b.sub.blocks[0]; b.drag({ id: el.id, kind: 'block', axis: 'xy', at: { x: el.x, y: el.y + 0.04 } }, { x: el.x, y: 0.06 }, true); const D2 = b.summary().derived.blocks[0]; ok(Fmt.N(D2.scaleReading) === '8.53 N' && D2.submergedFraction === 1, 'scale: dragged under, 8.53 N (' + Fmt.N(D2.scaleReading) + ')'); }
{ const b = load('bob'), s = b.summary().derived.blocks[0]; ok(s.FB > s.FG && s.state === 'not in balance', 'bob: held under, F_B > F_G'); b.play(); for (let i = 0; i < 60 * 40 && b.playing; i++) b.tick(1 / 60); const e = b.summary().derived.blocks[0]; near(e.FB, e.FG, 1e-9, 'bob: settles where F_B = F_G'); ok(!b.playing && b.summary().run.ended, 'bob: the run ends'); }
{ const D = d('iceberg'); ok(Fmt.pct(D.blocks[0].submergedFraction) === '89.5%' && Fmt.pct(D.blocks[0].aboveFraction) === '10.5%', 'iceberg: 89.5% under, 10.5% above'); }
{ const D = d('mercury'); ok(Fmt.pct(D.blocks[0].submergedFraction) === '57.7%' && D.blocks[1].state === 'on the bottom', 'mercury: steel 57.7% under, gold sinks'); }
// flow
{ const D = d('venturi'); ok(Fmt.vel(D.sections[0].v) === '0.955 m/s' && Fmt.vel(D.sections[2].v) === '3.82 m/s' && Fmt.p(D.sections[0].p - D.sections[2].p) === '6.84 kPa', 'venturi: 0.955 → 3.82 m/s, 6.84 kPa lower'); near(D.sections[2].v / D.sections[0].v, 4, 1e-9, 'venturi: 4 times'); ok(D.gauges.length === 2 && Fmt.p(D.gauges[0].p - D.gauges[1].p) === '6.84 kPa', 'venturi: the gauges sit in the wide and the narrow part'); }
{ const D = d('hill'); ok(Fmt.p(D.sections[0].p - D.sections[2].p) === '14.7 kPa' && D.sections[0].v === D.sections[2].v, 'hill: same speed, 14.7 kPa lower'); }
{ const D = d('hose'); near(D.sections[3].v / D.sections[0].v, 6.25, 1e-9, 'hose: 6.25 times faster'); ok(Fmt.vel(D.sections[3].v) === '7.96 m/s' && Math.abs(D.sections[3].p - ATM) < 200, 'hose: 7.96 m/s at about air pressure'); }
{ const D = d('torricelli'); ok(Fmt.vel(D.holes[0].v) === '3.96 m/s' && D.holes[0].v > D.holes[1].v && D.holes[1].v > D.holes[2].v, 'torricelli: the lowest hole fastest, 3.96 m/s'); }
{ const b = load('drain'); b.play(); const v = []; for (let k = 0; k < 4; k++) { const h0 = b.model.level; for (let i = 0; i < 600; i++) b.tick(1 / 60); v.push(h0 - b.model.level); } ok(v[0] > v[1] && v[1] > v[2] && v[2] > v[3], 'drain: the level falls slower and slower'); }
{ const D = d('roof'); ok(Fmt.p(D.pressureDifference) === '614 Pa' && Fmt.N(D.lift) === '73.7 kN' && D.lifts, 'roof: 614 Pa, 73.7 kN, lifted'); }
// gas
{ const D = d('gas'); ok(Fmt.J(D.meanKE) === '6.21 × 10⁻²¹ J', 'gas: 6.21 × 10⁻²¹ J (' + Fmt.J(D.meanKE) + ')'); }
{ const He = d('helium'), N2 = d('gas'); ok(Fmt.sig(He.vrms / N2.vrms, 3) === '2.65' && He.meanKE === N2.meanKE && He.pressureTheory === N2.pressureTheory, 'helium: 2.65 times faster, same energy and pressure'); }
// share links: the same format as the presets
{ const b = load('venturi'); b.edit('s3', 'd', 12); const url = Link.url(b), q = url.slice(url.indexOf('?')), r = Link.read(q); const c = new Bench(); Link.apply(c, r); ok(JSON.stringify(c.setup) === JSON.stringify(b.setup), 'a share link opens the same setup'); ok(!/values/.test(url), 'values on is the default'); ok(/values=0/.test(Link.url(b, { hideValues: true })), 'and values=0 hides them'); }
{ const r = Link.read('?preset=iceberg'); const c = new Bench(); Link.apply(c, r); ok(c.scene === 'float' && c.env.liquid === 'salt', '?preset= opens a preset'); }
{ const c = new Bench(); Link.apply(c, Link.read('?setup=nonsense&preset=nothing')); ok(c.scene === 'float' && c.presetKey === 'float', 'nonsense in the address opens the default'); }
{ const c = new Bench(); c.load({ scene: 'tank', tank: { vessels: [{ shape: 'straight', w: 99, H: -3, fill: 50 }], probes: [{ x: 'a', y: 1e9 }] } }); const v = c.sub.vessels[0]; ok(v.w === 0.6 && v.H === 0.1 && v.fill === 0.1 && c.sub.probes[0].y === 14, 'a setup from outside is clamped to the controls’ ranges'); }

done('presets');
