// =====================================================================
// Panel -- the page around the canvas. Turns the workbench into the values
// the template binds to (toolbar, the selected-part card, the meter list,
// the summary, the overlays). It reads the model and calls back into the
// app; it never changes the circuit itself.
// =====================================================================
const UI = {
  font: "font-family:'Source Sans 3',sans-serif;",
  row: 'display:flex;align-items:center;gap:8px;width:100%;font-size:12px;font-weight:600;color:#3a414a;background:transparent;border:none;border-radius:7px;padding:7px 9px;cursor:pointer;text-align:left;',
  header: 'font-size:9.5px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#66707a;padding:8px 9px 3px;',
  zoom: 'font-size:12px;font-weight:700;width:24px;height:24px;display:flex;align-items:center;justify-content:center;border-radius:6px;cursor:pointer;border:1px solid rgba(255,255,255,0.18);background:rgba(255,255,255,0.07);color:#d7dee5;',
  // a toolbar button that lights up while its menu is open
  drop: (on) => 'display:flex;align-items:center;gap:5px;font-size:11px;font-weight:600;padding:6px 10px;border-radius:8px;cursor:pointer;border:1px solid ' + (on ? '#bf8a1e' : '#d3d8dd') + ';background:' + (on ? '#f6f0db' : '#fff') + ';color:#525a63;',
  step: (on) => 'font-size:14px;line-height:1;font-weight:600;padding:5px 8px;border-radius:8px;border:1px solid #d3d8dd;background:#fff;color:#525a63;cursor:' + (on ? 'pointer' : 'default') + ';opacity:' + (on ? '1' : '0.35') + ';',
  // the little schematic symbols in the Add menu
  icon(inner) { const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 14" width="24" height="14">' + inner + '</svg>';
    return "width:24px;height:14px;display:inline-block;flex:none;background-repeat:no-repeat;background-position:center;background-size:contain;background-image:url('data:image/svg+xml," + encodeURIComponent(svg) + "');"; },
  // a meter: a ring on its leads with the letter inside, in the meter's own colour
  meterIcon(letter, colour) { return UI.icon('<path stroke="' + colour + '" stroke-width="1.6" fill="none" stroke-linecap="round" d="M1,7 L6,7 M18,7 L23,7"/><circle cx="12" cy="7" r="6" stroke="' + colour + '" stroke-width="1.6" fill="none"/><text x="12" y="10" font-size="8.5" font-weight="700" text-anchor="middle" fill="' + colour + '" font-family="Arial,Helvetica,sans-serif">' + letter + '</text>'); },
};
UI.S = 'stroke="#6b5a2a" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"';
UI.icons = {
  resistor: UI.icon('<path ' + UI.S + ' d="M1,7 L6,7 L8,2 L11,12 L14,2 L17,12 L19,7 L23,7"/>'),
  battery: UI.icon('<path ' + UI.S + ' d="M1,7 L8,7 M17,7 L23,7"/><path stroke="#6b5a2a" stroke-width="1.3" fill="none" d="M8,2 L8,12 M14,2 L14,12"/><path stroke="#6b5a2a" stroke-width="2.6" fill="none" d="M11,4 L11,10 M17,4 L17,10"/>'),
  cap: UI.icon('<path ' + UI.S + ' d="M1,7 L10,7 M13,7 L23,7"/><path stroke="#6b5a2a" stroke-width="2" fill="none" d="M10,2 L10,12 M13,2 L13,12"/>'),
  ind: UI.icon('<path ' + UI.S + ' d="M1,7 L3,7 C3,2 7,2 7,7 C7,2 11,2 11,7 C11,2 15,2 15,7 C15,2 19,2 19,7 L23,7"/>'),
  ac: UI.icon('<path ' + UI.S + ' d="M1,7 L6,7 M18,7 L23,7"/><circle cx="12" cy="7" r="6" ' + UI.S + '/><path stroke="#6b5a2a" stroke-width="1.3" fill="none" stroke-linecap="round" d="M8.6,7 C9.6,3.2 11.2,3.2 12,7 C12.8,10.8 14.4,10.8 15.4,7"/>'),
  volt: UI.meterIcon('V', '#b23843'),
  amm: UI.meterIcon('A', '#4a8a2c'),
  switch: UI.icon('<path ' + UI.S + ' d="M1,7 L7,7 M17,7 L23,7 M7,7 L16,2"/><circle cx="7" cy="7" r="1.5" fill="#6b5a2a"/><circle cx="17" cy="7" r="1.5" fill="#6b5a2a"/>'),
  swdt: UI.icon('<path ' + UI.S + ' d="M1,7 L6,7 M17,3 L23,3 M17,11 L23,11 M6,7 L16,3.4"/><circle cx="6" cy="7" r="1.5" fill="#6b5a2a"/><circle cx="17" cy="3" r="1.5" fill="#6b5a2a"/><circle cx="17" cy="11" r="1.5" fill="#6b5a2a"/>'),
  ground: UI.icon('<path ' + UI.S + ' d="M12,1 L12,6 M6,6 L18,6 M8.5,9 L15.5,9 M10.8,12 L13.2,12"/>'),
};

UI.icons.wire = UI.icon('<path ' + UI.S + ' d="M1,7 L23,7 M12,7 L12,13"/><circle cx="12" cy="7" r="2.2" fill="#6b5a2a"/>');
// what each symbol means, in the order the key lists them
UI.KEY = {
  battery: ['Battery', 'The long, thin line at one end is the + end. The short, thick line at the other end is the − end. This bench draws two pairs of lines, and a book often draws one pair. Both mean one battery.'],
  resistor: ['Resistor', 'Anything that turns electrical energy into thermal energy: a heater, a lamp, a person.'],
  amm: ['Ammeter', 'Reads the current that passes through it. It goes into the line. The reading is positive when the current enters at its + end.'],
  volt: ['Voltmeter', 'Reads the potential difference between its two ends. It goes across a part.'],
  wire: ['Wire, with a junction', 'All of a wire is at one potential. A dot marks a place where wires are joined and the current can split.'],
  switch: ['Switch', 'Lever up: open, no current. Lever down: closed, like a piece of wire. Click the lever.'],
  swdt: ['Two-way switch', 'The lever joins the single end to contact 1 or to contact 2. Click the lever.'],
  cap: ['Capacitor', 'Two plates that store charge. Its two lines have the same length, unlike a battery’s.'],
  ind: ['Inductor', 'A coil of wire. It resists a change of the current.'],
  ac: ['AC source', 'Its potential difference swings back and forth.'],
  ground: ['Ground', 'The place we call 0 V. The circuit touches it at one point only, so no current goes that way, and no reading changes if you leave it out.'],
};

