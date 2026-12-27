// =====================================================================
// Component -- the page's controller, deliberately thin: it owns the canvases
// and the frame tick, turns pointer, wheel and key events into calls on the
// Pointer and the Lab, asks the Renderer, the Graphs and the Panel to show
// the result, and (inside a frame) speaks the task protocol. No physics here.
// =====================================================================
class Component extends DCLogic {
  state = { menuOpen: false, presetsOpen: false, addOpen: false, showInfo: false, showShare: false, shareCopied: false, shareHide: false, showBug: false, bugText: '', bugEmail: '', bugSending: false, bugResult: '', draft: null };
  big = false;
  _obBig = /[?&]big=1(&|$)/.test((typeof location !== 'undefined' && location.search) || '');
  lab = new Lab();
  renderer = new Renderer();
  renderer3 = new Renderer3D();
  graphs = new Graphs();
  pointer = new Pointer(this.lab, this.renderer, this.renderer3);
  panel = new Panel(this);
  shown = '';

  renderVals() { return this.panel.all(); }
  componentDidMount() { window.__rotationLab = this; if (!document.title) document.title = 'Rotation Bench';
    try { TaskLink.apply(this.lab, TaskLink.read()); } catch (e) { console.error(e); }
    if (this.lab.task) TaskKnob.source = this.lab.knob(() => this.refresh());
    this.lab.setStage(Stage.read());   // (after the address, so that it knows what the page or the task opened)
    // (the task protocol: only in a task, and only inside a frame)
    if (this.framed && this.lab.task) { this.protocol = new Protocol(this.lab, (m) => { try { window.parent.postMessage(m, '*'); } catch (e) {} }); window.addEventListener('message', this.onMessage); this.protocol.ready(); this.watchSize(); }
    this.a11y = A11y.start({ canvas: () => this.canvas, scene: () => this.panel.scene(), busy: () => this.lab.playing || this.pointer.busy || !!this.scrubbing, notice: () => this.lab.notice });
    this.publish(); this.refresh(); }
  // the bench's card in CSS pixels, to the page around it whenever it changes (so it can size its frame exactly)
  watchSize() { const go = () => { const card = document.querySelector('[data-bench-card]'); if (!card) { setTimeout(go, 200); return; }
      try { this.sizeObs = new ResizeObserver(() => this.sendSize()); this.sizeObs.observe(card); this.sizeObs.observe(document.body); } catch (e) {} this.sendSize(); };
    go(); window.addEventListener('resize', this.sendSize); }
  sendSize = () => { const card = document.querySelector('[data-bench-card]'); if (!card || !this.protocol) return; const c = card.getBoundingClientRect(), w = Math.ceil(c.right + window.scrollX), h = Math.ceil(c.bottom + window.scrollY);
    if (!(w > 0 && h > 0) || w + 'x' + h === this.sizeWH) return; this.sizeWH = w + 'x' + h; this.protocol.send({ type: 'size', width: w, height: h }); };
  componentDidUpdate() { this.publish(); }
  componentWillUnmount() { if (this.a11y) this.a11y.stop(); clearInterval(this.timer); this.started = false; for (const [type, fn] of this.windowEvents()) window.removeEventListener(type, fn); window.removeEventListener('message', this.onMessage); window.removeEventListener('resize', this.sendSize); if (this.sizeObs) this.sizeObs.disconnect(); }
  windowEvents() { return [['pointermove', this.onMove], ['pointerup', this.onUp], ['pointercancel', this.onUp], ['keydown', this.onKeyDown]]; }
  onMessage = (e) => { if (!this.protocol || e.source !== window.parent) return; if (this.protocol.receive(e.data)) this.refresh(); };

  run(fn) { return () => { fn(); this.refresh(); }; }
  refresh() { this.shown = this.stamp; this.forceUpdate(); }
  // everything the panel depends on: when it changes, the panel is drawn again (while running, ten times a second)
  get stamp() { const s = this.lab; return s.rev + '|' + (s.playing ? Math.floor(Date.now() / 100) : 0) + '|' + (s.world.ended ? 1 : 0); }

