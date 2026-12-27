// =====================================================================
// Panel -- the page around the canvas: toolbar, the clock, the selected
// element's card (with its free-body table), the motion of every block,
// the summary and the overlays. It reads the workbench and calls back into
// the app; it never changes the bench itself.
// =====================================================================
const UI = {
  row: 'display:flex;align-items:center;gap:8px;width:100%;font-size:12px;font-weight:600;color:#3a414a;background:transparent;border:none;border-radius:7px;padding:7px 9px;cursor:pointer;text-align:left;',
  header: 'font-size:9.5px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#656d76;padding:8px 9px 3px;',
  zoom: 'font-size:12px;font-weight:700;width:24px;height:24px;display:flex;align-items:center;justify-content:center;border-radius:6px;cursor:pointer;border:1px solid rgba(255,255,255,0.18);background:rgba(255,255,255,0.07);color:#d7dee5;',
  // a measuring tool's button on the canvas, lit while the tool is out
  tool: (on) => 'font-size:11px;font-weight:700;height:24px;padding:0 6px;display:flex;align-items:center;gap:3px;border-radius:6px;cursor:pointer;white-space:nowrap;border:1px solid ' + (on ? 'rgba(240,200,96,0.8)' : 'rgba(255,255,255,0.18)') + ';background:' + (on ? 'rgba(191,138,30,0.45)' : 'rgba(255,255,255,0.07)') + ';color:' + (on ? '#fff3cf' : '#d7dee5') + ';',
  // a toolbar button that lights up while its menu is open
  drop: (on) => 'display:flex;align-items:center;gap:5px;font-size:11px;font-weight:600;padding:6px 10px;border-radius:8px;cursor:pointer;border:1px solid ' + (on ? '#bf8a1e' : '#d3d8dd') + ';background:' + (on ? '#f6f0db' : '#fff') + ';color:#525a63;',
  step: (on) => 'font-size:14px;line-height:1;font-weight:600;padding:5px 8px;border-radius:8px;border:1px solid #d3d8dd;background:#fff;color:#525a63;cursor:' + (on ? 'pointer' : 'default') + ';opacity:' + (on ? '1' : '0.35') + ';',
  // one of a set of choices on the selected-element card (lit when it is the current one)
  chip: (on) => "font-family:'Source Sans 3',sans-serif;font-size:11px;font-weight:600;padding:4px 10px;border-radius:999px;cursor:pointer;border:1px solid " + (on ? '#bf8a1e' : '#d7dbe0') + ';background:' + (on ? '#f6f0db' : '#fff') + ';color:' + (on ? '#7a5a12' : '#525a63') + ';',
  chipHead: 'font-size:9px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;color:#656d76;margin-right:2px;',
  // the little pictures in the Add menu
  icon(inner) { const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 14" width="24" height="14">' + inner + '</svg>';
    return "width:24px;height:14px;display:inline-block;flex:none;background-repeat:no-repeat;background-position:center;background-size:contain;background-image:url('data:image/svg+xml," + encodeURIComponent(svg) + "');"; },
};

UI.S0 = 'stroke="#6b5a2a" fill="none" stroke-linecap="round" stroke-linejoin="round"';
UI.S = UI.S0 + ' stroke-width="1.5"';
UI.icons = {
  block: UI.icon('<rect x="6" y="3" width="12" height="9" rx="1" fill="#4f86c6" stroke="#2c4f78" stroke-width="1"/>'),
  floor: UI.icon('<path ' + UI.S0 + ' stroke-width="2" d="M2,9 L22,9"/><path stroke="#6b5a2a" stroke-width="1" d="M4,9 L2,12 M8,9 L6,12 M12,9 L10,12 M16,9 L14,12 M20,9 L18,12"/>'),
  ramp: UI.icon('<path fill="#e6ebf0" stroke="#6b5a2a" stroke-width="1.5" stroke-linejoin="round" d="M3,12 L21,12 L21,3 Z"/>'),
  wall: UI.icon('<path ' + UI.S0 + ' stroke-width="2" d="M14,1 L14,13"/><path stroke="#6b5a2a" stroke-width="1" d="M14,3 L17,1 M14,6 L17,4 M14,9 L17,7 M14,12 L17,10"/>'),
  ceiling: UI.icon('<path ' + UI.S0 + ' stroke-width="2" d="M2,4 L22,4"/><path stroke="#6b5a2a" stroke-width="1" d="M4,4 L6,1 M8,4 L10,1 M12,4 L14,1 M16,4 L18,1 M20,4 L22,1"/>'),
  pulley: UI.icon('<circle cx="12" cy="7" r="5" fill="#e6ebf0" stroke="#6b5a2a" stroke-width="1.5"/><circle cx="12" cy="7" r="1.2" fill="#6b5a2a"/>'),
  anchor: UI.icon('<circle cx="12" cy="7" r="3" fill="#fff" stroke="#6b5a2a" stroke-width="1.5"/>'),
  rope: UI.icon('<path stroke="#a8862f" stroke-width="1.6" fill="none" d="M2,10 C8,10 8,4 12,4 C16,4 16,10 22,10"/>'),
  spring: UI.icon('<path stroke="#8a5ab0" stroke-width="1.4" fill="none" d="M2,7 L5,7 L6.5,3 L9.5,11 L12.5,3 L15.5,11 L18.5,3 L19.5,7 L22,7"/>'),
  push: UI.icon('<path stroke="#d9782a" stroke-width="2.4" fill="none" d="M3,7 L16,7"/><path fill="#d9782a" d="M15,3 L22,7 L15,11 Z"/>'),
};

