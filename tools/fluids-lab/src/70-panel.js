// =====================================================================
// Panel -- the page around the canvas: the scene tabs and the ready-made
// setups, the liquid and the planet, what can be added, the selected part's
// card (its choices and sliders) and its numbers, the clock, the graph tabs
// and the overlays. It reads the Bench and calls back into it; it never
// does any physics itself. In a task (?task=1) the scene tabs, the presets
// and the share link are gone, and the read-outs a task hides read •••.
// =====================================================================
const UI = {
  chip: (on) => (on == null ? '' : '--lit:' + (on ? 1 : 0) + ';') + "font-family:'Source Sans 3',sans-serif;font-size:10.5px;font-weight:600;padding:3px 8px;border-radius:999px;cursor:pointer;white-space:nowrap;border:1px solid " + (on ? '#bf8a1e' : '#d7dbe0') + ';background:' + (on ? '#f6f0db' : '#fff') + ';color:' + (on ? '#7a5a12' : '#525a63') + ';',
  pick: (on) => (on == null ? '' : '--lit:' + (on ? 1 : 0) + ';') + "display:block;width:100%;font-family:'Source Sans 3',sans-serif;font-size:12.5px;font-weight:600;padding:5px 10px;border-radius:7px;cursor:pointer;text-align:left;border:1px solid " + (on ? '#bf8a1e' : 'transparent') + ';background:' + (on ? '#f6f0db' : '#fff') + ';color:' + (on ? '#6b4f10' : '#3a414a') + ';',
  group: "display:block;width:100%;font-family:'Source Sans 3',sans-serif;font-size:10px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;padding:6px 10px 2px;border:none;background:#fff;color:#66707a;text-align:left;cursor:default;",
  tool: (on) => (on == null ? '' : '--lit:' + (on ? 1 : 0) + ';') + 'font-size:11px;font-weight:700;height:24px;padding:0 8px;display:flex;align-items:center;gap:3px;border-radius:6px;cursor:pointer;white-space:nowrap;border:1px solid ' + (on ? '#bf8a1e' : '#d7dbe0') + ';background:' + (on ? '#f6f0db' : '#fff') + ';color:' + (on ? '#7a5a12' : '#3a414a') + ';',
  tab: (on) => (on == null ? '' : '--lit:' + (on ? 1 : 0) + ';') + "font-family:'Source Sans 3',sans-serif;font-size:11px;font-weight:700;padding:4px 10px;border-radius:7px 7px 0 0;cursor:pointer;border:1px solid " + (on ? '#15212e' : '#d7dbe0') + ';border-bottom:none;background:' + (on ? '#15212e' : '#fff') + ';color:' + (on ? '#f0c860' : '#525a63') + ';',
  scene: (on) => (on == null ? '' : '--lit:' + (on ? 1 : 0) + ';') + "flex:1;font-family:'Source Sans 3',sans-serif;font-size:12px;font-weight:700;padding:5px 6px;border-radius:8px;cursor:pointer;white-space:nowrap;border:1px solid " + (on ? '#15212e' : '#d7dbe0') + ';background:' + (on ? '#15212e' : '#fff') + ';color:' + (on ? '#f0c860' : '#3a414a') + ';',
};

// A typed number box (docs/CONVENTIONS.md, "Typed number fields"): its text is never rewritten while it is typed.
// A number inside [min, max] is followed live; anything else ("1" on the way to "10", "-", "1.") waits. Enter (which
// blurs the box) or leaving it clamps to [min, max] and commits (any rounding is the setter's own, as before).
// `slot` is the app-state key holding the draft.
// a value for a number box: `dec` decimals, or more when the value has them (999.9 typed must not read 1000)
// (at most six significant figures: a density worked out from a typed mass, 2304.5267, must fit its box as 2304.53)
function boxText(v, dec) { const t = Fmt.fix(v, dec).replace(Fmt.MINUS, '-'); return Math.abs(Number(t) - v) > 1e-9 * Math.max(1, Math.abs(v)) ? String(Number((Math.round(v * 1e4) / 1e4).toPrecision(6))) : t; }
function typedBox(app, p, slot, draft, set) {
  return {
    onType: (e) => { const t = String(e.target.value).trim(), v = Number(t); app.setState({ [slot]: draft(e.target.value) }); if (t !== '' && isFinite(v) && v >= p.min && v <= p.max) { set(v); app.refresh(); } },
    onCommit: (e) => { if (app.state[slot] == null) return; let v = parseFloat(String(e.target.value).replace('−', '-'));
      if (isFinite(v)) { set(Math.max(p.min, Math.min(p.max, v)));
        // (a number outside the range is not changed in silence: a line under the boxes says what the range is)
        if (v < p.min || v > p.max) { const note = (p.label || 'This') + ' goes from ' + p.min + ' to ' + p.max + (p.unit ? ' ' + p.unit : '') + ' here.'; app.setState({ limitNote: note }); setTimeout(() => { if (app.state.limitNote === note) app.setState({ limitNote: '' }); }, 7000); } }
      app.setState({ [slot]: null }); app.refresh(); } };
}

class Panel {
  constructor(app) { this.app = app; }
  get b() { return this.app.bench; }
  get ui() { return this.app.state; }
  all() { return { ...this.header(), ...this.nav(), ...this.env(), ...this.adds(), ...this.card(), ...this.readouts(), ...this.canvas(), ...this.share(), ...this.info(), ...this.bugForm(), stop: (e) => e.stopPropagation() }; }

