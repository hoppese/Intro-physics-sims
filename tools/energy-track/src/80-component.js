// =====================================================================
// Component -- the page's controller, deliberately thin: it owns the two
// canvases (the track and the graph strip) and the frame tick, turns pointer
// and key events into calls on the Sim, and asks the Renderer, the Graphs and
// the Panel to show the result. On the track: drag a control point to reshape
// it, drag the ball (or car) along it to choose the start, drag the U_g = 0
// tag to move the zero; double-click the track to add a point, a point to
// remove it. On the graph strip: drag to go to a moment of the run.
// =====================================================================
class Component extends DCLogic {
  state = { menuOpen: false, tracksOpen: false, showInfo: false, showShare: false, shareCopied: false, shareHide: false, showBug: false, bugText: '', bugEmail: '', bugSending: false, bugResult: '', draft: null };
  big = false;
  _obBig = /[?&]big=1(&|$)/.test((typeof location !== 'undefined' && location.search) || '');
  sim = new Sim();
  renderer = new Renderer();
  graphs = new Graphs();
  panel = new Panel(this);
  shown = '';
  hold = new Hold();

  renderVals() { return this.panel.all(); }
  componentDidMount() { window.__energy = this; if (!document.title) document.title = 'Energy Track'; Link.apply(this.sim);
    // task mode (?task=1, docs/BENCH-TASKS.md): only then is anything of 66-task.js used; without it the bench is as it always was
    const tp = TaskParams.read(); if (tp.on) { this.sim.startTask(tp); this.taskLink(); }
    else if (tp.setup) { const o = TaskSetup.read(tp.setup); if (o) this.sim.load(o); }   // (?setup= opens the open bench too: the same format as a task's)
    this.sim.setStage(Stage.read());   // (last, so that it knows what the page or the task opened)
    this.a11y = A11y.start({ canvas: () => this.canvas, scene: () => this.panel.scene(), busy: () => this.sim.playing || !!this.drag || !!this.hold.on, notice: () => this.sim.notice });
    this.publish(); this.refresh(); }
  componentDidUpdate() { this.publish(); this.taskSend(); }
  componentWillUnmount() { if (this.a11y) this.a11y.stop(); this.hold.stop(); clearInterval(this.timer); clearTimeout(this.taskTimer); if (this.onTaskMsg) window.removeEventListener('message', this.onTaskMsg); if (this.sizeObs) this.sizeObs.disconnect(); this.started = false; for (const [type, fn] of this.windowEvents()) window.removeEventListener(type, fn); }
  windowEvents() { return [['pointermove', this.onMove], ['pointerup', this.onUp], ['pointercancel', this.onUp], ['keydown', this.onKeyDown],
    ['pointerdown', this.holdDown], ['pointermove', this.holdMove], ['pointerup', this.holdUp], ['pointercancel', this.holdUp], ['blur', this.holdUp], ['keydown', this.holdKey], ['keyup', this.holdKeyUp], ['contextmenu', this.holdMenu]]; }

