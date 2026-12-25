// =====================================================================
// Panel -- the page around the canvas: the title bar and menu, the
// toolbar (Add, Presets, Run, New, undo), the layer switches under the
// canvas, the selected part's card with its read-outs, the list of parts,
// the summary line, and the overlays (Info, worked example, share, bug
// report). It reads the workbench and calls back into it; it never
// changes the scene itself.
// =====================================================================
const UI = {
  row: 'display:flex;align-items:center;gap:8px;width:100%;font-size:12px;font-weight:600;color:#3a414a;background:transparent;border:none;border-radius:7px;padding:6px 9px;cursor:pointer;text-align:left;',
  rowOff: 'display:flex;align-items:center;gap:8px;width:100%;font-size:12px;font-weight:600;color:#b4bac1;background:transparent;border:none;border-radius:7px;padding:6px 9px;cursor:default;text-align:left;',
  header: 'font-size:9.5px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#66707a;padding:7px 9px 2px;',
  zoom: 'font-size:12px;font-weight:700;width:24px;height:24px;display:flex;align-items:center;justify-content:center;border-radius:6px;cursor:pointer;border:1px solid rgba(255,255,255,0.18);background:rgba(255,255,255,0.07);color:#d7dee5;',
  pill: (on) => (on == null ? '' : '--lit:' + (on ? 1 : 0) + ';') + 'font-size:11px;font-weight:700;height:24px;padding:0 9px;display:flex;align-items:center;border-radius:6px;cursor:pointer;white-space:nowrap;border:1px solid ' + (on ? 'rgba(240,200,96,0.8)' : 'rgba(255,255,255,0.18)') + ';background:' + (on ? 'rgba(191,138,30,0.45)' : 'rgba(255,255,255,0.07)') + ';color:' + (on ? '#fff3cf' : '#d7dee5') + ';',
  drop: (on) => 'display:flex;align-items:center;gap:5px;font-size:11px;font-weight:600;padding:6px 10px;border-radius:8px;cursor:pointer;border:1px solid ' + (on ? '#6b55b8' : '#d3d8dd') + ';background:' + (on ? '#efeafb' : '#fff') + ';color:#525a63;',
  step: (on) => 'font-size:14px;line-height:1;font-weight:600;padding:5px 8px;border-radius:8px;border:1px solid #d3d8dd;background:#fff;color:#525a63;cursor:' + (on ? 'pointer' : 'default') + ';opacity:' + (on ? '1' : '0.35') + ';',
  run: (on, off) => 'font-size:11px;font-weight:700;padding:6px 11px;border-radius:8px;white-space:nowrap;cursor:' + (off ? 'default' : 'pointer') + ';opacity:' + (off ? '0.4' : '1') + ';border:1px solid ' + (on ? '#b07a12' : '#2f7f5a') + ';background:' + (on ? '#fff4dc' : '#e4f4ea') + ';color:' + (on ? '#8a5a00' : '#1f6040') + ';',
  chip: (on, off) => (on == null ? '' : '--lit:' + (on ? 1 : 0) + ';') + "font-family:'Source Sans 3',sans-serif;font-size:11px;font-weight:600;padding:3px 9px;border-radius:999px;cursor:" + (off ? 'default' : 'pointer') + ';border:1px solid ' + (on ? '#6b55b8' : '#d7dbe0') + ';background:' + (on ? '#efeafb' : '#fff') + ';color:' + (off ? '#b4bac1' : on ? '#4a3a8c' : '#525a63') + ';white-space:nowrap;',
  chipHead: 'font-size:9px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;color:#66707a;margin-right:2px;',
  dot(col) { return 'width:10px;height:10px;border-radius:50%;flex:none;background:' + col + ';'; },
};

class Panel {
  static LAYERS = [['field', 'B at P', 'B at the field point P, with each source’s part'], ['tip', 'Tip to tail', 'Draw the parts of B at P tip to tail, so their sum shows'],
    ['lines', 'Field lines', 'Lines along B in the slice; crowded where it is strong. A line that turns out of the page ends with ⊙ or ⊗'], ['marks', '⊙ ⊗', 'Where B points out of (⊙) or into (⊗) the page'],
    ['grid', 'Arrows', 'B on a grid of points (length grows with |B| on a log scale)'], ['forces', 'Forces', 'F = qv × B on particles, F = IL × B on wires, the torque τ = μ × B on coils and magnets'],
    ['rhr', 'Right hand', 'The right-hand rule for the selected part (or the first one it fits)'], ['path', 'Paths', 'Where the particles go (dashed: where they will go when you press Run)'],
    ['axes', 'Grid', 'The centimeter grid and axes'], ['lines3d', '3D lines', 'A few true field lines in space: round wires, through loops, solenoids and magnets']];
  static NOTES = { charge: 'A point charge moving with velocity v: its field at this instant (it is not moved by Run).', particle: 'Feels F = q(E + v × B) and moves when you press Run. Drag the gold handle to aim it; type its speed.',
    wire: 'A long straight wire (it runs right across the bench). The current I flows along its direction; a negative I flows the other way.', seg: 'A straight piece of wire carrying I from A to B (the rest of its circuit is far away). Drag A and B.',
    loop: 'A loop of N turns. With I > 0 the current runs counterclockwise seen from the tip of the axis (and m points along the axis).', sol: 'N turns wound evenly over the length L: n = N/L turns per meter.',
    magnet: 'A bar magnet: a uniformly magnetised cylinder (its field is the same as a short solenoid’s). Its moment μ points from S to N.', uniform: 'A uniform magnetic field, everywhere or inside a box (through every z).',
    efield: 'A uniform electric field (as between charged plates), everywhere or inside a box.', probe: 'The field point P: B is read here, with each source’s part.', amp: 'Σ B∥Δl round this loop (counterclockwise seen from the tip of n̂) against μ₀ times the current through it.' };
  static KIND = { charge: 'Moving charge', particle: 'Particle', wire: 'Long wire', seg: 'Wire segment', loop: 'Loop', sol: 'Solenoid', magnet: 'Magnet', uniform: 'Uniform B', efield: 'Uniform E', probe: 'Field point', amp: 'Amperian loop' };
  constructor(app) { this.app = app; }
  get b() { return this.app.bench; }
  get ui() { return this.app.state; }
  all() { return { ...this.header(), ...this.toolbar(), ...this.canvasBar(), ...this.layers(), ...this.inspector(), ...this.partsList(), ...this.summary(), ...this.share(), ...this.info(), ...this.bugForm(), stop: (e) => e.stopPropagation() }; }

