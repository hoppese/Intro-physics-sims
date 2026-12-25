// =====================================================================
// Panel -- the page around the canvas: the scene tabs and the presets, what
// can be added, the picked part's card (its choices and sliders), the
// numbers, the clock and the measuring tools, the graph tabs and the
// overlays. It reads the Lab and calls back into it; no physics here.
// In a task (?task=1) the scene tabs, presets, Random problem and share link
// are gone, and read-outs a task hides read •••.
// =====================================================================
const UI = {
  chip: (on) => (on == null ? '' : '--lit:' + (on ? 1 : 0) + ';') + "font-family:'Source Sans 3',sans-serif;font-size:10.5px;font-weight:600;padding:3px 8px;border-radius:999px;cursor:pointer;white-space:nowrap;border:1px solid " + (on ? '#bf8a1e' : '#d7dbe0') + ';background:' + (on ? '#f6f0db' : '#fff') + ';color:' + (on ? '#7a5a12' : '#525a63') + ';',
  pick: (on) => (on == null ? '' : '--lit:' + (on ? 1 : 0) + ';') + "display:block;width:100%;font-family:'Source Sans 3',sans-serif;font-size:12.5px;font-weight:600;padding:5px 10px;border-radius:7px;cursor:pointer;text-align:left;border:1px solid " + (on ? '#bf8a1e' : 'transparent') + ';background:' + (on ? '#f6f0db' : '#fff') + ';color:' + (on ? '#6b4f10' : '#3a414a') + ';',
  group: "display:block;width:100%;font-family:'Source Sans 3',sans-serif;font-size:10px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;padding:6px 10px 2px;border:none;background:#fff;color:#66707a;text-align:left;cursor:default;",
  tool: (on) => (on == null ? '' : '--lit:' + (on ? 1 : 0) + ';') + 'font-size:11px;font-weight:700;height:24px;padding:0 8px;display:flex;align-items:center;gap:3px;border-radius:6px;cursor:pointer;white-space:nowrap;border:1px solid ' + (on ? '#bf8a1e' : '#d7dbe0') + ';background:' + (on ? '#f6f0db' : '#fff') + ';color:' + (on ? '#7a5a12' : '#3a414a') + ';',
  tab: (on) => (on == null ? '' : '--lit:' + (on ? 1 : 0) + ';') + "font-family:'Source Sans 3',sans-serif;font-size:11px;font-weight:700;padding:4px 10px;border-radius:7px 7px 0 0;cursor:pointer;border:1px solid " + (on ? '#15212e' : '#d7dbe0') + ';border-bottom:none;background:' + (on ? '#15212e' : '#fff') + ';color:' + (on ? '#f0c860' : '#525a63') + ';',
  scene: (on) => (on == null ? '' : '--lit:' + (on ? 1 : 0) + ';') + "flex:1;font-family:'Source Sans 3',sans-serif;font-size:11.5px;font-weight:700;padding:5px 4px;border-radius:8px;cursor:pointer;white-space:nowrap;border:1px solid " + (on ? '#15212e' : '#d7dbe0') + ';background:' + (on ? '#15212e' : '#fff') + ';color:' + (on ? '#f0c860' : '#3a414a') + ';',
  dim: (on) => (on == null ? '' : '--lit:' + (on ? 1 : 0) + ';') + 'font-size:11px;font-weight:700;padding:3px 9px;border-radius:7px;cursor:pointer;border:1px solid ' + (on ? 'rgba(240,200,96,0.8)' : 'rgba(255,255,255,0.25)') + ';background:' + (on ? 'rgba(191,138,30,0.4)' : 'rgba(10,17,25,0.75)') + ';color:' + (on ? '#fff' : '#cfe0f2') + ';',
};

// A typed number box (docs/CONVENTIONS.md, "Typed number fields"): its text is never rewritten while it is typed.
// A number inside [min, max] is followed live; anything else ("1" on the way to "10", "-", "1.") waits. Enter (which
// blurs the box) or leaving it clamps to [min, max] and commits (any rounding is the setter's own, as before).
// `slot` is the app-state key holding the draft.
function typedBox(app, p, slot, draft, set) {
  return {
    onType: (e) => { const t = String(e.target.value).trim(), v = Number(t); app.setState({ [slot]: draft(e.target.value) }); if (t !== '' && isFinite(v) && v >= p.min && v <= p.max) { set(v); app.refresh(); } },
    onCommit: (e) => { if (app.state[slot] == null) return; let v = parseFloat(String(e.target.value).replace('−', '-'));
      if (isFinite(v)) set(Math.max(p.min, Math.min(p.max, v)));
      app.setState({ [slot]: null }); app.refresh(); } };
}

class Panel {
  constructor(app) { this.app = app; }
  // a setting in its box: to the field's step, or with up to three more decimals when that is its exact value (a typed 3.795° stays 3.795, not 4) (a preset's
  // 3.795 Hz shows as 3.795, not 3.8 beside a read-out of 3.79); a dragged value that is not exact stays at the step
  static boxText(v, dec) { for (let k = dec; k <= dec + 3; k++) { const p = Math.pow(10, k); if (Math.abs(Math.round(v * p) / p - v) <= 1e-9 * Math.max(1, Math.abs(v))) return Fmt.plain(v, k); } return Fmt.plain(v, dec); }
  get b() { return this.app.lab; }
  get ui() { return this.app.state; }
  all() { return { ...this.header(), ...this.nav(), ...this.adds(), ...this.picks(), ...this.card(), ...this.readouts(), ...this.canvas(), ...this.share(), ...this.info(), ...this.bugForm(), stop: (e) => e.stopPropagation() }; }

