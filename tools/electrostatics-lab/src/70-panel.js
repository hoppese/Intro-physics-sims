// =====================================================================
// Panel -- the page around the canvas: the title bar and menu, the
// toolbar (Add, Presets, unit, undo), the layer switches under the canvas,
// the selected part's card with its read-outs, the list of parts, the
// summary, and the overlays (Info, worked example, share, bug report).
// It reads the workbench and calls back into it; it never changes the
// scene itself.
// =====================================================================
const UI = {
  row: 'display:flex;align-items:center;gap:8px;width:100%;font-size:12px;font-weight:600;color:#3a414a;background:transparent;border:none;border-radius:7px;padding:6px 9px;cursor:pointer;text-align:left;',
  rowOff: 'display:flex;align-items:center;gap:8px;width:100%;font-size:12px;font-weight:600;color:#b4bac1;background:transparent;border:none;border-radius:7px;padding:6px 9px;cursor:default;text-align:left;',
  header: 'font-size:9.5px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#66707a;padding:7px 9px 2px;',
  zoom: 'font-size:12px;font-weight:700;width:24px;height:24px;display:flex;align-items:center;justify-content:center;border-radius:6px;cursor:pointer;border:1px solid rgba(255,255,255,0.18);background:rgba(255,255,255,0.07);color:#d7dee5;',
  pill: (on) => (on == null ? '' : '--lit:' + (on ? 1 : 0) + ';') + 'font-size:11px;font-weight:700;height:24px;padding:0 9px;display:flex;align-items:center;border-radius:6px;cursor:pointer;white-space:nowrap;border:1px solid ' + (on ? 'rgba(240,200,96,0.8)' : 'rgba(255,255,255,0.18)') + ';background:' + (on ? 'rgba(191,138,30,0.45)' : 'rgba(255,255,255,0.07)') + ';color:' + (on ? '#fff3cf' : '#d7dee5') + ';',
  drop: (on) => 'display:flex;align-items:center;gap:5px;font-size:11px;font-weight:600;padding:6px 10px;border-radius:8px;cursor:pointer;border:1px solid ' + (on ? '#2f7f86' : '#d3d8dd') + ';background:' + (on ? '#e3f1f2' : '#fff') + ';color:#525a63;',
  step: (on) => 'font-size:14px;line-height:1;font-weight:600;padding:5px 8px;border-radius:8px;border:1px solid #d3d8dd;background:#fff;color:#525a63;cursor:' + (on ? 'pointer' : 'default') + ';opacity:' + (on ? '1' : '0.35') + ';',
  chip: (on, off) => (on == null ? '' : '--lit:' + (on ? 1 : 0) + ';') + "font-family:'Source Sans 3',sans-serif;font-size:11px;font-weight:600;padding:3px 9px;border-radius:999px;cursor:" + (off ? 'default' : 'pointer') + ';border:1px solid ' + (on ? '#2f7f86' : '#d7dbe0') + ';background:' + (on ? '#e3f1f2' : '#fff') + ';color:' + (off ? '#b4bac1' : on ? '#1f5f64' : '#525a63') + ';white-space:nowrap;',
  chipHead: 'font-size:9px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;color:#66707a;margin-right:2px;',
  dot(col) { return 'width:10px;height:10px;border-radius:50%;flex:none;background:' + col + ';'; },
};

class Panel {
  static LAYERS = [['forces', 'Forces', 'The force on each charge (select a charge to see each part of it)'], ['tip', 'Tip to tail', 'Draw the parts of a force or field tip to tail, so their sum shows'],
    ['vectors', 'Vectors', 'For the selected charge or P: its position vector, the source’s, and the separation vector from the source to it, with its unit vector'], ['field', 'E at P', 'The field at P, with each source’s part'],
    ['grid', 'Arrows', 'Field vectors on a grid (length grows with |E| on a log scale: see the key on the bench)'], ['lines', 'Field lines', 'Lines along the field; crowded where it is strong'], ['vmap', 'Potential', 'The potential as color: red where V > 0, blue where V < 0'],
    ['equip', 'Equipotentials', 'Lines of equal potential, ΔV apart'], ['axes', 'Grid', 'The centimeter grid and axes'], ['lines3d', '3D lines', 'A few true field lines in space from the point charges, spread evenly round each one: here their spacing really follows |E|']];
  static NOTES = { charge: 'A point charge. Drag it; set q on its card (the sign shows by color).', probe: 'The field point P. The field is read here; a test charge q₀ at P feels F = q₀E.',
    volt: 'Drag the leads A and B. ΔV = V_B − V_A, and carrying q₀ from A to B (slowly) takes work W = q₀ΔV.', rod: 'A thin rod with its charge spread evenly along it. Drag the gold handles to turn or stretch it.',
    ring: 'A thin ring seen edge-on: it stands across the page and its axis lies in the page. Drag a gold handle to turn it or change its size.', plates: 'Long strips seen edge-on, running far into and out of the page. Gold handles: width, gap, direction.',
    uniform: 'A uniform field from sources far away: the same everywhere.', conductor: 'Metal: charges move freely until the field inside is zero. The marks show the surface charge in the page.',
    insulator: 'Its charge stays where it was put: spread evenly through it. The field passes through it.', gauss: 'A closed surface (a sphere if it is a circle). The flux through it is Q_enc/ε₀ whatever is outside.' };
  static KIND = { charge: 'Charge', probe: 'Field point', volt: 'Voltmeter', rod: 'Charged rod', ring: 'Charged ring', plates: 'Plates', uniform: 'Uniform field', conductor: 'Conductor', insulator: 'Insulator', gauss: 'Gaussian surface' };
  constructor(app) { this.app = app; }
  get b() { return this.app.bench; }
  get ui() { return this.app.state; }
  all() { return { ...this.header(), ...this.toolbar(), ...this.canvasBar(), ...this.layers(), ...this.inspector(), ...this.partsList(), ...this.summary(), ...this.share(), ...this.info(), ...this.bugForm(), stop: (e) => e.stopPropagation() }; }

