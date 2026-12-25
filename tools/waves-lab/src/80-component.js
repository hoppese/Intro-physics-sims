// =====================================================================
// Component -- the page's controller, deliberately thin: it owns the two
// canvases (the bench and the graph strip) and the frame tick, turns pointer,
// wheel and key events into calls on the Pointer and the Lab, asks the
// Renderer, the Graphs and the Panel to show the result, plays the beats
// through WebAudio only when the student switches the sound on (off by
// default), and (inside a frame, with task=1) speaks the task protocol.
// No physics here.
// =====================================================================
class Component extends DCLogic {
  state = { menuOpen: false, presetsOpen: false, showInfo: false, infoAt: 'top', showShare: false, shareCopied: false, shareHide: false, showBug: false, bugText: '', bugEmail: '', bugSending: false, bugResult: '', draft: null };
  big = false;
  _obBig = /[?&]big=1(&|$)/.test((typeof location !== 'undefined' && location.search) || '');
  lab = new Lab();
  renderer = new Renderer();
  graphs = new Graphs();
  pointer = new Pointer(this.lab, this.renderer);
  panel = new Panel(this);
  shown = '';

  renderVals() { return this.panel.all(); }
  componentDidMount() { window.__wavesLab = this; if (!document.title || document.title === 'Circuit Bench') document.title = 'Waves Bench';
    let link = null; try { link = TaskLink.read(); TaskLink.apply(this.lab, link); } catch (e) { console.error(e); }
    if (link && link.task && this.framed) { this.bridge = new Bridge(this.lab, (m) => { try { window.parent.postMessage(m, '*'); } catch (e) {} }, () => document.querySelector('[data-bench-card]'));
      window.addEventListener('message', this.onMessage); this.bridge.start();
      const watch = () => { const card = document.querySelector('[data-bench-card]'); if (!card) { setTimeout(watch, 200); return; } try { this.sizeObs = new ResizeObserver(() => this.bridge.size()); this.sizeObs.observe(card); this.sizeObs.observe(document.body); } catch (e) {} this.bridge.size(); };
      watch(); window.addEventListener('resize', this.onResize); }
    if (/[?&]info=1(&|$)/.test(location.search) && !(link && link.task)) this.setState({ showInfo: true });
    this.a11y = A11y.start({ canvas: () => this.canvas, scene: () => this.panel.scene(), busy: () => this.lab.playing || !!(this.pointer && this.pointer.drag), notice: () => this.lab.notice });
    this.publish(); this.refresh(); }
  componentDidUpdate() { this.publish(); }
  componentWillUnmount() { if (this.a11y) this.a11y.stop(); clearInterval(this.timer); this.started = false; this.stopAudio(); for (const [type, fn] of this.windowEvents()) window.removeEventListener(type, fn); window.removeEventListener('message', this.onMessage); window.removeEventListener('resize', this.onResize); if (this.sizeObs) this.sizeObs.disconnect(); }
  windowEvents() { return [['pointermove', this.onMove], ['pointerup', this.onUp], ['pointercancel', this.onUp], ['keydown', this.onKeyDown]]; }
  onMessage = (e) => { if (!this.bridge || e.source !== window.parent) return; if (this.bridge.receive(e.data)) this.refresh(); };
  onResize = () => { if (this.bridge) this.bridge.size(); };
  get framed() { try { return window.self !== window.top; } catch (err) { return true; } }

  run(fn) { return () => { fn(); this.refresh(); }; }
  refresh() { this.shown = this.stamp; this.forceUpdate(); }
  // what the panel depends on: when it changes the panel is drawn again (while running, about ten times a second)
  get stamp() { const s = this.lab; return s.rev + '|' + (s.playing ? Math.floor(Date.now() / 100) : 0) + '|' + (s.world.ended ? 1 : 0) + '|' + (s.watch.run ? Math.floor(Date.now() / 50) : 0); }