class Panel {
  static VIEW = [['fbd', 'Free-body arrows', 'Every force on each block (or only the selected one), drawn from its center to one scale'], ['components', 'Components', 'For the selected block: each force split along and across the surface it rests on'], ['grid', 'Grid', 'The meter grid']];
  static G = [[9.8, 'Earth'], [1.62, 'Moon'], [3.71, 'Mars'], [24.8, 'Jupiter']];
  static NOTES = {
    block: 'A particle with a size: forces act at its center, and it never tips or spins. It takes the slope of whatever it rests on.',
    surface: 'Things press only on its top side (the side its hatching is not on). Drag the gold handle to tilt and stretch it.',
    pulley: 'Ideal: no mass and no friction, so a rope over it has the same tension on both sides.',
    anchor: 'A fixed point for a rope or a spring.',
    rope: 'Massless and unstretchable: one tension all along it. It can go slack, but it never pushes.',
    spring: 'Hooke’s law, both ways: the force is k times the stretch. Compressed, it pushes.',
    push: 'A steady applied force on the block. Drag the gold handle at its tail to aim it.',
  };
  // each force's symbol (the course's: F_G, F_N, F_T; friction f_s, f_k): the letter that carries the arrow, and its subscript
  static SYM = { weight: ['F', 'G'], normal: ['F', 'N'], static: ['f', 's'], kinetic: ['f', 'k'], tension: ['F', 'T'], spring: ['F', 'sp'], applied: ['F', ''] };
  // the canvas colors as TEXT on the panel: the same hues, dark enough to read (4.5 to 1). One set for every bench: docs/CONVENTIONS.md
  static INK = { weight: '#c23b3b', normal: '#2a6bab', static: '#85600a', kinetic: '#85600a', tension: '#36761f', spring: '#8a4fb0', applied: '#a35009' };
  // One vector read-out: the symbol typeset by KaTeX (\vec over an italic letter, roman subscript), the vector as
  // ⟨ x, y, 0 ⟩ in mono with its unit. What it is and its magnitude come up when the row is hovered (or tapped):
  // a magnitude written as the plain letter (F_G = 29.4 N), no arrow and no bars; the net force's as F_net, since
  // ΣF could be misread as a sum of magnitudes.
  static tex(letter, sub, pre, arrow) { const s = sub ? '_{' + (/^\d+$/.test(sub) ? sub : '\\text{' + sub + '}') + '}' : '';
    return (arrow === false ? letter : '\\vec{' + letter + '}') + s; }
  static vec(letter, sub, value, unit, o) { o = o || {}; if (value === Fmt.HIDDEN) o = { ...o, mag: '' }; const col = o.col || '#3a414a', key = o.key || letter + sub + (o.pre || '');
    const tipOn = !!o.tip && o.tip === key, has = !!(o.what || o.mag);
    return { key, tex: Panel.tex(letter, sub, o.pre), val: value, unit, what: o.what || '', mag: o.mag || '', magTex: Panel.tex(o.magL || letter, o.magS != null ? o.magS : sub, '', false), hasMag: !!o.mag,
      symStyle: 'color:' + col + ';font-size:' + (o.size || 14.5) + 'px;flex:none;', tipOn: has && tipOn,
      rowStyle: 'position:relative;display:flex;align-items:baseline;gap:5px;white-space:nowrap;padding:0 4px;margin:0 -4px;border-radius:6px;line-height:1.35;cursor:' + (has ? 'help' : 'default') + ';background:' + (has && tipOn ? '#eef2f6' : 'transparent') + ';',
      aria: Panel.speak(letter, sub, value, unit, o), onEnter: has && o.setTip ? () => o.setTip(key) : () => {}, onLeave: has && o.setTip ? () => o.setTip(null) : () => {}, onTap: has && o.setTip ? () => o.setTip(tipOn ? null : key) : () => {} }; }
  // a vector read-out for a screen reader: what it is, its components, its magnitude
  static speak(letter, sub, value, unit, o) { const name = o.what ? o.what.replace(/:.*/, '') : letter === 'a' ? 'Acceleration' : letter === 'v' ? 'Velocity' : letter + (sub ? '_' + sub : ''); if (value === Fmt.HIDDEN) return name + ': hidden';
    const [x, y] = value.replace(/[⟨⟩]/g, '').split(','); return name + ': x component ' + x.trim() + ', y component ' + y.trim() + ', in ' + unit.replace(/ · .*/, '') + (o.mag ? '; magnitude ' + o.mag : ''); }
  static WHAT = { weight: 'force of gravity', normal: 'normal force', static: 'static friction', kinetic: 'kinetic friction', tension: 'tension', spring: 'spring force', applied: 'applied force' };

  // with nothing picked in a task: never a promise of something to change where a click leads to locked boxes
  static taskHint(b) { const more = b.hidden ? '' : ' Click a block to see every force on it.'; const R = b.task.rules;
    return b.wanted.length && b.wanted.some((w) => { const { el, key } = b.part(w); return el && b.can(el, key); }) ? 'What you change is in the yellow bar above the picture.' + more
      : ADD_MENU.some((m) => b.canAdd(m.key)) ? 'Press + Add to put in what the task asks for.' + more : more.trim() || 'Press ▶ Run to watch.'; }

  constructor(app) { this.app = app; }
  get bench() { return this.app.bench; }
  get ui() { return this.app.state; }
  all() { return { ...this.header(), ...this.toolbar(), ...this.canvas(), ...this.inspector(), ...this.motion(), ...this.summary(), ...this.share(), ...this.info(), ...this.bugForm(), stop: (e) => e.stopPropagation() }; }

