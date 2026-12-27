// =====================================================================
// Component -- the page's controller, deliberately thin: it owns the canvas
// and the frame tick, turns pointer and key events into calls on the Sim
// (drag the cart, draw a sketch, scrub along the graphs; arrow keys for the
// throttle, Space for the clock), and asks the Renderer and the Panel to show
// the result.
// =====================================================================
class Component extends DCLogic {
  state = { menuOpen: false, openMenu: null, showWork: false, showInfo: false, showShare: false, shareCopied: false, showBug: false, bugText: '', bugEmail: '', bugResult: '', bugSending: false, draft: null };
  big = false;
  sim = new Sim();
  renderer = new Renderer();
  panel = new Panel(this);
  shown = '';

  renderVals() { return this.panel.all(); }

  componentDidMount() { window.__motion = this; if (!document.title) document.title = 'Motion Bench'; Link.apply(this.sim);
    // bench-task mode (?task=1, docs/BENCH-TASKS.md; 66-task.js): only then is any of it set up. (Not Sim.task, the
    // Match activity's drive-or-sketch choice.) Without it the bench is exactly as it always was.
    const bp = BenchParams.read(); if (bp.on) { this.bench = new BenchTask(this.sim, bp); this.benchLink(); }
    else if (bp.setup) { const o = BenchSetup.read(bp.setup); if (o) BenchSetup.put(this.sim, o); }      // (?setup= alone opens the open bench on that set-up)
    // the weekly sprint (?sprint=1, 68-sprint.js): only then does the bench ever call the sprint board
    const sp = SprintParams.read(); if (sp.on && !this.bench) { if (sp.link) SprintParams.stripLink();
      this.sprint = new Sprint(this.sim, new SprintBoard(sp.board), { link: sp.link, onChange: () => this.onSprint() }); SprintParams.listen((t) => { this.sprint.linkLater(t); }); this.sprint.open(); }
    this.sim.rules = this.bench ? this.bench.rules : null; if (!this.sprint) this.sim.setStage(Stage.read());   // (last, so that it knows what the page or the task opened)
    this.a11y = A11y.start({ canvas: () => this.canvas, scene: () => this.panel.scene(), busy: () => this.sim.playing || !!this.mode || !!this.lv || !!(this.sprint && this.sprint.live) });
    this.publish(); this.refresh(); }
  // (when a sprint ends the panel shows the score and the board; on a phone it is below the canvas, so bring it into view)
  onSprint() { this.refresh(); const p = this.sprint; if (p && p.state === 'done' && this.sprintSeen !== p.out) { this.sprintSeen = p.out;
      setTimeout(() => { try { const el = document.querySelector('[data-sprint]'); if (el) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) {} }, 50); } }
  componentDidUpdate() { this.publish(); }
  componentWillUnmount() { if (this.a11y) this.a11y.stop(); clearInterval(this.timer); this.started = false; for (const [type, fn] of this.windowEvents()) window.removeEventListener(type, fn);
    if (this.onBenchMsg) window.removeEventListener('message', this.onBenchMsg); if (this.onBenchResize) window.removeEventListener('resize', this.onBenchResize); if (this.sizeObs) this.sizeObs.disconnect(); }
  windowEvents() { return [['pointermove', this.onMove], ['pointerup', this.onUp], ['pointercancel', this.onUp], ['keydown', this.onKeyDown], ['keyup', this.onKeyUp], ['blur', this.onBlur]]; }

  run(fn) { return () => { fn(); this.refresh(); }; }
  // (in a bench task every change passes the catch-all first: one that breaks a lock is taken back here)
  refresh() { if (this.bench) this.bench.guard(); this.shown = this.stamp; this.forceUpdate(); }
  // everything the panel depends on: when it changes, the panel is drawn again (the clock's numbers ten times a second)
  get stamp() { const p = this.sprint; return this.sim.shownStamp + '|' + (this.bench ? this.bench.notice : '') + (p ? '|' + [p.state, p.busy, p.msg, p.me && p.me.nick, p.live ? Math.ceil(p.left) + ',' + p.i + ',' + p.points + ',' + p.phase : '', p.state === 'ready' ? Math.floor(p.clock() / 60000) : '', p.me && p.me.linked, p.me && p.me.bronze].join(',') : ''); }