  setCanvas = (el) => { if (el === this.canvas) return; this.canvas = el; if (!el) return; el.dataset.obResponsive = '1'; this.ctx = el.getContext('2d');
    el.addEventListener('pointerdown', this.onDown); el.addEventListener('pointermove', this.onHover); el.addEventListener('wheel', this.onWheel, { passive: false }); this.start(); };
  setGraphCanvas = (el) => { if (el === this.gcanvas) return; this.gcanvas = el; if (!el) return; el.dataset.obResponsive = '1'; this.gctx = el.getContext('2d');
    el.addEventListener('pointerdown', this.onGraphDown); el.addEventListener('pointermove', this.onGraphMove); el.addEventListener('pointerup', this.onGraphUp); el.addEventListener('pointercancel', this.onGraphUp); el.addEventListener('pointerleave', this.onGraphLeave); this.start(); };
  setInfoBox = (el) => { if (el && this.state.infoAt === 'example') { const t = el.querySelector('[data-example]'); if (t) setTimeout(() => { try { t.scrollIntoView({ block: 'start' }); } catch (e) {} }, 30); } };
  start() { if (!this.started) { this.started = true; for (const [type, fn] of this.windowEvents()) window.addEventListener(type, fn); this.timer = setInterval(() => this.frame(), 1000 / 60); } this.lab.dirty = true; this.frame(); }
  size(c, key, fixedH) { if (c.style.maxWidth) c.style.removeProperty('max-width'); const dpr = window.devicePixelRatio || 1, w = Math.round(c.clientWidth) || 560, h = fixedH || Math.round(c.clientHeight) || 400, was = this[key];
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    this[key] = { w, h, dpr }; return !was || was.w !== w || was.h !== h || was.dpr !== dpr; }
  frame() { const s = this.lab; if (!this.ctx) return; const now = typeof performance !== 'undefined' ? performance.now() : Date.now(), dt = this.lastT ? (now - this.lastT) / 1000 : 0; this.lastT = now;
    if (this._obBig && this.canvas) { const wNow = Math.round(this.canvas.clientWidth) || 560, th = Math.round(Math.max(400, Math.min(wNow * 0.72, (window.innerHeight || 820) - 400))); if (this.canvas.style.height !== th + 'px') this.canvas.style.height = th + 'px'; } else this.fitHeight();
    let changed = this.size(this.canvas, 'cs'); if (this.gcanvas && this.size(this.gcanvas, 'gs')) changed = true; if (changed) { s.view.resize(this.cs.w, this.cs.h); s.fit(); }
    if (!this.pointer.busy || this.pointer.drag.role === 'hand' || this.pointer.drag.orbit) { if (s.tick(dt)) s.dirty = true; }
    if (s.watch.run || (s.notice && Date.now() - s.notice.at < 4200)) s.dirty = true;
    if (s.dirty || this.hoverX != null) this.draw();
    if (this.stamp !== this.shown && (!this.pointer.busy || (this.ticks = (this.ticks || 0) + 1) % 3 === 0)) this.refresh();
    if (this.bridge) this.bridge.pump(Date.now()); this.syncAudio(); }
  // Everything on one screen: the graph strip's height follows the window's, and the picture is as tall as its width allows
  // (560:400) but no taller than leaves room for everything else in its column (Fluids Bench's rule).
  fitHeight() { const c = this.canvas, gc = this.gcanvas, H = window.innerHeight || 800; if (!c || !c.isConnected || (this._fitN = (this._fitN || 0) + 1) % 6 !== 1) return;
    if (gc) { const gh = Math.round(Math.max(120, Math.min(180, H * 0.21))) + 'px'; if (gc.style.height !== gh) gc.style.height = gh; }
    const col = c.parentElement && c.parentElement.parentElement, other = col && col.nextElementSibling; if (!col) return;
    const content = (el) => { if (!el) return 0; const top = el.getBoundingClientRect().top; let bt = top; for (const k of el.children) { const r = k.getBoundingClientRect(); if (r.height) bt = Math.max(bt, r.bottom); } return bt - top + (parseFloat(getComputedStyle(el).paddingBottom) || 0); };
    const wide = other && Math.abs(other.getBoundingClientRect().top - col.getBoundingClientRect().top) < 4;
    const ch = c.getBoundingClientRect().height, left = content(col), doc = document.documentElement.scrollHeight, rest = doc - (wide ? Math.max(left, Math.min(content(other), left)) : left) + (left - ch);
    const natural = c.clientWidth * (this.lab.graph === 'off' ? 0.82 : 400 / 560), h = Math.round(Math.max(wide ? 260 : 220, Math.min(natural, wide ? H - rest : natural)));
    if (Math.abs(h - ch) > 1) { c.style.aspectRatio = 'auto'; c.style.height = h + 'px'; } }
  draw() { const s = this.lab, c = this.cs; if (!c) return; s.dirty = false; s.view.resize(c.w, c.h); this.ctx.setTransform(c.dpr, 0, 0, c.dpr, 0, 0); this.renderer.draw(this.ctx, s);
    if (this.gctx && this.gs && s.graph !== 'off') { const q = this.gs; this.gctx.setTransform(q.dpr, 0, 0, q.dpr, 0, 0); this.graphs.draw(this.gctx, s, q.w, q.h); if (this.hoverX != null && !this.scrubbing) this.graphs.hover(this.gctx, this.hoverX, this.hoverY); } }