  header() { const app = this.app, st = this.ui, b = this.b, task = b.task.on;
    const row = (a) => "display:flex;align-items:center;gap:8px;width:100%;font-family:'Source Sans 3',sans-serif;font-size:12.5px;font-weight:600;color:#dbe6ef;background:" + (a ? 'rgba(191,138,30,0.36)' : 'transparent') + ';border:none;border-radius:7px;padding:8px 9px;cursor:pointer;text-align:left;';
    const side = (a) => "display:flex;align-items:center;gap:9px;width:100%;font-family:'Source Sans 3',sans-serif;font-size:13px;font-weight:600;color:#dbe6ef;background:" + (a ? 'rgba(191,138,30,0.36)' : 'rgba(255,255,255,0.05)') + ';border:1px solid ' + (a ? 'rgba(224,184,90,0.6)' : 'rgba(255,255,255,0.08)') + ';border-radius:8px;padding:9px 11px;cursor:pointer;text-align:left;';
    const dot = (a) => (a ? 'display:inline-block;width:7px;height:7px;border-radius:50%;background:#e0b85a;flex:none;' : 'display:inline-block;width:7px;height:7px;flex:none;');
    const mk = (icon, label, onClick, active) => ({ icon, label, onClick, rowStyle: row(active), sideStyle: side(active), dotStyle: dot(active) });
    const menuItems = [...(task ? [] : [mk('←', 'All sims', () => { try { window.open('../', '_blank', 'noopener'); } catch (e) {} })]), mk('ⓘ', 'Info', () => app.setState((x) => ({ showInfo: !x.showInfo, menuOpen: false })), !!st.showInfo),
      ...(task ? [] : [mk('↗', 'Share link', () => app.setState({ showShare: true, menuOpen: false, shareCopied: false, shareHide: !b.values }))]), mk('🐞', 'Submit bug', () => app.setState({ showBug: true, menuOpen: false, bugText: '', bugEmail: '', bugResult: '', bugSending: false }))];
    const sc = SCENES.find((s) => s[0] === b.scene), canValues = b.task.shows('values'), all = b.allControls;
    return { big: app.big, menuItems, menuOpen: !!st.menuOpen, onToggleMenu: () => app.setState((x) => ({ menuOpen: !x.menuOpen })), onCloseMenu: () => app.setState({ menuOpen: false }), sceneNote: b.staged ? Stage.note(b) : sc[2],
      // (staged controls, 65-stage.js: a page that opened the bench with only what it needs still has everything one press away)
      showStageBtn: b.stage > 0, stagePressed: all ? 'true' : 'false', stageTitle: all ? 'Back to the controls this page needs' : 'Show every control of the bench', onToggleStage: app.run(() => { b.setAll(!b.allControls); if (app.fit) app.fit.again(); app.setState({ presetsOpen: false }); }),
      stageBtnStyle: "display:flex;align-items:center;justify-content:center;font-family:'Source Sans 3',sans-serif;font-size:11.5px;font-weight:600;padding:6px 10px;border-radius:8px;cursor:pointer;white-space:nowrap;border:1px solid " + (all ? 'rgba(240,200,96,0.8)' : 'rgba(255,255,255,0.22)') + ';background:' + (all ? 'rgba(191,138,30,0.45)' : 'transparent') + ';color:' + (all ? '#fff3cf' : '#cfe0f2') + ';',
      menuBtnStyle: 'display:flex;align-items:center;justify-content:center;width:32px;height:30px;font-size:16px;border-radius:8px;cursor:pointer;border:1px solid ' + (st.menuOpen ? 'rgba(224,184,90,0.7)' : 'rgba(255,255,255,0.28)') + ';background:' + (st.menuOpen ? 'rgba(191,138,30,0.32)' : 'rgba(255,255,255,0.08)') + ';color:#cfe0f2;',
      valuesLabel: !canValues ? 'Values hidden' : b.values ? 'Hide values' : 'Show values', valuesTitle: !canValues ? 'This task hides the numbers' : b.values ? 'Hide every number (the arrows and symbols stay), so students predict first' : 'Show the numbers again',
      onToggleValues: app.run(() => { if (canValues) { b.values = !b.values; b.bump(); } }) }; }

  static first(t) { const i = t.search(/[.:](\s|$)/); return i > 0 && i < t.length - 1 ? t.slice(0, i + 1) : t; }
  nav() { const app = this.app, b = this.b, P = PRESET(b.presetKey), open = !!this.ui.presetsOpen, task = b.task.on, ch = b.changed();
    const items = []; for (const [k, name] of SCENES) { items.push({ label: name, title: '', style: UI.group, onClick: () => {} }); for (const p of PRESETS.filter((q) => q.setup.scene === k)) items.push({ label: p.label, title: b.values ? p.note : '', style: UI.pick(p.key === b.presetKey), onClick: () => { b.loadPreset(p.key); app.setState({ presetsOpen: false }); app.refresh(); } }); }
    const kinds = b.scene === 'flow' && !task && b.has('scenes') ? [['pipe', 'Pipe', 'Continuity and Bernoulli in a pipe'], ['leak', 'Leaky tank', 'Torricelli: holes in a tank'], ['roof', 'Roof in the wind', 'Bernoulli lifting a roof']].map(([k, l, t]) => ({ label: l, title: t, style: UI.chip(b.sub.kind === k), onClick: app.run(() => b.setFlowKind(k)) })) : [];
    const note = task ? 'Your task: see the page around the bench.' : P && P.setup.scene === b.scene ? (ch.count ? 'Changed from the preset: its note may no longer be true. Reset goes back to it.' : b.values ? P.note : 'The values are hidden: predict first. The note comes back with them.') : '';
    return { showNav: !task && b.has('scenes'), inTask: task || !b.has('scenes'), sceneTabs: SCENES.map(([k, l, t]) => ({ label: l, title: t, style: UI.scene(b.scene === k), onClick: app.run(() => b.setScene(k)) })),
      presetName: task ? 'Task' : P && P.setup.scene === b.scene ? P.label + (ch.count ? ' (changed)' : '') : 'Your own setup', presetsOpen: open, presetItems: items, onTogglePresets: () => app.setState((x) => ({ presetsOpen: !x.presetsOpen, menuOpen: false })), onClosePresets: () => app.setState({ presetsOpen: false }),
      presetBtnStyle: "display:flex;align-items:center;gap:8px;width:100%;box-sizing:border-box;font-family:'Source Sans 3',sans-serif;font-size:13px;font-weight:700;padding:5px 10px;border-radius:9px;cursor:pointer;text-align:left;border:1px solid " + (open ? '#bf8a1e' : '#d3d8dd') + ';background:' + (open ? '#f6f0db' : '#fff') + ';color:#3a414a;',
      presetNote: note, presetNoteFull: note, onStartOver: app.run(() => b.restart()), startOverTitle: task ? 'Back to how this task started' : 'Back to how this setup started',
      hasKindChips: kinds.length > 0, kindChips: kinds }; }

