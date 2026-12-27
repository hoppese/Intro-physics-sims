// =====================================================================
// Component -- the page's controller, deliberately thin: it owns the canvas
// and the frame tick, turns pointer, wheel and key events into calls on the
// Sim and its camera, and asks the Renderer and the Panel to show the result.
// =====================================================================
class Component extends DCLogic {
  state = { menuOpen: false, sitsOpen: false, showInfo: false, showShare: false, shareCopied: false, shareHide: false, showBug: false, bugText: '', bugEmail: '', bugSending: false, bugResult: '', draft: null };
  big = false;
  _obBig = /[?&]big=1(&|$)/.test((typeof location !== 'undefined' && location.search) || '');
  sim = new Sim();
  renderer = new Renderer();
  panel = new Panel(this);
  shown = '';

  renderVals() { return this.panel.all(); }

  componentDidMount() { window.__circular = this; if (!document.title) document.title = 'Circular Motion';
    // task mode (?task=1, docs/BENCH-TASKS.md): only then is anything in 66-task.js used; without it the bench is as it always was
    const tp = TaskParams.read(); if (tp.on) { Task.start(this.sim, tp); this.taskLink(); }
    else { const su = TaskSetup.read(tp.setup); if (su) Task.open(this.sim, su); else Link.apply(this.sim); }       // (?setup= opens the open bench too)
    this.sim.setStage(Stage.read());   // (last, so that it knows what the page or the task opened)
    this.a11y = A11y.start({ canvas: () => this.canvas, scene: () => this.panel.scene(), busy: () => this.sim.playing || !!this.drag, notice: () => this.panel.event() });
    this.publish(); this.refresh(); }
  componentDidUpdate() { this.publish(); this.taskSend(); }
  componentWillUnmount() { if (this.a11y) this.a11y.stop(); clearInterval(this.timer); clearTimeout(this.taskTimer); if (this.onTaskMsg) window.removeEventListener('message', this.onTaskMsg); if (this.onTaskResize) window.removeEventListener('resize', this.onTaskResize);
    if (this.sizeObs) this.sizeObs.disconnect(); this.started = false; for (const [type, fn] of this.windowEvents()) window.removeEventListener(type, fn); }
  windowEvents() { return [['pointermove', this.onMove], ['pointerup', this.onUp], ['pointercancel', this.onUp], ['keydown', this.onKeyDown]]; }

  run(fn) { return () => { fn(); this.refresh(); }; }
  // (in a task, every change goes through the catch-all first: a change that breaks a lock is taken back)
  refresh() { if (this.sim.task) Task.guard(this.sim); this.shown = this.stamp; this.forceUpdate(); }
  // everything the panel depends on: when it changes, the panel is drawn again (the clock's numbers ten times a second)
  get stamp() { const s = this.sim; return s.rev + '|' + s.cam.view + '|' + Math.floor(s.time * 20) + '|' + ((this._cw || 600) < Renderer.NARROW); }