class Panel {
  constructor(app) { this.app = app; }
  get bench() { return this.app.bench; }
  get ui() { return this.app.state; }
  // is this part's reading being kept from the student right now?
  hidden(el) { return this.ui.hide && !(el && this.ui.peek[el.id]) || this.sealed; }
  // the task in hand, and its rules (null on the open bench)
  get rules() { const t = this.bench.task; return t ? t.rules : null; }
  // a task that hides the readings (hide=values): no "check" to peek, no Show-solution button
  get sealed() { const R = this.rules; return !!(R && R.hides('values')); }
  // the page asked for the readings to start covered (cover=readings), and they still are
  get covered() { return !!this.ui.cover && !!this.ui.hide && !this.sealed; }

  all() { return { ...this.header(), ...this.toolbar(), ...this.inspector(), ...this.meters(), ...this.summary(), ...this.share(), ...this.info(), ...this.key(), ...this.quick(), ...this.exampleCard(), ...this.bugForm(), stop: (e) => e.stopPropagation() }; }

  // ---- title bar: hide / show solution, the menu ----
  header() { const app = this.app, st = this.ui, set = (p) => () => app.setState(p);
    const row = (a) => "display:flex;align-items:center;gap:8px;width:100%;font-family:'Source Sans 3',sans-serif;font-size:12.5px;font-weight:600;color:#dbe6ef;background:" + (a ? 'rgba(191,138,30,0.36)' : 'transparent') + ';border:none;border-radius:7px;padding:8px 9px;cursor:pointer;text-align:left;';
    const side = (a) => "display:flex;align-items:center;gap:9px;width:100%;font-family:'Source Sans 3',sans-serif;font-size:13px;font-weight:600;color:#dbe6ef;background:" + (a ? 'rgba(191,138,30,0.36)' : 'rgba(255,255,255,0.05)') + ';border:1px solid ' + (a ? 'rgba(224,184,90,0.6)' : 'rgba(255,255,255,0.08)') + ';border-radius:8px;padding:9px 11px;cursor:pointer;text-align:left;';
    const dot = (a) => a ? 'display:inline-block;width:7px;height:7px;border-radius:50%;background:#e0b85a;flex:none;' : 'display:inline-block;width:7px;height:7px;flex:none;';
    const mk = (icon, label, onClick, active) => ({ icon, label, onClick, rowStyle: row(active), sideStyle: side(active), dotStyle: dot(active) });
    const then = (fn) => () => { fn(); app.setState({ menuOpen: false }); };
    // (a task keeps the student in the task: no other sims, no other circuits, no share link; the open bench is a new tab)
    const R = this.rules, b = this.bench, menuItems = R ? [
      mk('ⓘ', 'Info', () => app.setState((s) => ({ showInfo: !s.showInfo, menuOpen: false })), !!st.showInfo),
      mk('⏚', 'What the symbols mean', set({ showKey: true, menuOpen: false }), !!st.showKey),
      mk('↺', 'Reset the task', then(() => b.resetTask())),
      ...(R.canWire() && !R.hides('tidy') ? [mk('⚒', 'Clean up wires', then(() => b.tidyWires()))] : []),
      ...(R.canWire() && !R.hides('tidy') && !R.words.has('layout') ? [mk('✨', 'Clean up circuit', then(() => b.tidyLayout()))] : []),
      mk('🐞', 'Submit bug', set({ showBug: true, menuOpen: false, bugText: '', bugEmail: '', bugResult: '', bugSending: false })),
      mk('↗', 'Open the full bench (ungraded)', () => { try { window.open(location.pathname, '_blank', 'noopener'); } catch (e) {} app.setState({ menuOpen: false }); }),
    ] : [
      mk('←', 'All sims', () => { try { window.open('../', '_blank', 'noopener'); } catch (e) {} }),
      mk('ⓘ', 'Info', () => app.setState((s) => ({ showInfo: !s.showInfo, menuOpen: false })), !!st.showInfo),
      mk('⏚', 'What the symbols mean', set({ showKey: true, menuOpen: false }), !!st.showKey),
      ...(b.has('example') ? [mk('✎', 'Worked example', set({ showExample: true, showSol: false, menuOpen: false }), !!st.showExample)] : []),
      b.staged ? mk('↺', 'Reset the bench', then(() => this.startOver())) : mk('↺', 'Clear circuit', then(() => this.bench.loadPreset('blank'))),
      ...(b.has('tidy') ? [mk('⚒', 'Clean up wires', then(() => this.bench.tidyWires())), mk('✨', 'Clean up circuit', then(() => this.bench.tidyLayout()))] : []),
      ...(!b.has('share') ? [] : [mk('↗', 'Share link', () => app.setState((s) => ({ showShare: true, menuOpen: false, shareCopied: false, shareHide: !!s.hide })))]),   // the box starts as the sim is now
      mk('🐞', 'Submit bug', set({ showBug: true, menuOpen: false, bugText: '', bugEmail: '', bugResult: '', bugSending: false })),
    ];
    // (staged controls, 65-stage.js: a page that opened the bench with only what it needs still has everything one press away.
    // In a task that lets nothing be added there is nothing more to show.)
    const all = b.allControls;
    return { menuItems, showStageBtn: b.stage > 0 && !(R && R.allow && !R.allow.size), stagePressed: all ? 'true' : 'false', stageTitle: all ? 'Back to the controls this page needs' : 'Show every control of the bench', onToggleStage: app.run(() => { b.setAll(!b.allControls); if (app.fit) app.fit.again(); app.setState({ addOpen: false, presetOpen: false }); }),
      stageBtnStyle: "display:flex;align-items:center;justify-content:center;font-family:'Source Sans 3',sans-serif;font-size:11.5px;font-weight:600;padding:6px 10px;border-radius:8px;cursor:pointer;white-space:nowrap;border:1px solid " + (all ? 'rgba(240,200,96,0.8)' : 'rgba(255,255,255,0.22)') + ';background:' + (all ? 'rgba(191,138,30,0.45)' : 'transparent') + ';color:' + (all ? '#fff' : '#cfdae5') + ';',
      variantNote: R ? 'A task: the page around this bench checks your work' : b.staged ? Stage.NOTE[b.stage] : Scope.on ? 'Probe variant: click any part to plot it' : '', showHideBtn: !this.sealed, showMenuBtn: !app.big, menuOpen: !!st.menuOpen, onToggleMenu: () => app.setState((s) => ({ menuOpen: !s.menuOpen })), onCloseMenu: set({ menuOpen: false }),
      menuBtnStyle: 'display:flex;align-items:center;justify-content:center;width:32px;height:30px;font-size:16px;border-radius:8px;cursor:pointer;border:1px solid ' + (st.menuOpen ? 'rgba(224,184,90,0.7)' : 'rgba(255,255,255,0.28)') + ';background:' + (st.menuOpen ? 'rgba(191,138,30,0.32)' : 'rgba(255,255,255,0.08)') + ';color:#cfe0f2;',
      onToggleHide: () => { if (!this.sealed) app.setState((s) => ({ hide: !s.hide, peek: {} })); }, hideLabel: st.cover ? (st.hide ? 'Show readings' : 'Hide readings') : R ? (st.hide ? 'Show values' : 'Hide values') : (st.hide ? 'Show solution' : 'Hide solution'),   // a task has no "solution" to show: the button only hides the readings
      // (lit while a page's link keeps the readings covered: it is the next thing to press)
      hideBtnStyle: 'display:flex;align-items:center;justify-content:center;font-size:12.5px;font-weight:600;padding:7px 14px;border-radius:8px;cursor:pointer;white-space:nowrap;border:1px solid ' + (this.covered ? '#f0c860' : 'rgba(255,255,255,0.22)') + ';background:' + (this.covered ? '#a87614' : 'rgba(255,255,255,0.09)') + ';color:#fff;' }; }
  // back to how it opened -- with the readings covered again, if the page's link covered them
  startOver() { this.bench.startOver(); if (this.ui.cover && !this.bench.allControls) this.app.setState({ hide: true, peek: {} }); }