  env() { const app = this.app, b = this.b, e = b.env, st = this.ui, lock = b.task.locked('liquid'), glock = b.task.locked('gravity'), sc = b.scene, roof = sc === 'flow' && b.sub.kind === 'roof';
    const liquidChips = lock || roof ? [] : LIQUIDS.map(([k, name, rho]) => ({ label: name, title: name + ': ' + Fmt.rho(rho), style: UI.chip(e.liquid === k), onClick: app.run(() => b.setLiquid(k)) }));
    const planetChips = glock || roof || !b.has('gravity') ? [] : PLANETS.map(([k, name, g, p0]) => ({ label: name, title: name + ': g = ' + g + ' m/s², p₀ = ' + Fmt.p(p0) + ' at the surface', style: UI.chip(e.planet === k), onClick: app.run(() => b.setPlanet(k)) }));
    return { showEnv: sc !== 'gas', liquidHead: roof ? 'Air ' + Fmt.rho(AIR) : lock ? e.liquidName : 'Liquid', liquidChips, planetChips, rhoText: st.rhoDraft != null ? st.rhoDraft : String(roof ? AIR : e.rho),
      rhoStyle: 'width:72px;height:22px;box-sizing:border-box;border:1px solid #d7dbe0;border-radius:6px;text-align:center;font-family:\'JetBrains Mono\',monospace;font-size:11.5px;font-weight:600;color:#8a6310;background:' + (lock || roof ? '#f3f4f6' : '#fff') + ';outline:none;',
      ...(({ onType, onCommit }) => ({ onRhoType: (e2) => { if (!lock && !roof) onType(e2); }, onRhoCommit: onCommit }))(typedBox(app, { min: 500, max: 14000, step: 10, label: 'Density', unit: 'kg/m³' }, 'rhoDraft', (text) => text, (v) => { if (!lock && !roof) b.setRho(v); })) }; }

  adds() { const app = this.app, b = this.b, names = { probe: '+ Probe', straight: '+ Straight', funnel: '+ Funnel', bottle: '+ Bottle', slant: '+ Slanted', utube: '+ U-tube', block: '+ Block', gauge: '+ Gauge', section: '+ Section', hole: '+ Hole' };
    const tips = { probe: 'A pressure probe: drag it anywhere', utube: 'A U-tube manometer', block: 'Another block (up to three)', gauge: 'A pressure gauge on the pipe', section: 'Another length of pipe', hole: 'Another hole in the tank' };
    const kinds = b.task.locked('add') ? [] : b.addKinds(); return { hasAdd: kinds.length > 0, addChips: kinds.map((k) => ({ label: names[k], title: tips[k] || 'A vessel of this shape', style: UI.chip(), onClick: app.run(() => b.add(k)) })) }; }

  // ---- the selected part ----
  card() { const app = this.app, b = this.b, f = b.selected, st = this.ui, d = st.draft; if (!f) return { hasCard: false, cardTitle: '', cardChips: [], hasCardChips: false, fields: [], canRemove: false, onRemove: () => {}, cardDotStyle: '' };
    const el = f.el, id = b.selId, chips = [], lockF = (key) => b.task.partLocked(id) || b.task.lockedField(f.kind, key, id), chip = (label, on, fn, title) => chips.push({ label, title: title || '', style: UI.chip(on), onClick: app.run(fn) });
    let title = '', col = '#bf8a1e';
    if (f.kind === 'vessel') { const i = b.sub.vessels.indexOf(el) + 1; title = 'Vessel ' + i + ' · ' + Data.find(Tank.SHAPES, el.shape)[1]; col = b.env.colour;
      if (el.shape !== 'utube' && !lockF('shape')) for (const [k, n] of Tank.SHAPES) if (k !== 'utube') chip(n, el.shape === k, () => b.setChoice(id, 'shape', k));
      if (el.shape === 'utube' && !lockF('closed')) { chip('Left arm open', el.gas == null, () => b.setChoice(id, 'closed', false)); chip('Closed onto gas', el.gas != null, () => b.setChoice(id, 'closed', true), 'Join the left arm to a bulb of gas'); }
      if (el.shape !== 'utube' && b.sub.vessels.filter((v) => v.shape !== 'utube').length > 1 && !b.task.locked('connected')) chip(b.sub.connected ? '✓ Joined at the bottom' : 'Join at the bottom', !!b.sub.connected, () => { b.sub.connected = !b.sub.connected; b.after({ kind: 'vessel', el: b.sub.vessels.find((v) => v.shape !== 'utube') }, 'fill'); }, 'Connect the vessels with a pipe along the floor: one level for all'); }
    else if (f.kind === 'probe') { title = 'Probe ' + (b.sub.probes.indexOf(el) + 1); col = '#d9a62e'; }
    else if (f.kind === 'block') { const M = Data.material(el.mat); title = 'Block ' + (b.sub.blocks.indexOf(el) + 1) + ' · ' + (M ? M[1] : 'your own material'); col = M ? M[3] : '#9c8fd0';
      if (!lockF('mat')) for (const [k, n, rho] of MATERIALS) chip(n, el.mat === k, () => b.setChoice(id, 'mat', k), n + ': ' + Fmt.rho(rho));
      if (!lockF('hang')) chip(el.hang ? '✓ On a scale' : 'Hang on a scale', el.hang, () => b.setChoice(id, 'hang', !el.hang), 'Hang it from a spring scale that reads the tension'); }
    else if (f.kind === 'tank') { title = 'The tank · ' + b.env.liquidName; col = b.env.colour; }
    else if (f.kind === 'section') { title = 'Pipe section ' + (b.sub.pipe.sections.indexOf(el) + 1); col = '#9fb3c6'; }
    else if (f.kind === 'gauge') { title = 'Gauge ' + (b.sub.pipe.gauges.indexOf(el) + 1); col = '#c9d3dc'; }
    else if (f.kind === 'pipe') { title = 'The pipe'; col = '#9fb3c6'; }
    else if (f.kind === 'leak') { title = 'The tank'; col = b.env.colour; if (!lockF('keep')) { chip('Kept full', el.keep, () => b.setChoice(id, 'keep', true), 'Water is added as fast as it leaks: the level stays put'); chip('Draining', !el.keep, () => b.setChoice(id, 'keep', false), 'Let it drain: press Run'); } }
    else if (f.kind === 'hole') { title = 'Hole ' + (b.sub.leak.holes.indexOf(el) + 1); col = '#0a1119'; }
    else if (f.kind === 'roof') { title = 'The roof'; col = '#8a5a44'; }
    else if (f.kind === 'gas') { title = 'The gas · ' + Data.gas(el.gas)[1]; col = Data.gas(el.gas)[3]; if (!lockF('gas')) for (const [k, n, M] of GASES) chip(n, el.gas === k, () => b.setChoice(id, 'gas', k), n + ': ' + M + ' g/mol'); }
    const fields = b.fields(id).filter((x) => !lockF(x.key) && b.has(Stage.field(f.kind, x.key))).map((p) => { const dec = p.step >= 1 ? 0 : p.step >= 0.1 ? 1 : p.step >= 0.01 ? 2 : 3, v = clamp(p.value, p.min, p.max);
      return { label: p.label, aria: A11y.name(p.label, p.unit), tex: p.tex, unit: p.unit, min: p.min, max: p.max, step: p.step, value: String(v), text: d && d.id === id && d.key === p.key ? d.text : boxText(v, dec),
        onSlide: (e) => { b.edit(id, p.key, parseFloat(e.target.value)); app.refresh(); }, ...typedBox(app, p, 'draft', (text) => ({ id, key: p.key, text }), (v) => b.edit(id, p.key, v)) }; });
    // the pipe as a whole (Q, p₁) rides along with whichever section or gauge is selected
    if (f.kind === 'section' || f.kind === 'gauge') for (const p of b.fields('pipe').filter((x) => !b.task.lockedField('pipe', x.key) && b.has(Stage.field('pipe', x.key)))) { const dec = p.step >= 1 ? 0 : p.step >= 0.1 ? 1 : 2, v = clamp(p.value, p.min, p.max);
      fields.push({ label: p.label, aria: A11y.name(p.label, p.unit), tex: p.tex, unit: p.unit, min: p.min, max: p.max, step: p.step, value: String(v), text: d && d.id === 'pipe' && d.key === p.key ? d.text : boxText(v, dec), onSlide: (e) => { b.edit('pipe', p.key, parseFloat(e.target.value)); app.refresh(); }, ...typedBox(app, p, 'draft', (text) => ({ id: 'pipe', key: p.key, text }), (v) => b.edit('pipe', p.key, v)) }); }
    if (f.kind === 'hole') for (const p of b.fields('tank').filter((x) => !b.task.lockedField('leak', x.key))) { const v = clamp(p.value, p.min, p.max); fields.push({ label: p.label, aria: A11y.name(p.label, p.unit), tex: p.tex, unit: p.unit, min: p.min, max: p.max, step: p.step, value: String(v), text: d && d.id === 'tank' && d.key === p.key ? d.text : boxText(v, 2), onSlide: (e) => { b.edit('tank', p.key, parseFloat(e.target.value)); app.refresh(); }, ...typedBox(app, p, 'draft', (text) => ({ id: 'tank', key: p.key, text }), (v) => b.edit('tank', p.key, v)) }); }
    return { hasCard: true, limitNote: this.app.state.limitNote || '', hasLimitNote: !!this.app.state.limitNote, cardTitle: title, cardChips: chips, hasCardChips: chips.length > 0, fields, canRemove: b.canRemove(id), onRemove: app.run(() => b.remove(id)), cardDotStyle: 'display:inline-block;width:10px;height:10px;border-radius:3px;flex:none;background:' + col + ';border:1px solid rgba(0,0,0,0.2);' }; }

