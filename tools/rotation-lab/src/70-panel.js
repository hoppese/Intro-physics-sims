// =====================================================================
// Panel -- the page around the canvas: the scene tabs and presets, the
// parts on the bench, the card of the picked part (or of the platform, ramp
// or beam), the read-outs, the clock and view buttons, the graph tabs, and
// the overlays. It reads the Lab and calls back into it.
// =====================================================================
const UI = {
  chip: (on) => (on == null ? '' : '--lit:' + (on ? 1 : 0) + ';') + "font-family:'Source Sans 3',sans-serif;font-size:11px;font-weight:600;padding:3px 9px;border-radius:999px;cursor:pointer;border:1px solid " + (on ? '#bf8a1e' : '#d7dbe0') + ';background:' + (on ? '#f6f0db' : '#fff') + ';color:' + (on ? '#7a5a12' : '#525a63') + ';',
  pick: (on) => (on == null ? '' : '--lit:' + (on ? 1 : 0) + ';') + "display:flex;align-items:center;gap:9px;width:100%;font-family:'Source Sans 3',sans-serif;font-size:12.5px;font-weight:600;padding:6px 10px;border-radius:8px;cursor:pointer;text-align:left;border:1px solid " + (on ? '#bf8a1e' : 'transparent') + ';background:' + (on ? '#f6f0db' : '#fff') + ';color:' + (on ? '#6b4f10' : '#3a414a') + ';',
  tab: (on) => (on == null ? '' : '--lit:' + (on ? 1 : 0) + ';') + "flex:1;font-family:'Source Sans 3',sans-serif;font-size:11.5px;font-weight:700;padding:4px 6px;border-radius:999px;cursor:pointer;border:1px solid " + (on ? '#bf8a1e' : '#e4e8ec') + ';background:' + (on ? '#f6f0db' : '#fff') + ';color:' + (on ? '#6b4f10' : '#525a63') + ';',
  tool: (on) => (on == null ? '' : '--lit:' + (on ? 1 : 0) + ';') + 'font-size:11px;font-weight:700;height:24px;padding:0 8px;display:flex;align-items:center;gap:3px;border-radius:6px;cursor:pointer;white-space:nowrap;border:1px solid ' + (on ? 'rgba(240,200,96,0.8)' : 'rgba(255,255,255,0.18)') + ';background:' + (on ? 'rgba(191,138,30,0.45)' : 'rgba(255,255,255,0.07)') + ';color:' + (on ? '#fff3cf' : '#d7dee5') + ';',
  zoom: 'font-size:12px;font-weight:700;min-width:24px;height:24px;padding:0 5px;display:flex;align-items:center;justify-content:center;border-radius:6px;cursor:pointer;border:1px solid rgba(255,255,255,0.18);background:rgba(255,255,255,0.07);color:#d7dee5;',
  part: (on, col) => (on == null ? '' : '--lit:' + (on ? 1 : 0) + ';') + "font-family:'Source Sans 3',sans-serif;font-size:11px;font-weight:700;padding:2px 9px;border-radius:999px;cursor:pointer;border:2px solid " + (on ? col : '#e1e5e9') + ';background:' + (on ? '#fff' : '#f6f8fa') + ';color:' + col + ';',
  step: (on) => 'font-size:13px;line-height:1;font-weight:600;padding:3px 7px;border-radius:7px;border:1px solid #d3d8dd;background:#fff;color:#525a63;cursor:' + (on ? 'pointer' : 'default') + ';opacity:' + (on ? '1' : '0.35') + ';',
};

class Panel {
  constructor(app) { this.app = app; }
  get lab() { return this.app.lab; }
  get ui() { return this.app.state; }
  all() { return { ...this.header(), ...this.head(), ...this.partsRow(), ...this.card(), ...this.readouts(), ...this.canvas(), ...this.share(), ...this.info(), ...this.bugForm(), stop: (e) => e.stopPropagation() }; }
  static ink(i) { return Renderer.shade(Renderer.colour(i), 0.7); }
  get shown() { const s = this.lab; return s.show.values && !s.hidden && s.vis('values'); }