  setCanvas = (el) => { if (el === this.canvas) return; this.canvas = el; if (!el) return; el.dataset.obResponsive = '1'; this.ctx = el.getContext('2d');
    el.addEventListener('pointerdown', this.onDown); TouchScroll.use(el, (e) => this.pointer.grabs(this.at(e))); el.addEventListener('wheel', this.onWheel, { passive: false }); el.addEventListener('pointermove', this.onHover);
    if (!this.started) { this.started = true; for (const [type, fn] of this.windowEvents()) window.addEventListener(type, fn); this.timer = setInterval(() => this.frame(), 1000 / 60); }
    this.lab.dirty = true; this.frame(); };
  setGraph = (el) => { if (el === this.gcanvas) return; this.gcanvas = el; this.gctx = el ? el.getContext('2d') : null; if (!el) return; el.dataset.obResponsive = '1'; if (el.style.maxWidth) el.style.removeProperty('max-width');
    el.addEventListener('pointerdown', this.onGraphDown); el.addEventListener('pointermove', this.onGraphMove); el.addEventListener('pointerup', this.onGraphUp); el.addEventListener('pointercancel', this.onGraphUp); this.lab.dirty = true; };
  obResize() { const c = this.canvas; if (!c) return false; const dpr = window.devicePixelRatio || 1;
    if (this._obBig) { const wNow = Math.round(c.clientWidth) || 560, th = Math.round(Math.max(400, Math.min(wNow * 0.68, (window.innerHeight || 820) - 260))); if (c.style.height !== th + 'px') c.style.height = th + 'px'; }
    const w = Math.round(c.clientWidth) || 560, h = Math.round(c.clientHeight) || 400; let changed = w !== this._cw || h !== this._ch || dpr !== this.dpr; this._cw = w; this._ch = h; this.dpr = dpr;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); changed = true; }
    return changed; }
  frame() { const s = this.lab; if (!this.ctx) return; const now = typeof performance !== 'undefined' ? performance.now() : Date.now(), dt = this.lastT ? (now - this.lastT) / 1000 : 0; this.lastT = now;
    if (this.obResize()) { s.dirty = true; this.shown = ''; } if (!this.pointer.busy || this.pointer.drag.pan) s.tick(Math.min(dt, 0.1));
    if (s.notice && Date.now() - s.notice.at < 4200) s.dirty = true;
    if (s.dirty) this.draw(); if (this.stamp !== this.shown) this.refresh();
    if (this.protocol) this.protocol.pump(Date.now()); }
  draw() { const g = this.ctx, s = this.lab; s.view.resize(this._cw, this._ch); s.cam.resize(this._cw, this._ch); s.dirty = false; g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); if (s.is3d) this.renderer3.draw(g, s); else this.renderer.draw(g, s); this.drawGraphs(); }
  drawGraphs() { const c = this.gcanvas, g = this.gctx, s = this.lab; if (!c || !g || s.graph === 'off') return; if (c.style.maxWidth) c.style.removeProperty('max-width'); const dpr = window.devicePixelRatio || 1, w = Math.round(c.clientWidth) || 560, h = Graphs.H;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); this.graphs.draw(g, s, w, h); }
  graphTime(e) { const r = this.gcanvas.getBoundingClientRect(); return this.graphs.timeAt(e.clientX - r.left); }
  onGraphDown = (e) => { const t = this.graphTime(e); if (t == null) return; e.preventDefault(); this.scrubbing = true; try { this.gcanvas.setPointerCapture(e.pointerId); } catch (err) {} this.lab.seek(t); this.refresh(); };
  onGraphMove = (e) => { if (!this.scrubbing) return; const t = this.graphTime(e); if (t != null) { this.lab.seek(t); this.refresh(); } };
  onGraphUp = () => { this.scrubbing = false; };

  // ---- pointer ----
  at(e) { const r = this.canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) * (this._cw / (r.width || this._cw)), y: (e.clientY - r.top) * (this._ch / (r.height || this._ch)) }; }
  onDown = (e) => { if (e.button !== 0) return; e.preventDefault(); const a = document.activeElement; if (a && a !== document.body && a.blur) a.blur(); try { this.canvas.setPointerCapture(e.pointerId); } catch (err) {}
    this.pointer.down(this.at(e), e.pointerType === 'touch'); this.lab.dirty = true; this.canvas.style.cursor = 'grabbing'; this.refresh(); };
  onMove = (e) => { if (!this.canvas || !this.pointer.busy) return; if (this.pointer.move(this.at(e), e.shiftKey)) { this.lab.dirty = true; if ((this.moves = (this.moves || 0) + 1) % 3 === 0) this.refresh(); } };
  onHover = (e) => { if (this.pointer.busy || e.pointerType === 'touch') return; const c = this.pointer.cursor(this.at(e)); if (this.canvas.style.cursor !== c) this.canvas.style.cursor = c; };
  onUp = () => { if (!this.pointer.busy) return; this.pointer.up(); if (this.canvas) this.canvas.style.cursor = 'grab'; this.lab.dirty = true; this.refresh(); };
  get framed() { try { return window.self !== window.top; } catch (err) { return true; } }
  onWheel = (e) => { if (this.lab.locks.has('view') || (this.framed && !e.ctrlKey && !e.metaKey)) return; e.preventDefault(); const p = this.at(e), k = Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.004); if (this.lab.is3d) this.lab.cam.zoomBy(k); else this.lab.view.zoomAt(k, p.x, p.y); this.lab.bump(); this.refresh(); };

  // ---- keyboard ----
  get overlayOpen() { const s = this.state; return s.showShare || s.showInfo || s.showBug; }
  onKeyDown = (e) => { const tag = (e.target && e.target.tagName) || '', key = e.key, s = this.lab;
    if (this.overlayOpen) { if (key === 'Escape') this.setState({ showShare: false, showInfo: false, showBug: false }); return; }
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') { if (key === 'Enter' && e.target.blur) e.target.blur(); else if (key === 'Escape') { s.typeEnd(true); this.setState({ draft: null }); if (e.target.blur) e.target.blur(); this.refresh(); } return; }
    if (e.metaKey || e.ctrlKey) { const k = key.toLowerCase(); if (k === 'z') { e.preventDefault(); if (e.shiftKey) s.redo(); else s.undo(); this.refresh(); } else if (k === 'y') { e.preventDefault(); s.redo(); this.refresh(); } return; }
    if (e.altKey) return;
    if (key === ' ' && tag !== 'BUTTON') { e.preventDefault(); s.toggle(); this.refresh(); }
    else if (key === 'Escape') { if (this.state.menuOpen || this.state.presetsOpen || this.state.addOpen) this.setState({ menuOpen: false, presetsOpen: false, addOpen: false }); else { s.select(null); this.refresh(); } }
    else if ((key === 'Delete' || key === 'Backspace') && s.sel && s.sel !== 'scene') { e.preventDefault(); s.remove(s.sel); this.refresh(); } };

  publish() { try { const s = this.lab, now = Date.now(); if (now - (this._pub || 0) < 500 && s.playing) return; this._pub = now; window.simState = { sim: 'rotation-lab', ...s.summary() };
    window.simAPI = { get: () => s.summary(), set: () => {}, hideValues: (on) => { s.hide(on); this.refresh(); }, preset: (k) => { const a = PRESET_ANY(String(k)); if (!a) return false; s.load(a.scene, a.p.key); this.refresh(); return true; }, share: () => TaskLink.url(s, s.hidden), view: (d) => { s.setDim(d === '3d'); this.refresh(); } }; } catch (e) {} }
  copyShare() { const url = TaskLink.url(this.lab, this.state.shareHide), done = () => this.setState({ shareCopied: true });
    try { const r = navigator.clipboard && navigator.clipboard.writeText(url); if (r && r.then) r.then(done, done); else done(); } catch (e) { done(); } }
  submitBug() { const st = this.state, text = (st.bugText || '').trim(); if (text.length < 3) { this.setState({ bugResult: 'err:Please describe the problem first.' }); return; } if (st.bugSending) return;
    this.setState({ bugSending: true, bugResult: '' });
    const payload = { sim: 'rotation-lab', text: text.slice(0, 4000), email: (st.bugEmail || '').trim().slice(0, 200), pageUrl: location.href, userAgent: navigator.userAgent, simState: window.simState || null, website: '' };
    fetch('https://sims-api.sethhopper.com/report', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      .then((r) => r.json().catch(() => ({})).then((j) => ({ ok: r.ok, j })))
      .then((res) => { if (res.ok && res.j && res.j.ok) this.setState({ bugSending: false, bugResult: 'ok:Thanks — your report was filed.', bugText: '' });
        else this.setState({ bugSending: false, bugResult: 'err:Could not send' + (res.j && res.j.error ? ' (' + res.j.error + ')' : '') + '. Please try again later.' }); })
      .catch(() => this.setState({ bugSending: false, bugResult: 'err:Network error — please try again.' })); }
}
