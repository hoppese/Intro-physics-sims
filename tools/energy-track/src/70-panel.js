// =====================================================================
// Panel -- the page around the canvas: the tracks, the rider, the settings,
// the energy now (K, U_g, E_th and their total, which stays put), the speed
// and the normal force, what the energy says about the track ahead (does it
// get over the next hill? the lowest start for the loop), the clock, what is
// drawn, the graph tabs, and the overlays. It reads the Sim and calls back
// into the app; it never changes the physics itself.
// =====================================================================
const UI = {
  chip: (on) => (on == null ? '' : '--lit:' + (on ? 1 : 0) + ';') + "font-family:'Source Sans 3',sans-serif;font-size:10.5px;font-weight:600;padding:3px 8px;border-radius:999px;cursor:pointer;white-space:nowrap;border:1px solid " + (on ? '#bf8a1e' : '#d7dbe0') + ';background:' + (on ? '#f6f0db' : '#fff') + ';color:' + (on ? '#7a5a12' : '#525a63') + ';',
  pick: (on) => (on == null ? '' : '--lit:' + (on ? 1 : 0) + ';') + "display:flex;align-items:center;gap:9px;width:100%;font-family:'Source Sans 3',sans-serif;font-size:12.5px;font-weight:600;padding:6px 10px;border-radius:8px;cursor:pointer;text-align:left;border:1px solid " + (on ? '#bf8a1e' : 'transparent') + ';background:' + (on ? '#f6f0db' : '#fff') + ';color:' + (on ? '#6b4f10' : '#3a414a') + ';',
  tool: (on) => (on == null ? '' : '--lit:' + (on ? 1 : 0) + ';') + 'font-size:11px;font-weight:700;height:24px;padding:0 8px;display:flex;align-items:center;gap:3px;border-radius:6px;cursor:pointer;white-space:nowrap;border:1px solid ' + (on ? '#bf8a1e' : '#d7dbe0') + ';background:' + (on ? '#f6f0db' : '#fff') + ';color:' + (on ? '#7a5a12' : '#3a414a') + ';',
  tab: (on) => (on == null ? '' : '--lit:' + (on ? 1 : 0) + ';') + "font-family:'Source Sans 3',sans-serif;font-size:11px;font-weight:700;padding:4px 10px;border-radius:7px 7px 0 0;cursor:pointer;border:1px solid " + (on ? '#15212e' : '#d7dbe0') + ';border-bottom:none;background:' + (on ? '#15212e' : '#fff') + ';color:' + (on ? '#f0c860' : '#525a63') + ';',
};