  // ---- the strip above the canvas, and the zoom buttons on it ----
  toolbar() { const app = this.app, st = this.ui, b = this.bench, sim = b.sim, set = (p) => () => app.setState(p), addItems = [], groups = [];
    for (const type of Object.keys(ELEMENTS)) { const m = ELEMENTS[type].info.menu; if (!m || !b.offers(type)) continue;   // (a task may allow only some kinds, and a stage has only some)
      let grp = groups.find((x) => x.name === m.group); if (!grp) { grp = { name: m.group, rows: [{ header: true, isBtn: false, label: m.group, rowStyle: UI.header }] }; groups.push(grp); }
      grp.rows.push({ header: false, isBtn: true, label: m.label, title: m.hint, rowStyle: UI.row, iconText: '', iconStyle: UI.icons[m.svg], onClick: () => { b.add(type); app.setState({ addOpen: false }); } }); }
    // two columns of whole groups, so the menu stays inside a short frame
    { const total = groups.reduce((n, x) => n + x.rows.length, 0); let col = 1, row = 0;
      for (const grp of groups) { if (col === 1 && row && row + grp.rows.length > Math.ceil(total / 2)) { col = 2; row = 0; }
        for (const it of grp.rows) { row++; it.rowStyle += 'grid-column:' + col + ';grid-row:' + row + ';'; addItems.push(it); } } }
    const R = this.rules, none = 'display:none;';
    const noPresets = !!R || !b.has('presets');
    const presetItems = noPresets ? [] : PRESETS.list.map(([name, label]) => ({ label, rowStyle: UI.row, onClick: () => { b.loadPreset(name); app.setState({ presetOpen: false }); } }));
    const zoom = (label, title, fn) => ({ label, title, hold: label === '−' || label === '+' ? 'free' : '0', style: UI.zoom, onClick: app.run(fn) }), playing = sim.playing;
    return { big: app.big, setCanvas: app.setCanvas, hintText: '',
      addOpen: !!st.addOpen, onToggleAdd: () => app.setState((s) => ({ addOpen: !s.addOpen, presetOpen: false })), onCloseAdd: set({ addOpen: false }), addItems, addBtnStyle: UI.drop(st.addOpen) + (addItems.length ? '' : none), addWrapStyle: addItems.length ? '' : none, presetWrapStyle: noPresets ? none : '', showKeyBtn: !!R || b.staged, onShowKey: set({ showKey: true }),
      presetOpen: !!st.presetOpen, onTogglePreset: () => app.setState((s) => ({ presetOpen: !s.presetOpen, addOpen: false })), onClosePreset: set({ presetOpen: false }), presetItems, presetBtnStyle: UI.drop(st.presetOpen) + (noPresets ? none : ''),
      onNewCircuit: () => { this.startOver(); app.setState({ addOpen: false, presetOpen: false }); },
      newLabel: R || b.staged ? 'Reset' : 'New', newTitle: R ? 'Back to the task’s starting circuit' : b.staged ? 'Back to the circuit this page opened' : 'Clear the canvas and start a new circuit',
      onUndo: app.run(() => b.undo()), onRedo: app.run(() => b.redo()), undoStyle: UI.step(b.history.canUndo) + (R && R.hides('undo') ? none : ''), redoStyle: UI.step(b.history.canRedo) + (R && R.hides('undo') ? none : ''),
      showTime: sim.timed && !(R && R.hides('clock')), onPlay: app.run(() => { sim.playing = !sim.playing; }), playLabel: playing ? '❚❚ Pause' : '▶ Run',
      playStyle: 'font-size:11px;font-weight:700;padding:6px 11px;border-radius:8px;cursor:pointer;border:1px solid ' + (playing ? '#bf8a1e' : '#5a9e3a') + ';background:' + (playing ? '#f6f0db' : '#eef7e6') + ';color:' + (playing ? '#8a6310' : '#417a27') + ';',
      onResetTime: app.run(() => b.restart()), timeStr: Fmt.clock(sim.shown),
      zoomBtns: R && R.viewLocked ? [] : [zoom('−', 'Zoom out', () => b.view.zoomBy(1 / 1.25)), zoom('⤡', 'Fit the circuit in view', () => b.fit()), zoom('+', 'Zoom in', () => b.view.zoomBy(1.25))], zoomPct: b.view.percent }; }