  header() { const app = this.app, st = this.ui, s = this.lab, task = !!s.task;
    const row = (a) => "display:flex;align-items:center;gap:8px;width:100%;font-family:'Source Sans 3',sans-serif;font-size:12.5px;font-weight:600;color:#dbe6ef;background:" + (a ? 'rgba(191,138,30,0.36)' : 'transparent') + ';border:none;border-radius:7px;padding:8px 9px;cursor:pointer;text-align:left;';
    const side = (a) => "display:flex;align-items:center;gap:9px;width:100%;font-family:'Source Sans 3',sans-serif;font-size:13px;font-weight:600;color:#dbe6ef;background:" + (a ? 'rgba(191,138,30,0.36)' : 'rgba(255,255,255,0.05)') + ';border:1px solid ' + (a ? 'rgba(224,184,90,0.6)' : 'rgba(255,255,255,0.08)') + ';border-radius:8px;padding:9px 11px;cursor:pointer;text-align:left;';
    const dot = (a) => (a ? 'display:inline-block;width:7px;height:7px;border-radius:50%;background:#e0b85a;flex:none;' : 'display:inline-block;width:7px;height:7px;flex:none;');
    const mk = (icon, label, onClick, active) => ({ icon, label, onClick, rowStyle: row(active), sideStyle: side(active), dotStyle: dot(active) });
    const menuItems = [...(task ? [] : [mk('←', 'All sims', () => { try { window.open('../', '_blank', 'noopener'); } catch (e) {} })]), mk('ⓘ', 'Info', () => app.setState((x) => ({ showInfo: !x.showInfo, menuOpen: false })), !!st.showInfo),
      ...(task ? [] : [mk('↗', 'Share link', () => app.setState({ showShare: true, menuOpen: false, shareCopied: false, shareHide: s.hidden }))]), mk('🐞', 'Submit bug', () => app.setState({ showBug: true, menuOpen: false, bugText: '', bugEmail: '', bugResult: '', bugSending: false }))];
    return { big: app.big, menuItems, subtitle: (s.staged && Stage.SUBTITLE[s.stage]) || 'Torque, spin, rolling and balance', ...((all) => ({
      // (staged controls, 65-stage.js: a page that opened the bench with only what it needs still has everything one press away)
      showStageBtn: s.stage > 0, stagePressed: all ? 'true' : 'false', stageTitle: all ? 'Back to the controls this page needs' : 'Show every control of the bench', onToggleStage: app.run(() => { s.setAll(!all); app.setState({ presetsOpen: false, addOpen: false }); }),
      stageBtnStyle: "display:flex;align-items:center;justify-content:center;font-family:'Source Sans 3',sans-serif;font-size:11.5px;font-weight:600;padding:6px 10px;border-radius:8px;cursor:pointer;white-space:nowrap;border:1px solid " + (all ? 'rgba(240,200,96,0.8)' : 'rgba(255,255,255,0.22)') + ';background:' + (all ? 'rgba(191,138,30,0.45)' : 'transparent') + ';color:' + (all ? '#fff3cf' : '#cfe0f2') + ';' }))(s.allControls), menuOpen: !!st.menuOpen, onToggleMenu: () => app.setState((x) => ({ menuOpen: !x.menuOpen, presetsOpen: false, addOpen: false })), onCloseMenu: () => app.setState({ menuOpen: false }),
      menuBtnStyle: 'display:flex;align-items:center;justify-content:center;width:32px;height:30px;font-size:16px;border-radius:8px;cursor:pointer;border:1px solid ' + (st.menuOpen ? 'rgba(224,184,90,0.7)' : 'rgba(255,255,255,0.28)') + ';background:' + (st.menuOpen ? 'rgba(191,138,30,0.32)' : 'rgba(255,255,255,0.08)') + ';color:#cfe0f2;',
      canHide: s.vis('values'), hideLabel: s.hidden ? 'Show values' : 'Hide values', hideTitle: s.hidden ? 'Show the numbers and the graphs again' : 'Hide every number and the graphs, so students predict first', onToggleHide: app.run(() => s.hide(!s.hidden)) }; }

  // ---- the panel's head: scene tabs, presets, the note (in a task: just the task and Start over) ----
  head() { const app = this.app, s = this.lab, open = !!this.ui.presetsOpen, task = !!s.task, few = task || !s.has('scenes');
    const sceneTabs = few ? [] : SCENE_KEYS.map((k) => ({ label: SCENES[k].icon + ' ' + SCENES[k].label, title: SCENES[k].what, style: UI.tab(k === s.scene), onClick: () => { if (k !== s.scene) s.load(k, PRESETS[k][0].key); app.setState({ presetsOpen: false }); app.refresh(); } }));
    const presetItems = PRESETS[s.scene].map((p) => ({ label: p.label, title: s.hidden ? '' : p.note, style: UI.pick(p.key === s.setup.preset), onClick: () => { s.load(s.scene, p.key); app.setState({ presetsOpen: false }); app.refresh(); } }));
    const p = s.presetKey ? PRESET(s.scene, s.presetKey) : null, changed = !s.setup.preset;
    return { notTask: !few, isTask: few, headLabel: task ? 'Task' : 'Set-up', hasUndo: s.has('undo'), sceneTabs, presetItems, presetsOpen: open, presetName: (p ? p.label : 'Presets') + (p && changed ? ' (changed)' : ''),
      onTogglePresets: () => app.setState((x) => ({ presetsOpen: !x.presetsOpen, menuOpen: false, addOpen: false })), onClosePresets: () => app.setState({ presetsOpen: false }),
      presetBtnStyle: "display:flex;align-items:center;gap:8px;width:100%;font-family:'Source Sans 3',sans-serif;font-size:12.5px;font-weight:700;padding:5px 10px;border-radius:8px;cursor:pointer;text-align:left;border:1px solid " + (open ? '#bf8a1e' : '#d3d8dd') + ';background:' + (open ? '#f6f0db' : '#fff') + ';color:#3a414a;',
      presetNote: task ? 'Change what the task asks, then press ▶ Run.' : p && !changed ? (s.hidden ? 'The values are hidden: predict first. The note comes back with them.' : p.note) : p ? (few ? 'Changed: press Reset to start afresh.' : 'Changed from the preset: pick it again to start afresh.') : SCENES[s.scene].what,
      onRestart: app.run(() => s.restart()) }; }

