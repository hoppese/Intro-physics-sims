// =====================================================================
// Component -- the page's controller, and deliberately thin. It owns the
// canvas and the frame tick, turns browser events into calls on the
// PointerTool and the Workbench (Rays) or the ModePointer and the Lab (Waves,
// Polarization), and asks the renderers and the panels to show the result.
// Inside a frame with task=1 it speaks the task protocol (Bridge).
// Nothing about optics is decided here.
// =====================================================================
class Component extends DCLogic {
  state = { menuOpen: false, addOpen: false, presetsOpen: false, viewOpen: false, showInfo: false, showShare: false, shareCopied: false, shareHide: false,
    showBug: false, bugText: '', bugEmail: '', bugSending: false, bugResult: '', draft: null, draft2: null, presets2: false };
  big = false;
  _obBig = /[?&]big=1(&|$)/.test((typeof location !== 'undefined' && location.search) || '');
  lab = new Lab();
  bench = this.lab.bench;                       // the ray bench (a Workbench, with a task's rules when there is a task)
  tool = new PointerTool(this.bench);
  renderer = new Renderer();
  panel = new Panel(this);
  modePanel = new ModePanel(this);
  modeRenderers = { waves: new WaveRenderer(), pol: new PolRenderer(), film: new FilmRenderer() };
  mpointer = new ModePointer(this.lab, this.modeRenderers);
  shown = '';            // what the side panel last showed (see `stamp`)
  live = false;          // something on the canvas is changing by itself (a notice fading, the field moving)

  renderVals() { const base = this.panel.all(); return (this.vals = { ...base, ...this.modePanel.all(base) }); }
  // the picture in words, for a screen reader (07-a11y.js): what is on the bench as the panel shows it
  scene() { const v = this.vals || {}, b = this.bench, n = (x) => Fmt.num(x, 1);
    if (this.rays) return A11y.words((b.scene.els.length ? 'Rays, seen from the side. ' + b.scene.els.map((e) => b.scene.label(e) + ' at x ' + n(e.x) + ', y ' + n(e.y) + ' cm' + (e.angle ? ', turned ' + n(e.angle) + '°' : '')).join('; ') + '.' : 'The bench is empty.') + (b.hidden ? ' The rays are hidden.' : '') + (v.hasSel ? ' Selected: ' + v.selLabel + '.' : ''));
    const say = (f) => A11y.list((f || []).filter((x) => x.said).map((x) => ({ label: (x.aria || x.label).replace(/, in .*$/, ''), text: x.said })));
    const what = { waves: 'Light through ' + ((v.modeBar || []).find((c) => /--lit:1/.test(c.style)) || { label: 'an opening' }).label.toLowerCase() + ', and the pattern on the screen. ', pol: 'Light along a line of polarizers and wave plates, or reflected from a surface. ', film: 'A thin film and the light its two surfaces reflect. ' }[this.lab.mode] || '';
    return A11y.words((v.presetName ? v.presetName + '. ' : '') + what + [say(v.mfields), say(v.filmRows), say(v.filmMore), v.hasPolBlocks ? say(v.elRows) : ''].filter(Boolean).join(', ') + '.'); }

  // ---- lifecycle ----
  componentDidMount() { window.__opticsLab = this; let link = null;
    // (the bundle's template has no <title>: without this the browser tab shows the bare address)
    if (!document.title) document.title = 'Optics Bench';
    try { link = TaskLink.read(); this.lab.open(link); } catch (e) { console.error(e); if (this.bench.scene.isEmpty) this.bench.loadPreset('lens'); }
    if (link && link.task && this.framed) { this.bridge = new Bridge(this.lab, (m) => { try { window.parent.postMessage(m, '*'); } catch (e) {} }, () => document.querySelector('[data-bench-card]'));
      window.addEventListener('message', this.onMessage); this.bridge.start();
      const watch = () => { const card = document.querySelector('[data-bench-card]'); if (!card) { setTimeout(watch, 200); return; } try { this.sizeObs = new ResizeObserver(() => this.bridge.size()); this.sizeObs.observe(card); } catch (e) {} this.bridge.size(); };
      watch(); }
    window.addEventListener('resize', this.onResize);
    if (link && link.info && !link.task) this.setState({ showInfo: true });
    this.bench.history.clear();
    this.a11y = A11y.start({ canvas: () => this.canvas, scene: () => this.scene(), busy: () => !!(this.rays ? this.tool.busy : this.mpointer.busy), notice: () => (this.rays ? this.bench.notice : this.lab.notice) });
    this.publish(); this.refresh(); }
  componentDidUpdate() { this.publish(); }
  componentWillUnmount() { if (this.a11y) this.a11y.stop(); this.hold.stop(); clearInterval(this.timer); this.started = false; for (const [type, fn] of this.windowEvents()) window.removeEventListener(type, fn); window.removeEventListener('message', this.onMessage); window.removeEventListener('resize', this.onResize); if (this.sizeObs) this.sizeObs.disconnect(); }
  windowEvents() { return [['pointermove', this.onMove], ['pointerup', this.onUp], ['pointercancel', this.onUp], ['keydown', this.onKeyDown], ['blur', this.onWindowBlur],
    ['pointerdown', this.holdDown], ['pointermove', this.holdMove], ['pointerup', this.holdUp], ['pointercancel', this.holdUp], ['blur', this.holdUp], ['keydown', this.holdKey], ['keyup', this.holdKeyUp], ['contextmenu', this.holdMenu], ['focusout', this.holdUp]]; }