  // ---- the "Selected component" card ----
  inspector() { const app = this.app, b = this.bench, el = b.selected; if (!el) return { hasSel: false, noSel: true, noSelText: this.noSelText() };
    const I = el.info, K = el.constructor, U = this.capUnit(el), name = b.circuit.labels().get(el.id), hide = this.hidden(el), m = b.sol ? b.sol.measure(el) : { dV: NaN, I: NaN };
    const field = (f) => { const d = this.ui.draft; return d && d.id === el.id && d.field === f ? d.text : f === 'value' && U ? String(+(el.value / U.k).toPrecision(6)) : String(el[f]); }, type = (f) => (e) => app.typeField(f, e.target.value);
    const canFlip = !!el.flipped() && b.canMove(el) && b.has('turn'), secret = (s) => hide ? '?' : s;
    // A battery with current through it is either supplying energy (the current leaves at its + end, `a`) or
    // being charged by a stronger one (the current is pushed in at +). An AC source swaps every half cycle.
    const out = el.constructor === Battery && b.sol && b.sol.solved ? -b.sol.flow(el) : 0;
    const sourceNote = [el.outlet ? 'It stands in for a wall outlet (a real one swings back and forth).' : '', hide || !(Math.abs(out) >= Fmt.ZERO_A) ? '' : out > 0 ? 'Supplying energy (current leaves at +)' : 'Being charged (current enters at +)'].filter(Boolean).join(' ');
    // the rate at which it turns electrical energy into thermal energy -- or, for a battery, supplies it
    const power = el instanceof Resistor || el.constructor === Battery;
    // What a capacitor or an inductor is holding, from the same ΔV and I the card shows.
    const stores = el instanceof Capacitor ? { tex: 'U_C = \\tfrac{1}{2}\\,C\\,(\\Delta V)^2', u: 0.5 * el.farads * el.vc * el.vc }
      : el instanceof Inductor ? { tex: 'U_L = \\tfrac{1}{2}\\,L\\,I^2', u: 0.5 * el.henries * m.I * m.I } : null;
    // An AC source is set in hertz; the formulas (ω₀ = 1/√(LC), X = ωL …) want rad/s. Given data: never hidden.
    const derived = el instanceof AcSource ? ['\\omega = ' + Fmt.fig3(2 * Math.PI * el.freq) + '\\ \\text{rad/s}', 'T = ' + Fmt.fig3(1 / el.freq) + '\\ \\text{s}'] : null;
    return { hasSel: true, noSel: false, selKind: I.name + (el.tag ? ': ' + el.tag : ''), selSym: name ? name.tex : '', selHasSym: !!(name && name.tex),
      selCanDelete: b.canRemove(el) && b.has('remove'), onDeleteSel: app.run(() => b.remove()), selCanRotate: !!I.rotatable && b.canMove(el) && b.has('turn'), onRotateCW: app.run(() => b.rotate(1)), onRotateCCW: app.run(() => b.rotate(-1)),
      selHasValue: !!I.hasValue, selValLabel: I.valueLabel || '', selValAria: A11y.name(I.valueLabel || '', U ? U.name : I.unit) + (name ? ', ' + A11y.words(name.text) : ''), selUnit: U ? '' : I.unit || '', selUnits: U ? this.unitBtns(el, U) : [], selMin: U ? 0 : Panel.stepBase(I), selMax: U ? I.max / U.k : I.max, selStep: U ? (U.name === 'µF' ? 10 : 0.1) : I.step, selVal: I.hasValue ? field('value') : '', onSelValue: type('value'), onSelBlur: () => app.endField(false),
      // (a setting the task fixes is shown as plain text, not a box)
      selValEdit: b.can(el, 'value'), selValFixed: !b.can(el, 'value'), selRiEdit: b.can(el, 'ri'), selRiFixed: !b.can(el, 'ri'), selFreqEdit: b.can(el, 'freq'), selFreqFixed: !b.can(el, 'freq'),
      selLabelW: (K.riLimits || K.freqLimits) ? '62px' : '0',     // two number boxes: line their labels up
      // (an ideal battery's zero is only worth a line where it can be changed)
      selHasRi: !!K.riLimits && (el.ri > 0 || (b.has('ri') && !(this.sealed && !b.can(el, 'ri')))), selRi: K.riLimits ? field('ri') : '', onSelRi: type('ri'), selHasFreq: !!K.freqLimits, selFreq: K.freqLimits ? field('freq') : '', onSelFreq: type('freq'),
      // Flip sits beside the value box when there is one, and gets a row of its own when there is not
      onFlipSel: app.run(() => b.flip()), selFlipInRow: canFlip && !!I.hasValue, selFlipBelow: canFlip && !I.hasValue, selFlipLabel: I.isThrow ? '⇄ Flip orientation' : '⇄ Swap + and − leads',
      selFlipTitle: I.isThrow ? 'Mirror which side the two contacts sit on' : 'Swap the + and − ends',
      selShowMeas: !!I.showMeas, selVdrop: secret(Fmt.absV(m.dV)), selCurrent: secret(Fmt.A(m.I)), selHasPower: power, selPower: power ? secret(Fmt.W(m.dV * m.I)) : '',
      selHasSourceNote: !!sourceNote, selSourceNote: sourceNote,
      selHasEnergy: !!stores, selEnergyTex: stores ? stores.tex : '', selEnergy: stores ? secret(Fmt.J(stores.u)) : '', selHasDerived: !!derived, selDerivedTex: derived ? derived[0] : '', selDerived2Tex: derived ? derived[1] : '',
      selIsCap: el instanceof Capacitor, selCharge: el instanceof Capacitor ? secret(Fmt.Q(Math.abs(el.charge))) : '',
      selIsSwitch: !!I.isSwitch, switchClosed: !!el.closed, onToggleSwitch: app.run(() => b.toggle(el)),
      switchBtnLabel: !b.canSwitch(el) ? (I.isThrow ? '◉ Position ' + el.position : (el.closed ? '● Closed' : '○ Open')) + ' (fixed for this task)'
        : I.isThrow ? '◉ Position ' + el.position + ' — click for position ' + (3 - el.position) : (el.closed ? '● Closed — click to open' : '○ Open — click to close'),
      selIsMeter: !!I.isMeter, selMeterNote: I.note || '', selIsGround: el instanceof Ground,
      ...this.plot(el),
      // kept for the template's older bindings
      selIsBattery: false, selIsSwdt: false }; }