  // ---- steppers that keep going while held (72-hold.js): ⏭ and the event stepper's ◀ ▶, found by their data-hold name, so a
  // re-render that re-creates the button mid-hold changes nothing. Pointer: the press steps, the click after it does not;
  // keyboard: Enter or Space down on the button steps and repeats until it comes up (its click is prevented). ----
  holdAction(k) { const s = this.sim;
    if (k === 'step') return () => { if (s.ride.done && s.atEnd) return false; s.step(); return !(s.ride.done && s.atEnd); };
    if (k === 'prev') return () => s.prevEvent(); if (k === 'next') return () => s.nextEvent(); return null; }
  holdOf(e) { const b = e && e.target && e.target.closest ? e.target.closest('[data-hold]') : null; return b && b.dataset.hold ? b.dataset.hold : null; }
  holdStart(k, src) { const fn = this.holdAction(k); if (!fn) return; this.hold.start(k, () => { const r = fn(); this.refresh(); return r; }, src); }
  holdDown = (e) => { const k = this.holdOf(e); if (!k || (e.button != null && e.button !== 0)) return; e.preventDefault(); this.holdStart(k, 'pointer'); };
  holdMove = (e) => { if (this.hold.on && this.hold.src === 'pointer' && this.holdOf(e) !== this.hold.key) this.hold.stop(); };
  holdUp = () => { this.hold.stop(); };
  holdKey = (e) => { const k = this.holdOf(e); if (!k || (e.key !== 'Enter' && e.key !== ' ')) return; e.preventDefault(); e.stopPropagation(); if (!e.repeat) this.holdStart(k, 'key'); };
  holdKeyUp = (e) => { if (this.hold.src === 'key' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); this.hold.stop(); } };
  holdMenu = (e) => { if (this.holdOf(e)) e.preventDefault(); };

  run(fn) { return () => { fn(); this.refresh(); }; }
  refresh() { this.shown = this.stamp; this.forceUpdate(); }
  get stamp() { const s = this.sim; return s.rev + '|' + (s.notice ? 1 : 0) + '|' + Math.floor(s.time * 10) + '|' + (s.ride.done ? 1 : 0) + '|' + (s.ride.event || '').length + '|' + s.ride.events.length; }

  setCanvas = (el) => { if (el === this.canvas) return; this.canvas = el; if (!el) return; el.dataset.obResponsive = '1'; this.ctx = el.getContext('2d');
    el.addEventListener('pointerdown', this.onDown); TouchScroll.use(el, (e) => { const h = this.pick(this.local(e, el)); return !!h && ['point', 'rider', 'zero'].includes(h.kind); }); el.addEventListener('dblclick', this.onDouble); el.addEventListener('pointermove', this.onHover); this.start(); };
  setGraphCanvas = (el) => { if (el === this.gcanvas) return; this.gcanvas = el; if (!el) return; el.dataset.obResponsive = '1'; this.gctx = el.getContext('2d'); el.addEventListener('pointerdown', this.onGraphDown); this.start(); };
  start() { if (!this.started) { this.started = true; for (const [type, fn] of this.windowEvents()) window.addEventListener(type, fn); this.timer = setInterval(() => this.frame(), 1000 / 60); } this.sim.dirty = true; this.frame(); }
  size(c, key) { if (c.style.maxWidth) c.style.removeProperty('max-width'); const dpr = window.devicePixelRatio || 1, w = Math.round(c.clientWidth) || 600, h = Math.round(c.clientHeight) || 440, was = this[key];
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    this[key] = { w, h, dpr }; return !was || was.w !== w || was.h !== h || was.dpr !== dpr; }
  frame() { const s = this.sim; if (!this.ctx) return; const now = typeof performance !== 'undefined' ? performance.now() : Date.now(), dt = this.lastT ? (now - this.lastT) / 1000 : 0; this.lastT = now;
    if (this._obBig && this.canvas) { const wNow = Math.round(this.canvas.clientWidth) || 600, th = Math.round(Math.max(440, Math.min(wNow * 0.73, (window.innerHeight || 820) - 420))); if (this.canvas.style.height !== th + 'px') this.canvas.style.height = th + 'px'; }
    else this.fitHeight();
    let changed = this.size(this.canvas, 'cs'); if (this.gcanvas && this.size(this.gcanvas, 'gs')) changed = true; if (changed) s.dirty = true; s.tick(Math.min(dt, 0.1));
    if (s.notice) { if (Date.now() - s.notice.at > Renderer.NOTICE) s.notice = null; s.dirty = true; }
    if (s.dirty) this.draw(); if (this.stamp !== this.shown) this.refresh(); }
  // Everything on one screen: the graph strip's height follows the window's, and the picture is as tall as its width
  // allows (600:440) but no taller than leaves room for everything else in its column. (Not in ?big=1, which sizes it.)
  // In a task's frame the page sizes the frame to the bench (the size message), so the window's height is not the bench's to
  // follow (following it, frame and bench chase each other): there the picture keeps its natural 600:440 and the strip 160 px.
  fitHeight() { const c = this.canvas, gc = this.gcanvas, H = window.innerHeight || 800; if (!c || !c.isConnected || (this._fitN = (this._fitN || 0) + 1) % 6 !== 1) return;
    if (this.sim.task && this.framed) { if (gc && gc.style.height !== '160px') gc.style.height = '160px'; const h = Math.round(c.clientWidth * (this.sim.graph === 'off' ? 0.85 : 440 / 600));
      if (Math.abs(h - c.getBoundingClientRect().height) > 1) { c.style.aspectRatio = 'auto'; c.style.height = h + 'px'; } return; }
    const col = c.parentElement && c.parentElement.parentElement, other = col && col.nextElementSibling; if (!col) return;
    const content = (el) => { if (!el) return 0; const top = el.getBoundingClientRect().top; let b = top; for (const k of el.children) { const r = k.getBoundingClientRect(); if (r.height) b = Math.max(b, r.bottom); } return b - top + (parseFloat(getComputedStyle(el).paddingBottom) || 0); };
    const ch = c.getBoundingClientRect().height, left = content(col), right = content(other), card = this.framed && c.closest('[data-bench-card]'), doc = card ? card.offsetHeight : document.documentElement.scrollHeight, rest = doc - Math.max(left, right) + (left - ch);
    const fit = Component.heights({ room: H - rest + (gc ? gc.clientHeight : 0), H, width: c.clientWidth, graph: this.sim.graph !== 'off' && !!gc, framed: this.framed });
    if (gc && gc.style.height !== fit.graph + 'px') gc.style.height = fit.graph + 'px';
    if (Math.abs(fit.pic - ch) > 1) { c.style.aspectRatio = 'auto'; c.style.height = fit.pic + 'px'; } }
  // room: the height there is for the picture and the graph together. In a page's frame a graph may grow into spare room
  // (a tablet's frame is tall and the picture has its full height already), so no gray space is left under the bench.
  static heights(o) { const g0 = Math.round(Math.max(110, Math.min(o.width < 420 ? 140 : 200, o.H * 0.19))), natural = o.width * (o.graph ? 440 / 600 : 0.85);
    const graph = o.framed && o.graph ? Math.round(Math.max(g0, Math.min(2.2 * g0, o.room - natural))) : g0;
    return { graph, pic: Math.round(Math.max(200, Math.min(natural, o.room - (o.graph ? graph : 0)))) }; }
  draw() { const s = this.sim, c = this.cs; s.dirty = false; this.ctx.setTransform(c.dpr, 0, 0, c.dpr, 0, 0); this.renderer.draw(this.ctx, s, c.w, c.h);
    if (this.gctx && this.gs && s.graph !== 'off') { const q = this.gs; this.gctx.setTransform(q.dpr, 0, 0, q.dpr, 0, 0); this.graphs.draw(this.gctx, s, q.w, q.h); } }

  // ---- pointer on the track ----
  local(e, el) { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  get editable() { return true; }
  // what is under the pointer: a control point, the rider, the zero tag, or the track
  // (in a task, what it fixes cannot be picked up: the points of a fixed shape, a fixed start, a fixed zero; pressing a fixed
  // rider or a fixed zero tag says so on the canvas)
  pick(q) { const R = this.renderer, s = this.sim; if (!R.s) return null; const pts = s.can('shape') ? s.track.pts : [];
    let best = -1, bd = 11; pts.forEach((p, i) => { const d = Math.hypot(R.X(p.x) - q.x, R.Y(p.y) - q.y); if (d < bd) { bd = d; best = i; } }); if (best >= 0) return { kind: 'point', i: best };
    if (R.hit && Math.hypot(R.hit.x - q.x, R.hit.y - q.y) < R.hit.r) return s.can('start') ? { kind: 'rider' } : { kind: 'locked' };
    const z = R.zeroTag; if (z && q.x >= z.x0 - 4 && q.x <= z.x1 + 4 && q.y >= z.y0 - 4 && q.y <= z.y1 + 4) return s.can('zero') ? { kind: 'zero' } : { kind: 'locked' };
    if (!s.can('shape')) return null; const w = R.toWorld(q.x, q.y), near = s.track.nearest(w); if (near.d * R.s < 9) return { kind: 'track', u: near.u }; return null; }
  onHover = (e) => { if (this.drag || !this.canvas) return; const h = this.pick(this.local(e, this.canvas)), s = this.sim, i = h && h.kind === 'point' ? h.i : null;
    this.canvas.style.cursor = !h ? 'default' : h.kind === 'locked' ? 'not-allowed' : h.kind === 'zero' ? 'ns-resize' : h.kind === 'track' ? 'copy' : 'grab'; if (i !== s.hover) { s.hover = i; s.dirty = true; } };
  onDown = (e) => { if (e.button !== 0) return; const q = this.local(e, this.canvas), h = this.pick(q); if (!h || h.kind === 'track') return;
    if (h.kind === 'locked') { this.sim.say(TaskRules.NO); this.refresh(); return; } e.preventDefault(); try { this.canvas.setPointerCapture(e.pointerId); } catch (err) {}
    this.drag = h; if (h.kind === 'point') this.sim.sel = h.i; this.canvas.style.cursor = h.kind === 'zero' ? 'ns-resize' : 'grabbing'; this.sim.dirty = true; };
  onMove = (e) => { const d = this.drag; if (!d) return; const s = this.sim, R = this.renderer;
    if (d.kind === 'graph') { const t = this.graphs.timeAt(this.local(e, this.gcanvas).x); if (t != null) { s.seek(t); this.refresh(); } return; }
    const w = R.toWorld(this.local(e, this.canvas).x, this.local(e, this.canvas).y);
    if (d.kind === 'point') s.movePoint(d.i, w); else if (d.kind === 'rider') s.setRelease(s.track.sAt(s.track.nearest(w).u)); else if (d.kind === 'zero') s.set('y0', Math.round(w.y * 10) / 10);
    this.refresh(); };
  onUp = () => { if (!this.drag) return; this.drag = null; this.sim.sel = null; this.sim.dirty = true; if (this.canvas) this.canvas.style.cursor = 'default'; this.refresh(); };
  onDouble = (e) => { const h = this.pick(this.local(e, this.canvas)), s = this.sim; if (!h) return; e.preventDefault(); if (h.kind === 'point') s.removePoint(h.i); else if (h.kind === 'track') s.insertAt(h.u); this.refresh(); };
  // ---- the graph strip: drag to a moment ----
  onGraphDown = (e) => { if (e.button !== 0) return; const t = this.graphs.timeAt(this.local(e, this.gcanvas).x); if (t == null) return; e.preventDefault(); try { this.gcanvas.setPointerCapture(e.pointerId); } catch (err) {} this.drag = { kind: 'graph' }; this.sim.seek(t); this.refresh(); };

  get overlayOpen() { const s = this.state; return s.showShare || s.showInfo || s.showBug; }
  onKeyDown = (e) => { const tag = (e.target && e.target.tagName) || '', key = e.key;
    if (this.overlayOpen) { if (key === 'Escape') this.setState({ showShare: false, showInfo: false, showBug: false }); return; }
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') { if (key === 'Enter' && e.target.blur) e.target.blur(); return; }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const R = this.sim.task && this.sim.task.rules;
    if (key === ' ' && tag !== 'BUTTON') { if (R && R.hides('clock')) return; e.preventDefault(); this.sim.toggle(); this.refresh(); }
    else if ((key === 'ArrowRight' || key === 'ArrowLeft') && !e.shiftKey) { if (R && R.hides('events')) return; e.preventDefault(); if (key === 'ArrowRight') this.sim.nextEvent(); else this.sim.prevEvent(); this.refresh(); }
    else if (key === 'Escape' && (this.state.menuOpen || this.state.tracksOpen)) this.setState({ menuOpen: false, tracksOpen: false }); };

  publish() { try { const s = this.sim, snap = s.snapshot(); window.simState = { sim: 'energy-track', ...snap };
    window.simAPI = { get: () => s.snapshot(), set: () => {}, hideValues: (on) => { s.hide(on); this.refresh(); }, preset: (k) => { const ok = s.choose(k); this.refresh(); return ok; }, share: () => Link.url(s, s.hidden) };
    if (window.parent && window.parent !== window) window.parent.postMessage({ type: 'sim-state', sim: 'energy-track', ...snap }, '*'); } catch (e) {} }

  // ---- task mode: the messages of protocol version 1 between the bench and the page around it ----
  get framed() { try { return window.self !== window.top; } catch (err) { return true; } }
  post(msg) { if (!this.framed) return; try { window.parent.postMessage({ source: 'bench', v: 1, lab: 'energy-track', ...msg }, '*'); } catch (e) {} }
  taskLink() { if (!this.framed) return; this.taskLast = ''; this.taskAt = 0; this.taskRun = null; this.taskRide = null; this.taskEvT = -1;
    this.onTaskMsg = (e) => { const d = e.data; if (e.source !== window.parent || !d || typeof d !== 'object' || d.source !== 'task' || d.v !== 1) return; const s = this.sim;
      if (d.type === 'get') { this.taskSend(true); return; }
      if (d.type === 'reset') s.resetTask(); else if (d.type === 'run') { if (!s.playing) s.play(); } else if (d.type === 'pause') s.pause();
      else if (d.type === 'load' && typeof d.setup === 'string') s.loadTask(d.setup); else return;
      this.refresh(); this.taskSend(true); };
    window.addEventListener('message', this.onTaskMsg);
    this.post({ type: 'ready' }); this.taskSize(); this.taskSend(true);
    // (the page sizes its frame to the bench's card, so nothing is cut off and there is no grey margin)
    const watch = () => { const card = document.querySelector('[data-bench-card]'); if (!card) { setTimeout(watch, 200); return; }
      try { this.sizeObs = new ResizeObserver(() => this.taskSize()); this.sizeObs.observe(card); this.sizeObs.observe(document.body); } catch (e) {} this.taskSize(); };
    watch(); window.addEventListener('resize', () => this.taskSize()); }
  taskSize() { const card = document.querySelector('[data-bench-card]'); if (!card) return;
    const c = card.getBoundingClientRect(), w = Math.ceil(c.right + window.scrollX), h = Math.ceil(c.bottom + window.scrollY);
    if (w + 'x' + h === this.taskWH) return; this.taskWH = w + 'x' + h; this.post({ type: 'size', width: w, height: h }); }
  // the state summary, at most five times a second and only when it has changed (now: straight away); the moments worth knowing about as events
  taskSend(now) { const s = this.sim; if (!s.task || !this.framed || !this.onTaskMsg) return; const r = s.ride, n = BenchSummary.n;
    const run = s.playing ? 'on' : r.done ? 'end' : 'off';
    if (this.taskRun && run !== this.taskRun && (run !== 'off' || this.taskRun === 'on')) this.post({ type: 'event', name: run === 'on' ? 'run-start' : run === 'end' ? 'run-end' : 'pause', data: { t: n(r.t), why: r.done || null } });
    // (a new ride -- reset, a change, a jump back -- starts the count again; only what happened since the last message is sent)
    if (this.taskRide !== r || r.t < this.taskEvT) { this.taskRide = r; this.taskEvT = r.t - 1e-9; }
    for (const ev of r.events) if (ev.t > this.taskEvT + 1e-9 && ev.t <= r.t + 1e-9 && BenchSummary.EVENT[ev.kind] && ev.kind !== 'done') this.post({ type: 'event', name: BenchSummary.EVENT[ev.kind], data: { t: n(ev.t), x: n(ev.r.x), y: n(ev.r.y), v: n(ev.d && ev.d.v != null ? ev.d.v : null) } });
    this.taskEvT = Math.max(this.taskEvT, r.t); const turned = this.taskRun !== run; this.taskRun = run;
    const ms = Date.now() - this.taskAt; if (!now && !turned && ms < 200) { if (!this.taskTimer) this.taskTimer = setTimeout(() => { this.taskTimer = null; this.taskSend(); }, 200 - ms); return; }
    const state = BenchSummary.of(s, s.task.base), text = JSON.stringify(state); if (!now && text === this.taskLast) return;
    this.taskLast = text; this.taskAt = Date.now(); this.post({ type: 'state', state, setup: TaskSetup.encode(Link.fields(s, s.hidden && !s.task.rules.hides('energies'), true)) }); }

  copyShare() { const url = Link.url(this.sim, this.state.shareHide), done = () => this.setState({ shareCopied: true });
    try { const r = navigator.clipboard && navigator.clipboard.writeText(url); if (r && r.then) r.then(done, done); else done(); } catch (e) { done(); } }

  submitBug() { const st = this.state, text = (st.bugText || '').trim(); if (text.length < 3) { this.setState({ bugResult: 'err:Please describe the problem first.' }); return; } if (st.bugSending) return;
    this.setState({ bugSending: true, bugResult: '' });
    const payload = { sim: 'energy-track', text: text.slice(0, 4000), email: (st.bugEmail || '').trim().slice(0, 200), pageUrl: location.href, userAgent: navigator.userAgent, simState: window.simState || null, website: '' };
    fetch('https://sims-api.sethhopper.com/report', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      .then((r) => r.json().catch(() => ({})).then((j) => ({ ok: r.ok, j })))
      .then((res) => { if (res.ok && res.j && res.j.ok) this.setState({ bugSending: false, bugResult: 'ok:Thanks — your report was filed.', bugText: '' });
        else this.setState({ bugSending: false, bugResult: 'err:Could not send' + (res.j && res.j.error ? ' (' + res.j.error + ')' : '') + '. Please try again later.' }); })
      .catch(() => this.setState({ bugSending: false, bugResult: 'err:Network error — please try again.' })); }
}