  // ---- title bar ----
  header() { const app = this.app, st = this.ui, b = this.bench, set = (p) => () => app.setState(p);
    const row = (a) => "display:flex;align-items:center;gap:8px;width:100%;font-family:'Source Sans 3',sans-serif;font-size:12.5px;font-weight:600;color:#dbe6ef;background:" + (a ? 'rgba(191,138,30,0.36)' : 'transparent') + ';border:none;border-radius:7px;padding:8px 9px;cursor:pointer;text-align:left;';
    const side = (a) => "display:flex;align-items:center;gap:9px;width:100%;font-family:'Source Sans 3',sans-serif;font-size:13px;font-weight:600;color:#dbe6ef;background:" + (a ? 'rgba(191,138,30,0.36)' : 'rgba(255,255,255,0.05)') + ';border:1px solid ' + (a ? 'rgba(224,184,90,0.6)' : 'rgba(255,255,255,0.08)') + ';border-radius:8px;padding:9px 11px;cursor:pointer;text-align:left;';
    const dot = (a) => (a ? 'display:inline-block;width:7px;height:7px;border-radius:50%;background:#e0b85a;flex:none;' : 'display:inline-block;width:7px;height:7px;flex:none;');
    const mk = (icon, label, onClick, active) => ({ icon, label, onClick, rowStyle: row(active), sideStyle: side(active), dotStyle: dot(active) });
    const task = b.task, R = task && task.rules;
    // (a task keeps the student in the task: no other sims, no clearing the bench, no share link; the open bench is a new tab)
    const menuItems = task ? [
      mk('ⓘ', 'Info', () => app.setState((s) => ({ showInfo: !s.showInfo, menuOpen: false })), !!st.showInfo),
      mk('↺', 'Reset the task', () => { b.resetTask(); app.setState({ menuOpen: false }); }),
      mk('⤢', 'Open the full bench (ungraded)', () => { try { window.open(location.pathname, '_blank', 'noopener'); } catch (e) {} app.setState({ menuOpen: false }); }),
      mk('🐞', 'Submit bug', set({ showBug: true, menuOpen: false, bugText: '', bugEmail: '', bugResult: '', bugSending: false })),
    ] : [
      mk('←', 'All sims', () => { try { window.open('../', '_blank', 'noopener'); } catch (e) {} }),
      mk('ⓘ', 'Info', () => app.setState((s) => ({ showInfo: !s.showInfo, menuOpen: false })), !!st.showInfo),
      ...(b.staged ? [] : [mk('↺', 'Clear bench', () => { b.clear(); app.setState({ menuOpen: false }); })]),
      mk('↗', 'Share link', () => app.setState({ showShare: true, menuOpen: false, shareCopied: false, shareHide: b.hidden })),
      mk('🐞', 'Submit bug', set({ showBug: true, menuOpen: false, bugText: '', bugEmail: '', bugResult: '', bugSending: false })),
    ];
    // (the bench in words and tables, for a student who uses a screen reader: 74-text-panel.js)
    menuItems.splice(1, 0, mk('☷', st.text ? 'Picture view' : 'Text view (words and tables)', () => { app.setState({ menuOpen: false }); app.setTextView(!st.text, true); }, !!st.text));
    const all = b.allControls;
    return { textOn: !!st.text, picOn: !st.text, setText: app.setText, setLive: app.setLive, onToggleText: () => app.setTextView(!st.text), textBtnLabel: st.text ? 'Picture view' : 'Text view', textBtnTitle: st.text ? 'Back to the picture of the bench' : 'The bench in words and tables, for a screen reader or the keyboard', textBtnClass: st.text ? '' : 'acc-skip',
      menuOpenStr: st.menuOpen ? 'true' : 'false', showStageBtn: b.stage > 0, stagePressed: all ? 'true' : 'false', stageTitle: all ? 'Back to the controls this page needs' : 'Show every control of the bench', onToggleStage: app.run(() => { b.setAll(!b.allControls); if (app.fit) app.fit.again(); app.setState({ addOpen: false, presetsOpen: false, viewOpen: false }); }),
      stageBtnStyle: "display:flex;align-items:center;justify-content:center;font-family:'Source Sans 3',sans-serif;font-size:11.5px;font-weight:600;padding:6px 10px;border-radius:8px;cursor:pointer;white-space:nowrap;border:1px solid " + (all ? 'rgba(240,200,96,0.8)' : 'rgba(255,255,255,0.22)') + ';background:' + (all ? 'rgba(191,138,30,0.45)' : 'transparent') + ';color:' + (all ? '#fff3cf' : '#cfe0f2') + ';',
      big: app.big, menuItems, variantNote: task ? 'A task: the page around this bench checks your work' : 'An open bench for forces and motion', showHideBtn: !(R && R.hides('forces')), menuOpen: !!st.menuOpen, onToggleMenu: () => app.setState((s) => ({ menuOpen: !s.menuOpen, addOpen: false, presetsOpen: false, viewOpen: false })), onCloseMenu: set({ menuOpen: false }),
      menuBtnStyle: 'display:flex;align-items:center;justify-content:center;width:32px;height:30px;font-size:16px;border-radius:8px;cursor:pointer;border:1px solid ' + (st.menuOpen ? 'rgba(224,184,90,0.7)' : 'rgba(255,255,255,0.28)') + ';background:' + (st.menuOpen ? 'rgba(191,138,30,0.32)' : 'rgba(255,255,255,0.08)') + ';color:#cfe0f2;',
      hideLabel: b.hidden ? 'Show forces' : 'Hide forces', hideTitle: b.hidden ? 'Show the forces and the numbers' : 'Hide every force and its value, to draw the free-body diagram first', onToggleHide: app.run(() => b.hide(!b.hidden)) }; }