  // what the empty card says: how to begin, with only what is on this bench
  noSelText() { const b = this.bench, add = Object.keys(ELEMENTS).some((t) => ELEMENTS[t].info.menu && b.offers(t));
    if (b.task ? !add : !b.has('presets')) return 'Click a part to see what it does and to change its value.' + (b.circuit.parts.some((e) => e.info.isSwitch && b.canSwitch(e)) ? ' Click a switch’s lever to open or close it.' : '') + (add ? ' Use + Add Element for more parts, and drag from a grid dot or the end of a part to lay wire.' : '');
    return 'Nothing selected. Add parts from + Add Element, then drag from a grid dot or the end of a part to lay wire. Click a part to edit it here; drag it to move it.'; }

  // A capacitor is set in µF or mF: the one that suits the value it had when it was clicked, until the student picks the
  // other. (Never changed by typing: a number on its way from 1 to 1500 must not be read in two units.)
  capUnit(el) { if (!(el instanceof Capacitor)) return null; const app = this.app; if (!app.unit || app.unit.id !== el.id) app.unit = { id: el.id, name: el.value < 0.9995 ? 'µF' : 'mF' };
    return { name: app.unit.name, k: Capacitor.UNITS[app.unit.name] }; }
  unitBtns(el, U) { const app = this.app; return Object.keys(Capacitor.UNITS).map((name) => ({ label: name, title: 'Give the capacitance in ' + name, onClick: () => { app.endField(false); app.unit = { id: el.id, name }; app.refresh(); },
    style: "font-family:'JetBrains Mono',monospace;font-size:11px;font-weight:600;padding:5px 7px;border-radius:7px;cursor:pointer;border:1px solid " + (name === U.name ? '#bf8a1e' : '#d7dbe0') + ';background:' + (name === U.name ? '#f6f0db' : '#fff') + ';color:' + (name === U.name ? '#8a6310' : '#66707a') + ';' })); }

  // The panel stands under the canvas (a phone held upright, a very narrow frame): what matters about the clicked part shows
  // on the canvas too, along the edge farther from the part, so nobody has to scroll to find it. (A switch needs none: its
  // lever is on the canvas, and the card would hide what closing it does.)
  quick() { const app = this.app, b = this.bench, el = b.selected; if (!app.stacked || !el || app.dock.big || el.isWire || el.info.isSwitch) return { quickOn: false };
    const mid = b.view.toCanvas(0, View.xy(el.center()).y).y, low = mid < b.view.h / 2;
    return { quickOn: true, onQuickClose: app.run(() => b.select(null)), quickStyle: 'position:absolute;left:6px;right:6px;' + (low ? 'bottom:' + (app.dock.h + 6) + 'px;' : 'top:6px;')
      + "z-index:4;background:#f6f8fa;border:1px solid #bf8a1e;border-radius:10px;padding:7px 9px;box-shadow:0 6px 18px rgba(0,0,0,0.4);font-family:'Source Sans 3',sans-serif;" }; }

  // The box's `min`. A browser counts the arrow keys' steps from `min`, so a resistor's 0.5 Ω floor with 1 Ω steps
  // made ↑ on 1000 Ω give 1000.5 Ω. Where the floor is not a whole number of steps, the steps count from 0 instead
  // (the floor itself is kept by the part: a smaller number is put back up to it, with a note).
  static stepBase(I) { return I.min == null || !I.step || Math.abs(I.min / I.step - Math.round(I.min / I.step)) < 1e-9 ? I.min : 0; }

  // ---- the Probe variant: the selected part is on the graph. Its two readings are themselves the choice of which one is plotted (a row of chips of
  //      their own made the card taller than the canvas), and Keep leaves the trace up once the selection moves on. In the plain sim all of this is inert. ----
  plot(el) { const app = this.app, b = this.bench, nop = () => {};
    if (!Scope.on || !Scope.takes(el)) return { plotVStyle: '', plotVTitle: '', onPlotV: nop, plotIStyle: '', plotITitle: '', onPlotI: nop, keepStyle: 'display:none;', keepLabel: '', keepTitle: '', onKeepTrace: nop };
    const r = b.sim.scope.of(el), can = Scope.modes(el);
    // the padding is cancelled by the margin, so a reading that is a button sits exactly where a plain one does
    const pill = (m, ink, bg) => !can.includes(m) ? '' : 'padding:3px 7px;margin:-3px -7px;border-radius:7px;cursor:pointer;box-shadow:inset 0 0 0 1px ' + (r.mode === m ? ink : '#d3d8dd') + ';background:' + (r.mode === m ? bg : 'transparent') + ';';
    const tip = (m, what) => !can.includes(m) ? '' : r.mode === m ? 'On the graph: the ' + what + ' this part' : 'Click to graph the ' + what + ' this part instead';
    const go = (m) => can.includes(m) ? app.run(() => b.plot(m)) : nop;
    return { plotVStyle: pill('v', '#b23843', '#fdeef0'), plotVTitle: tip('v', 'potential difference across'), onPlotV: go('v'), ...(can.includes('v') ? { plotVRole: 'button', plotVTab: '0' } : {}), ...(can.includes('i') ? { plotIRole: 'button', plotITab: '0' } : {}),
      plotIStyle: pill('i', '#4a8a2c', '#eef7e6'), plotITitle: tip('i', 'current through'), onPlotI: go('i'),
      keepLabel: r.kept ? '✓ Kept' : 'Keep', onKeepTrace: app.run(() => b.keepTrace()),
      keepTitle: r.kept ? 'Kept on the graph — click to take it off when this part is no longer selected' : 'Keep this trace on the graph when you click something else',
      keepStyle: 'margin-left:auto;align-self:center;font-size:10.5px;font-weight:700;padding:4px 8px;border-radius:7px;cursor:pointer;border:1px solid ' + (r.kept ? '#8a6310' : '#d3d8dd') + ';background:' + (r.kept ? '#f6f0db' : '#fff') + ';color:' + (r.kept ? '#8a6310' : '#66707a') + ';' }; }