  header() { const app = this.app, st = this.ui, b = this.b, set = (p) => () => app.setState(p), task = b.task.on;
    const row = (a) => "display:flex;align-items:center;gap:8px;width:100%;font-family:'Source Sans 3',sans-serif;font-size:12.5px;font-weight:600;color:#dbe6ef;background:" + (a ? 'rgba(107,85,184,0.4)' : 'transparent') + ';border:none;border-radius:7px;padding:8px 9px;cursor:pointer;text-align:left;';
    const mk = (icon, label, onClick, active) => ({ icon, label, onClick, rowStyle: row(active) });
    // (a task keeps the student in the task: no other sims, no share link; the open bench opens in a new tab, ungraded)
    const menuItems = [...(task ? [] : [mk('←', 'All sims', () => { try { window.open('../', '_blank', 'noopener'); } catch (e) {} })]), mk('ⓘ', 'Info', () => app.setState((s) => ({ showInfo: !s.showInfo, menuOpen: false, showExample: false })), !!st.showInfo),
      mk('✎', 'Worked example', () => app.setState({ showInfo: true, showExample: true, menuOpen: false }))];
    if (task) menuItems.push(mk('⤢', 'Open the full bench (ungraded)', () => { try { window.open(location.pathname, '_blank', 'noopener'); } catch (e) {} app.setState({ menuOpen: false }); }));
    if (!task) menuItems.push(mk('↗', 'Share link', () => app.setState({ showShare: true, menuOpen: false, shareCopied: false, shareValues: b.values })));
    menuItems.push(mk(task || b.staged ? '↺' : '⌫', task ? 'Start the task again' : b.staged ? 'Reset the bench' : 'Clear bench', () => { b.clear(); app.setState({ menuOpen: false }); }), mk('🐞', 'Submit bug', set({ showBug: true, menuOpen: false, bugText: '', bugEmail: '', bugResult: '', bugSending: false })));
    const vlock = b.task.lock.has('values') || b.task.hide.has('values');
    return { menuItems, variantNote: task ? 'Task: the bench is set up for you' : b.staged ? Stage.NOTE[b.stage] : 'An open bench for magnetic fields and forces', menuOpen: !!st.menuOpen, onToggleMenu: () => app.setState((s) => ({ menuOpen: !s.menuOpen, addOpen: false, presetsOpen: false })), onCloseMenu: set({ menuOpen: false }),
      menuBtnStyle: 'display:flex;align-items:center;justify-content:center;width:32px;height:30px;font-size:16px;border-radius:8px;cursor:pointer;border:1px solid ' + (st.menuOpen ? 'rgba(170,150,235,0.7)' : 'rgba(255,255,255,0.28)') + ';background:' + (st.menuOpen ? 'rgba(107,85,184,0.4)' : 'rgba(255,255,255,0.08)') + ';color:#cfe0f2;',
      // (staged controls, 65-stage.js: a page that opened the bench with only what it needs still has everything one press away)
      showStageBtn: b.stage > 0, stagePressed: b.allControls ? 'true' : 'false', stageTitle: b.allControls ? 'Back to the controls this page needs' : 'Show every control of the bench', onToggleStage: app.run(() => { b.setAll(!b.allControls); app.setState({ addOpen: false, presetsOpen: false }); }),
      stageBtnStyle: "display:flex;align-items:center;justify-content:center;font-family:'Source Sans 3',sans-serif;font-size:11.5px;font-weight:600;padding:6px 10px;border-radius:8px;cursor:pointer;white-space:nowrap;border:1px solid " + (b.allControls ? 'rgba(240,200,96,0.8)' : 'rgba(255,255,255,0.22)') + ';background:' + (b.allControls ? 'rgba(191,138,30,0.45)' : 'transparent') + ';color:' + (b.allControls ? '#fff3cf' : '#cfe0f2') + ';',
      valuesLabel: b.values ? 'Values: on' : 'Values: off', valuesTitle: vlock ? 'This task hides the numbers' : b.values ? 'Hide every number, to predict first' : 'Show the numbers',
      valuesStyle: 'display:flex;align-items:center;justify-content:center;font-size:12.5px;font-weight:600;padding:7px 14px;border-radius:8px;cursor:' + (vlock ? 'default' : 'pointer') + ';border:1px solid ' + (b.values ? 'rgba(170,150,235,0.6)' : 'rgba(255,255,255,0.22)') + ';background:' + (b.values ? 'rgba(107,85,184,0.35)' : 'rgba(255,255,255,0.09)') + ';color:#fff;white-space:nowrap;opacity:' + (vlock ? '0.5' : '1') + ';',
      onToggleValues: app.run(() => b.showValues(!b.values)) }; }