  header() { const app = this.app, st = this.ui, b = this.b, set = (p) => () => app.setState(p), task = b.task.on;
    const row = (a) => "display:flex;align-items:center;gap:8px;width:100%;font-family:'Source Sans 3',sans-serif;font-size:12.5px;font-weight:600;color:#dbe6ef;background:" + (a ? 'rgba(47,127,134,0.4)' : 'transparent') + ';border:none;border-radius:7px;padding:8px 9px;cursor:pointer;text-align:left;';
    const mk = (icon, label, onClick, active) => ({ icon, label, onClick, rowStyle: row(active) });
    const menuItems = [mk('←', 'All sims', () => { try { window.open('../', '_blank', 'noopener'); } catch (e) {} }), mk('ⓘ', 'Info', () => app.setState((s) => ({ showInfo: !s.showInfo, menuOpen: false, showExample: false })), !!st.showInfo),
      mk('✎', 'Worked example', () => app.setState({ showInfo: true, showExample: true, menuOpen: false }))];
    if (!task) menuItems.push(mk('↗', 'Share link', () => app.setState({ showShare: true, menuOpen: false, shareCopied: false, shareValues: b.values })));
    menuItems.push(mk(task || b.staged ? '↺' : '⌫', task ? 'Start the task again' : b.staged ? 'Reset the bench' : 'Clear bench', () => { b.clear(); app.setState({ menuOpen: false }); }), mk('🐞', 'Submit bug', set({ showBug: true, menuOpen: false, bugText: '', bugEmail: '', bugResult: '', bugSending: false })));
    const vlock = b.task.lock.has('values') || b.task.hide.has('values');
    return { menuItems, variantNote: task ? 'Task: the bench is set up for you' : b.staged ? Stage.NOTE[b.stage] : 'An open bench for charges, fields and potential', menuOpen: !!st.menuOpen, onToggleMenu: () => app.setState((s) => ({ menuOpen: !s.menuOpen, addOpen: false, presetsOpen: false })), onCloseMenu: set({ menuOpen: false }),
      menuBtnStyle: 'display:flex;align-items:center;justify-content:center;width:32px;height:30px;font-size:16px;border-radius:8px;cursor:pointer;border:1px solid ' + (st.menuOpen ? 'rgba(120,200,205,0.7)' : 'rgba(255,255,255,0.28)') + ';background:' + (st.menuOpen ? 'rgba(47,127,134,0.4)' : 'rgba(255,255,255,0.08)') + ';color:#cfe0f2;',
      // (staged controls, 65-stage.js: a page that opened the bench with only what it needs still has everything one press away)
      showStageBtn: b.stage > 0, stagePressed: b.allControls ? 'true' : 'false', stageTitle: b.allControls ? 'Back to the controls this page needs' : 'Show every control of the bench', onToggleStage: app.run(() => { b.setAll(!b.allControls); app.setState({ addOpen: false, presetsOpen: false }); }),
      stageBtnStyle: "display:flex;align-items:center;justify-content:center;font-family:'Source Sans 3',sans-serif;font-size:11.5px;font-weight:600;padding:6px 10px;border-radius:8px;cursor:pointer;white-space:nowrap;border:1px solid " + (b.allControls ? 'rgba(240,200,96,0.8)' : 'rgba(255,255,255,0.22)') + ';background:' + (b.allControls ? 'rgba(191,138,30,0.45)' : 'transparent') + ';color:' + (b.allControls ? '#fff3cf' : '#cfe0f2') + ';',
      valuesLabel: b.values ? 'Values: on' : 'Values: off', valuesTitle: vlock ? 'This task hides the numbers' : b.values ? 'Hide every number, to predict first' : 'Show the numbers',
      valuesStyle: 'display:flex;align-items:center;justify-content:center;font-size:12.5px;font-weight:600;padding:7px 14px;border-radius:8px;cursor:' + (vlock ? 'default' : 'pointer') + ';border:1px solid ' + (b.values ? 'rgba(120,200,205,0.6)' : 'rgba(255,255,255,0.22)') + ';background:' + (b.values ? 'rgba(47,127,134,0.35)' : 'rgba(255,255,255,0.09)') + ';color:#fff;white-space:nowrap;opacity:' + (vlock ? '0.5' : '1') + ';',
      onToggleValues: app.run(() => b.showValues(!b.values)) }; }