  // ---- the meter list and whether the graph is showing ----
  meters() { const app = this.app, b = this.bench, names = b.circuit.labels(), list = b.circuit.ofType(Meter);
    const sealed = this.sealed;
    const meterList = list.map((m) => { const volt = m instanceof Voltmeter, hidden = this.hidden(m) && !sealed, r = b.sol ? m.reading(b.sol) : { err: 'unsolved' }, color = volt ? '#b23843' : '#417a27', on = !!m.graph, sel = b.selId === m.id;
      return { id: m.id, label: (names.get(m.id) || {}).text || '', ariaSelect: 'Select ' + (volt ? 'voltmeter ' : 'ammeter ') + A11y.words((names.get(m.id) || {}).text || ''), ariaGraph: 'Graph ' + A11y.words((names.get(m.id) || {}).text || '') + ' against time' + (on ? ', on' : ', off'), ariaPeek: 'Check the reading of ' + A11y.words((names.get(m.id) || {}).text || ''), kindLabel: volt ? 'goes across a part' : 'goes in the line', color, hidden, shown: !hidden, graphOn: on,
        reading: sealed ? '?' : r.err ? Fmt.none : (volt ? Fmt.V(r.dV) : Fmt.signedA(r.I)),
        onPeek: (e) => { e.stopPropagation(); if (sealed) return; app.setState((s) => ({ peek: { ...s.peek, [m.id]: true } })); },
        onSelect: app.run(() => { b.select(m); b.probe = null; }), onGraph: (e) => { e.stopPropagation(); b.toggleGraph(m); app.refresh(); },
        graphBtnStyle: (b.graphs(m) ? '' : 'display:none;') + 'font-size:10px;font-weight:700;padding:4px 8px;border-radius:6px;cursor:pointer;border:1px solid ' + (on ? color : '#d3d8dd') + ';background:' + (on ? (volt ? '#fdeef0' : '#eef7e6') : '#fff') + ';color:' + (on ? color : '#66707a') + ';',
        rowStyle: 'display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border-radius:9px;cursor:pointer;border:1px solid ' + (sel ? color : '#eceef0') + ';background:' + (volt ? '#fdf6f7' : '#f7fbef') + ';' }; });
    // (a task that hides the readings has nothing to list: each would only say "?", as it does on the canvas)
    const block = !sealed || list.some((m) => b.graphs(m));
    return { showMeterBlock: block, selBoxStyle: 'min-height:' + (block && !this.app.stacked ? 234 : 150) + 'px;display:flex;flex-direction:column;', hasMeters: block && list.length > 0, noMeters: block && list.length === 0, meterList, ...this.graph(names) }; }

  // ---- the graph: docked along the bottom of the canvas, or enlarged to cover it ----
  graph(names) { const app = this.app, b = this.bench, d = app.dock, c = b.circuit;
    const btn = 'font-family:\'Source Sans 3\',sans-serif;font-size:11px;font-weight:700;line-height:1;height:22px;padding:0 8px;border-radius:6px;cursor:pointer;display:flex;align-items:center;gap:5px;border:1px solid rgba(255,255,255,0.2);background:rgba(20,31,44,0.92);color:#d7dee5;';
    // enlarged, the circuit is out of sight: its switches can be thrown from here, to watch what follows
    const switches = !d.big ? [] : c.parts.filter((s) => s.info.isSwitch).map((s) => { const name = (names.get(s.id) || {}).text || 'Switch', thrown = s.info.isThrow;
      return { label: name + (thrown ? ' ◉ position ' + s.position : (s.closed ? ' ● closed' : ' ○ open')), title: thrown ? 'Throw ' + name + ' to position ' + (3 - s.position) : (s.closed ? 'Open ' : 'Close ') + name,
        style: btn + 'color:' + (thrown || s.closed ? '#9be0b4' : '#f0b6b6') + ';', onClick: app.run(() => b.toggle(s)) }; });
    const size = { label: d.big ? '✕' : '⤢', title: d.big ? 'Back to the circuit (Esc)' : 'Enlarge the graph', style: btn + (d.big ? '' : 'height:20px;padding:0 6px;font-size:12px;'), onClick: () => app.setState((s) => ({ graphBig: !s.graphBig })) };
    // docked, the button sits in the top row against the plot's corner, clear of the numbers of a current axis
    const inset = d.big ? 'top:5px;right:6px;' : 'top:1px;right:' + GraphPainter.gutter(d.h, b.traces().some((tr) => tr.kind === 'amm')) + 'px;';
    // how many seconds the plot is across: each click shows less, for a closer look at a fast swing, then round again
    const sp = app.graphs.span, span = { label: sp + ' s', title: 'The graph shows the last ' + sp + ' s — click to change', style: btn + (d.big ? '' : 'height:20px;padding:0 6px;'), onClick: () => { app.graphs.shorter(); app.setState((s) => ({ span: app.graphs.span })); } };
    return { showGraph: d.on, setGraphCanvas: app.setGraphCanvas, graphBtns: [...switches, span, size], graphBtnsStyle: 'position:absolute;' + inset + 'display:flex;align-items:center;gap:6px;', graphTip: d.big ? 'Click to go back to the circuit' : 'Click to enlarge',
      graphDockStyle: 'position:absolute;left:0;right:0;bottom:0;z-index:3;overflow:hidden;height:' + (d.big ? d.full : d.h) + 'px;transition:height 0.2s ease;background:#0b121b;'
        + 'border-radius:' + (d.big ? '10px' : '0 0 10px 10px') + ';box-shadow:0 -1px 0 rgba(255,255,255,0.16);cursor:' + (d.big ? 'zoom-out' : 'zoom-in') + ';',
      zoomBoxStyle: (this.rules && this.rules.viewLocked ? 'display:none;' : '') + 'position:absolute;bottom:' + (d.h + 10) + 'px;right:10px;display:flex;align-items:center;gap:4px;background:rgba(15,23,34,0.78);border:1px solid rgba(255,255,255,0.14);border-radius:8px;padding:4px;' }; }