  header() { const app = this.app, st = this.ui, b = this.b, task = !!b.task;
    const row = (a) => "display:flex;align-items:center;gap:8px;width:100%;font-family:'Source Sans 3',sans-serif;font-size:12.5px;font-weight:600;color:#dbe6ef;background:" + (a ? 'rgba(191,138,30,0.36)' : 'transparent') + ';border:none;border-radius:7px;padding:8px 9px;cursor:pointer;text-align:left;';
    const side = (a) => "display:flex;align-items:center;gap:9px;width:100%;font-family:'Source Sans 3',sans-serif;font-size:13px;font-weight:600;color:#dbe6ef;background:" + (a ? 'rgba(191,138,30,0.36)' : 'rgba(255,255,255,0.05)') + ';border:1px solid ' + (a ? 'rgba(224,184,90,0.6)' : 'rgba(255,255,255,0.08)') + ';border-radius:8px;padding:9px 11px;cursor:pointer;text-align:left;';
    const dot = (a) => (a ? 'display:inline-block;width:7px;height:7px;border-radius:50%;background:#e0b85a;flex:none;' : 'display:inline-block;width:7px;height:7px;flex:none;');
    const mk = (icon, label, onClick, active) => ({ icon, label, onClick, rowStyle: row(active), sideStyle: side(active), dotStyle: dot(active) });
    const menuItems = [...(task ? [] : [mk('←', 'All sims', () => { try { window.open('../', '_blank', 'noopener'); } catch (e) {} })]), mk('ⓘ', 'Info', () => app.setState((x) => ({ showInfo: !x.showInfo, infoAt: 'top', menuOpen: false })), !!st.showInfo && st.infoAt !== 'example'),
      mk('✎', 'Worked example', () => app.setState({ showInfo: true, infoAt: 'example', menuOpen: false }), !!st.showInfo && st.infoAt === 'example'),
      ...(task ? [] : [mk('↗', 'Share link', () => app.setState({ showShare: true, menuOpen: false, shareCopied: false, shareHide: !b.values }))]), mk('🐞', 'Submit bug', () => app.setState({ showBug: true, menuOpen: false, bugText: '', bugEmail: '', bugResult: '', bugSending: false }))];
    const canValues = b.vis('values');
    return { big: app.big, menuItems, menuOpen: !!st.menuOpen, onToggleMenu: () => app.setState((x) => ({ menuOpen: !x.menuOpen })), onCloseMenu: () => app.setState({ menuOpen: false }), sceneNote: SCENES[b.scene].note,
      menuBtnStyle: 'display:flex;align-items:center;justify-content:center;width:32px;height:30px;font-size:16px;border-radius:8px;cursor:pointer;border:1px solid ' + (st.menuOpen ? 'rgba(224,184,90,0.7)' : 'rgba(255,255,255,0.28)') + ';background:' + (st.menuOpen ? 'rgba(191,138,30,0.32)' : 'rgba(255,255,255,0.08)') + ';color:#cfe0f2;',
      valuesLabel: !canValues ? 'Values hidden' : b.values ? 'Hide values' : 'Show values', valuesTitle: !canValues ? 'This task hides the numbers' : b.values ? 'Hide every computed number (the measuring tools stay), so students measure and predict first' : 'Show the numbers again',
      onToggleValues: app.run(() => { if (canValues) { if (b.hidden) b.hide(false); else { b.show.values = !b.show.values; b.peek.clear(); b.bump(); } } }),
      showRandom: !task, randomLabel: b.hidden ? 'Show solution' : 'Random problem', randomTitle: b.hidden ? 'Show the numbers for this problem' : 'A random set-up with the numbers hidden: measure and work them out', onRandom: app.run(() => { if (b.hidden) b.hide(false); else Panel.random(b); }) }; }
  // a random problem in the scene: realistic numbers, values hidden
  static random(b, rnd) { rnd = rnd || Math.random; const pk = (a) => a[Math.floor(rnd() * a.length)], s = Setup.clone(b.setup), k = b.kind;
    if (k === 'osc') s.osc.parts = [pk([{ id: 'o1', kind: 'spring', m: pk([0.3, 0.45, 0.6, 0.8, 1.2]), k: pk([8, 12, 15, 25, 40]), x0: pk([0.06, 0.08, 0.1, 0.12]), b: 0, F0: 0, fd: 1 }, { id: 'o1', kind: 'pendulum', L: pk([0.45, 0.6, 0.8, 1.3, 1.8]), m: 0.4, th0: pk([8, 10, 12]), b: 0 }])];
    else if (k === 'string') Object.assign(s.string, { L: 4, FT: pk([8, 12, 18, 25]), mu: pk([0.15, 0.2, 0.3, 0.45]), mu2: 0, damp: 0, left: { kind: 'sine', f: pk([2.5, 3, 3.5, 4.5]), A: 0.03, w: 0.3 }, right: { kind: 'absorb', A: 0.05, w: 0.3, delay: 0 }, start: { n: 0, A: 0.05 }, marker: 2 });
    else if (k === 'ripple') { const d = pk([0.08, 0.1, 0.12, 0.14]); Object.assign(s.ripple, { plane: false, barrier: null, f: pk([5, 6, 7.5, 8]), v: 0.3, sources: [{ id: 's1', x: 0.06, y: d / 2, phase: 0, on: true }, { id: 's2', x: 0.06, y: -d / 2, phase: pk([0, 0, 180]), on: true }], P: { x: pk([0.38, 0.44, 0.5]), y: pk([-0.15, -0.08, 0.06, 0.12, 0.17]) } }); }
    else if (k === 'tube') Object.assign(s.sound.tube, { L: pk([0.4, 0.55, 0.7, 0.9]), ends: pk(['oo', 'co', 'cc']), mode: 'standing', n: pk([1, 2, 3]) });
    else if (k === 'beats') Object.assign(s.sound.beats, { f1: 440, f2: pk([441.5, 442, 443.5, 445, 436]) });
    else Object.assign(s.sound.doppler, { f: pk([30, 40, 50]), vs: pk([60, 90, 140, 200]) });
    delete s.preset; b.use(s, true); b.presetKey = null; b.hide(true); b.bump(); }

  nav() { const app = this.app, b = this.b, P = b.preset, open = !!this.ui.presetsOpen, task = !!b.task, ch = Setup.diff(b.origin, b.setup);
    const items = []; for (const k of SCENE_KEYS) { items.push({ label: SCENES[k].label, title: '', style: UI.group, onClick: () => {} }); for (const p of PRESETS.filter((q) => q.scene === k)) items.push({ label: p.label, title: b.values ? p.note : ASK[p.key], style: UI.pick(p.key === b.presetKey), onClick: () => { b.load(p.key); app.setState({ presetsOpen: false }); app.refresh(); } }); }
    const kinds = b.scene === 'sound' && !b.locked('scene') ? [['tube', 'Tube', 'Sound in a tube: traveling, or standing waves in a pipe'], ['beats', 'Beats', 'Two close frequencies together'], ['doppler', 'Doppler', 'A moving source and its crests']].map(([k, l, t]) => ({ label: l, title: t, style: UI.chip(b.setup.sound.kind === k), onClick: app.run(() => b.setSoundKind(k)) })) : [];
    const note = task ? 'Your task: see the page around the bench.' : P && P.scene === b.scene ? (Panel.fits(P, b.setup) ? ASK[P.key] : 'Changed from the preset. Start over goes back to it.') : b.hidden ? 'Measure what you need, work the answer out, then press Show solution.' : '';
    return { showNav: !task, inTask: task, sceneTabs: SCENE_KEYS.map((k) => ({ label: SCENES[k].label, title: SCENES[k].note, style: UI.scene(b.scene === k), onClick: app.run(() => b.setScene(k)) })),
      presetName: task ? 'Task' : b.hidden && !P ? 'Random problem' : P && P.scene === b.scene ? P.label + (ch.count ? ' (changed)' : '') : 'Your own set-up', presetsOpen: open, presetItems: items, onTogglePresets: () => app.setState((x) => ({ presetsOpen: !x.presetsOpen, menuOpen: false })), onClosePresets: () => app.setState({ presetsOpen: false }),
      presetBtnStyle: "display:flex;align-items:center;gap:8px;width:100%;box-sizing:border-box;font-family:'Source Sans 3',sans-serif;font-size:13px;font-weight:700;padding:5px 10px;border-radius:9px;cursor:pointer;text-align:left;border:1px solid " + (open ? '#bf8a1e' : '#d3d8dd') + ';background:' + (open ? '#f6f0db' : '#fff') + ';color:#3a414a;',
      presetNote: note, presetNoteFull: note, onStartOver: app.run(() => b.restart()), startOverTitle: task ? 'Back to how this task started' : 'Back to how this set-up started', hasKindChips: kinds.length > 0, kindChips: kinds }; }

  // does what a preset asks still make sense? (its numbers may change: that is what the bench is for; its parts and kinds may not)
  static fits(P, s) { const q = presetSetup(P), ids = (x) => x.osc.parts.map((p) => p.id + p.kind).join(); if (q.scene !== s.scene) return false;
    if (s.scene === 'osc') return ids(q) === ids(s); if (s.scene === 'string') return q.string.left.kind === s.string.left.kind && q.string.right.kind === s.string.right.kind && q.string.start.n > 0 === s.string.start.n > 0 && q.string.mu2 > 0 === s.string.mu2 > 0;
    if (s.scene === 'ripple') { const f = (r) => [r.plane, r.barrier && r.barrier.n, r.sources.filter((x) => x.on).map((x) => x.phase).join(), !!r.arc].join('|'); return f(q.ripple) === f(s.ripple); }
    const k = q.sound.kind; if (k !== s.sound.kind) return false; if (k === 'tube') return q.sound.tube.mode === s.sound.tube.mode && (P.key === 'closedpipe' || q.sound.tube.ends === s.sound.tube.ends); if (k === 'doppler') return q.sound.doppler.vs > 343 === s.sound.doppler.vs > 343; return true; }