  toolbar() { const app = this.app, st = this.ui, b = this.b, shut = { addOpen: false, presetsOpen: false }, open = (k) => () => app.setState((s) => ({ ...shut, menuOpen: false, [k]: !s[k] })), close = () => app.setState(shut);
    const groups = []; for (const m of ADD_MENU) { let g = groups.find((x) => x.name === m.group); if (!g) groups.push((g = { name: m.group, rows: [] })); g.rows.push(m); }
    const addItems = []; let col = 1; for (const g of groups) { const rows = g.rows.filter((m) => (!b.task.allow || b.task.allow.has(m.key)) && b.offers(m)); if (!rows.length) continue; let row = 1; const cell = () => 'grid-column:' + col + ';grid-row:' + (row++) + ';';
      addItems.push({ header: true, isBtn: false, label: g.name, rowStyle: UI.header + cell() });
      for (const m of rows) { const can = b.canAdd(m); addItems.push({ header: false, isBtn: true, label: m.label, title: can ? m.hint : 'There is already as many of these as the bench holds', rowStyle: (can ? UI.row : UI.rowOff) + cell(), iconStyle: Panel.icon(m), onClick: can ? () => { b.add(m); close(); app.refresh(); } : () => {} }); }
      col++; }
    const showPresets = !b.task.hide.has('presets') && b.has('presets'), canAdd = !b.task.lock.has('add') && addItems.length > 0;
    const presetItems = PRESETS.map((p) => ({ label: p.label, title: b.values ? p.ask || p.note : '', rowStyle: UI.row + (b.presetKey === p.key ? 'background:#eef6f6;' : ''), onClick: () => { b.loadPreset(p.key); close(); app.refresh(); } }));
    const unitLock = b.task.lock.has('unit');
    return { canAdd, addBtnStyle: UI.drop(!!st.addOpen), addOpen: !!st.addOpen && canAdd, onToggleAdd: open('addOpen'), onCloseAdd: close, addItems,
      showPresets, presetBtnStyle: UI.drop(!!st.presetsOpen), presetsOpen: !!st.presetsOpen && showPresets, onTogglePresets: open('presetsOpen'), onClosePresets: close, presetItems,
      unitChips: (b.has('unit') ? ['nC', 'µC'] : []).map((u) => ({ label: u, title: b.scene.opts.unit === u ? 'Charges are in ' + u : 'Count charges in ' + (u === 'nC' ? 'nanocoulombs' : 'microcoulombs') + ': every charge keeps its number, so it becomes ' + (u === 'nC' ? '1000 times smaller' : '1000 times bigger') + ', and so do the fields', style: UI.chip(b.scene.opts.unit === u, unitLock), onClick: app.run(() => b.setUnit(u)) })),
      newLabel: b.task.on || b.staged ? 'Reset' : 'New', newTitle: b.task.on ? 'Back to the task’s start' : b.staged ? 'Back to how the bench opened' : 'Clear the bench and start again', onNew: app.run(() => b.clear()),
      undoStyle: UI.step(b.history.canUndo), redoStyle: UI.step(b.history.canRedo), onUndo: app.run(() => b.undo()), onRedo: app.run(() => b.redo()) }; }
  static icon(m) { const k = m.make.k, q = m.make.q, svg = (inner) => "width:18px;height:14px;display:inline-block;flex:none;background-repeat:no-repeat;background-position:center;background-size:contain;background-image:url('data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 18 14" width="18" height="14">' + inner + '</svg>') + "');";
    const dot = (c, plus) => '<circle cx="9" cy="7" r="5.5" fill="' + c + '"/><path stroke="#fff" stroke-width="1.6" d="M6.3,7 H11.7' + (plus ? ' M9,4.3 V9.7' : '') + '"/>';
    switch (k) { case 'charge': return svg(q < 0 ? dot('#3d74d6', false) : dot('#d9484f', true)); case 'probe': return svg('<circle cx="9" cy="7" r="4" fill="none" stroke="#525a63" stroke-width="1.4"/><path stroke="#525a63" stroke-width="1.2" d="M2,7 H5 M13,7 H16 M9,0.5 V3 M9,11 V13.5"/>');
      case 'volt': return svg('<circle cx="4" cy="7" r="3" fill="#e06c6c"/><circle cx="14" cy="7" r="3" fill="#8a96a3"/><path stroke="#b08a2e" stroke-dasharray="2,2" d="M7,7 H11"/>');
      case 'rod': return svg('<path stroke="#d9484f" stroke-width="3.2" stroke-linecap="round" d="M2,7 H16"/>'); case 'ring': return svg('<ellipse cx="9" cy="7" rx="2.6" ry="6" fill="none" stroke="#d9484f" stroke-width="1.6"/>');
      case 'plates': return m.make.n === 1 ? svg('<path stroke="#d9484f" stroke-width="3" d="M9,1 V13"/>') : svg('<path stroke="#d9484f" stroke-width="3" d="M5,1 V13"/><path stroke="#3d74d6" stroke-width="3" d="M13,1 V13"/>');
      case 'uniform': return svg('<path stroke="#5a8fb5" stroke-width="1.3" d="M1,4 H15 M1,10 H15"/><path fill="#5a8fb5" d="M17,4 L13,2 V6 Z M17,10 L13,8 V12 Z"/>');
      case 'conductor': return m.make.cav ? svg('<circle cx="9" cy="7" r="6" fill="#9aabbd"/><circle cx="9" cy="7" r="3" fill="#fff"/>') : m.make.shape === 'potato' ? svg('<path fill="#9aabbd" d="M3,8 C2,3 8,0 12,2 C17,4 16,10 12,12 C8,14 4,12 3,8 Z"/>') : svg('<circle cx="9" cy="7" r="6" fill="#9aabbd"/>');
      case 'insulator': return svg('<circle cx="9" cy="7" r="6" fill="#e3bc84" stroke="#b9863e" stroke-dasharray="2,1.5"/>'); case 'gauss': return svg('<circle cx="9" cy="7" r="5.5" fill="none" stroke="#c49a2c" stroke-width="1.4" stroke-dasharray="3,2"/>'); default: return ''; } }

  canvasBar() { const app = this.app, b = this.b, zoomLock = b.task.lock.has('view'), z = (label, title, fn) => ({ label, title, hold: label === '−' || label === '+' ? 'free' : '0', style: UI.zoom + (zoomLock ? 'opacity:0.4;cursor:default;' : ''), onClick: zoomLock ? () => {} : app.run(fn) });
    const is3d = b.is3d, viewLock = b.task.lock.has('view'), cams = [['home', '↺ Home', 'Back to the usual 3D view'], ['above', 'From above', 'Straight down onto the page: the 2D picture'], ['alongX', 'Along x', 'Looking along the x axis'], ['alongY', 'Along y', 'Looking along the y axis']];
    const modeBtns = (!b.has('mode') ? [] : [['2d', '2D', 'The page: the textbook picture (a slice through 3D space)'], ['3d', '3D', 'The same bench in 3D: drag to turn it, Shift+drag to slide it across; charges and P can sit off the page']]).map(([m, l, t]) => ({ label: l, title: t, style: UI.pill(b.scene.opts.mode === m) + (viewLock ? 'opacity:0.5;cursor:default;' : ''), onClick: viewLock ? () => {} : app.run(() => b.setMode(m)) }));
    const camBtns = cams.map(([k, l, t]) => ({ label: l, title: t, style: UI.pill(), onClick: app.run(() => b.camPreset(k)) }));
    return { modeBtns, is3d, camBtns: is3d && !viewLock ? camBtns : [], hint3d: is3d ? 'Drag empty space to turn · drag a charge to move it in its own plane · its gold ↕ handle (or Shift + drag) lifts it off the page' : '', setCanvas: app.setCanvas, snapLabel: 'Snap: ' + (b.snap ? 'on' : 'off'), snapTitle: 'Dragged positions go in steps of ' + Fmt.num(b.step * 100, 2) + ' cm (turn off to place freely). A typed position is never rounded.', snapStyle: UI.pill(b.snap), onToggleSnap: app.run(() => { b.snap = !b.snap; }),
      zoomBtns: is3d ? [z('−', 'Zoom out', () => { const c = b.scene.opts.cam; c.zoom = Math.max(Cam.ZMIN, c.zoom / 1.25); b.dirty = true; }), z('⤡', 'The usual 3D view', () => { b.camPreset('home'); b.scene.opts.cam.zoom = 1; }), z('+', 'Zoom in', () => { const c = b.scene.opts.cam; c.zoom = Math.min(Cam.ZMAX, c.zoom * 1.25); b.dirty = true; })]
        : [z('−', 'Zoom out', () => { b.view.zoomBy(1 / 1.25); b.dirty = true; }), z('⤡', 'Fit everything in view', () => b.fit()), z('+', 'Zoom in', () => { b.view.zoomBy(1.25); b.dirty = true; })], zoomPct: is3d ? Math.round(b.scene.opts.cam.zoom * 100) + '%' : b.view.percent }; }

  layers() { const app = this.app, b = this.b, o = b.scene.opts, chips = [];
    for (const [k, label, title] of Panel.LAYERS) { if (b.task.hide.has(k) || !b.has(k) || (k === 'lines3d' && !b.is3d)) continue; const off = b.layerLocked(k) || (k === 'tip' && !o.forces && !o.field) || (k === 'field' && !b.scene.probe);
      chips.push({ label, title: k === 'field' && !b.scene.probe ? 'Add the field point P first (+ Add)' : title, style: UI.chip(!!o[k], off), onClick: off ? () => {} : app.run(() => b.setLayer(k, !o[k])) }); }
    for (const k of b.cover) if (!b.task.hide.has(k)) chips.push({ label: 'Show ' + ShareLink.COVER[k], title: 'Work it out first, then look', style: UI.chip() + 'border-style:dashed;', onClick: app.run(() => b.uncover(k)) });
    const H = (app.renderer && app.renderer._heavy) || {}, step = o.eqStep > 0 ? o.eqStep : H.step, steps = Panel.stepsNear(step);
    return { layerChips: chips, hasEq: !!o.equip && !b.task.hide.has('equip'), eqText: 'ΔV = ' + (b.shows('V') && step ? Fmt.q(step, 'V') : '?') + (o.eqStep > 0 ? '' : ' (auto)'),
      eqBtns: [{ label: '−', title: 'Smaller ΔV (more lines, closer together)', style: UI.chip(), onClick: app.run(() => b.setEqStep(steps[0])) }, { label: 'auto', title: 'About a dozen lines across the view', style: UI.chip(!(o.eqStep > 0)), onClick: app.run(() => b.setEqStep(0)) }, { label: '+', title: 'Larger ΔV (fewer lines)', style: UI.chip(), onClick: app.run(() => b.setEqStep(steps[1])) }].map((x, i) => (i === 0 ? { ...x, title: 'Smaller ΔV (more lines)' } : x)),
      hasLinesDensity: !!o.lines, densityChips: [[0.5, 'fewer'], [1, 'normal'], [2, 'more']].map(([d, l]) => ({ label: l, title: 'Field lines per unit of charge: ' + FieldLines.PER * d, style: UI.chip(o.density === d), onClick: app.run(() => b.setDensity(d)) })) }; }
  static stepsNear(v) { const s = []; for (let e = -3; e <= 7; e++) for (const m of [1, 2, 5]) s.push(m * Math.pow(10, e)); if (!(v > 0)) return [s[0], s[s.length - 1]]; let i = s.findIndex((x) => x >= v * 0.999); if (i < 0) i = s.length - 1; return [s[Math.max(0, i - 1)], s[Math.min(s.length - 1, i + 1)]]; }

  // ---- the selected part ----
  // the preset's note, as long as everything it says is true and it gives no hidden answer away
  note() { const b = this.b, p = b.presetKey && PRESET(b.presetKey); if (!p || b.task.on) return ''; if (b.presetChanged) return Panel.CHANGED; return p.ask || (b.values ? p.note : Panel.HIDDEN_NOTE); }
  static CHANGED = 'Its note may not be true any more. Undo your changes to see it again.';
  static HIDDEN_NOTE = 'The values are hidden: predict first. The preset’s note comes back with the values.';
  static tex(letter, sub, o) { o = o || {}; const s = sub ? '_{' + (/^[0-9A-Z]+$/.test(sub) ? sub : '\\text{' + sub + '}') + '}' : ''; return (o.hat ? '\\widehat{' + letter + '}' : o.vec === false ? letter : '\\vec{' + letter + '}') + s; }
  static row(tex, val, o) { o = o || {}; return { tex, val, col: 'color:' + (o.col || '#3a414a') + ';font-size:14px;flex:none;', title: o.title || '' }; }
  inspector() { const app = this.app, b = this.b, p = b.selected, st = this.ui, u = b.scene.opts.unit, f = b.field, H = Fmt.HIDDEN;
    const note = this.note();
    const none = { hasSel: false, noSel: true, selKind: '', selLabel: '', selFields: [], selChips: [], hasChips: false, selNote: '', readRows: [], hasRead: false, canDelete: false, hasNotice: !!note, noticeText: note, noticeHead: b.presetChanged ? 'Changed from the preset.' : PRESET(b.presetKey) && PRESET(b.presetKey).ask ? 'Look:' : 'Notice:', vecNote: '', hasVecNote: false,
      noSelText: b.scene.isEmpty ? 'Use + Add to put charges on the bench, or start from a preset.' : 'Click ' + (b.scene.probe ? 'a charge, P or anything' : 'anything') + ' on the bench to see its values and change it. Drag to move it; drag empty bench to pan.', onDelete: () => {} };
    if (!p) return none;
    const d = st.draft, specs = p.fieldSpecs(u, b.is3d), lock = b.locked(p);
    const text = (s) => (d && d.id === p.id && d.field === s.key ? d.text : String(Number(((p[s.key] || 0) * (s.scale || 1)).toFixed(s.key === 'ang' ? 0 : 3))));
    const selFields = specs.map((s) => ({ label: s.label, aria: A11y.name(s.label, s.unit) + ', ' + A11y.words(b.label(p)), unit: s.unit || '', value: b.values || ['x', 'y', 'z', 'ax', 'ay', 'az', 'bx', 'by', 'bz', 'ang', 'R', 'L', 'd'].includes(s.key) ? text(s) : '', min: s.min, max: s.max, step: s.step, disabled: lock || !b.canEdit(p, s.key), editable: !lock && b.canEdit(p, s.key), fixed: lock || !b.canEdit(p, s.key),
      fixedText: (b.values || ['x', 'y', 'z', 'ax', 'ay', 'az', 'bx', 'by', 'bz', 'ang', 'R', 'L', 'd'].includes(s.key) ? text(s) : '?'),
      onChange: (e) => app.typeField(s.key, e.target.value), onBlur: () => app.endField(false) }));
    const selChips = []; let vecNote = ''; for (const g of p.choices()) { if (!b.has(['Shape', 'Inside', 'Plates'].includes(g.label) ? 'shape' : 'ground')) continue; selChips.push({ isHead: true, isChip: false, label: g.label, style: UI.chipHead }); for (const it of g.items) { const no = lock || Object.keys(it.set).some((k) => !b.canEdit(p, k)); selChips.push({ isHead: false, isChip: true, label: b.has('row.V') ? it.label : it.label.replace(' (V = 0)', ''), title: no ? Task.NO : '', style: UI.chip(!!it.on, no), onClick: no ? () => {} : app.run(() => b.pick(it.set)) }); } }
    const rows = [], notes = [], show = (w) => b.shows(w);
    // the separation vector: from the source to the charge that feels the force, or to P
    const sep = () => {const pr = b.scene.opts.vectors ? Renderer.pair(b) : null; if (pr) { const A = b.label(pr.from), B = b.label(pr.to), r = V.sub(pr.to.pos, pr.from.pos), m = V.len(r), toP = pr.to.kind === 'probe';
        vecNote = (toP ? 'r' : 'r' + Fmt.sub(pr.sub)) + ' goes from ' + A + ' (the source) to ' + B + (toP ? ' (where you want the field).' : ' (the charge that feels the force). F' + Fmt.sub(pr.sub) + ' is the force on ' + B + ' from ' + A + '.');
        rows.push(Panel.row(Panel.tex('r', pr.sub), Fmt.vec(V.mul(r, 100), 'cm'), { title: 'The separation vector: the position of ' + B + ' minus the position of ' + A }), Panel.row(Panel.tex('r', pr.sub, { vec: false }), Fmt.cm(m, 2)), Panel.row(Panel.tex('r', pr.sub, { hat: true }), Fmt.vec(V.mul(r, 1 / (m || 1)), ''), { title: 'The unit vector: the separation vector divided by its length' })); } };
    if (p.kind === 'charge') { const F = f.forceOn(p.id), sub = p.id.replace(/^\D+/, '');
      if (b.scene.opts.vectors) { const targets = [...(b.scene.probe ? [b.scene.probe] : []), ...b.scene.charges.filter((c) => c !== p)]; selChips.push({ isHead: true, isChip: false, label: 'Source', style: UI.chipHead });
        for (const t of targets) selChips.push({ isHead: false, isChip: true, label: t.kind === 'probe' ? b.label(p) + ' to P' : b.label(t), title: t.kind === 'probe' ? 'Show the separation vector from ' + b.label(p) + ' (the source) to the point P' : 'Show the separation vector from ' + b.label(t) + ' (the source) to ' + b.label(p) + ' (the charge that feels the force)', style: UI.chip(b.target === t.id), onClick: app.run(() => { b.target = t.id; b.dirty = true; }) }); }
      if (F) { rows.push(Panel.row(Panel.tex('F', 'net'), show('F') ? Fmt.vec(F.net, 'N') : H, { col: '#91660d', title: 'The net force on ' + b.label(p) + ': the vector sum of the forces from everything else' }));
        rows.push(Panel.row(Panel.tex('F', 'net', { vec: false }), show('F') ? Fmt.q(V.len(F.net), 'N') : H, { title: 'Its magnitude' }));
        for (const part of F.parts) { const src = b.scene.get(part.id), sn = src && src.kind === 'charge' ? part.id.replace(/^\D+/, '') + sub : (src ? Renderer.source(b.scene, src) : '?') + ',' + sub;
          rows.push(Panel.row(Panel.tex('F', sn), show('F') ? Fmt.vec(part.F, 'N') : H, { col: '#6b737c', title: 'The force on ' + b.label(p) + ' from ' + Panel.maker(b, src) })); } } sep(); }
    else if (p.kind === 'probe') { const fa = b.fieldAt(p.x, p.y, p.z), E = fa.E, V0 = f.V(p.x, p.y, p.z);
      rows.push(Panel.row(Panel.tex('E', ''), show('E') ? Fmt.vec(E, 'N/C', 1e-9) : H, { col: '#1f7a64', title: fa.inMetal ? 'Inside a conductor the field is zero' : 'The field at P: the vector sum of every source’s field' }), Panel.row(Panel.tex('E', '', { vec: false }), show('E') ? Fmt.q(V.len(E), 'N/C', 1e-9) : H), ...(b.tells('V') ? [Panel.row('V', show('V') ? Fmt.q(V0, 'V', 1e-9) : H, { title: 'The potential at P. ' + b.zeroOfV })] : []),
        Panel.row(Panel.tex('F', '') + '=q_0\\vec{E}', show('F') ? Fmt.vec(V.mul(E, p.q0), 'N', 1e-30) : H, { title: 'The force on the test charge q₀ at P' }));
      if (!fa.inMetal) for (const c of fa.parts) { const src = b.scene.get(c.id), sn = src && src.kind === 'charge' ? c.id.replace(/^\D+/, '') : src ? Renderer.source(b.scene, src) : '?'; rows.push(Panel.row(Panel.tex('E', sn), show('E') ? Fmt.vec(c.E, 'N/C', 1e-9) : H, { col: '#6b737c', title: 'The part of the field at P from ' + Panel.maker(b, src) })); }
      if (b.scene.opts.vectors && b.scene.charges.length) { selChips.push({ isHead: true, isChip: false, label: 'Source', style: UI.chipHead }); for (const c of b.scene.charges) selChips.push({ isHead: false, isChip: true, label: b.label(c), title: 'Show the separation vector from ' + b.label(c) + ' (the source) to P', style: UI.chip(b.sourceOfP === c), onClick: app.run(() => { b.from = c.id; b.dirty = true; }) }); }
      if (fa.parts.some((c) => { const s = b.scene.get(c.id); return s && s.kind === 'conductor'; }) && fa.parts.length > 1) notes.push('“metal” is the field of the charge that has moved to the surface of the metal. In the metal, and in an empty cavity, it cancels the field of everything outside.');
      sep(); if (b.tells('V')) notes.push(b.zeroOfV + '.'); }
    else if (p.kind === 'volt') { const VA = f.V(p.ax, p.ay, p.az), VB = f.V(p.bx, p.by, p.bz), q0 = b.scene.probe ? b.scene.probe.q0 : 1 / Part.qScale(u);
      rows.push(Panel.row('V_A', show('V') ? Fmt.q(VA, 'V', 1e-9) : H), Panel.row('V_B', show('V') ? Fmt.q(VB, 'V', 1e-9) : H), Panel.row('\\Delta V = V_B - V_A', show('dV') ? Fmt.q(VB - VA, 'V', 1e-9) : H),
        Panel.row('W = q_0\\,\\Delta V', show('W') ? Fmt.q(q0 * (VB - VA), 'J', 1e-30) : H, { title: 'The work you do carrying q₀ = ' + this.qStr(q0) + (b.scene.probe ? ' (P’s test charge)' : '') + ' slowly from A to B' })); if (b.tells('V')) notes.push(b.zeroOfV + '. ΔV does not depend on that choice.'); }
    else if (p.kind === 'conductor') { const c = f.conds.find((k) => k.id === p.id); if (c) { if (b.tells('V')) { rows.push(Panel.row('V', show('V') ? Fmt.q(c.V, 'V', 1e-9) : H, { title: 'The whole conductor is at one potential' })); notes.push(b.zeroOfV + '.'); } rows.push(Panel.row('Q_\\text{net}', show('Q') ? this.qStr(c.Qnet) : H));
      if (p.cav) rows.push(Panel.row('Q_\\text{outer}', show('Q') ? this.qStr(c.wallQ[0]) : H, { title: 'The charge on the outer surface' }), Panel.row('Q_\\text{cavity wall}', show('Q') ? this.qStr(c.wallQ[1]) : H, { title: 'The charge on the cavity’s wall: minus whatever is in the cavity' })); if (b.has('row.inside')) rows.push(Panel.row(Panel.tex('E', 'inside'), '0 (in the metal)')); } }
    else if (p.kind === 'gauss') { const phi = f.flux(p), q = f.enclosed(p); rows.push(Panel.row('\\Phi_E', show('flux') ? Fmt.q(phi, 'N·m²/C', 1e-12) : H, { title: 'The flux through the closed surface, summed over it' }), Panel.row('Q_\\text{enc}', show('flux') ? this.qStr(q) : H), Panel.row('Q_\\text{enc}/\\varepsilon_0', show('flux') ? Fmt.q(q / PHYS.EPS0, 'N·m²/C', 1e-12) : H)); }
    else if (p.kind === 'rod') rows.push(Panel.row('\\lambda = Q/L', show('Q') ? Fmt.q(p.Q / p.L * Part.qScale(u), u + '/m') : H));
    else if (p.kind === 'ring') rows.push(Panel.row('\\lambda = Q/(2\\pi R)', show('Q') ? Fmt.q(p.Q / (2 * Math.PI * p.R) * Part.qScale(u), u + '/m') : H));
    else if (p.kind === 'plates') rows.push(Panel.row(p.n === 2 ? '\\sigma/\\varepsilon_0' : '\\sigma/(2\\varepsilon_0)', show('E') ? Fmt.q(Math.abs(p.sigma) / PHYS.EPS0 / (p.n === 2 ? 1 : 2), 'N/C') : H, { title: p.n === 2 ? 'The field between two very large plates' : 'The field beside one very large sheet' }));
    else if (p.kind === 'insulator') rows.push(Panel.row('\\rho', show('Q') ? Fmt.q(p.Q * Part.qScale(u) / Panel.volume(p), u + '/m³') : H, { title: 'Its charge per unit volume' }));
    vecNote = [vecNote, ...notes].filter(Boolean).join(' ');
    return { ...none, hasSel: true, noSel: false, hasNotice: false, vecNote, hasVecNote: !!vecNote, selKind: Panel.KIND[p.kind] || p.kind, selLabel: p.kind === 'charge' || p.kind === 'probe' ? b.label(p) : '', selFields, selChips, hasChips: selChips.length > 0, selNote: Panel.NOTES[p.kind] || '', readRows: rows, hasRead: rows.length > 0, canDelete: b.canRemove(p), onDelete: app.run(() => b.remove()) }; }
  // what makes a part of a force or field, in words
  static maker(b, src) { return !src ? '?' : src.kind === 'conductor' ? 'the charge on the surface of ' + b.label(src) : b.label(src); }
  // a charge in the page's unit; anything under a thousandth of the biggest charge on the bench is the solve's rounding, and reads 0
  qStr(q) { const u = this.b.scene.opts.unit, k = Part.qScale(u), big = Math.max(1e-30, ...this.b.scene.parts.map((p) => Math.abs(p.q || p.Q || 0))); if (Math.abs(q) < 1e-3 * big) q = 0;
    const s = Fmt.q(q * k, u, 1e-6); return (q * k >= 5e-4 ? '+' : '') + s; }
  static volume(p) { let v = 0; const n = 180; for (let i = 0; i < n; i++) { const r = Shape.r(p, (i + 0.5) / n * 2 * Math.PI); v += (2 * Math.PI / n) * r * r * r * (2 / 3); } return v; }   // ∫ dθ ∫∫ ρ' dρ' dz over each half-disc slice = r³·(2/3) per radian

  // the picture in words, for a screen reader (07-a11y.js): every part as its chip shows it, and where it is (places are never hidden)
  scene() { const b = this.b, sc = b.scene, n = (v) => Fmt.plain ? Fmt.plain(v, 2) : String(Number(v.toFixed(2))), P = PRESET(b.presetKey), list = this.partsList().partItems;
    const at = (p) => (typeof p.x === 'number' && typeof p.y === 'number' ? ' at x ' + n(p.x * 100) + ', y ' + n(p.y * 100) + (p.z ? ', z ' + n(p.z * 100) : '') + ' cm' : '');
    return A11y.words((P && !b.presetChanged && !b.task.on ? P.label + '. ' : '') + (sc.parts.length ? 'On the bench: ' + sc.parts.map((p, i) => sc.label(p) + (list[i].val ? ', ' + list[i].val + ',' : '') + at(p)).join('; ') : 'The bench is empty') + '. ' + (sc.opts.mode === '3d' ? 'Seen in three dimensions.' : 'Seen as a flat page, a slice through space.')); }

  // ---- every part, as compact chips ----
  partsList() { const app = this.app, b = this.b, u = b.scene.opts.unit, sc = b.scene;
    const list = sc.parts.map((p) => { const col = p.kind === 'charge' ? (p.q >= 0 ? '#d9484f' : '#3d74d6') : p.kind === 'probe' ? '#525a63' : p.kind === 'conductor' ? '#8f9fb1' : p.kind === 'insulator' ? '#d0a160' : p.kind === 'gauss' ? '#c49a2c' : p.kind === 'uniform' ? '#5a8fb5' : '#d9484f';
      const val = !b.values ? '' : p.kind === 'charge' ? this.qStr(p.q) : p.kind === 'probe' ? '' : p.Q != null && p.kind !== 'gauss' ? this.qStr(p.Q) : '';
      return { label: sc.label(p), val, dot: UI.dot(col), onSelect: app.run(() => b.select(p.id)), style: '--lit:' + (b.selId === p.id ? 1 : 0) + ';display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:999px;cursor:pointer;font-size:11.5px;font-weight:600;color:#3a414a;background:#fff;border:1px solid ' + (b.selId === p.id ? '#2f7f86' : '#e1e5e9') + ';' }; });
    return { partItems: list, hasParts: list.length > 0, noParts: list.length === 0 }; }
  summary() { const b = this.b, f = b.field, sc = b.scene; if (!b.has('energy')) return { showEnergy: false, summaryText: '', statusText: '' }; return { showEnergy: true, sumSay: b.selected && b.selected.kind !== 'charge' ? '-' : '', ...this.energyText(b, f, sc) }; }
  energyText(b, f, sc) { if (sc.isEmpty) return { summaryText: 'Nothing on the bench yet.', statusText: '' };
    const n = sc.charges.length, U = f.energy(), u = (x) => (b.shows('U') ? Fmt.q(x, 'J', 1e-30) : Fmt.HIDDEN); let t = '';
    if (n >= 2) { t += 'Energy of the ' + n + ' point charges' + (n > 2 ? ' (sum over pairs)' : '') + ': U = ' + u(U.pairs) + '. U is zero when they are far apart.'; if (U.ext != null) t += ' With the spread-out charge and fields too: ' + u(U.pairs + U.ext) + '.'; if (U.cond) t += ' (Not counting the charge induced on the metal.)'; }
    else if (n === 1) t = 'U, the energy of the point charges, needs at least two of them.' + (U.ext != null ? ' This one’s energy in the field of the rest: ' + u(U.ext) + '.' : '');
    else t = 'No point charges: add some to see the forces on them and their energy.';
    return { summaryText: t, statusText: b.task.on ? 'task' : b.values ? '' : 'values hidden' }; }

  share() { const app = this.app, st = this.ui;
    return { showShare: !!st.showShare, onCloseShare: () => app.setState({ showShare: false }), shareUrl: st.showShare ? ShareLink.url(this.b.scene, st.shareValues !== false) : '', onCopyShare: () => app.copyShare(), copyLabel: st.shareCopied ? 'Copied' : 'Copy',
      copyBtnStyle: "min-width:86px;flex:none;font-family:'Source Sans 3',sans-serif;font-size:12px;font-weight:700;padding:9px 15px;border-radius:8px;cursor:pointer;border:1px solid " + (st.shareCopied ? '#2f8f56' : 'rgba(120,200,205,0.5)') + ';background:' + (st.shareCopied ? '#2f8f56' : 'rgba(47,127,134,0.35)') + ';color:#fff;',
      shareHide: st.shareValues === false, onToggleShareHide: () => app.setState((s) => ({ shareValues: s.shareValues === false, shareCopied: false })), selectAll: (e) => e.target.select() }; }

  info() { const app = this.app, st = this.ui;
    return { showInfo: !!st.showInfo, showExample: !!st.showExample, notExample: !st.showExample, onCloseInfo: () => app.setState({ showInfo: false, showExample: false }), onShowExample: () => app.setState({ showExample: true }), onShowAbout: () => app.setState({ showExample: false }),
      onTryExample: () => { this.b.loadPreset('superpose'); app.setState({ showInfo: false, showExample: false }); app.refresh(); },
      infoTabA: UI.chip(!st.showExample), infoTabB: UI.chip(!!st.showExample),
      infoFormulas: [
        { expr: 'F = \\dfrac{1}{4\\pi\\varepsilon_0}\\,\\dfrac{|q_1 q_2|}{r^2}', desc: 'Coulomb’s law: the magnitude of the force between two point charges' },
        { expr: '\\vec{F}_{12} = \\dfrac{1}{4\\pi\\varepsilon_0}\\,\\dfrac{q_1 q_2}{r_{12}^2}\\,\\widehat{r}_{12}', desc: 'the force on q₂ from q₁. The separation vector r₁₂ = r₂ − r₁ goes from q₁ (the source) to q₂ (the charge that feels the force). Like signs: along r̂₁₂, a push; opposite signs: against it, a pull' },
        { expr: '\\vec{E}_P = \\sum_i \\dfrac{1}{4\\pi\\varepsilon_0}\\,\\dfrac{q_i}{r_{iP}^2}\\,\\widehat{r}_{iP}', desc: 'the field at P: add every charge’s field as vectors (superposition)' },
        { expr: '\\vec{F} = q_0\\,\\vec{E}', desc: 'the force on a charge q₀ placed in a field' },
        { expr: 'V_P = \\sum_i \\dfrac{1}{4\\pi\\varepsilon_0}\\,\\dfrac{q_i}{r_{iP}}', desc: 'the potential at P: a plain sum of numbers. Its zero is a choice: here V = 0 far away' },
        { expr: 'W = q_0\\,\\Delta V = q_0\\,(V_B - V_A)', desc: 'the work to carry q₀ slowly from A to B (the change in its potential energy)' },
        { expr: 'U = \\sum_{\\text{pairs}} \\dfrac{1}{4\\pi\\varepsilon_0}\\,\\dfrac{q_i q_j}{r_{ij}}', desc: 'the energy of a group of charges: the work to bring them together from far apart, where U = 0' },
        { expr: 'E = \\dfrac{\\sigma}{\\varepsilon_0},\\quad \\Delta V = E\\,d', desc: 'between two large parallel plates with charge densities ±σ, a gap d apart' },
        { expr: 'E_s = -\\dfrac{\\Delta V}{\\Delta s}', desc: 'the field points downhill in potential, strongest where equipotentials crowd' },
        { expr: '\\Phi_E = \\dfrac{Q_\\text{enc}}{\\varepsilon_0}', desc: 'Gauss’s law: the flux out of any closed surface' },
        { expr: '\\dfrac{1}{4\\pi\\varepsilon_0} = 8.99\\times10^{9}\\ \\text{N}\\cdot\\text{m}^2/\\text{C}^2', desc: 'with ε₀ = 8.85×10⁻¹² C²/(N·m²)' }].filter((x, i) => !this.b.staged || Stage.INFO[i] <= this.b.stage) }; }

  bugForm() { const app = this.app, st = this.ui, res = st.bugResult || '';
    return { showBug: !!st.showBug, onCloseBug: () => app.setState({ showBug: false }), stopBug: (e) => e.stopPropagation(), onBugText: (e) => app.setState({ bugText: e.target.value }), onBugEmail: (e) => app.setState({ bugEmail: e.target.value }),
      onSubmitBug: () => app.submitBug(), bugBtnLabel: st.bugSending ? 'Sending…' : 'Send report',
      bugBtnStyle: "flex:none;font-family:'Source Sans 3',sans-serif;font-size:12px;font-weight:700;padding:9px 15px;border-radius:8px;cursor:pointer;border:1px solid rgba(255,255,255,0.28);background:rgba(255,255,255,0.14);color:#fff;opacity:" + (st.bugSending ? '0.6' : '1') + ';',
      bugMsg: res.replace(/^(ok|err):/, ''), bugMsgColor: res.slice(0, 3) === 'ok:' ? '#7fd1a4' : '#f0a5a5' }; }
}