  // Is some battery in a complete loop (through resistors, other batteries and whatever the wiring shorts
  // together)? With every current zero, that is not a gap: the EMFs round the loop add up to nothing.
  static balanced(c, sol) { const edges = c.parts.filter((e) => e instanceof Resistor || e instanceof Battery).map((e) => [e, sol.node(e.a), sol.node(e.b)]);
    return edges.some(([e, a, b]) => { if (!(e instanceof Battery)) return false; const up = new Map(), root = (x) => { while (up.has(x) && up.get(x) !== x) x = up.get(x); return x; };
      for (const [o, u, v] of edges) if (o !== e) up.set(root(u), root(v)); return root(a) === root(b); }); }

  // the picture in words, for a screen reader (07-a11y.js): every part, its value as drawn, and what its ends are joined to by wire
  // (points joined by wire share a letter, so "R1 from A to B; R2 from A to B" is a parallel pair)
  scene() { const c = this.bench.circuit; if (c.isEmpty) return 'The grid is empty.'; const up = new Map(), root = (k) => { while (up.has(k)) k = up.get(k); return k; }, names = c.labels(), letters = new Map();
    for (const e of c.wireEdges()) { const [p, q] = P.edgeEnds(e).map((x) => root(P.key(x))); if (p !== q) up.set(p, q); }
    const at = (p) => { const k = root(P.key(p)); if (!letters.has(k)) letters.set(k, letters.size); const n = letters.get(k); return String.fromCharCode(65 + n % 26) + (n > 25 ? Math.floor(n / 26) : ''); };
    const parts = c.parts.map((e) => { const I = e.info, t = e.terminals().map((x) => at(x.p)), nm = (names.get(e.id) || {}).text || '';
      return I.name + ' ' + (e instanceof Battery && nm.charAt(0) === 'ε' ? nm.slice(1) : nm) + (e.tag ? ' (' + e.tag + ')' : '') + (I.hasValue ? ', ' + e.valueText() : '') + (I.isThrow ? ', at position ' + e.position : I.isSwitch ? (e.closed ? ', closed' : ', open') : '')
        + (t.length === 1 ? ', at ' + t[0] : t.length > 2 ? ', joining ' + t.join(', ') : e instanceof Battery || e instanceof Meter ? ', plus end at ' + t[0] + ', minus end at ' + t[1] : ', from ' + t[0] + ' to ' + t[1]); });
    return A11y.words('A circuit. Letters name points joined by wire. ' + parts.join('; ') + '.'); }

  // ---- one line on what the circuit is doing ----
  summary() { const b = this.bench, c = b.circuit, sol = b.sol, sim = b.sim, n = (K) => c.ofType(K).length, plural = (k, one, many) => k ? k + ' ' + (k > 1 ? many : one) : '';
    if (c.isEmpty) return { statusText: 'empty', summaryText: b.task ? 'Use + Add Element to put parts on the grid.' : 'Use + Add Element to put parts on the grid, or load a preset above.' };
    if (sol && sol.shorted) return { statusText: 'short circuit', summaryText: 'A source is shorted by a zero-resistance path — current would be unlimited. Add a resistor in that loop.' };
    // (the words fit what is on the bench: an AC source has a frequency to differ in and no internal resistance to give)
    if (sol && sol.clash) { const ac = n(AcSource) > 0, bat = n(Battery) > 0;
      return { statusText: 'sources clash', summaryText: 'Two sources wired straight across each other disagree about the voltage between those two points (' + (!ac ? 'different EMFs' : bat ? 'a battery across an AC source, or different EMFs' : 'different amplitudes or frequencies') + ', or one of them is the other way round), so the current between them would be unlimited. ' + (bat ? 'Give a battery some internal resistance, or put a resistor between them.' : 'Put a resistor between them.') }; }
    if (!sol || !sol.solved) return { statusText: 'no solution', summaryText: 'Part of the circuit can’t be solved as wired — look for a loop with a source or an inductor and no resistance in it.' };
    const bits = [plural(n(Resistor), 'resistor', 'resistors'), plural(n(Battery), 'battery', 'batteries'), plural(n(AcSource), 'AC source', 'AC sources'), plural(n(Capacitor), 'capacitor', 'capacitors'), plural(n(Inductor), 'inductor', 'inductors')].filter(Boolean);
    // an open switch only matters once it is wired in; "running" only means something once a part is
    const open = c.ofType(Switch).some((s) => !s.closed && c.wired(s)), switches = n(Switch) + n(ThrowSwitch), wiredUp = c.parts.some((e) => !(e instanceof Ground) && c.wired(e));
    // every reading zero in a battery circuit: say why, rather than leave the reader to hunt for the gap
    // (zero as the readouts show it: a charged capacitor in an open string leaks a fraction of a nanoamp)
    const dead = wiredUp && !open && !c.clocked && n(Battery) + n(AcSource) > 0 && c.parts.every((e) => !(Math.abs(sol.current(e)) > Fmt.ZERO_A));
    const idle = c.parts.every((e) => !(Math.abs(sol.current(e)) > Fmt.ZERO_A));
    let text = (open ? 'Switch open — click its lever to close the loop. ' : '') + (bits.join(', ') || 'No source or load yet');
    if (!wiredUp) text += ' — nothing is wired up yet. Drag from a terminal to lay wire.';
    // (an open switch that leaves every branch without current is waiting, not running)
    else if (c.clocked) text += sim.playing ? (open && idle ? '.' : ' — running.') + (open ? '' : ' ' + (switches ? 'Throw a switch or press' : 'Press') + ' ↻ t=0 to watch it from the start.') : ' — paused. Press ▶ Run to carry on.';
    else if (dead) text += '. No current is flowing — ' + (Panel.balanced(c, sol) ? 'the loop is complete, but the batteries face each other and their EMFs cancel.' : 'look for a gap in the loop.');
    else text += c.ofType(Meter).length ? '.' : ' — add meters to read any branch, or click a part to see its ΔV, I and P.';
    // the clock keeps going while everything waits for the switch (Seth, 2026-11-18): say what it will do
    if (open && c.clocked && idle) text += ' The clock starts again from 0 when you close it.';
    if (this.covered) text = 'The readings are covered: work them out first, then press “Show readings”. ' + text;
    if (!c.ofType(Ground).length && b.has('part.ground') && !b.task) text += ' Add a ground if you want to probe node potentials.';
    return { statusText: sim.timed ? Fmt.clock(sim.shown) : 'steady', summaryText: text }; }