  // ---- the numbers: rows of { tex, val, what, col } ----
  readouts() { const b = this.b, m = b.model, e = b.env, f = b.selected, rows = []; let grp = null; const R = (tex, word, text, what, col) => b.has(grp && 'row.' + grp) && rows.push({ tex, val: b.val(word, text), what, col: A11y.ink(col || '#3a414a') }); let head = 'Numbers', note = '', full = '', ncol = '#66707a';
    const FC = Renderer.FORCE;
    if (b.scene === 'tank') { const probes = m.probes;
      if (f && f.kind === 'vessel' && f.el.shape === 'utube') { const U = m.utube(f.el); grp = 'utube'; head = 'U-tube';
        R('y_{\\text{left}}', 'depth', Fmt.len(U.yL), 'height of the left level above the bottom'); R('y_{\\text{right}}', 'depth', Fmt.len(U.yR), 'height of the main liquid in the right arm');
        if (U.oil > 0) R('h_{\\text{oil}}', 'depth', Fmt.len(U.oil), 'the oil column on the right (920 kg/m³)'); R('\\Delta h', 'depth', Fmt.len(Math.abs(U.yL - U.yR - U.oil)), 'the difference between the two free levels');
        R('p_{\\text{left}}', 'pressure', Fmt.p(U.pL), U.closed ? 'the gas above the left arm (absolute)' : 'the air above the left arm'); R('p_{\\text{left}} - p_0', 'pressure', Fmt.p(U.pL - e.p0), 'gauge pressure of the gas: ρ g Δh, for a single liquid');
        note = U.closed ? (U.pL < 1 ? 'a vacuum holds the column up' : 'gas pushes the left level ' + (U.pL > e.p0 ? 'down' : 'up')) : 'open both sides'; }
      else if (f && f.kind === 'vessel') { const I = m.info(f.el); grp = 'vessel'; head = 'Vessel ' + (m.vessels.indexOf(f.el) + 1);
        R('h', 'depth', Fmt.len(I.level), 'depth of the liquid: its surface above the bottom'); R('p_{\\text{bottom}}', 'pressure', Fmt.p(I.pBottom), 'pressure at the bottom, p₀ + ρ g h'); R('p_{\\text{bottom}} - p_0', 'pressure', Fmt.p(I.gBottom), 'gauge pressure at the bottom, ρ g h');
        grp = 'push'; R('A_{\\text{bottom}}', 'size', Fmt.unit(I.A * 1e4, 'cm²'), 'area of the bottom (width × 10 cm deep)'); R('(p - p_0)A', 'pressure', Fmt.N(I.Fbottom), 'the force the liquid adds on the bottom (beyond what the air pushes)');
        R('V', 'volume', Fmt.L(I.V), 'volume of liquid in this vessel'); R('F_{\\text{G, liquid}}', 'values', Fmt.N(I.FG), 'the force of gravity on that liquid, ρ V g', FC.gravity.col);
        const r = I.Fbottom / Math.max(1e-9, I.FG); if (b.has('row.push')) note = Math.abs(r - 1) < 0.005 ? 'push on bottom = liquid’s F_G' : r > 1 ? 'push on bottom > liquid’s F_G' : 'push on bottom < liquid’s F_G'; if (note) full = 'Only h and the bottom’s area set the push on the bottom; the shape decides how much liquid there is. The walls take up (or add) the difference.'; }
      else { const q = f && f.kind === 'probe' ? f.el : probes[0]; if (q) { const a = m.at(q); grp = 'probe'; head = 'Probe ' + (probes.indexOf(q) + 1);
          note = { liquid: 'in the ' + e.liquidName.toLowerCase(), oil: 'in the oil', gas: 'in the gas', air: 'in the air', vacuum: 'in a vacuum' }[a.where];
          if (a.layers && a.layers.length === 2) { // under a U-tube's oil: each layer adds its own ρ g h
            const [o, w] = a.layers, n = Tank.layerName(w.key), t = (x) => '_{\\text{' + x + '}}', liq = e.liquidName.toLowerCase();
            R('p', 'pressure', Fmt.p(a.p), 'absolute pressure: everything pushing, air included');
            R('h' + t('oil'), 'depth', Fmt.len(o.h), 'how much oil is above the probe');
            R('h' + t(n), 'depth', Fmt.len(w.h), 'how far the probe is below the boundary between the oil and the ' + liq);
            R('\\rho' + t('oil') + ' g h' + t('oil'), 'pressure', Fmt.p(o.rho * e.g * o.h), 'the pressure the oil adds (ρ_oil = ' + Tank.OIL + ' kg/m³)');
            R('\\rho' + t(n) + ' g h' + t(n), 'pressure', Fmt.p(w.rho * e.g * w.h), 'the pressure the ' + liq + ' above the probe adds (ρ = ' + Fmt.sig(w.rho, 4) + ' kg/m³)');
            R('p_0 + \\rho' + t('oil') + ' g h' + t('oil') + ' + \\rho' + t(n) + ' g h' + t(n), 'pressure', Fmt.p(e.p0 + o.rho * e.g * o.h + w.rho * e.g * w.h), 'what the probe reads: the air, plus what each layer adds');
            note += ', under oil'; full = 'Two liquids are above the probe, so each adds its own ρ g h: p = p₀ + ρ_oil g h_oil + ρ_' + n + ' g h_' + n + '. h_' + n + ' alone, from the boundary, leaves out the oil.'; }
          else { R('p', 'pressure', Fmt.p(a.p), 'absolute pressure: everything pushing, air included'); R('p - p_0', 'pressure', Fmt.p(a.gauge), 'gauge pressure: how much more than the air at the surface'); grp = 'atm'; R('p', 'pressure', Fmt.atm(a.p), 'the same pressure in atmospheres (1 atm = 101.3 kPa)'); grp = 'probe';
            R('h', 'depth', a.surface == null ? '—' : Fmt.len(a.h), a.where === 'oil' ? 'depth below the oil’s surface' : 'depth below the free surface above the probe'); R(a.where === 'oil' ? '\\rho_{\\text{oil}} g h' : '\\rho g h', 'pressure', a.surface == null ? '—' : Fmt.p(a.rho * e.g * a.h), 'the pressure the liquid above adds'); } } } }
    if (b.scene === 'float') { if (f && f.kind === 'block') { const bd = m.body(f.el.id), s = m.state(bd); grp = 'block'; head = 'Block ' + (m.bodies.indexOf(bd) + 1);
        R('m', 'values', Fmt.kg(s.m), 'mass, ρ V'); R('V', 'volume', Fmt.L(Float.V(f.el)), 'volume, w × h × d = ' + Fmt.m3(Float.V(f.el))); R('F_G', 'values', Fmt.N(s.FG), 'the force of gravity, m g', FC.gravity.col);
        R('V_{\\text{sub}}', 'volume', Fmt.L(s.Vsub), 'volume under the surface: the liquid pushed aside'); R('F_B', 'buoyant', Fmt.N(s.FB), 'buoyant force, ρ_liquid V_sub g: the weight of the liquid pushed aside', FC.buoyant.col);
        if (f.el.hang) R('F_T', 'scale', Fmt.N(s.support === 'tension' ? s.S : 0), 'tension: what the scale reads, F_G − F_B while the string is taut', FC.tension.col); else R('F_N', 'values', Fmt.N(s.support === 'normal' ? s.S : 0), 'the tank’s bottom pushing up', FC.normal.col);
        R('V_{\\text{sub}}/V', 'fraction', Fmt.pct(s.under), 'fraction under the surface'); R('\\rho_{\\text{block}}/\\rho_{\\text{liquid}}', 'fraction', Fmt.sig(f.el.rho / e.rho, 3), 'density ratio: the fraction under, if it floats');
        note = s.what + (s.floats ? '' : ' · denser than the liquid'); full = s.floats ? 'Less dense than the ' + e.liquidName.toLowerCase() + ': it can float, with ρ_block/ρ_liquid of it under.' : 'Denser than the ' + e.liquidName.toLowerCase() + ': F_B is less than F_G even all the way under, so it sinks.'; }
      else { grp = 'tank'; head = 'The tank'; R('h', 'level', Fmt.len(m.h), 'the level now'); R('h_0', 'level', Fmt.len(m.set.fill), 'the level with no blocks in it'); R('\\Delta h', 'level', Fmt.len(m.h - m.set.fill), 'how far the blocks pushed the level up: V_sub total / A_tank');
        R('A_{\\text{tank}}', 'size', Fmt.unit(m.At * 1e4, 'cm²'), 'the tank’s inside area, seen from above'); R('p_{\\text{bottom}}', 'pressure', Fmt.p(e.p0 + e.rho * e.g * m.h), 'pressure on the tank’s bottom'); } }
    if (b.scene === 'flow' && m.kind === 'pipe') { const P = m.pipe, q = f && f.kind === 'gauge' ? m.point(f.el.x) : f && f.kind === 'section' ? m.point((P.sections.indexOf(f.el) + 0.5) * P.L) : m.point(0), lo = m.lowest();
      head = f && f.kind === 'gauge' ? 'Gauge ' + (P.gauges.indexOf(f.el) + 1) : f && f.kind === 'section' ? 'Section ' + (P.sections.indexOf(f.el) + 1) : 'Inlet';
      grp = 'flow'; R('Q', 'flow', Fmt.Ls(P.Q), 'flow rate: volume per second, the same everywhere'); R('A', 'size', Fmt.unit(q.A * 1e4, 'cm²'), 'cross-section area, π d²/4 (d = ' + Fmt.cm(q.d) + ')'); R('v = Q/A', 'speed', Fmt.vel(q.v), 'speed of the flow here');
      grp = 'bernoulli'; R('p', 'pressure', Fmt.p(q.p), 'pressure here (absolute)'); R('\\tfrac12\\rho v^2', 'pressure', Fmt.p(q.ke), 'kinetic energy per volume'); R('\\rho g y', 'pressure', Fmt.p(q.pe), 'gravitational potential energy per volume, y = ' + Fmt.m(q.y) + ' above the floor');
      R('p + \\tfrac12\\rho v^2 + \\rho g y', 'pressure', Fmt.p(q.total), 'Bernoulli’s sum: the same all along the pipe', '#23262b');
      // (a task that hides the pressure hides the lowest one too: in a level Venturi it is the narrow part's)
      const pHid = !b.shows('pressure') || !b.has('row.bernoulli');
      note = lo.p < 0 ? 'p < 0 somewhere: impossible' : lo.p < Flow.VAPOR ? 'the water would boil (cavitation)' : pHid ? '' : 'lowest p ' + Fmt.p(lo.p); ncol = lo.p < Flow.VAPOR ? '#b0413e' : '#66707a'; full = (pHid ? '' : 'The lowest pressure anywhere along the pipe is ' + Fmt.p(lo.p) + '. ') + 'Below about 2.3 kPa (absolute) water boils at room temperature; below zero the flow you set cannot happen.'; }
    if (b.scene === 'flow' && m.kind === 'leak' && !m.set.leak.holes.length) { grp = 'leak'; head = 'The tank'; R('h_{\\text{level}}', 'level', Fmt.len(m.level), 'level above the tank’s bottom'); note = 'no holes yet'; full = 'The tank has no holes yet: add one with “+ Hole”.'; }
    else if (b.scene === 'flow' && m.kind === 'leak') { const K = m.set.leak, hl = f && f.kind === 'hole' ? f.el : K.holes[0], q = m.hole(hl), i = K.holes.indexOf(hl) + 1; grp = 'leak'; head = 'Hole ' + i;
      R('h', 'depth', Fmt.len(q.depth), 'depth of the hole below the surface'); R('v = \\sqrt{2 g h}', 'speed', Fmt.vel(q.v), 'speed of the jet (Torricelli)'); R('Y', 'size', Fmt.m(q.Y), 'height of the hole above the ground');
      R('t = \\sqrt{2Y/g}', 'range', Fmt.unit(q.t, 's'), 'time for the water to fall to the ground'); R('R = v t', 'range', Fmt.m(q.R), 'how far out it lands'); grp = 'outflow'; R('Q = a v', 'flow', Fmt.Ls(q.Q), 'flow out of this hole (a = π d²/4)');
      R('h_{\\text{level}}', 'level', Fmt.len(m.level), 'level above the tank’s bottom'); note = K.keep ? 'kept full' : m.ended ? 'drained to the lowest hole' : 'draining'; }
    if (b.scene === 'flow' && m.kind === 'roof') { const Q = m.roof(); grp = 'roof'; head = 'The roof';
      R('p_0 - p_{\\text{above}} = \\tfrac12\\rho v^2', 'pressure', Fmt.p(Q.dp), 'how much less the moving air pushes than the still air inside'); R('F_{\\text{lift}} = \\tfrac12\\rho v^2 A', 'lift', Fmt.N(Q.F), 'the net push up on the roof', FC.lift.col);
      R('F_G', 'values', Fmt.N(Q.FG), 'the force of gravity on the roof', FC.gravity.col); R('v_{\\text{lift}}', b.shows('lift') ? 'speed' : 'lift', Fmt.vel(Q.vMin), 'the wind speed at which the lift equals F_G');
      // (hide=lift: the lift, the speed that lifts the roof, and whether it is torn off, so a task can ask for them)
      if (b.shows('lift')) { note = Q.lifts ? 'lift > F_G: torn off' : 'held down by its F_G'; ncol = Q.lifts ? '#b0413e' : '#2a804d'; } }
    if (b.scene === 'gas') { head = 'The gas'; grp = 'gaslaw'; const p = m.measured;
      R('\\langle\\tfrac12 m v^2\\rangle', 'values', Fmt.J(m.meanKE), 'mean kinetic energy of one molecule, measured from the sample'); R('\\tfrac32 k_B T', 'theory', Fmt.J(1.5 * KB * m.set.T), 'what temperature means: the same, exactly');
      grp = 'molecule'; R('v_{\\text{rms}}', 'speed', Fmt.vel(m.vrms), 'root-mean-square speed, √(3 k_B T / m)'); grp = 'gaslaw'; R('V', 'volume', Fmt.sci(m.V, 'm³'), 'volume of the box'); R('p = N k_B T / V', 'theory', Fmt.p(m.theory), 'the ideal-gas pressure');
      R('p_{\\text{walls}}', 'pressure', p == null ? 'press Run' : Fmt.p(p), 'what the walls feel: the push of the hits over the last 200 ps'); note = p == null || !b.has('row.gaslaw') || !b.shows('pressure') || !b.shows('theory') ? '' : 'walls / theory ' + Fmt.fix(p / m.theory, 2); }   // (no ratio when a task hides either pressure)
    return { readRows: rows, readHead: head, readNote: b.shows('values') ? note : '', readNoteFull: full || note, readNoteColor: ncol, readGrid: 'display:grid;grid-template-columns:' + (rows.length > 6 ? 'auto 1fr auto 1fr' : 'auto 1fr') + ';column-gap:10px;row-gap:1px;align-items:center;', showReadouts: b.task.shows('readouts') && rows.length > 0 }; }