  setCanvas = (el) => { if (el === this.canvas) return; this.canvas = el; if (!el) return; el.dataset.obResponsive = '1'; if (el.style.maxWidth) el.style.removeProperty('max-width'); this.ctx = el.getContext('2d');
    el.addEventListener('pointerdown', this.onDown); TouchScroll.use(el, (e) => { const w = this.what(this.local(e)); return !w ? false : w === 'pen' || (w === 'cart' && this.sim.mode === 'toss') ? true : 'side'; }); el.addEventListener('pointermove', this.onHover);
    if (!this.started) { this.started = true; for (const [type, fn] of this.windowEvents()) window.addEventListener(type, fn); this.timer = setInterval(() => this.frame(), 1000 / 60); }
    this.sim.dirty = true; this.frame(); };
  // The canvas (the track and three graphs) is as tall as the window allows: the whole column, with the clock and
  // the notes under it, fits on the screen. Between 430 px (the graphs need room) and 680 px, and no taller than it is wide.
  obResize() { const c = this.canvas; if (!c) return false; if (c.style.maxWidth) c.style.removeProperty('max-width'); const dpr = window.devicePixelRatio || 1, w = Math.round(c.clientWidth) || 600;
    let h = Math.round(c.clientHeight) || 540; const want = this.fitHeight(c, h, w); if (want && Math.abs(want - h) > 2) { c.style.height = want + 'px'; h = Math.round(c.clientHeight) || want; }
    let changed = w !== this._cw || h !== this._ch || dpr !== this.dpr; this._cw = w; this._ch = h; this.dpr = dpr;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); changed = true; }
    return changed; }
  // what the canvas's height should be so that the bottom of its column (and whatever the page puts under the row) meets the window's bottom
  fitHeight(c, h, w) { try { const col = c.closest('[data-ml-col]') || c.parentElement.parentElement, row = col.parentElement, doc = document.documentElement, y = window.scrollY || 0;
      let bottom = 0; for (const k of col.children) bottom = Math.max(bottom, k.getBoundingClientRect().bottom); bottom += parseFloat(getComputedStyle(col).paddingBottom) || 0;
      // (in a page's frame, with the panel beside the picture, the picture may be taller than wide: a tablet's frame is tall)
      const beside = this.framed && !this.bench && col.getBoundingClientRect().width < 0.8 * (window.innerWidth || 0);
      const tail = beside ? 1 : Math.max(0, doc.scrollHeight - (row.getBoundingClientRect().bottom + y)), room = (window.innerHeight || 800) - tail - (bottom + y) - 1;
      return Math.round(clamp(h + room, 430, beside ? Math.min(820, Math.max(430, w * 1.75)) : Math.min(680, Math.max(430, w * 1.05)))); } catch (e) { return null; } }
  get framed() { try { return window.self !== window.top; } catch (e) { return true; } }
  frame() { const s = this.sim; if (!this.ctx) return; if (this.bench) this.bench.guard();      // (before drawing: a change that breaks a lock is never drawn)
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now(), dt = this.lastT ? (now - this.lastT) / 1000 : 0; this.lastT = now;
    if (s.playing && !this.wasPlaying) this.showPicture(); this.wasPlaying = s.playing;
    if (this.obResize()) s.dirty = true; s.tick(Math.min(dt, 0.1)); if (this.sprint && this.sprint.live) { this.sprint.tick(); s.dirty = true; }
    if (s.dirty) this.draw(); if (this.stamp !== this.shown) this.refresh(); if (this.bridge) this.bridge.pump(); }
  // on a phone the answer box is below the picture: when a toss or a launch starts, bring the picture back into view
  showPicture() { const s = this.sim; if ((s.mode !== 'toss' && s.mode !== 'launch') || (window.innerWidth || 999) > 760 || !this.canvas.scrollIntoView) return; try { this.canvas.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) {} }
  draw() { const g = this.ctx, s = this.sim; s.dirty = false; g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); this.renderer.draw(g, s, this._cw, this._ch); }

  // ---- the lever (the Throttle or the Pedal): its upper part is the track, its lower part the scale. A press on the track
  // pushes it and letting go springs it back (or holds it, with Shift or Hold); a click on the scale, or a quick click
  // anywhere on the lever, holds that value ----
  static LV = { pad: 14, track: 26, knob: 16, zero: 8, still: 3, quick: 300 };      // px, px, px, px, px, ms
  // (the slider itself is there for the keyboard and screen readers but not seen, so the lever around it shows the focus ring)
  static RING = '[data-lever]:has(input:focus-visible){outline:3px solid #1a5fb4;outline-offset:1px;border-radius:8px}html[data-mouse] [data-lever]{outline:none!important}';
  setLever = (el) => { if (el === this.leverEl) return; this.leverEl = el; if (!el) { this.leverDrop(); return; }
    if (!document.getElementById('ml-ring')) { const st = document.createElement('style'); st.id = 'ml-ring'; st.textContent = Component.RING; document.head.appendChild(st); }
    el.addEventListener('pointerdown', this.onLeverDown); el.addEventListener('pointermove', this.onLeverMove); el.addEventListener('pointerup', this.onLeverUp);
    el.addEventListener('pointercancel', this.leverDrop); el.addEventListener('lostpointercapture', this.leverDrop); el.addEventListener('mousedown', (e) => e.preventDefault()); };      // (mousedown would take the keyboard focus away again)
  leverAt(e) { const r = this.leverEl.getBoundingClientRect(), L = this.sim.leverSpec, half = Math.max(1, r.width / 2 - Component.LV.pad), px = e.clientX - r.left - r.width / 2;
    return { v: px / half * L.max, px, knob: L.val / L.max * half, y: e.clientY - r.top }; }
  leverFocus() { const i = this.leverEl && this.leverEl.querySelector('input'); if (i) try { i.focus({ preventScroll: true }); } catch (e) {} }
  onLeverDown = (e) => { if (e.button !== 0 || this.lv || !this.sim.hasLever) return; e.preventDefault(); try { this.leverEl.setPointerCapture(e.pointerId); } catch (err) {}
    const s = this.sim, K = Component.LV, p = this.leverAt(e), scale = p.y > K.track, grab = !scale && Math.abs(p.px - p.knob) <= K.knob;
    this.lv = { id: e.pointerId, x: e.clientX, at: performance.now(), scale, grab, off: grab ? s.leverSpec.val - p.v : 0, moved: false };
    if (scale) s.leverHold(Math.abs(p.px) <= K.zero ? 0 : p.v); else if (!grab) s.leverPush(p.v); this.leverFocus(); this.refresh(); };
  onLeverMove = (e) => { const l = this.lv, s = this.sim; if (!l || e.pointerId !== l.id) return; if (!l.moved && Math.abs(e.clientX - l.x) <= Component.LV.still) return; l.moved = true;
    const p = this.leverAt(e); if (l.scale) s.leverHold(p.v); else s.leverPush(p.v + l.off); this.refresh(); };
  onLeverUp = (e) => { const l = this.lv, s = this.sim; if (!l || e.pointerId !== l.id) return; this.lv = null; if (l.scale || (l.grab && !l.moved)) return;
    const p = this.leverAt(e); if (!l.moved && performance.now() - l.at < Component.LV.quick) s.leverHold(Math.abs(p.px) <= Component.LV.zero ? 0 : p.v); else s.leverLetGo(e.shiftKey || s.holdOn); this.refresh(); };
  // (the pointer was taken away, or the page was left: let go)
  leverDrop = () => { if (!this.lv) return; this.lv = null; if (this.sim.leverLetGo(false)) this.refresh(); };
  // a button beside the lever: after a mouse click the keyboard goes to the lever, so Space still runs and pauses
  leverRun(fn) { fn(); if (document.documentElement.hasAttribute('data-mouse')) this.leverFocus(); this.refresh(); }
  // (a second finger, while the first holds the lever, makes no click: the Hold button listens for it itself)
  onHoldDown = (e) => { if (e.isPrimary === false) { this.sim.toggleHold(); this.refresh(); } };

  // ---- pointer: on the track, drag the cart; on the graph being sketched, draw; elsewhere on the graphs, scrub ----
  local(e) { const r = this.canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  what(p) { const s = this.sim, R = this.renderer, G = R.graphs;
    if (s.mode === 'toss') { if (p.x < R.sw) return null; }
    else if (s.mode === 'launch') { if (p.y < (R.sh || 0) + 10) return null; }
    else if (p.y < Renderer.TRK) return s.canDrag && (!s.rec.length || s.playing) ? 'cart' : null;
    const row = G.rowAt(p.y); if (!row || p.x < G.area.x0 - 6 || p.x > G.area.x1 + 6) return null;
    if (s.sketching && !s.checked && row.k === s.sketchOf) return 'pen'; return s.canSeek ? 'scrub' : null; }
  onDown = (e) => { if (e.button !== 0 || !this.canvas) return; const p = this.local(e), w = this.what(p), s = this.sim, G = this.renderer.graphs; if (!w) return; e.preventDefault(); try { this.canvas.setPointerCapture(e.pointerId); } catch (err) {}
    this.mode = w; if (w === 'cart') s.dragTo(this.renderer.worldX(p.x)); else if (w === 'pen') { const row = G.rowAt(p.y); this.penRow = row; s.pen(G.timeAt(p.x), G.valAt(row, p.y), true); } else s.seek(G.timeAt(p.x)); this.refresh(); };
  onMove = (e) => { if (!this.mode || !this.canvas) return; const p = this.local(e), s = this.sim, G = this.renderer.graphs;
    if (this.mode === 'cart') s.dragTo(this.renderer.worldX(p.x)); else if (this.mode === 'pen') s.pen(G.timeAt(p.x), G.valAt(this.penRow, p.y)); else { s.seek(G.timeAt(p.x)); this.refresh(); } };
  onUp = () => { if (!this.mode) return; if (this.mode === 'cart') this.sim.release(); if (this.mode === 'pen') this.sim.penUp(); this.mode = null; this.sim.bump(); this.refresh(); };
  onHover = (e) => { if (this.mode || !this.canvas) return; const w = this.what(this.local(e)), c = w === 'cart' ? 'grab' : w === 'pen' ? 'crosshair' : w === 'scrub' ? 'ew-resize' : 'default'; if (this.canvas.style.cursor !== c) this.canvas.style.cursor = c; };

  get overlayOpen() { const s = this.state; return s.showShare || s.showInfo || s.showBug; }
  onKeyDown = (e) => { const tag = (e.target && e.target.tagName) || '', key = e.key, s = this.sim;
    if (this.overlayOpen) { if (key === 'Escape') this.setState({ showShare: false, showInfo: false, showBug: false }); return; }
    if (tag === 'INPUT' && e.target.dataset && e.target.dataset.tossGuess && key === 'Enter') { e.preventDefault(); s.setGuess(e.target.value); s.tossIt(); this.refresh(); return; }      // (Enter in the answer box tosses)
    if (tag === 'INPUT' && e.target.dataset && e.target.dataset.lnGuess && key === 'Enter') { e.preventDefault(); s.lnGuess(e.target.value); s.lnGo(); this.refresh(); return; }       // (or launches)
    if (tag === 'INPUT' && e.target.type !== 'range' || tag === 'TEXTAREA' || tag === 'SELECT') { if (key === 'Enter' && e.target.blur) e.target.blur(); return; }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (key === ' ' && tag !== 'BUTTON') { e.preventDefault(); if ((this.bench && this.bench.rules.hides('clock')) || (this.sprint && this.sprint.live)) return; s.toggle(); this.refresh(); }      // (a task that hides the clock keeps Space off it too)
    // the lever that springs back: → and ← step a held value by 0.05 (one key press, one step; held down, about 8 a second),
    // ↓ or 0 lets it go back to zero. The same whether the lever has the keyboard or not.
    else if (s.hasLever && s.springy && (key === 'ArrowRight' || key === 'ArrowLeft')) { e.preventDefault(); const now = performance.now(); if (e.repeat && now - (this.nudgeAt || 0) < 115) return; this.nudgeAt = now; s.leverNudge(key === 'ArrowRight' ? 1 : -1); this.refresh(); }
    else if (s.hasLever && (key === 'ArrowDown' || key === '0')) { e.preventDefault(); s.leverZero(); this.refresh(); }
    // the lever that stays, as it was before 2026-12-26:
    // (the Throttle or the Pedal has the keyboard, reached with Tab: the arrows move the slider itself, as on any slider)
    else if (tag === 'INPUT' && key.startsWith('Arrow') && !document.documentElement.hasAttribute('data-mouse')) return;
    // (steering by the pedal, → and ← step aₓ by 0.05 m/s², repeating while held as the keyboard repeats.
    // By the throttle, holding → or ← changes vₓ steadily. Dragging: the keys do nothing.)
    else if (s.driving && s.steer === 'a' && (key === 'ArrowRight' || key === 'ArrowLeft')) { e.preventDefault(); s.pedalStep(key === 'ArrowRight' ? 1 : -1); this.refresh(); }
    else if (s.driving && s.steer === 'v' && (key === 'ArrowRight' || key === 'ArrowLeft')) { e.preventDefault(); s.driver.drag = null; s.driver.keys = key === 'ArrowRight' ? 1 : -1; }
    else if (key === 'Escape' && (this.state.menuOpen || this.state.openMenu)) this.setState({ menuOpen: false, openMenu: null }); };
  onKeyUp = (e) => { const s = this.sim; if ((e.key === 'ArrowRight' && s.driver.keys > 0) || (e.key === 'ArrowLeft' && s.driver.keys < 0)) { s.driver.keys = 0; this.refresh(); } };
  onBlur = () => { this.sim.driver.keys = 0; this.leverDrop(); };

  publish() { try { const s = this.sim, snap = s.snapshot(); window.simState = { sim: 'motion-lab', ...snap };
    window.simAPI = { get: () => s.snapshot(), set: () => {}, preset: (k) => { if (this.bench) return false; const ok = s.choose(k); this.refresh(); return ok; }, share: () => Link.url(s) };
    if (window.parent && window.parent !== window) window.parent.postMessage({ type: 'sim-state', sim: 'motion-lab', ...snap }, '*'); } catch (e) {} }

  // ---- a bench task: Reset, and the messages of protocol version 1 with the page around the frame ----
  benchReset() { if (!this.bench) return; this.bench.reset(); this.refresh(); }
  benchLink() { let framed = false; try { framed = window.parent && window.parent !== window; } catch (e) { framed = true; } if (!framed) return; const s = this.sim, t = this.bench;
    this.bridge = new BenchBridge({ post: (m) => window.parent.postMessage(m, '*'), card: () => document.querySelector('[data-bench-card]'),
      summary: () => BenchSummary.of(s, t), code: () => BenchSetup.encode(BenchSetup.of(s)), marks: () => BenchSummary.marks(s),
      reset: () => this.benchReset(), run: () => { s.play(); this.refresh(); }, pause: () => { s.pause(); this.refresh(); }, load: (c) => { t.load(c); this.refresh(); } });
    // (only the page around the frame may speak to it)
    this.onBenchMsg = (e) => { if (e.source !== window.parent) return; this.bridge.receive(e.data); };
    window.addEventListener('message', this.onBenchMsg); this.bridge.start();
    // (the page sizes its frame to the bench's card, so nothing is cut off and there is no grey margin)
    const watch = () => { const card = document.querySelector('[data-bench-card]'); if (!card) { setTimeout(watch, 200); return; }
      try { this.sizeObs = new ResizeObserver(() => this.bridge.size()); this.sizeObs.observe(card); this.sizeObs.observe(document.body); } catch (e) {} this.bridge.size(); };
    watch(); this.onBenchResize = () => this.bridge.size(); window.addEventListener('resize', this.onBenchResize); }

  copyShare() { const url = Link.url(this.sim), done = () => this.setState({ shareCopied: true });
    try { const r = navigator.clipboard && navigator.clipboard.writeText(url); if (r && r.then) r.then(done, done); else done(); } catch (e) { done(); } }

  submitBug() { const st = this.state, text = (st.bugText || '').trim(); if (text.length < 3) { this.setState({ bugResult: 'err:Please describe the problem first.' }); return; } if (st.bugSending) return;
    this.setState({ bugSending: true, bugResult: '' });
    const payload = { sim: 'motion-lab', text: text.slice(0, 4000), email: (st.bugEmail || '').trim().slice(0, 200), pageUrl: location.href, userAgent: navigator.userAgent, simState: window.simState || null, website: '' };
    fetch('https://sims-api.sethhopper.com/report', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      .then((r) => r.json().catch(() => ({})).then((j) => ({ ok: r.ok, j })))
      .then((res) => { if (res.ok && res.j && res.j.ok) this.setState({ bugSending: false, bugResult: 'ok:Thanks — your report was filed.', bugText: '' });
        else this.setState({ bugSending: false, bugResult: 'err:Could not send' + (res.j && res.j.error ? ' (' + res.j.error + ')' : '') + '. Please try again later.' }); })
      .catch(() => this.setState({ bugSending: false, bugResult: 'err:Network error — please try again.' })); }
}