  // ---- overlays ----
  share() { const app = this.app, st = this.ui;
    return { showShare: !!st.showShare, onCloseShare: () => app.setState({ showShare: false }), shareUrl: st.showShare ? ShareLink.url(this.bench.circuit, st.shareHide) : '', onCopyShare: () => app.copyShare(), copyLabel: st.shareCopied ? 'Copied' : 'Copy',
      copyBtnStyle: "min-width:86px;flex:none;font-family:'Source Sans 3',sans-serif;font-size:12px;font-weight:700;padding:9px 15px;border-radius:8px;cursor:pointer;border:1px solid " + (st.shareCopied ? '#2f8f56' : 'rgba(224,184,90,0.5)') + ';background:' + (st.shareCopied ? '#2f8f56' : 'rgba(191,138,30,0.3)') + ';color:#fff;',
      shareHide: !!st.shareHide, onToggleShareHide: () => app.setState((s) => ({ shareHide: !s.shareHide, shareCopied: false })), selectAll: (e) => e.target.select() }; }

  info() { const app = this.app, b = this.bench;
    return { showInfo: !!this.ui.showInfo, infoWhole: !b.staged, infoStaged: b.staged, infoTime: b.staged && b.stage >= 3, infoBuild: b.staged && b.stage >= 2, onCloseInfo: () => app.setState({ showInfo: false }), infoFormulas: [
      { expr: '\\Delta V_R = IR', desc: 'Ohm’s law for each resistor' },
      { expr: 'P = I\\,\\Delta V', desc: 'power: a resistor turns electrical energy into thermal energy at this rate, and a battery supplies it' },
      { expr: '\\textstyle\\sum I_{\\text{in}}=\\sum I_{\\text{out}}', desc: 'Kirchhoff’s junction law at every node' },
      { expr: '\\textstyle\\sum \\Delta V_{\\text{loop}} = 0', desc: 'Kirchhoff’s loop law around every closed loop' },
      { expr: '\\tau = RC', desc: 'time constant of a charging or discharging capacitor' },
      { expr: 'I_C = C\\,\\dfrac{d(\\Delta V_C)}{dt}', desc: 'capacitor current follows the rate of voltage change' },
      { expr: '\\Delta V_L = L\\,\\dfrac{dI}{dt}', desc: 'inductor voltage follows the rate of current change' },
      { expr: '\\tau = \\dfrac{L}{R}', desc: 'time constant of the current in an RL loop' },
      { expr: '\\omega_0 = \\dfrac{1}{\\sqrt{LC}}', desc: 'natural angular frequency of an LC loop; a series RLC loop driven at it resonates' }].filter((x, i) => !b.staged || Stage.INFO[i] <= b.stage) }; }

  // ---- the key to the symbols: the parts of this stage, and whatever else is on the bench ----
  key() { const app = this.app, b = this.bench; if (!this.ui.showKey) return { showKey: false, keyItems: [] };
    const here = new Set(b.circuit.parts.map((e) => e.type));
    const row = (icon, name, text) => ({ name, text, iconStyle: icon + 'width:64px;height:37px;' });
    const items = Object.keys(UI.KEY).filter((k) => !ELEMENTS[k] || here.has(k) || b.offers(k)).map((k) => row(UI.icons[k], UI.KEY[k][0], UI.KEY[k][1]));
    return { showKey: true, onCloseKey: () => app.setState({ showKey: false }), keyItems: items }; }

  exampleCard() { const app = this.app, st = this.ui, ex = app.example, m = st.showExample ? ex.model() : null, pick = (kind) => () => { app.example = new WorkedExample(kind); app.setState({ showSol: false }); };
    const exKinds = WorkedExample.ORDER.map(([k, label]) => ({ label, onClick: pick(k), style: 'font-size:11.5px;font-weight:700;padding:6px 12px;border-radius:8px;cursor:pointer;border:1px solid ' + (ex.kind === k ? 'rgba(240,185,207,0.7)' : 'rgba(224,165,192,0.25)') + ';background:' + (ex.kind === k ? 'rgba(240,185,207,0.28)' : 'rgba(255,255,255,0.05)') + ';color:#fff;' }));
    const steps = m ? m.steps : [], last = steps.length - 1;
    return { showExample: !!st.showExample, showSol: !!st.showSol, exTitle: m ? m.title : '', exBlurb: m ? m.blurb : '', exTip: m ? m.tip : '', exKinds, exGiven: m ? m.given : [],
      exSteps: steps.map((s, i) => ({ ...s, boxStyle: 'background:' + (i === last ? 'rgba(240,185,207,0.12)' : 'rgba(255,255,255,0.05)') + ';border:1px solid ' + (i === last ? 'rgba(240,185,207,0.3)' : 'transparent') + ';border-radius:10px;padding:10px 13px;' })),
      onShowExample: () => app.setState({ showExample: true, showSol: false }), onCloseExample: () => app.setState({ showExample: false }), onShowSol: () => app.setState((s) => ({ showSol: !s.showSol })),
      onNewNumbers: () => { ex.roll(); app.setState({ showSol: false }); }, onBuildEx: () => { ex.build(this.bench); app.setState({ showExample: false }); },
      solBtnLabel: st.showSol ? 'Hide solution' : 'Show solution →', solBtnBg: st.showSol ? 'rgba(255,255,255,0.08)' : 'rgba(240,185,207,0.16)' }; }

  bugForm() { const app = this.app, st = this.ui, res = st.bugResult || '';
    return { showBug: !!st.showBug, onCloseBug: () => app.setState({ showBug: false }), stopBug: (e) => e.stopPropagation(), onBugText: (e) => app.setState({ bugText: e.target.value }), onBugEmail: (e) => app.setState({ bugEmail: e.target.value }),
      onSubmitBug: () => app.submitBug(), bugBtnLabel: st.bugSending ? 'Sending…' : 'Send report',
      bugBtnStyle: "flex:none;font-family:'Source Sans 3',sans-serif;font-size:12px;font-weight:700;padding:9px 15px;border-radius:8px;cursor:pointer;border:1px solid rgba(255,255,255,0.28);background:rgba(255,255,255,0.14);color:#fff;opacity:" + (st.bugSending ? '0.6' : '1') + ';',
      bugMsg: res.replace(/^(ok|err):/, ''), bugMsgColor: res.slice(0, 3) === 'ok:' ? '#7fd1a4' : '#f0a5a5' }; }
}
