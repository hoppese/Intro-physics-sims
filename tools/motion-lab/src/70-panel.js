// =====================================================================
// Panel -- the page around the canvas: the activities, each one's settings
// (targets to match, the two cars, the pieces of a program, the motion-diagram
// cases, the toss and launch games), the worked numbers (when and where the cars meet; each piece's Δx and
// final v_x; the signs of v_x and a_x), the clock and toolbar, the throttle, and
// the overlays. It reads the Sim and calls back into the app; it never changes the
// physics itself.
// =====================================================================
const UI = {
  chip: (on) => (on == null ? '' : '--lit:' + (on ? 1 : 0) + ';') + "font-family:'Source Sans 3',sans-serif;font-size:11px;font-weight:600;padding:4px 10px;border-radius:999px;cursor:pointer;border:1px solid " + (on ? '#bf8a1e' : '#d7dbe0') + ';background:' + (on ? '#f6f0db' : '#fff') + ';color:' + (on ? '#7a5a12' : '#525a63') + ';',
  pick: (on) => (on == null ? '' : '--lit:' + (on ? 1 : 0) + ';') + "display:flex;align-items:center;gap:9px;width:100%;font-family:'Source Sans 3',sans-serif;font-size:12.5px;font-weight:600;padding:7px 10px;border-radius:8px;cursor:pointer;text-align:left;border:1px solid " + (on ? '#bf8a1e' : '#e4e8ec') + ';background:' + (on ? '#f6f0db' : '#fff') + ';color:' + (on ? '#6b4f10' : '#3a414a') + ';',
  tool: (on) => (on == null ? '' : '--lit:' + (on ? 1 : 0) + ';') + 'font-size:11px;font-weight:700;height:26px;padding:0 9px;display:flex;align-items:center;gap:3px;border-radius:6px;cursor:pointer;white-space:nowrap;border:1px solid ' + (on ? '#bf8a1e' : '#d7dbe0') + ';background:' + (on ? '#f6f0db' : '#fff') + ';color:' + (on ? '#7a5a12' : '#3a414a') + ';',
  sq: 'font-size:12px;font-weight:700;width:26px;height:26px;display:flex;align-items:center;justify-content:center;border-radius:6px;cursor:pointer;border:1px solid #d7dbe0;background:#fff;color:#3a414a;',
  act: (kind) => "font-family:'Source Sans 3',sans-serif;font-size:12px;font-weight:700;padding:4px 11px;border-radius:8px;cursor:pointer;border:1px solid " + (kind === 'go' ? '#2f8f56;background:#e9f6ee;color:#226b40;' : kind === 'warn' ? '#d7a8a8;background:#fbefef;color:#93343c;' : '#d7dbe0;background:#fff;color:#3a414a;'),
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
  static NOTES = {
    match: { sprintV: 'Weekly Sprint, an x–t graph: steer by velocity. Its clock starts by itself; set the cart’s velocity with the Throttle (hold → or ← to change it steadily, ↓ to stop). Dragging the cart does nothing here.',
      sprintA: 'Weekly Sprint, a v–t graph: steer by acceleration. The cart starts rolling at the target’s first velocity and its clock starts by itself; set the Pedal (→ and ← step it by 0.05 m/s², ↓ or 0 releases it). While aₓ is held, vₓ keeps changing.',
      driveX: 'Steer by position: press ▶ Run, then drag the cart along the track, as if walking in front of a motion sensor (let go and it stops). The score compares your graph with the gold target over the 10 s.',
      driveV: 'Steer by velocity: press ▶ Run and set the cart’s velocity with the Throttle (hold → or ← to change it steadily, ↓ to stop). The score compares your graph with the gold target over the 10 s.',
      driveVSpring: 'Steer by velocity: press ▶ Run and push the Throttle: right for +x, left for −x. Let go and it springs back to zero, so the cart stops. To hold a steady velocity, click the scale under the lever (or hold Shift as you let go, or press Hold); → and ← step a held velocity by 0.05 m/s, ↓ or 0 goes back to zero. The score compares your graph with the gold target over the 10 s.',
      driveASpring: 'Steer by acceleration: the cart starts rolling at the target’s first velocity. Push the Pedal (the cart’s acceleration): let go and it springs back to aₓ = 0, and the cart keeps the velocity it has. To hold a steady acceleration, click the scale under the lever (or hold Shift as you let go, or press Hold); → and ← step it by 0.05 m/s², ↓ or 0 goes back to zero. The score compares your graph with the gold target over the 10 s.',
      sprintVSpring: 'Weekly Sprint, an x–t graph: steer by velocity. Its clock starts by itself. Push the Throttle and it springs back to zero when you let go; click its scale to hold a velocity (→ and ← step it, ↓ or 0 goes back to zero). Dragging the cart does nothing here.',
      sprintASpring: 'Weekly Sprint, a v–t graph: steer by acceleration. The cart starts rolling at the target’s first velocity and its clock starts by itself. Push the Pedal and it springs back to aₓ = 0 when you let go; click its scale to hold an acceleration (→ and ← step it, ↓ or 0 goes back to zero).',
      driveA: 'Steer by acceleration: the cart starts rolling at the target’s first velocity. Set the Pedal (the cart’s acceleration), press ▶ Run and adjust it (→ and ← step it by 0.05 m/s², ↓ or 0 releases it). While aₓ is held, vₓ keeps changing. The score compares your graph with the gold target over the 10 s.',
      sketch: 'Watch the cart move (▶ Run; drag along the graphs to replay any moment), then draw its graph by pressing and dragging on the graph marked for it. Check shows the real graph, how close you were, and a pale cart that moves as your sketch says (▶ Run plays them both).' },
    cars: 'Each car keeps its acceleration, except that a braking car (aₓ opposite to vₓ) slows to a stop and stays there: nothing pushes it backward. A car starting from rest with aₓ ≠ 0 speeds up. Where the x–t graphs cross, the cars meet.',
    program: 'Build the motion from pieces: of constant acceleration (in each, vₓ changes by aₓ Δt, the area under a–t), or of constant velocity (in each, x changes by vₓ Δt, the area under v–t). The other graphs follow.',
    diagram: 'A dot every 0.5 s: dots far apart mean fast. When vₓ and aₓ have the same sign it speeds up; opposite signs, it slows down. At a turning point vₓ = 0, but aₓ is not.',
    toss: 'Straight up and down, no air resistance: y up from the ground, so the acceleration is −g the whole time: on the way up, at the top and on the way down. In a game, your first toss at a target is the scored one; after that, practice as much as you like or take a new target.',
    launch: 'Two motions at once, no air resistance. Across: nothing pushes, so vₓ never changes (aₓ = 0). Up and down: the acceleration is −g the whole time, just as for a ball tossed straight up. The strobe dots are equal times apart. In a game, your first launch at a target is the scored one; after that, practice as much as you like or take a new target.' };
  // what the line under the canvas shows: short enough for two lines on a phone (the full note above is its tooltip).
  // On a touch screen (no keyboard to hand) the drive note leaves out the arrow keys.
  static SHORT = {
    match: { sprintV: 'x–t graph: steer by velocity with the Throttle (or hold → ←; ↓ stops).', sprintVTouch: 'x–t graph: steer by velocity with the Throttle.',
      sprintA: 'v–t graph: steer by acceleration with the Pedal (→ ← step, ↓ releases).', sprintATouch: 'v–t graph: steer by acceleration with the Pedal.',
      driveX: 'Press ▶ Run, then drag the cart along the track, as if walking in front of a motion sensor.',
      driveV: 'Press ▶ Run, then set the velocity with the Throttle (or hold → ←; ↓ stops).', driveVTouch: 'Press ▶ Run, then set the velocity with the Throttle.',
      driveVSpring: 'Push the Throttle; it springs back to zero. To hold a velocity, click the scale or let go with Shift (← → step, ↓ zero, Space runs).', driveVSpringTouch: 'Push the Throttle; it springs back to zero. To hold a velocity, tap the scale or turn on Hold.',
      driveASpring: 'Push the Pedal (aₓ); it springs back to zero. To hold it, click the scale or let go with Shift (← → step, ↓ zero, Space runs).', driveASpringTouch: 'Push the Pedal (aₓ); it springs back to zero. To hold it, tap the scale or turn on Hold.',
      sprintVSpring: 'x–t graph: steer by velocity with the Throttle. Click its scale to hold (← → step, ↓ zero).', sprintVSpringTouch: 'x–t graph: steer by velocity with the Throttle. Tap its scale to hold.',
      sprintASpring: 'v–t graph: steer by acceleration with the Pedal. Click its scale to hold (← → step, ↓ zero).', sprintASpringTouch: 'v–t graph: steer by acceleration with the Pedal. Tap its scale to hold.',
      driveA: 'The cart starts rolling. Set the Pedal (aₓ), press ▶ Run, adjust (→ ← step, ↓ releases).', driveATouch: 'The cart starts rolling. Set the Pedal (aₓ), press ▶ Run and adjust it.',
      sketch: 'Watch the cart (▶ Run), then press and drag on the marked graph to draw it. Check shows how close you were.' },
    cars: 'Each car keeps its acceleration, but a braking car stops and stays put. Where the x–t graphs cross, the cars meet.',
    program: 'Build the motion from pieces of constant acceleration (vₓ changes by aₓ Δt) or constant velocity (x changes by vₓ Δt).',
    diagram: 'A dot every 0.5 s: far apart means fast. Same signs of vₓ and aₓ: speeding up; opposite signs: slowing down.',
    toss: 'No air resistance, y up: the acceleration is −g the whole time, on the way up, at the top and on the way down.',
    launch: 'No air resistance. Across, vₓ never changes (aₓ = 0); up and down, the acceleration is −g, as for a ball tossed straight up.' };
  // a touch screen with no mouse (a phone or tablet): the arrow-key hints are left out there
  // 1st, 2nd, 3rd, 4th … 11th, 12th, 13th … 21st
  static ordinal(k) { const m = k % 100, e = m >= 11 && m <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' })[k % 10] || 'th'; return k + e; }
  static touch() { try { return typeof matchMedia === 'function' && matchMedia('(hover: none) and (pointer: coarse)').matches; } catch (e) { return false; } }
  static TEX = { x: 'x', v: 'v_x', a: 'a_x' };

  constructor(app) { this.app = app; }
  get sim() { return this.app.sim; }
  get ui() { return this.app.state; }
  // a bench task (?task=1, 66-task.js), if the page opened the bench for one; not Sim.task (drive or sketch)
  get bt() { return this.app.bench || null; }
  can(id, key) { const t = this.bt; return !t || t.can(id, key); }
  hides(k) { const t = this.bt; if (k === 'clock' && this.live) return true; return !!t && t.rules.hides(k); }
  // a weekly sprint (?sprint=1, 68-sprint.js) while its graphs are being driven: like a task, nothing may be chosen,
  // and the clock is the sprint's (no Run, Pause, ↺ or slow motion)
  get sp() { return this.app.sprint || null; }
  get live() { return !!this.sp && this.sp.live; }
  // what the bench shows now, under its title; and what the two cars of a story are
  names() { const s = this.sim, w = (Sim.CARS.find((c) => c.key === s.carsKey) || {}).who || ['Car', 'Car'];
    return { subtitle: s.mode === 'launch' ? 'Projectile motion: across and up at the same time' : s.mode === 'toss' ? 'Free fall: straight up and down' : this.sim.has('acc') ? 'Position, velocity and acceleration along a line' : Stage.SUBTITLE, carNameA: w[0] + ' A', carNameB: w[1] + ' B' }; }
  all() { const own = !!this.bt || this.live; return { benchMode: own, openLab: !own, actFree: !own && this.sim.has('activities'), actFixed: own || !this.sim.has('activities'), ...this.sprint(), ...this.names(), ...this.header(), ...this.activities(), ...this.match(), ...this.cars(), ...this.program(), ...this.diagram(), ...this.toss(), ...this.launch(), ...this.now(), ...this.toolbar(), ...this.share(), ...this.info(), ...this.bugForm(), stop: (e) => e.stopPropagation() }; }

  header() { const app = this.app, st = this.ui;
    const row = (a) => "display:flex;align-items:center;gap:8px;width:100%;font-family:'Source Sans 3',sans-serif;font-size:12.5px;font-weight:600;color:#dbe6ef;background:" + (a ? 'rgba(191,138,30,0.36)' : 'transparent') + ';border:none;border-radius:7px;padding:8px 9px;cursor:pointer;text-align:left;';
    const side = (a) => "display:flex;align-items:center;gap:9px;width:100%;font-family:'Source Sans 3',sans-serif;font-size:13px;font-weight:600;color:#dbe6ef;background:" + (a ? 'rgba(191,138,30,0.36)' : 'rgba(255,255,255,0.05)') + ';border:1px solid ' + (a ? 'rgba(224,184,90,0.6)' : 'rgba(255,255,255,0.08)') + ';border-radius:8px;padding:9px 11px;cursor:pointer;text-align:left;';
    const dot = (a) => (a ? 'display:inline-block;width:7px;height:7px;border-radius:50%;background:#e0b85a;flex:none;' : 'display:inline-block;width:7px;height:7px;flex:none;');
    const mk = (icon, label, onClick, active) => ({ icon, label, onClick, rowStyle: row(active), sideStyle: side(active), dotStyle: dot(active) });
    const bug = mk('🐞', 'Submit bug', () => app.setState({ showBug: true, menuOpen: false, bugText: '', bugEmail: '', bugResult: '', bugSending: false })), info = mk('ⓘ', 'Info', () => app.setState((x) => ({ showInfo: !x.showInfo, menuOpen: false })), !!st.showInfo);
    // (a bench task keeps the student in the task: no other sims, no share link; the open bench is a new tab)
    const menuItems = this.bt ? [info, mk('↺', 'Reset the task', () => { app.benchReset(); app.setState({ menuOpen: false }); }),
      mk('⤢', 'Open the full bench (ungraded)', () => { try { window.open(location.pathname, '_blank', 'noopener'); } catch (e) {} app.setState({ menuOpen: false }); }), bug]
      : [mk('←', 'All sims', () => { try { window.open('../', '_blank', 'noopener'); } catch (e) {} }), info,
      mk('↗', 'Share link', () => app.setState({ showShare: true, menuOpen: false, shareCopied: false })), bug];
    return { big: app.big, menuItems, menuOpen: !!st.menuOpen, ...((all) => ({
      // (staged controls, 67-stage.js: a page that opened the bench with only what it needs still has everything one press away)
      showStageBtn: this.sim.stage > 0, stagePressed: all ? 'true' : 'false', stageTitle: all ? 'Back to the controls this page needs' : 'Show every control of the bench', onToggleStage: app.run(() => { this.sim.setAll(!all); app.setState({ openMenu: null }); }),
      stageBtnStyle: "display:flex;align-items:center;justify-content:center;font-family:'Source Sans 3',sans-serif;font-size:11.5px;font-weight:600;padding:6px 10px;border-radius:8px;cursor:pointer;white-space:nowrap;border:1px solid " + (all ? 'rgba(240,200,96,0.8)' : 'rgba(255,255,255,0.22)') + ';background:' + (all ? 'rgba(191,138,30,0.45)' : 'transparent') + ';color:' + (all ? '#fff3cf' : '#cfe0f2') + ';' }))(this.sim.allControls), onToggleMenu: () => app.setState((x) => ({ menuOpen: !x.menuOpen })), onCloseMenu: () => app.setState({ menuOpen: false }),
      menuBtnStyle: 'display:flex;align-items:center;justify-content:center;width:32px;height:30px;font-size:16px;border-radius:8px;cursor:pointer;border:1px solid ' + (st.menuOpen ? 'rgba(224,184,90,0.7)' : 'rgba(255,255,255,0.28)') + ';background:' + (st.menuOpen ? 'rgba(191,138,30,0.32)' : 'rgba(255,255,255,0.08)') + ';color:#cfe0f2;' }; }

  // a drop-down: a button showing the current choice ▾, opening a list (Esc or a click elsewhere closes it). items: [{ key, icon, label, tag, title, pick }]
  menu(id, items, current) { const app = this.app, open = this.ui.openMenu === id, cur = items.find((it) => it.key === current) || { icon: '', label: 'Your own setup', tag: '' };
    return { open, icon: cur.icon, artStyle: Sim.art(cur.key, 24), label: cur.label, tag: cur.tag || '', onToggle: () => app.setState((x) => ({ openMenu: x.openMenu === id ? null : id, menuOpen: false })), onClose: () => app.setState({ openMenu: null }),
      btnStyle: "display:flex;align-items:center;gap:8px;width:100%;font-family:'Source Sans 3',sans-serif;font-size:13px;font-weight:700;padding:6px 10px;border-radius:9px;cursor:pointer;text-align:left;border:1px solid " + (open ? '#bf8a1e' : '#d3d8dd') + ';background:' + (open ? '#f6f0db' : '#fff') + ';color:#3a414a;box-shadow:0 1px 2px rgba(0,0,0,0.05);',
      items: items.map((it) => ({ icon: it.icon, artStyle: Sim.art(it.key, 30) + 'margin-right:8px;', label: it.label, tag: it.tag || '', sub: it.sub || '', title: it.title || '', style: UI.pick(it.key === current).replace('border:1px solid #e4e8ec', 'border:1px solid transparent').replace('padding:7px 10px', 'padding:6px 9px'),
        onClick: () => { it.pick(); app.setState({ openMenu: null }); app.refresh(); } })) }; }
  // the note's key for Match: sketch, the steering (driveX, driveV, driveA), or in a running sprint sprintV / sprintA (no ▶ Run
  // to press); with the lever that springs back, driveVSpring and so on
  matchKey() { const s = this.sim; return s.task !== 'drive' ? s.task : (this.live && s.steer !== 'x' ? 'sprint' : 'drive') + s.steer.toUpperCase() + (s.hasLever && s.springy ? 'Spring' : ''); }
  activities() { const app = this.app, s = this.sim, mk = this.matchKey(), early = !s.has('acc') && Stage.NOTE[s.mode], full = early || (s.mode === 'match' ? Panel.NOTES.match[mk] : Panel.NOTES[s.mode]),
      short = early || (s.mode === 'match' ? (Panel.touch() && Panel.SHORT.match[mk + 'Touch']) || Panel.SHORT.match[mk] : Panel.SHORT[s.mode]);
    return { actMenu: this.menu('act', Sim.ACTIVITIES.map(([k, label, icon]) => ({ key: k, label, icon, pick: () => s.choose(k) })), s.mode),
      isMatch: s.mode === 'match', isCars: s.mode === 'cars', isProgram: s.mode === 'program', isDiagram: s.mode === 'diagram', isToss: s.mode === 'toss', isLaunch: s.mode === 'launch',
      note: (this.bt && this.bt.notice) || short, noteFull: full }; }

  // a number field with its slider: spec { label, tex, unit, min, max, step }, the value, what to call on a change; `id` keeps a half-typed draft
  // (fixed: a bench task does not let it change, so it shows as a plain value, with no box or slider)
  field(spec, v, set, id, fixed, of) { const app = this.app, d = this.ui.draft, dec = Panel.places(v, spec.step >= 1 ? 0 : spec.step >= 0.1 ? 1 : 2), shown = Fmt.fix(v, dec);
    return { label: spec.label || '', aria: A11y.name(spec.label, spec.unit) + (of || ''), title: (spec.label || '') + ' (' + spec.min + ' to ' + spec.max + ' ' + spec.unit + ')', tex: spec.tex, unit: spec.unit, min: spec.min, max: spec.max, step: spec.step, value: String(v), text: d && d.id === id ? d.text : shown.replace('−', '-'),     // (a number box wants an ASCII minus)
      isInput: !fixed, isFixed: !!fixed, fixedText: shown,
      onSlide: (e) => { set(e.target.value); app.refresh(); }, ...typedBox(app, spec, 'draft', (text) => ({ id, text }), set) }; }
  // decimals to show: the step's, or more (up to 3) for a typed value that has them (7.1 s in a box that steps by 1 s is 7.1, not 7)
  static places(v, dec) { for (let k = dec; k < 3; k++) if (Math.abs(v * 10 ** k - Math.round(v * 10 ** k)) < 1e-6) return k; return 3; }

  // ---- match the graph ----
  match() { const app = this.app, s = this.sim; if (s.mode !== 'match') return { targetMenu: this.menu('target', [], null), taskChips: [], sketchChips: [], steerChips: [], hasSteerChips: false, hasSteerNote: false, steerNote: '', isDriving: false, isSketching: false, matchScore: '', matchVerdict: '', scoreStyle: '', targetHead: '', onCheck: () => {}, onClearSketch: () => {}, checkStyle: '', clearStyle: '', ...this.throttleVals() };
    const stars = (n) => '★'.repeat(n) + '☆'.repeat(3 - n), how = { v: 'steer by velocity', a: 'steer by acceleration' };
    // (each target says which steering it is matched with: a different quantity from its own graph)
    const targetMenu = this.menu('target', TARGETS.filter((T) => s.has('steer') || T.kind === 'x' || T.key === s.targetKey).map((T) => ({ key: T.key, label: T.name, icon: T.kind === 'x' ? 'x–t' : 'v–t', tag: stars(T.stars), sub: s.task === 'drive' ? how[Sim.steerFor(T)] : '', title: (T.kind === 'x' ? 'An x–t' : 'A v–t') + ' graph, difficulty ' + T.stars + ' of 3' + (s.task === 'drive' ? '; ' + how[Sim.steerFor(T)] : ''), pick: () => s.setTarget(T.key) })), s.targetKey);
    if (s.targetKey === 'custom') Object.assign(targetMenu, { icon: s.target.kind === 'x' ? 'x–t' : 'v–t', label: s.target.name, tag: '' });      // (a set-up's own target: no name in the menu)
    const r = s.result, has = r && isFinite(r.pct);
    return { targetMenu, isDriving: s.driving, isSketching: s.sketching, targetHead: s.driving ? 'Graph to match' : 'Motion to watch',
      taskChips: this.bt || this.live ? [] : [['drive', 'Drive the cart'], ['sketch', 'Sketch the graph']].map(([k, label]) => ({ label, style: UI.chip(s.task === k), onClick: app.run(() => s.setTask(k)) })),
      ...this.steerVals(),
      sketchChips: this.bt || this.live ? [] : [['x', 'Sketch x–t'], ['v', 'Sketch v–t']].map(([k, label]) => ({ label, style: UI.chip(s.sketchOf === k), onClick: app.run(() => s.setSketchOf(k)) })),
      onCheck: app.run(() => s.check()), onClearSketch: app.run(() => s.clearSketch()), checkStyle: UI.act('go'), clearStyle: UI.act(),
      matchScore: this.hides('score') ? '–' : has ? r.pct + ' %' : s.driving && s.liveScore ? s.liveScore.pct + ' %' : '–', matchVerdict: this.hides('score') ? 'Hidden for this task' : has ? verdict(r.pct) : s.driving ? (s.playing ? 'so far' : 'Run to score a try') : (r && r.short ? 'Sketch across the whole 10 s first' : 'Draw, then Check'),
      scoreStyle: "font-family:'JetBrains Mono',monospace;font-size:19px;font-weight:700;color:" + (has ? (r.pct >= 75 ? '#2a7f4c' : '#8f6a0a') : '#66707a') + ';',
      ...this.throttleVals() }; }
  // ---- the Weekly Sprint panel (only with ?sprint=1): the quiet line, Ready (nickname, claim code, bronze goal, Start),
  // the running sprint, and the end (score, best this week, bronze, and the board: Top score, Most improved, how many
  // earned bronze, class total, players; never anyone else's place outside the medals; the player's own place when the board sends it). After the Friday 5 p.m. close, or
  // for an earlier week: practice only, nothing sent ----
  sprint() { const app = this.app, P = this.sp, off = { spOn: false, spLine: '', spReady: false, spRun: false, spDone: false };
    if (!P) return off;
    const st = P.state, me = P.me || {}, ev = P.event || {}, n = (x) => Number(x || 0).toLocaleString('en-US'), pts = (x) => n(x) + (x === 1 ? ' point' : ' points');
    const secs = Number(ev.seconds) || 180, len = secs % 60 === 0 ? secs / 60 + (secs === 60 ? ' minute' : ' minutes') : secs + ' seconds', th = Number(ev.threshold) || 0, pr = !!P.practice;
    const out = { ...off, spOn: true, spLine: st === 'checking' ? 'Looking for this week\u2019s Weekly Sprint\u2026' : st === 'closed' ? 'No graph-matching sprint this week' : '',
      spReady: st === 'ready', spRun: st === 'running' || st === 'sending', spDone: st === 'done', spMsg: P.msg || '', spHasMe: !pr, spAnon: !pr && !me.linked,
      spBtn: UI.act('go').replace('font-size:12px', 'font-size:13px').replace('padding:4px 11px', 'padding:6px 14px'), spBtn2: UI.act(), spTitle: pr ? 'Weekly Sprint \u00b7 practice only' : 'Weekly Sprint' };
    if (st === 'ready') Object.assign(out, { spNick: me.nick || '', spCode: me.code || '', spLinked: me.linked ? 'linked to My grade' : '',
      spIntro: (pr ? 'This sprint is closed, so nothing is sent. ' : '') + 'Drive as many graphs as you can in ' + len + ', each once. Each one scores up to 100 points; your score is the total.',
      spClose: pr ? 'Closed Friday 5 p.m. The Weekly Sprint is open Monday to Friday 5 p.m.' : Sprint.closeWords(ev.closes, P.clock()) + '.',
      spGoal: !th ? '' : pr ? 'This week\u2019s bronze goal was ' + pts(th) + ' in one sprint.' : me.bronze ? 'Bronze earned this week (1 point).' : 'Bronze: ' + pts(th) + ' in one sprint earns 1 point.',
      spBest: pr ? '' : me.runs > 0 ? 'Your best this week: ' + pts(me.best) + '.' : 'Your best this week: not played yet.', spStartLabel: P.busy ? 'Starting\u2026' : pr ? '\u25b6 Practice' : '\u25b6 Start the sprint',
      onSpStart: () => { P.start(); } });
    if (out.spRun) { const L = Math.ceil(P.left), m = Math.floor(L / 60), sec = L % 60;
      Object.assign(out, { spClock: st === 'sending' ? '0:00' : m + ':' + String(sec).padStart(2, '0'), spGraph: st === 'sending' ? 'Time!' : 'Graph ' + (P.i + 1),
        spPoints: pts(P.points), spMatched: P.matched + ' of ' + P.driven + ' matched', spLast: st === 'sending' ? (pr ? 'Practice: nothing is sent.' : 'Sending your score\u2026') : P.last ? 'Graph ' + P.last.n + ': ' + P.last.pct + ' %' : 'Match each graph as closely as you can.' }); }
    if (st === 'done') { const o = P.out || {}, b = o.board || null, imp = b && Array.isArray(b.improved) ? b.improved.slice(0, 2) : [], col = { gold: '#c99a1c', silver: '#8d96a3', bronze: '#b0703a' };
      // Top score: as many rows as the board sends (today `top`, gold and silver; soon `podium`, the top three), then the
      // player's own row (`board.me`, { place, of }, sent only to them) when they are not already among them
      const pod = b ? (Array.isArray(b.podium) ? b.podium : Array.isArray(b.top) ? b.top : []) : [], top = pod.filter((t) => t && typeof t.nick === 'string').slice(0, 10);
      const mine = top.some((t) => t.nick === me.nick), bm = b && b.me && typeof b.me === 'object' && Number.isInteger(b.me.place) && b.me.place > top.length && !mine && !o.practice ? b.me : null;
      const dot = (c) => 'display:inline-flex;align-items:center;justify-content:center;min-width:18px;height:18px;padding:0 3px;box-sizing:border-box;border-radius:9px;flex:none;font-size:10.5px;font-weight:800;color:#fff;background:' + c + ';';
      const rows = top.map((t, i) => ({ place: String(Number.isInteger(t.place) ? t.place : i + 1), nick: t.nick, best: n(t.best), you: t.nick === me.nick ? 'you' : '', dot: dot(col[t.medal] || col.silver), row: 'display:flex;align-items:center;gap:8px;font-size:12.5px;color:#23262b;' }));
      if (bm) rows.push({ place: String(bm.place), nick: String(me.nick || ''), best: n(o.best), you: 'you', dot: dot('#8a929b'), row: 'display:flex;align-items:center;gap:8px;font-size:12.5px;color:#23262b;border-top:1px dashed #d7dbe0;padding-top:4px;' });
      const tgt = b ? Number(b.target) || 0 : 0, tot = b ? Number(b.total) || 0 : 0, pct = tgt ? Math.min(100, Math.round(100 * tot / tgt)) : 0;
      Object.assign(out, { spScore: pts(o.score), spMatchedTxt: o.right + ' of ' + o.asked + (o.asked === 1 ? ' graph' : ' graphs') + ' matched at 80 % or better', spNew: !!o.improved && !o.failed,
        spBestTxt: o.practice ? 'Practice only: not sent.' + (o.goal ? (o.reached ? ' That reaches the bronze goal (' + pts(o.goal) + ').' : ' The bronze goal was ' + pts(o.goal) + '.') : '') : 'Your best this week: ' + pts(o.best) + (bm && Number.isInteger(bm.of) ? ' (' + Panel.ordinal(bm.place) + ' of ' + bm.of + ')' : '') + '.' + (o.bronze ? ' Bronze earned (1 point).' : th ? ' Bronze: ' + pts(th) + ' in one sprint.' : ''),
        spHasBoard: !!b, spRetry: !!o.failed && !!o.retry, onSpRetry: () => { P.send(); },
        spTop: rows,
        spNoTop: b && !rows.length ? 'Nobody on the board yet.' : '', spJump: imp.length ? 'Most improved: ' + imp.map((t) => t.nick + (t.nick === me.nick ? ' (you)' : '') + ' +' + n(t.by)).join(', ') : '',
        spBronzeTxt: b && th ? n(b.bronze) + (b.bronze === 1 ? ' player has' : ' players have') + ' earned bronze this week.' : '',
        spTotal: b ? 'Class total: ' + n(tot) + (tgt ? ' of ' + n(tgt) : '') + ' graphs matched' + (b.reached ? '. Target reached!' : '') : '',
        spBar: 'display:block;height:100%;border-radius:999px;background:' + (b && b.reached ? '#2f8f56' : '#bf8a1e') + ';width:' + pct + '%;',
        spPlayers: b ? (b.players === 1 ? '1 player this week' : n(b.players) + ' players this week') : '',
        onSpAgain: () => { P.start(); }, onSpClose: () => { P.close(); }, spAgainLabel: P.busy ? 'Starting\u2026' : pr ? '\u25b6 Practice again' : '\u25b6 Sprint again' }); }
    return out; }
  // ---- how the cart is steered: the switch (open bench only; a bench task and the sprint fix it), and one control row under
  // the canvas for the steering chosen: a line for dragging, the throttle, or the pedal ----
  steerVals() { const app = this.app, s = this.sim, open = s.driving && !this.bt && !this.live && s.has('steer'), k = s.steer, kind = s.driving ? s.target.kind : '';
    const same = s.driving && k === kind;
    return { steerChips: open ? Sim.STEERS.map(([key, label]) => ({ label, title: key === 'x' ? 'Drag the cart: you set its position' : key === 'v' ? 'The Throttle: you set its velocity' : 'The Pedal: you set its acceleration', style: UI.chip(k === key), onClick: app.run(() => s.setSteer(key)) })) : [], hasSteerChips: open,
      hasSteerNote: same, steerNote: same ? 'You steer the same quantity this graph shows: that is just tracing. Try ' + (kind === 'x' ? 'Velocity' : 'Acceleration') + '.' : '' }; }
  throttleVals() { const app = this.app, s = this.sim, d = s.driver;
    return { ...this.leverVals(), thrText: Fmt.fix(d.drag != null ? d.v : d.cmd, 2) + ' m/s', pedText: Fmt.fix(d.pedal, 2) + ' m/s²',
      isSteerX: s.driving && s.steer === 'x', isSteerV: s.driving && s.steer === 'v', isSteerA: s.driving && s.steer === 'a' }; }
  // ---- the lever under the canvas (the Throttle, vₓ, or the Pedal, aₓ), with ▶ Run and the way back to zero beside it ----
  // the scale's marks: one every 0.05, longer every 0.1, longest at the numbered ones (0 to n steps of 0.05, drawn once)
  static marks(n) { let d = ''; for (let i = 0; i <= n; i++) { const k = i - n / 2, h = k % 10 === 0 ? 7 : k % 2 === 0 ? 4.5 : 2.5; d += 'M' + i + ' 0V' + h; }
    return 'url("data:image/svg+xml,' + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 " + n + " 7' preserveAspectRatio='none'><path d='" + d + "' stroke='#7b858f' stroke-width='1' vector-effect='non-scaling-stroke' fill='none'/></svg>") + '")'; }
  static MARKS = { v: Panel.marks(60), a: Panel.marks(40) };
  leverVals() { const app = this.app, s = this.sim, d = s.driver, on = s.hasLever, a = s.steer === 'a', L = s.leverSpec, held = s.held, col = a ? '#c2410c' : '#2f8f56', ink = a ? '#9a3412' : '#226b40';
    if (!on) return { hasLever: false, lvHasRun: false, lvHasHold: false, lvNumbers: [], hasLeverChips: false, leverChips: [] };
    const unit = a ? ' m/s²' : ' m/s', num = Fmt.fix(!a && d.drag != null ? d.v : L.val, 2), val = (/[1-9]/.test(num) && L.val > 0 ? '+' : '') + num + unit, f = clamp(L.val / L.max, -1, 1), pos = (x) => 'calc(' + 50 * (1 + x) + '% - ' + 14 * x + 'px)';
    const ease = d.pushing || d.back ? '' : 'transition:left .12s ease-out;', sized = (x) => Math.abs(x) * 50 + '% - ' + Math.abs(x) * 14 + 'px', numbers = a ? [-1, -0.5, 0, 0.5, 1] : [-1.5, -1, -0.5, 0, 0.5, 1, 1.5];
    const btn = 'font-size:11px;font-weight:700;height:26px;padding:0 9px;border-radius:6px;cursor:pointer;white-space:nowrap;border:1px solid ';
    return { hasLever: true, setLever: app.setLever, lvHasRun: !this.hides('clock'), lvRunLabel: s.playing ? '❚❚ Pause' : '▶ Run', lvRunTitle: s.playing ? 'Stop the clock (Space)' : 'Start the clock (Space)', lvRunStyle: UI.tool(s.playing) + 'min-width:80px;justify-content:center;', onLvRun: app.run(() => s.toggle()),
      lvName: a ? 'Pedal' : 'Throttle', lvTex: a ? 'a_x' : 'v_x', lvAria: a ? 'Pedal: the cart’s acceleration, in meters per second squared' : 'Throttle: the cart’s velocity, in meters per second',
      lvMin: String(-L.max), lvMax: String(L.max), lvStep: String(L.step), lvValue: String(Math.round(L.val * 100) / 100), lvSay: val + (held ? ', holding' : ''), onLever: (e) => { s.leverHold(e.target.value); app.refresh(); },
      lvTitle: s.springy ? 'Push the lever: it springs back to zero when you let go. Click the scale to hold a value. Keys: → and ← step a held value by 0.05, ↓ or 0 goes back to zero, Space runs or pauses.'
        : a ? 'The pedal stays where you put it. Keys: → and ← step it by 0.05 m/s², ↓ or 0 releases it (aₓ = 0), Space runs or pauses.' : 'The throttle stays where you put it. Keys: hold → or ← to speed up toward +x or −x, ↓ or 0 to stop, Space runs or pauses.',
      lvRead: (held ? 'holding ' : '') + val, lvReadStyle: "font-family:'JetBrains Mono',monospace;font-size:12px;font-weight:600;line-height:20px;white-space:nowrap;border-radius:6px;padding:0 6px;box-sizing:border-box;min-width:146px;text-align:right;border:1px solid " + (held ? '#bf8a1e;background:#f6f0db;color:#7a5a12;' : 'transparent;color:' + ink + ';'),
      lvZeroLabel: a ? 'Release' : '■ Stop', lvZeroTitle: a ? 'Back to zero: aₓ = 0, the velocity stays as it is (↓ or 0)' : 'Back to zero: the cart stops (↓ or 0)', lvZeroStyle: btn + (a ? (L.val === 0 ? '#d7dbe0;background:#fff;color:#66707a;' : '#bf8a1e;background:#f6f0db;color:#7a5a12;') : '#d7a8a8;background:#fbefef;color:#93343c;'), onLvZero: () => app.leverRun(() => s.leverZero()),
      lvHasHold: s.springy, lvHoldStyle: UI.tool(s.holdOn || held) + 'touch-action:manipulation;', onLvHold: () => app.leverRun(() => s.toggleHold()), onLvHoldDown: app.onHoldDown,
      onLvDown: app.run(() => s.leverNudge(-1)), onLvUp: app.run(() => s.leverNudge(1)), lvDownTitle: 'Less: 0.05' + unit + ' toward −x (←)', lvUpTitle: 'More: 0.05' + unit + ' toward +x (→)',
      lvKnob: 'position:absolute;top:2px;left:' + pos(f) + ';width:22px;height:22px;margin-left:-11px;box-sizing:border-box;border-radius:50%;background:' + col + ';border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.45)' + (held ? ',0 0 0 2px #bf8a1e' : '') + ';' + ease,
      lvFill: 'position:absolute;top:10px;height:6px;border-radius:3px;background:' + col + ';left:' + (f < 0 ? pos(f) : '50%') + ';width:calc(' + sized(f) + ');', lvMarks: 'position:absolute;left:14px;right:14px;top:26px;height:7px;background:' + Panel.MARKS[a ? 'a' : 'v'] + ' 0 0/100% 100% no-repeat;overflow:visible;',
      lvNumbers: numbers.map((x) => ({ t: (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x), style: 'position:absolute;top:33px;left:' + pos(x / L.max) + ";transform:translateX(-50%);font-family:'JetBrains Mono',monospace;font-size:10.5px;line-height:13px;color:" + (x ? '#525a63' : '#23262b;font-weight:700') + ';' })),
      hasLeverChips: !this.live, leverChips: Sim.LEVERS.map(([k, label]) => ({ label, title: k === 'spring' ? 'Let go and the lever goes back to zero (click its scale to hold a value)' : 'The lever stays where you leave it', style: UI.chip(s.lever === k), onClick: app.run(() => s.setLever(k)) })) }; }

  // ---- two cars ----
  cars() { const app = this.app, s = this.sim; if (s.mode !== 'cars') return { carsMenu: this.menu('cars', [], null), carRows: [], meetLines: [], showMeet: false, meetWait: false, onShowMeet: () => {}, carNote: '', workLabel: '', onToggleWork: () => {}, timeField: this.field(Sim.SPECS.time, s.cars.time, () => {}, 'time') };
    const carsMenu = this.menu('cars', Sim.CARS.map((P) => ({ key: P.key, label: P.name, icon: '⇄', title: P.note, pick: () => s.setCars(P.key) })), s.carsKey);
    const carRows = Sim.SPECS.car.map((p) => ({ label: p.label, tex: p.tex, unit: p.unit, A: this.field(p, s.cars.A[p.key], (v) => s.setCar('A', p.key, v), 'A' + p.key, !this.can('A', p.key), ', ' + this.names().carNameA), B: this.field(p, s.cars.B[p.key], (v) => s.setCar('B', p.key, v), 'B' + p.key, !this.can('B', p.key), ', ' + this.names().carNameB) }));
    const m = s.meeting, A = s.cars.A, B = s.cars.B, lines = [], sec = (t) => Fmt.sig(t) + '\\text{ s}', met = (x) => Fmt.sig(x) + '\\text{ m}';
    // each car's position; a braking car's until it stops, t = −v0x/ax, and where it then stays
    for (const [k, c] of [['A', A], ['B', B]]) { const ts = Car.stop(c);
      lines.push({ tex: 'x_' + k + ' = ' + Panel.poly(0.5 * c.a, c.v0, c.x0) + (isFinite(ts) ? '\\quad (t \\le ' + sec(ts) + ')' : '') });
      if (isFinite(ts)) lines.push({ tex: '\\text{' + k + ' stops at } t = -\\dfrac{v_{0x}}{a_x} = ' + sec(ts) + ',\\quad x_' + k + ' = ' + met(Car.stopX(c)), note: 'then stays put' }); }
    const stretch = (e) => (e.t0 > 0 || isFinite(e.t1) ? (isFinite(e.t1) ? '\\quad (' + Fmt.sig(e.t0) + ' \\le t \\le ' + Fmt.sig(e.t1) + '\\text{ s})' : '\\quad (t \\ge ' + sec(e.t0) + ')') : '');
    const eqLine = (e) => (e.restA && e.restB ? { tex: '\\text{both at rest}' + stretch(e), note: Math.abs(e.r) < 1e-9 ? 'at the same place' : Fmt.m(Math.abs(e.r)) + ' apart' }
      : { tex: (e.restA || e.restB ? (e.restA ? 'x_{A,\\text{stop}}' : 'x_A') + ' = ' + (e.restB ? 'x_{B,\\text{stop}}' : 'x_B') : 'x_A = x_B') + ':\\quad ' + Panel.poly(e.p, e.q, e.r) + ' = 0' + stretch(e) });
    if (m.always) lines.push({ answer: true, tex: '\\text{the same at every } t' });
    else { const used = m.eqs.filter((e) => e.roots.length); (used.length ? used : m.eqs.filter((e) => e.t0 <= s.T)).forEach((e) => { lines.push(eqLine(e));
        e.roots.forEach((t) => { const i = m.times.findIndex((u) => Math.abs(u - t) < 1e-7); lines.push({ answer: true, tex: 't = ' + sec(t) + ',\\quad x = ' + met(m.xs[i]), note: t > s.T + 1e-9 ? 'after the ' + s.T + ' s shown' : e.tangent ? 'they just touch' : '' }); }); });
      if (!m.times.length) lines.push({ answer: true, tex: '\\text{they never meet}', note: 'closest: ' + Fmt.m(m.closest.gap) + ' apart at t = ' + Fmt.time(m.closest.t) }); }
    // (folded: just the answers; unfolded: each car's equation, any stop, the equation solved, then the answers)
    const work = !!this.ui.showWork, shown = work ? lines : lines.filter((l) => l.answer);
    const showMeet = !this.hides('meet'), wait = showMeet && s.meetHidden;      // (?predict=1: nothing is given away until the run, or the button)
    return { carsMenu, carRows, showMeet, meetWait: wait, onShowMeet: app.run(() => s.showMeeting()), workLabel: wait ? '' : work ? 'Hide the working ▴' : 'Show the working ▾', onToggleWork: () => app.setState((x) => ({ showWork: !x.showWork })), meetLines: showMeet && !wait ? shown.map((l) => ({ tex: l.tex.replace(/−/g, '-'), note: l.note || '' })) : [], timeField: this.field(Sim.SPECS.time, s.cars.time, (v) => s.setTime(v), 'time', !this.can(null, 'time')),
      carNote: this.bt ? '' : (Sim.CARS.find((P) => P.key === s.carsKey) || { note: 'Your own setup: set each car’s start, velocity and acceleration.' }).note }; }
  // c2 t² + c1 t + c0, written the way it is on paper (no 1t, no + −, no zero terms)
  static poly(c2, c1, c0) { const n = (x) => Fmt.num(Math.abs(x), 3), parts = [];
    const term = (c, tail) => { if (Math.abs(c) < 1e-9) return; const lead = !parts.length, sign = c < 0 ? (lead ? '-' : ' - ') : (lead ? '' : ' + '), mag = Math.abs(c); parts.push(sign + (tail && Math.abs(mag - 1) < 1e-9 ? '' : n(c)) + tail); };
    term(c2, 't^2'); term(c1, 't'); term(c0, ''); return parts.length ? parts.join('') : '0'; }

  // ---- program the motion ----
  program() { const app = this.app, s = this.sim; if (s.mode !== 'program') return { pieceRows: [], progFields: [], progTotals: [], hasTotals: false, buildChips: [], canAdd: false, onAdd: () => {}, addStyle: '', pieceHead: '', jumpNote: '', jumpShort: '' };
    const m = s.motion(), cur = m.piece(Math.min(s.t, m.T - 1e-9)), [pq, pd] = s.pieceSpecs, key = pq.key, P = s.pieces;
    const bt = this.bt, noFacts = this.hides('facts');
    const pieceRows = m.knots.map((k, i) => { const end = m.at(k.t + k.d - 1e-9), on = k === cur && s.t > 0, pid = P[i].id;
      const facts = s.byVel ? ['Δx = vₓ Δt = ' + Fmt.m(end.x - k.x)] : ['Δvₓ = ' + Fmt.vel(k.a * k.d), 'Δx = ' + Fmt.m(end.x - k.x), 'vₓ after = ' + Fmt.vel(end.v)];
      return { n: String(i + 1), q: this.field(pq, P[i][key], (v) => s.setPiece(i, key, v), 'pq' + key + i, !this.can(pid, key), ', piece ' + (i + 1)), d: this.field(pd, P[i].d, (v) => s.setPiece(i, 'd', v), 'pd' + key + i, !this.can(pid, 'd'), ', piece ' + (i + 1)), facts: noFacts ? [] : facts.map((t) => ({ t })),
        onRemove: app.run(() => s.removePiece(i)), canRemove: m.knots.length > 1 && (!bt || bt.rules.canRemove(pid)),
        rowStyle: 'display:flex;flex-direction:column;gap:2px;padding:4px 8px;border-radius:8px;border:1px solid ' + (on ? '#bf8a1e' : '#e4e8ec') + ';background:' + (on ? '#fbf6e6' : '#fff') + ';' }; });
    const jumps = m.jumps.length;
    return { buildChips: bt ? [] : [['a', 'Acceleration pieces'], ['v', 'Velocity pieces']].map(([k, label]) => ({ label, style: UI.chip(s.prog.build === k), onClick: app.run(() => s.setBuild(k)) })),
      pieceHead: s.byVel ? 'Pieces of the v–t graph' : 'Pieces of the a–t graph',
      progFields: Sim.SPECS.prog.filter((p) => !(s.byVel && p.key === 'v0')).map((p) => this.field(p, s.prog[p.key], (v) => s.setProg(p.key, v), 'prog' + p.key, !this.can('start', p.key))), pieceRows, canAdd: P.length < Sim.MAXPIECES && (!bt || bt.rules.canAdd('piece')), onAdd: app.run(() => s.addPiece()), addStyle: UI.act(),
      jumpNote: s.byVel && jumps && s.has('acc') ? 'Between pieces the velocity jumps at once. A real object can’t: it would need an infinite acceleration for no time. The a–t graph marks each jump with a spike (↑ or ↓) instead of a value.' : '',
      jumpShort: s.byVel && jumps && s.has('acc') ? 'vₓ jumps between pieces: spikes on a–t (hover)' : '',
      hasTotals: !this.hides('totals'), progTotals: this.hides('totals') ? [] : [{ tex: 't_{\\text{total}}', val: Fmt.time(m.T) }, { tex: '\\Delta x', val: Fmt.m(m.end.x - m.x0) }, { tex: 'v_{x,\\text{end}}', val: Fmt.vel(m.end.v) }] }; }

  // ---- the motion diagram and the signs ----
  diagram() { const app = this.app, s = this.sim; if (s.mode !== 'diagram') return { caseMenu: this.menu('case', [], null), diagFields: [], signRows: [], signHow: '', signWhy: '', turnNote: '' };
    const st = s.motion().at(s.t), sg = (x) => (Math.abs(x) < 1e-9 ? '0' : x > 0 ? '+' : '−'), how = Math.abs(st.v) < 1e-9 ? (Math.abs(st.a) > 1e-9 ? 'momentarily at rest: turning around' : 'at rest') : Math.abs(st.a) < 1e-9 ? 'steady speed' : st.v * st.a > 0 ? 'speeding up' : 'slowing down';
    const tp = s.turn;
    return { caseMenu: this.menu('case', Sim.CASES.map((C) => ({ key: C.key, label: C.name, icon: '⋯', pick: () => s.setCase(C.key) })), s.caseKey),
      diagFields: Sim.SPECS.diag.filter((p) => p.key !== 'a' || s.has('acc')).map((p) => this.field(p, s.diag[p.key], (v) => s.setDiag(p.key, v), 'diag' + p.key, !this.can('cart', p.key))),
      signRows: [{ tex: '\\text{sign of } v_x', val: sg(st.v) }, { tex: '\\text{sign of } a_x', val: sg(st.a) }], signHow: how, signWhy: Math.abs(st.v) < 1e-9 || Math.abs(st.a) < 1e-9 ? '' : st.v * st.a > 0 ? 'same signs: speeding up' : 'opposite signs: slowing down',
      turnNote: tp ? 'Turns around at t = ' + Fmt.time(tp.t) + ', x = ' + Fmt.m(tp.x) + ': there vₓ = 0, but aₓ is not.' : '', ...(this.hides('signs') || !s.has('acc') ? { signRows: [], signHow: '', signWhy: '', turnNote: '' } : {}) }; }

  // ---- toss a ball: the games ----
  toss() { const app = this.app, s = this.sim, none = { tossGameChips: [], tossGChips: [], tossTask: '', tossHint: '', tossIsFree: false, tossFields: [], tossFacts: [], tossAsks: false, tossAsk: { tex: '', unit: '' }, tossGuess: '', onGuess: () => {}, onToss: () => {}, tossBtn: '', tossBtnStyle: '', tossMsg: '',
      tossHasResult: false, tossScoreName: 'Score', tossScore: '', tossScoreStyle: '', tossVerdict: '', tossDetail: '', tossPractice: '', tossTally: '', tossIsGame: false, onNewTarget: () => {}, newStyle: '' };
    if (s.mode !== 'toss') return none;
    const T = s.toss, game = T.game, g = s.tossG, tg = T.tgt, free = game === 'free', planet = game === 'planet';
    const gChips = Toss.GS.map(([k, label, val]) => ({ label: label + ' ' + val, title: 'g = ' + val + ' m/s²', style: UI.chip(Math.abs(T.g - val) < 1e-9), onClick: app.run(() => s.setG(val)) }));
    if (!Toss.GS.some((q) => Math.abs(q[2] - T.g) < 1e-9)) gChips.push({ label: 'g = ' + Fmt.num(T.g, 3), title: 'g set by the link', style: UI.chip(true), onClick: () => {} });
    if (!this.can(null, 'g')) gChips.length = 0;
    const task = free ? 'Set where it starts and its launch velocity (negative throws it down), then ▲ Toss.'
      : game === 'shelf' ? 'A shelf is ' + Fmt.m(tg.h) + ' above your hand. Toss the ball straight up so that its highest point is exactly at the shelf.'
      : game === 'meet' ? 'Ball A is dropped from the ' + Fmt.m(tg.H) + ' roof just as you toss ball B up from the ground. Toss B so they meet ' + Fmt.m(tg.h) + ' above the ground.'
      : 'This ball was tossed straight up on a planet whose g is a mystery. Read the graphs (drag along them to read values), then type g.';
    const hint = game === 'shelf' ? '\\text{At the top, } v_y = 0.' : game === 'meet' ? '\\text{Both balls fall with the same } a_y = -g.' : planet ? '\\text{On the way up and down, } a_y \\text{ is the same.}' : '';
    // the result: the scored try (once the ball has got there), then any practice. In a graded task the page counts the tries,
    // and it checks the latest toss: so the panel shows the latest toss, with no score, no first try and no tally of its own.
    const bt = this.bt, now = T.last || T.scored, sc = bt ? (now && now.seen ? now : null) : T.scored && T.scored.seen ? T.scored : null, last = !bt && T.last && T.last.seen ? T.last : null, cm = (e) => (Math.abs(e) < 0.995 ? Fmt.num(Math.abs(e) * 100, 1) + ' cm' : Fmt.m(Math.abs(e)));
    const say = (r) => (r.never ? 'B never reaches A: A lands first.' : planet ? 'g = ' + Fmt.acc(r.g) + '; your ' + Fmt.num(r.guess, 3) + ' is ' + Fmt.num(Math.abs(r.err) * 100, 1) + ' % ' + (r.err > 0 ? 'high' : 'low') + '.'
      : game === 'shelf' ? 'Its top: ' + Fmt.m(r.peak) + ' above the hand, ' + cm(r.err) + (r.err > 0 ? ' too high.' : ' too low.') : 'They met at ' + Fmt.m(r.y) + ', ' + cm(r.err) + (r.err > 0 ? ' above' : ' below') + ' the mark, after ' + Fmt.time(r.t) + '.');
    const tol = game === 'shelf' ? '±3 cm' : game === 'meet' ? '±5 cm' : '±3 %';
    const run = s.tossRun(), b = run.bodies[0], facts = free && !run.still ? [{ tex: 'y_{\\text{top}}', val: Fmt.m(Toss.peak(b.y0, b.v0, g)) }, { tex: 't_{\\text{air}}', val: Fmt.time(run.T) }] : [];
    return { ...none, tossGameChips: this.bt ? [] : Sim.GAMES.map(([k, label]) => ({ label, style: UI.chip(game === k), onClick: app.run(() => s.setGame(k)) })), tossGChips: planet || !s.has('planets') ? [] : gChips,
      tossTask: task, tossHint: hint, tossIsFree: free, tossIsGame: !free, tossFields: free ? Sim.SPECS.toss.map((q) => this.field(q, T[q.key], (v) => s.setFree(q.key, v), 'toss' + q.key, !this.can('ball', q.key))) : [], tossFacts: facts,
      tossAsks: !free, tossAsk: planet ? { aria: 'Your answer: g, in meters per second squared', tex: 'g', unit: 'm/s²' } : { aria: 'Your answer: the launch velocity' + (game === 'meet' ? ' of ball B' : '') + ', in meters per second', tex: game === 'meet' ? 'v_{0y,B}' : 'v_{0y}', unit: 'm/s' }, tossGuess: T.guess, onGuess: (e) => { s.setGuess(e.target.value); app.refresh(); },
      onToss: app.run(() => s.tossIt()), tossBtn: planet ? '✓ Check' : '▲ Toss', tossBtnStyle: UI.act('go').replace('padding:4px 11px', 'padding:4px 13px'), tossMsg: T.msg,
      tossHasResult: !free, tossScoreName: bt ? 'Last ' + (planet ? 'answer' : 'toss') : 'Score', tossScore: bt ? '' : sc ? sc.pct + ' %' : '–', tossScoreStyle: "font-family:'JetBrains Mono',monospace;font-size:17px;font-weight:700;color:" + (sc ? (sc.hit ? '#2a7f4c' : '#8f6a0a') : '#66707a') + ';',
      tossVerdict: sc ? (sc.hit ? 'Hit!' : 'Miss') + (bt ? ' (' : ' (scored try, ') + tol + ')' : T.scored ? 'Watch…' : bt ? 'none yet' : 'Your first ' + (planet ? 'answer' : 'toss') + ' is scored (the button, or Enter)',
      tossDetail: sc ? say(sc) : '', tossPractice: bt ? 'Toss as often as you like. The page checks your last toss when you press Check.' : last ? 'Practice: ' + (last.hit ? 'hit. ' : 'miss. ') + say(last) : sc ? 'Practice freely, or take a new target.' : '',
      tossTally: T.tally.n && !bt ? 'Scored so far: ' + T.tally.hits + ' of ' + T.tally.n + ' hit' : '', onNewTarget: app.run(() => s.newTarget()), newStyle: UI.act() }; }


  // ---- launch a ball: the games ----
  launch() { const app = this.app, s = this.sim, none = { lnGameChips: [], lnGChips: [], lnKindChips: [], lnTask: '', lnHint: '', lnIsFree: false, lnIsAim: false, lnIsRace: false, lnIsGame: false, lnEntryChips: [], lnFields: [], lnFacts: [], lnGiven: [],
      lnGuess: '', onLnGuess: () => {}, onLnGo: () => {}, lnBtn: '', lnBtnStyle: '', lnMsg: '', lnPickChips: [], lnScoreName: 'Score', lnScore: '', lnScoreStyle: '', lnVerdict: '', lnDetail: '', lnPractice: '', lnTally: '', onLnNew: () => {}, lnNewStyle: '' };
    if (s.mode !== 'launch') return none;
    const L = s.launch, game = L.game, tg = L.tgt, free = game === 'free', race = game === 'race', wall = game === 'target' && tg.kind === 'wall', n2 = (x) => Fmt.num(x, 2);
    const gChips = Toss.GS.map(([k, label, val]) => ({ label: label + ' ' + val, title: 'g = ' + val + ' m/s²', style: UI.chip(Math.abs(L.g - val) < 1e-9), onClick: app.run(() => s.lnG(val)) }));
    if (!Toss.GS.some((q) => Math.abs(q[2] - L.g) < 1e-9)) gChips.push({ label: 'g = ' + Fmt.num(L.g, 3), title: 'g set by the link', style: UI.chip(true), onClick: () => {} });
    if (!this.can(null, 'g')) gChips.length = 0;
    const how = (b, side) => (b.v === 0 ? 'dropped' : 'launched ' + (side === 'L' ? 'to the left' : 'to the right') + ' at ' + Fmt.num(b.v, 2) + ' m/s' + (b.deg === 0 ? ', horizontally' : ', ' + Fmt.num(Math.abs(b.deg), 1) + '° ' + (b.deg > 0 ? 'above' : 'below') + ' the horizontal'));
    const task = free ? 'Set the launch height and the launch velocity (as a speed and an angle, or as its x and y parts), then ▶ Launch.'
      : game === 'cliff' ? 'The ball leaves the top of the cliff moving horizontally. What launch speed lands it in the bucket on the ground below?'
      : wall ? 'The launcher on the ground fires at the angle θ above the horizontal. A basket hangs on a wall a distance D away, at height h. What launch speed drops the ball into the basket?'
      : game === 'target' ? 'The launcher on the ground fires at the angle θ above the horizontal. What launch speed lands the ball in the bucket a distance D away?'
      : 'Two balls leave the top of the tower at the same moment. The left one is ' + how(tg.L, 'L') + '; the right one is ' + how(tg.R, 'R') + '. Which one lands first?';
    const hint = free ? '\\text{In flight, } v_x \\text{ never changes and } a_y = -g.' : game === 'cliff' ? '\\text{The fall alone sets the time in the air.}' : wall ? '\\text{The horizontal velocity never changes.}'
      : game === 'target' ? '\\text{Split the velocity into } x \\text{ and } y \\text{ parts.}' : '\\text{Think about each ball’s vertical motion.}';
    const G = { tex: 'g', val: Fmt.num(L.g, 3) + ' m/s²' }, given = free ? [] : game === 'cliff' ? [{ tex: 'H', val: n2(tg.H) + ' m' }, { tex: 'D', val: n2(tg.D) + ' m' }, G]
      : game === 'target' ? [{ tex: '\\theta', val: Fmt.num(tg.angle, 1) + '°' }, { tex: 'D', val: n2(tg.D) + ' m' }, ...(wall ? [{ tex: 'h', val: n2(tg.h) + ' m' }] : []), G] : [{ tex: 'H', val: n2(tg.H) + ' m' }, G];
    // the result: the scored try (once the ball has got there), then any practice; in a graded task, the latest launch only (as for a toss)
    const bt = this.bt, now = L.last || L.scored, sc = bt ? (now && now.seen ? now : null) : L.scored && L.scored.seen ? L.scored : null, last = !bt && L.last && L.last.seen ? L.last : null, cm = (e) => (Math.abs(e) < 0.995 ? Fmt.num(Math.abs(e) * 100, 1) + ' cm' : Fmt.m(Math.abs(e)));
    const say = (r) => (race ? 'Your answer: ' + { L: 'left first', R: 'right first', same: 'together' }[r.pick] + '. ' + Renderer.raceSays(r) : Math.abs(r.err) < 0.005 ? (wall ? 'Right into the basket, at ' + Fmt.m(r.y) + '.' : 'Dead center: it landed ' + Fmt.m(r.x) + ' out.') : r.short ? 'It came down ' + Fmt.m(tg.D - r.x) + ' short of the wall.'
      : wall ? 'It reached the wall at ' + Fmt.m(r.y) + ', ' + cm(r.err) + (r.err > 0 ? ' above' : ' below') + ' the basket.' : 'It landed ' + Fmt.m(r.x) + ' out, ' + cm(r.err) + (r.err > 0 ? ' past' : ' short of') + ' the bucket’s center.');
    const run = s.lnRun(), b = run.bodies[0], done = free && !run.still && s.reached >= run.T - 1e-9, fv = (x, f) => (done ? f(x) : Fmt.none);
    const facts = free ? [{ tex: 't_{\\text{air}}', val: fv(run.T, Fmt.time) }, { tex: '\\text{range}', val: fv(run.still ? 0 : b.at(run.T).x, Fmt.m) }, { tex: 'y_{\\text{top}}', val: fv(Proj.top(L.H, L.vy, L.g), Fmt.m) }] : [];
    // (the tally counts a scored try only once its result shows, so it cannot give the result away early)
    const wait = L.scored && !L.scored.seen ? 1 : 0, tn = L.tally.n - wait, th = L.tally.hits - (wait && L.scored.hit ? 1 : 0);
    const keys = free ? ['H'].concat(L.entry === 'polar' ? ['speed', 'angle'] : ['vx', 'vy']) : [];
    return { ...none, lnGameChips: this.bt ? [] : Sim.LGAMES.map(([k, label]) => ({ label, style: UI.chip(game === k), onClick: app.run(() => s.lnGame(k)) })), lnGChips: s.has('planets') ? gChips : [],
      lnKindChips: game === 'target' && !this.bt ? [['ground', 'Bucket on the ground'], ['wall', 'Basket on a wall']].map(([k, label]) => ({ label, style: UI.chip(tg.kind === k), onClick: app.run(() => s.lnKind(k)) })) : [],
      lnTask: task, lnHint: race && sc ? '' : hint, lnIsFree: free, lnIsAim: !free && !race, lnIsRace: race, lnIsGame: !free, lnGiven: given,
      lnEntryChips: free ? [['polar', 'Speed and angle'], ['parts', 'x and y parts']].map(([k, label]) => ({ label, style: UI.chip(L.entry === k), onClick: app.run(() => s.lnEntry(k)) })) : [],
      // (vₓ and v_y are the speed and the angle typed another way: free only if both of those are)
      lnFields: keys.map((k) => { const q = Sim.SPECS.launch.find((x) => x.key === k), fixed = k === 'vx' || k === 'vy' ? !(this.can('ball', 'speed') && this.can('ball', 'angle')) : !this.can('ball', k); return this.field(q, L[k], (v) => s.lnFree(k, v), 'ln' + k, fixed); }), lnFacts: facts,
      lnGuess: L.guess, onLnGuess: (e) => { s.lnGuess(e.target.value); app.refresh(); }, onLnGo: app.run(() => s.lnGo()), lnBtn: race ? '▶ Go' : '▶ Launch', lnBtnStyle: UI.act('go').replace('padding:4px 11px', race ? 'padding:4px 8px' : 'padding:4px 13px') + 'white-space:nowrap;', lnMsg: L.msg,
      lnPickChips: race ? [['L', 'Left one first'], ['R', 'Right one first'], ['same', 'Together']].map(([k, label]) => ({ label, style: UI.chip(L.pick === k).replace('padding:4px 10px', 'padding:4px 7px') + 'white-space:nowrap;', onClick: app.run(() => s.lnPick(k)) })) : [],
      lnScoreName: bt ? 'Last ' + (race ? 'answer' : 'launch') : 'Score', lnScore: bt ? '' : sc ? sc.pct + ' %' : '–', lnScoreStyle: "font-family:'JetBrains Mono',monospace;font-size:17px;font-weight:700;color:" + (sc ? (sc.hit ? '#2a7f4c' : '#8f6a0a') : '#66707a') + ';',
      lnVerdict: sc ? (race ? (sc.hit ? 'Right!' : 'Not this time') + (bt ? '' : ' (scored answer)') : (sc.hit ? 'Hit!' : 'Miss') + (bt ? ' (±20 cm)' : ' (scored try, ±20 cm)')) : L.scored ? 'Watch…' : bt ? 'none yet' : 'Your first ' + (race ? 'answer' : 'launch') + ' is scored',
      lnDetail: sc ? say(sc) : '', lnPractice: bt ? (race ? 'Go as often as you like. The page checks your last answer when you press Check.' : 'Launch as often as you like. The page checks your last launch when you press Check.') : last ? 'Practice: ' + (last.hit ? (race ? 'right. ' : 'hit. ') : (race ? 'not this time. ' : 'miss. ')) + say(last) : sc ? 'Practice freely, or take a new target.' : '',
      lnTally: tn && !bt ? 'Scored so far: ' + th + ' of ' + tn + (race ? ' right' : ' hit') : '', onLnNew: app.run(() => s.lnNew()), lnNewStyle: UI.act() }; }

  // ---- the moment shown ----
  now() { return { nowSay: this.sim.t > 0 ? '' : '-', ...this.moment() }; }      // (spoken only once the clock has run: 07-a11y.js)
  moment() { const s = this.sim, rows = []; if (this.hides('now')) return { nowRows: [], nowHead: 'At t = ' + Fmt.time(s.t), nowHidden: 'Hidden for this task.' };
    if (s.mode === 'launch') { if (s.waiting) return { nowRows: [], nowHead: 'At t = ' + Fmt.time(s.t), nowHidden: 'Nothing launched yet.' }; const B = s.bodies();
      for (const b of B) { const q = b.at(s.t), c = B.length > 1 ? b.key : '', sub = (l, k) => (c ? l + '_{' + k + ',' + c + '}' : l + '_' + k);
        rows.push({ tex: c ? 'x_' + c : 'x', val: Fmt.m(q.x) }, { tex: sub('v', 'x'), val: Fmt.vel(q.vx) }, { tex: sub('a', 'x'), val: Fmt.acc(q.ax) }, { tex: c ? 'y_' + c : 'y', val: Fmt.m(q.y) }, { tex: sub('v', 'y'), val: Fmt.vel(q.vy) }, { tex: sub('a', 'y'), val: Fmt.acc(q.ay) }); }
      return { nowRows: rows, nowHead: 'At t = ' + Fmt.time(s.t), nowHidden: '' }; }
    if (s.mode === 'toss') { const B = s.bodies(); for (const b of B) { const q = b.at(s.t), c = B.length > 1 ? b.key : '';
        rows.push({ tex: c ? 'y_' + c : 'y', val: Fmt.m(q.x) }, { tex: c ? 'v_{y,' + c + '}' : 'v_y', val: Fmt.vel(q.v) }, { tex: c ? 'a_{y,' + c + '}' : 'a_y', val: s.hideA ? '?' : Fmt.acc(q.a) }); }
      return { nowRows: rows, nowHead: 'At t = ' + Fmt.time(s.t), nowHidden: '' }; }
    if (!s.veiled) for (const b of s.bodies()) { const q = b.at(s.t), c = s.mode === 'cars' ? b.key : '';
      rows.push({ tex: c ? 'x_' + c : 'x', val: Fmt.m(q.x) }, { tex: c ? 'v_{x,' + c + '}' : 'v_x', val: Fmt.vel(q.v) }, ...(s.has('acc') ? [{ tex: c ? 'a_{x,' + c + '}' : 'a_x', val: Fmt.acc(q.a) }] : [])); }
    return { nowRows: rows, nowHead: 'At t = ' + Fmt.time(s.t), nowHidden: s.veiled ? 'Hidden until you check your sketch.' : '' }; }

  // the picture in words, for a screen reader (07-a11y.js): what is set up, only as far as the panel itself shows it
  scene() { const s = this.sim, say = (v, u) => Fmt.num(v, 2) + ' ' + u, body = (c, k) => 'starts at ' + say(c.x0, 'm') + ' with velocity ' + say(c.v0, 'm/s') + (s.has('acc') ? ' and acceleration ' + say(c.a, 'm/s²') : '');
    const graphs = ' Below it, the graphs of ' + (s.has('acc') ? 'position, velocity and acceleration' : 'position and velocity') + ' against time.', T = s.target; let t;
    if (s.mode === 'match') t = 'A cart on a straight track. ' + (s.driving ? 'The gold graph to match is ' + (T.kind === 'x' ? 'a position' : 'a velocity') + '–time graph lasting ' + say(T.T, 's') + ': ' + T.name + '. You steer the cart by its ' + { x: 'position', v: 'velocity', a: 'acceleration' }[s.steer] + '.' : 'It makes a motion of its own; you sketch its ' + (s.sketchOf === 'x' ? 'position' : 'velocity') + '–time graph on the picture.') + graphs;
    else if (s.mode === 'cars') { const n = this.names(); t = 'Two bodies on one straight road. ' + n.carNameA + ' ' + body(s.cars.A) + '. ' + n.carNameB + ' ' + body(s.cars.B) + '.' + graphs; }
    else if (s.mode === 'program') t = 'A car on a straight track, starting at ' + say(s.prog.x0, 'm') + (s.byVel ? '' : ' with velocity ' + say(s.prog.v0, 'm/s')) + '. Its motion is built from ' + s.pieces.length + (s.pieces.length === 1 ? ' piece: ' : ' pieces: ') + s.pieces.map((p) => (s.byVel ? 'velocity ' + say(p.v, 'm/s') : 'acceleration ' + say(p.a, 'm/s²')) + ' for ' + say(p.d, 's')).join('; ') + '.' + graphs;
    else if (s.mode === 'diagram') t = 'A car on a straight track with a dot every half second. It ' + body(s.diag) + '.' + graphs;
    else { const v = s.mode === 'toss' ? this.toss() : this.launch(), F = s.mode === 'toss' ? v.tossFields : v.lnFields, free = s.mode === 'toss' ? v.tossIsFree : v.lnIsFree;
      t = (s.mode === 'toss' ? 'A ball tossed straight up, beside its height, velocity and acceleration graphs. ' : 'A ball launched through the air, above its graphs. ') + (free ? F.map((f) => f.label + ' ' + f.fixedText + ' ' + f.unit).join(', ') + '.' : s.mode === 'toss' ? v.tossTask : v.lnTask + ' ' + v.lnGiven.map((g) => A11y.tex(g.tex) + ' = ' + g.val).join(', ') + '.'); }
    return A11y.words(t) + (this.hides('now') || s.veiled ? '' : ' The numbers at each moment are in the panel.'); }

  toolbar() { const app = this.app, s = this.sim, sp = s.speed;
    const look = { hints: 'hints', dots: 'dots', arrows: 'arrows', nums: 'values' }, keep = (c) => !this.hides(look[c.k]) && (s.has('looks') || !!(this.bt && this.bt.rules.shows(look[c.k])));
    return { setCanvas: app.setCanvas,
      // (while the cart is driven with a lever, ▶ Run stands beside the lever instead: leverVals)
      clockBtns: this.hides('clock') ? [] : [...(s.hasLever ? [] : [{ label: s.playing ? '❚❚ Pause' : '▶ Run', title: s.playing ? 'Stop the clock (Space)' : 'Start the clock (Space)', style: UI.tool(s.playing), onClick: app.run(() => s.toggle()) }]),
        { label: '↺', title: s.driving ? 'Back to the start: a new try' : 'Back to the start', style: UI.sq, onClick: app.run(() => s.reset()) }, ...(!s.has('step') ? [] : [{ label: '⏭', title: 'Step on 1/30 s', style: UI.sq, onClick: app.run(() => s.step()) }]),
        ...(!s.has('slow') ? [] : [{ label: sp === 1 ? '1×' : sp === 0.5 ? '½×' : '¼×', title: 'Speed: full, half or quarter (slow motion)', style: UI.tool(sp < 1), onClick: app.run(() => { const k = Sim.SPEEDS.indexOf(sp); s.speed = Sim.SPEEDS[(k + 2) % 3]; s.bump(); }) }])],
      timeStr: 't = ' + Fmt.time(s.t),
      showChips: s.mode === 'launch' ? [{ label: 'x, y graphs', title: 'On: the x–t and y–t graphs. Off: the vₓ–t and v_y–t graphs', style: UI.chip(s.launch.graphs === 'x'), onClick: app.run(() => s.lnGraphs(s.launch.graphs === 'x' ? 'v' : 'x')) }]
        .concat([['dots', 'Strobe dots', 'A dot where the ball was at equal steps of time, with its shadows on the ground and on the height scale'], ['arrows', 'Arrows', 'The two parts of the velocity, vₓ (blue) and v_y (green), as arrows on the ball'], ['nums', 'Values', 'The numbers on the picture (off: just the symbols)']]
          .map(([k, label, title]) => ({ k, label, title, style: UI.chip(s.show[k]), onClick: app.run(() => s.toggleShow(k)) })).filter(keep))
        : [['hints', 'Slope & area', 'The tangent to x–t (its slope is vₓ) and the area under v–t (Δx) and a–t (Δvₓ), up to the moment shown'], ['dots', 'Motion diagram', 'A dot where it was every so often'], ['arrows', 'v and a arrows', 'The velocity (white) and acceleration (magenta) arrows on the track'], ['nums', 'Values', 'The numbers on the track: x, and vₓ and aₓ on their arrows (off: just the symbols vₓ, aₓ)']]
        .map(([k, label, title]) => ({ k, label, title, style: UI.chip(s.show[k]), onClick: app.run(() => s.toggleShow(k)) })).filter(keep) }; }

  share() { const app = this.app, st = this.ui;
    return { showShare: !!st.showShare, onCloseShare: () => app.setState({ showShare: false }), shareUrl: st.showShare ? Link.url(this.sim) : '', onCopyShare: () => app.copyShare(), copyLabel: st.shareCopied ? 'Copied' : 'Copy',
      copyBtnStyle: "min-width:86px;flex:none;font-family:'Source Sans 3',sans-serif;font-size:12px;font-weight:700;padding:9px 15px;border-radius:8px;cursor:pointer;border:1px solid " + (st.shareCopied ? '#2f8f56' : 'rgba(224,184,90,0.5)') + ';background:' + (st.shareCopied ? '#2f8f56' : 'rgba(191,138,30,0.3)') + ';color:#fff;', selectAll: (e) => e.target.select() }; }

  info() { const app = this.app;
    if (this.sim.mode === 'launch') return { showInfo: !!this.ui.showInfo, onCloseInfo: () => app.setState({ showInfo: false }), infoFormulas: [
      { expr: 'a_x = 0, \\quad a_y = -g', desc: 'no air resistance: nothing pushes sideways, and gravity pulls straight down (g = 9.8 m/s² on Earth)' },
      { expr: 'v_{0x} = v_0 \\cos\\theta, \\quad v_{0y} = v_0 \\sin\\theta', desc: 'the launch velocity split into its parts (θ above the horizontal)' },
      { expr: 'v_x = v_{0x}, \\quad x = x_0 + v_{0x} t', desc: 'across: steady, so the strobe dots are evenly spaced across' },
      { expr: 'v_y = v_{0y} - g t', desc: 'up and down: v_y falls steadily, exactly as for a ball tossed straight up' },
      { expr: 'y = y_0 + v_{0y} t - \\tfrac12 g t^2', desc: 'the height; the path is a parabola' }] };
    if (this.sim.mode === 'toss') return { showInfo: !!this.ui.showInfo, onCloseInfo: () => app.setState({ showInfo: false }), infoFormulas: [
      { expr: 'a_y = -g', desc: 'free fall, y up: the same on the way up, at the top and on the way down (g = 9.8 m/s² on Earth)' },
      { expr: 'v_y = v_{0y} - g t', desc: 'the velocity falls steadily: the v–t graph is a straight line of slope −g' },
      { expr: 'y = y_0 + v_{0y} t - \\tfrac12 g t^2', desc: 'the height: the y–t graph is a parabola, opening downward' },
      { expr: 'v_y^2 = v_{0y}^2 - 2 g \Delta y', desc: 'without the time' }] };
    return { showInfo: !!this.ui.showInfo, onCloseInfo: () => app.setState({ showInfo: false }), infoFormulas: [
      { expr: 'v_x = \\dfrac{\\Delta x}{\\Delta t}', desc: 'velocity: the slope of the x–t graph (the slope of the tangent, for the velocity at one moment)' },
      { expr: 'a_x = \\dfrac{\\Delta v_x}{\\Delta t}', desc: 'acceleration: the slope of the v–t graph' },
      { expr: '\\Delta x = \\text{area under } v_x(t)', desc: 'displacement: the area between the v–t graph and the time axis (below the axis counts as negative)' },
      { expr: 'v_x = v_{0x} + a_x t', desc: 'constant acceleration: the velocity changes steadily' },
      { expr: 'x = x_0 + v_{0x} t + \\tfrac12 a_x t^2', desc: 'constant acceleration: where it is at time t' },
      { expr: 'v_x^2 = v_{0x}^2 + 2 a_x \\Delta x', desc: 'constant acceleration, without the time' }].filter((x, i) => !this.sim.staged || Stage.INFO[i] <= this.sim.stage) }; }

  bugForm() { const app = this.app, st = this.ui, res = st.bugResult || '';
    return { showBug: !!st.showBug, onCloseBug: () => app.setState({ showBug: false }), stopBug: (e) => e.stopPropagation(), onBugText: (e) => app.setState({ bugText: e.target.value }), onBugEmail: (e) => app.setState({ bugEmail: e.target.value }),
      onSubmitBug: () => app.submitBug(), bugBtnLabel: st.bugSending ? 'Sending…' : 'Send report',
      bugBtnStyle: "flex:none;font-family:'Source Sans 3',sans-serif;font-size:12px;font-weight:700;padding:9px 15px;border-radius:8px;cursor:pointer;border:1px solid rgba(255,255,255,0.28);background:rgba(255,255,255,0.14);color:#fff;opacity:" + (st.bugSending ? '0.6' : '1') + ';',
      bugMsg: res.replace(/^(ok|err):/, ''), bugMsgColor: res.slice(0, 3) === 'ok:' ? '#7fd1a4' : '#f0a5a5' }; }
}

// ---- the address. Every key is a full word (start, velocity, …), so a cache-buster like ?v=3 is never read as a setting.
//   ?activity=match&task=drive|sketch&target=<key>&sketch=x|v&drive=x|v|a    (drive: steer by position, velocity or
//      acceleration; also the words position, velocity, acceleration. Without it, the steering the target is matched with.)
//      lever=spring|stay: the Throttle or Pedal goes back to zero when let go (without it), or stays where it is put. Read in
//      every mode, a bench task and the sprint too.
//   ?activity=cars&preset=<key>   or   &startA=&velocityA=&accelA=&startB=&velocityB=&accelB=&time=
//   ?activity=program&build=acceleration|velocity&start=&velocity=&pieces=2:4,0:5,-2.5:3.2      (aₓ:Δt, or vₓ:Δt, for each piece)
//   ?activity=diagram&case=<key>  or   &start=&velocity=&accel=
//      predict=1: where the cars meet stays hidden (panel and picture) until they have got there, or "Show the answer"
//   ?activity=toss&game=free|shelf|meet|planet&seed=&g=&h=&H=      (free also &start=&velocity=: y0 and v0y)
//      h: the shelf's height above the hand, or the meeting height above the ground; H: the roof (meet); g: free, shelf, meet.
//   ?activity=launch&game=free|cliff|target|race&H=&D=&h=&angle=&speed=&g=&seed=
//      free: H the launch height, speed and angle the launch; cliff: H the cliff, D the bucket; target: D, angle, and h (a
//      basket on a wall at that height; no h, a bucket on the ground); race: H the tower, and speed and angle the right
//      ball's launch (the left one dropped; without them, a random pair from the seed).
//      A value that is missing, not a number or out of range is chosen at random (from the seed) instead. ----
const Link = {
  url(sim) { const q = new URLSearchParams(); q.set('activity', sim.mode);
    if (sim.mode === 'match') { q.set('task', sim.task); if (sim.targetKey !== 'custom') q.set('target', sim.targetKey); if (sim.task === 'sketch') q.set('sketch', sim.sketchOf); else q.set('drive', sim.steer); if (sim.hasLever && !sim.springy) q.set('lever', 'stay'); }
    if (sim.mode === 'cars') { if (sim.carsKey) q.set('preset', sim.carsKey); else { for (const k of ['A', 'B']) { const c = sim.cars[k]; q.set('start' + k, c.x0); q.set('velocity' + k, c.v0); q.set('accel' + k, c.a); } q.set('time', sim.cars.time); } }
    if (sim.mode === 'program') { const v = sim.byVel; q.set('build', v ? 'velocity' : 'acceleration'); q.set('start', sim.prog.x0); if (!v) q.set('velocity', sim.prog.v0); q.set('pieces', sim.pieces.map((p) => (v ? p.v : p.a) + ':' + p.d).join(',')); }
    if (sim.mode === 'diagram') { if (sim.caseKey) q.set('case', sim.caseKey); else { q.set('start', sim.diag.x0); q.set('velocity', sim.diag.v0); q.set('accel', sim.diag.a); } }
    if (sim.mode === 'toss') { const T = sim.toss; q.set('game', T.game); if (T.game !== 'planet') q.set('g', T.g);
      if (T.game === 'free') { q.set('start', T.y0); q.set('velocity', T.v0); } else q.set('seed', T.seed);
      if (T.game === 'shelf') q.set('h', T.tgt.h); if (T.game === 'meet') { q.set('H', T.tgt.H); q.set('h', T.tgt.h); } }
    if (sim.mode === 'launch') { const L = sim.launch, t = L.tgt, r4 = (x) => Math.round(x * 1e4) / 1e4; q.set('game', L.game); q.set('g', L.g);
      if (L.game === 'free') { q.set('H', L.H); q.set('speed', r4(L.speed)); q.set('angle', r4(L.angle)); } else q.set('seed', L.seed);
      if (L.game === 'cliff') { q.set('H', t.H); q.set('D', t.D); }
      if (L.game === 'target') { q.set('D', t.D); q.set('angle', t.angle); if (t.kind === 'wall') q.set('h', t.h); }
      if (L.game === 'race' && L.want) for (const k of ['H', 'speed', 'angle']) if (L.want[k] != null) q.set(k, L.want[k]); }
    if (!sim.show.nums) q.set('values', '0');
    let base = ''; try { base = location.origin + location.pathname; } catch (e) {} return base + '?' + q.toString(); },
  apply(sim, search) { let q; try { q = new URLSearchParams(search == null ? location.search : search); } catch (e) { return false; } if (q.get('values') === '0') sim.show.nums = false; sim.setLever(q.get('lever')); const k = q.get('activity'); if (!k || !sim.choose(k)) return false; const has = (n) => q.get(n) != null && q.get(n) !== '';
    if (k === 'match') { if (has('task')) sim.setTask(q.get('task')); if (has('target')) sim.setTarget(q.get('target')); if (has('sketch')) sim.setSketchOf(q.get('sketch')); if (has('drive')) sim.setSteer(q.get('drive')); }
    if (k === 'cars') { if (has('preset')) sim.setCars(q.get('preset')); for (const c of ['A', 'B']) for (const [n, key] of [['start', 'x0'], ['velocity', 'v0'], ['accel', 'a']]) if (has(n + c)) sim.setCar(c, key, q.get(n + c)); if (has('time')) sim.setTime(q.get('time')); }
    if (k === 'program') { if (has('build')) sim.setBuild(q.get('build') === 'velocity' ? 'v' : 'a'); if (has('pieces')) { const key = sim.byVel ? 'v' : 'a'; const P = q.get('pieces').split(',').slice(0, Sim.MAXPIECES).map((s) => s.split(':').map(Number)).filter((p) => p.length === 2 && p.every(isFinite));
        if (P.length) { const list = P.map((x, i) => ({ id: i + 1, [key]: 0, d: 1 })); if (sim.byVel) sim.prog.vpieces = list; else sim.prog.pieces = list; P.forEach(([a, d], i) => { sim.setPiece(i, key, a); sim.setPiece(i, 'd', d); }); } }
      if (has('start')) sim.setProg('x0', q.get('start')); if (has('velocity')) sim.setProg('v0', q.get('velocity')); }
    if (k === 'diagram') { if (has('case')) sim.setCase(q.get('case')); for (const [n, key] of [['start', 'x0'], ['velocity', 'v0'], ['accel', 'a']]) if (has(n)) sim.setDiag(key, q.get(n)); }
    if (k === 'toss') { const T = sim.toss, num = (n) => (has(n) ? Number(q.get(n)) : NaN), game = Sim.GAMES.some((x) => x[0] === q.get('game')) ? q.get('game') : 'free';
      const seed = num('seed'); if (Number.isInteger(seed) && seed >= 0 && seed < 2147483647) T.seed = seed;
      const gv = num('g'); if (game !== 'planet' && gv >= Sim.SPECS.g.min && gv <= Sim.SPECS.g.max) T.g = Math.round(gv * 1e6) / 1e6;
      const want = {}, h = num('h'), H = num('H');
      if (game === 'shelf' && h >= 0.1 && h <= 30) want.h = h;
      if (game === 'meet') { if (H >= 3 && H <= 80) want.H = H; if (h >= 0.1 && h <= (want.H != null ? want.H : 60) - 0.1) want.h = h; }
      sim.setGame(game, want);
      if (game === 'free') { if (has('start')) sim.setFree('y0', q.get('start')); if (has('velocity')) sim.setFree('v0', q.get('velocity')); } }
    if (k === 'launch') { const L = sim.launch, num = (n) => (has(n) ? Number(q.get(n)) : NaN), game = Sim.LGAMES.some((x) => x[0] === q.get('game')) ? q.get('game') : 'free', inn = (x, a, b) => x >= a && x <= b;
      const seed = num('seed'); if (Number.isInteger(seed) && seed >= 0 && seed < 2147483647) L.seed = seed;
      const gv = num('g'); if (inn(gv, Sim.SPECS.g.min, Sim.SPECS.g.max)) L.g = Math.round(gv * 1e6) / 1e6;
      const want = {}, H = num('H'), D = num('D'), h = num('h'), an = num('angle'), sp = num('speed'); let kind = 'ground';
      if (game === 'cliff') { if (inn(H, 1, 60)) want.H = H; if (inn(D, 1, 80)) want.D = D; }
      if (game === 'target') { if (has('h')) kind = 'wall'; if (inn(D, 2, 60)) want.D = D; if (inn(an, kind === 'wall' ? 20 : 10, kind === 'wall' ? 75 : 80)) want.angle = an;
        // (a basket out of reach of that angle and distance is put at a random height instead)
        if (kind === 'wall' && inn(h, 0.3, 30) && !(want.D != null && want.angle != null && want.D * Math.tan(want.angle * Proj.RAD) - h <= 0.3)) want.h = h; }
      if (game === 'race') { if (inn(H, 1, 60)) want.H = H; if (sp > 0 && sp <= 40) want.speed = sp; if (inn(an, -45, 45)) want.angle = an; }
      sim.lnGame(game, Object.keys(want).length ? want : null, kind);
      if (game === 'free') { for (const [n, key] of [['H', 'H'], ['speed', 'speed'], ['angle', 'angle']]) if (has(n)) sim.lnFree(key, q.get(n)); } }
    sim.predict = k === 'cars' && q.get('predict') === '1';
    sim.reset(); return true; },
};
