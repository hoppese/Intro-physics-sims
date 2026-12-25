// =====================================================================
// Component -- the page's controller, and deliberately thin. It owns the
// canvas and the frame tick, turns browser events into calls on the
// PointerTool and the Workbench, asks the Renderer and the Panel to show
// the result, and talks to a task page (Bridge). No physics here.
// =====================================================================
class Component extends DCLogic {
  state = { menuOpen: false, addOpen: false, presetsOpen: false, showInfo: false, showExample: false, showShare: false, shareCopied: false, shareValues: true,
    showBug: false, bugText: '', bugEmail: '', bugSending: false, bugResult: '', draft: null };
  bench = new Workbench();
  tool = new PointerTool(this.bench);
  renderer2 = new Renderer();
  renderer3 = new Renderer3D();
  get renderer() { return this.bench.is3d ? this.renderer3 : this.renderer2; }
  panel = new Panel(this);
  shown = '';

  renderVals() { return this.panel.all(); }

  componentDidMount() { window.__electrostaticsLab = this; const b = this.bench, link = ShareLink.read(), task = Task.read();
    if (!document.title) document.title = 'Electrostatics Bench';
    if (task.on || task.setup || task.allow || task.lock.size || task.show.size || task.hide.size) { if (!task.setup && link.preset && PRESET(link.preset)) b.loadPreset(link.preset); else if (!task.setup) b.loadPreset('coulomb'); b.applyTask(task); b.fit(); }
    else if (link.setup) { const s = Scene.decode(link.setup); if (s) { b.replace(s); b.base = s.text(); } else b.loadPreset('coulomb'); }
    else if (link.preset && PRESET(link.preset)) b.loadPreset(link.preset); else b.loadPreset('coulomb');
    if (!link.values) b.showValues(false);
    b.cover = new Set(link.cover); if (link.snap === 0) b.snap = false; else if (link.snap) b.step = Math.max(0.0001, link.snap / 100);
    b.setStage(Stage.read());   // (last, so that it knows what the page or the task opened)
    b.history.clear(); b.onChange = () => this.bridge && this.bridge.state(false); b.onEvent = (name, data) => this.bridge && this.bridge.event(name, data);
    this.bridge = new Bridge(this, 'electrostatics-lab'); this.bridge.start();
    this.a11y = A11y.start({ canvas: () => this.canvas, scene: () => this.panel.scene(), busy: () => !!this.tool.busy, notice: () => this.bench.notice });
    this.refresh(); }
  componentWillUnmount() { if (this.a11y) this.a11y.stop(); clearInterval(this.timer); this.started = false; if (this.bridge) this.bridge.stop(); for (const [type, fn] of this.windowEvents()) window.removeEventListener(type, fn); }
  windowEvents() { return [['pointermove', this.onMove], ['pointerup', this.onUp], ['pointercancel', this.onUp], ['keydown', this.onKeyDown], ['blur', this.onWindowBlur]]; }
  run(fn) { return () => { fn(); this.refresh(); }; }
  refresh() { this.shown = this.stamp; this.bench.dirty = true; this.forceUpdate(); }
  get stamp() { const b = this.bench, h = b.history; return b.rev + '|' + b.selId + '|' + b.target + '|' + b.from + '|' + [...b.cover] + '|' + b.view.percent + '|' + b.values + '|' + b.snap + '|' + h.past.length + '|' + h.future.length + '|' + (this.renderer._heavy && this.renderer._heavy.step) + '|' + b.scene.opts.mode + '|' + b.allControls; }