  // ---- the graph strip: drag to go back in time, hover to read ----
  gpt(e) { const r = this.gcanvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  onGraphDown = (e) => { const p = this.gpt(e), t = this.graphs.timeAt(p.x); if (t == null) return; e.preventDefault(); this.scrubbing = true; try { this.gcanvas.setPointerCapture(e.pointerId); } catch (err) {} this.lab.seek(t); this.refresh(); };
  onGraphMove = (e) => { const p = this.gpt(e); this.hoverX = p.x; this.hoverY = p.y; this.lab.dirty = true; if (!this.scrubbing) return; const t = this.graphs.timeAt(p.x); if (t != null) { this.lab.seek(t); this.refresh(); } };
  onGraphUp = () => { this.scrubbing = false; };
  onGraphLeave = () => { this.hoverX = null; this.lab.dirty = true; };

  // ---- the bench canvas ----
  at(e) { const r = this.canvas.getBoundingClientRect(), c = this.cs || { w: r.width, h: r.height }; return { x: (e.clientX - r.left) * (c.w / (r.width || c.w)), y: (e.clientY - r.top) * (c.h / (r.height || c.h)) }; }
  onDown = (e) => { if (e.button !== 0) return; e.preventDefault(); const a = document.activeElement; if (a && a !== document.body && a.blur) a.blur(); try { this.canvas.setPointerCapture(e.pointerId); } catch (err) {}
    this.pointer.down(this.at(e), e.pointerType === 'touch'); this.lab.dirty = true; this.refresh(); };
  onMove = (e) => { if (!this.canvas || !this.pointer.drag) return; if (this.pointer.move(this.at(e), e.shiftKey)) { this.lab.dirty = true; if ((this.moves = (this.moves || 0) + 1) % 3 === 0) this.refresh(); } };
  onHover = (e) => { if (this.pointer.drag || e.pointerType === 'touch') return; const c = this.pointer.cursor(this.at(e)); if (this.canvas.style.cursor !== c) this.canvas.style.cursor = c; };
  onUp = () => { if (!this.pointer.drag) return; this.pointer.up(); this.lab.dirty = true; this.refresh(); };
  onWheel = (e) => { const s = this.lab; if (!s.is3d || s.locked('view') || (this.framed && !e.ctrlKey && !e.metaKey)) return; e.preventDefault(); s.cam.zoom = clamp(s.cam.zoom * Math.exp(-clamp(e.deltaY, -60, 60) * 0.004), 0.5, 3); s.bump(); };

  get overlayOpen() { const s = this.state; return s.showShare || s.showInfo || s.showBug; }
  onKeyDown = (e) => { const tag = (e.target && e.target.tagName) || '', key = e.key, s = this.lab;
    if (this.overlayOpen) { if (key === 'Escape') this.setState({ showShare: false, showInfo: false, showBug: false }); return; }
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') { if (key === 'Enter' && e.target.blur) e.target.blur(); else if (key === 'Escape') { this.setState({ draft: null }); if (e.target.blur) e.target.blur(); } return; }
    if (e.metaKey || e.ctrlKey) { const k = key.toLowerCase(); if (k === 'z') { e.preventDefault(); if (e.shiftKey) s.redo(); else s.undo(); this.refresh(); } else if (k === 'y') { e.preventDefault(); s.redo(); this.refresh(); } return; }
    if (e.altKey) return;
    if (key === ' ' && tag !== 'BUTTON') { e.preventDefault(); s.toggle(); this.refresh(); }
    else if (key === 'Escape') { if (this.state.menuOpen || this.state.presetsOpen) this.setState({ menuOpen: false, presetsOpen: false }); else { s.select(null); this.refresh(); } }
    else if ((key === 'Delete' || key === 'Backspace') && s.sel && s.canRemove(s.sel)) { e.preventDefault(); s.remove(s.sel); this.refresh(); } };

  // ---- sound: two quiet sine tones for the beats, only after the student switches it on ----
  toggleAudio() { const s = this.lab; if (s.audio) { this.stopAudio(); s.audio = false; s.bump(); this.refresh(); return; }
    try { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; this.ac = this.ac || new AC(); const mk = (f) => { const o = this.ac.createOscillator(), g = this.ac.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.value = 0.08; o.connect(g); g.connect(this.ac.destination); o.start(); return o; };
      const b = s.setup.sound.beats; this.osc = [mk(b.f1), mk(b.f2)]; s.audio = true; s.bump(); this.refresh(); } catch (e) { this.stopAudio(); } }
  stopAudio() { if (this.osc) { for (const o of this.osc) { try { o.stop(); o.disconnect(); } catch (e) {} } this.osc = null; } }
  syncAudio() { const s = this.lab; if (!s.audio) return; if (s.kind !== 'beats') { this.stopAudio(); s.audio = false; s.bump(); return; } if (this.osc) { const b = s.setup.sound.beats; if (this.osc[0].frequency.value !== b.f1) this.osc[0].frequency.value = b.f1; if (this.osc[1].frequency.value !== b.f2) this.osc[1].frequency.value = b.f2; } }

  publish() { try { const s = this.lab, now = Date.now(); if (now - (this._pub || 0) < 500 && s.playing) return; this._pub = now; window.simState = { sim: 'waves-lab', ...s.summary() };
    window.simAPI = { get: () => s.summary(), hideValues: (on) => { s.hide(on); this.refresh(); }, preset: (k) => { const ok = s.load(String(k)); this.refresh(); return ok; }, share: () => TaskLink.url(s, s.hidden), view: (d) => { s.setDim(d === '3d'); this.refresh(); } }; } catch (e) {} }
  copyShare() { const url = TaskLink.url(this.lab, this.state.shareHide), done = () => this.setState({ shareCopied: true });
    try { const r = navigator.clipboard && navigator.clipboard.writeText(url); if (r && r.then) r.then(done, done); else done(); } catch (e) { done(); } }
  submitBug() { const st = this.state, text = (st.bugText || '').trim(); if (text.length < 3) { this.setState({ bugResult: 'err:Please describe the problem first.' }); return; } if (st.bugSending) return;
    this.setState({ bugSending: true, bugResult: '' });
    const payload = { sim: 'waves-lab', text: text.slice(0, 4000), email: (st.bugEmail || '').trim().slice(0, 200), pageUrl: location.href, userAgent: navigator.userAgent, simState: window.simState || null, website: '' };
    fetch('https://sims-api.sethhopper.com/report', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      .then((r) => r.json().catch(() => ({})).then((j) => ({ ok: r.ok, j })))
      .then((res) => { if (res.ok && res.j && res.j.ok) this.setState({ bugSending: false, bugResult: 'ok:Thanks — your report was filed.', bugText: '' });
        else this.setState({ bugSending: false, bugResult: 'err:Could not send' + (res.j && res.j.error ? ' (' + res.j.error + ')' : '') + '. Please try again later.' }); })
      .catch(() => this.setState({ bugSending: false, bugResult: 'err:Network error — please try again.' })); }
}
