// =====================================================================
// Component -- the page's controller, and deliberately thin. It owns the
// canvas and the clock tick, turns browser events into calls on the
// PointerTool and the Workbench, and asks the Renderer and the Panel to show
// the result. Nothing about circuits is decided here.
// =====================================================================
class Component extends DCLogic {
  state = { hide: false, peek: {}, menuOpen: false, addOpen: false, presetOpen: false, showShare: false, shareCopied: false, shareHide: false, showInfo: false, showExample: false, showSol: false, showKey: false, cover: false,
    showBug: false, bugText: '', bugEmail: '', bugSending: false, bugResult: '', draft: null, graphBig: false, text: TextPane.atStart() };
  big = false;
  static SLIM = 480;     // a canvas narrower than this (CSS px) puts the graph under the circuit...
  static UNDER = 140;    // ...in a strip this high
  _obBig = /[?&]big=1(&|$)/.test((typeof location !== 'undefined' && location.search) || '');
  bench = new Workbench();
  tool = new PointerTool(this.bench);
  renderer = new Renderer();
  graphs = new GraphPainter();
  example = new WorkedExample('series');
  words = new Words(this);
  text = new TextPane(this, this.words, () => !!this.tool.gesture || (this.bench.circuit.clocked && this.bench.sim.playing));   // the text view (09-text-pane.js)
  panel = new Panel(this);
  fit = new FrameFit();
  stacked = false;       // is the panel under the canvas, not beside it? (measured: see place)
  dirty = false;

  renderVals() { return this.panel.all(); }

  // ---- lifecycle ----
  componentDidMount() { window.__circuitLab = this; TextPane.install(); const b = this.bench, link = ShareLink.read(); let loaded = false;
    // (the bundle's template has no <title>: without this the browser tab shows the bare address)
    if (!document.title) document.title = 'Circuit Bench' + (Scope.on ? ' (Probe)' : '');
    if (link) { try { const c = Circuit.decode(link.net, Workbench.NC, Workbench.NR); if (!c.isEmpty) { b.replace(c); loaded = true; if (link.hide) this.setState({ hide: true }); } } catch (e) {} }
    if (!loaded) b.loadPreset('series');
    // how the page wants it opened: names on parts, readings covered until asked for (ShareLink.look)
    const look = ShareLink.look(); if (look.cover) this.setState({ cover: true, hide: true, peek: {} });
    b.history.clear();
    // task mode (?task=1, docs/BENCH-TASKS.md): only then is anything below set up; without it the bench is as it always was
    const tp = TaskParams.read(); if (tp.on) { b.startTask(tp); const R = b.task.rules;
      if (R.hides('values') || (b.task.hide && !R.shows('values'))) this.setState({ hide: true, peek: {} }); else if (R.shows('values')) this.setState({ hide: false, peek: {} });
      this.taskLink(); }
    if (!b.task) ShareLink.tag(b.circuit, look.names); b.setStage(Stage.read());   // (last, so that it knows what the page or the task opened)
    this.a11y = A11y.start({ canvas: () => this.canvas, scene: () => this.panel.scene(), busy: () => !!this.tool.gesture || (b.circuit.clocked && b.sim.playing), notice: () => b.notice });
    this.publish(); this.forceUpdate(); }
  componentDidUpdate() { this.publish(); this.taskSend(); this.text.draw(); }
  componentWillUnmount() { if (this.a11y) this.a11y.stop(); clearInterval(this.timer); clearTimeout(this.taskTimer); if (this.onTaskMsg) window.removeEventListener('message', this.onTaskMsg); if (this.sizeObs) this.sizeObs.disconnect(); this.started = false; for (const [type, fn] of this.windowEvents()) window.removeEventListener(type, fn); }
  windowEvents() { return [['pointermove', this.onMove], ['pointerup', this.onUp], ['pointercancel', this.onUp], ['keydown', this.onKeyDown], ['keyup', this.onKeyUp], ['blur', this.onWindowBlur]]; }

  // run something from a button, then show the result
  run(fn) { return () => { fn(); this.refresh(); }; }
  refresh() { this.dirty = false; this.read = this.bench.sol; this.forceUpdate(); }