  // ---- the parts on the bench, + Add, undo ----
  partsRow() { const app = this.app, s = this.lab, L = s.labels, st = this.ui, open = !!st.addOpen;
    const settingsName = { turntable: 'Turntable', ramp: 'Ramp', beam: 'Beam' }[s.scene];
    const partChips = [{ label: settingsName, style: UI.part(s.sel === 'scene' || !s.sel, '#525a63'), onClick: app.run(() => s.select(s.sel === 'scene' ? null : 'scene')) }];
    s.setup.parts.forEach((p, i) => { const col = s.scene === 'ramp' ? Panel.ink(i) : p.kind === 'weight' ? Panel.ink(s.scene === 'beam' ? Setup.ofKind(s.setup, 'weight').indexOf(p) + 1 : Setup.ofKind(s.setup, 'weight').indexOf(p)) : p.kind === 'force' ? '#b8640f' : p.kind === 'drop' ? '#8a5a1f' : '#4a5a6a';
      partChips.push({ label: L.get(p.id).name, style: UI.part(s.sel === p.id, A11y.ink(col)), onClick: app.run(() => s.select(s.sel === p.id ? null : p.id)) }); });
    const addItems = s.kinds().map((k) => { const K = SCENES[s.scene].parts[k], ok = s.canAdd(k); return { label: K.name + (ok ? '' : ' (full)'), title: ok ? 'Put one on the bench' : 'There is no room for another', style: UI.pick() + (ok ? '' : 'opacity:0.45;cursor:default;'), onClick: () => { if (ok) s.add(k); app.setState({ addOpen: false }); app.refresh(); } }; });
    return { partChips, addItems, addOpen: open, canAddAny: addItems.length > 0 && (s.has('add') || !!(s.task && s.allow)) && !s.locks.has('all'), onToggleAdd: () => app.setState((x) => ({ addOpen: !x.addOpen, presetsOpen: false, menuOpen: false })), onCloseAdd: () => app.setState({ addOpen: false }),
      addBtnStyle: "font-family:'Source Sans 3',sans-serif;font-size:11px;font-weight:700;padding:3px 9px;border-radius:999px;cursor:pointer;border:1px dashed " + (open ? '#bf8a1e' : '#c7cdd3') + ';background:' + (open ? '#f6f0db' : '#fff') + ';color:#525a63;',
      undoStyle: UI.step(s.history.canUndo), redoStyle: UI.step(s.history.canRedo), onUndo: app.run(() => s.undo()), onRedo: app.run(() => s.redo()) }; }