  // what can be picked: always there with two or three oscillators; otherwise only when nothing is picked (a click on empty space)
  picks() { const app = this.app, b = this.b, s = b.setup, has = !!(b.sel && b.group(b.sel)), n = (p) => (p.kind === 'pendulum' ? 'Pendulum ' : p.kind === 'hang' ? 'Hanging spring ' : 'Spring ') + (s.osc.parts.indexOf(p) + 1);
    let list = s.scene === 'osc' ? (s.osc.parts.length > 1 || !has ? s.osc.parts.map((p) => [p.id, n(p)]) : []) : has || (s.scene === 'ripple' && b.sel === 'screen') ? [] : s.scene === 'string' ? [['string', 'The string'], ['left', 'Left end'], ['right', 'Right end']] : s.scene === 'ripple' ? [['tank', 'The tank'], ['P', 'P'], ...(s.ripple.plane ? [] : s.ripple.sources.map((q, i) => [q.id, 'S' + '₁₂₃₄'[i]]))] : [[s.sound.kind, 'Its settings']];
    return { hasPick: list.length > 0, pickHead: has ? 'Settings of' : 'Change', pickChips: list.map(([id, label]) => ({ label, title: 'Show its settings and numbers here (or click it in the picture)', style: UI.chip(b.sel === id), onClick: app.run(() => b.select(id)) })) }; }

  adds() { const app = this.app, b = this.b, names = { spring: '+ Spring', hang: '+ Hanging spring', pendulum: '+ Pendulum', source: '+ Source' }, tips = { spring: 'A mass on a horizontal spring', hang: 'A mass hanging from a spring', pendulum: 'A simple pendulum', source: 'Another point source (up to four)' };
    const kinds = (b.scene === 'osc' ? ['spring', 'hang', 'pendulum'] : b.scene === 'ripple' && !b.setup.ripple.plane ? ['source'] : []).filter((k) => b.canAdd(k));
    const env = b.scene === 'osc' && !b.locked('gravity') ? PLANETS.map(([k, n, g]) => ({ label: n, title: n + ': g = ' + g + ' m/s²', style: UI.chip(Math.abs(b.setup.osc.g - g) < 1e-9), onClick: app.run(() => b.setGravity(g)) })) : [];
    return { hasAdd: kinds.length > 0 || env.length > 0, addChips: kinds.map((k) => ({ label: names[k], title: tips[k], style: UI.chip(), onClick: app.run(() => b.add(k)) })), envChips: env, hasEnv: env.length > 0 }; }

  // a pipe closed at one end sounds only odd harmonics: its control counts 1, 3, 5, as the notes do (the set-up still stores 1, 2, 3)
  static oddOnly(g, f, o) { return g.group === 'tube' && f.key === 'n' && o.ends === 'co'; }