  // ---- canvases ----
  setCanvas = (el) => { if (el === this.canvas) return; this.canvas = el; if (!el) return;
    el.dataset.obResponsive = '1'; this.ctx = el.getContext('2d');
    el.addEventListener('pointerdown', this.onDown); el.addEventListener('wheel', this.onWheel, { passive: false }); el.addEventListener('mousedown', this.onMouseDown);
    if (!this.started) { this.started = true; for (const [type, fn] of this.windowEvents()) window.addEventListener(type, fn); this.last = performance.now(); this.timer = setInterval(() => this.frame(), 1000 / 60); }
    this.draw(); };
  // The graph sits along the bottom of the canvas. Clicking it enlarges it to cover the canvas, and again
  // puts it back; the pointer over it reads the traces off.
  setGraphCanvas = (el) => { if (el === this.gcanvas) return; this.gcanvas = el; this.gctx = null; this.ghover = null; if (!el) return; this.gctx = el.getContext('2d');
    el.addEventListener('click', () => this.setState((s) => ({ graphBig: !s.graphBig })));
    const over = (e) => { this.ghover = e.clientX - el.getBoundingClientRect().left; };
    el.addEventListener('pointermove', over); el.addEventListener('pointerdown', over); el.addEventListener('pointerleave', () => { this.ghover = null; }); };
  // how much of the canvas the graph takes while it is docked, and whether it is showing / enlarged
  // (on a slim canvas the graph is added below the circuit instead of taken out of it: see obResize)
  get dock() { const on = this.bench.sim.graphing, ch = this._ch || 400; return { on, big: on && !!this.state.graphBig, h: on ? this._under || Math.round(Math.max(126, Math.min(210, ch * 0.38))) : 0, full: ch }; }
  // keep the drawing buffer matched to the canvas's size on the page (taller in ?big=1)
  obResize() { const c = this.canvas; if (!c) return; const dpr = window.devicePixelRatio || 1;
    if (this._obBig) { const wNow = Math.round(c.clientWidth) || 560, th = Math.round(Math.max(400, Math.min(wNow * 0.62, (window.innerHeight || 820) - 210))); if (c.style.height !== th + 'px') c.style.height = th + 'px'; }
    // A slim canvas (a phone, a narrow embed) is too short to share with the graph -- the circuit would be left
    // a strip it cannot be read in. There the circuit keeps the whole of its usual height and the canvas grows
    // by the graph's. (Only the height this code set itself is ever taken off again.)
    // (A height the user dragged out with the corner handle is a stylesheet rule marked important, so it wins;
    // then the graph goes back to taking its share of whatever height that is.)
    // (In a page's frame of a fixed height, FrameFit has worked out the height that fills it: see fitFrame.)
    else { const wNow = Math.round(c.clientWidth) || 560, slim = wNow < Component.SLIM && this.bench.sim.graphing, px = slim ? Math.round(wNow * 400 / 560) + Component.UNDER : this.fit.h, want = px ? px + 'px' : '';
      if ((this._slimH || '') !== want) { c.style.height = want; this._slimH = want; }
      this._under = slim && px && Math.abs(Math.round(c.clientHeight) - px) <= 2 ? Component.UNDER : 0; }
    const w = Math.round(c.clientWidth) || 560, h = Math.round(c.clientHeight) || 400; this._cw = w; this._ch = h;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    this.dpr = dpr; }

  // where the panel is, beside the canvas or under it; and in a page's frame of a fixed height, with the panel beside it, the
  // picture takes the height that is there (06-frame-fit.js), so that nothing is cut off at the bottom
  place(now) { if (!this.canvas) return; const card = this.canvas.closest('[data-bench-card]'), panel = document.querySelector('[data-panel]'); if (!card || !panel) return;
    const c = this.canvas.getBoundingClientRect(), side = panel.getBoundingClientRect().left > c.right - 2;
    if (side === this.stacked) { this.stacked = !side; this.dirty = true; }
    if (!this.framed || this.bench.task || this._obBig || this.state.graphBig || this._under) return;   // (_under: a narrow canvas has grown for its graph)
    if (this.fit.step(now, { frame: { w: window.innerWidth, h: window.innerHeight }, card: card.offsetHeight, pic: c.height, graph: 0, width: c.width, g0: 0, side })) this.dirty = true; }