// A typed number box (docs/CONVENTIONS.md, "Typed number fields"): its text is never rewritten while it is typed. Its text
// has an ASCII minus: an <input type=number> shows nothing at all for "−1.0" written with the true minus sign.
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
  static TEX = { weight: 'F_{\\text{G}}', normal: 'F_{\\text{N}}', kinetic: 'f_{\\text{k}}', static: 'f_{\\text{s}}' };
  // A note with its symbols typeset, for the panel: plain text split into pieces, each { t } (text) or { tex } (KaTeX):
  // F_N, F_G, f_k, E_th, U_g, K_rot, v_x and the like, μk and μs, v⊥². A label subscript (N, G, k, s, th, rot) is upright,
  // a variable's (the g of U_g, the x of v_x) italic, as everywhere else in the panel.
  static SYM = /μ([ks])(?![A-Za-z])|v⊥(²?)|\b([A-Za-z])_([A-Za-z0-9]+)/g;
  static segs(text) { const out = [], T = String(text || ''); let k = 0, m; Panel.SYM.lastIndex = 0;
    const put = (t, tex) => { if (tex) out.push({ tex, isTex: true, isText: false, t: '' }); else if (t) out.push({ t, isTex: false, isText: true, tex: '' }); };
    while ((m = Panel.SYM.exec(T))) { put(T.slice(k, m.index)); k = m.index + m[0].length;
      if (m[1]) put('', '\\mu_{\\text{' + m[1] + '}}'); else if (m[0][0] === 'v' && m[0][1] === '⊥') put('', 'v_{\\perp}' + (m[2] ? '^2' : ''));
      else put('', m[3] + '_{' + (Renderer.upright(m[4]) ? '\\text{' + m[4] + '}' : m[4]) + '}'); }
    put(T.slice(k)); return out; }
  // the same for a hover title, which cannot typeset: the subscripts Unicode has (μₖ, Eₜₕ, fₖ, Kᵣₒₜ, v₀); F_N, F_G and U_g are
  // written in words where they appear in a title
  static plain(text) { return String(text || '').replace(/μk(?![A-Za-z])/g, 'μₖ').replace(/μs(?![A-Za-z])/g, 'μₛ').replace(/E_th/g, 'Eₜₕ').replace(/f_k/g, 'fₖ').replace(/f_s/g, 'fₛ')
    .replace(/K_rot/g, 'Kᵣₒₜ').replace(/K_tr/g, 'Kₜᵣ').replace(/v_x/g, 'vₓ').replace(/v_0/g, 'v₀')
    .replace(/F_N/g, 'the normal force').replace(/F_G/g, 'the force of gravity').replace(/U_g/g, 'the potential energy'); }
  constructor(app) { this.app = app; }
  get sim() { return this.app.sim; }
  get ui() { return this.app.state; }
  all() { return { ...this.header(), ...this.tracks(), ...this.settings(), ...this.energy(), ...this.results(), ...this.canvas(), ...this.history(), ...this.landing(), ...this.share(), ...this.info(), ...this.bugForm(), stop: (e) => e.stopPropagation() }; }

  header() { const app = this.app, st = this.ui, s = this.sim;
    const row = (a) => "display:flex;align-items:center;gap:8px;width:100%;font-family:'Source Sans 3',sans-serif;font-size:12.5px;font-weight:600;color:#dbe6ef;background:" + (a ? 'rgba(191,138,30,0.36)' : 'transparent') + ';border:none;border-radius:7px;padding:8px 9px;cursor:pointer;text-align:left;';
    const side = (a) => "display:flex;align-items:center;gap:9px;width:100%;font-family:'Source Sans 3',sans-serif;font-size:13px;font-weight:600;color:#dbe6ef;background:" + (a ? 'rgba(191,138,30,0.36)' : 'rgba(255,255,255,0.05)') + ';border:1px solid ' + (a ? 'rgba(224,184,90,0.6)' : 'rgba(255,255,255,0.08)') + ';border-radius:8px;padding:9px 11px;cursor:pointer;text-align:left;';
    const dot = (a) => (a ? 'display:inline-block;width:7px;height:7px;border-radius:50%;background:#e0b85a;flex:none;' : 'display:inline-block;width:7px;height:7px;flex:none;');
    const mk = (icon, label, onClick, active) => ({ icon, label, onClick, rowStyle: row(active), sideStyle: side(active), dotStyle: dot(active) });
    const info = mk('ⓘ', 'Info', () => app.setState((x) => ({ showInfo: !x.showInfo, menuOpen: false })), !!st.showInfo), bug = mk('🐞', 'Submit bug', () => app.setState({ showBug: true, menuOpen: false, bugText: '', bugEmail: '', bugResult: '', bugSending: false }));
    const R = s.task && s.task.rules;
    // (a task keeps the student in the task: no other sims, no share link; the open bench is a new tab, and Reset the task goes back to its set-up)
    const menuItems = R ? [...(R.hides('info') ? [] : [info]), mk('↺', 'Reset the task', () => { s.resetTask(); app.setState({ menuOpen: false }); app.refresh(); }),
      mk('↗', 'Open the full bench (ungraded)', () => { try { window.open(location.origin + location.pathname, '_blank', 'noopener'); } catch (e) {} app.setState({ menuOpen: false }); }), bug]
      : [mk('←', 'All sims', () => { try { window.open('../', '_blank', 'noopener'); } catch (e) {} }), info,
      mk('↗', 'Share link', () => app.setState({ showShare: true, menuOpen: false, shareCopied: false, shareHide: s.hidden })), bug];
    return { big: app.big, menuItems, ...((all) => ({
      // (staged controls, 67-stage.js: a page that opened the bench with only what it needs still has everything one press away)
      showStageBtn: s.stage > 0, stagePressed: all ? 'true' : 'false', stageTitle: all ? 'Back to the controls this page needs' : 'Show every control of the bench', onToggleStage: app.run(() => { s.setAll(!all); app.setState({ tracksOpen: false }); }),
      stageBtnStyle: "display:flex;align-items:center;justify-content:center;font-family:'Source Sans 3',sans-serif;font-size:11.5px;font-weight:600;padding:6px 10px;border-radius:8px;cursor:pointer;white-space:nowrap;border:1px solid " + (all ? 'rgba(240,200,96,0.8)' : 'rgba(255,255,255,0.22)') + ';background:' + (all ? 'rgba(191,138,30,0.45)' : 'transparent') + ';color:' + (all ? '#fff3cf' : '#cfe0f2') + ';' }))(s.allControls), showHideBtn: !(R && R.hides('energies')), menuOpen: !!st.menuOpen, onToggleMenu: () => app.setState((x) => ({ menuOpen: !x.menuOpen })), onCloseMenu: () => app.setState({ menuOpen: false }),
      menuBtnStyle: 'display:flex;align-items:center;justify-content:center;width:32px;height:30px;font-size:16px;border-radius:8px;cursor:pointer;border:1px solid ' + (st.menuOpen ? 'rgba(224,184,90,0.7)' : 'rgba(255,255,255,0.28)') + ';background:' + (st.menuOpen ? 'rgba(191,138,30,0.32)' : 'rgba(255,255,255,0.08)') + ';color:#cfe0f2;',
      hideLabel: s.hidden ? 'Show energies' : 'Hide energies', hideTitle: s.hidden ? 'Show the energies, the energy line and the energy graphs' : 'Hide the energies, so students work them out first', onToggleHide: app.run(() => s.hide(!s.hidden)) }; }

  // the first sentence of a note (the whole of it goes in the hover title)
  static first(t) { const i = t.search(/[.:](\s|$)/); return i > 0 && i < t.length - 1 ? t.slice(0, i + 1) : t; }
  tracks() { const app = this.app, s = this.sim, R = s.task && s.task.rules, pick = !R && s.has('tracks'), open = !!this.ui.tracksOpen && pick, canRider = s.can('rider') && s.gives('riders', 'rider'), P = s.preset;
    const fixed = (st) => st.replace('cursor:pointer', 'cursor:default');
    const trackItems = R ? [] : Object.entries(PRESETS).map(([k, Q]) => ({ label: Q.name, icon: Q.icon, style: UI.pick(k === s.key && !s.custom), onClick: () => { s.choose(k); app.setState({ tracksOpen: false }); app.refresh(); } }));
    // (a setting the task fixes shows only as it is, and does nothing when clicked)
    // (the crate is offered on the Ramp, where it belongs; elsewhere only if it is already the rider)
    const riderChips = Sim.RIDERS.filter(([k]) => (canRider && (k !== 'crate' || s.ramp)) || s.rider === k).map(([k, chip, name, title]) => (canRider ? { label: chip, title: name + ': ' + title, style: UI.chip(s.rider === k), onClick: app.run(() => s.setRider(k)) }
      : { label: chip, title: name + (R ? ' (fixed for this task): ' : ': ') + title, style: fixed(UI.chip(true)), onClick: () => {} }));
    const loopChips = s.loopMode && s.can('loop') && s.gives('spline', 'loop') ? Sim.LOOPS.map(([k, label, title]) => ({ label: k === 'circle' ? 'Perfect circle' : 'Spline loop', title: label + ': ' + title, style: UI.chip(s.loopMode === k), onClick: app.run(() => s.setLoopMode(k)) })) : [];
    // (in a task the page around the bench says what to do: the preset's note, which may hold the answer, is not shown)
    const full = R ? 'A task: the page around this bench checks your work.' : s.custom ? 'Your own track, reshaped from ' + P.name + '.' : s.changed ? 'Changed from the way this track opens, so its note may no longer be true.' : s.hidden ? 'The energies are hidden: predict first. The note comes back with them.' : P.note;
    const hints = [s.loopMode === 'circle' ? (s.can('radius') && s.gives('radius', 'radius') ? 'Perfect circle: set r' + (s.can('loop') && s.gives('spline', 'loop') ? ', or choose Spline loop to reshape it' : '') : '') : s.ramp ? (s.can('angle') ? 'A straight ramp: set its angle θ' : '') : s.can('shape') ? 'Drag the white points to reshape · double-click the track to add a point, a point to remove it' : '',
      s.can('start') ? 'drag the ' + s.who + ' to set the start' : '', s.can('zero') ? 'drag the U_g = 0 tag to move the zero' : ''].filter(Boolean);
    const note = R ? full : Panel.first(full), hint = hints.length ? hints.join(' · ').replace(/^./, (c) => c.toUpperCase()) : ['mass', 'speed', 'radius', 'angle', 'friction', 'zero'].some((k) => s.can(k)) ? 'Change what has a box in the panel; the rest is fixed for this task' : 'Run it and watch: the set-up is fixed for this task';
    return { trackItems, tracksOpen: open, trackIcon: P.icon, trackName: P.name + (s.custom ? ' (reshaped)' : ''), trackPick: pick, onToggleTracks: () => { if (pick) app.setState((x) => ({ tracksOpen: !x.tracksOpen, menuOpen: false })); }, onCloseTracks: () => app.setState({ tracksOpen: false }),
      trackBtnStyle: "display:flex;align-items:center;gap:9px;width:100%;font-family:'Source Sans 3',sans-serif;font-size:13px;font-weight:700;padding:6px 11px;border-radius:9px;cursor:" + (!pick ? 'default' : 'pointer') + ';text-align:left;border:1px solid ' + (open ? '#bf8a1e' : '#d3d8dd') + ';background:' + (open ? '#f6f0db' : '#fff') + ';color:#3a414a;box-shadow:0 1px 2px rgba(0,0,0,0.05);',
      riderChips, hasLoopChips: loopChips.length > 0, loopChips, trackNote: note, trackNoteSegs: Panel.segs(note), trackNoteFull: Panel.plain(full), isCustom: s.custom && !R, onRestore: app.run(() => s.choose(s.key)),
      editHint: hint, editHintSegs: Panel.segs(hint), editHintTitle: Panel.plain(hint) }; }

  // a value to the slider's step, unless it is finer than that (a set-up's 2.5 kg is not shown as 3 kg)
  static show(v, dec) { return Math.abs(Math.round(v * Math.pow(10, dec)) / Math.pow(10, dec) - v) < 1e-9 ? Fmt.fix(v, dec) : Fmt.fix(v, Math.min(3, dec + 2)).replace(/0+$/, ''); }
  settings() { const app = this.app, s = this.sim, st = this.ui, d = st.draft;
    const field = (p, v, onSet, extra) => { const dec = p.step >= 1 ? 0 : p.step >= 0.1 ? 1 : 2;
      return { key: p.key, label: p.label, aria: p.key === 'y0' ? 'Height of the zero of potential energy, in meters' : p.key === 'mu' ? 'Coefficient of kinetic friction' : A11y.name(p.label, p.unit), tex: p.sym, unit: p.unit, min: p.min, max: p.max, step: p.step, value: String(v), text: d && d.key === p.key ? d.text : Panel.show(v, dec).replace(Fmt.MINUS, '-'), isInput: extra !== false, isFixed: extra === false, fixedText: Panel.show(v, dec),
        onSlide: (e) => { onSet(e.target.value); app.refresh(); }, ...typedBox(app, p, 'draft', (text) => ({ key: p.key, text }), onSet), ...extra }; };
    const b = s.track.bounds, hp = { key: 'h0', label: 'Start height', sym: 'y_{\\text{start}}', unit: 'm', min: Math.floor(b.y0 * 10) / 10, max: Math.ceil(b.y1 * 10) / 10, step: 0.1 };
    // (a setting the task fixes is a plain value: `false` as the last argument)
    const fields = [field(Sim.P.m, s.vals.m, (v) => s.set('m', v), s.can('mass') && s.gives('mass', 'mass') && undefined), field(hp, Math.round(s.h0 * 100) / 100, (v) => s.setHeight(v), s.can('start') && undefined),
      field(Sim.P.v0, s.vals.v0, (v) => s.set('v0', v), s.can('speed') && undefined), field(Sim.P.y0, s.vals.y0, (v) => s.set('y0', v), s.can('zero') && undefined)];
    if (s.loopMode === 'circle') fields.splice(1, 0, field(Sim.P.r, s.vals.r, (v) => s.set('r', v), s.can('radius') && s.gives('radius', 'radius') && undefined));
    if (s.ramp) fields.splice(1, 0, field(Sim.P.th, s.vals.th, (v) => s.set('th', v), s.can('angle') && undefined));
    if (s.friction && !s.rolling) fields.push(field(Sim.P.mu, s.vals.mu, (v) => s.set('mu', v), s.can('friction') && undefined));
    // a ball rolling without slipping: friction grips but does no work (the contact point does not slide), so there is nothing to switch
    const hasFriction = s.gives('friction', 'friction') || s.friction;
    if (s.rolling) return { fields, hasFriction: s.has('riders'), frictionLabel: 'Rolls without slipping', frictionStyle: UI.chip().replace('cursor:pointer', 'cursor:default').replace('#d7dbe0', '#e4e7ea') + 'color:#66707a;', frictionNote: 'static friction does no work',
      frictionTitle: 'Static friction at the contact makes it turn, but the contact point is not sliding, so it does no work: its kinetic energy (both kinds) plus its potential energy stays the same. (Kinetic friction is for something that slides: try the ice cube.)', onFriction: () => {} };
    if (!s.can('friction')) return { fields, hasFriction, frictionLabel: s.friction ? 'Friction on' : 'Friction off', frictionStyle: UI.chip(s.friction).replace('cursor:pointer', 'cursor:default'), frictionNote: s.friction ? 'turns mechanical energy into thermal' : '',
      frictionTitle: 'Fixed for this task', onFriction: () => {} };
    return { fields, hasFriction, frictionLabel: s.friction ? '✓ Friction on' : 'Friction off', frictionStyle: UI.chip(s.friction), frictionNote: s.friction ? 'turns mechanical energy into thermal' : '',
      frictionTitle: s.friction ? 'Turn friction off: no energy is lost' : 'Turn kinetic friction on: it turns mechanical energy into thermal energy', onFriction: app.run(() => s.setFriction(!s.friction)) }; }

  // landings: lose energy (the default, physical) or keep it (unphysical: the warning is red)
  landing() { const app = this.app, s = this.sim, soft = s.softLanding, free = s.can('landing');
    return { hasLanding: s.gives('landing', 'landing') || soft, landFixed: !free, landLabel: soft ? '⚠ Landings keep energy' : 'Landings lose energy', landStyle: UI.chip().replace('cursor:pointer', free ? 'cursor:pointer' : 'cursor:default') + (soft ? 'border-color:#c23b3b;background:#fdecec;color:#b02a2a;' : ''),
      landNote: soft ? 'unphysical: a real landing jolt always takes energy' : '½ m v⊥² goes to E_th', landNoteSegs: Panel.segs(soft ? 'unphysical: a real landing jolt always takes energy' : '½ m v⊥² goes to E_th'), landNoteStyle: (soft ? '' : 'display:none;') + 'font-size:10.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;' + (soft ? 'color:#c23b3b;font-weight:700;' : 'color:#66707a;'),
      landTitle: soft ? 'Now: on landing its whole speed is turned along the track and nothing is lost. Unphysical. Click for real landings, where the part of v into the track is stopped and ½ m v⊥² becomes thermal energy.' : 'Now: a landing stops the part of the velocity into the track, and ½ m v⊥² becomes thermal energy (it does not bounce). Click to compare with landings that lose nothing (unphysical).',
      onLanding: free ? app.run(() => s.setSoftLanding(!soft)) : () => {} }; }

  // ---- now: the energies (U_g from the zero line) beside the height, speed and forces, in one grid ----
  energy() { const s = this.sim, n = s.ride.now(), e = s.energy(n), E0 = s.E0, hid = s.hidden, mg = n.m * G, roll = s.rolling, fc = s.hasLook('forces'), th = (s.friction && !roll) || e.th > 0.05, H = '•••', blank = { tex: '', col: '#23262b', val: '', what: '' };
    const en = roll ? [{ tex: 'K_{\\text{tr}}', col: '#2b74b8', val: hid ? H : Fmt.J(e.K), what: 'translational kinetic energy, ½ m v²' }, { tex: 'K_{\\text{rot}}', col: '#7a52c7', val: hid ? H : Fmt.J(e.Kr), what: 'rotational kinetic energy, ½ I ω² = ' + (s.rider === 'ball' ? '2/5' : '2/3') + ' of ½ m v² while it rolls' },
        { tex: 'U_g', col: '#388025', val: hid ? H : Fmt.J(e.U), what: 'gravitational potential energy, m g h, from the zero line' }, ...(th ? [{ tex: 'E_{\\text{th}}', col: '#b1591c', val: hid ? H : Fmt.J(e.th), what: 'thermal energy from landing jolts' }] : []),
        { tex: 'E', col: '#23262b', val: hid ? H : Fmt.J(e.E), what: 'the total: both kinds of kinetic energy, the potential energy' + (th ? ' and the thermal energy' : '') }]
      : [{ tex: 'K', col: '#2b74b8', val: hid ? H : Fmt.J(e.K), what: 'kinetic energy, ½ m v²' }, { tex: 'U_g', col: '#388025', val: hid ? H : Fmt.J(e.U), what: 'gravitational potential energy, m g h, from the zero line' },
      th ? { tex: 'E_{\\text{th}}', col: '#b1591c', val: hid ? H : Fmt.J(e.th), what: 'thermal energy made by friction (and landing jolts)' } : s.has('friction') ? blank : null,
      { tex: 'E', col: '#23262b', val: hid ? H : Fmt.J(e.E), what: 'the total: kinetic plus potential energy' + (th ? ' plus thermal energy' : '') }].filter(Boolean);
    const R = s.task && s.task.rules, noV = !!(R && R.hides('speed')), noN = !!(R && R.hides('normal')), noH = !!(R && R.hides('height'));
    const mo = [{ tex: 'h', col: '#3a414a', val: noH ? H : Fmt.m(n.p.y - s.vals.y0), what: noH ? 'height above the zero of potential energy (hidden for this task)' : 'height above the zero of potential energy (negative below it)' }, { tex: 'v', col: '#3a414a', val: noV ? H : Fmt.vel(n.speed), what: noV ? 'speed (hidden for this task)' : 'speed' },
      noN ? { tex: 'F_{\\text{N}}', col: '#2b74b8', val: H, what: 'the normal force (hidden for this task)' } : n.mode !== 'air' ? { tex: 'F_{\\text{N}}', col: '#2b74b8', val: Fmt.N(n.n), what: n.n < -1e-6 ? 'the normal force: negative, the rail pulls the car toward it' : 'the normal force: ' + (n.n < mg * 0.995 ? 'less than the force of gravity' : n.n > mg * 1.005 ? 'more than the force of gravity' : 'about the same as the force of gravity') } : { tex: 'F_{\\text{N}}', col: '#2b74b8', val: '0 (in the air)', what: 'in the air, nothing pushes on it' },
      { tex: 'F_{\\text{G}}', col: '#c23b3b', val: Fmt.N(mg), what: 'the force of gravity, m g' }].slice(0, fc ? 4 : 2);
    const nowCells = []; for (let i = 0; i < Math.max(en.length, mo.length); i++) nowCells.push(en[i] || blank, mo[i] || blank);
    const same = Math.abs(e.E - E0) <= Math.max(0.05, 1e-5 * Math.abs(E0));
    return { nowCells, energyNote: hid ? 'Energies hidden: work out the kinetic, potential and total energy at the start and here, then press Show energies.' : same ? 'E is the same as at the start (' + Fmt.J(E0) + '): energy is conserved' : 'E is not the same as at the start (' + Fmt.J(E0) + ')',
      energyShort: hid ? 'energies hidden' : same ? '✓ E conserved' : 'E changed', energyNoteColor: hid ? '#66707a' : same ? '#2a804d' : '#b0413e' }; }

  // ---- what energy predicts: the speed from the drop, n round a perfect-circle loop, and the track ahead ----
  results() { const s = this.sim, n = s.ride.now(), out = []; if (s.task && s.task.rules.hides('results')) return { resultRows: [], aheadLines: [] };
    const clean = !s.friction && s.ride.rec.every((r) => r.th < 0.05) && n.mode === 'track';
    const b = s.beta, bt = s.rider === 'ball' ? '2/5' : '2/3', roll = s.rolling;
    if (clean && !s.hidden) { const v = Math.sqrt(Math.max(0, s.vals.v0 * s.vals.v0 + 2 * G * (s.h0 - n.p.y) / (1 + b)));
      out.push(roll ? { tex: 'v = \\sqrt{v_0^2 + \\dfrac{2 g\\,\\Delta y}{1 + ' + bt + '}}', val: Fmt.vel(v), what: 'the speed energy predicts from the drop: rolling, ½ m v² (1 + β) with β = I/(m r²) = ' + bt + ' for a ' + (s.rider === 'ball' ? 'solid' : 'hollow') + ' ball. Mass and radius cancel; an ice cube would have √(v₀² + 2 g Δy)', mark: Math.abs(v - n.speed) < 2e-3 * Math.max(1, v) ? '✓' : '' }
        : { tex: 'v = \\sqrt{v_0^2 + 2 g\\,\\Delta y}', val: Fmt.vel(v), what: 'the speed energy predicts from the drop since the start (no friction)', mark: Math.abs(v - n.speed) < 2e-3 * Math.max(1, v) ? '✓' : '' }); }
    // a perfect-circle loop: F_N at its bottom and top, from energy and the circle, beside what the ride itself gave as it passed
    if (s.loopMode === 'circle' && !s.friction && !s.hidden && s.hasLook('forces')) { const L = s.track.loop, r = L.r, v0 = s.vals.v0, seen = s.ride.seen || {}, m = n.m;
      const vb2 = v0 * v0 + 2 * G * (s.h0 - L.bottom) / (1 + b), vt2 = v0 * v0 + 2 * G * (s.h0 - L.y) / (1 + b), nb = m * (vb2 / r + G), nt = m * (vt2 / r - G);
      const check = (k, pred) => { const got = seen[k]; return !got ? '' : Math.abs(got.n - pred) <= 1e-3 * Math.max(1, Math.abs(pred)) ? '✓ = the ride' : '≠ the ride (' + Fmt.N(got.n) + ')'; };
      out.push({ tex: 'F_{\\text{N, bottom}} = m(v_{\\text{b}}^2/r + g)', val: Fmt.N(nb), what: 'just inside the circle at the bottom, with the speed there from energy (no friction); ✓ once the ride has passed and agrees', mark: check('bottom', nb) });
      if (vt2 < 0) out.push({ tex: 'F_{\\text{N, top}}', val: 'never gets there', what: 'it has too little energy to reach the top', mark: '' });
      else out.push({ tex: 'F_{\\text{N, top}} = m(v_{\\text{t}}^2/r - g)', val: Fmt.N(nt), what: 'at the top of the circle, with the speed there from energy (no friction)' + (nt < 0 && s.rider !== 'car' ? ': negative, so the ' + s.who + ' leaves the track before the top' : nt < 0 ? ': negative, so the rail pulls the car up' : ''),
        mark: nt < 0 && s.rider !== 'car' ? 'so it leaves first' : check('top', nt) }); }
    // the Ramp: the hand formula at the end of the straight, beside what the ride gave as it passed; friction holding it at the start
    const RP = s.ramp, F = RP && RP.fromStart(s.s0), lines = [];
    if (RP && F && F.d > 0 && !s.hidden && !roll) { const mu = s.friction ? s.vals.mu : 0, v0 = s.vals.v0, m = s.vals.m, seen = (s.ride.seen || {}).marker, v2 = v0 * v0 + 2 * G * (F.h - mu * F.dx), hold = v0 === 0 && mu > 0 && Math.tan(RP.rad) <= mu;
      const same = (a, b) => Math.abs(a - b) <= 1e-3 * Math.max(1, Math.abs(b));
      if (hold) lines.push({ t: 'Friction holds the ' + s.who + ': tan θ = ' + Fmt.num(Math.tan(RP.rad), 3) + ' is not more than μk = ' + Fmt.num(mu, 2) + ', so it never starts to slide.', full: 'Along the slope gravity pulls with m g sin θ; friction can hold up to μ m g cos θ (here static friction is taken equal to kinetic). It slides only if m g sin θ > μ m g cos θ, that is tan θ > μ.' });
      else { out.push({ tex: mu > 0 ? 'v_{\\text{end}} = \\sqrt{' + (v0 > 0 ? 'v_0^2 + ' : '') + '2 g\\,(h - \\mu_{\\text{k}}\\,\\Delta x)}' : 'v_{\\text{end}} = \\sqrt{' + (v0 > 0 ? 'v_0^2 + ' : '') + '2 g\\,h}', val: v2 > 0 ? Fmt.vel(Math.sqrt(v2)) : 'never gets there',
          what: 'the speed at the end of the ramp from energy: h = ' + Fmt.m(F.h) + ' (the drop) and Δx = ' + Fmt.m(F.dx) + ' (the run) from the start to the marker; ✓ once the ride has passed and agrees', mark: seen && v2 > 0 ? (same(seen.v, Math.sqrt(v2)) ? '✓ = the ride' : '≠ the ride (' + Fmt.vel(seen.v) + ')') : '' });
        if (mu > 0 && v2 > 0) out.push({ tex: 'E_{\\text{th}} = \\mu_{\\text{k}}\\, m g\\,\\Delta x', val: Fmt.J(mu * m * G * F.dx), what: Panel.plain('the thermal energy friction makes on the straight: f_k = μk m g cos θ, times ' + Fmt.m(F.d) + ' along the slope (= μk m g Δx)'), mark: seen ? (same(seen.th, mu * m * G * F.dx) ? '✓ = the ride' : '≠ the ride') : '' }); } }
    const A = s.ahead(), who = s.who;
    if (A && !s.hidden) { if (A.turn) lines.push({ t: 'Energy line at ' + Fmt.m(A.yE) + ': it turns back there.', full: 'The energy line is at ' + Fmt.m(A.yE) + ': the track ahead rises to meet it, so K reaches zero there and the ' + who + ' turns back.' });
      else lines.push({ t: 'Energy line at ' + Fmt.m(A.yE) + ': it gets over.', full: 'The energy line is at ' + Fmt.m(A.yE) + ', above everything ahead' + (A.top ? ' (the highest hilltop is ' + Fmt.m(A.top.y) + ')' : '') + ': it has the energy to get over.' }); }
    const hm = s.track.hminFor(b), L = s.track.loop, free = s.rider !== 'car', fx = hm && hm.exact ? Fmt.num(hm.f, roll && s.rider === 'hollow' ? 2 : 1) : '';
    if (hm && hm.exact) { if (free && !s.hidden) lines.push({ t: 'Lowest start (from rest, no friction): ' + fx + ' r above the bottom = ' + Fmt.m(hm.h) + (s.h0 >= hm.h - 1e-9 ? ' ✓' : ': this start is lower, so it leaves near the top') + '.',
      full: 'To stay on around the loop the ' + who + ' needs v² ≥ g r at the top. From rest with no friction that means starting at least ' + fx + ' r above the bottom: ' + Fmt.m(L.bottom) + ' + ' + fx + ' × ' + Fmt.m(L.r) + ' = ' + Fmt.m(hm.h) + '.' + (roll ? ' Rolling, it needs (1 + β) × ½ m v² of kinetic energy at the top, not ½ m v²: 2 r + (1 + ' + bt + ') r/2 instead of the sliding 2.5 r.' : '') }); }
    else if (hm && free && !s.hidden && s.h0 + s.vals.v0 * s.vals.v0 / (2 * G) > hm.y) lines.push({ t: 'Lowest start that keeps the ' + who + ' on (from rest, no friction): ' + Fmt.m(hm.h) + (s.h0 >= hm.h ? ' ✓' : ': this start is lower, so it leaves') + '.', full: 'Lowest start, from rest with no friction, that keeps the normal force from going negative anywhere on the track.' });
    if (L && !L.exact && free) lines.push({ t: 'For a circle, ' + Fmt.num(2 + (1 + b) / 2, s.rider === 'hollow' ? 2 : 1) + ' r above the bottom would be ' + Fmt.m(L.bottom + (2 + (1 + b) / 2) * L.r) + ': this loop is not quite a circle.', full: 'The loop: top at ' + Fmt.m(L.y) + ', radius there r = ' + Fmt.m(L.r) + '. For a circle of radius r the rule is “start 2.5 r above the bottom” = ' + Fmt.m(L.bottom + 2.5 * L.r) + '; this spline loop is not quite a circle, so the exact lowest start differs.' });
    // (the line comes and goes at every turning point: its place is kept, so the panel's height never changes with the ride)
    else if (!s.hidden) lines.push({ t: '\u00a0', full: '' });
    for (const l of lines) { l.segs = Panel.segs(l.t); l.full = Panel.plain(l.full); }
    return { resultRows: out, aheadLines: lines }; }

  // the picture in words, for a screen reader (07-a11y.js): the set-up, only as far as the panel itself shows it
  scene() { const s = this.sim, t = this.tracks(), f = this.settings();
    return A11y.words('The track “' + t.trackName + '”, with ' + (Sim.RIDERS.find((r) => r[0] === s.rider) || [0, 0, 'a rider'])[2].replace(/^./, (c) => c.toLowerCase()).replace(/^([aeiou])?/, (c) => (c ? 'an ' : 'a ') + c) + ' on it. ' + A11y.list(f.fields.map((x) => (x.key === 'y0' ? { ...x, label: 'Zero of potential energy at' } : x))) + '. ' + f.frictionLabel + '. ' + (s.hidden ? 'The energies are hidden.' : 'The energies and the speed at this moment are in the panel.')); }

  // a stepper that keeps going while held (72-hold.js): the press itself steps (Component.holdDown), so a pointer's click
  // after it does nothing; a click with no pointer press (detail 0: the keyboard, a script) steps once
  static held(app, fn) { return (e) => { if (e && e.detail > 0 && app.hold) return; fn(); app.refresh(); }; }
  canvas() { const app = this.app, s = this.sim, sp = s.speed, R = s.task && s.task.rules, HOLD = 'touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;';
    return { setCanvas: app.setCanvas, setGraphCanvas: app.setGraphCanvas, showClock: !(R && R.hides('clock')), showGraphBar: !(R && R.hides('graphs')),
      clockBtns: R && R.hides('clock') ? [] : [{ label: s.playing ? '❚❚ Pause' : '▶ Run', title: s.playing ? 'Stop the clock (Space)' : 'Start the clock (Space)', style: UI.tool(s.playing) + 'width:78px;box-sizing:border-box;justify-content:center;', hold: '', onClick: app.run(() => s.toggle()) },
        { label: '↺', title: 'Reset: back to the start', style: UI.tool(), hold: '', onClick: app.run(() => s.reset()) }, s.has('step') && { label: '⏭', title: 'Step on 1/30 s (hold to keep stepping; → and ← jump between events)', style: UI.tool() + HOLD, hold: 'step', onClick: Panel.held(app, () => s.step()) },
        s.has('slow') && { label: sp === 1 ? '1×' : sp === 0.5 ? '½×' : '¼×', title: 'Speed: full, half or quarter (slow motion)', style: UI.tool(sp < 1), hold: '', onClick: app.run(() => { const k = Sim.SPEEDS.indexOf(sp); s.speed = Sim.SPEEDS[(k + 2) % 3]; s.bump(); }) }].filter(Boolean),
      graphAria: s.graph === 'off' ? 'No graph' : 'A graph of ' + (Sim.GRAPHS.find((g) => g[0] === s.graph) || [0, 'energy'])[1].toLowerCase() + '. The numbers at this moment are in the panel; the event buttons step through the run.', timeStr: 't = ' + Fmt.time(s.time),
      showChips: Sim.SHOW.filter(([k]) => s.hasLook(k) && !(R && R.hides(Sim.LOOK[k] || k))).map(([k, label, title]) => ({ label, title, style: UI.chip(s.show[k]).replace('padding:3px 8px', 'padding:3px 5px'), onClick: app.run(() => s.toggleShow(k)) })),
      graphTabs: Sim.GRAPHS.filter(([k]) => s.hasGraph(k)).map(([k, label]) => ({ label, style: UI.tab(s.graph === k), onClick: app.run(() => s.setGraph(k)) })), graphOn: s.graph !== 'off', graphBoxStyle: 'background:#0f1722;border-radius:0 0 10px 10px;overflow:hidden;' + (s.graph === 'off' ? 'display:none;' : ''),
      graphHint: s.graph === 'x' ? 'The green band is the potential energy the track itself gives at each x. Where the dashed mechanical-energy line meets it, K = 0: the turning points.' : s.graph === 'off' ? 'No graph' : 'Drag along the graph to go back to any moment of the run.' }; }

  // ---- the history: step from one noteworthy moment of the run to the next (← →); the canvas shows what happened there and why ----
  history() { const app = this.app, s = this.sim, E = s.events, at = s.evIndex, last = s.evLast, cur = at >= 0 ? at : last, D = cur >= 0 ? s.describe(cur) : null;
    const btn = (on) => 'font-size:11px;font-weight:700;height:22px;min-width:24px;padding:0 6px;margin-bottom:3px;border-radius:6px;cursor:' + (on ? 'pointer' : 'default') + ';border:1px solid #d7dbe0;background:#fff;color:' + (on ? '#3a414a' : '#c3c8ce') + ';touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;';
    const canPrev = E.some((e) => e.t < s.time - 1e-7), canNext = !s.ride.done || E.some((e) => e.t > s.time + 1e-7);
    return { showEvents: !(s.task && s.task.rules.hides('events')), evPrevStyle: btn(canPrev), evNextStyle: btn(canNext), onPrevEvent: Panel.held(app, () => s.prevEvent()), onNextEvent: Panel.held(app, () => s.nextEvent()),
      evLabel: D ? (at >= 0 ? 'Event ' + (at + 1) + ' of ' + E.length + ': ' : 'After ' + (cur + 1) + ': ') + D.short : 'Events',
      evTitle: D ? Panel.plain((cur + 1) + '. ' + D.title + ': ' + D.why) : 'Step through the run’s noteworthy moments',
      evLabelStyle: "font-family:'Source Sans 3',sans-serif;font-size:11px;font-weight:700;margin-bottom:3px;padding:0 4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;width:164px;flex:none;box-sizing:border-box;text-align:center;cursor:help;color:" + (at >= 0 ? '#8a6310' : '#66707a') + ';' }; }

  share() { const app = this.app, st = this.ui;
    return { showShare: !!st.showShare, onCloseShare: () => app.setState({ showShare: false }), shareUrl: st.showShare ? Link.url(this.sim, st.shareHide) : '', onCopyShare: () => app.copyShare(), copyLabel: st.shareCopied ? 'Copied' : 'Copy',
      copyBtnStyle: "min-width:86px;flex:none;font-family:'Source Sans 3',sans-serif;font-size:12px;font-weight:700;padding:9px 15px;border-radius:8px;cursor:pointer;border:1px solid " + (st.shareCopied ? '#2f8f56' : 'rgba(224,184,90,0.5)') + ';background:' + (st.shareCopied ? '#2f8f56' : 'rgba(191,138,30,0.3)') + ';color:#fff;',
      shareHide: !!st.shareHide, onToggleShareHide: () => app.setState((x) => ({ shareHide: !x.shareHide, shareCopied: false })), selectAll: (e) => e.target.select() }; }

  info() { const app = this.app;
    return { showInfo: !!this.ui.showInfo, onCloseInfo: () => app.setState({ showInfo: false }), infoFormulas: [
      { expr: 'K = \\tfrac12 m v^2', desc: 'kinetic energy of something that slides (the ice cube, the coaster car)' },
      { expr: 'K = \\tfrac12 m v^2 + \\tfrac12 I\\omega^2 = (1+\\beta)\\,\\tfrac12 m v^2', desc: 'a ball rolling without slipping (ω = v/r, I = β m r²): β = 2/5 for a solid ball, 2/3 for a hollow one. Static friction makes it turn but does no work' },
      { expr: 'U_g = m g h', desc: 'gravitational potential energy, h measured from wherever you put the zero: only changes in it matter' },
      { expr: 'K_i + U_i = K_f + U_f', desc: 'conservation of mechanical energy, when only gravity does work (the normal force is always at right angles to the motion, so it does none)' },
      { expr: 'v = \\sqrt{v_0^2 + 2 g\\,\\Delta h}', desc: 'the speed after a drop Δh, whatever the shape of the track' },
      { expr: 'v = \\sqrt{v_0^2 + \\dfrac{2 g\\,\\Delta h}{1+\\beta}}', desc: 'rolling: slower, since part of the energy spins it; mass and radius cancel (a solid ball: √(10 g Δh/7) from rest)' },
      { expr: '\\Delta E_{\\text{th}} = f_{\\text{k}}\\, d', desc: 'friction turns mechanical energy into thermal energy; the total, mechanical plus thermal, stays the same' },
      { expr: 'F_{\\text{N}} = m\\left(g\\cos\\theta \\pm \\dfrac{v^2}{r}\\right)', desc: 'the normal force on a curve of radius r: less than m g cosθ over a crest (−), more in a dip (+)' },
      { expr: 'h \\ge 2.5\\,r', desc: 'something sliding from rest gets around a circular loop of radius r (without friction) only from at least 2.5 r above the bottom: then v² ≥ g r at the top' },
      { expr: 'h \\ge 2.7\\,r', desc: 'a solid ball rolling from rest needs 2.7 r (2 r + 7/10 r): its spin takes part of the energy (a hollow ball needs 2.83 r)' }].filter((x, i) => !this.sim.staged || Stage.INFO[i] <= this.sim.stage) }; }

  bugForm() { const app = this.app, st = this.ui, res = st.bugResult || '';
    return { showBug: !!st.showBug, onCloseBug: () => app.setState({ showBug: false }), stopBug: (e) => e.stopPropagation(), onBugText: (e) => app.setState({ bugText: e.target.value }), onBugEmail: (e) => app.setState({ bugEmail: e.target.value }),
      onSubmitBug: () => app.submitBug(), bugBtnLabel: st.bugSending ? 'Sending…' : 'Send report',
      bugBtnStyle: "flex:none;font-family:'Source Sans 3',sans-serif;font-size:12px;font-weight:700;padding:9px 15px;border-radius:8px;cursor:pointer;border:1px solid rgba(255,255,255,0.28);background:rgba(255,255,255,0.14);color:#fff;opacity:" + (st.bugSending ? '0.6' : '1') + ';',
      bugMsg: res.replace(/^(ok|err):/, ''), bugMsgColor: res.slice(0, 3) === 'ok:' ? '#7fd1a4' : '#f0a5a5' }; }
}