  setCanvas = (el) => { if (el === this.canvas) return; this.canvas = el; if (!el) return; el.dataset.obResponsive = '1'; this.ctx = el.getContext('2d');
    el.addEventListener('pointerdown', this.onDown); TouchScroll.use(el, (e) => (this.onInset(this.at(e)) ? true : this.viewLocked ? false : this.sim.task ? 'side' : true)); el.addEventListener('wheel', this.onWheel, { passive: false });
    if (!this.started) { this.started = true; for (const [type, fn] of this.windowEvents()) window.addEventListener(type, fn); this.timer = setInterval(() => this.frame(), 1000 / 60); }
    this.sim.dirty = true; this.frame(); };
  // in a page's frame of a fixed height, with the panel beside it, the picture takes the height that is there: FrameFit
  fit = new FrameFit();
  fitFrame(now) { if (!this.framed || this.sim.task || this._obBig || !this.canvas) return; const card = this.canvas.closest('[data-bench-card]'), panel = document.querySelector('[data-panel]'); if (!card || !panel) return;
    const c = this.canvas.getBoundingClientRect(), side = panel.getBoundingClientRect().left > c.right - 2;
    if (this.fit.step(now, { frame: { w: window.innerWidth, h: window.innerHeight }, card: card.offsetHeight, pic: c.height, graph: 0, width: c.width, g0: 0, side })) this.sim.dirty = true; }
  obResize() { const c = this.canvas; if (!c) return false; const dpr = window.devicePixelRatio || 1;
    if (this._obBig) { const wNow = Math.round(c.clientWidth) || 600, th = Math.round(Math.max(440, Math.min(wNow * 0.7, (window.innerHeight || 820) - 210))); if (c.style.height !== th + 'px') c.style.height = th + 'px'; }
    else { const th = this.fit.h ? this.fit.h + 'px' : ''; if (this.fit.on !== th) { this.fit.on = th; c.style.height = th; } }
    const w = Math.round(c.clientWidth) || 600, h = Math.round(c.clientHeight) || 440; let changed = w !== this._cw || h !== this._ch || dpr !== this.dpr; this._cw = w; this._ch = h; this.dpr = dpr;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); changed = true; }
    return changed; }
  frame() { const s = this.sim; if (!this.ctx) return; const now = typeof performance !== 'undefined' ? performance.now() : Date.now(), dt = this.lastT ? (now - this.lastT) / 1000 : 0; this.lastT = now;
    this.fitFrame(now); if (this.obResize()) s.dirty = true; s.tick(Math.min(dt, 0.1));
    if (s.notice && Date.now() - s.notice.at > 4000) { s.notice = null; s.bump(); }
    if (s.dirty) this.draw(); if (this.stamp !== this.shown) this.refresh(); }
  draw() { const g = this.ctx, s = this.sim; s.cam.resize(this._cw, this._ch); s.dirty = false; g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); this.renderer.draw(g, s, this._cw, this._ch); }

  // ---- drag to turn the view, Shift+drag (or two fingers) to pan it, the wheel (or a pinch) zooms; the cross-section
  // on a curve is dragged on its own (a press on it never turns the view) ----
  get viewLocked() { return this.sim.viewLocked; }
  pts = new Map();                                                               // (the pointers down on the picture)
  at(e) { const r = this.canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  onInset(p) { const b = this.renderer.inset; return !!b && p.x >= b.x0 && p.x <= b.x1 && p.y >= b.y0 && p.y <= b.y1; }
  two() { const [a, b] = [...this.pts.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, span: Math.hypot(a.x - b.x, a.y - b.y) }; }
  onDown = (e) => { if (e.button !== 0) return; e.preventDefault();
    // (a press on the picture takes the focus off a slider or box, so Space runs the clock again; a typed value is committed)
    const f = document.activeElement; if (f && f !== document.body && /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(f.tagName) && f.blur) f.blur();
    const p = this.at(e), cap = () => { try { this.canvas.setPointerCapture(e.pointerId); } catch (err) {} };
    if (!this.pts.size && this.onInset(p)) { const b = this.renderer.inset; cap(); this.drag = { inset: true, id: e.pointerId, dx: p.x - b.x0, dy: p.y - b.y0 }; this.canvas.style.cursor = 'move'; return; }
    if (this.viewLocked || (this.drag && this.drag.inset)) return; cap(); this.pts.set(e.pointerId, p);
    this.drag = this.pts.size >= 2 ? { two: this.two() } : { x: p.x, y: p.y }; this.canvas.style.cursor = 'grabbing'; };
  onMove = (e) => { const d = this.drag;
    if (!d) { if (this.canvas && e.target === this.canvas) this.canvas.style.cursor = this.onInset(this.at(e)) ? 'move' : this.viewLocked ? 'default' : 'grab'; return; }
    const p = this.at(e);
    if (d.inset) { if (e.pointerId === d.id) this.sim.moveInset(p.x - d.dx, p.y - d.dy, this._cw || 600, this._ch || 440); return; }
    if (this.viewLocked || !this.pts.has(e.pointerId)) return; this.pts.set(e.pointerId, p);
    const s = this.sim; if (d.two && this.pts.size >= 2) { const t = this.two(); s.slide(d.two.x, d.two.y, t.x, t.y); if (d.two.span > 12 && t.span > 12) s.zoom(t.span / d.two.span); this.drag = { two: t }; }
    else if (!d.two) { if (e.shiftKey) s.slide(d.x, d.y, p.x, p.y); else s.turn(p.x - d.x, p.y - d.y); this.drag = { x: p.x, y: p.y }; } };
  onUp = (e) => { const d = this.drag; this.pts.delete(e.pointerId); if (!d) return;
    if (d.inset) { if (e.pointerId !== d.id) return; }
    else if (this.pts.size) { const [q] = [...this.pts.values()]; this.drag = this.pts.size >= 2 ? { two: this.two() } : { x: q.x, y: q.y }; return; }   // (one finger of two lifted: go on turning)
    this.drag = null; this.pts.clear(); if (this.canvas) this.canvas.style.cursor = this.viewLocked ? 'default' : 'grab'; };
  get framed() { try { return window.self !== window.top; } catch (err) { return true; } }
  onWheel = (e) => { if (this.framed && !e.ctrlKey && !e.metaKey) return; e.preventDefault(); this.sim.zoom(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.004)); };

  get overlayOpen() { const s = this.state; return s.showShare || s.showInfo || s.showBug; }
  onKeyDown = (e) => { const tag = (e.target && e.target.tagName) || '', key = e.key;
    if (key === 'Escape' && this.state.sitsOpen) { this.setState({ sitsOpen: false }); return; }
    if (this.overlayOpen) { if (key === 'Escape') this.setState({ showShare: false, showInfo: false, showBug: false }); return; }
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') { if (key === 'Enter' && e.target.blur) e.target.blur(); return; }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (key === ' ' && tag !== 'BUTTON') { e.preventDefault(); if (this.sim.task && this.sim.task.rules.hides('clock')) return; this.sim.toggle(); this.refresh(); }
    else if (key === 'Escape' && this.state.menuOpen) this.setState({ menuOpen: false }); };

  publish() { try { const s = this.sim, snap = s.snapshot(); window.simState = { sim: 'circular-motion', ...snap };
    window.simAPI = { get: () => s.snapshot(), set: () => {}, hideValues: (on) => { s.hide(on); this.refresh(); }, preset: (k) => { const ok = s.choose(k); this.refresh(); return ok; }, share: () => Link.url(s, s.hidden) };
    if (window.parent && window.parent !== window) window.parent.postMessage({ type: 'sim-state', sim: 'circular-motion', ...snap }, '*'); } catch (e) {} }

  // ---- task mode: the messages of protocol version 1 between the bench and the page around it ----
  // To the parent: ready, size, state (with the set-up as a code, for saving), event. From the parent (and only from
  // it): get, reset, run, pause, and load (a saved set-up to put back). No message carries an answer.
  post(msg) { if (!this.framed) return; try { window.parent.postMessage({ source: 'bench', v: 1, lab: 'circular-motion', ...msg }, '*'); } catch (e) {} }
  taskLink() { if (!this.framed) return; this.taskLast = ''; this.taskAt = 0; this.taskRun = null; this.taskWhy = null;
    this.onTaskMsg = (e) => { const d = e.data; if (e.source !== window.parent || !d || typeof d !== 'object' || d.source !== 'task' || d.v !== 1) return; const s = this.sim;
      if (d.type === 'get') { this.taskSend(true); return; }
      if (d.type === 'reset') { Task.reset(s); this.setState({ draft: null }); } else if (d.type === 'run') s.play(); else if (d.type === 'pause') s.pause();
      else if (d.type === 'load' && typeof d.setup === 'string') { Task.load(s, d.setup); this.setState({ draft: null }); } else return;
      this.refresh(); this.taskSend(true); };
    window.addEventListener('message', this.onTaskMsg);
    this.post({ type: 'ready' }); this.taskSize(); this.taskSend(true);
    // (the page sizes its frame to the bench's card, so nothing is cut off and there is no grey margin)
    const watch = () => { const card = document.querySelector('[data-bench-card]'); if (!card) { setTimeout(watch, 200); return; }
      try { this.sizeObs = new ResizeObserver(() => this.taskSize()); this.sizeObs.observe(card); this.sizeObs.observe(document.body); } catch (e) {} this.taskSize(); };
    watch(); this.onTaskResize = () => this.taskSize(); window.addEventListener('resize', this.onTaskResize); }
  taskSize() { const card = document.querySelector('[data-bench-card]'); if (!card) return;
    const c = card.getBoundingClientRect(), w = Math.ceil(c.right + window.scrollX), h = Math.ceil(c.bottom + window.scrollY);
    if (w + 'x' + h === this.taskWH) return; this.taskWH = w + 'x' + h; this.post({ type: 'size', width: w, height: h }); }
  // the state summary, at most five times a second and only when it has changed (now: straight away)
  taskSend(now) { const s = this.sim; if (!s.task || !this.framed || !this.onTaskMsg) return;
    // (moments worth knowing about: a run starting, pausing and ending; the motion leaving its circle)
    const run = s.playing ? 'on' : s.sit.done ? 'end' : 'off', why = BenchSummary.why(s), N = BenchSummary.n;
    if (this.taskRun && run !== this.taskRun && (run !== 'off' || this.taskRun === 'on')) this.post({ type: 'event', name: run === 'on' ? 'run-start' : run === 'end' ? 'run-end' : 'pause', data: { t: N(s.time), why } });
    if (why && why !== this.taskWhy && s.time > 0) this.post({ type: 'event', name: why, data: { t: N(s.time), what: s.sit.done || s.sit.event || '' } });
    this.taskWhy = why; const turned = this.taskRun !== run; this.taskRun = run;
    const ms = Date.now() - this.taskAt; if (!now && !turned && ms < 200) { if (!this.taskTimer) this.taskTimer = setTimeout(() => { this.taskTimer = null; this.taskSend(); }, 200 - ms); return; }
    const state = BenchSummary.of(s), text = JSON.stringify(state); if (!now && text === this.taskLast) return;
    this.taskLast = text; this.taskAt = Date.now(); this.post({ type: 'state', state, setup: TaskSetup.of(s) }); }

  copyShare() { const url = Link.url(this.sim, this.state.shareHide), done = () => this.setState({ shareCopied: true });
    try { const r = navigator.clipboard && navigator.clipboard.writeText(url); if (r && r.then) r.then(done, done); else done(); } catch (e) { done(); } }

  submitBug() { const st = this.state, text = (st.bugText || '').trim(); if (text.length < 3) { this.setState({ bugResult: 'err:Please describe the problem first.' }); return; } if (st.bugSending) return;
    this.setState({ bugSending: true, bugResult: '' });
    const payload = { sim: 'circular-motion', text: text.slice(0, 4000), email: (st.bugEmail || '').trim().slice(0, 200), pageUrl: location.href, userAgent: navigator.userAgent, simState: window.simState || null, website: '' };
    fetch('https://sims-api.sethhopper.com/report', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      .then((r) => r.json().catch(() => ({})).then((j) => ({ ok: r.ok, j })))
      .then((res) => { if (res.ok && res.j && res.j.ok) this.setState({ bugSending: false, bugResult: 'ok:Thanks — your report was filed.', bugText: '' });
        else this.setState({ bugSending: false, bugResult: 'err:Could not send' + (res.j && res.j.error ? ' (' + res.j.error + ')' : '') + '. Please try again later.' }); })
      .catch(() => this.setState({ bugSending: false, bugResult: 'err:Network error — please try again.' })); }
}