  // ---- the clock ----
  frame() { const now = performance.now(), dt = Math.min(0.1, Math.max(0, (now - this.last) / 1000)); this.last = now; const sim = this.bench.sim;
    const moved = sim.advance(dt); if (!sim.timed || sim.playing) this.renderer.advance(dt, this.bench.circuit, sim.sol);
    if (moved && (this.ticks = (this.ticks || 0) + 1) % 4 === 0) this.dirty = true;
    this.place(now);
    // (the labels on the canvas change when the panel does, so that the same meter never says two things at once)
    if (this.dirty || !sim.running) this.read = sim.sol;
    this.draw(); if (this.dirty) this.refresh(); }

  get still() { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (err) { return false; } }

  // ---- drawing (changes no state but the view, which follows the canvas's size) ----
  draw() { const g = this.ctx, b = this.bench; if (!g) return; this.obResize();
    const dock = this.dock; if (this.state.graphBig && !dock.on) this.setState({ graphBig: false });
    // the circuit has the canvas above the graph to itself
    if (b.view.resize(this._cw, this._ch - dock.h)) { if (b.view.auto) b.fit(); this.dirty = true; }      // dirty: the zoom read-out has to follow
    const now = Date.now(), st = this.state, fade = (x) => Math.max(0, Math.min(1, x));
    const life = b.notice ? 2600 + 35 * Math.max(0, b.notice.text.length - 40) : 0;      // longer notices stay up longer
    if (b.notice && now - b.notice.at > life) b.notice = null; if (b.flash && now - b.flash.at > 700) b.flash = null;
    // A turn is shown happening: the part swings round to where it now is, quickly at first. One that
    // was refused starts the way it was asked to go and falls back. (Not when the reader has asked for less motion.)
    let turn = null; const T = b.turn; if (T) { const u = (now - T.at) / (T.ok ? 260 : 300);
      if (!(u >= 0 && u < 1) || this.still) b.turn = null;
      else turn = { id: T.id, pivot: T.pivot, settled: T.ok ? u : 1, angle: T.ok ? -T.dir * (Math.PI / 2) * (1 - u) ** 2.4 : T.dir * 0.3 * Math.sin(Math.PI * u) * (1 - u) }; }
    const R = b.task && b.task.rules, sealed = !!(R && R.hides('values'));
    const scene = { circuit: b.circuit, view: b.view, sol: b.sol, read: this.read || b.sol, dpr: this.dpr, names: b.circuit.labels(), selId: b.selId, hide: !!st.hide || sealed, revealed: (id) => !sealed && !!st.peek[id], flowing: !(R && R.hides('current')),
      probe: b.probe, probeV: b.probeV, turn,
      message: b.notice ? { text: b.notice.text, bad: b.notice.bad, at: b.notice.at, alpha: fade((life - (now - b.notice.at)) / 400) } : null,
      flash: b.flash ? { segs: b.flash.segs, alpha: fade(1 - (now - b.flash.at) / 700) } : null };
    this.tool.decorate(scene); this.renderer.draw(g, scene);
    // the strip the graph sits over is painted in the graph's own ground, so a frame in which the page has
    // not yet caught up with a change of size shows dark there, never the white of the card behind
    if (dock.on) { g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); g.fillStyle = '#0b121b'; g.fillRect(0, this._ch - dock.h, this._cw, dock.h); }
    const cur = this.tool.cursor; if (this.canvas.style.cursor !== cur) this.canvas.style.cursor = cur;
    if (this.gctx && dock.on) this.drawGraph(scene.names, dock, sealed); }
  // the graph keeps its own buffer matched to its box, which changes size as it is enlarged.
  // (openbig.js pins every canvas after the first to the width it had at load, so that a companion strip
  // does not balloon; this one is meant to span its dock at any size, so the pin is taken off again.)
  drawGraph(names, dock, sealed) { const c = this.gcanvas, b = this.bench, st = this.state, dpr = window.devicePixelRatio || 1; if (c.style.maxWidth) c.style.removeProperty('max-width');
    const w = Math.round(c.clientWidth), h = Math.round(c.clientHeight); if (!(w > 40 && h > 40)) return;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    this.graphs.draw(this.gctx, { dpr, w, h, top: dock.big ? 30 : 0, clear: dock.big ? 0 : 66, t: b.sim.t, origin: b.sim.origin, hover: this.ghover, empty: Scope.on ? 'Click any part to see its trace.' : '',
      traces: b.traces().map((tr) => ({ ...tr, name: (names.get(tr.id) || {}).text || 'Wire', shown: !sealed && (!st.hide || !!st.peek[tr.id]) })) }); }

  // ---- pointer ----
  at(e) { const r = this.canvas.getBoundingClientRect(), v = this.bench.view, sx = (e.clientX - r.left) * (this._cw / (r.width || this._cw)), sy = (e.clientY - r.top) * (this._ch / (r.height || this._ch)); return { sx, sy, ...v.toWorld(sx, sy), coarse: e.pointerType === 'touch' }; }
  onMouseDown = (e) => { if (e.button === 1) e.preventDefault(); };      // no auto-scroll on a middle-button pan
  onDown = (e) => { if (e.button !== 0 && e.button !== 1) return; e.preventDefault();
    const a = document.activeElement; if (a && a !== document.body && a.blur) a.blur();     // commits a value being typed
    try { this.canvas.setPointerCapture(e.pointerId); } catch (err) {}
    if (e.pointerType === 'touch') this.tool.touchDown(e.pointerId, this.at(e), e.isPrimary); else this.tool.down(this.at(e), e.button === 1 || this.tool.space);
    this.dirty = true; };
  onMove = (e) => { if (!this.canvas) return; if (e.pointerType === 'touch') { if (this.tool.touchMove(e.pointerId, this.at(e))) this.dirty = true; return; }
    if (this.tool.gesture) { this.tool.move(this.at(e)); this.dirty = true; } else if (e.target === this.canvas) this.tool.move(this.at(e)); else this.tool.leave(); };
  onUp = (e) => { if (!this.canvas) return; if (e.pointerType === 'touch') { if (this.tool.touchUp(e.pointerId, this.at(e), e.type === 'pointercancel')) this.dirty = true; return; }
    if (!this.tool.gesture) return; if (e.type === 'pointercancel') this.tool.cancel(); else this.tool.up(this.at(e)); this.dirty = true; };
  // The wheel zooms -- except inside a frame (a Moodle page), where a plain wheel
  // has to stay the page's scroll: there only a pinch or Ctrl/Cmd+wheel zooms.
  get framed() { try { return window.self !== window.top; } catch (err) { return true; } }
  onWheel = (e) => { if (this.framed && !e.ctrlKey && !e.metaKey) return; if (this.bench.task && this.bench.task.rules.viewLocked) return; e.preventDefault(); const p = this.at(e); this.bench.view.zoomAbout(p.sx, p.sy, Math.exp(e.ctrlKey ? -Math.max(-25, Math.min(25, e.deltaY)) * 0.01 : -e.deltaY * 0.0015));
    // (the grid has moved under a pointer that has not: the hover ring goes to whatever is under it now)
    if (!this.tool.gesture) this.tool.move(this.at(e)); this.dirty = true; };
  onWindowBlur = () => { this.tool.space = false; this.tool.touches.clear(); };

  // ---- keyboard ----
  get overlayOpen() { const s = this.state; return s.showShare || s.showInfo || s.showExample || s.showBug || s.showKey; }
  onKeyUp = (e) => { if (e.code === 'Space') this.tool.space = false; };
  onKeyDown = (e) => { const b = this.bench, tag = (e.target && e.target.tagName) || '', key = e.key, mod = e.metaKey || e.ctrlKey;
    // a dialog owns the keyboard: Escape closes it wherever the focus is (its link box, its tick box, the report text)
    if (this.overlayOpen) { if (key === 'Escape') this.setState({ showShare: false, showInfo: false, showExample: false, showBug: false, showKey: false }); return; }
    // the enlarged graph hides the circuit, so nothing may be edited behind it: Escape puts the graph back
    if (this.state.graphBig) { if (key === 'Escape') { this.setState({ graphBig: false }); e.preventDefault(); } return; }
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
      if (tag === 'INPUT' && e.target.type === 'number') { if (key === 'Enter') e.target.blur(); else if (key === 'Escape') { this.endField(true); e.target.blur(); } }
      return; }
    const done = () => { e.preventDefault(); this.dirty = true; };
    if (mod && b.task && b.task.rules.hides('undo')) return;
    if (mod) { const k = key.toLowerCase(); if (k === 'z') { if (e.shiftKey) b.redo(); else b.undo(); done(); } else if (k === 'y') { b.redo(); done(); } return; }
    if (e.altKey) return;
    if (e.code === 'Space') { if (tag !== 'BUTTON') { this.tool.space = true; e.preventDefault(); } return; }
    if (key === 'Escape') { if (!this.tool.cancel()) { if (this.state.menuOpen || this.state.addOpen || this.state.presetOpen) this.setState({ menuOpen: false, addOpen: false, presetOpen: false }); else { b.select(null); b.probe = null; } } return done(); }
    if (!b.selected || this.tool.gesture) return;
    if (key === 'Delete' || key === 'Backspace') { b.remove(); done(); }
    else if (key === 'ArrowUp') { b.nudge(0, -1); done(); } else if (key === 'ArrowDown') { b.nudge(0, 1); done(); }
    else if (key === 'ArrowLeft') { b.nudge(-1, 0); done(); } else if (key === 'ArrowRight') { b.nudge(1, 0); done(); }
    else if (key === 'r' || key === 'R') { b.rotate(e.shiftKey ? -1 : 1); done(); }
    else if (key === 'f' || key === 'F') { b.flip(); done(); } };

  // ---- typed values: the box shows what was typed, the part follows along ----
  typeField(field, text) { const el = this.bench.selected; if (!el) return; const U = field === 'value' ? this.panel.capUnit(el) : null; this.bench.type(field, U ? +(parseFloat(text) * U.k).toPrecision(12) : parseFloat(text)); this.setState({ draft: { id: el.id, field, text } }); }
  endField(cancel) { this.bench.endTyping(!!cancel); this.setState({ draft: null }); }

  // ---- what the page tells the outside world ----
  snapshot() { const b = this.bench, c = b.circuit, sol = b.sol, names = c.labels(), label = (e) => (names.get(e.id) || {}).text, r = (x, d) => (isFinite(x) ? +x.toFixed(d) : 0), I = (e) => (sol ? r(sol.current(e), 4) : 0);
    return { net: c.encode(), transient: c.reactive, t: +b.sim.shown.toFixed(3),
      resistors: c.ofType(Resistor).map((e) => ({ label: label(e), R: e.value, I: I(e) })),
      capacitors: c.ofType(Capacitor).map((e) => ({ label: label(e), C_mF: e.value, Vc: r(e.vc, 3), Q_mC: r(e.charge * 1000, 3), I: I(e) })),
      inductors: c.ofType(Inductor).map((e) => ({ label: label(e), L_H: e.value, Il: r(e.il, 4) })),
      switches: c.ofType(Switch).map((e) => ({ label: label(e), closed: e.closed })).concat(c.ofType(ThrowSwitch).map((e) => ({ label: label(e), closed: true, position: e.position }))),
      meters: c.ofType(Meter).map((m) => { const v = sol ? m.number(sol) : NaN; return { label: label(m), type: m.type, value: isFinite(v) ? +v.toFixed(m instanceof Voltmeter ? 3 : 4) : null }; }),
      solved: !!(sol && sol.solved) }; }
  publish() { try { const snap = this.snapshot(), sim = this.bench.sim; window.simState = { sim: 'circuit-lab', ...snap };
    window.simAPI = { get: () => this.snapshot(), set: () => {}, hideValues: (on) => this.setState({ hide: !!on, peek: {} }), play: (on) => { sim.playing = on !== false; this.refresh(); }, reset: () => { this.bench.restart(); this.refresh(); },
      share: () => ShareLink.url(this.bench.circuit, this.state.hide) };
    if (window.parent && window.parent !== window) window.parent.postMessage({ type: 'sim-state', sim: 'circuit-lab', ...snap }, '*'); } catch (e) {} }

  // ---- task mode: the messages of protocol version 1 between the bench and the page around it ----
  // Only with ?task=1 and only inside a frame. Everything goes to window.parent with target '*' (nothing in it is
  // secret); only messages whose source is window.parent are taken.
  post(msg) { try { window.parent.postMessage({ source: 'bench', v: 1, lab: 'circuit-lab', ...msg }, '*'); } catch (e) {} }
  taskLink() { if (!this.framed) return; this.taskLast = ''; this.taskAt = 0; this.taskRun = null; this.taskEvents = 0;
    this.onTaskMsg = (e) => { const d = e.data; if (e.source !== window.parent || !d || typeof d !== 'object' || d.source !== 'task' || d.v !== 1) return; const b = this.bench;
      if (d.type === 'get') { this.taskSend(true); return; }
      if (d.type === 'reset') b.resetTask(); else if (d.type === 'run') b.sim.playing = true; else if (d.type === 'pause') b.sim.playing = false;
      else if (d.type === 'load' && typeof d.setup === 'string') { b.loadTask(d.setup); b.select(null); } else return;
      this.refresh(); this.taskSend(true); };
    window.addEventListener('message', this.onTaskMsg);
    this.post({ type: 'ready' }); this.taskSize(); this.taskSend(true);
    // (the page sizes its frame to the bench's card, so nothing is cut off and there is no grey margin)
    const watch = () => { const card = document.querySelector('[data-bench-card]'); if (!card) { setTimeout(watch, 200); return; }
      try { this.sizeObs = new ResizeObserver(() => this.taskSize()); this.sizeObs.observe(card); this.sizeObs.observe(document.body); } catch (e) {} this.taskSize(); };
    watch(); window.addEventListener('resize', () => this.taskSize()); }
  // the size of everything the bench shows: its card (and the tools column beside it in ?big=1)
  taskSize() { const card = document.querySelector('[data-bench-card]'); if (!card) return;
    const c = card.getBoundingClientRect(), w = Math.ceil(c.right + window.scrollX), h = Math.ceil(c.bottom + window.scrollY);
    if (w + 'x' + h === this.taskWH) return; this.taskWH = w + 'x' + h; this.post({ type: 'size', width: w, height: h }); }
  // the state summary, at most five times a second and only when it has changed (now: straight away); and the
  // events since the last one (a switch thrown, the clock reset, the run started or paused)
  taskSend(now) { const b = this.bench; if (!b.task || !this.framed || !this.onTaskMsg) return; const sim = b.sim;
    const run = sim.running ? 'on' : 'off';
    // (the clock stops when Pause is pressed, and also when nothing is left on the bench that changes with time)
    if (this.taskRun && run !== this.taskRun) this.post({ type: 'event', name: run === 'on' ? 'run-start' : sim.playing ? 'run-stop' : 'pause', data: { t: BenchSummary.n(sim.shown) } });
    for (const x of b.task.events) if (x.k > (this.taskEvents || 0)) { const { name, k, ...data } = x; this.post({ type: 'event', name, data }); this.taskEvents = k; }
    const turned = this.taskRun !== run; this.taskRun = run;
    const ms = Date.now() - this.taskAt; if (!now && !turned && ms < 200) { if (!this.taskTimer) this.taskTimer = setTimeout(() => { this.taskTimer = null; this.taskSend(); }, 200 - ms); return; }
    const state = BenchSummary.of(b), text = JSON.stringify(state); if (!now && text === this.taskLast) return;
    this.taskLast = text; this.taskAt = Date.now(); this.post({ type: 'state', state, setup: TaskSetup.code(b.circuit) }); }

  copyShare() { const url = ShareLink.url(this.bench.circuit, this.state.shareHide), done = () => this.setState({ shareCopied: true });
    try { const r = navigator.clipboard && navigator.clipboard.writeText(url); if (r && r.then) r.then(done, done); else done(); } catch (e) { done(); } }

  submitBug() { const st = this.state, text = (st.bugText || '').trim(); if (text.length < 3) { this.setState({ bugResult: 'err:Please describe the problem first.' }); return; } if (st.bugSending) return;
    this.setState({ bugSending: true, bugResult: '' });
    const payload = { sim: 'circuit-lab', text: text.slice(0, 4000), email: (st.bugEmail || '').trim().slice(0, 200), pageUrl: location.href, userAgent: navigator.userAgent, simState: window.simState || null, website: '' };
    fetch('https://sims-api.sethhopper.com/report', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      .then((r) => r.json().catch(() => ({})).then((j) => ({ ok: r.ok, j })))
      .then((res) => { if (res.ok && res.j && res.j.ok) this.setState({ bugSending: false, bugResult: 'ok:Thanks — your report was filed.', bugText: '' });
        else this.setState({ bugSending: false, bugResult: 'err:Could not send' + (res.j && res.j.error ? ' (' + res.j.error + ')' : '') + '. Please try again later.' }); })
      .catch(() => this.setState({ bugSending: false, bugResult: 'err:Network error — please try again.' })); }
}