  // ---- the picked part ----
  card() { const app = this.app, b = this.b, id = b.sel, g = id ? b.group(id) : null, d = this.ui.draft, none = { hasCard: false, cardTitle: '', cardChips: [], hasCardChips: false, fields: [], fixedFields: [], canRemove: false, onRemove: () => {}, cardDotStyle: '' };
    if (!g) return none; const s = b.setup, o = g.obj, chips = [], chip = (label, on, fn, title, word) => { if (word && b.locked(word) && !b.own(id)) return; chips.push({ label, title: title || '', style: UI.chip(on), onClick: app.run(fn) }); };
    let title = '', col = '#bf8a1e', keys = (FIELDS[g.group] || []).map((f) => f.key);
    if (s.scene === 'osc') { const i = s.osc.parts.indexOf(o) + 1; title = (o.kind === 'pendulum' ? 'Pendulum ' : o.kind === 'hang' ? 'Hanging spring ' : 'Spring ') + i; col = o.kind === 'pendulum' ? '#c0574f' : '#5f86b0';
      const os = b.world.get(id), bc = o.kind === 'pendulum' ? 2 * o.m * Math.sqrt(s.osc.g / o.L) : 2 * Math.sqrt(o.k * o.m);
      if (b.canEdit(id, 'b')) for (const [n, f] of [['No damping', 0], ['Light', 0.15], ['Critical', 1], ['Heavy', 2.5]]) chip(n, Math.abs(o.b - f * bc) < 1e-6 * bc + 1e-12, () => b.setField(id, 'b', Math.min(f * bc, Setup.field(g.group, 'b').max)), n === 'Critical' ? 'b = 2√(km): back to the middle fastest without passing it' : '', 'damping');
      if (o.kind !== 'pendulum' && b.canEdit(id, 'F0')) chip(o.F0 > 0 ? '✓ Driven' : 'Drive it', o.F0 > 0, () => b.setField(id, 'F0', o.F0 > 0 ? 0 : 0.5), 'Push on it with F₀ cos(2πf_d t)', 'drive');
      if (o.kind !== 'pendulum' && !(o.F0 > 0)) keys = keys.filter((k) => k !== 'F0' && k !== 'fd'); }
    else if (s.scene === 'string') { if (id === 'string') { title = 'The string'; col = '#7fd6ff'; chip(s.string.mu2 > 0 ? '✓ Joined to a 2nd string' : 'Join a 2nd string', s.string.mu2 > 0, () => b.setField('string', 'mu2', s.string.mu2 > 0 ? 0 : Math.min(2, s.string.mu * 4)), 'A second string of a different mass per length joined half way', 'density');
        if (!(s.string.mu2 > 0)) keys = keys.filter((k) => k !== 'mu2');
        for (const n of [0, 1, 2, 3, 4]) chip(n ? 'Start in n = ' + n : 'Start flat', s.string.start.n === n, () => b.set('string', 'start', { n, A: s.string.start.A }), n ? 'Let go from the shape of the ' + Fmt.ord(n) + ' standing wave' : 'Start with the string straight', 'amplitude'); }
      else if (id === 'left') { title = 'Left end'; col = '#e0c98a'; for (const [k, n, t] of [['hand', 'Your hand', 'Drag the hand up and down'], ['sine', 'Oscillator', 'A steady sine wave of frequency f'], ['pulse', 'Pulse', 'One bump at t = 0'], ['fixed', 'Fixed', 'Clamped']]) chip(n, o.kind === k, () => b.set('left', 'kind', k), t, 'ends');
        keys = o.kind === 'sine' ? ['f', 'A'] : o.kind === 'pulse' ? ['A', 'w'] : []; }
      else if (id === 'right') { title = 'Right end'; col = '#e0c98a'; for (const [k, n, t] of [['fixed', 'Fixed', 'Clamped: reflects upside down'], ['free', 'Free', 'A ring on a smooth pole: reflects the right way up'], ['absorb', 'Absorbing', 'As if the string went on for ever: nothing comes back'], ['pulse', 'Pulse', 'Sends its own pulse']]) chip(n, o.kind === k, () => b.set('right', 'kind', k), t, 'ends');
        keys = o.kind === 'pulse' ? ['A', 'w', 'delay'] : []; }
      else { title = 'The pink dot'; col = Renderer.C.marker; keys = []; } }
    else if (s.scene === 'ripple') { if (id === 'tank') { title = 'The tank'; col = '#5bd0e0'; const R = s.ripple;
        chip('Point sources', !R.plane, () => b.set('tank', 'plane', false), 'Sources that bob up and down', 'barrier'); chip('Plane wave', R.plane, () => b.edit((t) => { t.ripple.plane = true; if (!t.ripple.barrier) t.ripple.barrier = { x: 0.16, w: 0.012, d: 0.12, n: 2 }; }), 'A straight wave coming in from the left', 'barrier');
        if (R.plane) for (const [n, nm] of [[0, 'No barrier'], [1, 'One slit'], [2, 'Two slits']]) chip(nm, n === 0 ? !R.barrier : R.barrier && R.barrier.n === n, () => b.edit((t) => { t.ripple.barrier = n === 0 ? null : { ...(t.ripple.barrier || { x: 0.16, w: n === 1 ? 0.03 : 0.012, d: 0.12 }), n }; }), '', 'barrier');
        for (const [k, nm, tt] of [['none', 'No screen', ''], ['flat', 'Flat screen', 'A straight line across the tank: its graph shows how much the water moves along it'], ['arc', 'Semicircle', 'A screen all round the sources, from −90° to +90°: every bright fringe lands on it']]) chip(nm, (k === 'arc') === !!R.arc && (k === 'none') === (!R.arc && R.screen == null), () => b.setScreen(k), tt, 'screen');
        chip(R.decay ? '✓ Spreading' : 'Spreading', R.decay, () => b.set('tank', 'decay', !R.decay), 'Real waves get smaller as they spread out (amplitude ∝ 1/√r)');
        chip(R.snap ? '✓ Snap P' : 'Snap P', R.snap, () => b.set('tank', 'snap', !R.snap), 'Dragging P near a bright or dark line puts it exactly on the line'); }
      else if (id === 'P') { title = 'Detector P'; col = '#ffffff'; }
      else if (id === 'barrier') { title = 'The barrier'; col = '#5a6b7c'; if (o.n === 1) keys = keys.filter((k) => k !== 'd'); }
      else { const i = s.ripple.sources.indexOf(o) + 1; title = 'Source S' + '₁₂₃₄'[i - 1]; col = '#ffd66b'; chip(o.on ? '✓ On' : 'Off', o.on, () => b.set(id, 'on', !o.on), 'Switch this source on or off', 'sources');
        chip('In phase', Math.abs(o.phase) < 1e-9, () => b.setField(id, 'phase', 0), 'Starts each cycle with the others', 'phase'); chip('Out of phase', Math.abs(Math.abs(o.phase) - 180) < 1e-9, () => b.setField(id, 'phase', 180), 'Half a cycle behind', 'phase'); } }
    else { const k = s.sound.kind; if (k === 'tube') { title = 'The tube'; col = '#9fb3c6'; chip('Standing wave', o.mode === 'standing', () => b.set('tube', 'mode', 'standing'), 'A pipe sounding one of its harmonics', 'ends'); chip('Traveling', o.mode === 'travel', () => b.set('tube', 'mode', 'travel'), 'A speaker sends sound down the tube', 'ends');
        if (o.mode === 'standing') for (const [e, n] of [['oo', 'Open both ends'], ['co', 'Closed at one end'], ['cc', 'Closed both ends']]) chip(n, o.ends === e, () => b.set('tube', 'ends', e), '', 'ends'); keys = o.mode === 'standing' ? ['L', 'n'] : ['L', 'f']; }
      else if (k === 'beats') { title = 'Two tuning forks'; col = '#9aa8ff'; } else { title = 'The moving source'; col = '#ffd66b'; } }
    if (s.scene === 'ripple' && id === 'screen') { title = s.ripple.arc ? 'Semicircular screen' : 'Flat screen'; col = '#e8eef4'; }
    const fields = keys.map((key) => Setup.field(g.group, key)).filter((f) => f && b.canEdit(id, f.key) && (b.own(id) || !b.locks.has(f.lock))).map((f) => { if (g.group === 'arc' && f.key === 'R') f = { ...f, min: Math.round(Setup.arcMin(s.ripple) * f.k * 10) / 10 }; const odd = Panel.oddOnly(g, f, o); if (odd) f = { ...f, max: 2 * f.max - 1, step: 2 }; const v = odd ? 2 * o.n - 1 : clamp(o[f.key] * f.k, f.min, f.max), dec = f.step >= 1 ? 0 : f.step >= 0.1 ? 1 : f.step >= 0.01 ? 2 : 3, label = odd ? 'Harmonic (odd)' : f.label, put = (x) => b.setField(id, f.key, odd ? Math.round((x + 1) / 2) : x / f.k);
      return { label, aria: A11y.name(/^[xy]$/.test(f.key) ? 'Position ' + f.key : label, f.unit), tex: f.tex, unit: f.unit, min: f.min, max: f.max, step: f.step, value: String(v), text: d && d.id === id && d.key === f.key ? d.text : Panel.boxText(v, dec),
        onSlide: (e) => { put(parseFloat(e.target.value)); app.refresh(); }, ...typedBox(app, f, 'draft', (text) => ({ id, key: f.key, text }), put) }; });
    // the tank: the source (or slit) spacing d as one number (the sources move apart about their middle)
    if (s.scene === 'ripple' && id === 'tank' && b.spacing != null && !b.locked('spacing') && !b.locked('sources')) { const f = FIELDS.spacing[0], v = clamp(b.spacing * f.k, f.min, f.max);
      fields.push({ label: s.ripple.plane ? 'Slit spacing' : f.label, aria: A11y.name(s.ripple.plane ? 'Slit spacing' : f.label, f.unit), tex: f.tex, unit: f.unit, min: f.min, max: f.max, step: f.step, value: String(v), text: d && d.id === 'tank' && d.key === 'd' ? d.text : Fmt.plain(v, 2),
        onSlide: (e) => { b.setSpacing(parseFloat(e.target.value) / f.k); app.refresh(); }, ...typedBox(app, f, 'draft', (text) => ({ id: 'tank', key: 'd', text }), (v) => b.setSpacing(v / f.k)) }); }
    // a setting the task fixes is shown as plain text (docs/BENCH-TASKS.md), or ••• when the task hides that kind of number
    const fixedFields = keys.map((key) => Setup.field(g.group, key)).filter((f) => f && !(b.canEdit(id, f.key) && (b.own(id) || !b.locks.has(f.lock)))).map((f) => { const v = Panel.oddOnly(g, f, o) ? 2 * o.n - 1 : clamp(o[f.key] * f.k, f.min, f.max), dec = f.step >= 1 ? 0 : f.step >= 0.1 ? 1 : f.step >= 0.01 ? 2 : 3;
      return { label: f.label || '', tex: f.tex, text: b.hideKeys.has(f.lock) ? '•••' : Panel.boxText(v, dec) + (f.unit ? (f.unit === '°' ? '' : ' ') + f.unit : ''), title: 'Fixed for this task' }; });
    if (s.scene === 'ripple' && id === 'tank' && b.spacing != null && (b.locked('spacing') || b.locked('sources'))) { const f = FIELDS.spacing[0]; fixedFields.push({ label: s.ripple.plane ? 'Slit spacing' : f.label, tex: f.tex, text: b.hideKeys.has('spacing') ? '•••' : Fmt.plain(clamp(b.spacing * f.k, f.min, f.max), 2) + ' ' + f.unit, title: 'Fixed for this task' }); }
    return { hasCard: true, cardTitle: title, cardChips: chips, hasCardChips: chips.length > 0, fields, fixedFields, canRemove: b.canRemove(id), onRemove: app.run(() => b.remove(id)), cardDotStyle: 'display:inline-block;width:10px;height:10px;border-radius:3px;flex:none;background:' + col + ';border:1px solid rgba(0,0,0,0.2);' }; }