  // ---- steppers that keep going while held (74-hold.js). A button with data-hold="<key>" runs holdActions[key] (set by
  // the panels each time they are drawn, so it is always the step for the bench as it is now). Pointer: the press steps
  // and the click after it does nothing; keyboard: Enter or Space down on the button steps and repeats until it comes up.
  // A click with no press before it (a script's click()) is one step. ----
  hold = new Hold();
  holdActions = {};
  holdBtn(key, fn) { this.holdActions[key] = fn; return { hold: key, onClick: (e) => { if ((!e || e.detail === 0) && !this.hold.on) { fn(); this.refresh(); } } }; }
  holdOf(e) { const b = e && e.target && e.target.closest ? e.target.closest('[data-hold]') : null; return b && b.dataset.hold ? b.dataset.hold : null; }
  holdStart(k, src) { if (!this.holdActions[k]) return; this.hold.start(k, () => { const fn = this.holdActions[k], r = fn ? fn() : false; this.refresh(); return r; }, src); }
  holdDown = (e) => { const k = this.holdOf(e); if (!k || (e.button != null && e.button !== 0)) return; e.preventDefault(); this.holdStart(k, 'pointer'); };
  holdMove = (e) => { if (this.hold.on && this.hold.src === 'pointer' && this.holdOf(e) !== this.hold.key) this.hold.stop(); };
  holdUp = () => { this.hold.stop(); };
  holdKey = (e) => { const k = this.holdOf(e); if (!k || (e.key !== 'Enter' && e.key !== ' ')) return; e.preventDefault(); e.stopPropagation(); if (!e.repeat) this.holdStart(k, 'key'); };
  holdKeyUp = (e) => { if (this.hold.src === 'key' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); this.hold.stop(); } };
  holdMenu = (e) => { if (this.holdOf(e)) e.preventDefault(); };
  onMessage = (e) => { if (!this.bridge || e.source !== window.parent) return; if (this.bridge.receive(e.data)) this.refresh(); };
  onResize = () => { if (this.bridge) this.bridge.size(); if (this.lab.mode === 'film') this.refresh(); };
  get rays() { return this.lab.mode === 'rays'; }
  // the canvas is too narrow (a phone held upright) to hold its buttons: they go in a row under it
  get narrow() { return (this._cw || 560) < 440; }

  // run something from a button, then show the result
  run(fn) { return () => { fn(); this.refresh(); }; }
  refresh() { this.shown = this.stamp; if (!this.rays) this.lab.dirty = true; this.forceUpdate(); }
  // everything the side panel depends on, in one string: when it changes, the panel is drawn again
  get stamp() { const b = this.bench, h = b.history, l = this.lab; return b.rev + '|' + b.selId + '|' + b.view.percent + '|' + (b.hidden ? 1 : 0) + '|' + h.past.length + '|' + h.future.length + '|' + l.mode + '|' + l.rev + '|' + (l.notice ? 1 : 0) + '|' + (this.narrow ? 1 : 0); }

  // ---- canvas ----
  setCanvas = (el) => { if (el === this.canvas) return; this.canvas = el; if (!el) return;
    el.dataset.obResponsive = '1'; this.ctx = el.getContext('2d');
    el.addEventListener('pointerdown', this.onDown); el.addEventListener('wheel', this.onWheel, { passive: false }); el.addEventListener('mousedown', this.onMouseDown);
    el.addEventListener('pointerleave', this.onLeave); el.addEventListener('pointermove', this.onHover);
    if (!this.started) { this.started = true; for (const [type, fn] of this.windowEvents()) window.addEventListener(type, fn); this.timer = setInterval(() => this.frame(), 1000 / 60); }
    this.bench.dirty = true; this.frame(); };
  // keep the drawing buffer matched to the canvas's size on the page (taller in ?big=1); true if it changed
  obResize() { const c = this.canvas; if (!c) return false; const dpr = window.devicePixelRatio || 1;
    if (this._obBig) { const wNow = Math.round(c.clientWidth) || 560, th = Math.round(Math.max(400, Math.min(wNow * 0.62, (window.innerHeight || 820) - 210))); if (c.style.height !== th + 'px') c.style.height = th + 'px'; }
    const w = Math.round(c.clientWidth) || 560, h = Math.round(c.clientHeight) || 400; let changed = w !== this._cw || h !== this._ch || dpr !== this.dpr; this._cw = w; this._ch = h; this.dpr = dpr;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); changed = true; }
    return changed; }

  // ---- the frame tick: draw when something has changed, and let the side panel catch up ----
  frame() { const b = this.bench, l = this.lab; if (!this.ctx) return; const now = typeof performance !== 'undefined' ? performance.now() : Date.now(), dt = this.lastT ? (now - this.lastT) / 1000 : 0; this.lastT = now;
    if (this.obResize()) { b.dirty = true; l.dirty = true; }
    if (this.rays) { if (b.dirty || this.live) this.draw(); }
    else { l.tick(dt); if (l.dirty || this.live) this.draw(); }
    // (while something is being dragged the panel follows every third frame: the canvas is what the eye is on)
    const busy = this.rays ? this.tool.busy : this.mpointer.busy;
    if (this.stamp !== this.shown && (!busy || (this.ticks = (this.ticks || 0) + 1) % 3 === 0)) this.refresh();
    if (this.bridge) this.bridge.pump(Date.now()); }

  // (changes no state but the view, which follows the canvas's size)
  draw() { const g = this.ctx, b = this.bench; if (!g) return;
    if (!this.rays) { this.lab.dirty = false; this.modeRenderers[this.lab.mode].tools = this.toolsBox(); g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); this.live = this.modeRenderers[this.lab.mode].draw(g, this.lab, this._cw, this._ch); return; }
    // (the view re-fits itself only when the canvas changes shape: a few pixels more or less, from a page's scroll bar, are
    // no reason to slide the picture sideways when an element is let go)
    const was = b.view.h / b.view.w; if (b.view.resize(this._cw, this._ch) && b.view.auto && Math.abs(this._ch / this._cw - was) > 0.02 * was) b.fit();
    b.dirty = false; g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.renderer.tools = this.toolsBox();
    this.live = this.renderer.draw(g, b, this.tool);
    const cur = this.tool.cursor; if (this.canvas.style.cursor !== cur) this.canvas.style.cursor = cur; }

  // where the buttons over the canvas (Tape, Angle, zoom) really are, in canvas pixels, with a little margin: labels keep off them
  toolsBox() { try { const el = this.canvas.parentElement.querySelector('[data-canvas-tools]'); if (!el) return null; const c = this.canvas.getBoundingClientRect(), r = el.getBoundingClientRect(), k = this._cw / (c.width || this._cw);
      if (!r.width) return null; return { x0: (r.left - c.left) * k - 4, y0: (r.top - c.top) * k - 4, x1: (r.right - c.left) * k + 4, y1: (r.bottom - c.top) * k + 4 }; } catch (e) { return null; } }
  // ---- pointer ----
  at(e) { const r = this.canvas.getBoundingClientRect(), v = this.bench.view, sx = (e.clientX - r.left) * (this._cw / (r.width || this._cw)), sy = (e.clientY - r.top) * (this._ch / (r.height || this._ch));
    return { sx, sy, ...v.toWorld(sx, sy), coarse: e.pointerType === 'touch', shift: !!e.shiftKey }; }
  // a canvas point for the Waves and Polarization modes
  pt(e) { const a = this.at(e); return { x: a.sx, y: a.sy, shift: a.shift }; }
  onMouseDown = (e) => { if (e.button === 1) e.preventDefault(); };      // no auto-scroll on a middle-button press
  onDown = (e) => { if (e.button !== 0 && e.button !== 1) return; e.preventDefault();
    const a = document.activeElement; if (a && a !== document.body && a.blur) a.blur();     // commits a value being typed
    try { this.canvas.setPointerCapture(e.pointerId); } catch (err) {}
    if (!this.rays) { this.mpointer.down(this.pt(e)); this.lab.dirty = true; this.refresh(); return; }
    if (e.pointerType === 'touch') this.tool.touchDown(e.pointerId, this.at(e)); else this.tool.down(this.at(e));
    this.bench.dirty = true; };
  onMove = (e) => { if (!this.canvas) return;
    if (!this.rays) { if (this.mpointer.busy && this.mpointer.move(this.pt(e))) { this.lab.dirty = true; if ((this.moves = (this.moves || 0) + 1) % 3 === 0) this.refresh(); } return; }
    if (e.pointerType === 'touch') { this.tool.touchMove(e.pointerId, this.at(e)); return; }
    if (this.tool.busy || e.target === this.canvas) this.tool.move(this.at(e)); };
  onHover = (e) => { if (this.rays || this.mpointer.busy || e.pointerType === 'touch') return; const c = this.mpointer.cursor(this.pt(e)); if (this.canvas.style.cursor !== c) this.canvas.style.cursor = c; };
  onUp = (e) => { if (!this.canvas) return;
    if (!this.rays) { if (!this.mpointer.busy) return; this.mpointer.up(); this.lab.dirty = true; this.refresh(); return; }
    if (e.pointerType === 'touch') { this.tool.touchUp(e.pointerId, this.at(e), e.type === 'pointercancel'); return; }
    if (!this.tool.busy) return; if (e.type === 'pointercancel') this.tool.cancel(); else this.tool.up(this.at(e)); this.bench.dirty = true; };
  onLeave = (e) => { if (this.rays && e.pointerType !== 'touch' && !this.tool.busy) this.tool.leave(); };
  // The wheel zooms -- except inside a frame (a Moodle page), where a plain wheel
  // has to stay the page's scroll: there only a pinch or Ctrl/Cmd+wheel zooms.
  get framed() { try { return window.self !== window.top; } catch (err) { return true; } }
  onWheel = (e) => { if (this.framed && !e.ctrlKey && !e.metaKey) return; e.preventDefault(); const p = this.at(e);
    if (!this.rays) { const l = this.lab, k = Math.exp(e.ctrlKey ? Math.max(-25, Math.min(25, e.deltaY)) * 0.01 : e.deltaY * 0.0015);
      if (l.mode === 'waves') { if (!(l.task && l.locked('view'))) l.zoomScreen(1 / k, this.modeRenderers.waves.Y(p.sx)); }
      else if (l.is3d) { l.cam.zoom = Num.clamp(l.cam.zoom / k, 0.5, 2.5); l.bump(); }
      this.refresh(); return; }
    this.bench.view.zoomAbout(p.sx, p.sy, Math.exp(e.ctrlKey ? -Math.max(-25, Math.min(25, e.deltaY)) * 0.01 : -e.deltaY * 0.0015));
    // (the bench has moved under a pointer that has not: the hover goes to whatever is under it now)
    if (!this.tool.busy) this.tool.move(this.at(e)); this.bench.dirty = true; };
  onWindowBlur = () => { this.tool.reset(); this.mpointer.up(); };

  // ---- keyboard ----
  get overlayOpen() { const s = this.state; return s.showShare || s.showInfo || s.showBug; }
  get menuOpen() { const s = this.state; return s.menuOpen || s.addOpen || s.presetsOpen || s.viewOpen || s.presets2; }
  onKeyDown = (e) => { const b = this.bench, tag = (e.target && e.target.tagName) || '', key = e.key, mod = e.metaKey || e.ctrlKey;
    // a dialog owns the keyboard: Escape closes it wherever the focus is (its link box, its tick box, the report text)
    if (this.overlayOpen) { if (key === 'Escape') this.setState({ showShare: false, showInfo: false, showBug: false }); return; }
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
      if (tag === 'INPUT' && e.target.type === 'number') { if (key === 'Enter') e.target.blur(); else if (key === 'Escape') { this.endField(true); this.setState({ draft2: null }); e.target.blur(); } }
      return; }
    if (!this.rays) { const l = this.lab;
      if (mod) { const k = key.toLowerCase(); if (k === 'z') { e.preventDefault(); if (e.shiftKey) l.redo(); else l.undo(); this.refresh(); } else if (k === 'y') { e.preventDefault(); l.redo(); this.refresh(); } return; }
      if (e.altKey) return;
      if (key === 'Escape') { if (this.menuOpen) this.setState({ menuOpen: false, presets2: false }); else { l.select(null); this.refresh(); } return; }
      if (key === ' ' && tag !== 'BUTTON' && l.mode === 'pol') { e.preventDefault(); l.play(); this.refresh(); return; }
      if ((key === 'Delete' || key === 'Backspace') && l.mode === 'pol' && l.sel && l.canRemove(l.sel)) { e.preventDefault(); l.removePol(l.sel); this.refresh(); return; }
      if (l.mode === 'pol' && l.sel && (key === 'ArrowLeft' || key === 'ArrowRight')) { const el = l.setup.pol.els.find((x) => x.id === l.sel); if (el) { e.preventDefault(); l.setField(el.id, 'angle', el.angle + (key === 'ArrowLeft' ? 1 : -1) * (e.shiftKey ? 0.5 : 5)); this.refresh(); } }
      return; }
    const done = () => { e.preventDefault(); b.dirty = true; };
    if (mod) { const k = key.toLowerCase(); if (k === 'z') { if (e.shiftKey) b.redo(); else b.undo(); done(); } else if (k === 'y') { b.redo(); done(); } return; }
    if (e.altKey) return;
    if (key === 'Escape') { if (!this.tool.cancel()) { if (this.menuOpen) this.setState({ menuOpen: false, addOpen: false, presetsOpen: false, viewOpen: false }); else if (b.measure.angleOn && b.measure.fresh().length) { b.measure.lines = []; b.dirty = true; } else if (b.measure.angleOn) b.toggleAngle(); else b.select(null); } return done(); }
    if (!b.selected || this.tool.busy) return;
    const step = e.shiftKey ? 0.1 : 1;
    if (key === 'Delete' || key === 'Backspace') { b.remove(); done(); }
    else if (key === 'ArrowUp') { b.nudge(0, step); done(); } else if (key === 'ArrowDown') { b.nudge(0, -step); done(); }
    else if (key === 'ArrowLeft') { b.nudge(-step, 0); done(); } else if (key === 'ArrowRight') { b.nudge(step, 0); done(); }
    else if (key === 'r' || key === 'R') { b.rotate(e.shiftKey ? -15 : 15); done(); }
    else if (key === 'd' || key === 'D') { b.duplicate(); done(); } };

  // ---- typed values: the box shows what was typed, the element follows along ----
  typeField(field, text) { const el = this.bench.selected; if (!el) return; this.bench.type(field, parseFloat(text)); this.setState({ draft: { id: el.id, field, text } }); }
  endField(cancel) { this.bench.endTyping(!!cancel); this.setState({ draft: null }); }

  // ---- what the page tells the outside world ----
  // (Rays: exactly what it always sent. The other modes: the task protocol's summary.)
  publish() { try { const b = this.bench, l = this.lab, snap = this.rays ? b.snapshot() : l.summary(); window.simState = { sim: 'optics-lab', ...snap };
    window.simAPI = { get: () => (this.rays ? b.snapshot() : l.summary()), set: () => {}, hideValues: (on) => { l.hide(on); this.refresh(); }, preset: (key) => { const ok = l.load(key); this.refresh(); return ok; },
      share: () => TaskLink.url(l, l.isHidden), mode: (m) => { const ok = l.setMode(m); this.refresh(); return ok; }, summary: () => l.summary(), setup: () => l.code() };
    if (window.parent && window.parent !== window && !this.bridge) window.parent.postMessage({ type: 'sim-state', sim: 'optics-lab', ...snap }, '*'); } catch (e) {} }

  copyShare() { const url = this.rays ? ShareLink.url(this.bench.scene, this.state.shareHide) : TaskLink.url(this.lab, this.state.shareHide), done = () => this.setState({ shareCopied: true });
    try { const r = navigator.clipboard && navigator.clipboard.writeText(url); if (r && r.then) r.then(done, done); else done(); } catch (e) { done(); } }

  submitBug() { const st = this.state, text = (st.bugText || '').trim(); if (text.length < 3) { this.setState({ bugResult: 'err:Please describe the problem first.' }); return; } if (st.bugSending) return;
    this.setState({ bugSending: true, bugResult: '' });
    const payload = { sim: 'optics-lab', text: text.slice(0, 4000), email: (st.bugEmail || '').trim().slice(0, 200), pageUrl: location.href, userAgent: navigator.userAgent, simState: window.simState || null, website: '' };
    fetch('https://sims-api.sethhopper.com/report', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      .then((r) => r.json().catch(() => ({})).then((j) => ({ ok: r.ok, j })))
      .then((res) => { if (res.ok && res.j && res.j.ok) this.setState({ bugSending: false, bugResult: 'ok:Thanks — your report was filed.', bugText: '' });
        else this.setState({ bugSending: false, bugResult: 'err:Could not send' + (res.j && res.j.error ? ' (' + res.j.error + ')' : '') + '. Please try again later.' }); })
      .catch(() => this.setState({ bugSending: false, bugResult: 'err:Network error — please try again.' })); }
}