  // ---- toolbar: Add, Presets, View, New, undo / redo ----
  toolbar() { const app = this.app, st = this.ui, b = this.bench, shut = { addOpen: false, presetsOpen: false, viewOpen: false }, open = (k) => () => app.setState((s) => ({ ...shut, menuOpen: false, [k]: !s[k] })), close = () => app.setState(shut);
    const groups = []; for (const m of ADD_MENU) { let g = groups.find((x) => x.name === m.group); if (!g) groups.push((g = { name: m.group, rows: [] })); g.rows.push(m); }
    const half = Math.ceil(groups.reduce((n, g) => n + g.rows.length + 1, 0) / 2), addItems = []; let col = 1, row = 1;
    for (const g of groups) { if (col === 1 && row > 1 && row + g.rows.length > half + 1) { col = 2; row = 1; }
      const cell = () => 'grid-column:' + col + ';grid-row:' + (row++) + ';';
      addItems.push({ header: true, isBtn: false, label: g.name, rowStyle: UI.header + cell() });
      for (const m of g.rows) addItems.push({ header: false, isBtn: true, label: m.label, title: m.hint, iconStyle: UI.icons[m.key] || '', iconText: '', rowStyle: UI.row + cell(), onClick: () => { b.add(m.key); close(); app.refresh(); } }); }
    const task = b.task, R = task && task.rules; for (let i = addItems.length - 1; i >= 0; i--) { const it = addItems[i], m = ADD_MENU.find((x) => x.label === it.label && it.isBtn); if (m && !b.canAdd(m.key)) addItems.splice(i, 1); }
    // (a group heading with nothing left under it goes too; the rest keep their places in the two columns)
    for (let i = addItems.length - 1; i >= 0; i--) if (addItems[i].header && (i + 1 >= addItems.length || addItems[i + 1].header)) addItems.splice(i, 1);
    const presetItems = PRESETS.filter((p) => b.has(Stage.preset(p.key))).map((p) => ({ label: p.label, title: b.hidden ? '' : p.note, rowStyle: UI.row, onClick: () => { b.loadPreset(p.key); close(); app.refresh(); } }));
    const viewItems = Panel.VIEW.filter(([key]) => !(R && R.hides(key)) && b.has('view.' + key)).map(([key, label, title]) => ({ label, title, mark: b.scene.opts[key] ? '✓' : '', pressed: b.scene.opts[key] ? 'true' : 'false', rowStyle: UI.row, onClick: app.run(() => b.toggleOpt(key)) }));
    // (after the arrows: their numbers, which can go while the arrows stay)
    if (!(R && R.hides('values')) && b.has('view.values')) viewItems.splice(Math.min(1, viewItems.length), 0, { label: 'Values', title: 'The magnitude of each force written beside its arrow (off: just the symbol, F_G, F_N, F_T, f …)', mark: b.values ? '✓' : '', pressed: b.values ? 'true' : 'false', rowStyle: UI.row, onClick: app.run(() => b.showValues(!b.values)) });
    if (viewItems.length) viewItems.push({ label: 'Text view', title: 'The bench in words and tables, for a screen reader or the keyboard', mark: '', pressed: 'false', rowStyle: UI.row, onClick: () => { close(); app.setTextView(true, true); } });
    return { addOpenStr: st.addOpen ? 'true' : 'false', presetsOpenStr: st.presetsOpen ? 'true' : 'false', viewOpenStr: st.viewOpen ? 'true' : 'false', showAdd: addItems.some((x) => x.isBtn) && (b.has('build') || !!(R && R.allow)), showPresets: !task && b.has('presets'), showUndo: !(R && R.hides('undo')) && b.has('undo'), showView: b.has('view'), newLabel: task || b.staged ? 'Reset' : 'New', newTitle: task ? 'Back to the task’s starting set-up' : b.staged ? 'Back to the set-up you started from' : 'Clear the bench and start again',
      addBtnStyle: UI.drop(!!st.addOpen), addOpen: !!st.addOpen, onToggleAdd: open('addOpen'), onCloseAdd: close, addItems,
      presetBtnStyle: UI.drop(!!st.presetsOpen), presetsOpen: !!st.presetsOpen, onTogglePresets: open('presetsOpen'), onClosePresets: close, presetItems,
      viewBtnStyle: UI.drop(!!st.viewOpen), viewOpen: !!st.viewOpen, onToggleView: open('viewOpen'), onCloseView: close, viewItems,
      onNew: app.run(() => b.clear()), undoStyle: UI.step(b.history.canUndo), redoStyle: UI.step(b.history.canRedo), onUndo: app.run(() => b.undo()), onRedo: app.run(() => b.redo()) }; }