  setCanvas = (el) => { if (el === this.canvas) return; this.canvas = el; if (!el) return; el.dataset.obResponsive = '1'; this.ctx = el.getContext('2d');
    el.addEventListener('pointerdown', this.onDown); el.addEventListener('touchstart', this.onTouchStart, { passive: false }); el.addEventListener('wheel', this.onWheel, { passive: false }); el.addEventListener('pointerleave', this.onLeave);
    if (!this.started) { this.started = true; for (const [type, fn] of this.windowEvents()) window.addEventListener(type, fn); this.timer = setInterval(() => this.frame(), 1000 / 60); }
    this.bench.dirty = true; this.frame(); };
  obResize() { const c = this.canvas; if (!c) return false; const dpr = window.devicePixelRatio || 1; const w = Math.round(c.clientWidth) || 560, h = Math.round(c.clientHeight) || 400; let changed = w !== this._cw || h !== this._ch || dpr !== this.dpr; this._cw = w; this._ch = h; this.dpr = dpr;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); changed = true; } return changed; }
  frame() { const b = this.bench; if (!this.ctx) return; if (this.obResize()) b.dirty = true; const ta = this.framed && !b.is3d ? 'pan-y' : 'none'; if (this.canvas.style.touchAction !== ta) this.canvas.style.touchAction = ta; if (b.dirty || this.live) this.draw();
    if (this.stamp !== this.shown && (!this.tool.busy || (this.ticks = (this.ticks || 0) + 1) % 4 === 0)) this.refresh(); }
  draw() { const g = this.ctx, b = this.bench; if (!g) return; if (b.view.resize(this._cw, this._ch) && b.view.auto) b.fit(); b.dirty = false; g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    try { this.live = this.renderer.draw(g, b, this.tool); } catch (e) { console.warn('electrostatics-lab draw', e); }
    const cur = this.tool.cursor; if (this.canvas.style.cursor !== cur) this.canvas.style.cursor = cur; }

  at(e) { const r = this.canvas.getBoundingClientRect(), sx = (e.clientX - r.left) * (this._cw / (r.width || this._cw)), sy = (e.clientY - r.top) * (this._ch / (r.height || this._ch)); return { sx, sy, coarse: e.pointerType === 'touch', shift: !!e.shiftKey }; }
  onDown = (e) => { if (e.button !== 0) return; e.preventDefault(); const a = document.activeElement; if (a && a !== document.body && a.blur) a.blur(); try { this.canvas.setPointerCapture(e.pointerId); } catch (err) {}
    if (e.pointerType === 'touch') this.tool.touchDown(e.pointerId, this.at(e)); else this.tool.down(this.at(e)); this.bench.dirty = true; };
  onMove = (e) => { if (!this.canvas) return; if (e.pointerType === 'touch') { this.tool.touchMove(e.pointerId, this.at(e)); return; } if (this.tool.busy || e.target === this.canvas) this.tool.move(this.at(e)); };
  onUp = (e) => { if (!this.canvas) return; if (e.pointerType === 'touch') { this.tool.touchUp(e.pointerId, this.at(e), e.type === 'pointercancel'); this.refresh(); return; } if (!this.tool.busy) return;
    if (e.type === 'pointercancel') this.tool.cancel(); else this.tool.up(this.at(e)); this.refresh(); };
  // In a page, on a phone: one finger up or down on empty bench scrolls the page, as anywhere else on it (the bench may fill
  // the whole screen). On a part, with a second finger, or in 3D the touch is the bench's.
  onTouchStart = (e) => { if (!this.framed || this.bench.is3d || e.touches.length > 1) { e.preventDefault(); return; } const t = e.touches[0]; if (t && this.tool.hit(...Object.values(this.at({ clientX: t.clientX, clientY: t.clientY })).slice(0, 2), true)) e.preventDefault(); };
  onLeave = (e) => { if (e.pointerType !== 'touch' && !this.tool.busy) this.tool.leave(); };
  get framed() { try { return window.self !== window.top; } catch (err) { return true; } }
  onWheel = (e) => { if (this.bench.task.lock.has('view')) return; if (this.framed && !e.ctrlKey && !e.metaKey) return; e.preventDefault(); const p = this.at(e);
    if (this.bench.is3d) { const c = this.bench.scene.opts.cam; c.zoom = Math.max(Cam.ZMIN, Math.min(Cam.ZMAX, c.zoom * Math.exp(-e.deltaY * 0.0015))); this.bench.dirty = true; return; }
    this.bench.view.zoomAbout(p.sx, p.sy, Math.exp(e.ctrlKey ? -Math.max(-25, Math.min(25, e.deltaY)) * 0.01 : -e.deltaY * 0.0015)); this.bench.dirty = true; };
  onWindowBlur = () => { this.tool.reset(); };

  get overlayOpen() { const s = this.state; return s.showShare || s.showInfo || s.showBug; }
  onKeyDown = (e) => { const b = this.bench, tag = (e.target && e.target.tagName) || '', key = e.key, mod = e.metaKey || e.ctrlKey;
    if (this.overlayOpen) { if (key === 'Escape') this.setState({ showShare: false, showInfo: false, showBug: false, showExample: false }); return; }
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') { if (tag === 'INPUT' && e.target.type === 'number') { if (key === 'Enter') e.target.blur(); else if (key === 'Escape') { this.endField(true); e.target.blur(); } } return; }
    const done = () => { e.preventDefault(); b.dirty = true; this.refresh(); }; if (e.shiftKey !== this.tool.shift) this.tool.shift = e.shiftKey;
    if (mod) { const k = key.toLowerCase(); if (k === 'z') { if (e.shiftKey) b.redo(); else b.undo(); done(); } else if (k === 'y') { b.redo(); done(); } return; }
    if (e.altKey) return;
    if (key === 'Escape') { if (!this.tool.cancel()) { if (this.state.menuOpen || this.state.addOpen || this.state.presetsOpen) this.setState({ menuOpen: false, addOpen: false, presetsOpen: false }); else b.select(null); } return done(); }
    const p = b.selected; if (!p || this.tool.busy || b.locked(p)) return; const st = e.shiftKey ? 0.001 : 0.005;
    if (key === 'Delete' || key === 'Backspace') { b.remove(); done(); }
    else if (key.startsWith('Arrow')) { const dx = key === 'ArrowLeft' ? -st : key === 'ArrowRight' ? st : 0, dy = key === 'ArrowUp' ? st : key === 'ArrowDown' ? -st : 0; b.nudge(dx, dy); done(); } };

  typeField(field, text) { const p = this.bench.selected; if (!p) return; this.bench.type(field, text); this.setState({ draft: { id: p.id, field, text } }); }
  endField() { this.bench.endTyping(); this.setState({ draft: null }); this.refresh(); }

  copyShare() { const url = ShareLink.url(this.bench.scene, this.state.shareValues !== false), done = () => this.setState({ shareCopied: true });
    try { const r = navigator.clipboard && navigator.clipboard.writeText(url); if (r && r.then) r.then(done, done); else done(); } catch (e) { done(); } }
  submitBug() { const st = this.state, text = (st.bugText || '').trim(); if (text.length < 3) { this.setState({ bugResult: 'err:Please describe the problem first.' }); return; } if (st.bugSending) return;
    this.setState({ bugSending: true, bugResult: '' }); let simState = null; try { simState = { setup: this.bench.scene.toJSON() }; } catch (e) {}
    const payload = { sim: 'electrostatics-lab', text: text.slice(0, 4000), email: (st.bugEmail || '').trim().slice(0, 200), pageUrl: location.href, userAgent: navigator.userAgent, simState, website: '' };
    fetch('https://sims-api.sethhopper.com/report', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      .then((r) => r.json().catch(() => ({})).then((j) => ({ ok: r.ok, j })))
      .then((res) => { if (res.ok && res.j && res.j.ok) this.setState({ bugSending: false, bugResult: 'ok:Thanks — your report was filed.', bugText: '' }); else this.setState({ bugSending: false, bugResult: 'err:Could not send' + (res.j && res.j.error ? ' (' + res.j.error + ')' : '') + '. Please try again later.' }); })
      .catch(() => this.setState({ bugSending: false, bugResult: 'err:Network error — please try again.' })); }
}