  // the picture in words, for a screen reader (07-a11y.js): the preset, the liquid and the parts as they were set
  scene() { const b = this.b, S = b.sub, n = this.nav(), e = b.env, c = this.card(), num = (x, k) => Fmt.sig(x * (k || 1), 3), many = (a, one) => (a && a.length ? a.length + ' ' + one + (a.length > 1 ? 's' : '') : ''), out = [];
    if (b.scene === 'tank') out.push([many(S.vessels, 'vessel'), many(S.probes, 'pressure probe')].filter(Boolean).join(' and '));
    if (b.scene === 'float') { out.push('A tank of liquid' + (S.blocks.length ? '' : ' with no blocks')); S.blocks.forEach((k, i) => { const M = Data.material(k.mat); out.push('Block ' + (i + 1) + ': ' + (M ? M[1].toLowerCase() : 'your own material') + (k.hang ? ', hanging from a scale' : '')); }); }
    if (b.scene === 'flow') out.push({ pipe: 'Water flowing through a pipe with ' + [many((S.pipe || {}).sections, 'section'), many((S.pipe || {}).gauges, 'pressure gauge')].filter(Boolean).join(' and '), leak: 'A tank with ' + (many((S.leak || {}).holes, 'hole') || 'no holes') + ', on a stand', roof: 'Wind blowing over a roof' }[S.kind]);
    if (b.scene === 'gas') out.push('Molecules of ' + Data.gas(S.gas)[1].toLowerCase() + ' in a box');
    if (this.env().showEnv && S.kind !== 'roof') out.push('Liquid: ' + e.liquidName.toLowerCase());
    return A11y.words([n.presetName, ...out, c.hasCard && c.fields.length ? 'Selected: ' + c.cardTitle.replace(' · ', ', ') + ', ' + A11y.list(c.fields) : ''].filter(Boolean).join('. ') + '.'); }