  // ---- the canvas: the clock (bottom left), measuring tools and zoom (bottom right) ----
  canvas() { const app = this.app, b = this.bench, zoom = (label, title, fn, hold) => ({ label, title, name: title.replace(/ \(.*/, ''), style: UI.zoom, onClick: app.run(fn), hold: hold || '' });
    const box = (side) => 'position:absolute;bottom:10px;' + side + ':10px;display:flex;align-items:center;gap:4px;background:rgba(15,23,34,0.78);border:1px solid rgba(255,255,255,0.14);border-radius:8px;padding:4px;';
    // (the clock keeps one width, running or not: a box that grows on Run would push the graph down the page)
    const wide = (style, px) => style + 'min-width:' + px + 'px;box-sizing:border-box;justify-content:center;';
    const sp = b.speed, speedLabel = sp === 1 ? '1×' : sp === 0.5 ? '½×' : '¼×';
    const R = b.task && b.task.rules, noTools = !!(R && R.hides('tools')) || !b.has('tools'), noZoom = b.viewFixed, noClock = !!(R && R.hides('clock'));
    return { setCanvas: app.setCanvas, zoomBoxStyle: box('right') + (app.stackBoxes ? 'bottom:50px;' : '') + (noTools && noZoom ? 'display:none;' : ''), clockBoxStyle: box('left') + (noClock ? 'display:none;' : ''), toolSepStyle: 'width:1px;height:18px;background:rgba(255,255,255,0.16);margin:0 2px;' + (noTools || noZoom ? 'display:none;' : ''),
      toolBtns: noTools ? [] : [{ label: '📏 Tape', name: 'Tape measure', pressed: b.measure.tape ? 'true' : 'false', title: b.measure.tape ? 'Put the tape measure away' : 'A tape measure: drag either end to pull it out, drag the tape to move it', style: UI.tool(!!b.measure.tape), onClick: app.run(() => b.toggleTape()) },
        { label: '∠ Angle', name: 'Angle tool', pressed: b.measure.angleOn ? 'true' : 'false', title: b.measure.angleOn ? 'Stop measuring angles' : 'Measure an angle: click two lines (surfaces, ropes, springs or the tape)', style: UI.tool(b.measure.angleOn), onClick: app.run(() => b.toggleAngle()) }],
      zoomBtns: noZoom ? [] : [zoom('−', 'Zoom out (hold to keep zooming)', () => { b.view.zoomBy(1 / 1.25); b.dirty = true; }, 'free'), zoom('⤡', 'Fit everything in view', () => b.fit()), zoom('+', 'Zoom in (hold to keep zooming)', () => { b.view.zoomBy(1.25); b.dirty = true; }, 'free')],
      zoomPct: noZoom ? '' : b.view.percent,
      clockBtns: [{ label: b.playing ? '❚❚ Pause' : '▶ Run', name: b.playing ? 'Pause' : 'Run', title: b.playing ? 'Stop the clock (Space)' : 'Start the clock (Space)', style: wide(UI.tool(b.playing), 78), onClick: app.run(() => b.toggle()) },
        { label: '↺', name: 'Back to the start', title: 'Back to the start (t = 0)', style: UI.zoom, onClick: app.run(() => b.reset()) },
        ...(b.has('step') ? [{ label: '⏭', name: 'Step on one thirtieth of a second', title: 'Step on 1/30 s (hold to keep stepping)', style: UI.zoom, onClick: app.run(() => b.stepOnce()), hold: 'free' }] : []),
        ...(!b.has('slow') ? [] : [{ label: speedLabel, name: 'Speed: ' + (sp === 1 ? 'full' : sp === 0.5 ? 'half' : 'a quarter'), title: 'Speed: full, half or quarter (slow motion)', style: wide(UI.tool(sp < 1), 32), onClick: app.run(() => { const k = Workbench.SPEEDS.indexOf(sp); b.speed = Workbench.SPEEDS[(k + 2) % 3]; b.rev++; }) }])],
      timeStr: 't = ' + Fmt.time(b.time), ...this.graphBar() }; }

  // ---- the graphs' controls: which graphs, and (for motion) along which axis ----
  static GRAPHS = [['motion', 'Motion', 'Position, velocity and acceleration against time'], ['forces', 'Forces', 'The magnitude of each force on the block, and of the net force, against time'], ['energy', 'Energy', 'Kinetic, potential and thermal energy against time, with bars for the moment shown'], [null, 'Off', 'Hide the graphs']];
  static AXES = [['x', 'x', 'Components along x (across)'], ['y', 'y', 'Components along y (up)'], ['s', 'along surface', 'Along the surface the block starts on, pointing the way it first speeds up']];
  graphBar() { const app = this.app, b = this.bench, sub = Graphs.subject(b);
    const R = b.task && b.task.rules;
    return { hasGraph: !!b.graph, showGraphBar: !(R && R.hides('graphs')) && Panel.GRAPHS.some(([k]) => k && b.hasGraph(k)), setGraph: app.setGraph, graphStyle: (b.graph ? 'display:block;' : 'display:none;') + 'width:100%;height:' + ((app.fit && app.fit.g) || Graphs.H) + 'px;margin-top:7px;border-radius:10px;cursor:ew-resize;touch-action:none;',
      graphTabs: Panel.GRAPHS.filter(([k]) => !k || b.hasGraph(k)).map(([k, label, title]) => ({ label, title, name: k ? label + ' graphs' : 'Graphs off', pressed: b.graph === k ? 'true' : 'false', style: UI.chip(b.graph === k), onClick: app.run(() => b.setGraph(k)) })),
      hasAxes: b.graph === 'motion' && b.has('axes'), axisChips: Panel.AXES.filter(([k]) => k !== 's' || b.has('axis.s')).map(([k, label, title]) => ({ label, title, name: 'Graphs along ' + (k === 's' ? 'the surface' : k), pressed: b.axis === k ? 'true' : 'false', style: UI.chip(b.axis === k), onClick: app.run(() => b.setAxis(k)) })),
      graphHint: !b.graph ? '' : (b.graph === 'energy' ? 'Every block on the bench; U_g is zero at the lowest point each reaches. ' : sub ? 'Of ' + b.scene.label(sub.el) + (b.scene.blocks.length > 1 ? ' (or click another)' : '') + '. ' : '') + 'Drag along it to go back in time.' }; }

  // ---- the selected element ----
  inspector() { const app = this.app, b = this.bench, el = b.selected, st = this.ui, hide = b.hidden, w = b.world;
    const none = { hasSel: false, noSel: true, selKind: '', selLabel: '', selFields: [], vecFields: [], hasVecs: false, muRows: [], hasMu: false, selChips: [], hasChips: false, selNote: '', hasForces: false, forceRows: [], forceHead: '', netText: '', motionRows: [], canTurn: false, canCopy: false, canDelete: false,
      noSelText: b.task ? Panel.taskHint(b) : b.staged ? 'Click a block to see every force on it. Click a push (orange arrow) to change it.' : b.scene.isEmpty ? 'Use + Add to put a floor or ramp on the bench and a block on it, then press Run. Or start from a preset.' : 'Click a block to see every force on it. Drag things to move them; a block settles onto whatever it is dropped on.',
      onRotL: () => {}, onRotR: () => {}, onDup: () => {}, onDelete: () => {} };
    if (!el) return none;
    const d = st.draft, text = (k) => (d && d.id === el.id && d.field === k ? d.text : String(Math.round(el[k] * 1000) / 1000));      // (three decimals in the box; the value itself keeps its precision)
    // (a setting the task fixes shows as a plain value, not a box)
    const box = (s) => { const on = b.can(el, s.key); return { label: s.tex ? '' : s.label, tex: s.tex || '', isTex: !!s.tex, unit: s.unit || '', value: text(s.key), min: s.min, max: s.max, step: s.step, onChange: (e) => app.typeField(s.key, e.target.value), onBlur: () => app.endField(false), isInput: on, isFixed: !on, name: b.scene.label(el) + ': ' + (s.what || ({ x: 'starting position x', y: 'starting position y', vx: 'starting velocity, x component', vy: 'starting velocity, y component' }[s.key]) || s.label) + (s.unit ? ' (' + s.unit + ')' : ''), title: (s.what || '') + (on ? '' : (s.what ? '. ' : '') + 'Fixed for this task') }; };
    // (a block's starting position and velocity are vectors: one row each, ⟨ x, y, z ⟩, the z box fixed at 0 since the bench is a plane)
    const specs = el.fields().filter((s) => b.has(Stage.field(el, s.key)) && !(el instanceof Block && (s.key === 'muS' || s.key === 'muK'))), byKey = new Map(specs.map((s) => [s.key, s])), vecKeys = el instanceof Block ? [['r', ['x', 'y'], 'm', 'starting position (of its center)'], ['v', ['vx', 'vy'], 'm/s', 'starting velocity']] : [];
    const vecFields = vecKeys.filter(([, ks]) => ks.every((k) => byKey.has(k))).map(([l, ks, unit, what]) => ({ tex: Panel.tex(l, '0'), unit, title: what,
      comps: [...ks.map((k) => box(byKey.get(k))), { isInput: false, isFixed: true, value: '0', title: 'The bench is a plane: z is always 0' }].map((c, i) => ({ ...c, sep: i < 2 ? ',' : '' })) }));
    const inVec = new Set(vecFields.length ? vecKeys.flatMap(([, ks]) => ks) : []);
    const selFields = specs.filter((s) => !inVec.has(s.key)).map(box);
    const selChips = []; for (const g of el instanceof Surface ? el.choices() : []) { if (!b.can(el, 'muS') || !b.can(el, 'muK') || !b.has('friction')) continue; selChips.push({ isHead: true, isChip: false, label: g.label, style: UI.chipHead });
      for (const it of g.items) selChips.push({ isHead: false, isChip: true, label: it.label, name: 'Friction: ' + it.label, pressed: it.on ? 'true' : 'false', title: it.title || '', style: UI.chip(!!it.on), onClick: app.run(() => b.pick(it)) }); }
    const muRows = el instanceof Block && b.has('friction') ? this.friction(el, box) : [];
    const tip = st.tip || null, setTip = (k) => { if ((this.ui.tip || null) !== k) app.setState({ tip: k }); };
    let note = Panel.NOTES[el.type] || '', forceRows = [], netText = '', motionRows = [], forceHead = '';
    if (el instanceof Block) { const body = w.body(el.id), L = b.scene.labels(), list = [];
      for (const f of w.forcesOn(el.id)) { const k = f.kind + '|' + (f.by ? f.by.id : ''), e = list.find((x) => x.k === k); if (e) e.F = V.add(e.F, f.F); else list.push({ k, kind: f.kind, F: { ...f.F }, by: f.by }); }
      forceHead = 'Forces on ' + L.get(el.id) + (b.started ? ' at t = ' + Fmt.time(b.time) : '');
      forceRows = list.map((f, i) => { const [l, sub] = Panel.SYM[f.kind] || ['?', ''], what = Panel.WHAT[f.kind] + (f.kind === 'applied' || f.kind === 'weight' ? '' : f.by ? ' from ' + (L.get(f.by.id) || f.by.name) : '');
        return Panel.vec(l, sub, b.noValues ? Fmt.HIDDEN : Fmt.vec(f.F), 'N' + (f.by && f.kind !== 'applied' && list.filter((x) => x.kind === f.kind).length > 1 ? ' · ' + (L.get(f.by.id) || f.by.name) : ''), { col: Panel.INK[f.kind], what: what.charAt(0).toUpperCase() + what.slice(1), mag: Fmt.N(V.len(f.F)), key: 'f' + i + f.k, tip, setTip }); });
      // (hidden, not even which forces act: naming them is half of drawing the free-body diagram)
      if (hide) forceRows = [];
      const noMotion = !!(b.task && b.task.rules.hides('motion'));
      if (body && !body.gone) { const a = w.accel(el.id), net = V.mul(a, body.m);
        if (hide) netText = b.canShow ? 'Forces hidden: draw the free-body diagram, then press Show forces.' : 'Forces hidden for this task: draw the free-body diagram yourself.';
        else if (!noMotion) motionRows.push(Panel.vec('F', 'net', b.noValues ? Fmt.HIDDEN : Fmt.vec(net), 'N', { what: 'Net force: the vector sum of the forces above', mag: Fmt.N(V.len(net)), magL: 'F', magS: 'net', tip, setTip }), Panel.vec('a', '', Fmt.vec(a, 5e-5), 'm/s²', { what: 'Acceleration: the net force divided by the mass', mag: Fmt.acc(V.len(a)), tip, setTip }));
        if (!noMotion) motionRows.push(Panel.vec('v', '', Fmt.vec(body.v, 5e-5), 'm/s', { what: 'Velocity', mag: Fmt.vel(V.len(body.v)), magL: 'v', tip, setTip }), Panel.vec('r', '', Fmt.vec(body.p, 5e-4), 'm', { what: 'Position of its center, from the origin', tip, setTip })); }
      else if (body && body.gone) netText = 'It has left the bench. Press ↺ to start again.'; }
    if (el instanceof Rope) { const r = w.sol.ropes.find((x) => x.rope.id === el.id); note += hide || b.noValues ? '' : r ? '  Tension now: ' + Fmt.N(r.T) + (r.taut ? '' : ' (slack)') + '.' : ''; }
    if (el instanceof Spring) { const pa = w.posOf(el.from), pb = w.posOf(el.to); if (pa && pb) { const x = V.dist(pa, pb) - el.rest; note += '  Now ' + (Math.abs(x) < 5e-4 ? 'at its natural length' : (x > 0 ? 'stretched ' : 'compressed ') + Fmt.m(Math.abs(x))) + (hide || b.noValues ? '.' : ', so F_sp = ' + Fmt.N(el.k * Math.abs(x)) + '.'); } }
    if (el instanceof Surface && el.kind === 'Ramp') note += '  Slope ' + Fmt.deg(el.slope, 1) + '.';
    return { ...none, hasSel: true, noSel: false, selKind: el.kind, selLabel: b.scene.label(el), selFields, vecFields, hasVecs: vecFields.length > 0, muRows, hasMu: muRows.length > 0, selChips, hasChips: selChips.length > 0, selNote: note,
      hasForces: el instanceof Block, forceRows, forceHead, netText, motionRows, canTurn: el instanceof Surface || el instanceof Push, canCopy: !el.isLink,
      canTurn: (el instanceof Surface || el instanceof Push) && b.can(el, 'angle') && b.has('build'), canCopy: b.has('build') && !el.isLink && b.canAdd(el instanceof Surface ? 'floor' : el.type), canDelete: b.mayDelete(el),
      onRotL: app.run(() => b.rotate(15)), onRotR: app.run(() => b.rotate(-15)), onDup: app.run(() => b.duplicate()), onDelete: app.run(() => b.remove()) }; }

  // ---- the friction that counts for a block: one row for each thing it touches now, with the coefficients of that contact ----
  // They belong to what is underneath: the surface, or the lower block. So a block's own are listed (and can be changed) only
  // while something rests on it. Blocks side by side are listed only while friction acts between them.
  friction(el, box) { const b = this.bench, w = b.world, L = b.scene.labels(), body = w.body(el.id), rows = [], app = this.app; if (!body || body.gone) return rows;
    for (const c of w.contacts()) { if (c.gap > World.TOL || (c.i !== body && c.j !== body)) continue; const other = c.i === body ? (c.j ? c.j.el : c.by) : c.i.el, over = c.j && Math.abs(c.n.y) > 0.2;
      if (c.j && !over && (b.hidden || !w.forcesOn(el.id).some((f) => f.by === other && (f.kind === 'static' || f.kind === 'kinetic')))) continue;
      const own = !c.j ? c.by : over ? (c.n.y > 0 ? c.j.el : c.i.el) : c.i.id < c.j.id ? c.i.el : c.j.el, mine = own === el, name = L.get(other.id) || other.name; if (rows.some((r) => r.id === other.id)) continue;
      const one = (s) => (mine ? box(s) : { isInput: false, isFixed: true, value: String(Math.round(own[s.key] * 1000) / 1000), title: s.what + ' between ' + L.get(el.id) + ' and ' + name });
      rows.push({ id: other.id, name: mine && over ? name + ' on top' : name, title: mine ? 'The friction between ' + L.get(el.id) + ' and ' + name : 'Click to select ' + (L.get(own.id) || own.name) + ': the coefficients are set there', isBtn: !mine, isText: mine, onPick: mine ? () => {} : app.run(() => b.select(own)), nameStyle: 'font-size:11px;font-weight:600;color:#525a63;white-space:nowrap;min-width:52px;' + (mine ? '' : 'cursor:pointer;text-decoration:underline dotted;text-underline-offset:2px;'),
        cells: [MU_S, MU_K].map((s) => ({ ...one(s), tex: s.tex })) }); }
    return rows; }

  // ---- every block's motion, and gravity ----
  motion() { const app = this.app, b = this.bench, w = b.world, L = b.scene.labels(), hide = b.hidden;
    const blockList = w.bodies.map((body) => { const a = w.accel(body.id), sel = b.selId === body.id;
      const vecs = body.gone || sel || (b.task && b.task.rules.hides('motion')) ? [] : [Panel.vec('a', '', hide ? Fmt.HIDDEN : Fmt.vec(a, 5e-5), 'm/s²', { size: 13 }), Panel.vec('v', '', Fmt.vec(body.v, 5e-5), 'm/s', { size: 13 })];
      return { label: L.get(body.id), mass: Fmt.kg(body.m), gone: body.gone ? 'gone' : '', vecs,
        swatch: 'width:11px;height:11px;border-radius:3px;flex:none;background:' + body.el.colour + ';', onSelect: app.run(() => b.select(body.el)),
        rowStyle: 'display:flex;flex-wrap:wrap;align-items:center;column-gap:8px;row-gap:1px;padding:5px 9px;border-radius:9px;cursor:pointer;border:1px solid ' + (sel ? '#bf8a1e' : '#eceef0') + ';background:#fff;font:inherit;color:inherit;text-align:left;width:100%;',
        pick: sel ? 'Selected: its settings are below' : 'Select this to change it', pressed: sel ? 'true' : 'false' }; });       // a real button, so the keyboard can pick a block (accessibility check, 2026-12-24)
    const gFixed = !b.can(null, 'g') || !b.has('gravity'), gItems = gFixed ? [] : Panel.G.map(([g, name]) => ({ label: name, name: 'Gravity: ' + name, pressed: Math.abs(b.scene.opts.g - g) < 1e-9 ? 'true' : 'false', title: 'g = ' + g + ' m/s²', style: UI.chip(Math.abs(b.scene.opts.g - g) < 1e-9).replace('padding:4px 10px', 'padding:2px 7px').replace('font-size:11px', 'font-size:10.5px'), onClick: app.run(() => b.setG(g)) }));
    return { hasBlocks: blockList.length > 0, noBlocks: blockList.length === 0, blockList, gItems, gShow: !gFixed, gFixed: gFixed && (b.has('g') || Math.abs(b.scene.opts.g - 9.8) > 1e-9), gTitle: b.can(null, 'g') ? 'The strength of gravity here' : 'Fixed for this task', gText: 'g = ' + Fmt.num(b.scene.opts.g, 2) + ' m/s²' }; }

  summary() { const b = this.bench, sc = b.scene, w = b.world, head = b.has('summary'); if (sc.isEmpty) return { showSummary: true, showSummaryHead: head, statusText: 'empty', summaryText: 'Nothing on the bench yet.' };
    const counts = new Map(); for (const el of sc.els) counts.set(el.kind, (counts.get(el.kind) || 0) + 1);
    let text = !head ? '' : 'On the bench: ' + [...counts].map(([k, n]) => n + ' ' + (n === 1 ? k.toLowerCase() : k.toLowerCase().replace(/y$/, 'ie') + 's')).join(', ') + '.';
    if (!sc.blocks.length) text += ' Add a block: nothing here can move.';
    else if (w.stopped) text += ' The clock has stopped: ' + w.stopped.text + '.';
    else if (!b.started) text += ' Press ▶ Run to let go.';
    const still = w.bodies.some((x) => !x.gone) && w.bodies.every((x) => x.gone || (V.len(x.v) < 1e-6 && V.len(w.accel(x.id)) < 1e-6));
    // (a task that hides the motion read-outs hides this too: it says the net force is zero)
    if (still && !b.hidden && !(b.task && b.task.rules.hides('motion'))) text += ' Everything is in equilibrium: the forces on each block add to zero.';
    return { showSummary: head || (!b.selected && !!text.trim()), showSummaryHead: head, statusText: b.playing ? 'running' : b.started ? 'paused' : 'set up', summaryText: text }; }

  share() { const app = this.app, st = this.ui;
    return { showShare: !!st.showShare, onCloseShare: () => app.setState({ showShare: false }), shareUrl: st.showShare ? ShareLink.url(this.bench.scene, st.shareHide, this.bench.values) : '', onCopyShare: () => app.copyShare(), copyLabel: st.shareCopied ? 'Copied' : 'Copy',
      copyBtnStyle: "min-width:86px;flex:none;font-family:'Source Sans 3',sans-serif;font-size:12px;font-weight:700;padding:9px 15px;border-radius:8px;cursor:pointer;border:1px solid " + (st.shareCopied ? '#2f8f56' : 'rgba(224,184,90,0.5)') + ';background:' + (st.shareCopied ? '#2f8f56' : 'rgba(191,138,30,0.3)') + ';color:#fff;',
      shareHide: !!st.shareHide, onToggleShareHide: () => app.setState((s) => ({ shareHide: !s.shareHide, shareCopied: false })), selectAll: (e) => e.target.select() }; }


  info() { const app = this.app;
    return { showInfo: !!this.ui.showInfo, onCloseInfo: () => app.setState({ showInfo: false }), infoFormulas: [
      { expr: '\\sum \\vec F = m\\vec a', desc: 'Newton’s second law: the net force on each block sets its acceleration' },
      { expr: 'F_{\\text{G}} = mg', desc: 'the force of gravity from the Earth (or Moon, Mars, Jupiter)' },
      { expr: 'f_{\\text{s}} \\le \\mu_{\\text{s}} F_{\\text{N}}', desc: 'static friction: as big as it needs to be to stop sliding, up to a limit' },
      { expr: 'f_{\\text{k}} = \\mu_{\\text{k}} F_{\\text{N}}', desc: 'kinetic friction, against the sliding' },
      { expr: 'F_{\\text{sp}} = k\\,|\\Delta s|', desc: 'Hooke’s law: a spring’s force grows with its stretch or compression' },
      { expr: '\\vec F_{A\\text{ on }B} = -\\vec F_{B\\text{ on }A}', desc: 'Newton’s third law: blocks in contact push on each other equally and oppositely' }] }; }

  bugForm() { const app = this.app, st = this.ui, res = st.bugResult || '';
    return { showBug: !!st.showBug, onCloseBug: () => app.setState({ showBug: false }), stopBug: (e) => e.stopPropagation(), onBugText: (e) => app.setState({ bugText: e.target.value }), onBugEmail: (e) => app.setState({ bugEmail: e.target.value }),
      onSubmitBug: () => app.submitBug(), bugBtnLabel: st.bugSending ? 'Sending…' : 'Send report',
      bugBtnStyle: "flex:none;font-family:'Source Sans 3',sans-serif;font-size:12px;font-weight:700;padding:9px 15px;border-radius:8px;cursor:pointer;border:1px solid rgba(255,255,255,0.28);background:rgba(255,255,255,0.14);color:#fff;opacity:" + (st.bugSending ? '0.6' : '1') + ';',
      bugMsg: res.replace(/^(ok|err):/, ''), bugMsgColor: res.slice(0, 3) === 'ok:' ? '#7fd1a4' : '#f0a5a5' }; }
}
