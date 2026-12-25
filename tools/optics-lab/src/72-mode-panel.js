// =====================================================================
// ModePanel -- the page around the canvas for the three modes. In Rays the
// ray Panel (70-panel.js) draws everything, as it always has; this adds only
// the mode tabs, and in a task takes away what would let a student leave it
// and shows locked numbers as plain text. In Waves and Polarization it draws
// the toolbar, the right-hand panel and the canvas's buttons.
// =====================================================================
const MUI = {
  tab: (on) => (on == null ? '' : '--lit:' + (on ? 1 : 0) + ';') + "font-family:'Source Sans 3',sans-serif;font-size:12px;font-weight:700;padding:5px 11px;border-radius:7px;cursor:pointer;white-space:nowrap;border:1px solid " + (on ? 'rgba(224,184,90,0.85)' : 'rgba(255,255,255,0.2)') + ';background:' + (on ? 'rgba(191,138,30,0.42)' : 'rgba(255,255,255,0.06)') + ';color:' + (on ? '#fff3cf' : '#cfdbe6') + ';',
  chip: (on, dis) => (on == null ? '' : '--lit:' + (on ? 1 : 0) + ';') + "font-family:'Source Sans 3',sans-serif;font-size:11px;font-weight:600;padding:3px 8px;border-radius:999px;cursor:" + (dis ? 'default' : 'pointer') + ';white-space:nowrap;border:1px solid ' + (on ? '#bf8a1e' : '#d7dbe0') + ';background:' + (on ? '#f6f0db' : '#fff') + ';color:' + (on ? '#7a5a12' : '#525a63') + ';opacity:' + (dis ? '0.45' : '1') + ';',
  head: 'font-size:9.5px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#66707a;',
  val: (hidden, peekable) => "font-family:'JetBrains Mono',monospace;font-size:11.5px;font-weight:600;color:" + (hidden ? '#66707a' : '#8a6310') + ';text-align:right;white-space:nowrap;cursor:' + (hidden && peekable ? 'pointer' : 'help') + ';',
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
    out.zoomPctMin = this.app.narrow && lab.mode === 'waves' ? 'display:none;' : 'min-width:32px;'; out.coverChips = this.coverChips(); out.hasCovers = out.coverChips.length > 0; out.showPresetName = !!lab.task || lab.staged; out.fineBtns = []; out.canFine = false; out.showImages = true;
    out.isFilm = false; out.notFilm = true; out.filmRows = []; out.filmMore = []; out.flipLines = []; out.canvasStyle = ModePanel.canvasStyle(mode);
    // (the panel's scrolling column: as before, but as tall as the taller canvas in Thin films)
    out.modeScrollStyle = 'display:grid;grid-template-columns:minmax(0,1fr);align-content:start;gap:7px;max-height:' + (mode === 'film' ? 600 : 436) + 'px;overflow-y:auto;margin:-4px -6px 0 0;padding-right:6px;scrollbar-width:thin;';
    if (mode === 'rays') return { ...out, ...this.rays(base) };
    const st = this.app.state, mv = mode === 'waves' ? this.waves() : mode === 'film' ? this.film() : this.pol(); return { ...out, isFilm: mode === 'film', notFilm: mode !== 'film', ...this.common(), ...mv, ...this.cut(mv), hasZoom: mv.zoomBtns.length > 0, hasBox: mv.zoomBtns.length + mv.toolBtns.length > 0, hasFields: mv.mfields.length > 0 || mv.hasLens, zoomBoxStyle: this.toolBar('top:8px;right:8px;'), shareUrl: st.showShare ? TaskLink.url(lab, st.shareHide) : '', shareText: 'This link opens this set-up exactly as it is now, in ' + MODES[mode].label + '.', shareHideText: 'Open with the values hidden, so students work them out first' }; }
  // the canvas keeps its shape (560 × 400) except Thin films on a narrow screen, where its three parts are stacked and need height
  static canvasStyle(mode) { const narrow = typeof window !== 'undefined' && (window.innerWidth || 1000) < 600;
    return 'display:block;width:100%;height:auto;aspect-ratio:' + (mode === 'film' ? (narrow ? '560/820' : '560/480') : '560/400') + ';border-radius:10px;cursor:default;touch-action:none;'; }
  // the buttons over the canvas: in a corner of it, or, where the canvas is too narrow to hold them, in a row under it
  toolBar(corner) { const app = this.app; return app.narrow ? 'margin-top:4px;display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:3px;background:#15212e;border-radius:8px;padding:3px;'
    : 'position:absolute;' + corner + 'display:flex;align-items:center;gap:4px;background:rgba(15,23,34,0.78);border:1px solid rgba(255,255,255,0.14);border-radius:8px;padding:4px;'; }
  // "Show the wavelength": what the link covers in the mode in use
  coverChips() { const lab = this.lab; return [...lab.cover].filter((w) => Cover.WORDS[w][0] === lab.mode && !lab.hideKeys.has(w) && !(lab.mode === 'rays' && lab.bench.hidden)).map((w) => ({ label: Cover.WORDS[w][1], title: Cover.WORDS[w][2], style: MUI.chip(false) + 'border-style:dashed;border-color:#bf8a1e;color:#7a5a12;padding:4px 11px;', onClick: this.app.run(() => lab.uncover(w)) })); }
  // at a stage: only the Info formulas it has reached
  cut(v) { const lab = this.lab, at = Stage.INFO[lab.mode] || []; const list = this.info().infoFormulas; return lab.staged && list ? { infoFormulas: list.filter((x, i) => (at[i] || Stage.LAST) <= lab.stage) } : {}; }
  // the Info overlay's formulas, its optional calculus and its worked example, for the mode in use
  info() { const m = this.lab.mode; if (m === 'rays') return { infoRays: true, infoWaves: false, infoPol: false, shareText: 'This link opens the bench exactly as it is now: every element, where it sits, and what the View menu shows.', shareHideText: 'Open with the rays hidden, so students predict first' };
    if (m === 'film') return { infoRays: false, infoWaves: false, infoPol: false, infoFilm: true, infoFormulas: [
      { expr: '\\lambda_{\\text{film}} = \\dfrac{\\lambda}{n_2}', desc: 'the wavelength inside the film: shorter than in air' },
      { expr: '\\text{off a higher } n\\text{: flipped (}\\tfrac{1}{2}\\lambda\\text{)}', desc: 'a reflection off a medium of higher index turns the wave over; off a lower index it does not' },
      { expr: '\\text{one flip: } 2n_2t = \\left(m + \\tfrac{1}{2}\\right)\\lambda', desc: 'bright (m = 0, 1, 2, …); dark when 2n₂t = mλ. A soap film in air' },
      { expr: '\\text{0 or 2 flips: } 2n_2t = m\\lambda', desc: 'bright; dark when 2n₂t = (m + ½)λ. A coating on glass' },
      { expr: '2n_2t\\cos\\theta_2', desc: 'the extra path at an angle (θ₂ in the film, from Snell’s law): smaller, so the colors move toward blue' },
      { expr: 't = \\dfrac{\\lambda}{4n_2}', desc: 'the thinnest anti-reflection coating (two flips); it reflects nothing only if n₂ = √(n₁n₃)' },
      { expr: '\\Delta t = \\dfrac{\\lambda}{2n_2}', desc: 'how much thicker a wedge is from one dark fringe to the next' }],
      calcSteps: [{ expr: 'r = \\dfrac{r_{12} + r_{23}\\,e^{i\\delta}}{1 + r_{12}r_{23}\\,e^{i\\delta}}', desc: 'every reflection back and forth in the film added up (Airy); δ = 4πn₂t cos θ₂/λ' },
        { expr: 'r_{12} = \\dfrac{n_1 - n_2}{n_1 + n_2}', desc: 'Fresnel, straight on: negative (a flip) when n₂ > n₁. At an angle the bench uses the full s and p formulas' },
        { expr: 'R = |r|^2', desc: 'the share reflected; the bench averages s and p (unpolarized light)' }],
      exampleTitle: 'Worked example: oil on water', exampleText: 'A film of oil (n = 1.45) floats on water (n = 1.33). Seen from straight above it looks brightest in red light of 650 nm. What is the thinnest it can be?',
      exampleSteps: [{ expr: '\\text{top: } 1.00 \\to 1.45 \\text{ flipped; bottom: } 1.45 \\to 1.33 \\text{ not}', desc: 'one flip' }, { expr: '2n_2t = \\tfrac{1}{2}\\lambda', desc: 'one flip: the thinnest bright film has m = 0' },
        { expr: 't = \\dfrac{\\lambda}{4n_2} = \\dfrac{650\\,\\text{nm}}{4(1.45)} = 112\\,\\text{nm}', desc: 'about a fifth of a wavelength' }],
      exampleCheck: 'Open the Oil on water preset, choose Laser, set λ to 650 nm and the graph to thickness: the first peak is at 112 nm.' };
    if (m === 'waves') return { infoRays: false, infoWaves: true, infoPol: false, infoFilm: false, infoFormulas: [
      { expr: 'm\\lambda = d\\sin\\theta', desc: 'bright fringes of two slits, N slits and a grating (m = 0, ±1, ±2, …)' },
      { expr: 'm\\lambda = a\\sin\\theta', desc: 'dark fringes of one slit of width a; here m is the dark fringe number (±1, ±2, …; not 0), not a bright one' },
      { expr: 'y = L\\tan\\theta', desc: 'where an angle lands on a flat screen a distance L away' },
      { expr: '\\Delta y = \\dfrac{\\lambda L}{d}', desc: 'fringe spacing of two slits, for small angles (sin θ ≈ tan θ ≈ θ)' },
      { expr: '\\sin\\theta_1 = 1.22\\,\\dfrac{\\lambda}{D}', desc: 'first dark ring of a round hole; also Rayleigh’s limit for telling two sources apart' },
      { expr: 'R = \\dfrac{\\lambda}{\\Delta\\lambda} = mN', desc: 'a grating with N lines lit separates two lines Δλ apart in order m' }],
      calcSteps: [{ expr: 'E(\\theta) \\propto \\int_{-a/2}^{a/2} e^{\\,i k x \\sin\\theta}\\,dx = a\\,\\dfrac{\\sin\\beta}{\\beta}', desc: 'add up the wavelets from every point of one slit: β = πa sin θ/λ' },
        { expr: 'I = I_0\\left(\\dfrac{\\sin\\beta}{\\beta}\\right)^{2}\\left(\\dfrac{\\sin N\\gamma}{N\\sin\\gamma}\\right)^{2}', desc: 'N slits d apart: the slit’s envelope times the interference of N slits, γ = πd sin θ/λ' },
        { expr: '\\int I\\,dy = I_{in}\\,a', desc: 'all the light through the slit reaches the screen: narrowing the slit spreads less light more widely' }],
      exampleTitle: 'Worked example: a double slit', exampleText: 'Red light of 632.8 nm falls on two slits 0.25 mm apart. The screen is 1.20 m away. How far apart are the bright fringes?',
      exampleSteps: [{ expr: '\\Delta y = \\dfrac{\\lambda L}{d}', desc: 'small angles: the fringes are evenly spaced' }, { expr: '= \\dfrac{(632.8\\times10^{-9}\\,\\text{m})(1.20\\,\\text{m})}{0.25\\times10^{-3}\\,\\text{m}}', desc: 'everything in meters' }, { expr: '= 3.04\\times10^{-3}\\,\\text{m} = 3.04\\,\\text{mm}', desc: 'about three millimeters' }],
      exampleCheck: 'Open the Double slit preset: put cursor A on one bright fringe and B five fringes along, and divide B − A by 5.' };
    return { infoRays: false, infoWaves: false, infoPol: true, infoFilm: false, infoFormulas: [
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
  tabs() { const lab = this.lab, app = this.app; return { ...this.info(), showTabs: !lab.task && MODE_KEYS.filter((k) => lab.has('tab.' + k)).length > 1, modeTabs: MODE_KEYS.filter((k) => lab.has('tab.' + k)).map((k) => ({ label: MODES[k].label, title: MODES[k].title, style: MUI.tab(lab.mode === k), onClick: app.run(() => lab.setMode(k)) })),
    // (staged controls, 67-stage.js: a page that opened the bench with only what it needs still has everything one press away)
    showStageBtn: lab.stage > 0, stagePressed: lab.allControls ? 'true' : 'false', stageTitle: lab.allControls ? 'Back to the controls this page needs' : 'Show every control of the bench', onToggleStage: () => { lab.setAll(!lab.allControls); app.setState({ addOpen: false, presetsOpen: false, viewOpen: false, presets2: false }); app.refresh(); },
    stageBtnStyle: "display:flex;align-items:center;justify-content:center;font-family:'Source Sans 3',sans-serif;font-size:11.5px;font-weight:600;padding:6px 10px;border-radius:8px;cursor:pointer;white-space:nowrap;border:1px solid " + (lab.allControls ? 'rgba(240,200,96,0.8)' : 'rgba(255,255,255,0.22)') + ';background:' + (lab.allControls ? 'rgba(191,138,30,0.45)' : 'transparent') + ';color:' + (lab.allControls ? '#fff3cf' : '#cfe0f2') + ';',
    variantNote: lab.staged && lab.mode === 'rays' ? Stage.NOTE.rays[lab.stage] : lab.staged && lab.mode === 'pol' ? Stage.NOTE.pol : MODES[lab.mode].note, infoTitle: 'Optics Bench: ' + (lab.mode === 'rays' ? 'build a ray diagram' : lab.mode === 'waves' ? 'light as a wave' : lab.mode === 'film' ? 'thin films' : 'polarization') }; }

  // ---- Rays: as before; in a task, nothing that leaves the task and nothing locked can be changed ----
  rays(v) { const lab = this.lab, b = lab.bench, app = this.app, el = b.selected, out = { hasZoom: true, hasBox: true, showAdd: true, showPresets: true, showView: true, showSwitches: true, newLabel: 'New', newTitle: 'Clear the bench and start again', canTurn: true, canCopy: true, canDelete: true };
    out.selFields = (v.selFields || []).map((f) => ({ ...f, open: true, locked: false }));
    // the steppers keep going while held (74-hold.js): turning the selected element, and zooming the bench
    const turn = (deg) => () => { const el = b.selected; if (!el) return false; const a = el.angle; b.rotate(deg); const now = b.selected; return !!now && now.angle !== a; };
    const zoom = (k) => () => { const z = b.view.zoom; b.view.zoomBy(k); b.dirty = true; return b.view.zoom !== z; };
    const rl = this.hold('rotL', turn(15)), rr = this.hold('rotR', turn(-15)); out.onRotL = rl.onClick; out.onRotR = rr.onClick; out.rotLHold = 'rotL'; out.rotRHold = 'rotR';
    out.zoomBtns = (v.zoomBtns || []).map((z, i) => (i === 1 ? { ...z, hold: '' } : { ...z, ...this.hold(i === 0 ? 'rzoom-' : 'rzoom+', zoom(i === 0 ? 1 / 1.25 : 1.25)) }));
    out.toolBtns = (v.toolBtns || []).map((t) => ({ ...t, hold: '' })); out.zoomBoxStyle = this.toolBar('bottom:10px;right:10px;');
    // fine turning, for a finger as well as a mouse (the gold handle goes in 5° steps): 1° and 0.1°, held to keep going
    out.fineBtns = [[1, '+1°'], [0.1, '+0.1°'], [-0.1, '−0.1°'], [-1, '−1°']].map(([d, label]) => ({ label, title: 'Turn ' + Math.abs(d) + '° ' + (d > 0 ? 'counterclockwise' : 'clockwise') + ' (hold to keep going)', style: UI.chip() + 'padding:3px 8px;', ...this.hold('fine' + d, turn(d)) }));
    this.raysWords(v, out); this.raysStage(v, out);
    if (lab.atHome) { out.newLabel = lab.staged ? 'Start over' : 'Reset'; out.newTitle = 'Back to how the bench opened'; out.onNew = app.run(() => lab.restart()); }
    out.canFine = !!el && out.canTurn;
    if (!lab.task) return out;
    const L = b.locks, lockedEl = (e) => e && (L.has('all') || L.has(String(e.id))), lockedKey = (e, k) => lockedEl(e) || L.has(e.id + '.' + k) || ((k === 'x' || k === 'y') && L.has('move')) || (k === 'angle' && L.has('turn'));
    out.menuItems = (v.menuItems || []).filter((m) => m.label === 'Info' || m.label === 'Submit bug').concat([{ ...v.menuItems[0], icon: '↺', label: 'Start over', onClick: () => { lab.restart(); app.setState({ menuOpen: false }); } }]);
    out.showPresets = false; out.presetItems = []; out.newLabel = 'Start over'; out.newTitle = 'Back to how this task started'; out.onNew = app.run(() => lab.restart());
    const allowKeys = (k) => !L.has('add') && !L.has('all') && (!b.allow || b.allow.includes(k)); out.addItems = (out.addItems || v.addItems || []).filter((it) => it.header || allowKeys((ADD_MENU.find((m) => m.label === it.label) || {}).key));
    // (drop group headers left with nothing under them)
    out.addItems = out.addItems.filter((it, i, a) => !it.header || (a[i + 1] && !a[i + 1].header)); out.showAdd = out.addItems.some((it) => !it.header);
    out.showView = out.showView && !L.has('view') && !L.has('all'); out.showSwitches = out.showSwitches && !L.has('all') && !(L.has('real') && L.has('chroma'));
    if (el) { const specs = el.fields().filter((s) => this.fieldShown(el, s.key)); out.selFields = out.selFields.map((f, i) => { const spec = specs[i], lk = spec && lockedKey(el, spec.key); return { ...f, open: !lk, locked: !!lk }; });
      out.canTurn = !lockedKey(el, 'angle'); out.canFine = out.canTurn; out.canCopy = !L.has('add') && !L.has('all') && (!b.allow || b.allow.includes(RayRules.key(el))); out.canDelete = !L.has('add') && !lockedEl(el); if (lockedEl(el)) { out.selChips = []; out.hasChips = false; } }
    return out; }
  // what the ray panel says, with what this link covers or hides, and what a page's reader would ask about it
  raysWords(v, out) { const lab = this.lab, b = lab.bench, el = b.selected, L = b.scene.labels(), wet = (e) => e instanceof Solid && e.isWater;
    if (el instanceof Mirror && el.curved) out.selNote = 'C is the center of curvature, at 2f. ' + v.selNote + (el.sphere ? '' : ' (It is drawn flat, where it reflects; the faint arc shows how the real one curves.)');
    if (b.power && el instanceof Lens) out.selNote = 'Power P = 1/f = ' + Fmt.num(100 / el.f, 2) + ' D (diopters: f in meters). ' + v.selNote;
    if (wet(el)) { out.selKind = el instanceof Block ? 'Block of water' : 'Water, ' + String(v.selKind).toLowerCase(); }
    if ((v.selLog || []).length) out.selLog = v.selLog.map((r) => { const h = b.scene.els.find((e) => L.get(e.id) === r.where); return h && wet(h) ? { ...r, note: r.note.replace('the glass', 'the water') } : r; });
    const blocks = b.scene.els.filter((e) => e instanceof Block); if (blocks.length && blocks.every(wet)) out.summaryText = String(v.summaryText).replace(/(\d+) glass block(s?)/, '$1 block$2 of water');
    // the images
    out.imageList = (v.imageList || []).map((im) => ({ ...im, note: '', hasNote: false }));
    if (b.hidden) return;
    if (lab.secret('images')) { out.hasImages = false; out.imageList = []; out.imagesMore = ''; out.noImagesText = lab.hideKeys.has('images') ? 'Not shown here: look at the picture.' : 'Covered: work them out first.'; return; }
    const imgs = b.result.images, lensy = (id) => { const e = b.scene.get(id); return e instanceof Lens || e instanceof Mirror; };
    out.imageList.forEach((r, i) => { const im = imgs[i], me = L.get(im.el), before = [...new Set(String(im.key).split('|').map((x) => parseInt(x, 10)))].filter((id) => id !== im.el && lensy(id)), last = L.get(before[before.length - 1]);
      if (im.s < 0 && last) r.note = 'The image of ' + last + ' is the object of ' + me + '. It would lie beyond ' + me + ', so its object distance is negative.';
      else if (before.length && im.foot) r.note = 'Upright or inverted: compared with the object.' + (im.m != null && lab.has('m') ? ' m is for ' + me + ' alone.' : '');
      r.hasNote = !!r.note; });
    // no image, because a screen is in the way: say that, not that the rays never meet
    if (!imgs.length && !(imgs.atInfinity || []).length && b.result.paths.some((p) => p.hits.length > 1 && p.hits[p.hits.length - 1].how === 'screen')) out.noImagesText = 'The screen stops the rays, and they have not met before it. The dots on it show where each one lands.'; }
  fieldShown(el, key) { const lab = this.lab; if (!lab.staged || (lab.task && lab.bench.locks.has(el.id + '.' + key))) return true; return !(el instanceof Lens && key === 'n') && lab.has('field.' + key); }
  // at a stage (67-stage.js): only the parts, switches, numbers and choices a class has reached
  raysStage(v, out) { const lab = this.lab, b = lab.bench, el = b.selected; if (!lab.staged) return;
    out.showPresets = false; out.showSwitches = lab.has('switches'); out.menuItems = (v.menuItems || []).map((m) => (m.label === 'Clear bench' ? { ...m, label: 'Start over', onClick: () => { lab.restart(); this.app.setState({ menuOpen: false }); this.app.refresh(); } } : m));
    out.addItems = (v.addItems || []).filter((it) => it.header || lab.has('add.' + (ADD_MENU.find((m) => m.label === it.label) || {}).key)).filter((it, i, a) => !it.header || (a[i + 1] && !a[i + 1].header));
    out.viewItems = (v.viewItems || []).filter((x, i) => lab.has('view.' + Panel.VIEW[i][0])); out.showView = out.viewItems.length > 0;
    const at = Stage.INFO.rays; out.infoFormulas = (v.infoFormulas || []).filter((x, i) => at[i] <= lab.stage);
    if (el) { const specs = el.fields(); out.selFields = out.selFields.filter((f, i) => this.fieldShown(el, specs[i].key));
      const chips = (el instanceof Lens && lab.has('chip.lens')) || (el instanceof Mirror && lab.has('chip.mirror')); out.selChips = chips ? v.selChips.slice(0, (v.selChips.findIndex((c, i) => i > 0 && c.isHead) + 1 || v.selChips.length + 1) - 1) : []; out.hasChips = out.selChips.length > 0;
      if (el instanceof Block) out.selNote = 'Light bends at each face where it goes in or out.'; if (el instanceof Lens && !el.real) out.selNote = String(out.selNote || v.selNote).replace(' Tick Real to see what a glass one does.', '').replace(', it turns diverging', lab.has('add.lens-') ? ', it turns diverging' : ', it turns into another kind of lens'); if (el instanceof Mirror) out.selNote = String(out.selNote || v.selNote).replace(' Tick Real to see what a truly spherical one does.', ''); }
    out.showImages = lab.has('images') || b.scene.els.some((e) => e.emits && !(e instanceof Laser));
    if (!lab.has('equation')) out.imageList = out.imageList.map((r) => ({ ...r, hasTex: false, hasM: false })); else if (!lab.has('m')) out.imageList = out.imageList.map((r) => ({ ...r, hasM: false, texSp: String(r.texSp).replace(/,$/, '') })); }

  // ---- what Waves and Polarization share ----
  common() { const lab = this.lab, app = this.app, st = app.state, mode = lab.mode, list = lab.presetsOf(mode), key = lab.presetKey[mode], cur = MODE_PRESET(key), home = lab.atHome;
    // the note under the name stands only while it is true, and gives nothing away that is hidden or covered; for a set-up that
    // came in the link, "changed" means changed from that
    const sealed = [...lab.cover].some((w) => Cover.WORDS[w][0] === mode) || ['wavelength', 'meters'].some((w) => lab.hideKeys.has(w) && Cover.WORDS[w][0] === mode), moved = home ? lab.homeChanged : lab.presetChanged;
    const note = !lab.note ? '' : home && moved ? 'Changed. Start over goes back to the set-up of this link.' : home && !cur ? '' : !cur || lab.presetChanged ? (home ? '' : 'Changed from a preset; Start over goes back to it.') : (lab.values && !sealed) || cur.values === false ? cur.note : 'The values are hidden: predict first. The note comes back with them.';
    const menuItems = [['←', 'All sims', () => { try { window.open('../', '_blank', 'noopener'); } catch (e) {} }], ['ⓘ', 'Info', () => app.setState((s) => ({ showInfo: !s.showInfo, menuOpen: false }))],
      ['↺', 'Start over', () => { lab.restart(); app.setState({ menuOpen: false }); }], ['↗', 'Share link', () => app.setState({ showShare: true, menuOpen: false, shareCopied: false, shareHide: !lab.values })],
      ['🐞', 'Submit bug', () => app.setState({ showBug: true, menuOpen: false, bugText: '', bugEmail: '', bugResult: '', bugSending: false })]].filter((r) => !lab.task || ['Info', 'Start over', 'Submit bug'].includes(r[1]));
    const row = (a) => "display:flex;align-items:center;gap:8px;width:100%;font-family:'Source Sans 3',sans-serif;font-size:12.5px;font-weight:600;color:#dbe6ef;background:" + (a ? 'rgba(191,138,30,0.36)' : 'transparent') + ';border:none;border-radius:7px;padding:8px 9px;cursor:pointer;text-align:left;';
    const side = (a) => "display:flex;align-items:center;gap:9px;width:100%;font-family:'Source Sans 3',sans-serif;font-size:13px;font-weight:600;color:#dbe6ef;background:" + (a ? 'rgba(191,138,30,0.36)' : 'rgba(255,255,255,0.05)') + ';border:1px solid ' + (a ? 'rgba(224,184,90,0.6)' : 'rgba(255,255,255,0.08)') + ';border-radius:8px;padding:9px 11px;cursor:pointer;text-align:left;';
    return { menuItems: menuItems.map(([icon, label, onClick]) => ({ icon, label, onClick: () => { onClick(); app.refresh(); }, rowStyle: row(label === 'Info' && st.showInfo), sideStyle: side(label === 'Info' && st.showInfo), dotStyle: 'display:inline-block;width:7px;height:7px;flex:none;' })),
      hideLabel: lab.values ? 'Hide values' : 'Show values', hideTitle: lab.values ? 'Hide every computed number (the cursors and meters stay), to work them out first' : 'Show the computed numbers again', onToggleHide: app.run(() => lab.hide(lab.values)),
      presetName: (cur ? cur.label : home ? 'Set-up of this link' : 'Your own set-up') + (moved ? ' (changed)' : ''), presetNote: note, hasPresetNote: !!note, presetsOpen2: !!st.presets2, onTogglePresets2: () => app.setState((s) => ({ presets2: !s.presets2, menuOpen: false })), onClosePresets2: () => app.setState({ presets2: false }),
      presetItems2: list.map((p) => ({ label: p.label, title: (lab.values && !sealed) || p.values === false ? p.note : '', style: UI.row + (p.key === key ? 'background:#f6f0db;' : ''), onClick: () => { lab.load(p.key); app.setState({ presets2: false }); app.refresh(); } })),
      showPresets2: !lab.task && !lab.staged, onStartOver: app.run(() => lab.restart()), startOverTitle: lab.task ? 'Back to how this task started' : home ? 'Back to the set-up of this link' : 'Back to the preset as it was',
      undoStyle: UI.step(lab.canUndo), redoStyle: UI.step(lab.canRedo), onUndo: app.run(() => lab.undo()), onRedo: app.run(() => lab.redo()), }; }
  // a number box: { label, tex, unit, slider (0..1000 for log fields), text, onSlide, onType, open, locked }
  field(group, f, si, word) { const lab = this.lab, app = this.app, shown = si * f.k, d = app.state.draft2, key = group + '.' + f.key, lk = lab.task && (lab.locked(f.lock) || lab.locked(word) || lab.locked(word + '.' + f.key));
    const toSlider = (x) => (f.log ? Math.round(1000 * Math.log(x / f.min) / Math.log(f.max / f.min)) : x), fromSlider = (s) => (f.log ? f.min * Math.pow(f.max / f.min, s / 1000) : s);
    const dec = Math.max(0, Math.min(4, -Math.floor(Math.log10(f.step) + 1e-9))), text = d && d.key === key ? d.text : Fmt.num(shown, dec).replace('−', '-');
    return { label: f.label, aria: A11y.name(f.label, f.unit), said: A11y.words(text + ' ' + (f.unit || '')), ariaDn: f.label + ', smaller', ariaUp: f.label + ', larger', tex: f.tex, unit: f.unit, unitText: lk ? '' : f.unit, min: f.log ? 0 : f.min, max: f.log ? 1000 : f.max, step: f.log ? 1 : f.step, nmin: f.min, nmax: f.max, nstep: f.step, slider: String(toSlider(Num.clamp(shown, f.min, f.max))), text, open: !lk, locked: !!lk, lockedText: Fmt.num(shown, dec) + (f.unit ? ' ' + f.unit : ''), lockedTitle: 'Fixed for this task',
      onSlide: (e) => { let v = fromSlider(Number(e.target.value)); const p = Math.pow(10, dec); v = Math.round(v * p) / p; lab.setField(group, f.key, v); app.setState({ draft2: null }); app.refresh(); },
      ...typedBox(app, { min: f.wrap ? -2 * f.wrap : f.min, max: f.wrap ? 3 * f.wrap : f.max, step: f.step }, 'draft2', (text) => ({ key, text }), (v) => lab.setField(group, f.key, v)) }; }
  chips(list, on, pick, lockWord) { const lab = this.lab, app = this.app, lk = lab.task && (lab.locked(lockWord) || lab.locked(lockWord + '.kind')); return list.map(([k, label, title]) => ({ label, title: title || '', style: MUI.chip(on(k), lk && !on(k)), onClick: app.run(() => { if (!lk) pick(k); }) })); }
  // a read-out row: { tex, val, what, valStyle, onPeek }; hidden values read •••, and in the open bench a click shows that one
  // (sealed: worked out from something the link covers or a task hides; no click shows it)
  row(word, tex, val, what, sealed) { const lab = this.lab, app = this.app; if (sealed) return { tex, val: '•••', what: 'Covered: work it out first', valStyle: MUI.val(true, false), onPeek: () => {} }; const hid = lab.hidden(word) && !lab.peeks.has(word); return { tex, val: hid ? '•••' : val, what: hid ? (lab.task ? what + ' (hidden in this task)' : what + ' (click to show)') : what, valStyle: MUI.val(hid, !lab.task), ...(hid && !lab.task ? { role: 'button', tab: '0', aria: 'Hidden. Show ' + A11y.tex(tex) } : {}), onPeek: app.run(() => { if (hid) lab.peek(word); }) }; }

  // ---- Waves ----
  waves() { const lab = this.lab, app = this.app, w = lab.setup.waves, m = lab.waves, D = m.derived(), ap = w.ap, src = w.src, len = ModePanel.len,
      // an angle in degrees, or in mrad / µrad when a degree would round it away
      deg = (x) => { const r = Math.abs(x) * Math.PI / 180; if (Math.abs(x) >= 0.05) return Fmt.num(x, Math.abs(x) < 1 ? 3 : 2) + '°'; const v = r < 1e-3 ? r * 1e6 : r * 1e3; return Fmt.num(v, v < 10 ? 2 : 1) + (r < 1e-3 ? ' µrad' : ' mrad'); };
    const seal = lab.secret('wavelength'), srcs = SRC_KINDS.filter(([k]) => lab.has('src.' + k) || src.kind === k);      // (a covered wavelength covers every number worked out from it; a choice of one is no choice)
    const srcChips = srcs.length < 2 ? [] : this.chips(srcs, (k) => src.kind === k, (k) => lab.choose('src', k), 'source');
    const short = { hene: 'He–Ne', red: '650', green: '532', blue: '450', violet: '405', na: 'Na D' };
    const named = this.chips(Light.NAMED.filter((n) => src.kind !== 'pair' || !n.nm2).map((n) => [n.key, short[n.key], n.label]), (k) => { const n = Light.NAMED.find((x) => x.key === k); return src.kind !== 'white' && Math.abs(src.nm - n.nm) < 0.05 && (!n.nm2 || (src.kind === 'two' && Math.abs(src.nm2 - n.nm2) < 0.05)); }, (k) => lab.choose('named', k), 'wavelength');
    const apChips = this.chips(AP_KINDS.filter(([k]) => lab.has('ap.' + k) || ap.kind === k), (k) => ap.kind === k, (k) => lab.choose('ap', k), 'aperture');
    const fields = [];
    if (src.kind !== 'white') fields.push(this.field('src', FIELDS.src[0], src.nm, 'source')); if (src.kind === 'two') fields.push(this.field('src', FIELDS.src[1], src.nm2, 'source')); if (src.kind === 'pair') fields.push(this.field('src', FIELDS.src[2], src.sep, 'source'));
    if (seal) fields.forEach((f, i) => { if (FIELDS.src[i] && FIELDS.src[i].unit === 'nm') Object.assign(f, { open: false, locked: true, unitText: '', lockedText: '?', text: '', slider: '', lockedTitle: 'Covered: measure it first' }); });
    for (const f of FIELDS[ap.kind]) fields.push(this.field('ap', f, ap[f.key], 'aperture'));
    fields.push(this.field('screen', FIELDS.screen[0], w.L, 'screen'));
    const layers = [['envelope', 'Envelope', 'Show the single-slit envelope over the pattern, dashed'], ['orders', 'Orders m', 'Mark the bright fringes, mλ = d sin θ (and the first dark ring of a hole)'], ['minima', 'Dark fringes', 'Mark the dark fringes of one slit, mλ = a sin θ. Here m is the dark fringe number: 1 for the first dark place on each side'], ['angles', 'θ and Δr', 'The angle to cursor A and the path difference there'], ['waves', 'Top view', 'The waves leaving the aperture, seen from above (λ drawn far larger than real)']]
      .filter(([k]) => (k !== 'envelope' || ['double', 'multi', 'grating'].includes(ap.kind)) && lab.shows(k) && (lab.has('layer.' + k) || w.show[k]));
    const layerChips = this.chips(layers, (k) => w.show[k], (k) => lab.choose('layer', k), 'layers');
    const rows = [], R = (word, tex, val, what) => { if (lab.has('row.' + word)) rows.push(this.row(word, tex, val, what, seal && word !== 'missing')); }, K = ap.kind;
    if (K === 'single' || K === 'wire') { R('angle', '\\theta_1', deg(D.theta1), 'The first dark fringe: λ = ' + (K === 'wire' ? 'w' : 'a') + ' sin θ₁'); R('position', 'y_1', D.firstDark == null ? Fmt.none : len(D.firstDark), 'Where it lands: y₁ = L tan θ₁');
      R('width', '2y_1', D.centralWidth == null ? Fmt.none : len(D.centralWidth), 'The width of the central maximum (dark to dark)'); }
    else if (K === 'hole') { R('angle', '\\theta_1', deg(D.airyAngle), 'The first dark ring: sin θ₁ = 1.22 λ/D'); R('position', 'r_1', len(D.airyRadius), 'Its radius on the screen: r₁ = L tan θ₁');
      if (D.separation != null) { R('angle', '\\theta_R', Fmt.num(D.rayleigh * 1e6, 2) + ' µrad', 'Rayleigh’s limit θ_R = 1.22 λ/D: the smallest angle between two sources that can be told apart'); R('separation', '\\alpha', Fmt.num(D.separation * 1e6, 2) + ' µrad = ' + Fmt.num(D.separationArcsec, 2) + '″', 'The angle between the two sources (a setting)');
        R('resolved', '\\alpha/\\theta_R', Fmt.num(D.ratio, 3) + ' · ' + D.resolved, 'Resolved when α is at least θ_R'); } }
    else { R('angle', '\\theta_1', deg(D.theta1), 'The first bright fringe beside the center: λ = d sin θ₁'); R('position', 'y_1', D.y1 == null ? Fmt.none : len(D.y1), 'Where it lands: y₁ = L tan θ₁');
      if (K !== 'grating') R('spacing', '\\lambda L/d', len(D.fringeSpacing), 'The fringe spacing for small angles, Δy = λL/d');
      else { R('orders', 'm_{max}', String(D.maxOrder), 'The highest order there is: m ≤ d/λ'); if (D.lines) { for (const ln of D.lines.slice(0, 2)) R('separation', '\\Delta y_{' + ln.m + '}', len(ln.dy) + (lab.hidden('resolved') ? '' : ln.resolved ? ' · resolved' : ' · not resolved'), 'How far apart the two lines are in order ' + ln.m + '; resolved when R = mN ≥ λ/Δλ = ' + Fmt.num(ln.needed, 0)); } }
      if (K !== 'grating' && D.envelopeZero != null) R('envelope', 'y_{\\text{envelope}}', len(D.envelopeZero), 'Where on the screen the pattern of one slit alone is first dark: a sin θ = λ, then y = L tan θ');
      if (D.missing && D.missing.length) R('missing', '\\text{missing}', 'm = ' + D.missing.slice(0, 3).join(', '), 'Orders that land on a dark fringe of the envelope (d/a is a whole number)');
      if (D.smallAngleError != null && Math.abs(D.smallAngleError) > 0.01) R('spacing', '\\lambda L/d \\text{ vs } y_1', Fmt.num(D.smallAngleError * 100, 1) + '%', 'How far the small-angle formula Δy = λL/d is off here: use mλ = d sin θ and y = L tan θ'); }
    if (!D.farField) R('fresnel', 'F', Fmt.num(D.fresnelNumber, 2), 'Fresnel number (a/2)²/(λL): the far-field formulas need it well under 1. Move the screen back.');
    const readNote = D.farField ? (w.lens ? 'a lens brings the far field to the screen' : 'far field: the formulas hold') : 'screen too close for these formulas';
    const bar = apChips.map((c) => ({ ...c }));
    return { modeBar: bar, modeBarHead: 'Aperture', srcChips, namedChips: src.kind === 'white' || seal || !lab.has('named') ? [] : named, hasNamed: src.kind !== 'white' && !seal && lab.has('named'), hasSrc: srcChips.length > 0, mfields: fields, layerChips, hasLayers: layerChips.length > 0,
      lensChips: K === 'hole' ? this.chips([['lens', 'Lens at the aperture (screen at its focus)']], () => w.lens, () => lab.choose('lens', !w.lens), 'aperture') : [], hasLens: K === 'hole',
      readRows: rows, readHead: 'What the formulas give', readNote, hasPolBlocks: false, hasWaveBlocks: true,
      toolBtns: [{ label: '📏 Cursors: ' + (lab.cursors.on ? 'on' : 'off'), title: lab.cursors.on ? 'Two cursors, A and B, are on the screen: drag them. Press to put them away' : 'Two cursors to measure positions on the screen: press, then drag them', style: UI.tool(lab.cursors.on), onClick: app.run(() => lab.toggleCursors()) },
        { label: '☀−', title: 'Darker (the brightness stays put when you change the aperture, so a narrower slit really looks dimmer)', style: UI.tool(), ...this.hold('sun-', () => lab.setField('view', 'exposure', lab.setup.waves.view.exposure - 1)) },
        { label: 'Auto', title: 'Set the brightness from the brightest part of the screen now, as a camera would' + (w.view.exposure ? ' (now ' + Fmt.signed(w.view.exposure, 1) + ' stops)' : ''), style: UI.tool(), onClick: app.run(() => { lab.edit((s) => { const mm = new WaveModel(s.waves), v = s.waves.view; v.ref = mm.pixelPeak(v.center - v.range, v.center + v.range, 532); v.exposure = 0; }); }) },
        { label: '☀+', title: 'Brighter: faint fringes show', style: UI.tool(), ...this.hold('sun+', () => lab.setField('view', 'exposure', lab.setup.waves.view.exposure + 1)) }].map((t) => ({ hold: '', ...t })),
      zoomBtns: [['−', 'Show more of the screen', () => lab.zoomScreen(1 / 1.6), 'wzoom-'], ['⤡', 'Center on the middle of the pattern, and show all of its middle', () => lab.edit((s) => { s.waves.view.center = 0; lab.showPattern(s.waves); })], ['+', 'Show less of the screen, larger', () => lab.zoomScreen(1.6), 'wzoom+']].map(([label, title, fn, key]) => (key ? { label, title, style: UI.zoom, ...this.hold(key, fn) } : { label, title, style: UI.zoom, hold: '', onClick: app.run(fn) })),
      zoomPct: app.narrow ? '' : '±' + ModePanel.len(w.view.range) }; }
  static len(m) { return ModeRenderer.len(m, 3); }
  // a stepper that keeps going while held: { hold, onClick } (the app's holdBtn; a stand-in in the node tests)
  hold(key, fn) { const app = this.app; if (app.holdBtn) return app.holdBtn(key, fn); return { hold: key, onClick: () => { fn(); if (app.refresh) app.refresh(); } }; }

  // ---- Thin films ----
  // a number row with − and + that keep going while held, a slider and a typed box (never rewritten while typed)
  filmField(f, word) { const lab = this.lab, F = lab.setup.film, shown = Num.r6(F[f.key] * f.k), base = this.field('film', f, F[f.key], word), dec = Math.max(0, -Math.floor(Math.log10(f.step) + 1e-9));
    const step = (sgn) => () => { const now = lab.setup.film[f.key] * f.k, v = Math.round((Math.round(now / f.step) * f.step + sgn * f.step) * 1e6) / 1e6; if (v < f.min - 1e-9 || v > f.max + 1e-9) return false; const ok = lab.setField('film', f.key, Num.clamp(v, f.min, f.max)); this.app.setState({ draft2: null }); return ok; };
    const dn = this.hold('film-' + f.key + '-', step(-1)), up = this.hold('film-' + f.key + '+', step(1));
    return { ...base, holdDn: dn.hold, holdUp: up.hold, onDn: dn.onClick, onUp: up.onClick, stepStyle: 'font-size:12px;font-weight:700;line-height:1;width:20px;height:20px;padding:0;border-radius:5px;cursor:pointer;border:1px solid #d3d8dd;background:#fff;color:#525a63;', chips: [], hasChips: false, lockedText: Fmt.num(shown, dec) + (f.unit ? ' ' + f.unit : '') }; }
  film() { const lab = this.lab, app = this.app, F = lab.setup.film, m = lab.film, o = m.o, ph = m.ph, fl = m.flips, rows = [], R = (word, tex, val, what) => rows.push(this.row(word, tex, val, what)), FF = (k) => FIELDS.film.find((x) => x.key === k);
    const look = this.chips([['one', 'One thickness', 'A cross-section of the film: the two reflections, and which one flips'], ['wedge', 'Wedge', 'A film that gets thicker from one end to the other: fringes'], ['patch', 'Iridescence', 'A soap bubble or an oil slick seen from a fixed eye: the color changes with angle and thickness']], (k) => F.look === k, (k) => lab.choose('look', k), 'look');
    const mats = { 1: ['air', 'water', 'glass'], 2: ['soap', 'oil', 'mgf2', 'air'], 3: ['air', 'water', 'glass'] }, words = { 1: 'above', 2: 'film', 3: 'below' };
    const filmRows = [1, 2, 3].map((i) => { const fr = this.filmField(FF('n' + i), words[i]), lk = lab.task && (lab.locked(words[i]) || lab.locked(words[i] + '.n' + i) || lab.locked('n' + i) || lab.locked('indices') || lab.locked('swap'));
      const chips = mats[i].map((k) => { const mt = Film.material(k); return { label: mt[1], aria: mt[1] + ' ' + ['above the film', 'as the film', 'below the film'][i - 1], title: mt[1] + ': n = ' + Fmt.fix(mt[2], 2), style: MUI.chip(F['m' + i] === k, lk && F['m' + i] !== k), onClick: app.run(() => { if (!lk) lab.choose('material', i + ':' + k); }) }; });
      return { ...fr, label: ['Above', 'Film', 'Below'][i - 1], title: ['What is above the film', 'The film', 'What is below the film'][i - 1], aria: 'Index of refraction ' + ['above the film', 'of the film', 'below the film'][i - 1], chips, hasChips: true, open: fr.open && !lk, locked: fr.locked || !!lk }; });
    const more = [this.filmField(FF('t'), 'film'), this.filmField(FF('theta'), 'view'), ...(F.look === 'wedge' ? [this.filmField(FF('span'), 'wedge')] : []), this.filmField(FF('nm'), 'light')];
    const light = this.chips([['white', 'White'], ['laser', 'Laser']], (k) => F.light === k, (k) => lab.choose('light', k), 'light');
    const short = { t: 'Thickness', theta: 'Angle', span: 'Thickest', nm: F.light === 'white' ? 'Shown' : 'Color' };
    more.forEach((r, i) => { const key = ['t', 'theta', ...(F.look === 'wedge' ? ['span'] : []), 'nm'][i]; r.title = r.label + (key === 'nm' && F.light === 'white' ? ': white light has every color; this is the one the waves picture and the result are for' : ''); r.label = short[key]; if (key === 'span') r.tex = ''; r.slide = true; r.chips = []; });
    more.push({ label: 'Light', tex: '', title: 'White light (every color) or a laser (one color)', slide: false, open: false, locked: false, chips: light, unit: '', lockedText: '' });
    const swapLocked = lab.task && (lab.locked('indices') || lab.locked('swap') || lab.locked('above') || lab.locked('below') || lab.locked('n1') || lab.locked('n3'));
    // the flips, in words: the idea the whole mode is about
    const hf = lab.hidden('flips') && !lab.peeks.has('flips'), peekable = hf && !lab.task ? { role: 'button', tab: '0' } : {}, line = (where, at, a, b) => { const up = at === 'flip', none = at === 'none';
      return { head: where + ' (' + Fmt.fix(a, 2) + ' → ' + Fmt.fix(b, 2) + '):', text: hf ? '•••' : none ? 'the same n: no reflection' : up ? 'off a higher n: flipped, shifted ½λ' : 'off a lower n: not flipped',
        style: 'font-size:11.5px;line-height:1.35;color:' + (hf ? '#66707a' : none ? '#66707a' : up ? '#b8325a' : '#23804f') + ';', ...peekable, onPeek: app.run(() => { if (hf) lab.peek('flips'); }) }; };
    const flipLines = [line('Top', fl.top, o.n1, o.n2), line('Bottom', fl.bottom, o.n2, o.n3)];
    const cond = Film.condition(o), one = fl.count === 1, condText = !fl.both ? 'only one surface reflects: no interference' : (one ? 'bright when 2n₂t = (m + ½)λ, dark when 2n₂t = mλ' : 'bright when 2n₂t = mλ, dark when 2n₂t = (m + ½)λ');
    flipLines.push({ head: 'Flips: ' + (hf ? '•••' : fl.count + '.'), text: hf ? '' : condText.charAt(0).toUpperCase() + condText.slice(1), style: 'font-size:11.5px;line-height:1.35;color:#3a414a;font-weight:600;', ...peekable, onPeek: app.run(() => { if (hf) lab.peek('flips'); }) });
    const pct = (x) => Fmt.num(x * 100, x < 0.1 ? 2 : 1) + '%';
    R('path', '\\lambda/n_2', Fmt.num(ph.lambdaFilm, 0) + ' nm', 'The wavelength inside the film: λ/n₂');
    if (ph.theta2 != null && F.theta > 0) R('path', '\\theta_2', Fmt.num(ph.theta2, 1) + '°', 'The angle inside the film: n₁ sin θ₁ = n₂ sin θ₂');
    R('path', F.theta > 0 ? '2n_2t\\cos\\theta_2' : '2n_2t', ph.theta2 == null ? Fmt.none : Fmt.num(ph.opd, 0) + ' nm = ' + Fmt.num(ph.waves, 2) + ' λ', 'Ray 2’s extra path, in wavelengths in air (the same number as 2t in film wavelengths)');
    R('verdict', '\\text{result}', ph.verdict === 'bright' ? 'in step: bright' : ph.verdict === 'dark' ? 'out of step: dark' : ph.verdict, 'Ray 2 against ray 1, flips counted: in step (bright), half a wavelength out (dark), or in between');
    R('reflectance', 'R', pct(m.Rnow.R), 'The share of the light reflected, every reflection counted (Fresnel, unpolarized)');
    if (F.light === 'white') R('colour', '\\lambda_{\\text{peak}}', Fmt.num(Film.brightest(o), 0) + ' nm', 'The color the film reflects most, between 380 and 750 nm');
    const graph = this.chips([['lambda', 'Graph: λ'], ['thickness', 'Graph: t']], (k) => F.graph === k, (k) => lab.choose('graph', k), 'graph').map((c, i) => ({ ...c, title: i ? 'The graph: reflected light against thickness, for λ' : 'The graph: reflected light against wavelength, for this thickness' }));
    return { modeBar: [...look, ...graph], modeBarHead: 'Look', srcChips: [], hasSrc: false, namedChips: [], hasNamed: false, mfields: [], hasLens: false, lensChips: [], filmRows, filmMore: more, flipLines,
      onSwap: app.run(() => { if (!swapLocked) lab.choose('swap'); }), canSwap: !swapLocked, swapTitle: 'Swap the media above and below the film: watch the flips and the condition change',
      layerChips: [], hasLayers: false, readRows: rows, readHead: 'What the formulas give', readNote: F.theta > 0 ? 'at θ₁ = ' + Fmt.num(F.theta, 0) + '°' : 'near-normal incidence', hasPolBlocks: false, hasWaveBlocks: false, toolBtns: [], zoomBtns: [], zoomPct: '' }; }

  // ---- Polarization ----
  pol() { const lab = this.lab, app = this.app, p = lab.setup.pol, m = lab.pol, refl = p.scene === 'reflect', rows = [], R = (word, tex, val, what) => { if (lab.has('row.' + word)) rows.push(this.row(word, tex, val, what, lab.cover.has('meters') && ['out', 'reflectance', 'polarization'].includes(word))); }, pct = (x) => Fmt.num(x * 100, x < 0.1 ? 2 : 1) + '%';
    const sceneChips = !lab.has('reflect') ? [] : this.chips([['chain', 'In a line'], ['reflect', 'Reflection']], (k) => p.scene === k, (k) => lab.choose('scene', k), 'scene');
    const viewChips = refl || !lab.has('view3d') ? [] : this.chips([['2d', '2D'], ['3d', '3D']], (k) => p.view === k, (k) => lab.setView(k), 'view');
    const bar = [...sceneChips, ...viewChips];
    if (refl) { const r = p.reflect, d = m.derived();
      const fields = [this.field('reflect', FIELDS.reflect[0], r.theta, 'surface'), this.field('reflect', FIELDS.reflect[1], r.n2, 'surface')];
      R('brewster', '\\theta_B', Fmt.num(d.thetaBrewster, 2) + '°', 'Brewster’s angle: tan θ_B = n₂/n₁'); if (d.thetaRefracted != null) R('angle', '\\theta_2', Fmt.num(d.thetaRefracted, 2) + '°', 'The refracted ray: n₁ sin θ₁ = n₂ sin θ₂');
      R('reflectance', 'R_s', pct(d.Rs), 'Of light polarized with E out of the page (s), the share reflected'); R('reflectance', 'R_p', pct(d.Rp), 'Of light polarized with E in the page (p), the share reflected');
      R('polarization', '\\text{reflected}', d.reflected.polarization === 'partial' ? 'partly polarized (' + Fmt.num(d.reflected.dop * 100, 0) + '% s)' : d.reflected.polarization === 's' ? 'all s' : d.reflected.polarization, 'What kind of light the reflection is');
      return { modeBar: bar, modeBarHead: '', srcChips: this.chips([['unpol', 'Unpolarized'], ['s', 's (E out of page)'], ['p', 'p (E in page)']], (k) => r.src === k, (k) => lab.choose('light', k), 'source'), hasSrc: true,
        namedChips: this.chips(MATERIALS2.map(([k, l, n]) => [k, l + ' ' + n]), (k) => Math.abs(MATERIALS2.find((x) => x[0] === k)[2] - r.n2) < 5e-4, (k) => lab.choose('material', k), 'material'), hasNamed: true,
        mfields: fields, layerChips: this.chips([['glasses', 'Polarizing sunglasses']], () => r.glasses, () => lab.choose('glasses'), 'glasses'), hasLayers: true, lensChips: [], hasLens: false,
        readRows: rows, readHead: 'What the formulas give', readNote: 'Fresnel equations, air to n₂', ...this.polBlocks([]), toolBtns: [], zoomBtns: [], zoomPct: '' }; }
    const els = p.els, srcFields = []; if (p.src.kind === 'linear' || p.src.kind === 'elliptical') srcFields.push(this.field('psrc', FIELDS.psrc[0], p.src.angle, 'source')); if (p.src.kind === 'elliptical') srcFields.push(this.field('psrc', FIELDS.psrc[1], p.src.ratio, 'source'));
    const srcChips = [...this.chips(PSRC_KINDS.filter(([k]) => lab.has('psrc.' + k) || p.src.kind === k), (k) => p.src.kind === k, (k) => lab.choose('psrc', k), 'source'), ...(p.src.kind === 'circular' || p.src.kind === 'elliptical' ? this.chips([['cw', '↻ clockwise'], ['ccw', '↺ counter']], (k) => p.src.turn === k, (k) => lab.choose('turn', k), 'source') : [])];
    const d = m.derived(); els.slice(0, 6).forEach((e, i) => { const c = m.parts(i); if (c && c.kind === 'linear') R('angle', '\\theta_{' + (i + 1) + '}', Fmt.num(c.theta, 1) + '° → cos²θ = ' + Fmt.num(c.fraction, 3), 'The angle between the field that reaches element ' + (i + 1) + ' and its axis; Malus: it passes cos²θ of the light'); else if (c && c.unpolarized) R('angle', '\\theta_{' + (i + 1) + '}', 'unpolarized → ½', 'Unpolarized light: a polarizer passes half, whatever its angle'); });
    R('out', 'I/I_0', pct(d.out), 'What reaches the end, as a share of the source (the last meter reads this too)');
    const last = d.stages[d.stages.length - 1]; R('state', '\\text{out}', last.state + (last.angle != null ? ' at ' + Fmt.num(last.angle, 1) + '°' : '') + (last.turn ? ', ' + (last.turn === 'cw' ? 'clockwise' : 'counterclockwise') : ''), 'What kind of light comes out');
    return { modeBar: bar, modeBarHead: '', srcChips, hasSrc: true, namedChips: [], hasNamed: false, mfields: srcFields, layerChips: this.chips([['components', 'Component picture']], () => p.show.components, () => lab.choose('layer', 'components'), 'layers'), hasLayers: true, lensChips: [], hasLens: false,
      readRows: rows, readHead: 'What the formulas give', readNote: 'Malus: I = I₀ cos²θ', ...this.polBlocks(els),
      toolBtns: !lab.has('run') ? [] : [{ label: lab.clock.playing ? '❚❚ Pause' : '▶ Run', title: lab.clock.playing ? 'Stop the field moving' : 'Let the wave move along (slowed down about 10¹⁵ times)', style: UI.tool(lab.clock.playing), onClick: app.run(() => lab.play()) }],
      zoomBtns: p.view === '3d' ? [['−', 'Zoom out', () => { const z = lab.cam.zoom; lab.cam.zoom = Num.clamp(z / 1.2, 0.5, 2.5); lab.bump(); return lab.cam.zoom !== z; }, 'pzoom-'], ['⤡', 'The usual view', () => { lab.cam = { yaw: -50, pitch: 26, zoom: 1 }; lab.pan3 = { x: 0, y: 0, z: 0 }; lab.bump(); }], ['+', 'Zoom in', () => { const z = lab.cam.zoom; lab.cam.zoom = Num.clamp(z * 1.2, 0.5, 2.5); lab.bump(); return lab.cam.zoom !== z; }, 'pzoom+']].map(([label, title, fn, key]) => (key ? { label, title, style: UI.zoom, ...this.hold(key, fn) } : { label, title, style: UI.zoom, hold: '', onClick: app.run(fn) })) : [], zoomPct: '' }; }
  // the list of elements along the beam, each with its angle, and the buttons that add more
  polBlocks(els) { const lab = this.lab, app = this.app, canAdd = !lab.task || (!lab.locked('add')), allowed = (k) => !lab.allow || lab.allow.includes(k);
    const elRows = els.map((e, i) => { const f = this.field(e.id, FIELDS.pol[0], e.angle, e.id), name = (e.kind === 'polarizer' ? 'P' : e.kind === 'quarter' ? 'Q' : 'H') + els.filter((x, j) => j <= i && x.kind === e.kind).length;
      return { ...f, aria: 'Axis angle of ' + name + ', in degrees', ariaPick: 'Select ' + name, picked: lab.sel === e.id ? 'true' : 'false', ariaRemove: 'Take away ' + name, label: name + (e.kind === 'polarizer' ? ' axis' : ' fast axis'), dot: 'width:9px;height:9px;border-radius:2px;flex:none;background:' + (e.kind === 'polarizer' ? '#8fa6e6' : '#8fe3bd') + ';' + (lab.sel === e.id ? 'outline:2px solid #bf8a1e;' : ''),
        canRemove: lab.canRemove(e.id), onRemove: app.run(() => lab.removePol(e.id)), onPick: app.run(() => lab.select(e.id)) }; });
    const addBtns = canAdd ? PEL_KINDS.filter(([k]) => allowed(k) && lab.has('pel.' + k)).map(([k, l]) => ({ label: '+ ' + l.replace(' plate', '').replace('Quarter-wave', '¼-wave').replace('Half-wave', '½-wave'), title: 'Add a ' + l.toLowerCase() + ' at the end of the beam', style: MUI.chip(false), onClick: app.run(() => lab.addPol(k)) })) : [];
    return { elRows, hasEls: els.length > 0, addBtns, hasAdd: addBtns.length > 0 && els.length < Setup.MAX_POL, hasPolBlocks: lab.setup.pol.scene === 'chain', hasWaveBlocks: false }; }
}

// =====================================================================
// ModePointer -- what a press and a drag on the canvas mean in Waves and
// Polarization (Rays has its own PointerTool). Positions are canvas pixels.
//   Waves: drag cursor A or B (no snapping: a reading, not a lookup); drag
//          the screen or the graph to slide along the screen
//   Polarization: drag an element (or its picture above) round to turn it,
//          1° steps (Shift: 0.5°); in 3D drag elsewhere to turn the view
//          (Shift + drag elsewhere slides it across: Lab.slide);
//          in Reflection drag the light round the point where it lands
// =====================================================================
class ModePointer {
  constructor(lab, renderers) { this.lab = lab; this.R = renderers; this.drag = null; }
  get busy() { return !!this.drag; }
  rend() { return this.lab.mode === 'waves' ? this.R.waves : this.lab.mode === 'film' ? this.R.film : this.R.pol; }
  down(p) { const lab = this.lab, r = this.rend(), h = r.at ? r.at(p) : null, id = h ? h.id : null; this.start = p;
    if (lab.mode === 'waves') { if (id === 'cursorA' || id === 'cursorB') this.drag = { kind: 'cursor', which: id.slice(-1) }; else if (id === 'photo' || id === 'graph') this.drag = { kind: 'pan', y: r.Y(p.x) }; else if (id) { lab.select(id); this.drag = null; } return; }
    if (lab.mode === 'film') { if (!h) return; if (/^peek:/.test(id)) { lab.peek(id.slice(5)); return; } this.drag = { kind: id, h }; this.move(p); return; }
    const pol = lab.setup.pol;
    if (pol.scene === 'reflect') { this.drag = { kind: 'incidence' }; this.move(p); return; }
    if (id && id !== 'source') { const eid = id.replace(':dial', ''); lab.select(eid); if (!lab.task || !lab.locked(eid)) this.drag = { kind: 'turn', id: eid, cx: h.x, cy: h.y }; return; }
    if (lab.is3d) { this.drag = { kind: 'orbit', yaw: lab.cam.yaw, pitch: lab.cam.pitch, last: p }; return; } lab.select(null); }
  move(p) { const d = this.drag, lab = this.lab; if (!d) return false; const r = this.rend();
    if (lab.mode === 'film') return this.filmMove(d, p, r);
    if (d.kind === 'cursor') return lab.moveCursor(d.which, r.Y(p.x));
    if (d.kind === 'pan') { const y = r.Y(p.x); if (Math.abs(y - d.y) > 0) lab.panScreen(y - d.y); return true; }
    if (d.kind === 'turn') { const dx = p.x - d.cx, dy = p.y - d.cy; if (Math.hypot(dx, dy) < 4) return false; let a = Math.atan2(-dx, -dy) * 180 / Math.PI; a = ((a % 180) + 180) % 180; const st = p.shift ? 0.5 : 1; a = Math.round(a / st) * st % 180; return lab.setField(d.id, 'angle', a); }
    if (d.kind === 'orbit' && p.shift) { const ok = lab.slide(r.slideBy(d.last.x, d.last.y, p.x, p.y)); d.last = p; d.yaw = lab.cam.yaw - (p.x - this.start.x) * 0.45; d.pitch = lab.cam.pitch - (p.y - this.start.y) * 0.35; return ok; }   // (Shift+drag on empty space pans)
    if (d.kind === 'orbit') { d.last = p; lab.cam.yaw = d.yaw + (p.x - this.start.x) * 0.45; lab.cam.pitch = Num.clamp(d.pitch + (p.y - this.start.y) * 0.35, -75, 75); lab.bump(); return true; }
    if (d.kind === 'incidence') { const o = r.O || { x: Math.round(r.w * 0.3), y: Math.round(r.h * 0.5) }, ox = o.x, oy = o.y; if (p.y >= oy - 2) return false; let th = Math.atan2(Math.abs(ox - p.x), oy - p.y) * 180 / Math.PI; th = Math.round(th / (p.shift ? 0.1 : 0.5)) * (p.shift ? 0.1 : 0.5); return lab.setField('reflect', 'theta', Num.clamp(th, 0, 89.5)); }
    return false; }
  up() { this.drag = null; }
  // Thin films: drag the incoming ray round the point where it lands (the viewing angle); drag along the wedge or a graph
  // (the thickness, or the wavelength); press or drag on the bubble or slick (that point's thickness and angle)
  filmMove(d, p, r) { const lab = this.lab, h = d.h, F = lab.setup.film, frac = (x) => Num.clamp((x - h.x0) / (h.x1 - h.x0), 0, 1);
    if (d.kind === 'ray') { if (p.y >= h.ay - 2) return false; const th = Math.atan2(Math.abs(h.ax - p.x), h.ay - p.y) / Film.RAD; return lab.setField('film', 'theta', Num.clamp(Math.round(th / (p.shift ? 0.5 : 1)) * (p.shift ? 0.5 : 1), 0, 75)); }
    if (d.kind === 'wedge') return lab.setField('film', 't', Math.round(frac(p.x) * F.span * 1e9));
    if (d.kind === 'graphT') return lab.setField('film', 't', Math.round(frac(p.x) * h.upTo));
    if (d.kind === 'graphL') return lab.setField('film', 'nm', Math.round(380 + 370 * frac(p.x)));
    if (d.kind === 'patch') { const pt = r.pointAt(r.patchGeo(), p.x, p.y); if (!pt || pt.road) return false; return lab.choose('probe', { t: Math.round(pt.t), theta: Math.round(pt.theta) }); }
    return false; }
  cursor(p) { const lab = this.lab, r = this.rend(), h = r.at ? r.at(p) : null, id = h ? h.id : '';
    if (lab.mode === 'waves') return /^cursor/.test(id) ? 'ew-resize' : id === 'photo' || id === 'graph' ? 'grab' : 'default';
    if (lab.mode === 'film') return /^peek:/.test(id) ? 'pointer' : id === 'patch' ? 'crosshair' : id === 'ray' ? 'grab' : id ? 'ew-resize' : 'default';
    if (lab.setup.pol.scene === 'reflect') return 'crosshair'; return id && id !== 'source' ? 'grab' : lab.is3d ? 'move' : 'default'; }
}