  // ---- the card: the picked part's values, or the scene's own ----
  card() { const app = this.app, s = this.lab, st = this.ui, d = st.draft, sel = s.sel && s.sel !== 'scene' ? Setup.part(s.setup, s.sel) : null, set = s.setup;
    const fieldsOf = sel ? Setup.fields(s.scene, sel.kind) : Setup.fields(s.scene), obj = sel || set, key = (k) => (sel ? sel.id : 'scene') + '.' + k;
    // (in a task, a choice that is fixed shows only what it is, not the buttons that would do nothing)
    const boxes = [], chips = [], fixedChip = (locked) => locked && !!s.task;
    for (const f of fieldsOf) { if (sel && sel.rope && f.key === 'dir') continue;   // (along its rope; its angle is drawn in the picture)
      const locked = sel ? !s.canEditField(sel.id, f.key) : !s.canEdit(f.key); if (!sel && /^slide\./.test(f.key) && !Setup.ofKind(set, 'weight').length) continue; if (!s.hasField(sel, f.key)) continue;
      if (f.opts) { chips.push({ isHead: true, isChip: false, label: f.label, style: 'font-size:10px;font-weight:700;color:#66707a;margin-right:2px;' }); for (const [v, label] of f.opts) if (Setup.get(obj, f.key) === v || !(fixedChip(locked) || (f.key === 'platform.shape' && !s.has('shape') && !s.task))) chips.push({ isHead: false, isChip: true, label, title: label, style: UI.chip(Setup.get(obj, f.key) === v) + (locked ? 'opacity:0.5;cursor:default;' : ''), onClick: locked ? () => {} : app.run(() => s.setField(sel ? sel.id : null, f.key, v)) }); continue; }
      let raw = Setup.get(obj, f.key), label = f.label, tex = f.tex; if (!sel && f.key === 'platform.R' && set.platform.shape === 'rod') { raw = 2 * raw; label = 'Length of the rod'; tex = 'L'; }
      const text = d && d.key === key(f.key) ? d.text : Fmt.plain(raw);
      boxes.push({ label, aria: A11y.name(label, f.unit) + (sel ? ', ' + s.labels.get(sel.id).name : ''), tex, unit: f.unit, text, isInput: !locked, isFixed: locked, title: label + (locked ? ' (fixed in this task)' : ''), // (docs/CONVENTIONS.md, "Typed number fields": the text is never rewritten while it is typed; a number inside the field's range is
        // followed live, anything else waits for Enter or leaving the box. The friction boxes wait too: μs passing through 0 would drag μk down.)
        onType: (e) => { const t = String(e.target.value).trim().replace(Fmt.MINUS, '-'); let v = Number(t); app.setState({ draft: { key: key(f.key), text: e.target.value } }); s.typeStart();
          if (t === '' || !isFinite(v) || /^ramp\.mu/.test(f.key)) return; if (!sel && f.key === 'platform.R' && set.platform.shape === 'rod') v /= 2;
          if (v >= Setup.limit(f.min, set) && v <= Setup.limit(f.max, set)) { s.setField(sel ? sel.id : null, f.key, v); app.refresh(); } },
        onCommit: (e) => { const dr = app.state.draft; if (!dr || dr.key !== key(f.key)) { s.typeEnd(); return; } let v = parseFloat(String(e.target.value).replace(Fmt.MINUS, '-')); if (!sel && f.key === 'platform.R' && set.platform.shape === 'rod') v /= 2; s.setField(sel ? sel.id : null, f.key, v); s.typeEnd(); app.setState({ draft: null });
          // (a number outside the range is not changed in silence)
          const k = !sel && f.key === 'platform.R' && set.platform.shape === 'rod' ? 2 : 1, lo = Setup.limit(f.min, set), hi = Setup.limit(f.max, set); if (isFinite(v) && (v < lo - 1e-9 || v > hi + 1e-9)) s.say(label + ' goes from ' + Fmt.plain(lo * k) + ' to ' + Fmt.plain(hi * k) + (f.unit === '°' ? '°' : ' ' + f.unit) + ' here.'); app.refresh(); } }); }
    if (!sel && s.scene !== 'turntable') { const locked = !s.canEdit('g'); chips.push({ isHead: true, isChip: false, label: 'g', style: 'font-size:10.5px;font-weight:700;font-style:italic;color:#66707a;margin:0 2px 0 6px;' });
      for (const [g, nm] of G_CHOICES) if (Math.abs(set.g - g) < 1e-9 || !(fixedChip(locked) || (!s.has('gravity') && !s.task))) chips.push({ isHead: false, isChip: true, label: nm, title: 'g = ' + g + ' m/s²', style: UI.chip(Math.abs(set.g - g) < 1e-9) + (locked ? 'opacity:0.5;cursor:default;' : ''), onClick: locked ? () => {} : app.run(() => s.setField(null, 'g', g)) }); }
    const L = s.labels, title = sel ? L.get(sel.id).name : { turntable: 'Turntable', ramp: 'Ramp', beam: 'Beam' }[s.scene];
    return { cardTitle: title, cardNote: this.cardNote(sel), cardBoxes: boxes, cardChips: chips, hasChips: chips.length > 0, canDelete: !!sel && s.canRemove(sel.id) && (s.has('add') || !!(s.task && s.allow)), onDelete: app.run(() => s.remove(sel.id)), hasPart: !!sel, onDeselect: app.run(() => s.select(null)) }; }
  // where the heat is: from skidding (kinetic friction) and in the sand that catches it at the end; the parts add up to what it has lost
  static heat(w, b, e, val) { const skid = Math.max(0, w.E0[w.bodies.indexOf(b)] - e.K - e.Kr - e.U - e.S), out = [];
    if (skid > 5e-7) out.push(', heat from skidding ' + val(skid, 'J')); if (b.sand) out.push(', heat in the sand ' + val(Math.max(0, e.S), 'J'));
    return out.length ? out.join('') : ', heat ' + val(0, 'J'); }
  // one line under the card: the formula that goes with what is picked, worked with its numbers
  cardNote(p) { const s = this.lab, set = s.setup, n = (x, u) => Fmt.q(x, u), show = this.shown;
    if (set.scene === 'turntable') { const P = set.platform, c = SHAPES[P.shape].c;
      if (!p && !s.has('I')) return 'ω₀ is how fast it is turning at t = 0.' + (P && set.fric > 0 ? ' Friction at the axle slows it down.' : '');
      const drag = s.staged ? (Setup.ofKind(set, 'weight').some((q) => s.canEditPart(q.id)) ? ' Drag the weights.' : '') + (Setup.ofKind(set, 'force').length ? ' Pick the force to see its torque.' : '') : ' Drag the weights; pick a force to aim it.';
      if (!p) return 'I = ' + { disk: '½MR²', ring: 'MR²', rod: '(1/12)ML²' }[P.shape] + (show ? ' = ' + n(c * P.M * P.R * P.R, 'kg·m²') : '') + '.' + drag;
      if (p.kind === 'weight') return 'I = m r²' + (show ? ' = ' + n(p.m * p.r * p.r, 'kg·m²') : '') + (Math.abs(p.to - p.r) > 1e-9 ? '; slides to ' + n(p.to, 'm') + ' at ' + Fmt.time(set.slide.at) : '') + '.';
      if (p.kind === 'drop') return 'I = ' + (p.shape === 'ring' ? 'mR²' : '½mR²') + (show ? ' = ' + n(SHAPES[p.shape].c * p.m * p.R * p.R, 'kg·m²') : '') + '. It lands without spinning and turns with the turntable from then on.';
      if (s.is3d) { const rv = Turntable.rVec(p), Fv = Turntable.FVec(p), tv = Turntable.tauVec(p), c = (v) => Renderer3D.comp(v); return 'r = ' + c(rv) + ' m, F = ' + (show ? c(Fv) : '•••') + ' N, τ = r × F = ' + (show ? c(tv) : '•••') + ' N·m' + (p.tilt ? '; only τ_z turns it' : '') + '.'; }
      return 'τ = r F sin φ' + (p.tilt ? ' cos β' : '') + (show ? ' = ' + Fmt.sig(p.r) + ' × ' + Fmt.sig(p.F) + ' × sin ' + Fmt.deg(p.dir) + (p.tilt ? ' × cos ' + Fmt.deg(p.tilt) : '') + ' = ' + n(Turntable.torque(p), 'N·m') : '') + (s.canDrag(p.id) ? '. Drag the gold dots.' : '.'); }
    if (set.scene === 'ramp') { if (!p) return (s.task ? '' : 'Rolling needs μs ≥ c tan θ / (1 + c). ') + (s.canEdit('ramp.angle') ? 'Drag the gold dot to tilt the ramp.' : ''); const w = s.world, b = w.bodies.find((x) => x.id === p.id), pr = w.predict(b);
      // (a skidding object's a is not g sin θ / (1 + c): kinetic friction, μk, sets it)
      return p.kind === 'block' ? 'Slides on ice: a = g sin θ' + (show ? ' = ' + n(pr.a, 'm/s²') : '') + '.' : 'I = ' + { disk: '½', hoop: '', sphere: '⅖', shell: '⅔' }[p.kind] + 'mR². ' + (b.rolls ? 'It rolls, so a = g sin θ / (1 + c)' : 'Not enough grip: it skids, so a = g (sin θ − μk cos θ)') + (show ? ' = ' + n(pr.a, 'm/s²') : '') + '.'
        + (!b.rolls && set.ramp.muK > set.ramp.muS ? ' Kinetic friction is never stronger than static, so μk acts as μs = ' + Fmt.sig(set.ramp.muS) + ' here.' : ''); }
    if (!p) return 'Drag P (the gold point) to take torques about another point.' + (show ? ' Gravity on the beam, Mg = ' + n(set.beam.M * set.g, 'N') + ', acts at its middle.' : '');
    if (p.kind === 'weight') return 'Gravity on it, mg' + (show ? ' = ' + n(p.m * set.g, 'N') : '') + ', acts ' + Fmt.q(Math.abs(p.x - set.pivot), 'm') + ' from P.' + (s.canDrag(p.id) ? ' Drag it along the beam.' : '');
    if (p.kind === 'support') return s.world.isPin(p.id) ? 'A pin: it pushes up on the beam, and sideways too when something pulls the beam sideways, so its force F_pin need not point straight up. Drag it along the beam.'
      : 'A roller: it can only push straight up on the beam, a normal force F_N. Drag it along the beam.';
    if (p.rope) return 'The rope can only pull along itself, toward its hook: ' + Fmt.deg(180 - p.dir) + ' above the beam. Set how hard it pulls, F.';
    return 'Its torque about P: τ = r F sin φ, with φ the angle between r and F. The box θ is the way the force points, counted from the right, counterclockwise: straight up is 90°, straight left is 180°.' + (s.canDrag(p.id) ? ' Drag the gold dots.' : ''); }