  // ---- the numbers: rows of { tex, val, what, col }; a hidden one reads ••• and shows when clicked ----
  rows() { const b = this.b, s = b.setup, w = b.world, rows = []; let head = 'Numbers', note = '', ncol = '#66707a', full = '';
    const R = (tex, word, text, what, col) => rows.push({ tex, word, text, what, col: A11y.ink(col || '#3a414a') });
    if (s.scene === 'osc') { const o = w.get(b.sel) || w.list[0], q = o.at(w.t), p = o.p; head = (o.kind === 'pendulum' ? 'Pendulum ' : o.kind === 'hang' ? 'Hanging spring ' : 'Spring ') + (w.list.indexOf(o) + 1);
      if (o.kind === 'pendulum') { R('T_0', 'period', Fmt.time(o.T0), 'the small-angle period, T₀ = 2π√(L/g)'); R('T', 'period', Fmt.time(o.T), 'the true period at this angle (longer than T₀)'); R('f', 'frequency', Fmt.hz(1 / o.T), 'how many swings each second, f = 1/T'); }
      else { R('\\omega', 'frequency', Fmt.q(o.w0, 'rad/s'), 'angular frequency (undamped), ω = √(k/m) = 2πf'); R('T', 'period', Fmt.time(o.T0), 'the period (undamped), T = 2π√(m/k)'); R('f', 'frequency', Fmt.hz(1 / o.T0), 'how many cycles each second, f = 1/T'); }
      if (o.kind === 'hang') R('\\Delta y_0 = mg/k', 'period', Fmt.cm(o.d0), 'how far the spring is stretched when the block hangs at rest: the middle of the swing');
      if (!o.driven && (o.regime === 'undamped' || o.regime === 'under') && b.vis('phasor')) { const ph = o.phase(w.t); if (ph != null) R('\\omega t + \\phi_0', 'phase', Fmt.fix(((ph % TAU) + TAU) % TAU, 2) + ' rad', 'the angle inside the cosine now, counted from 0 again after each full turn'); }
      R(o.kind === 'pendulum' ? 's' : 'x', 'position', Fmt.cm(q.x), o.kind === 'pendulum' ? 'how far along the arc from the bottom' : 'displacement from the middle'); R('v', 'speed', Fmt.q(q.v * 100, 'cm/s'), 'velocity now'); R('K', 'energy', Fmt.J(q.K), 'kinetic energy, ½mv²', Renderer.C.K);
      if (o.kind === 'spring') R('U_s', 'energy', Fmt.J(q.Us), 'spring potential energy, ½kx²', '#3f8f56'); else if (o.kind === 'hang') R('U_s + U_g', 'energy', Fmt.J(q.U), 'spring and gravity together, counted from the equilibrium: ½kx² (the spring’s own ½k·stretch² is ' + Fmt.J(q.Us) + ')', '#3f8f56'); else R('U_g', 'energy', Fmt.J(q.Ug), 'gravitational potential energy, mgL(1 − cos θ)', '#7a55b8'); R('E', 'energy', Fmt.J(q.E), 'total mechanical energy' + (o.kind === 'hang' ? ' (U from the equilibrium)' : ''));
      if (p.b > 0) { R('b_c', 'damping', Fmt.q(o.kind === 'pendulum' ? 2 * p.m * o.w0 : o.bc, 'kg/s'), o.kind === 'pendulum' ? 'critical damping, 2m√(g/L)' : 'critical damping, 2√(km)'); }
      if (o.driven) { R('f_0', 'frequency', Fmt.hz(o.w0 / TAU), 'natural frequency, ω₀/2π'); R('A_{\\text{steady}}', 'amplitude', Fmt.cm(o.Ap), 'the swing once the start-up has died away'); }
      note = { undamped: 'no damping', under: 'under-damped', critical: 'critically damped', over: 'over-damped' }[o.regime] + (o.driven ? ', driven' : ''); if (o.kind === 'pendulum' && !(p.b > 0)) { note = 'T₀: small swings · s: along the arc'; full = 'T₀ is the period for small swings, T the true period at this angle; s is the distance along the arc from the bottom. No damping.'; } }
    else if (s.scene === 'string') { const S = s.string, pat = w.pattern(); head = 'The string';
      R('v = \\sqrt{F_T/\\mu}', 'speed', Fmt.q(w.v1, 'm/s'), 'wave speed: tension over mass per length (μ is the string’s mass per meter)'); if (w.junction != null) { R('v_2', 'speed', Fmt.q(w.v2, 'm/s'), 'wave speed on the second string'); R('r', 'reflection', Fmt.sig(w.junctionRT.R, 3), 'the reflected pulse’s height as a fraction of the incoming one (negative: upside down)'); }
      if (S.left.kind === 'sine') { R('f', 'frequency', Fmt.hz(S.left.f), 'the oscillator’s frequency'); R('T = 1/f', 'period', Fmt.time(1 / S.left.f), 'the time for one cycle'); R('\\lambda = v/f', 'wavelength', Fmt.len(w.v1 / S.left.f), 'wavelength: how far the wave goes in one period'); }
      const h = w.harmonics(3); if (h.length) R('f_1', 'harmonic', Fmt.hz(h[0].f), S.right.kind === 'free' ? 'lowest standing wave, v/4L (fixed–free: odd harmonics only)' : 'lowest standing wave, v/2L'); if (h.length > 1) R('f_' + h[1].n, 'harmonic', Fmt.hz(h[1].f), 'the next one up');
      R('y\\text{ (pink dot)}', 'position', Fmt.cm(w.yAt(S.marker)), 'the pink dot’s height now (x = ' + Fmt.sig(S.marker, 3) + ' m)', '#c0405f');
      note = pat.standing && !b.hides('harmonic') ? 'standing wave, n = ' + pat.n : S.right.kind === 'absorb' ? 'far end lets waves out' : ''; }
    else if (s.scene === 'ripple') { const P = s.ripple.P, q = w.paths(P.x, P.y); head = 'Detector P';
      R('\\lambda = v/f', 'wavelength', Fmt.cm(w.lambda), 'wavelength of the water waves'); if (w.pair) R('d', 'spacing', Fmt.cm(w.d), w.src.length >= 2 ? 'distance between S₁ and S₂' : 'distance between the slits');
      if (q) { R('r_1', 'pathdiff', Fmt.cm(q.r1), 'S₁ → P', Renderer.C.s1.replace('#5bd0e0', '#1f8a9a')); R('r_2', 'pathdiff', Fmt.cm(q.r2), 'S₂ → P', '#4d5fc0'); R('\\Delta r = r_2 - r_1', 'pathdiff', Fmt.cm(q.dr), 'path difference'); R('\\Delta r/\\lambda', 'pathdiff', Fmt.sig(q.dr / w.lambda, 3), 'path difference in wavelengths');
        if (Math.abs(q.dphi) > 1e-9) R('\\Delta\\phi', 'phase', Fmt.deg(q.dphi * 360), 'how far S₂ lags S₁, in degrees');
        note = b.hides('type') ? '' : q.type === 'constructive' && Panel.missingAt(w, P) ? 'a missing bright line' : { constructive: 'constructive: bright', destructive: 'destructive: dark' + (q.nodal ? ' (' + Fmt.ord(q.nodal) + ' nodal line)' : ''), between: 'in between' }[q.type]; ncol = q.type === 'constructive' && Panel.missingAt(w, P) ? '#8a6310' : q.type === 'constructive' ? '#1c7d3e' : q.type === 'destructive' ? '#b23a4e' : '#8a6310';
        full = Math.abs(q.dphi) > 1e-9 ? 'With the sources out of phase, bright where Δr/λ is half-integer, dark where it is whole.' : 'Sources in phase: bright where Δr = mλ, dark where Δr = (m + ½)λ.'; }
      if (w.arc && w.pair) { const F = w.fringes(), th = s.ripple.arc.th * Math.PI / 180, near = F.length ? F.reduce((x, f) => (Math.abs(f.theta - th) < Math.abs(x.theta - th) ? f : x)) : null;
        R('d/\\lambda', 'count', Fmt.fix(w.d / w.lambda, 2), 'source spacing in wavelengths'); if (Math.abs(w.dPhi) < 1e-9) R('m_{\\max}', 'count', String(w.mMax), 'the largest whole number not above d/λ: mλ = d sin θ and sin θ ≤ 1'); R('N_{\\text{bright}}', 'count', String(F.length), 'bright fringes on the semicircle' + (Math.abs(w.dPhi) < 1e-9 ? ': 2 m_max + 1' : ''));
        R('\\theta_P', 'angle', Fmt.deg(s.ripple.arc.th, 1), 'P’s angle on the screen, from straight ahead');
        if (near) { R('\\theta_{' + near.m + '}', 'angle', Fmt.deg(near.theta * 180 / Math.PI, 1), 'the ' + (near.m === 0 ? 'central' : 'm = ' + near.m) + ' bright fringe nearest P: where the water really moves most on this screen'); R('\\sin^{-1}(m\\lambda/d)', 'angle', near.formula == null ? '–' : Fmt.deg(near.formula * 180 / Math.PI, 1), 'the far-away formula for the same fringe (the screen\u2019s angle approaches it as R grows)'); } }
      const sa = Panel.slitAt(w, P); if (w.single) { R('a', 'spacing', Fmt.cm(w.a), 'width of the slit'); R('a/\\lambda', 'spacing', Fmt.sig(w.a / w.lambda, 3), 'slit width in wavelengths'); }
      if (sa) { R('\\theta', 'angle', Fmt.deg(sa.theta * 180 / Math.PI, 1), 'angle of P from straight through the slit'); R('a\\sin\\theta', 'pathdiff', Fmt.cm(sa.aSinTheta), 'the path difference between the two edges of the slit, seen from far off'); R('(a\\sin\\theta)/\\lambda', 'pathdiff', Fmt.sig(sa.ratio, 3), 'dark when it is a whole number other than 0');
        note = b.hides('type') ? '' : { dark: 'dark (' + Fmt.ord(Math.abs(sa.m)) + ' minimum)', central: 'central bright band', side: 'a fainter side band' }[sa.verdict]; ncol = sa.verdict === 'dark' ? '#b23a4e' : sa.verdict === 'central' ? '#1c7d3e' : '#8a6310'; full = 'One slit, far off: dark where a sin θ = mλ (m = ±1, ±2, …).'; }
      R('A_P', b.hideKeys.has('type') ? 'type' : 'amplitude', Fmt.mm(w.amplitude(P.x, P.y) / 1000), 'how far the water at P moves up and down'); }
    else { const k = s.sound.kind; if (k === 'tube') { head = 'The tube'; if (w.mode === 'standing') { R('f_' + w.h, 'frequency', Fmt.hz(w.f), (w.ends === 'co' ? 'f = nv/4L, n odd' : 'f = nv/2L') + ' with v = 343 m/s'); R('\\lambda = v/f', 'wavelength', Fmt.len(w.lambda), 'wavelength'); const h = w.harmonics(3); R('f_' + h[0].n + ', f_' + h[1].n + ', f_' + h[2].n, 'harmonic', h.map((x) => Fmt.sig(x.f, 3)).join(', ') + ' Hz', 'the first three this pipe can sound'); }
        else { R('f', 'frequency', Fmt.hz(w.f), 'the speaker'); R('\\lambda = v/f', 'wavelength', Fmt.len(w.lambda), 'wavelength, v = 343 m/s'); }
        R('\\Delta p_{\\max}', 'pressure', Fmt.q(w.pAmp, 'Pa'), 'pressure amplitude for air moving 10 µm (B k s_max)'); note = w.mode === 'standing' ? Fmt.ord(w.h) + ' harmonic' : 'traveling'; }
      else if (k === 'beats') { head = 'Beats'; R('f_{\\text{beat}} = |f_1 - f_2|', 'beat', Fmt.hz(w.fBeat), 'loud moments each second'); R('T_{\\text{beat}}', 'beat', w.fBeat > 0 ? Fmt.time(1 / w.fBeat) : '–', 'time from one loud moment to the next'); R('f_{\\text{avg}}', 'frequency', Fmt.hz(w.f, 4), 'the pitch you hear: the average'); }
      else { head = 'Doppler'; const D = SoundSim.DOP; R('f\'_A', 'heard', w.predicted(D.xa) == null ? '–' : Fmt.hz(w.predicted(D.xa)), 'ahead, while it comes: f v/(v − v_s)', '#1f6fa0'); R('f\'_B', 'heard', w.predicted(D.xb) == null ? '–' : Fmt.hz(w.predicted(D.xb)), 'behind: f v/(v + v_s)', '#b0602e');
        const ha = w.heard(D.xa), hb = w.heard(D.xb); R('f_{A,\\text{counted}}', 'heard', ha == null ? 'press Run' : Fmt.hz(ha), 'counted from the crests reaching A'); R('f_{B,\\text{counted}}', 'heard', hb == null ? 'press Run' : Fmt.hz(hb), 'counted from the crests reaching B'); R('v_s/v', 'speed', Fmt.sig(w.mach, 3), 'the Mach number'); note = w.mach >= 1 ? 'faster than sound' : ''; } }
    return { rows, head, note, ncol, full }; }
  readouts() { const app = this.app, b = this.b, r = this.rows(), on = b.vis('readouts');
    const readRows = r.rows.map((x) => { const hid = b.hides(x.word); return { tex: x.tex, val: hid ? Fmt.HIDE : x.text, what: hid ? 'Hidden: work it out, or click to show this one' : x.what, col: x.col, valStyle: "font-family:'JetBrains Mono',monospace;font-size:11.5px;font-weight:700;text-align:right;white-space:nowrap;cursor:" + (hid ? 'pointer' : 'help') + ';color:' + (hid ? '#66707a' : '#2a3038') + ';', ...(hid && b.vis(x.word) && b.vis('values') ? { role: 'button', tab: '0', aria: 'Hidden. Show ' + A11y.tex(x.tex) } : {}),
      onPeek: () => { if (hid && b.vis(x.word) && b.vis('values')) { b.peek.add(x.word); b.bump(); app.refresh(); } } }; });
    const far = b.scene === 'ripple' && b.world.pair ? this.far() : null;
    const q = b.scene === 'ripple' ? b.world.paths(b.setup.ripple.P.x, b.setup.ripple.P.y) : null, sa = b.scene === 'ripple' ? Panel.slitAt(b.world, b.setup.ripple.P) : null, showBadge = (!!q || !!sa) && b.values && !b.hides('type');
    const miss = b.scene === 'ripple' && q && q.type === 'constructive' && Panel.missingAt(b.world, b.setup.ripple.P);
    const badge = showBadge && miss ? ['Bright line, but missing', '#8a6310'] : showBadge && sa ? { dark: ['Dark (' + Fmt.ord(Math.abs(sa.m || 1)) + ' minimum)', '#b23a4e'], central: ['Central bright band', '#1c7d3e'], side: ['Side band (fainter)', '#8a6310'] }[sa.verdict] : showBadge ? { constructive: ['Constructive — bright', '#1c7d3e'], destructive: ['Destructive — dark' + (q.nodal ? ' (' + Fmt.ord(q.nodal) + ' nodal line)' : ''), '#b23a4e'], between: ['In between', '#8a6310'] }[q.type] : ['', '#fff'];
    return { hasBadge: showBadge, badgeText: badge[0], badgeRule: miss ? 'Δr = mλ here, but each slit on its own is dark in this direction' : sa ? 'dark where (a sin θ)/λ is a whole number, not 0' : q && Math.abs(q.dphi) > 1e-9 ? 'sources out of step: bright where Δr/λ + Δφ/360° is whole' : 'bright if Δr/λ is whole, dark if it is half-way', badgeStyle: "font-family:'Source Sans 3',sans-serif;font-size:12px;font-weight:700;color:#fff;background:" + badge[1] + ';border-radius:7px;padding:3px 10px;white-space:nowrap;', readRows, readHead: r.head, readNote: b.values ? r.note : '', readNoteFull: r.full || r.note, readNoteColor: r.ncol, readGrid: 'display:grid;grid-template-columns:' + (readRows.length > 6 && !readRows.some((x) => x.tex.length > 13) ? 'auto 1fr auto 1fr' : 'auto 1fr') + ';column-gap:10px;row-gap:1px;align-items:center;', showReadouts: on && readRows.length > 0,
      hasFar: !!far, farOpen: !!b.show.far, farLabel: (b.show.far ? '− ' : '+ ') + 'Far-field approximation (advanced)', onToggleFar: app.run(() => b.toggleShow('far')), farRows: far ? far.rows : [], farNote: far ? far.note : '' }; }
  // two wide slits: a point on a bright line d sin θ = mλ that falls on one slit's dark direction (it stays dark)
  static missingAt(w, P) { return !!(w.bar && w.bar.n === 2 && P.x > w.bar.x + 0.005 && w.envelope(Math.atan2(P.y, P.x - w.bar.x)) < 0.05); }
  // one slit, a point beyond the barrier: θ, a sin θ and the verdict (null otherwise)
  static slitAt(w, P) { return w.single && P.x > w.bar.x + 0.005 ? w.slitAngle(P.x, P.y) : null; }
  // the old two-source sim's fold: θ, d sin θ and λL/d, and how far off they are this close in
  far() { const b = this.b, w = b.world, P = b.setup.ripple.P, pp = w.pair, M = { x: (pp[0].x + pp[1].x) / 2, y: (pp[0].y + pp[1].y) / 2 }, q = w.paths(P.x, P.y), x = P.x - M.x, y = P.y - M.y, th = Math.atan2(y, x), dsin = w.d * Math.abs(Math.sin(th)), Ls = (b.setup.ripple.screen != null ? b.setup.ripple.screen : P.x) - M.x;
    const hid = b.hides('pathdiff'), err = Math.abs(q.dr) > 1e-9 ? Math.abs(dsin - Math.abs(q.dr)) / Math.abs(q.dr) * 100 : 0, v = (t) => (hid ? Fmt.HIDE : t);
    return { rows: [{ tex: '\\theta', val: v(Fmt.deg(th * 180 / Math.PI, 1)), what: 'angle to P from the middle of the sources' }, { tex: 'd\\sin\\theta', val: v(Fmt.cm(dsin)), what: 'the parallel-ray estimate of Δr' }, { tex: '\\Delta y \\approx \\lambda L/d', val: v(Fmt.cm(w.lambda * Ls / w.d)), what: 'fringe spacing on a screen L = ' + Fmt.cm(Ls) + ' away' }],
      note: 'Assumes P is far away compared with d. Here L/d = ' + Fmt.sig(Ls / w.d, 2) + ', so d sin θ differs from the exact Δr by ' + (hid ? '…' : Fmt.sig(err, 2) + '%') + '.' }; }