  canvas() { const app = this.app, b = this.b, sp = b.speed, gt = b.graphTabs();
    const hints = { tank: 'Drag the gold probe anywhere · drag a surface ◆ to fill or empty · click a vessel to change it', float: 'Drag a block and let go: it falls in, bobs and settles · drag the surface ◆ to add liquid · click a block for its numbers',
      pipe: 'Click a section, then drag its ◆ to raise it or widen it · drag a gauge along the pipe · ▶ Run to see the flow', leak: 'Drag a hole ◆ up or down · choose Draining and press ▶ Run to empty it', roof: 'Set the wind speed, the roof’s area and mass · ▶ Run for the wind', gas: 'Drag the piston to change the volume · set T with the slider · ▶ Run to see the molecules move' };
    if (b.scene === 'flow' && b.sub.kind === 'pipe' && (b.staged || b.task.on)) hints.pipe = 'Click a section of the pipe to see its numbers' + (b.task.on || !b.has('row.bernoulli') ? '' : ' · drag a gauge along the pipe') + (b.task.locked('run') ? '' : ' · ▶ Run to see the flow');
    // (in a task, the hint names only what the student may do)
    if (b.task.on) { const T = b.task, free = (kind, key, id) => !T.partLocked(id) && !T.lockedField(kind, key, id), run = !T.locked('run'), K = b.sub.leak, out = [];
      if (b.scene === 'flow' && b.sub.kind === 'leak') { if ((K.holes.some((q) => free('hole', 'y', q.id)) || b.addKinds().includes('hole')) && !T.locked('move')) out.push(K.holes.length ? 'Drag a hole ◆ up or down' : 'Add a hole with “+ Hole”, then drag it ◆ up or down');
        if (free('leak', 'stand', 'tank')) out.push('set the stand’s height in the panel'); if (free('leak', 'keep', 'tank') && run) out.push('choose Draining and press ▶ Run to empty it'); }
      if (b.scene === 'flow' && b.sub.kind === 'roof') { const f = [['v', 'the wind speed'], ['A', 'the roof’s area'], ['m', 'its mass']].filter(([k]) => free('roof', k, 'roof')).map((x) => x[1]); if (f.length) out.push('Set ' + (f.length > 1 ? f.slice(0, -1).join(', ') + ' and ' + f[f.length - 1] : f[0])); if (run) out.push('▶ Run for the wind'); }
      if (b.scene === 'gas') { if (free('gas', 'Lx', 'gas') && !T.locked('move')) out.push('Drag the piston to change the volume'); if (free('gas', 'T', 'gas')) out.push('set T in the panel'); if (run) out.push('▶ Run to see the molecules move'); }
      if (out.length) { out[0] = out[0][0].toUpperCase() + out[0].slice(1); hints[b.scene === 'flow' ? b.sub.kind : b.scene] = out.join(' · '); } }
    const k = b.scene === 'flow' ? b.sub.kind : b.scene, tStr = b.scene === 'gas' ? 't = ' + Fmt.fix(b.time * 1e12, 1) + ' ps' : 't = ' + Fmt.time(b.time);
    return { setCanvas: app.setCanvas, setGraphCanvas: app.setGraphCanvas, graphAria: 'Graph: ' + ((gt.find((g) => g[0] === b.graph) || [])[1] || 'off') + '. The numbers at this moment are in the panel.', hasClock: b.hasClock && !b.task.locked('run'), hint: hints[k],
      clockBtns: [{ label: b.playing ? '❚❚ Pause' : '▶ Run', title: b.playing ? 'Stop the clock (Space)' : 'Start the clock (Space)', style: UI.tool(b.playing) + 'width:68px;justify-content:center;', onClick: app.run(() => b.toggle()) },
        { label: '↺', title: 'Back to t = 0', style: UI.tool(), onClick: app.run(() => b.reset()) }, ...(!b.has('step') ? [] : [{ label: '⏭', title: 'Step on 1/30 s', style: UI.tool(), onClick: app.run(() => b.step()) }]),
        ...(!b.has('slow') ? [] : [{ label: sp === 1 ? '1×' : sp === 0.5 ? '½×' : sp === 4 ? '4×' : '¼×', title: 'Speed: full, half, a quarter, or four times', style: UI.tool(sp < 1), onClick: app.run(() => { const i = Bench.SPEEDS.indexOf(sp); b.speed = Bench.SPEEDS[(i + 1) % Bench.SPEEDS.length]; b.bump(); }) }])],
      timeStr: tStr, showChips: (b.task.shows('forces') && (b.scene === 'float' || k === 'roof') ? [{ label: 'Forces', title: 'Show or hide the force arrows', style: UI.chip(b.forces), onClick: app.run(() => { b.forces = !b.forces; b.bump(); }) }] : []),
      hasGraphs: gt.length > 1, graphTabs: gt.map(([key, label]) => ({ label, style: UI.tab(b.graph === key), onClick: app.run(() => { b.graph = key; b.bump(); }) })), graphBoxStyle: 'background:#0f1722;border-radius:0 0 10px 10px;overflow:hidden;' + (b.graph === 'off' || !b.graph ? 'display:none;' : '') }; }