  // ---- the read-outs for the scene ----
  readouts() { const s = this.lab, w = s.world, show = this.shown, H = Fmt.HIDE, val = (x, u) => (show ? Fmt.q(x, u) : H), sc = s.scene, out = { isTT: sc === 'turntable', isRamp: sc === 'ramp', isBeam: sc === 'beam', status: this.status() };
    if (sc === 'turntable') { const t0 = new Turntable(s.setup), a = s.ahead, cols = [{ head: 't = 0', st: t0.state() }];
      if (w.sliding) { const b = new Turntable(s.setup); b.advance(s.setup.slide.at + s.setup.slide.dur); cols.push({ head: 'pulled ' + (w.weights.some((x) => x.to < x.r) ? 'in' : 'out'), st: b.state(), done: w.t >= s.setup.slide.at + s.setup.slide.dur - 1e-9 }); }
      const dr = a.events.find((e) => e.name === 'drop'); if (dr) cols.push({ head: 'after drop', st: dr.after, done: w.dropped });
      cols.push({ head: 'now', st: w.state(), now: true }); const WORD = { I: 'Moment of inertia', omega: 'angular velocity', L: 'angular momentum', K: 'kinetic energy' };
      const rows = [['I', 'I', 'kg·m²'], ['\\omega', 'omega', 'rad/s'], ['L', 'L', 'kg·m²/s'], ['K', 'K', 'J']].filter(([, k]) => s.vis(k === 'omega' ? 'omega' : k));
      out.ttHeads = cols.map((c) => ({ label: c.head })); out.ttCols = 'auto ' + cols.map(() => 'minmax(0,1fr)').join(' ');
      out.ttRows = rows.map(([tex, k, u]) => ({ tex, unit: u, cells: cols.map((c) => ({ v: c.now || c.done === undefined || c.done ? (show || (c.head === 't = 0' && !s.hidden) ? Fmt.sig(Math.abs(c.st[k]) < 5e-7 ? 0 : c.st[k]) : H) : '–', style: 'text-align:right;white-space:nowrap;' + (c.now ? 'font-weight:700;color:#2a3038;' : 'color:#6f7781;') })) }));
      for (const [i, r] of out.ttRows.entries()) { const now = r.cells[r.cells.length - 1].v, first = r.cells[0].v; r.say = WORD[rows[i][1]] + ' ' + now + ' ' + r.unit + (first !== now && first !== H ? ', at first ' + first : ''); }
      // (3D: the vectors in full; they lie along z, the axle)
      const vv = (tex, v, u, key) => (s.vis(key) ? { tex, v: show ? '⟨ 0, 0, ' + Fmt.sig(Math.abs(v) < 5e-7 ? 0 : v) + ' ⟩' : '⟨ •••, •••, ••• ⟩', unit: u } : null);
      out.ttVecs = s.is3d ? [vv('\\vec\\omega', w.omega, 'rad/s', 'omega'), vv('\\vec L', w.L, 'kg·m²/s', 'L'), vv('\\vec\\tau_{\\text{net}}', w.tauNet, 'N·m', 'tau'), vv('\\vec\\alpha', w.alpha, 'rad/s²', 'alpha')].filter(Boolean) : []; out.hasVecs = out.ttVecs.length > 0;
      out.hasTable = s.vis('table'); out.ttLine = [s.vis('tau') ? { tex: '\\tau_{\\text{net}}', v: val(w.tauNet, 'N·m') } : null, s.vis('alpha') ? { tex: '\\alpha', v: val(w.alpha, 'rad/s²') } : null, s.vis('theta') ? { tex: '\\theta', v: val(w.th, 'rad') } : null].filter(Boolean);
      if (s.is3d) out.ttLine = out.ttLine.filter((x) => x.tex === '\\theta');
      out.ttNote = dr && w.dropped && show ? 'Kinetic energy lost when it landed: ' + Fmt.q(dr.before.K - dr.after.K, 'J') + '.' : w.sliding && w.t >= s.setup.slide.at + s.setup.slide.dur && show ? 'K changed by ' + Fmt.q(cols[1].st.K - cols[0].st.K, 'J') + ': pulling in does work.' : ''; }
    if (sc === 'ramp') { const done = (b) => b.tFinish != null && b.tFinish <= w.t + 1e-9;
      out.rampRows = w.bodies.map((b) => { const p = w.predict(b); return { name: s.labels.get(b.id).sub, nameStyle: 'font-size:11px;font-weight:700;color:' + A11y.ink(Panel.ink(b.lane)) + ';white-space:nowrap;', a: val(p.a, ''), v: val(b.v, ''), fin: done(b) ? (s.vis('times') && show ? Fmt.fix(b.tFinish, 2) + ' s' : '') + ' ' + s.place(b.id) : '–', grip: b.c === 0 ? 'slides' : b.rolls ? 'rolls' : 'skids' }; });
      for (const r of out.rampRows) r.say = r.grip + ', acceleration ' + r.a + ' m/s², speed ' + r.v + ' m/s' + (r.fin === '–' ? '' : ', finished: ' + r.fin.trim());
      const sel = w.bodies.find((b) => b.id === s.sel), e = sel ? w.energy(sel) : null;
      out.rampLine = sel && s.vis('energy') ? s.labels.get(sel.id).name + (s.is3d ? ': ω = ⟨ 0, 0, ' + (show ? Fmt.sig(sel.w > 1e-9 ? -sel.w : 0) : '•••') + ' ⟩ rad/s;' : ':') + ' K moving ' + val(e.K, 'J') + ', K spinning ' + val(e.Kr, 'J') + ', U height ' + val(e.U, 'J') + Panel.heat(w, sel, e, val) : 'Pick an object to see where its energy goes.'; out.hasRampRows = out.rampRows.length > 0; }
    if (sc === 'beam') { const xp = s.setup.pivot, T = w.torques(xp).filter((f) => V.len(f.F) > 1e-9 || f.kind === 'support'), L = s.labels, sup = !(s.hidden && s.time > 0);
      out.beamRows = T.map((f) => { const nm = w.sub(f, L), hideIt = f.kind === 'support' && (!s.vis('supports') || !sup);
        return { tex: 'F_{\\text{' + nm + '}}', F: hideIt ? H : val(V.len(f.F), ''), d: show ? Fmt.sig(f.d) : H, tau: hideIt || !s.vis('torques') ? H : s.is3d ? (show ? '⟨0,0,' + Fmt.sig(Math.abs(f.tau) < 1e-9 ? 0 : f.tau) + '⟩' : H) : val(f.tau, '') }; });
      for (const r of out.beamRows) r.say = A11y.tex(r.tex).replace(/^F /, 'Force of ') + ' ' + r.F + ' N, torque ' + r.tau.replace(/⟨0,0,(.*)⟩/, '$1') + ' N·m';
      out.tauHead = s.is3d ? 'τ as a vector (N·m)' : 'τ (N·m)';
      const net = T.reduce((a, f) => a + f.tau, 0), Fn = T.reduce((a, f) => V.add(a, f.F), { x: 0, y: 0 });
      out.beamSum = s.vis('torques') ? 'Στ = ' + val(net, 'N·m') + '    ΣF = ⟨ ' + (show ? Fmt.sig(Math.abs(Fn.x) < 1e-7 ? 0 : Fn.x) + ', ' + Fmt.sig(Math.abs(Fn.y) < 1e-7 ? 0 : Fn.y) : '•••, •••') + ', 0 ⟩ N' : '';
      const st = w.statics, tip = st.tips ? 'tips ' + (st.tips.way > 0 ? 'counterclockwise' : 'clockwise') + ' about ' + (L.get(st.tips.about) || { name: '' }).name.toLowerCase() : '';
      out.beamState = s.hidden || !s.vis('balance') ? this.balanceSeen(w) : st.lifts ? 'The forces lift it off its supports.' : st.balanced ? 'Balanced: ΣF = 0 and Στ = 0 about any point.' : 'Not balanced: it ' + tip + '.';
      out.hasBeamRows = s.vis('torques') || s.vis('table'); }
    return out; }
  // (the verdict is hidden: only what the run has shown so far)
  balanceSeen(w) { return w.t < 1e-9 ? 'Will it balance? Press ▶ Run.' : Math.abs(w.phi) > 1e-4 ? 'It tipped: the ' + (w.phi > 0 ? 'left' : 'right') + ' side went down.' : w.t >= 0.9 ? 'It stayed level.' : 'Watch: does it stay level?'; }
  status() { const s = this.lab, w = s.world; return s.scene === 'turntable' && s.time > 0 && s.setup.fric > 0 && Math.abs(w.omega) < 1e-9 ? 'stopped' : s.playing ? 'running' : w.ended ? 'finished' : s.time > 0 ? 'paused' : 'set up'; }