// ---- the address: ?track=<preset>&rider=&mass=&along=<start, m along the track>&speed=&zero=&friction=&points=x:y,x:y…&graph=&hide=1&values=0 (values=0: arrows, height and bars without their numbers)
// (full names, so a cache-buster like ?v=3 is never read; every value clamped to its slider). Also read, never written: height=<start height, m>.
// The same fields as a plain object (Link.fields) are the set-up format of task mode (66-task.js, README "Task mode"). ----
const Link = {
  // the bench as it is, as plain values: { track, rider, loop?, radius?, angle? (the Ramp's), mass, along, speed, zero, friction (μk, 0: off), landing?, points?, graph?, values?, hide? }
  // (`fine`: the start to a micrometre, not 1 cm, for a saved set-up that must put a graded start back where it was)
  fields(sim, hide, fine) { const r = (x, k) => Math.round(x * k) / k, o = { track: sim.key, rider: sim.rider };
    if (sim.loopMode) o.loop = sim.loopMode; if (sim.loopMode === 'circle') o.radius = sim.vals.r; if (sim.ramp) o.angle = sim.vals.th; o.mass = sim.vals.m; o.along = r(sim.s0, fine ? 1e6 : 100); o.speed = sim.vals.v0;
    o.zero = sim.vals.y0; o.friction = sim.friction ? sim.vals.mu : 0; if (sim.softLanding) o.landing = 'keep'; if (sim.custom) o.points = sim.track.pts.map((p) => ({ x: r(p.x, 100), y: r(p.y, 100) }));
    if (sim.graph !== 'time') o.graph = sim.graph; if (hide) o.hide = true; if (!sim.show.nums) o.values = false; return o; },
  // those fields as an address (?track=…), and back
  query(o) { const q = new URLSearchParams(), put = (k, v) => { if (v !== undefined && v !== null) q.set(k, String(v)); };
    put('track', o.track); put('rider', o.rider); put('loop', o.loop); put('radius', o.radius); put('angle', o.angle); put('mass', o.mass); put('along', o.along); put('height', o.height); put('speed', o.speed); put('zero', o.zero); put('friction', o.friction);
    if (o.landing === 'keep') q.set('landing', 'keep'); if (o.points != null) put('points', Array.isArray(o.points) ? o.points.map((p) => (p && p.x) + ':' + (p && p.y)).join(',') : o.points);
    put('graph', o.graph); if (o.hide === true || o.hide === 1 || o.hide === '1') q.set('hide', '1'); if (o.values === false || o.values === 0 || o.values === '0') q.set('values', '0'); return q; },
  url(sim, hide) { let base = ''; try { base = location.origin + location.pathname; } catch (e) {} return base + '?' + Link.query(Link.fields(sim, hide)).toString(); },
  apply(sim, search) { let q; try { q = search instanceof URLSearchParams ? search : new URLSearchParams(search == null ? location.search : search); } catch (e) { return false; } const has = (k) => q.get(k) != null && q.get(k) !== '';
    let any = false; if (has('track') && Object.prototype.hasOwnProperty.call(PRESETS, q.get('track'))) { sim.choose(q.get('track')); any = true; }
    if (has('points')) { const pts = q.get('points').split(',').map((s) => { const [x, y] = s.split(':').map(Number); return Track.clampPt({ x, y }); }); if (pts.every((p) => isFinite(p.x) && isFinite(p.y)) && sim.setPoints(pts)) any = true; }
    if (has('loop') && !has('points')) sim.setLoopMode(q.get('loop')); if (has('radius')) sim.set('r', q.get('radius')); if (has('angle') && sim.ramp) sim.set('th', q.get('angle'));
    if (has('rider')) sim.setRider(q.get('rider')); if (has('mass')) sim.set('m', q.get('mass')); if (has('speed')) sim.set('v0', q.get('speed')); if (has('zero')) sim.set('y0', q.get('zero'));
    if (has('friction')) { const f = Number(q.get('friction')); if (f > 0) { sim.set('mu', f); sim.setFriction(true); } else sim.setFriction(false); }
    if (q.get('landing') === 'keep') sim.setSoftLanding(true);
    if (has('along')) { const a = Number(q.get('along')); if (isFinite(a)) sim.setRelease(a); }
    if (has('height')) sim.setHeight(q.get('height'));
    if (has('graph')) sim.setGraph(q.get('graph')); if (q.get('hide') === '1') sim.hide(true); if (q.get('values') === '0') sim.show.nums = false; return any; },
};