  // the picture in words, for a screen reader (07-a11y.js): the preset and the picked part's settings
  scene() { const b = this.b, n = this.nav(), c = this.card(), sc = SCENES[b.setup.scene], f = c.hasCard ? [...c.fields, ...c.fixedFields] : [];
    return A11y.words([n.presetName, sc.label, c.hasCard ? 'Selected: ' + c.cardTitle + (f.length ? ', ' + A11y.list(f) : '') : ''].filter(Boolean).join('. ') + '.'); }

  canvas() { const app = this.app, b = this.b, sp = b.speed, gt = Graphs.tabs(b), st = this.ui, sw = b.watch;
    const spLabel = sp >= 0.25 ? (sp === 1 ? '1×' : sp === 0.5 ? '½×' : '¼×') : sp === 0.1 ? '1/10' : '1/' + Math.round(1 / sp), canTime = !b.locked('run');
    const one = b.scene === 'ripple' && b.world.single, layers = (Lab.LAYERS[b.kind] || []).filter(([k]) => b.vis(k) && !(one && (k === 'antinodal' || k === 'paths'))).map(([k, l, t]) => (one && k === 'nodal' ? [k, 'Minima', 'The dark directions of one slit, a sin θ = mλ (the far pattern)'] : [k, l, t])).map(([k, l, t]) => ({ label: l, title: t, style: UI.chip(!!b.show[k]), onClick: app.run(() => { b.toggleShow(k); if (k === 'energy' || k === 'phasor') { b._lay = null; b.fit(); } }) }));
    const tools = [...(b.vis('ruler') && !b.locked('tools') && !b.is3d && b.kind !== 'beats' ? [{ label: '📏 Ruler', title: 'A ruler to lay on the picture: drag its ends', style: UI.chip(!!b.ruler), onClick: app.run(() => b.toggleRuler()) }] : []),
      ...(b.kind === 'beats' ? [{ label: b.audio ? '🔊 Sound on' : '🔇 Sound off', title: 'Play the two tuning forks through your speakers (quietly)', style: UI.chip(b.audio), onClick: () => app.toggleAudio() }] : [])];
    return { setCanvas: app.setCanvas, setGraphCanvas: app.setGraphCanvas, hint: { osc: 'Drag a mass out and let go · the reference circle’s shadow moves just like it', string: b.setup.string.left.kind === 'hand' ? 'Drag the hand up and down · the pink dot’s motion is graphed on the right' : 'Press ▶ Run · lay the ruler on the snapshot, time a cycle with the stopwatch', ripple: b.world.arc ? 'mλ = d sin θ is the far-away limit: on this screen the fringes sit a little off it, the count is exact' : b.world.single ? 'Switch on Minima: the dark directions a sin θ = mλ (the far pattern) · drag P onto one' : (b.vis('nodal') ? 'Drag P onto a dark line · switch on Nodal lines · 3D shows the water’s surface' : 'Drag P about the tank · the ruler measures from each source to P'), tube: 'Each dot is a bit of air: it only moves back and forth about its place', beats: 'Two notes a few Hz apart: the loudness rises and falls |f₁ − f₂| times a second', doppler: 'Ahead the crests are squeezed together (higher pitch); behind, spread out' }[b.kind],
      hasClock: canTime, clockBtns: [{ label: b.playing ? '❚❚ Pause' : '▶ Run', title: b.playing ? 'Stop the clock (Space)' : 'Start the clock (Space)', style: UI.tool(b.playing), onClick: app.run(() => b.toggle()) },
        { label: '↺', title: 'Back to t = 0', style: UI.tool(), onClick: app.run(() => b.reset()) }, { label: '⏭', title: 'Step on 1/30 s of screen time', style: UI.tool(), onClick: app.run(() => b.step()) },
        { label: spLabel, title: 'Slow motion: the bench clock runs at this fraction of real time', style: UI.tool(sp < 1), onClick: app.run(() => b.nextSpeed()) }], timeStr: 't = ' + (b.kind === 'tube' ? Fmt.fix(b.time * 1000, 2) + ' ms' : Fmt.clock(b.time)),
      showWatch: b.vis('stopwatch') && !b.locked('tools'), watchLabel: sw.run ? '⏱ Stop' : '⏱ Start', watchStyle: UI.tool(sw.run), watchSay: b.watchTime > 0 ? 'Stopwatch' : '-', watchTitle: 'A stopwatch on the bench clock (true time, also in slow motion)', onWatch: app.run(() => b.watchToggle()), onWatchClear: app.run(() => b.watchClear()), watchStr: b.kind === 'tube' ? Fmt.fix(b.watchTime * 1000, 2) + ' ms' : Fmt.fix(b.watchTime, 3) + ' s',
      showChips: [...layers, ...tools], dimBtns: b.scene === 'ripple' && !b.locked('view') ? [['2d', '2D'], ['3d', '3D']].map(([k, l]) => ({ label: l, title: k === '3d' ? 'The water’s surface as a relief: height is the third dimension' : 'From above', style: UI.dim((k === '3d') === b.is3d), onClick: app.run(() => b.setDim(k === '3d')) })) : [],
      hasDim: b.scene === 'ripple' && !b.locked('view'),
      graphTabs: b.vis('graph') ? [...gt.map(([key, label, title]) => ({ label, title, style: UI.tab(b.graph === key), onClick: app.run(() => b.setGraph(key)) })), { label: '✕', title: 'Hide the graphs', style: UI.tab(b.graph === 'off'), onClick: app.run(() => b.setGraph(b.graph === 'off' ? gt[0][0] : 'off')) }] : [],
      graphBoxStyle: 'background:#0f1722;border-radius:0 0 10px 10px;overflow:hidden;' + (b.graph === 'off' || !b.vis('graph') ? 'display:none;' : ''), graphAria: 'Graph: ' + ((this.b.graphTabs ? this.b.graphTabs().find((g) => g[0] === b.graph) || [] : [])[1] || 'off') + '. The numbers at this moment are in the panel.', graphHint: b.graph === 'off' ? '' : 'Drag along a time graph to go back to that moment · hover to read a value' }; }