  toolbar() { const app = this.app, st = this.ui, b = this.b, shut = { addOpen: false, presetsOpen: false }, open = (k) => () => app.setState((s) => ({ ...shut, menuOpen: false, [k]: !s[k] })), close = () => app.setState(shut);
    const groups = []; for (const m of ADD_MENU) { let g = groups.find((x) => x.name === m.group); if (!g) groups.push((g = { name: m.group, rows: [] })); g.rows.push(m); }
    const addItems = []; let col = 1; for (const g of groups) { const rows = g.rows.filter((m) => (!b.task.allow || b.task.allow.has(m.key)) && b.offers(m)); if (!rows.length) continue; let row = 1; const cell = () => 'grid-column:' + col + ';grid-row:' + (row++) + ';';
      addItems.push({ header: true, isBtn: false, label: g.name, rowStyle: UI.header + cell() });
      for (const m of rows) { const can = b.canAdd(m); addItems.push({ header: false, isBtn: true, label: m.label, title: can ? m.hint : 'The bench already holds as many of these as it can', rowStyle: (can ? UI.row : UI.rowOff) + cell(), iconStyle: Panel.icon(m), onClick: can ? () => { b.add(m); close(); app.refresh(); } : () => {} }); }
      col++; }
    const showPresets = !b.task.hide.has('presets') && b.has('presets'), canAdd = !b.task.lock.has('add') && addItems.length > 0;
    const presetItems = PRESETS.map((p) => ({ label: p.label, title: b.values && !b.quiet ? p.note : '', rowStyle: UI.row + (b.presetKey === p.key ? 'background:#f1edfb;' : ''), onClick: () => { b.loadPreset(p.key); close(); app.refresh(); } }));
    const hasRun = b.hasRun, runOff = b.task.lock.has('run'), running = b.running;
    return { canAdd, addBtnStyle: UI.drop(!!st.addOpen), addOpen: !!st.addOpen && canAdd, onToggleAdd: open('addOpen'), onCloseAdd: close, addItems,
      showPresets, presetBtnStyle: UI.drop(!!st.presetsOpen), presetsOpen: !!st.presetsOpen && showPresets, onTogglePresets: open('presetsOpen'), onClosePresets: close, presetItems,
      hasRun, runLabel: running ? '❚❚ Pause' : '▶ Run', runTitle: running ? 'Pause the particles' : b.motion && b.motion.ended ? 'Run again from the start' : 'Let the particles move under F = q(E + v × B)', runStyle: UI.run(running, runOff) + 'min-width:78px;text-align:center;', onRun: runOff ? () => {} : app.run(() => (b.running ? b.pause() : b.play())),
      resetRunStyle: UI.step(!!b.motion), onResetRun: app.run(() => b.resetRun()),
      newLabel: b.task.on || b.staged ? 'Reset' : 'New', newTitle: b.task.on ? 'Back to the task’s start' : b.staged ? 'Back to how the bench opened' : 'Clear the bench and start again', onNew: app.run(() => b.clear()),
      undoStyle: UI.step(b.history.canUndo), redoStyle: UI.step(b.history.canRedo), onUndo: app.run(() => b.undo()), onRedo: app.run(() => b.redo()) }; }
  static icon(m) { const k = m.make.k, svg = (inner) => "width:18px;height:14px;display:inline-block;flex:none;background-repeat:no-repeat;background-position:center;background-size:contain;background-image:url('data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 18 14" width="18" height="14">' + inner + '</svg>') + "');";
    switch (k) { case 'wire': return m.make.tilt === 90 ? svg('<circle cx="9" cy="7" r="5.5" fill="#d08a48"/><circle cx="9" cy="7" r="1.6" fill="#2a1405"/>') : svg('<path stroke="#d08a48" stroke-width="3" d="M9,1 V13"/><path fill="#fff" d="M9,4 L7,8 H11 Z"/>');
      case 'seg': return svg('<path stroke="#d08a48" stroke-width="3" d="M3,7 H15"/><circle cx="3" cy="7" r="2" fill="#8a4a1c"/><circle cx="15" cy="7" r="2" fill="#8a4a1c"/>');
      case 'loop': return m.make.shape === 'square' ? svg('<rect x="3.5" y="2" width="11" height="10" fill="none" stroke="#d08a48" stroke-width="1.8"/>') : svg('<ellipse cx="9" cy="7" rx="7" ry="5" fill="none" stroke="#d08a48" stroke-width="1.8"/>');
      case 'sol': return svg('<path fill="none" stroke="#d08a48" stroke-width="1.3" d="M2,11 C3,1 4,1 5,11 C6,1 7,1 8,11 C9,1 10,1 11,11 C12,1 13,1 14,11 C15,1 16,1 16.5,6"/>');
      case 'magnet': return m.make.shape === 'dipole' ? svg('<circle cx="9" cy="7" r="4" fill="#9a8fb0"/><path stroke="#e07a2e" stroke-width="1.6" d="M3,7 H15 M12,4.5 L15,7 L12,9.5"/>') : svg('<rect x="1" y="4" width="8" height="6" fill="#4a80dc"/><rect x="9" y="4" width="8" height="6" fill="#e0525a"/>');
      case 'uniform': return m.make.tilt === -90 ? svg('<circle cx="5" cy="7" r="3.5" fill="none" stroke="#5a8fb5" stroke-width="1.2"/><path stroke="#5a8fb5" stroke-width="1.2" d="M3.3,5.3 L6.7,8.7 M6.7,5.3 L3.3,8.7"/><circle cx="13" cy="7" r="3.5" fill="none" stroke="#5a8fb5" stroke-width="1.2"/><path stroke="#5a8fb5" stroke-width="1.2" d="M11.3,5.3 L14.7,8.7 M14.7,5.3 L11.3,8.7"/>') : svg('<path stroke="#3f8f6a" stroke-width="1.3" d="M9,13 V2 M5,13 V2 M13,13 V2"/><path fill="#3f8f6a" d="M9,0 L7,3 H11 Z"/>');
      case 'efield': return svg('<path stroke="#9a6fd1" stroke-width="1.3" d="M1,4 H15 M1,10 H15"/><path fill="#9a6fd1" d="M17,4 L13,2 V6 Z M17,10 L13,8 V12 Z"/>');
      case 'charge': return svg('<circle cx="6" cy="7" r="4.5" fill="#d9484f"/><path stroke="#fff" stroke-width="1.4" d="M3.8,7 H8.2 M6,4.8 V9.2"/><path stroke="#525a63" stroke-width="1.3" d="M11,7 H17 M14.5,5 L17,7 L14.5,9"/>');
      case 'particle': return m.make.sp === 'e' ? svg('<circle cx="9" cy="7" r="4" fill="#5aa0ff"/><path stroke="#fff" stroke-width="1.4" d="M7,7 H11"/>') : svg('<circle cx="9" cy="7" r="4.5" fill="#ff6b6b"/><path stroke="#fff" stroke-width="1.4" d="M6.8,7 H11.2 M9,4.8 V9.2"/>');
      case 'probe': return svg('<circle cx="9" cy="7" r="4" fill="none" stroke="#525a63" stroke-width="1.4"/><path stroke="#525a63" stroke-width="1.2" d="M2,7 H5 M13,7 H16 M9,0.5 V3 M9,11 V13.5"/>');
      case 'amp': return svg('<circle cx="9" cy="7" r="5.5" fill="none" stroke="#c49a2c" stroke-width="1.4" stroke-dasharray="3,2"/>'); default: return ''; } }

  canvasBar() { const app = this.app, b = this.b, viewLock = b.task.lock.has('view'), z = (label, title, fn) => ({ label, title, hold: label === '−' || label === '+' ? 'free' : '0', style: UI.zoom + (viewLock ? 'opacity:0.4;cursor:default;' : ''), onClick: viewLock ? () => {} : app.run(fn) });
    const is3d = b.is3d, cams = [['home', '↺ Home', 'Back to the usual 3D view'], ['above', 'From above', 'Straight down onto the page: the 2D picture'], ['alongX', 'Along x', 'Looking along the x axis'], ['alongY', 'Along y', 'Looking along the y axis']];
    const modeBtns = [['2d', '2D', 'The page: the textbook picture (a slice through 3D space); ⊙ and ⊗ for what points along your line of sight'], ['3d', '3D', 'The same bench in 3D: drag to turn it, Shift+drag to slide it across; things can sit off the page']].map(([m, l, t]) => ({ label: l, title: t, style: UI.pill(b.scene.opts.mode === m) + (viewLock ? 'opacity:0.5;cursor:default;' : ''), onClick: viewLock ? () => {} : app.run(() => b.setMode(m)) }));
    return { modeBtns, is3d, camBtns: is3d && !viewLock ? cams.map(([k, l, t]) => ({ label: l, title: t, style: UI.pill(), onClick: app.run(() => b.camPreset(k)) })) : [], hint3d: is3d ? 'Drag empty space to turn · drag a part to move it in its own level · its gold ↕ handle (or Shift + drag) lifts it off the page' : '',
      setCanvas: app.setCanvas, snapLabel: 'Snap: ' + (b.snap ? 'on' : 'off'), snapTitle: 'Positions snap to 0.5 cm and directions to 15° (turn off to place freely)', snapStyle: UI.pill(b.snap), onToggleSnap: app.run(() => { b.snap = !b.snap; }),
      zoomBtns: is3d ? [z('−', 'Zoom out', () => { const c = b.scene.opts.cam; c.zoom = Math.max(Cam.ZMIN, c.zoom / 1.25); b.dirty = true; }), z('⤡', 'The usual 3D view', () => { b.camPreset('home'); b.scene.opts.cam.zoom = 1; }), z('+', 'Zoom in', () => { const c = b.scene.opts.cam; c.zoom = Math.min(Cam.ZMAX, c.zoom * 1.25); b.dirty = true; })]
        : [z('−', 'Zoom out', () => { b.view.zoomBy(1 / 1.25); b.dirty = true; }), z('⤡', 'Fit everything in view', () => b.fit()), z('+', 'Zoom in', () => { b.view.zoomBy(1.25); b.dirty = true; })], zoomPct: is3d ? Math.round(b.scene.opts.cam.zoom * 100) + '%' : b.view.percent }; }

  layers() { const app = this.app, b = this.b, o = b.scene.opts, chips = [];
    for (const [k, label, title] of Panel.LAYERS) { if (b.task.hide.has(k) || !b.has(k) || (k === 'lines3d' && !b.is3d) || (k === 'path' && !b.hasRun) || (k === 'marks' && b.is3d)) continue; const off = b.layerLocked(k) || (k === 'tip' && !o.field) || (k === 'field' && !b.scene.probe);
      chips.push({ label, title: k === 'field' && !b.scene.probe ? 'Add the field point P first (+ Add)' : title, style: UI.chip(!!o[k], off), onClick: off ? () => {} : app.run(() => b.setLayer(k, !o[k])) }); }
    const slice = b.has('slice') || b.is3d, vlock = b.task.lock.has('view') || !slice, sz = o.sliceZ || 0;
    return { layerChips: chips, hasLinesDensity: !!(o.lines || o.lines3d) && b.has('density'), densityChips: [[0.5, 'fewer'], [1, 'normal'], [2, 'more']].map(([d, l]) => ({ label: l, title: 'How many field lines', style: UI.chip(o.density === d), onClick: app.run(() => b.setDensity(d)) })),
      sliceText: slice ? 'Slice: z = ' + Fmt.cm(sz, 1) : '', sliceBtns: vlock ? [] : [['−', -0.005, 'Move the slice (the page) down by 0.5 cm'], ['0', 0, 'The slice through z = 0'], ['+', 0.005, 'Move the slice up by 0.5 cm']].map(([l, d, t]) => ({ label: l, hold: d ? '1' : '0', title: t, style: UI.chip(l === '0' && !sz), onClick: app.run(() => b.setSlice(d ? sz + d : 0)) })),
      hasRate: b.hasRun, rateChips: [[0.25, '¼×'], [0.5, '½×'], [1, '1×'], [2, '2×'], [4, '4×']].map(([r, l]) => ({ label: l, title: 'Playback speed (the clock shows the real time)', style: UI.chip(o.rate === r), onClick: app.run(() => b.setRate(r)) })) }; }

  // ---- the selected part ----
  static row(tex, val, o) { o = o || {}; return { tex, val, col: 'color:' + (o.col || '#3a414a') + ';font-size:14px;flex:none;', title: o.title || '' }; }
  inspector() { const app = this.app, b = this.b, p = b.selected, st = this.ui, H = Fmt.HIDDEN, P0 = b.presetKey && !b.task.on && !b.quiet ? PRESET(b.presetKey) : null, moved = !!P0 && b.presetChanged, note = !P0 ? '' : moved ? 'Its note may not be true any more. Undo your changes to see it again.' : b.values ? P0.note : 'The values are hidden: predict first. The preset’s note comes back with them.';
    const none = { hasSel: false, noSel: true, selKind: '', selLabel: '', selFields: [], selChips: [], hasChips: false, selNote: '', readRows: [], hasRead: false, canDelete: false, hasNotice: !!note, noticeText: note, noticeHead: moved ? 'Changed from the preset.' : 'Notice:',
      noSelText: b.scene.isEmpty ? 'Use + Add to put wires, loops, magnets, particles or P on the bench, or start from a preset.' : 'Click anything on the bench to see its values and change them. Drag to move it; drag empty bench to ' + (b.is3d ? 'turn the view.' : 'pan.'), onDelete: () => {} };
    if (!p) return none;
    const d = st.draft, specs = b.specs(p).map((s) => (s.key === 'm' && !b.has('row.m') ? { ...s, label: 'strength' } : s)), base = b.baseIds();
    const text = (s) => (d && d.id === p.id && d.field === s.key ? d.text : String(Number(((p[s.key] || 0) * (s.scale || 1)).toFixed(s.turn ? 1 : s.key === 'mu' ? 6 : 3))));
    // (Values off hides what the bench knows, not what the student has just typed: a box that empties itself looks broken)
    const sv = (k) => b.values || b.typed.has(p.id + '.' + k) || (d && d.id === p.id && d.field === k) || k === 'v' || k === 'vang' || Task.POS.includes(k) || Task.SIZE.includes(k) || Task.DIR.includes(k) || k === 'N';
    const selFields = specs.map((s) => ({ label: s.label, aria: A11y.name(s.label, s.unit) + ', ' + A11y.words(b.label(p)), unit: s.unit || '', value: sv(s.key) ? text(s) : '', min: s.turn ? '' : s.min, max: s.turn ? '' : s.max, step: s.step, disabled: b.task.locked(p, s.key, base), open: !b.task.locked(p, s.key, base), onChange: (e) => app.typeField(s.key, e.target.value), onBlur: () => app.endField(false) }));
    const selChips = []; for (const g of p.choices()) { if (g.label === 'Kind' && !b.has('dipole')) continue; selChips.push({ isHead: true, isChip: false, label: g.label, style: UI.chipHead }); for (const it of g.items) { const lk = Object.keys(it.set).some((k) => b.task.locked(p, k, base)); selChips.push({ isHead: false, isChip: true, label: it.label, title: '', style: UI.chip(!!it.on, lk), onClick: lk ? () => {} : app.run(() => b.pick(it.set)) }); } }
    const rows = this.reads(p), lock = !b.task.canRemove(p, base);
    return { ...none, hasSel: true, noSel: false, hasNotice: false, selKind: Panel.KIND[p.kind] || p.kind, selLabel: ['charge', 'particle', 'wire', 'probe'].includes(p.kind) ? b.label(p) : '', selFields, selChips, hasChips: selChips.length > 0, selNote: this.noteOf(p), readRows: rows, hasRead: rows.length > 0, canDelete: !lock, onDelete: app.run(() => b.remove()) }; void H; }
  // the "?" beside a part's name, without what its stage has not reached
  noteOf(p) { const t = Panel.NOTES[p.kind] || '', b = this.b; if (p.kind === 'loop') return t + (b.canMove(p) ? ' Give it a speed v to see the EMF its motion induces at this instant.' : ''); return p.kind === 'magnet' && !b.has('row.m') ? 'A bar magnet: its field comes out of the N end and goes back in at the S end.' : t; }
  // the read-outs for one part (KaTeX on the left, the value on the right; hidden values read •••)
  reads(p) { const b = this.b, f = b.field, F = b.forces(), H = Fmt.HIDDEN, show = (w) => b.shows(w), rows = [], B = (v) => Fmt.Bvec(v), sc = b.scene, others = sc.sources.some((q) => q.id !== p.id);   // (another field on the bench: a read-out may be 0, but it does not vanish)
    switch (p.kind) {
      case 'probe': { const fa = b.fieldAt(p); rows.push(Panel.row('\\vec{B}', show('B') ? B(fa.B) : H, { col: '#1f7a64', title: 'The field at P: the vector sum of every source’s field' }), Panel.row('B', show('B') ? Fmt.B(V.len(fa.B), fa.zero ? Infinity : 1e-12) : H));
        if (fa.parts.length > 1) for (const c of fa.parts) { const src = sc.get(c.id); rows.push(Panel.row('\\vec{B}_{' + Panel.sub(sc.sub(src)) + '}', show('B') ? B(c.B) : H, { col: '#6b737c', title: 'The part of the field at P from ' + b.label(src) })); }
        const E = PHYS.EARTH; if (show('B') && V.len(fa.B) > 0) rows.push(Panel.row('B/B_\\text{Earth}', Fmt.sci(V.len(fa.B) / E) + ' (Earth: about 50 µT)')); break; }
      case 'wire': { const x = F.wires.find((q) => q.id === p.id), P = sc.probe;
        if (P) { const r = V.sub(P.pos, p.pos), rp = V.len(V.sub(r, V.mul(p.axis, V.dot(r, p.axis)))); rows.push(Panel.row('r', Fmt.cm(rp, 2), { title: 'How far P is from the wire' }), Panel.row('\\dfrac{\\mu_0 I}{2\\pi r}', show('B') ? Fmt.B(Math.abs(2e-7 * p.I / Math.max(rp, Wire.A))) : H, { title: 'Its field at P (μ₀/(2π) = 2×10⁻⁷ T·m/A)' })); }
        if (x && others && b.has('row.wireF')) rows.push(Panel.row('\\vec{F}/L = I\\,\\widehat{l}\\times\\vec{B}', show('F') ? Fmt.vec(x.perL, 'N/m', 1e-30) : H, { col: '#91660d', title: 'The force on each meter of it, from everything else' })); break; }
      case 'seg': { const x = F.segs.find((q) => q.id === p.id); rows.push(Panel.row('L', Fmt.cm(p.L, 2)));
        if (x && b.has('row.wireF')) rows.push(Panel.row('\\vec{F} = I\\vec{L}\\times\\vec{B}', show('F') ? Fmt.vec(x.F, 'N', 1e-30) : H, { col: '#91660d', title: 'The force on the segment from everything else (added up piece by piece where B is not uniform)' }), Panel.row('F', show('F') ? Fmt.q(V.len(x.F), 'N', 1e-30) : H)); break; }
      case 'loop': { const x = F.loops.find((q) => q.id === p.id); if (b.has('row.m')) rows.push(Panel.row('\\vec{\\mu} = NIA\\,\\widehat{n}', show('m') ? Fmt.vec(p.moment, 'A·m²', 1e-30) : H, { col: '#a55f19', title: 'Its magnetic moment (fingers with the current, thumb along μ)' }));
        if (x && others && b.has('row.flux')) rows.push(Panel.row('\\Phi_B = \\textstyle\\sum B_\\perp \\Delta A', show('B') ? Fmt.q(x.flux, 'Wb', 1e-30) : H, { title: 'The flux of everything else’s field through one turn (Φ = BA cos θ in a uniform field); N turns link N times this' }));
        if (x && p.v > 0) rows.push(Panel.row('|\\varepsilon| = N\\,\\dfrac{\\Delta\\Phi_B}{\\Delta t}', show('emf') ? Fmt.emf(Math.abs(x.emf)) : H, { col: '#2f7f5a', title: 'The EMF its motion induces at this instant (all N turns)' }), Panel.row('\\text{induced }I', show('emf') ? (x.emf ? Renderer.emfWay(p, x.emf) : '0') : H, { col: '#2f7f5a', title: 'Which way round the EMF drives a current (Lenz’s law)' }));
        if (p.shape === 'circle') rows.push(Panel.row('B_\\text{center} = \\dfrac{\\mu_0 N I}{2R}', show('B') ? Fmt.B(Math.abs(PHYS.MU0 * p.N * p.I / (2 * p.R))) : H));
        if (x && others && b.has('row.tau')) rows.push(Panel.row('\\vec{\\tau} = \\vec{\\mu}\\times\\vec{B}', show('tau') ? Fmt.vec(x.tau, 'N·m', 1e-30) : H, { col: '#b0407a', title: 'The torque on it from everything else (worked out piece by piece round the loop)' }), Panel.row('\\tau', show('tau') ? Fmt.q(V.len(x.tau), 'N·m', 1e-30) : H), Panel.row('\\vec{F}_\\text{net}', show('F') ? Fmt.vec(x.F, 'N', Math.max(1e-30, V.len(x.tau) * 1e-6)) : H, { title: 'Zero in a uniform field' })); break; }
      case 'sol': { rows.push(Panel.row('n = N/L', Fmt.sci(p.n) + ' turns/m'), Panel.row('\\mu_0 n I', show('B') ? Fmt.B(Math.abs(PHYS.MU0 * p.n * p.I)) : H, { title: 'The field well inside a long solenoid' }), ...(b.has('row.m') ? [Panel.row('\\vec{\\mu}', show('m') ? Fmt.vec(p.moment, 'A·m²', 1e-30) : H, { col: '#a55f19' })] : []));
        const c = b.field.B(p.pos); rows.push(Panel.row('B\\ \\text{(center)}', show('B') ? Fmt.B(V.len(c)) : H, { title: 'The actual field at its center (a little less than μ₀nI for a short solenoid)' })); break; }
      case 'magnet': { const x = F.dipoles.find((q) => q.id === p.id); if (b.has('row.m')) rows.push(Panel.row('\\vec{\\mu}', show('m') ? Fmt.vec(p.moment, 'A·m²', 1e-30) : H, { col: '#a55f19', title: 'From S to N' }));
        if (x && others && b.has('row.tau')) rows.push(Panel.row('\\vec{\\tau} = \\vec{\\mu}\\times\\vec{B}', show('tau') ? Fmt.vec(x.tau, 'N·m', 1e-30) : H, { col: '#b0407a', title: 'The torque from everything else, at its center' })); if (x && others && b.has('row.U')) rows.push(Panel.row('U = -\\vec{\\mu}\\cdot\\vec{B}', show('tau') ? Fmt.q(x.U, 'J', 1e-30) : H)); break; }
      case 'charge': rows.push(Panel.row('\\vec{v}', b.values ? Fmt.vec(p.vel, 'm/s', 1e-30) : H), Panel.row('\\tfrac{\\mu_0}{4\\pi}\\,\\tfrac{q v}{r^2}\\ \\text{at 1 cm}', show('B') ? Fmt.B(Math.abs(1e-7 * p.q * p.v / 1e-4)) : H, { title: 'The biggest its field can be 1 cm away (side-on, where v and r are at right angles)' })); break;
      case 'particle': { const x = F.particles.find((q) => q.id === p.id), st = b.live(p); rows.push(Panel.row('q,\\ m', b.values ? Fmt.q(p.q, 'C') + ', ' + Fmt.q(p.m, 'kg') : H), Panel.row('\\vec{v}', b.values ? Fmt.vec(st.v, 'm/s', 1e-30) : H));
        if (x) { rows.push(Panel.row('\\vec{B}', show('B') ? B(x.B) : H, { col: '#1f7a64', title: 'The field where the particle is' }), Panel.row('\\vec{F} = q\\vec{v}\\times\\vec{B}' + (V.len(x.E) ? ' + q\\vec{E}' : ''), show('F') ? Fmt.vec(x.F, 'N', 1e-40) : H, { col: '#91660d' }), Panel.row('F', show('F') ? Fmt.q(V.len(x.F), 'N', 1e-40) : H));
          const o = x.orbit; if ((!b.staged || sc.opts.path) && o && o.vperp > 1e-9 * Math.max(1, V.len(st.v))) { rows.push(Panel.row('r = \\dfrac{m v_\\perp}{|q|B}', show('r') ? Fmt.cm(o.r, 2) : H, { title: 'The radius it would circle at, if B were the same everywhere along its path' }), Panel.row('T = \\dfrac{2\\pi m}{|q|B}', show('T') ? Fmt.time(o.T) : H, { title: 'The time for one turn (it does not depend on the speed)' }));
            if (Math.abs(o.vpar) > 1e-3 * V.len(st.v)) rows.push(Panel.row('\\text{pitch} = v_\\parallel T', show('r') ? Fmt.cm(o.pitch, 2) : H, { title: 'How far it moves along B in one turn (a helix)' })); }
          if (V.len(x.E) && V.len(x.B)) rows.push(Panel.row('E/B', show('F') ? Fmt.q(V.len(x.E) / V.len(x.B), 'm/s') : H, { title: 'The speed a velocity selector lets straight through' })); } break; }
      case 'uniform': rows.push(Panel.row('\\vec{B}_0', show('B') ? B(p.vec) : H), Panel.row('B_0/B_\\text{Earth}', show('B') ? Fmt.sci(p.B / PHYS.EARTH) : H)); break;
      case 'efield': rows.push(Panel.row('\\vec{E}', show('F') ? Fmt.vec(p.vec, 'N/C', 1e-30) : H)); break;
      case 'amp': { const A = b.ampere(); if (!A) break; rows.push(Panel.row('\\sum B_\\parallel\\,\\Delta l', show('circ') ? Fmt.q(A.circ, 'T·m', 1e-15) : H, { col: '#8a6a10', title: 'Add up B along the loop times each little length (720 pieces round a circle)' }), Panel.row('I_\\text{enc}', show('circ') ? Fmt.q(A.Ienc, 'A', 1e-9) : H, { title: 'The current through the loop (along n̂ counts +)' }),
          Panel.row('\\mu_0 I_\\text{enc}', show('circ') ? Fmt.q(A.mu0I, 'T·m', 1e-15) : H, { col: '#8a6a10' }), Panel.row('\\text{length}', Fmt.cm(A.perimeter, 1)));
        if (A.notes.length) rows.push(Panel.row('\\text{note}', A.notes.map((n) => (n === 'seg' ? 'a segment’s circuit is not closed' : 'a moving charge is not a steady current')).join('; ') + ': Ampère’s law does not hold here')); break; }
      default: }
    return rows; }
  static sub(s) { return /^[0-9]+$/.test(s) ? s : '\\text{' + s + '}'; }

  // the picture in words, for a screen reader (07-a11y.js): every part as its chip shows it, and where it is (places are never hidden)
  scene() { const b = this.b, sc = b.scene, n = (v) => Fmt.plain ? Fmt.plain(v, 2) : String(Number(v.toFixed(2))), P = PRESET(b.presetKey), list = this.partsList().partItems;
    const at = (p) => (typeof p.x === 'number' && typeof p.y === 'number' ? ' at x ' + n(p.x * 100) + ', y ' + n(p.y * 100) + (p.z ? ', z ' + n(p.z * 100) : '') + ' cm' : '');
    return A11y.words((P && !b.presetChanged && !b.task.on ? P.label + '. ' : '') + (sc.parts.length ? 'On the bench: ' + sc.parts.map((p, i) => sc.label(p) + (list[i].val ? ', ' + list[i].val + ',' : '') + at(p)).join('; ') : 'The bench is empty') + '. ' + (sc.opts.mode === '3d' ? 'Seen in three dimensions.' : 'Seen as a flat page, a slice through space.')); }

  partsList() { const app = this.app, b = this.b, sc = b.scene;
    const col = (p) => ({ charge: p.q >= 0 ? '#d9484f' : '#3d74d6', particle: p.qe > 0 ? '#e0525a' : '#3d74d6', wire: '#d08a48', seg: '#d08a48', loop: '#d08a48', sol: '#d08a48', magnet: '#c04048', uniform: '#5a8fb5', efield: '#9a6fd1', probe: '#525a63', amp: '#c49a2c' }[p.kind] || '#888');
    const val = (p) => !b.values ? '' : p.kind === 'wire' || p.kind === 'seg' ? Fmt.num(p.I, 2) + ' A' : p.kind === 'loop' || p.kind === 'sol' ? (p.N > 1 ? p.N + '×' : '') + Fmt.num(p.I, 2) + ' A' : p.kind === 'uniform' ? Fmt.B0(p.B) : p.kind === 'magnet' && b.has('row.m') ? Fmt.num(p.m, 2) + ' A·m²' : '';
    const list = sc.parts.map((p) => ({ label: sc.label(p), val: val(p), dot: UI.dot(col(p)), onSelect: app.run(() => b.select(p.id)), style: '--lit:' + (b.selId === p.id ? 1 : 0) + ';display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:999px;cursor:pointer;font-size:11.5px;font-weight:600;color:#3a414a;background:#fff;border:1px solid ' + (b.selId === p.id ? '#6b55b8' : '#e1e5e9') + ';' }));
    return { partItems: list, hasParts: list.length > 0, noParts: list.length === 0 }; }
  summary() { const b = this.b, sc = b.scene; let t = '';
    if (sc.isEmpty) t = 'Nothing on the bench yet.';
    else if (b.motion) t = (b.running ? 'Running: ' : b.motion.ended ? 'Finished: ' : 'Paused: ') + 't = ' + Fmt.time(b.motion.t) + ' (slowed down: 1 s on screen is ' + Fmt.time(b.motion.rate) + ').' + (b.motion.ended ? ' ' + b.motion.why[0].toUpperCase() + b.motion.why.slice(1) + '.' : '');
    else if (b.hasRun && !b.task.lock.has('run')) t = 'Press ▶ Run to let the particles move.' + (sc.opts.path ? ' The dashed line shows where each will go.' : '');
    else if (b.hasRun) t = 'Click something on the bench to see its settings.';
    else { const n = sc.sources.filter((p) => !p.isCurrent || p.I).length; t = n ? n + ' source' + (n > 1 ? 's' : '') + ' of B on the bench. Fields add as vectors at every point.' : 'No source of B yet: add a wire, loop, solenoid, magnet or uniform field.'; }
    return { summaryText: t, statusText: b.task.on ? 'task' : b.values ? '' : 'values hidden' }; }

  share() { const app = this.app, st = this.ui;
    return { showShare: !!st.showShare, onCloseShare: () => app.setState({ showShare: false }), shareUrl: st.showShare ? ShareLink.url(this.b.scene, st.shareValues !== false) : '', onCopyShare: () => app.copyShare(), copyLabel: st.shareCopied ? 'Copied' : 'Copy',
      copyBtnStyle: "min-width:86px;flex:none;font-family:'Source Sans 3',sans-serif;font-size:12px;font-weight:700;padding:9px 15px;border-radius:8px;cursor:pointer;border:1px solid " + (st.shareCopied ? '#2f8f56' : 'rgba(170,150,235,0.5)') + ';background:' + (st.shareCopied ? '#2f8f56' : 'rgba(107,85,184,0.35)') + ';color:#fff;',
      shareHide: st.shareValues === false, onToggleShareHide: () => app.setState((s) => ({ shareValues: s.shareValues === false, shareCopied: false })), selectAll: (e) => e.target.select() }; }

  info() { const app = this.app, st = this.ui;
    return { showInfo: !!st.showInfo, showExample: !!st.showExample, notExample: !st.showExample, onCloseInfo: () => app.setState({ showInfo: false, showExample: false }), onShowExample: () => app.setState({ showExample: true }), onShowAbout: () => app.setState({ showExample: false }),
      // (not in a task: it would replace the task's set-up and leave the task)
      canTryExample: !this.b.task.on, onTryExample: () => { if (this.b.task.on) return; this.b.loadPreset('twowires'); app.setState({ showInfo: false, showExample: false }); app.refresh(); },
      infoTabA: UI.chip(!st.showExample), infoTabB: UI.chip(!!st.showExample),
      infoFormulas: [
        { expr: 'B = \\dfrac{\\mu_0 I}{2\\pi r}', desc: 'a long straight wire, a distance r away; B circles the wire (right hand: thumb along I, fingers along B)' },
        { expr: '\\Delta\\vec{B} = \\dfrac{\\mu_0}{4\\pi}\\,\\dfrac{I\\,\\Delta\\vec{l}\\times\\widehat{r}}{r^2}', desc: 'Biot–Savart: the field of one short piece Δl of wire; the bench adds up the pieces' },
        { expr: '\\vec{B} = \\dfrac{\\mu_0}{4\\pi}\\,\\dfrac{q\\,\\vec{v}\\times\\widehat{r}}{r^2}', desc: 'a moving point charge, at the instant shown (zero straight ahead and behind)' },
        { expr: 'B_\\text{center} = \\dfrac{\\mu_0 N I}{2R},\\quad B_\\text{axis} = \\dfrac{\\mu_0 N I R^2}{2\\,(R^2+z^2)^{3/2}}', desc: 'a circular loop of N turns, at its center and on its axis a distance z away' },
        { expr: 'B = \\mu_0 n I,\\quad n = \\dfrac{N}{L}', desc: 'well inside a long solenoid, on the axis or off it' },
        { expr: '\\vec{F} = q\\,\\vec{v}\\times\\vec{B},\\quad F = |q|\\,vB\\sin\\theta', desc: 'the force on a moving charge (right hand: fingers along v, curl toward B, thumb along v × B; reverse it for q < 0)' },
        { expr: 'r = \\dfrac{m v_\\perp}{|q| B},\\quad T = \\dfrac{2\\pi m}{|q| B}', desc: 'circling in a uniform field (here m is the particle’s mass); T does not depend on the speed' },
        { expr: 'v = \\dfrac{E}{B}', desc: 'a velocity selector: qE and qv × B cancel only at this speed' },
        { expr: '\\vec{F} = I\\,\\vec{L}\\times\\vec{B}', desc: 'the force on a straight wire of length L in a uniform field (L points along the current)' },
        { expr: '\\dfrac{F}{L} = \\dfrac{\\mu_0 I_1 I_2}{2\\pi d}', desc: 'two long parallel wires a distance d apart: same direction attract, opposite repel' },
        { expr: '\\vec{\\mu} = NIA\\,\\widehat{n},\\quad \\vec{\\tau} = \\vec{\\mu}\\times\\vec{B}', desc: 'a coil’s magnetic moment μ and the torque on it: it turns μ toward B (as in a motor)' },
        { expr: '\\Phi_B = BA\\cos\\theta', desc: 'the flux of a uniform field through one flat turn; θ is between the field and the loop’s axis' },
        { expr: '|\\varepsilon| = N\\,\\dfrac{\\Delta\\Phi_B}{\\Delta t}', desc: 'the EMF in a loop that moves (give it a speed v); the induced current opposes the change of flux' },
        { expr: '\\sum B_\\parallel\\,\\Delta l = \\mu_0 I_\\text{enc}', desc: 'Ampère’s law: round any closed loop, for steady currents' },
        { expr: '\\mu_0 = 4\\pi\\times10^{-7}\\ \\text{T}{\\cdot}\\text{m/A},\\quad \\dfrac{\\mu_0}{4\\pi} = 1.00\\times10^{-7}\\ \\text{T}{\\cdot}\\text{m/A}', desc: '1 mT = 10⁻³ T, 1 µT = 10⁻⁶ T; Earth’s field is about 50 µT' }].filter((x, i) => !this.b.staged || Stage.INFO[i] <= this.b.stage) }; }

  bugForm() { const app = this.app, st = this.ui, res = st.bugResult || '';
    return { showBug: !!st.showBug, onCloseBug: () => app.setState({ showBug: false }), stopBug: (e) => e.stopPropagation(), onBugText: (e) => app.setState({ bugText: e.target.value }), onBugEmail: (e) => app.setState({ bugEmail: e.target.value }),
      onSubmitBug: () => app.submitBug(), bugBtnLabel: st.bugSending ? 'Sending…' : 'Send report',
      bugBtnStyle: "flex:none;font-family:'Source Sans 3',sans-serif;font-size:12px;font-weight:700;padding:9px 15px;border-radius:8px;cursor:pointer;border:1px solid rgba(255,255,255,0.28);background:rgba(255,255,255,0.14);color:#fff;opacity:" + (st.bugSending ? '0.6' : '1') + ';',
      bugMsg: res.replace(/^(ok|err):/, ''), bugMsgColor: res.slice(0, 3) === 'ok:' ? '#7fd1a4' : '#f0a5a5' }; }
}