  // the picture in words, for a screen reader (07-a11y.js): the set-up as the cards show it, never what a run gives
  scene() { const s = this.lab, set = s.setup, val = (p, f) => { let v = Setup.get(p || set, f.key), l = f.label.replace(/ \([^)]*\)/, ''); if (f.opts) return l + ' ' + ((f.opts.find((o) => o[0] === v) || [0, v])[1]).toLowerCase(); if (!p && f.key === 'platform.R' && set.platform.shape === 'rod') { v = 2 * v; l = 'Length of the rod'; } return l + ' ' + Fmt.plain(v) + (f.unit === '°' ? '°' : ' ' + f.unit); };
    const about = (p) => Setup.fields(s.scene, p ? p.kind : undefined).filter((f) => s.hasField(p, f.key) && (p || !/^slide\./.test(f.key))).slice(0, p ? 3 : 5).map((f) => val(p, f)).join(', ');
    return A11y.words({ turntable: 'A turntable on its axle, seen from above. ', ramp: 'Objects released together at the top of a ramp. ', beam: 'A beam on its supports. ' }[s.scene] + [about(null), ...set.parts.map((p) => s.labels.get(p.id).name + ': ' + about(p))].filter(Boolean).join('. ') + '.'); }

  // ---- the canvas: clock (bottom left), zoom (bottom right), what is drawn, the graph tabs ----
  canvas() { const app = this.app, s = this.lab, sp = s.speed, narrow = (app._cw || 560) < 360, box = (side) => (narrow ? '' : 'position:absolute;bottom:10px;' + side + ':10px;') + 'display:flex;align-items:center;gap:4px;background:rgba(15,23,34,0.78);border:1px solid rgba(255,255,255,0.14);border-radius:8px;padding:4px;';
    const zoom = (label, title, fn) => ({ label, title, hold: label === '−' || label === '+' ? 'free' : '0', style: UI.zoom, onClick: app.run(fn) }), canView = !s.locks.has('view');
    const top = 'position:absolute;top:8px;right:8px;display:flex;align-items:center;gap:4px;background:rgba(15,23,34,0.78);border:1px solid rgba(255,255,255,0.14);border-radius:8px;padding:4px;';
    const dimBtns = s.canDim && s.has('dim') ? [['2d', '2D', 'The flat picture: ⊙ and ⊗ for what points out of or into the page'], ['3d', '3D', 'In perspective: drag to turn it, Shift+drag to slide it across, scroll to zoom; spin, torque and angular momentum as arrows']].map(([k, label, title]) => ({ label, title, style: UI.tool(s.is3d === (k === '3d')), onClick: app.run(() => s.setDim(k === '3d')) })) : [];
    const camBtns = s.is3d && canView ? Camera.NAMES[s.cam.kind].map(([k, label, title]) => ({ label, title, style: UI.tool(s.cam.view === k), onClick: app.run(() => s.camView(k)) })) : [];
    // (panelScroll: in a task the page follows the bench's height, so the panel is never cut to the frame; a small picture
    // is not covered: there the two rows of buttons stand under it)
    return { panelScroll: s.task ? 'off' : 'auto', toolsStyle: narrow ? 'display:flex;flex-wrap:wrap;gap:6px;margin-top:7px;' : 'display:contents;', setCanvas: app.setCanvas, setGraph: app.setGraph, clockBoxStyle: box('left'), viewBoxStyle: box('right') + (canView && s.has('zoom') ? '' : 'display:none;'), topBoxStyle: top + (dimBtns.length || camBtns.length ? '' : 'display:none;'), dimBtns, camBtns, hasCam: camBtns.length > 0,
      clockBtns: [{ label: s.playing ? '❚❚ Pause' : '▶ Run', title: s.playing ? 'Stop the clock (Space)' : 'Start the clock (Space)', style: UI.tool(s.playing) + 'width:68px;justify-content:center;', onClick: app.run(() => s.toggle()) },
        { label: '↺', title: 'Back to the start (t = 0)', style: UI.zoom, onClick: app.run(() => s.reset()) }, s.has('step') && { label: '⏭', title: 'Step on 1/30 s', style: UI.zoom, onClick: app.run(() => s.step()) },
        s.has('slow') && { label: sp === 1 ? '1×' : sp === 0.5 ? '½×' : '¼×', title: 'Speed: full, half or quarter (slow motion)', style: UI.tool(sp < 1), onClick: app.run(() => { const k = Lab.SPEEDS.indexOf(sp); s.speed = Lab.SPEEDS[(k + 1) % 3]; s.bump(); }) }].filter(Boolean),
      graphAria: s.graph === 'off' ? 'No graph' : 'Graph. ' + ((Graphs.TABS[s.scene].find((g) => g[0] === s.graph) || [])[2] || '') + '. The numbers at this moment are in the panel.', timeStr: 't = ' + Fmt.time(s.time),
      viewBtns: s.is3d ? [zoom('−', 'Zoom out', () => { s.cam.zoomBy(1 / 1.25); s.bump(); }), zoom('⟲', 'Back to the starting view', () => { s.cam.setView('tilt'); s.fit3d(); }), zoom('+', 'Zoom in', () => { s.cam.zoomBy(1.25); s.bump(); })]
        : [zoom('−', 'Zoom out', () => { s.view.zoomAt(1 / 1.25, s.view.w / 2, s.view.h / 2); s.bump(); }), zoom('⤢', 'Fit everything in view', () => s.fit()), zoom('+', 'Zoom in', () => { s.view.zoomAt(1.25, s.view.w / 2, s.view.h / 2); s.bump(); })],
      showChips: Lab.SHOW.filter(([k]) => s.vis(k) && !(k === 'arms' && s.scene === 'ramp')).map(([k, label, title]) => ({ label, title, style: UI.chip(s.show[k] && !(k === 'values' && s.hidden)),   // (lit always means on the picture)
        onClick: app.run(() => { if (k === 'values' && s.hidden) { s.hide(false); s.show.values = true; s.bump(); } else s.toggleShow(k); }) })),
      graphTabs: s.vis('graphs') ? [...Graphs.TABS[s.scene], ['off', 'Off', 'Hide the graphs']].filter(([k]) => s.hasGraph(k)).map(([k, label, title]) => ({ label, title, style: UI.chip(s.graph === k), onClick: app.run(() => s.setGraph(k)) })) : [],
      graphStyle: (s.graph === 'off' || !s.vis('graphs') ? 'display:none;' : 'display:block;') + 'width:100%;height:' + Graphs.H + 'px;margin-top:7px;border-radius:10px;cursor:ew-resize;touch-action:none;',
      hasGraphs: s.vis('graphs'), graphHint: s.graph === 'off' || !s.vis('graphs') ? '' : s.graph === 'torques' ? 'Drag P on the beam to change the point.' : 'Drag along the graphs to go back in time.' }; }

  share() { const app = this.app, st = this.ui;
    return { showShare: !!st.showShare, onCloseShare: () => app.setState({ showShare: false }), shareUrl: st.showShare ? TaskLink.url(this.lab, st.shareHide) : '', onCopyShare: () => app.copyShare(), copyLabel: st.shareCopied ? 'Copied' : 'Copy',
      copyBtnStyle: "min-width:86px;flex:none;font-family:'Source Sans 3',sans-serif;font-size:12px;font-weight:700;padding:9px 15px;border-radius:8px;cursor:pointer;border:1px solid " + (st.shareCopied ? '#2f8f56' : 'rgba(224,184,90,0.5)') + ';background:' + (st.shareCopied ? '#2f8f56' : 'rgba(191,138,30,0.3)') + ';color:#fff;',
      shareHide: !!st.shareHide, onToggleShareHide: () => app.setState((x) => ({ shareHide: !x.shareHide, shareCopied: false })), selectAll: (e) => e.target.select() }; }

  info() { const app = this.app;
    return { showInfo: !!this.ui.showInfo, onCloseInfo: () => app.setState({ showInfo: false }), infoFormulas: [
      { expr: '\\vec\\tau = \\vec r \\times \\vec F', desc: 'torque as a vector: right-hand rule. Point your fingers along r, curl them toward F: your thumb points along τ. Its magnitude is r F sin φ' },
      { expr: '\\vec\\tau_{\\text{net}} = I\\vec\\alpha,\\ \\ \\vec L = I\\vec\\omega', desc: 'α points along the net torque; ω, α, L and τ all lie along the axle, perpendicular to the plane of the turning' },
      { expr: '\\tau = r F \\sin\\phi', desc: 'torque: how hard a force turns something; φ is the angle between the radius and the force, so r sin φ is the lever arm r⊥' },
      { expr: '\\tau_{\\text{net}} = I \\alpha', desc: 'Newton’s second law for turning (counterclockwise +)' },
      { expr: 'I = \\textstyle\\sum m r^2', desc: 'moment of inertia of point masses; it adds up for a combination' },
      { expr: 'I = c\\,MR^2', desc: 'c = ½ disk, 1 ring or hoop, ⅖ solid sphere, ⅔ hollow sphere; a rod about its middle: (1/12) ML²' },
      { expr: '\\omega = \\omega_0 + \\alpha t,\\ \\ \\theta = \\omega_0 t + \\tfrac12 \\alpha t^2', desc: 'turning with a steady α (θ in radians)' },
      { expr: 'K_{\\text{rot}} = \\tfrac12 I \\omega^2', desc: 'kinetic energy of turning' },
      { expr: 'L = I\\omega', desc: 'angular momentum; with no torque from outside, L stays the same: I₁ω₁ = I₂ω₂' },
      { expr: 'v = R\\omega,\\ \\ a = \\dfrac{g\\sin\\theta}{1 + c}', desc: 'rolling without slipping down a ramp: the same for any mass or size of one shape' },
      { expr: '\\textstyle\\sum F = 0,\\ \\ \\sum \\tau = 0', desc: 'static equilibrium: the torques cancel about every point, so pick the one that makes the sums easiest' }].filter((x, i) => !this.lab.staged || Stage.INFO[i] <= this.lab.stage) }; }

  bugForm() { const app = this.app, st = this.ui, res = st.bugResult || '';
    return { showBug: !!st.showBug, onCloseBug: () => app.setState({ showBug: false }), stopBug: (e) => e.stopPropagation(), onBugText: (e) => app.setState({ bugText: e.target.value }), onBugEmail: (e) => app.setState({ bugEmail: e.target.value }),
      onSubmitBug: () => app.submitBug(), bugBtnLabel: st.bugSending ? 'Sending…' : 'Send report',
      bugBtnStyle: "flex:none;font-family:'Source Sans 3',sans-serif;font-size:12px;font-weight:700;padding:9px 15px;border-radius:8px;cursor:pointer;border:1px solid rgba(255,255,255,0.28);background:rgba(255,255,255,0.14);color:#fff;opacity:" + (st.bugSending ? '0.6' : '1') + ';',
      bugMsg: res.replace(/^(ok|err):/, ''), bugMsgColor: res.slice(0, 3) === 'ok:' ? '#7fd1a4' : '#f0a5a5' }; }
}