  share() { const app = this.app, st = this.ui;
    return { showShare: !!st.showShare, onCloseShare: () => app.setState({ showShare: false }), shareUrl: st.showShare ? TaskLink.url(this.b, st.shareHide) : '', onCopyShare: () => app.copyShare(), copyLabel: st.shareCopied ? 'Copied' : 'Copy',
      copyBtnStyle: "min-width:86px;flex:none;font-family:'Source Sans 3',sans-serif;font-size:12px;font-weight:700;padding:9px 15px;border-radius:8px;cursor:pointer;border:1px solid " + (st.shareCopied ? '#2f8f56' : 'rgba(224,184,90,0.5)') + ';background:' + (st.shareCopied ? '#2f8f56' : 'rgba(191,138,30,0.3)') + ';color:#fff;',
      shareHide: !!st.shareHide, onToggleShareHide: () => app.setState((x) => ({ shareHide: !x.shareHide, shareCopied: false })), selectAll: (e) => e.target.select() }; }
  info() { const app = this.app; return { showInfo: !!this.ui.showInfo, onCloseInfo: () => app.setState({ showInfo: false }), infoFormulas: Panel.FORMULAS, exampleSteps: Panel.EXAMPLE, calcSteps: Panel.CALC, setInfoBox: app.setInfoBox }; }
  static FORMULAS = [
    { expr: '\\omega = 2\\pi f = \\dfrac{2\\pi}{T}', desc: 'angular frequency ω (rad/s), frequency f (Hz = cycles per second), period T (s)' },
    { expr: 'x = A\\cos(\\omega t + \\phi_0)', desc: 'simple harmonic motion: amplitude A, phase constant φ₀; the shadow of a point going round a circle at ω' },
    { expr: 'T = 2\\pi\\sqrt{m/k}', desc: 'a mass on a spring (on its side or hanging): not the amplitude, not g' },
    { expr: 'T \\approx 2\\pi\\sqrt{L/g}', desc: 'a pendulum, for small angles: not the mass; a little longer at big angles' },
    { expr: 'E = \\tfrac12 kA^2 = \\tfrac12 mv^2 + \\tfrac12 kx^2', desc: 'energy in SHM: the total stays the same, passing between kinetic and spring energy' },
    { expr: 'v_{\\max} = A\\omega', desc: 'the speed through the middle' },
    { expr: 'b_c = 2\\sqrt{km}', desc: 'critical damping: back to the middle fastest without passing it' },
    { expr: 'v = \\sqrt{F_T/\\mu}', desc: 'wave speed on a string: the tension over μ, the string’s mass per length (kg/m)' },
    { expr: 'v = \\lambda f = \\lambda / T', desc: 'a wave goes one wavelength in one period' },
    { expr: 'f_n = n\\,\\dfrac{v}{2L}', desc: 'standing waves, both ends fixed (or a pipe open or closed at both ends): n = 1, 2, 3, …' },
    { expr: 'f_n = n\\,\\dfrac{v}{4L}\\ \\ (n \\text{ odd})', desc: 'one fixed and one free end (a pipe closed at one end)' },
    { expr: '\\Delta r = m\\lambda', desc: 'two sources in phase: constructive (bright), m = 0, 1, 2, …' },
    { expr: '\\Delta r = (m + \\tfrac12)\\lambda', desc: 'destructive (dark): the nodal lines' },
    { expr: '\\Delta r \\approx d \\sin\\theta', desc: 'far away only (parallel rays); where optics takes over: the same idea with light' },
    { expr: 'a\\sin\\theta = m\\lambda\\ \\ (m = \\pm1, \\pm2, \\dots)', desc: 'one slit of width a, far off: the DARK directions. It looks like the two-source bright rule, but pair each strip of the slit with the one a/2 below it: at this angle each pair is half a wavelength apart and cancels' },
    { expr: '\\sin\\theta_1 = \\lambda / a', desc: 'the central bright band reaches out to the first minima: a narrower slit gives a wider band. Light through a slit makes the same pattern on a screen (the Optics Bench takes that on)' },
    { expr: 'm\\lambda = d\\sin\\theta,\\ \\ m \\le \\dfrac{d}{\\lambda}', desc: 'the largest order: sin θ cannot be more than 1, so the bright fringes stop at m_max, the largest whole number not above d/λ: 2 m_max + 1 of them. The last ones are near ±90°, along the line of the sources, so a flat screen (which only reaches angles short of 90°) can never show them all; a semicircle round the sources can' },
    { expr: 'f_{\\text{beat}} = |f_1 - f_2|', desc: 'beats: two close frequencies, loud and soft this many times a second' },
    { expr: "f' = f\\,\\dfrac{v}{v \\mp v_s}", desc: 'Doppler, a moving source: − coming toward you, + going away (v = 343 m/s)' }];
  static EXAMPLE = [
    { expr: 'v = \\sqrt{F_T/\\mu} = \\sqrt{\\dfrac{12\\ \\text{N}}{0.30\\ \\text{kg/m}}} = 6.32\\ \\text{m/s}', desc: 'the wave speed: tension over mass per length' },
    { expr: '\\lambda = \\dfrac{v}{f} = \\dfrac{6.32\\ \\text{m/s}}{4.0\\ \\text{Hz}} = 1.58\\ \\text{m}', desc: 'one wavelength is how far the wave goes in one period' },
    { expr: 'T = \\dfrac{1}{f} = 0.25\\ \\text{s}', desc: 'each bit of string goes up and down once every 0.25 s' },
    { expr: 'f_3 = 3\\,\\dfrac{v}{2L} = 3\\cdot\\dfrac{6.32}{2(4.0)} = 2.37\\ \\text{Hz}', desc: 'clamped at both ends instead, 4.0 m long: the third harmonic' }];
  static CALC = [
    { expr: 'v = \\dfrac{dx}{dt} = -A\\omega\\sin(\\omega t + \\phi_0),\\quad a = \\dfrac{dv}{dt} = -\\omega^2 x', desc: 'differentiate x(t) twice: the acceleration always points back to the middle' },
    { expr: 'm\\dfrac{d^2x}{dt^2} = -kx \\ \\Rightarrow\\ \\omega^2 = k/m', desc: 'Newton’s second law with F_sp = −kx is satisfied by x = A cos(ωt + φ₀) exactly when ω² = k/m' },
    { expr: 'mL\\dfrac{d^2\\theta}{dt^2} = -mg\\sin\\theta \\approx -mg\\,\\theta', desc: 'the pendulum: sin θ ≈ θ for small angles gives ω² = g/L (the bench solves the full equation)' },
    { expr: '\\mu\\,\\dfrac{\\partial^2 y}{\\partial t^2} = F_T\\,\\dfrac{\\partial^2 y}{\\partial x^2}', desc: 'the wave equation for a string (Newton’s law for each little piece): any y = f(x ∓ vt) solves it when v² = F_T/μ' }];

  bugForm() { const app = this.app, st = this.ui, res = st.bugResult || '';
    return { showBug: !!st.showBug, onCloseBug: () => app.setState({ showBug: false }), stopBug: (e) => e.stopPropagation(), onBugText: (e) => app.setState({ bugText: e.target.value }), onBugEmail: (e) => app.setState({ bugEmail: e.target.value }),
      onSubmitBug: () => app.submitBug(), bugBtnLabel: st.bugSending ? 'Sending…' : 'Send report',
      bugBtnStyle: "flex:none;font-family:'Source Sans 3',sans-serif;font-size:12px;font-weight:700;padding:9px 15px;border-radius:8px;cursor:pointer;border:1px solid rgba(255,255,255,0.28);background:rgba(255,255,255,0.14);color:#fff;opacity:" + (st.bugSending ? '0.6' : '1') + ';',
      bugMsg: res.replace(/^(ok|err):/, ''), bugMsgColor: res.slice(0, 3) === 'ok:' ? '#7fd1a4' : '#f0a5a5' }; }
}