  share() { const app = this.app, st = this.ui;
    return { showShare: !!st.showShare, onCloseShare: () => app.setState({ showShare: false }), shareUrl: st.showShare ? Link.url(this.b, { hideValues: st.shareHide }) : '', onCopyShare: () => app.copyShare(), copyLabel: st.shareCopied ? 'Copied' : 'Copy',
      copyBtnStyle: "min-width:86px;flex:none;font-family:'Source Sans 3',sans-serif;font-size:12px;font-weight:700;padding:9px 15px;border-radius:8px;cursor:pointer;border:1px solid " + (st.shareCopied ? '#2f8f56' : 'rgba(224,184,90,0.5)') + ';background:' + (st.shareCopied ? '#2f8f56' : 'rgba(191,138,30,0.3)') + ';color:#fff;',
      shareHide: !!st.shareHide, onToggleShareHide: () => app.setState((x) => ({ shareHide: !x.shareHide, shareCopied: false })), selectAll: (e) => e.target.select() }; }

  info() { const app = this.app; return { showInfo: !!this.ui.showInfo, onCloseInfo: () => app.setState({ showInfo: false }), infoFormulas: Panel.FORMULAS.filter((x, i) => !this.b.staged || Stage.INFO[i] <= this.b.stage), exampleSteps: Panel.EXAMPLE }; }
  static FORMULAS = [
    { expr: 'p = \\dfrac{F}{A}', desc: 'pressure: force per area, in pascals (1 Pa = 1 N/m²; 1 atm = 101.3 kPa)' },
    { expr: 'p = p_0 + \\rho g h', desc: 'pressure at a depth h below a free surface where the pressure is p₀; the shape of the vessel does not enter' },
    { expr: '\\begin{aligned} p &= p_0 + \\rho_{\\text{oil}}\\, g\\, h_{\\text{oil}} \\\\ &\\quad + \\rho_{\\text{water}}\\, g\\, h_{\\text{water}} \\end{aligned}', desc: 'oil floating on water: each layer adds its own ρ g h; h_oil is the oil above the point, h_water how far the point is below the oil–water boundary' },
    { expr: 'p - p_0 = \\rho g h', desc: 'gauge pressure: how much more than the air; a U-tube reads it as a difference in levels, Δh = (p − p₀)/(ρ g)' },
    { expr: 'F_B = \\rho_{\\text{liquid}}\\, V_{\\text{sub}}\\, g', desc: 'Archimedes: the buoyant force is the weight of the liquid the object pushes aside' },
    { expr: '\\dfrac{V_{\\text{sub}}}{V} = \\dfrac{\\rho_{\\text{object}}}{\\rho_{\\text{liquid}}}', desc: 'a floating object: F_B = F_G, so the fraction under is the density ratio' },
    { expr: 'F_T = F_G - F_B', desc: 'a scale holding something under water reads its apparent weight' },
    { expr: 'Q = A_1 v_1 = A_2 v_2', desc: 'continuity: the flow rate (m³/s) is the same everywhere along a pipe' },
    { expr: 'p + \\tfrac12\\rho v^2 + \\rho g y = \\text{same}', desc: 'Bernoulli: along an ideal flow, faster or higher means lower pressure' },
    { expr: 'v = \\sqrt{2 g h}', desc: 'Torricelli: a hole h below the surface squirts as fast as a drop from the surface' },
    { expr: '\\langle\\tfrac12 m v^2\\rangle = \\tfrac32 k_B T', desc: 'temperature is the mean kinetic energy of the molecules (T in kelvin, k_B = 1.38 × 10⁻²³ J/K)' },
    { expr: 'p V = N k_B T', desc: 'an ideal gas: the pressure is the molecules hitting the walls' }];
  static EXAMPLE = [
    { expr: 'V = (0.080\\ \\text{m})^3 = 5.12\\times10^{-4}\\ \\text{m}^3', desc: 'the volume, all of it under' },
    { expr: 'F_G = \\rho_{\\text{Al}} V g = 13.5\\ \\text{N}', desc: '2700 kg/m³ × 5.12 × 10⁻⁴ m³ × 9.8 m/s²' },
    { expr: 'F_B = \\rho_{\\text{water}} V g = 5.02\\ \\text{N}', desc: '1000 kg/m³ × 5.12 × 10⁻⁴ m³ × 9.8 m/s²' },
    { expr: 'F_T = F_G - F_B = 8.53\\ \\text{N}', desc: 'the scale holds up what the water does not' }];

  bugForm() { const app = this.app, st = this.ui, res = st.bugResult || '';
    return { showBug: !!st.showBug, onCloseBug: () => app.setState({ showBug: false }), stopBug: (e) => e.stopPropagation(), onBugText: (e) => app.setState({ bugText: e.target.value }), onBugEmail: (e) => app.setState({ bugEmail: e.target.value }),
      onSubmitBug: () => app.submitBug(), bugBtnLabel: st.bugSending ? 'Sending…' : 'Send report',
      bugBtnStyle: "flex:none;font-family:'Source Sans 3',sans-serif;font-size:12px;font-weight:700;padding:9px 15px;border-radius:8px;cursor:pointer;border:1px solid rgba(255,255,255,0.28);background:rgba(255,255,255,0.14);color:#fff;opacity:" + (st.bugSending ? '0.6' : '1') + ';',
      bugMsg: res.replace(/^(ok|err):/, ''), bugMsgColor: res.slice(0, 3) === 'ok:' ? '#7fd1a4' : '#f0a5a5' }; }
}
