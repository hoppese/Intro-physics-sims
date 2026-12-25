// =====================================================================
// Component -- the page's controller, and deliberately thin. It owns the
// canvas and the frame tick (which also moves the particles while Run is
// on), turns browser events into calls on the PointerTool and the
// Workbench, asks the Renderer and the Panel to show the result, and talks
// to a task page (Bridge). No physics here.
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

  componentDidMount() { window.__magnetismLab = this; const b = this.bench, link = ShareLink.read(), task = Task.read();
    if (!document.title || /bundled|circuit lab/i.test(document.title)) document.title = 'Magnetism Bench';
    if (task.on || task.setup || task.allow || task.lock.size || task.fields.size || task.show.size || task.hide.size) { if (!task.setup && link.preset && PRESET(link.preset)) b.loadPreset(link.preset); else if (!task.setup) b.loadPreset('wire'); b.applyTask(task); }
    else if (link.setup) { const s = Scene.decode(link.setup); if (s) { b.replace(s); b.base = s.text(); } else b.loadPreset('wire'); }
    else if (link.preset && PRESET(link.preset)) b.loadPreset(link.preset); else b.loadPreset(Stage.read() === 1 ? 'magnet' : 'wire');
    b.quiet = !link.note; b.setBox(link);
    if (link.view && !task.lock.has('view')) b.scene.opts.mode = link.view;
    if (!link.values) b.showValues(false); if (link.t) b.runTo(link.t); if (link.sel && b.scene.get(link.sel)) b.select(link.sel);
    b.setStage(Stage.read());   // (last, so that it knows what the page or the task opened)
    b.history.clear(); b.onChange = () => this.bridge && this.bridge.state(false);
    if (link.info) this.setState({ showInfo: true, showExample: link.info === 'example' });
    this.bridge = new Bridge(this, 'magnetism-lab'); if (task.on) this.bridge.start();
    this.a11y = A11y.start({ canvas: () => this.canvas, scene: () => this.panel.scene(), busy: () => !!this.bench.running || !!this.tool.busy, notice: () => this.bench.notice });
    this.refresh(); }
  componentWillUnmount() { if (this.a11y) this.a11y.stop(); clearInterval(this.timer); this.started = false; if (this.bridge) this.bridge.stop(); for (const [type, fn] of this.windowEvents()) window.removeEventListener(type, fn); }
  windowEvents() { return [['pointermove', this.onMove], ['pointerup', this.onUp], ['pointercancel', this.onUp], ['keydown', this.onKeyDown], ['blur', this.onWindowBlur]]; }
  run(fn) { return () => { fn(); this.refresh(); }; }
  refresh() { this.shown = this.stamp; this.bench.dirty = true; this.forceUpdate(); }
  get stamp() { const b = this.bench, h = b.history; return b.rev + '|' + b.selId + '|' + b.view.percent + '|' + b.values + '|' + b.allControls + '|' + b.snap + '|' + h.past.length + '|' + h.future.length + '|' + b.scene.opts.mode + '|' + b.running + '|' + (b.motion ? Math.floor(b.motion.t / (b.motion.rate * 0.25 || 1)) + (b.motion.ended ? 'e' : '') : '-'); }

  setCanvas = (el) => { if (el === this.canvas) return; this.canvas = el; if (!el) return; el.dataset.obResponsive = '1'; this.ctx = el.getContext('2d');
    el.addEventListener('pointerdown', this.onDown); el.addEventListener('wheel', this.onWheel, { passive: false }); el.addEventListener('pointerleave', this.onLeave);
    if (!this.started) { this.started = true; for (const [type, fn] of this.windowEvents()) window.addEventListener(type, fn); this.last = performance.now(); this.timer = setInterval(() => this.frame(), 1000 / 60); }
    this.bench.dirty = true; this.frame(); };
  obResize() { const c = this.canvas; if (!c) return false; const dpr = window.devicePixelRatio || 1; const w = Math.round(c.clientWidth) || 560, h = Math.round(c.clientHeight) || 400; let changed = w !== this._cw || h !== this._ch || dpr !== this.dpr; this._cw = w; this._ch = h; this.dpr = dpr;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); changed = true; } return changed; }
  frame() { const b = this.bench; if (!this.ctx) return; const now = performance.now(), dt = Math.max(0, (now - (this.last || now)) / 1000); this.last = now;
    if (b.running) b.tick(dt); if (this.obResize()) b.dirty = true; if (b.dirty || this.live) this.draw();
    if (this.bridge) this.bridge.pump();
    if (this.stamp !== this.shown && (!this.tool.busy || (this.ticks = (this.ticks || 0) + 1) % 4 === 0)) this.refresh(); }
  // (the HTML buttons over the canvas's top-left corner, in canvas pixels: labels keep clear of them; on a phone they wrap)
  overlayBox() { try { const o = this.canvas.parentElement.querySelector('[data-overlay]'), c = this.canvas.getBoundingClientRect(); let x1 = 0, y1 = 0;
    for (const el of o.querySelectorAll('button')) { const r = el.getBoundingClientRect(); if (!r.width) continue; x1 = Math.max(x1, r.right - c.left + 4); y1 = Math.max(y1, r.bottom - c.top + 4); } return x1 ? { x1, y1 } : null; } catch (e) { return null; } }
  draw() { const g = this.ctx, b = this.bench; if (!g) return; b.overlay = this.overlayBox(); if (b.view.resize(this._cw, this._ch) && b.view.auto) b.fit(this.presetBox()); b.dirty = false; g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    try { this.live = this.renderer.draw(g, b, this.tool); } catch (e) { console.warn('magnetism-lab draw', e); }
    const cur = this.tool.cursor; if (this.canvas.style.cursor !== cur) this.canvas.style.cursor = cur; }
  presetBox() { if (this.bench.box) return null; const p = this.bench.presetKey && PRESET(this.bench.presetKey); return p && p.box ? p.box : null; }

  at(e) { const r = this.canvas.getBoundingClientRect(), sx = (e.clientX - r.left) * (this._cw / (r.width || this._cw)), sy = (e.clientY - r.top) * (this._ch / (r.height || this._ch)); return { sx, sy, coarse: e.pointerType === 'touch', shift: !!e.shiftKey }; }
  onDown = (e) => { if (e.button !== 0) return; e.preventDefault(); const a = document.activeElement; if (a && a !== document.body && a.blur) a.blur(); try { this.canvas.setPointerCapture(e.pointerId); } catch (err) {}
    if (e.pointerType === 'touch') this.tool.touchDown(e.pointerId, this.at(e)); else this.tool.down(this.at(e)); this.bench.dirty = true; };
  onMove = (e) => { if (!this.canvas) return; if (e.pointerType === 'touch') { this.tool.touchMove(e.pointerId, this.at(e)); return; } if (this.tool.busy || e.target === this.canvas) this.tool.move(this.at(e)); };
  onUp = (e) => { if (!this.canvas) return; if (e.pointerType === 'touch') { this.tool.touchUp(e.pointerId, this.at(e), e.type === 'pointercancel'); this.refresh(); return; } if (!this.tool.busy) return;
    if (e.type === 'pointercancel') this.tool.cancel(); else this.tool.up(this.at(e)); this.refresh(); };
  onLeave = (e) => { if (e.pointerType !== 'touch' && !this.tool.busy) this.tool.leave(); };
  get framed() { try { return window.self !== window.top; } catch (err) { return true; } }
  onWheel = (e) => { if (this.bench.task.lock.has('view')) return; if (this.framed && !e.ctrlKey && !e.metaKey) return; e.preventDefault(); const p = this.at(e);
    if (this.bench.is3d) { const c = this.bench.scene.opts.cam; c.zoom = clamp(c.zoom * Math.exp(-e.deltaY * 0.0015), Cam.ZMIN, Cam.ZMAX); this.bench.dirty = true; return; }
    this.bench.view.zoomAbout(p.sx, p.sy, Math.exp(e.ctrlKey ? -clamp(e.deltaY, -25, 25) * 0.01 : -e.deltaY * 0.0015)); this.bench.dirty = true; };
  onWindowBlur = () => { this.tool.reset(); };

  get overlayOpen() { const s = this.state; return s.showShare || s.showInfo || s.showBug; }
  onKeyDown = (e) => { const b = this.bench, tag = (e.target && e.target.tagName) || '', key = e.key, mod = e.metaKey || e.ctrlKey;
    if (this.overlayOpen) { if (key === 'Escape') this.setState({ showShare: false, showInfo: false, showBug: false, showExample: false }); return; }
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') { if (tag === 'INPUT' && e.target.type === 'number') { if (key === 'Enter') e.target.blur(); else if (key === 'Escape') { this.endField(true); e.target.blur(); } } return; }
    const done = () => { e.preventDefault(); b.dirty = true; this.refresh(); };
    if (mod) { const k = key.toLowerCase(); if (k === 'z') { if (e.shiftKey) b.redo(); else b.undo(); done(); } else if (k === 'y') { b.redo(); done(); } return; }
    if (e.altKey) return;
    if (key === 'Escape') { if (!this.tool.cancel()) { if (this.state.menuOpen || this.state.addOpen || this.state.presetsOpen) this.setState({ menuOpen: false, addOpen: false, presetsOpen: false }); else b.select(null); } return done(); }
    if (key === ' ' && tag !== 'BUTTON' && b.hasRun) { if (b.running) b.pause(); else b.play(); return done(); }
    const p = b.selected; if (!p || this.tool.busy) return; const st = e.shiftKey ? 0.001 : 0.005;
    if (key === 'Delete' || key === 'Backspace') { b.remove(); done(); }
    else if (key.startsWith('Arrow') && 'x' in p || key.startsWith('Arrow') && p.kind === 'seg') { const dx = key === 'ArrowLeft' ? -st : key === 'ArrowRight' ? st : 0, dy = key === 'ArrowUp' ? st : key === 'ArrowDown' ? -st : 0; b.edit(() => p.move(dx, dy), 'nudge:' + p.id); done(); } };

  // the box keeps exactly what is typed while it has focus; Enter, Escape or leaving it commits (clamped) and tidies the box
  typeField(field, text) { const p = this.bench.selected; if (!p) return; this.bench.type(field, text, true); this.setState({ draft: { id: p.id, field, text } }); }
  endField() { const d = this.state.draft, p = this.bench.selected; if (d && p && p.id === d.id) this.bench.type(d.field, d.text); this.setState({ draft: null }); this.refresh(); }

  copyShare() { const url = ShareLink.url(this.bench.scene, this.state.shareValues !== false), done = () => this.setState({ shareCopied: true });
    try { const r = navigator.clipboard && navigator.clipboard.writeText(url); if (r && r.then) r.then(done, done); else done(); } catch (e) { done(); } }
  submitBug() { const st = this.state, text = (st.bugText || '').trim(); if (text.length < 3) { this.setState({ bugResult: 'err:Please describe the problem first.' }); return; } if (st.bugSending) return;
    this.setState({ bugSending: true, bugResult: '' }); let simState = null; try { simState = { setup: this.bench.scene.toJSON() }; } catch (e) {}
    const payload = { sim: 'magnetism-lab', text: text.slice(0, 4000), email: (st.bugEmail || '').trim().slice(0, 200), pageUrl: location.href, userAgent: navigator.userAgent, simState, website: '' };
    fetch('https://sims-api.sethhopper.com/report', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      .then((r) => r.json().catch(() => ({})).then((j) => ({ ok: r.ok, j })))
      .then((res) => { if (res.ok && res.j && res.j.ok) this.setState({ bugSending: false, bugResult: 'ok:Thanks — your report was filed.', bugText: '' }); else this.setState({ bugSending: false, bugResult: 'err:Could not send' + (res.j && res.j.error ? ' (' + res.j.error + ')' : '') + '. Please try again later.' }); })
      .catch(() => this.setState({ bugSending: false, bugResult: 'err:Network error — please try again.' })); }
}
