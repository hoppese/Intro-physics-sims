// =====================================================================
// ModePanel -- the page around the canvas for the three modes. In Rays the
// ray Panel (70-panel.js) draws everything, as it always has; this adds only
// the mode tabs, and in a task takes away what would let a student leave it
// and shows locked numbers as plain text. In Waves and Polarization it draws
// the toolbar, the right-hand panel and the canvas's buttons.
// =====================================================================
const MUI = {
  tab: (on) => "font-family:'Source Sans 3',sans-serif;font-size:12px;font-weight:700;padding:5px 11px;border-radius:7px;cursor:pointer;white-space:nowrap;border:1px solid " + (on ? 'rgba(224,184,90,0.85)' : 'rgba(255,255,255,0.2)') + ';background:' + (on ? 'rgba(191,138,30,0.42)' : 'rgba(255,255,255,0.06)') + ';color:' + (on ? '#fff3cf' : '#cfdbe6') + ';',
  chip: (on, dis) => "font-family:'Source Sans 3',sans-serif;font-size:11px;font-weight:600;padding:3px 8px;border-radius:999px;cursor:" + (dis ? 'default' : 'pointer') + ';white-space:nowrap;border:1px solid ' + (on ? '#bf8a1e' : '#d7dbe0') + ';background:' + (on ? '#f6f0db' : '#fff') + ';color:' + (on ? '#7a5a12' : '#525a63') + ';opacity:' + (dis ? '0.45' : '1') + ';',
  head: 'font-size:9.5px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#9aa2ab;',
  val: (hidden, peekable) => "font-family:'JetBrains Mono',monospace;font-size:11.5px;font-weight:600;color:" + (hidden ? '#9aa2ab' : '#8a6310') + ';text-align:right;white-space:nowrap;cursor:' + (hidden && peekable ? 'pointer' : 'help') + ';',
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

class ModePanel {
  constructor(app) { this.app = app; }
  get lab() { return this.app.lab; }
  // (the ray bench's card is exactly as it always was; in the new modes it may shrink to a phone's width)
  static CARD = 'width:918px;background:#fff;border:1px solid #dde1e5;border-radius:14px;overflow:hidden;position:relative;color:#23262b;';
  all(base) { const lab = this.lab, mode = lab.mode, out = { ...this.tabs(), cardStyle: ModePanel.CARD + (mode === 'rays' ? '' : 'max-width:100%;box-sizing:border-box;'), isRays: mode === 'rays', isMode: mode !== 'rays', isWaves: mode === 'waves', isPol: mode === 'pol', inTask: !!lab.task, notTask: !lab.task };
    if (mode === 'rays') return { ...out, ...this.rays(base) };
    const st = this.app.state, mv = mode === 'waves' ? this.waves() : this.pol(); return { ...out, ...this.common(), ...mv, hasZoom: mv.zoomBtns.length > 0, hasBox: mv.zoomBtns.length + mv.toolBtns.length > 0, hasFields: mv.mfields.length > 0 || mv.hasLens, shareUrl: st.showShare ? TaskLink.url(lab, st.shareHide) : '', shareText: 'This link opens this set-up exactly as it is now, in ' + MODES[mode].label + '.', shareHideText: 'Open with the values hidden, so students work them out first' }; }
  // the Info overlay's formulas, its optional calculus and its worked example, for the mode in use
  info() { const m = this.lab.mode; if (m === 'rays') return { infoRays: true, infoWaves: false, infoPol: false, shareText: 'This link opens the bench exactly as it is now: every element, where it sits, and what the View menu shows.', shareHideText: 'Open with the rays hidden, so students predict first' };
    if (m === 'waves') return { infoRays: false, infoWaves: true, infoPol: false, infoFormulas: [
      { expr: 'm\\lambda = d\\sin\\theta', desc: 'bright fringes of two slits, N slits and a grating (m = 0, ±1, ±2, …)' },
      { expr: 'm\\lambda = a\\sin\\theta', desc: 'dark fringes of one slit of width a (m = ±1, ±2, …; not 0)' },
      { expr: 'y = L\\tan\\theta', desc: 'where an angle lands on a flat screen a distance L away' },
      { expr: '\\Delta y = \\dfrac{\\lambda L}{d}', desc: 'fringe spacing of two slits, for small angles (sin θ ≈ tan θ ≈ θ)' },
      { expr: '\\sin\\theta_1 = 1.22\\,\\dfrac{\\lambda}{D}', desc: 'first dark ring of a round hole; also Rayleigh’s limit for telling two sources apart' },
      { expr: 'R = \\dfrac{\\lambda}{\\Delta\\lambda} = mN', desc: 'a grating with N lines lit separates two lines Δλ apart in order m' }],
      calcSteps: [{ expr: 'E(\\theta) \\propto \\int_{-a/2}^{a/2} e^{\\,i k x \\sin\\theta}\\,dx = a\\,\\dfrac{\\sin\\beta}{\\beta}', desc: 'add up the wavelets from every point of one slit: β = πa sin θ/λ' },
        { expr: 'I = I_0\\left(\\dfrac{\\sin\\beta}{\\beta}\\right)^{2}\\left(\\dfrac{\\sin N\\gamma}{N\\sin\\gamma}\\right)^{2}', desc: 'N slits d apart: the slit’s envelope times the interference of N slits, γ = πd sin θ/λ' },
        { expr: '\\int I\\,dy = I_{in}\\,a', desc: 'all the light through the slit reaches the screen: narrowing the slit spreads less light more widely' }],
      exampleTitle: 'Worked example: a double slit', exampleText: 'Red light of 632.8 nm falls on two slits 0.25 mm apart. The screen is 1.20 m away. How far apart are the bright fringes?',
      exampleSteps: [{ expr: '\\Delta y = \\dfrac{\\lambda L}{d}', desc: 'small angles: the fringes are evenly spaced' }, { expr: '= \\dfrac{(632.8\\times10^{-9}\\,\\text{m})(1.20\\,\\text{m})}{0.25\\times10^{-3}\\,\\text{m}}', desc: 'everything in metres' }, { expr: '= 3.04\\times10^{-3}\\,\\text{m} = 3.04\\,\\text{mm}', desc: 'about three millimetres' }],
      exampleCheck: 'Open the Double slit preset: put cursor A on one bright fringe and B five fringes along, and divide B − A by 5.' };
    return { infoRays: false, infoWaves: false, infoPol: true, infoFormulas: [
      { expr: 'I = I_0\\cos^2\\theta', desc: 'Malus’s law: θ is the angle between the light’s field and the polarizer’s axis' },
      { expr: 'I = \\tfrac{1}{2}I_0', desc: 'unpolarized light through one polarizer, at any angle' },
      { expr: 'E_{\\text{through}} = E\\cos\\theta', desc: 'only the component of the field along the axis gets through; the intensity goes as E²' },
      { expr: '\\tan\\theta_B = \\dfrac{n_2}{n_1}', desc: 'Brewster’s angle: the reflected light is polarized parallel to the surface' },
      { expr: 'R = \\left(\\dfrac{n_2 - n_1}{n_2 + n_1}\\right)^{2}', desc: 'the share reflected straight on (4.3% for glass)' },
      { expr: '\\vec E = E_v\\,\\hat v + E_h\\,\\hat h', desc: 'circular light: two equal components a quarter of a cycle apart' }],
      calcSteps: [{ expr: 'r_s = \\dfrac{n_1\\cos\\theta_1 - n_2\\cos\\theta_2}{n_1\\cos\\theta_1 + n_2\\cos\\theta_2}', desc: 'Fresnel, for E out of the page (s); R_s = r_s²' }, { expr: 'r_p = \\dfrac{n_2\\cos\\theta_1 - n_1\\cos\\theta_2}{n_2\\cos\\theta_1 + n_1\\cos\\theta_2}', desc: 'for E in the page (p); it is zero when θ₁ + θ₂ = 90°, which is Brewster’s angle' },
        { expr: '\\langle\\cos^2\\theta\\rangle = \\tfrac{1}{2}', desc: 'unpolarized light has every angle equally: the average of cos² over all of them is one half' }],
      exampleTitle: 'Worked example: three polarizers', exampleText: 'Unpolarized light of intensity I₀ meets three polarizers with axes at 0°, 45° and 90°. What comes out?',
      exampleSteps: [{ expr: 'I_1 = \\tfrac{1}{2}I_0', desc: 'the first passes half of unpolarized light' }, { expr: 'I_2 = I_1\\cos^2 45^\\circ = \\tfrac{1}{4}I_0', desc: 'the field is 45° from the second axis' }, { expr: 'I_3 = I_2\\cos^2 45^\\circ = \\tfrac{1}{8}I_0', desc: '12.5% gets through; take the middle one out and none does' }],
      exampleCheck: 'Open the Three polarizers preset and read the meters; then delete P2.' }; }
  tabs() { const lab = this.lab, app = this.app; return { ...this.info(), showTabs: !lab.task, modeTabs: MODE_KEYS.map((k) => ({ label: MODES[k].label, title: MODES[k].title, style: MUI.tab(lab.mode === k), onClick: app.run(() => lab.setMode(k)) })),
    variantNote: MODES[lab.mode].note, infoTitle: 'Optics Lab: ' + (lab.mode === 'rays' ? 'build a ray diagram' : lab.mode === 'waves' ? 'light as a wave' : 'polarization') }; }

  // ---- Rays: as before; in a task, nothing that leaves the task and nothing locked can be changed ----
  rays(v) { const lab = this.lab, b = lab.bench, app = this.app, el = b.selected, out = { hasZoom: true, hasBox: true, showAdd: true, showPresets: true, showView: true, showSwitches: true, newLabel: 'New', newTitle: 'Clear the bench and start again', canTurn: true, canCopy: true, canDelete: true };
    out.selFields = (v.selFields || []).map((f) => ({ ...f, open: true, locked: false }));
    if (!lab.task) return out;
    const L = b.locks, lockedEl = (e) => e && (L.has('all') || L.has(String(e.id))), lockedKey = (e, k) => lockedEl(e) || L.has(e.id + '.' + k) || ((k === 'x' || k === 'y') && L.has('move')) || (k === 'angle' && L.has('turn'));
    out.menuItems = (v.menuItems || []).filter((m) => m.label === 'Info' || m.label === 'Submit bug').concat([{ ...v.menuItems[0], icon: '↺', label: 'Start over', onClick: () => { lab.restart(); app.setState({ menuOpen: false }); } }]);
    out.showPresets = false; out.presetItems = []; out.newLabel = 'Start over'; out.newTitle = 'Back to how this task started'; out.onNew = app.run(() => lab.restart());
    const allowKeys = (k) => !L.has('add') && !L.has('all') && (!b.allow || b.allow.includes(k)); out.addItems = (v.addItems || []).filter((it) => it.header || allowKeys((ADD_MENU.find((m) => m.label === it.label) || {}).key));
    // (drop group headers left with nothing under them)
    out.addItems = out.addItems.filter((it, i, a) => !it.header || (a[i + 1] && !a[i + 1].header)); out.showAdd = out.addItems.some((it) => !it.header);
    out.showView = !L.has('view') && !L.has('all'); out.showSwitches = !L.has('all') && !(L.has('real') && L.has('chroma'));
    if (el) { out.selFields = v.selFields.map((f, i) => { const spec = el.fields()[i], lk = spec && lockedKey(el, spec.key); return { ...f, open: !lk, locked: !!lk }; });
      out.canTurn = !lockedKey(el, 'angle'); out.canCopy = !L.has('add') && !L.has('all') && (!b.allow || b.allow.includes(RayRules.key(el))); out.canDelete = !L.has('add') && !lockedEl(el); if (lockedEl(el)) { out.selChips = []; out.hasChips = false; } }
    return out; }

  // ---- what Waves and Polarization share ----
  common() { const lab = this.lab, app = this.app, st = app.state, mode = lab.mode, list = lab.presetsOf(mode), key = lab.presetKey[mode], cur = MODE_PRESET(key);
    const menuItems = [['←', 'All sims', () => { try { window.open('../', '_blank', 'noopener'); } catch (e) {} }], ['ⓘ', 'Info', () => app.setState((s) => ({ showInfo: !s.showInfo, menuOpen: false }))],
      ['↺', 'Start over', () => { lab.restart(); app.setState({ menuOpen: false }); }], ['↗', 'Share link', () => app.setState({ showShare: true, menuOpen: false, shareCopied: false, shareHide: !lab.values })],
      ['🐞', 'Submit bug', () => app.setState({ showBug: true, menuOpen: false, bugText: '', bugEmail: '', bugResult: '', bugSending: false })]].filter((r) => !lab.task || ['Info', 'Start over', 'Submit bug'].includes(r[1]));
    const row = (a) => "display:flex;align-items:center;gap:8px;width:100%;font-family:'Source Sans 3',sans-serif;font-size:12.5px;font-weight:600;color:#dbe6ef;background:" + (a ? 'rgba(191,138,30,0.36)' : 'transparent') + ';border:none;border-radius:7px;padding:8px 9px;cursor:pointer;text-align:left;';
    const side = (a) => "display:flex;align-items:center;gap:9px;width:100%;font-family:'Source Sans 3',sans-serif;font-size:13px;font-weight:600;color:#dbe6ef;background:" + (a ? 'rgba(191,138,30,0.36)' : 'rgba(255,255,255,0.05)') + ';border:1px solid ' + (a ? 'rgba(224,184,90,0.6)' : 'rgba(255,255,255,0.08)') + ';border-radius:8px;padding:9px 11px;cursor:pointer;text-align:left;';
    return { menuItems: menuItems.map(([icon, label, onClick]) => ({ icon, label, onClick: () => { onClick(); app.refresh(); }, rowStyle: row(label === 'Info' && st.showInfo), sideStyle: side(label === 'Info' && st.showInfo), dotStyle: 'display:inline-block;width:7px;height:7px;flex:none;' })),
      hideLabel: lab.values ? 'Hide values' : 'Show values', hideTitle: lab.values ? 'Hide every computed number (the cursors and meters stay), to work them out first' : 'Show the computed numbers again', onToggleHide: app.run(() => lab.hide(lab.values)),
      presetName: cur ? cur.label : 'Your own set-up', presetNote: cur ? cur.note : 'Changed from a preset; Start over goes back to it.', presetsOpen2: !!st.presets2, onTogglePresets2: () => app.setState((s) => ({ presets2: !s.presets2, menuOpen: false })), onClosePresets2: () => app.setState({ presets2: false }),
      presetItems2: list.map((p) => ({ label: p.label, title: p.note, style: UI.row + (p.key === key ? 'background:#f6f0db;' : ''), onClick: () => { lab.load(p.key); app.setState({ presets2: false }); app.refresh(); } })),
      showPresets2: !lab.task, onStartOver: app.run(() => lab.restart()), startOverTitle: lab.task ? 'Back to how this task started' : 'Back to the preset as it was',
      undoStyle: UI.step(lab.canUndo), redoStyle: UI.step(lab.canRedo), onUndo: app.run(() => lab.undo()), onRedo: app.run(() => lab.redo()),
      zoomBoxStyle: 'position:absolute;top:8px;right:8px;display:flex;align-items:center;gap:4px;background:rgba(15,23,34,0.78);border:1px solid rgba(255,255,255,0.14);border-radius:8px;padding:4px;' }; }
  // a number box: { label, tex, unit, slider (0..1000 for log fields), text, onSlide, onType, open, locked }
  field(group, f, si, word) { const lab = this.lab, app = this.app, shown = si * f.k, d = app.state.draft2, key = group + '.' + f.key, lk = lab.task && (lab.locked(f.lock) || lab.locked(word) || lab.locked(word + '.' + f.key));
    const toSlider = (x) => (f.log ? Math.round(1000 * Math.log(x / f.min) / Math.log(f.max / f.min)) : x), fromSlider = (s) => (f.log ? f.min * Math.pow(f.max / f.min, s / 1000) : s);
    const dec = Math.max(0, Math.min(4, -Math.floor(Math.log10(f.step) + 1e-9))), text = d && d.key === key ? d.text : Fmt.num(shown, dec).replace('−', '-');
    return { label: f.label, tex: f.tex, unit: f.unit, min: f.log ? 0 : f.min, max: f.log ? 1000 : f.max, step: f.log ? 1 : f.step, nmin: f.min, nmax: f.max, nstep: f.step, slider: String(toSlider(Num.clamp(shown, f.min, f.max))), text, open: !lk, locked: !!lk, lockedText: Fmt.num(shown, dec) + (f.unit ? ' ' + f.unit : ''),
      onSlide: (e) => { let v = fromSlider(Number(e.target.value)); const p = Math.pow(10, dec); v = Math.round(v * p) / p; lab.setField(group, f.key, v); app.setState({ draft2: null }); app.refresh(); },
      ...typedBox(app, { min: f.min, max: f.max, step: f.step }, 'draft2', (text) => ({ key, text }), (v) => lab.setField(group, f.key, v)) }; }
  chips(list, on, pick, lockWord) { const lab = this.lab, app = this.app, lk = lab.task && (lab.locked(lockWord) || lab.locked(lockWord + '.kind')); return list.map(([k, label, title]) => ({ label, title: title || '', style: MUI.chip(on(k), lk && !on(k)), onClick: app.run(() => { if (!lk) pick(k); }) })); }
  // a read-out row: { tex, val, what, valStyle, onPeek }; hidden values read •••, and in the open bench a click shows that one
  row(word, tex, val, what) { const lab = this.lab, app = this.app, hid = lab.hidden(word) && !lab.peeks.has(word); return { tex, val: hid ? '•••' : val, what: hid ? (lab.task ? what + ' (hidden in this task)' : what + ' (click to show)') : what, valStyle: MUI.val(hid, !lab.task), onPeek: app.run(() => { if (hid) lab.peek(word); }) }; }

  // ---- Waves ----
  waves() { const lab = this.lab, app = this.app, w = lab.setup.waves, m = lab.waves, D = m.derived(), ap = w.ap, src = w.src, len = ModePanel.len,
      // an angle in degrees, or in mrad / µrad when a degree would round it away
      deg = (x) => { const r = Math.abs(x) * Math.PI / 180; if (Math.abs(x) >= 0.05) return Fmt.num(x, Math.abs(x) < 1 ? 3 : 2) + '°'; const v = r < 1e-3 ? r * 1e6 : r * 1e3; return Fmt.num(v, v < 10 ? 2 : 1) + (r < 1e-3 ? ' µrad' : ' mrad'); };
    const srcChips = this.chips(SRC_KINDS.map(([k, l]) => [k, l]), (k) => src.kind === k, (k) => lab.choose('src', k), 'source');
    const short = { hene: 'He–Ne', red: '650', green: '532', blue: '450', violet: '405', na: 'Na D' };
    const named = this.chips(Light.NAMED.filter((n) => src.kind !== 'pair' || !n.nm2).map((n) => [n.key, short[n.key], n.label]), (k) => { const n = Light.NAMED.find((x) => x.key === k); return src.kind !== 'white' && Math.abs(src.nm - n.nm) < 0.05 && (!n.nm2 || (src.kind === 'two' && Math.abs(src.nm2 - n.nm2) < 0.05)); }, (k) => lab.choose('named', k), 'wavelength');
    const apChips = this.chips(AP_KINDS, (k) => ap.kind === k, (k) => lab.choose('ap', k), 'aperture');
    const fields = [];
    if (src.kind !== 'white') fields.push(this.field('src', FIELDS.src[0], src.nm, 'source')); if (src.kind === 'two') fields.push(this.field('src', FIELDS.src[1], src.nm2, 'source')); if (src.kind === 'pair') fields.push(this.field('src', FIELDS.src[2], src.sep, 'source'));
    for (const f of FIELDS[ap.kind]) fields.push(this.field('ap', f, ap[f.key], 'aperture'));
    fields.push(this.field('screen', FIELDS.screen[0], w.L, 'screen'));
    const layers = [['envelope', 'Envelope', 'Show the single-slit envelope over the pattern, dashed'], ['orders', 'Orders m', 'Mark the bright fringes, mλ = d sin θ (and the first dark ring of a hole)'], ['minima', 'Dark fringes', 'Mark the dark fringes of one slit, mλ = a sin θ'], ['angles', 'θ and Δr', 'The angle to cursor A and the path difference there'], ['waves', 'Top view', 'The waves leaving the aperture, seen from above (λ drawn far larger than real)']]
      .filter(([k]) => (k !== 'envelope' || ['double', 'multi', 'grating'].includes(ap.kind)) && lab.shows(k));
    const layerChips = this.chips(layers, (k) => w.show[k], (k) => lab.choose('layer', k), 'layers');
    const rows = [], R = (word, tex, val, what) => rows.push(this.row(word, tex, val, what)), K = ap.kind;
    if (K === 'single' || K === 'wire') { R('angle', '\\theta_1', deg(D.theta1), 'The first dark fringe: λ = ' + (K === 'wire' ? 'w' : 'a') + ' sin θ₁'); R('position', 'y_1', D.firstDark == null ? Fmt.none : len(D.firstDark), 'Where it lands: y₁ = L tan θ₁');
      R('width', '2y_1', D.centralWidth == null ? Fmt.none : len(D.centralWidth), 'The width of the central maximum (dark to dark)'); }
    else if (K === 'hole') { R('angle', '\\theta_1', deg(D.airyAngle), 'The first dark ring: sin θ₁ = 1.22 λ/D'); R('position', 'r_1', len(D.airyRadius), 'Its radius on the screen: r₁ = L tan θ₁');
      if (D.separation != null) { R('angle', '\\theta_R', Fmt.num(D.rayleigh * 1e6, 2) + ' µrad', 'Rayleigh’s limit θ_R = 1.22 λ/D: the smallest angle between two sources that can be told apart'); R('separation', '\\alpha', Fmt.num(D.separation * 1e6, 2) + ' µrad = ' + Fmt.num(D.separationArcsec, 2) + '″', 'The angle between the two sources (a setting)');
        R('resolved', '\\alpha/\\theta_R', Fmt.num(D.ratio, 3) + ' · ' + D.resolved, 'Resolved when α is at least θ_R'); } }
    else { R('angle', '\\theta_1', deg(D.theta1), 'The first bright fringe beside the centre: λ = d sin θ₁'); R('position', 'y_1', D.y1 == null ? Fmt.none : len(D.y1), 'Where it lands: y₁ = L tan θ₁');
      if (K !== 'grating') R('spacing', '\\lambda L/d', len(D.fringeSpacing), 'The fringe spacing for small angles, Δy = λL/d');
      else { R('orders', 'm_{max}', String(D.maxOrder), 'The highest order there is: m ≤ d/λ'); if (D.lines) { for (const ln of D.lines.slice(0, 2)) R('separation', '\\Delta y_{' + ln.m + '}', len(ln.dy) + (lab.hidden('resolved') ? '' : ln.resolved ? ' · resolved' : ' · not resolved'), 'How far apart the two lines are in order ' + ln.m + '; resolved when R = mN ≥ λ/Δλ = ' + Fmt.num(ln.needed, 0)); } }
      if (K !== 'grating' && D.envelopeZero != null) R('envelope', '\\lambda = a\\sin\\theta', len(D.envelopeZero), 'Where the single-slit envelope is first dark');
      if (D.missing && D.missing.length) R('missing', '\\text{missing}', 'm = ' + D.missing.slice(0, 3).join(', '), 'Orders that land on a dark fringe of the envelope (d/a is a whole number)');
      if (D.smallAngleError != null && Math.abs(D.smallAngleError) > 0.01) R('spacing', '\\lambda L/d \\text{ vs } y_1', Fmt.num(D.smallAngleError * 100, 1) + '%', 'How far the small-angle formula Δy = λL/d is off here: use mλ = d sin θ and y = L tan θ'); }
    if (!D.farField) R('fresnel', 'F', Fmt.num(D.fresnelNumber, 2), 'Fresnel number (a/2)²/(λL): the far-field formulas need it well under 1. Move the screen back.');
    const readNote = D.farField ? (w.lens ? 'a lens brings the far field to the screen' : 'far field: the formulas hold') : 'screen too close for these formulas';
    const bar = apChips.map((c) => ({ ...c }));
    return { modeBar: bar, modeBarHead: 'Aperture', srcChips, namedChips: src.kind === 'white' ? [] : named, hasNamed: src.kind !== 'white', mfields: fields, layerChips, hasLayers: layerChips.length > 0,
      lensChips: K === 'hole' ? this.chips([['lens', 'Lens at the aperture (screen at its focus)']], () => w.lens, () => lab.choose('lens', !w.lens), 'aperture') : [], hasLens: K === 'hole',
      readRows: rows, readHead: 'What the formulas give', readNote, hasPolBlocks: false, hasWaveBlocks: true,
      toolBtns: [{ label: '📏 Cursors', title: lab.cursors.on ? 'Hide the cursors A and B' : 'Two cursors to measure positions on the screen: drag them', style: UI.tool(lab.cursors.on), onClick: app.run(() => lab.toggleCursors()) },
        { label: '☀−', title: 'Darker (the brightness stays put when you change the aperture, so a narrower slit really looks dimmer)', style: UI.tool(false), onClick: app.run(() => lab.setField('view', 'exposure', w.view.exposure - 1)) },
        { label: 'Auto', title: 'Set the brightness from the brightest part of the screen now, as a camera would' + (w.view.exposure ? ' (now ' + Fmt.signed(w.view.exposure, 1) + ' stops)' : ''), style: UI.tool(false), onClick: app.run(() => { lab.edit((s) => { const mm = new WaveModel(s.waves), v = s.waves.view; v.ref = mm.pixelPeak(v.center - v.range, v.center + v.range, 532); v.exposure = 0; }); }) },
        { label: '☀+', title: 'Brighter: faint fringes show', style: UI.tool(false), onClick: app.run(() => lab.setField('view', 'exposure', w.view.exposure + 1)) }],
      zoomBtns: [['−', 'Show more of the screen', () => lab.zoomScreen(1 / 1.6)], ['⤡', 'Centre on the middle of the pattern', () => lab.edit((s) => { s.waves.view.center = 0; })], ['+', 'Show less of the screen, larger', () => lab.zoomScreen(1.6)]].map(([label, title, fn]) => ({ label, title, style: UI.zoom, onClick: app.run(fn) })),
      zoomPct: '±' + ModePanel.len(w.view.range) }; }
  static len(m) { return ModeRenderer.len(m, 3); }

  // ---- Polarization ----
  pol() { const lab = this.lab, app = this.app, p = lab.setup.pol, m = lab.pol, refl = p.scene === 'reflect', rows = [], R = (word, tex, val, what) => rows.push(this.row(word, tex, val, what)), pct = (x) => Fmt.num(x * 100, x < 0.1 ? 2 : 1) + '%';
    const sceneChips = this.chips([['chain', 'In a line'], ['reflect', 'Reflection']], (k) => p.scene === k, (k) => lab.choose('scene', k), 'scene');
    const viewChips = refl ? [] : this.chips([['2d', '2D'], ['3d', '3D']], (k) => p.view === k, (k) => lab.setView(k), 'view');
    const bar = [...sceneChips, ...viewChips];
    if (refl) { const r = p.reflect, d = m.derived();
      const fields = [this.field('reflect', FIELDS.reflect[0], r.theta, 'surface'), this.field('reflect', FIELDS.reflect[1], r.n2, 'surface')];
      R('brewster', '\\theta_B', Fmt.num(d.thetaBrewster, 2) + '°', 'Brewster’s angle: tan θ_B = n₂/n₁'); if (d.thetaRefracted != null) R('angle', '\\theta_2', Fmt.num(d.thetaRefracted, 2) + '°', 'The refracted ray: n₁ sin θ₁ = n₂ sin θ₂');
      R('reflectance', 'R_s', pct(d.Rs), 'Of light polarized with E out of the page (s), the share reflected'); R('reflectance', 'R_p', pct(d.Rp), 'Of light polarized with E in the page (p), the share reflected');
      R('polarization', '\\text{reflected}', d.reflected.polarization === 'partial' ? 'partly polarized (' + Fmt.num(d.reflected.dop * 100, 0) + '% s)' : d.reflected.polarization === 's' ? 'all s' : d.reflected.polarization, 'What kind of light the reflection is');
      return { modeBar: bar, modeBarHead: '', srcChips: this.chips([['unpol', 'Unpolarized'], ['s', 's (E out of page)'], ['p', 'p (E in page)']], (k) => r.src === k, (k) => lab.choose('light', k), 'source'),
        namedChips: this.chips(MATERIALS2.map(([k, l, n]) => [k, l + ' ' + n]), (k) => Math.abs(MATERIALS2.find((x) => x[0] === k)[2] - r.n2) < 5e-4, (k) => lab.choose('material', k), 'material'), hasNamed: true,
        mfields: fields, layerChips: this.chips([['glasses', 'Polarizing sunglasses']], () => r.glasses, () => lab.choose('glasses'), 'glasses'), hasLayers: true, lensChips: [], hasLens: false,
        readRows: rows, readHead: 'What the formulas give', readNote: 'Fresnel equations, air to n₂', ...this.polBlocks([]), toolBtns: [], zoomBtns: [], zoomPct: '' }; }
    const els = p.els, srcFields = []; if (p.src.kind === 'linear' || p.src.kind === 'elliptical') srcFields.push(this.field('psrc', FIELDS.psrc[0], p.src.angle, 'source')); if (p.src.kind === 'elliptical') srcFields.push(this.field('psrc', FIELDS.psrc[1], p.src.ratio, 'source'));
    const srcChips = [...this.chips(PSRC_KINDS, (k) => p.src.kind === k, (k) => lab.choose('psrc', k), 'source'), ...(p.src.kind === 'circular' || p.src.kind === 'elliptical' ? this.chips([['cw', '↻ clockwise'], ['ccw', '↺ counter']], (k) => p.src.turn === k, (k) => lab.choose('turn', k), 'source') : [])];
    const d = m.derived(); els.slice(0, 6).forEach((e, i) => { const c = m.parts(i); if (c && c.kind === 'linear') R('angle', '\\theta_{' + (i + 1) + '}', Fmt.num(c.theta, 1) + '° → cos²θ = ' + Fmt.num(c.fraction, 3), 'The angle between the field that reaches element ' + (i + 1) + ' and its axis; Malus: it passes cos²θ of the light'); else if (c && c.unpolarized) R('angle', '\\theta_{' + (i + 1) + '}', 'unpolarized → ½', 'Unpolarized light: a polarizer passes half, whatever its angle'); });
    R('out', 'I/I_0', pct(d.out), 'What reaches the end, as a share of the source (the last meter reads this too)');
    const last = d.stages[d.stages.length - 1]; R('state', '\\text{out}', last.state + (last.angle != null ? ' at ' + Fmt.num(last.angle, 1) + '°' : '') + (last.turn ? ', ' + (last.turn === 'cw' ? 'clockwise' : 'counter-clockwise') : ''), 'What kind of light comes out');
    return { modeBar: bar, modeBarHead: '', srcChips, namedChips: [], hasNamed: false, mfields: srcFields, layerChips: this.chips([['components', 'Component picture']], () => p.show.components, () => lab.choose('layer', 'components'), 'layers'), hasLayers: true, lensChips: [], hasLens: false,
      readRows: rows, readHead: 'What the formulas give', readNote: 'Malus: I = I₀ cos²θ', ...this.polBlocks(els),
      toolBtns: [{ label: lab.clock.playing ? '❚❚ Pause' : '▶ Run', title: lab.clock.playing ? 'Stop the field moving' : 'Let the wave move along (slowed down about 10¹⁵ times)', style: UI.tool(lab.clock.playing), onClick: app.run(() => lab.play()) }],
      zoomBtns: p.view === '3d' ? [['−', 'Zoom out', () => { lab.cam.zoom = Num.clamp(lab.cam.zoom / 1.2, 0.5, 2.5); lab.bump(); }], ['⤡', 'The usual view', () => { lab.cam = { yaw: -50, pitch: 26, zoom: 1 }; lab.bump(); }], ['+', 'Zoom in', () => { lab.cam.zoom = Num.clamp(lab.cam.zoom * 1.2, 0.5, 2.5); lab.bump(); }]].map(([label, title, fn]) => ({ label, title, style: UI.zoom, onClick: app.run(fn) })) : [], zoomPct: '' }; }
  // the list of elements along the beam, each with its angle, and the buttons that add more
  polBlocks(els) { const lab = this.lab, app = this.app, canAdd = !lab.task || (!lab.locked('add')), allowed = (k) => !lab.allow || lab.allow.includes(k);
    const elRows = els.map((e, i) => { const f = this.field(e.id, FIELDS.pol[0], e.angle, e.id), name = (e.kind === 'polarizer' ? 'P' : e.kind === 'quarter' ? 'Q' : 'H') + els.filter((x, j) => j <= i && x.kind === e.kind).length;
      return { ...f, label: name + (e.kind === 'polarizer' ? ' axis' : ' fast axis'), dot: 'width:9px;height:9px;border-radius:2px;flex:none;background:' + (e.kind === 'polarizer' ? '#8fa6e6' : '#8fe3bd') + ';' + (lab.sel === e.id ? 'outline:2px solid #bf8a1e;' : ''),
        canRemove: lab.canRemove(e.id), onRemove: app.run(() => lab.removePol(e.id)), onPick: app.run(() => lab.select(e.id)) }; });
    const addBtns = canAdd ? PEL_KINDS.filter(([k]) => allowed(k)).map(([k, l]) => ({ label: '+ ' + l.replace(' plate', '').replace('Quarter-wave', '¼-wave').replace('Half-wave', '½-wave'), title: 'Add a ' + l.toLowerCase() + ' at the end of the beam', style: MUI.chip(false), onClick: app.run(() => lab.addPol(k)) })) : [];
    return { elRows, hasEls: els.length > 0, addBtns, hasAdd: addBtns.length > 0 && els.length < Setup.MAX_POL, hasPolBlocks: lab.setup.pol.scene === 'chain', hasWaveBlocks: false }; }
}

// =====================================================================
// ModePointer -- what a press and a drag on the canvas mean in Waves and
// Polarization (Rays has its own PointerTool). Positions are canvas pixels.
//   Waves: drag cursor A or B (no snapping: a reading, not a lookup); drag
//          the screen or the graph to slide along the screen
//   Polarization: drag an element (or its picture above) round to turn it,
//          1° steps (Shift: 0.5°); in 3D drag elsewhere to turn the view;
//          in Reflection drag the light round the point where it lands
// =====================================================================
class ModePointer {
  constructor(lab, renderers) { this.lab = lab; this.R = renderers; this.drag = null; }
  get busy() { return !!this.drag; }
  rend() { return this.lab.mode === 'waves' ? this.R.waves : this.R.pol; }
  down(p) { const lab = this.lab, r = this.rend(), h = r.at ? r.at(p) : null, id = h ? h.id : null; this.start = p;
    if (lab.mode === 'waves') { if (id === 'cursorA' || id === 'cursorB') this.drag = { kind: 'cursor', which: id.slice(-1) }; else if (id === 'photo' || id === 'graph') this.drag = { kind: 'pan', y: r.Y(p.x) }; else if (id) { lab.select(id); this.drag = null; } return; }
    const pol = lab.setup.pol;
    if (pol.scene === 'reflect') { this.drag = { kind: 'incidence' }; this.move(p); return; }
    if (id && id !== 'source') { const eid = id.replace(':dial', ''); lab.select(eid); if (!lab.task || !lab.locked(eid)) this.drag = { kind: 'turn', id: eid, cx: h.x, cy: h.y }; return; }
    if (lab.is3d) { this.drag = { kind: 'orbit', yaw: lab.cam.yaw, pitch: lab.cam.pitch }; return; } lab.select(null); }
  move(p) { const d = this.drag, lab = this.lab; if (!d) return false; const r = this.rend();
    if (d.kind === 'cursor') return lab.moveCursor(d.which, r.Y(p.x));
    if (d.kind === 'pan') { const y = r.Y(p.x); if (Math.abs(y - d.y) > 0) lab.panScreen(y - d.y); return true; }
    if (d.kind === 'turn') { const dx = p.x - d.cx, dy = p.y - d.cy; if (Math.hypot(dx, dy) < 4) return false; let a = Math.atan2(-dx, -dy) * 180 / Math.PI; a = ((a % 180) + 180) % 180; const st = p.shift ? 0.5 : 1; a = Math.round(a / st) * st % 180; return lab.setField(d.id, 'angle', a); }
    if (d.kind === 'orbit') { lab.cam.yaw = d.yaw + (p.x - this.start.x) * 0.45; lab.cam.pitch = Num.clamp(d.pitch + (p.y - this.start.y) * 0.35, -75, 75); lab.bump(); return true; }
    if (d.kind === 'incidence') { const o = r.O || { x: Math.round(r.w * 0.3), y: Math.round(r.h * 0.5) }, ox = o.x, oy = o.y; if (p.y >= oy - 2) return false; let th = Math.atan2(Math.abs(ox - p.x), oy - p.y) * 180 / Math.PI; th = Math.round(th / (p.shift ? 0.1 : 0.5)) * (p.shift ? 0.1 : 0.5); return lab.setField('reflect', 'theta', Num.clamp(th, 0, 89.5)); }
    return false; }
  up() { this.drag = null; }
  cursor(p) { const lab = this.lab, r = this.rend(), h = r.at ? r.at(p) : null, id = h ? h.id : '';
    if (lab.mode === 'waves') return /^cursor/.test(id) ? 'ew-resize' : id === 'photo' || id === 'graph' ? 'grab' : 'default';
    if (lab.setup.pol.scene === 'reflect') return 'crosshair'; return id && id !== 'source' ? 'grab' : lab.is3d ? 'move' : 'default'; }
}
