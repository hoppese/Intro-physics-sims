// =====================================================================
// Component -- the page's controller, deliberately thin: it owns the two
// canvases (the bench and the graph strip) and the frame tick, turns pointer
// and key events into calls on the PointerTool and the Bench, asks the
// Renderer, the Graphs and the Panel to show the result, and speaks the task
// protocol with a page it is framed in. No physics here.
// =====================================================================
class Component extends DCLogic {
  state = { menuOpen: false, presetsOpen: false, showInfo: false, showShare: false, shareCopied: false, shareHide: false, showBug: false, bugText: '', bugEmail: '', bugSending: false, bugResult: '', draft: null, rhoDraft: null, text: TextPane.atStart() };
  big = false;
  _obBig = /[?&]big=1(&|$)/.test((typeof location !== 'undefined' && location.search) || '');
  bench = new Bench();
  tool = new PointerTool(this.bench);
  renderer = new Renderer();
  graphs = new Graphs();
  panel = new Panel(this);
  words = new Words(this);
  text = new TextPane(this, this.words, () => this.bench.playing || !!this.tool.drag);   // the text view (09-text-pane.js)
  shown = '';

  renderVals() { return this.panel.all(); }
  // (the bundle's shell was made from Circuit Bench's, whose <title> it still has)
  componentDidMount() { window.__fluids = this; TextPane.install(); if (!document.title || document.title === 'Circuit Bench') document.title = 'Fluids Bench'; const b = this.bench, link = Link.read();
    Link.apply(b, link);
    b.setStage(Stage.read());   // (last, so that it knows what the page or the task opened)
    const framed = (() => { try { return window.parent && window.parent !== window; } catch (e) { return true; } })();
    // (the task protocol: only in a task, and only inside a frame)
    this.proto = new Protocol(b, framed && b.task.on ? (msg) => { try { window.parent.postMessage(msg, '*'); } catch (e) {} } : null);
    if (framed && b.task.on) { window.addEventListener('message', this.onMessage); this.proto.ready(); this.watchSize(); }
    this.a11y = A11y.start({ canvas: () => this.canvas, scene: () => this.panel.scene(), busy: () => this.bench.playing || !!this.tool.drag, notice: () => ({ text: this.state.limitNote }) });
    this.publish(); this.refresh(); }
  // the bench's card in CSS pixels, to the page around it whenever it changes (so it can size its frame exactly)
  watchSize() { const go = () => { const card = document.querySelector('[data-bench-card]'); if (!card) { setTimeout(go, 200); return; }
      try { this.sizeObs = new ResizeObserver(() => this.sendSize()); this.sizeObs.observe(card); this.sizeObs.observe(document.body); } catch (e) {} this.sendSize(); };
    go(); window.addEventListener('resize', this.sendSize); }
  sendSize = () => { const card = document.querySelector('[data-bench-card]'); if (!card || !this.proto) return; const c = card.getBoundingClientRect(), w = Math.ceil(c.right + window.scrollX), h = Math.ceil(c.bottom + window.scrollY);
    if (!(w > 0 && h > 0) || w + 'x' + h === this.sizeWH) return; this.sizeWH = w + 'x' + h; this.proto.send('size', { width: w, height: h }); };
  componentWillUnmount() { if (this.a11y) this.a11y.stop(); clearInterval(this.timer); this.started = false; for (const [type, fn] of this.windowEvents()) window.removeEventListener(type, fn); window.removeEventListener('message', this.onMessage); window.removeEventListener('resize', this.sendSize); if (this.sizeObs) this.sizeObs.disconnect(); }
  windowEvents() { return [['pointermove', this.onMove], ['pointerup', this.onUp], ['pointercancel', this.onUp], ['keydown', this.onKeyDown]]; }
  onMessage = (e) => { const d = e && e.data; if (!d || d.source !== 'task' || e.source !== window.parent) return; if (this.proto && this.proto.receive(d)) this.refresh(); };

  run(fn) { return () => { fn(); this.refresh(); }; }
  refresh() { this.shown = this.stamp; this.forceUpdate(); }
  get stamp() { const b = this.bench; return b.rev + '|' + b.selId + '|' + Math.floor(b.time * (b.scene === 'gas' ? 1e12 : 10)) + '|' + (b.playing ? 1 : 0); }

  setCanvas = (el) => { if (el === this.canvas) return; this.canvas = el; if (!el) return; el.dataset.obResponsive = '1'; this.ctx = el.getContext('2d');
    el.addEventListener('pointerdown', this.onDown); TouchScroll.use(el, (e) => !!this.tool.pick(this.at(e))); el.addEventListener('pointermove', this.onHover); el.addEventListener('pointerleave', this.onLeave); this.start(); };
  setGraphCanvas = (el) => { if (el === this.gcanvas) return; this.gcanvas = el; if (!el) return; el.dataset.obResponsive = '1'; this.gctx = el.getContext('2d'); this.start(); };
  start() { if (!this.started) { this.started = true; for (const [type, fn] of this.windowEvents()) window.addEventListener(type, fn); this.timer = setInterval(() => this.frame(), 1000 / 60); } this.bench.dirty = true; this.frame(); }
  size(c, key) { if (c.style.maxWidth) c.style.removeProperty('max-width'); const dpr = window.devicePixelRatio || 1, w = Math.round(c.clientWidth) || 560, h = Math.round(c.clientHeight) || 400, was = this[key];
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    this[key] = { w, h, dpr }; return !was || was.w !== w || was.h !== h || was.dpr !== dpr; }
  frame() { const b = this.bench; if (!this.ctx) return; const now = typeof performance !== 'undefined' ? performance.now() : Date.now(), dt = this.lastT ? (now - this.lastT) / 1000 : 0; this.lastT = now;
    if (this._obBig && this.canvas) { const wNow = Math.round(this.canvas.clientWidth) || 560, th = Math.round(Math.max(400, Math.min(wNow * 0.72, (window.innerHeight || 820) - 400))); if (this.canvas.style.height !== th + 'px') this.canvas.style.height = th + 'px'; }
    else this.fitHeight();
    let changed = this.size(this.canvas, 'cs'); if (this.gcanvas && this.size(this.gcanvas, 'gs')) changed = true; if (changed) b.dirty = true;
    if (!this.tool.busy) b.tick(Math.min(dt, 0.1));
    if (b.dirty) this.draw(); if (this.stamp !== this.shown && (!this.tool.busy || (this.ticks = (this.ticks || 0) + 1) % 3 === 0)) this.refresh(); if (this.proto) this.proto.pulse(); }
  // Everything on one screen: the graph strip's height follows the window's, and the picture is as tall as its width allows
  // (560:400) but no taller than leaves room for everything else in its column. (Not in ?big=1, which sizes it.)
  fitHeight() { const c = this.canvas, gc = this.gcanvas, H = window.innerHeight || 800; if (!c || !c.isConnected || (this._fitN = (this._fitN || 0) + 1) % 6 !== 1) return;
    if (gc) { const gh = Math.round(Math.max(110, Math.min(170, H * 0.17))) + 'px'; if (gc.style.height !== gh) gc.style.height = gh; }
    const col = c.parentElement && c.parentElement.parentElement, other = col && col.nextElementSibling; if (!col) return;
    const content = (el) => { if (!el) return 0; const top = el.getBoundingClientRect().top; let bt = top; for (const k of el.children) { const r = k.getBoundingClientRect(); if (r.height) bt = Math.max(bt, r.bottom); } return bt - top + (parseFloat(getComputedStyle(el).paddingBottom) || 0); };
    const wide = other && Math.abs(other.getBoundingClientRect().top - col.getBoundingClientRect().top) < 4;
    const ch = c.getBoundingClientRect().height, left = content(col), doc = document.documentElement.scrollHeight, rest = doc - (wide ? Math.max(left, Math.min(content(other), left)) : left) + (left - ch);
    const natural = c.clientWidth * (this.bench.graph === 'off' ? 0.82 : 400 / 560), h = Math.round(Math.max(wide ? 260 : 220, Math.min(natural, wide ? H - rest : natural)));
    if (Math.abs(h - ch) > 1) { c.style.aspectRatio = 'auto'; c.style.height = h + 'px'; } }
  draw() { const b = this.bench, c = this.cs; b.dirty = false; const key = b.rev + '|' + c.w + '|' + c.h;
    b.view.resize(c.w, c.h); if (b.view.key !== key && !this.tool.busy) { b.fit(); b.view.key = key; }
    this.ctx.setTransform(c.dpr, 0, 0, c.dpr, 0, 0); this.renderer.draw(this.ctx, b, this.tool); const cur = this.tool.cursor; if (this.canvas.style.cursor !== cur) this.canvas.style.cursor = cur;
    if (this.gctx && this.gs && b.graph && b.graph !== 'off') { const q = this.gs; this.gctx.setTransform(q.dpr, 0, 0, q.dpr, 0, 0); this.graphs.draw(this.gctx, b, q.w, q.h); } }

  // ---- pointer ----
  at(e) { const r = this.canvas.getBoundingClientRect(), c = this.cs || { w: r.width, h: r.height }; return { sx: (e.clientX - r.left) * (c.w / (r.width || c.w)), sy: (e.clientY - r.top) * (c.h / (r.height || c.h)), coarse: e.pointerType === 'touch' }; }
  onDown = (e) => { if (e.button !== 0) return; const a = document.activeElement; if (a && a !== document.body && a.blur) a.blur(); const grabbed = this.tool.down(this.at(e));
    if (grabbed) { e.preventDefault(); try { this.canvas.setPointerCapture(e.pointerId); } catch (err) {} } this.bench.dirty = true; this.refresh(); };
  onHover = (e) => { if (!this.tool.busy) this.tool.move(this.at(e)); const cur = this.tool.cursor; if (this.canvas && this.canvas.style.cursor !== cur) this.canvas.style.cursor = cur; };
  onMove = (e) => { if (this.tool.busy && this.canvas) { this.tool.move(this.at(e)); this.bench.dirty = true; } };
  onUp = (e) => { if (!this.tool.busy || !this.canvas) return; if (e.type === 'pointercancel') this.tool.cancel(); else this.tool.up(this.at(e)); this.bench.dirty = true; this.refresh(); };
  onLeave = () => { if (!this.tool.busy && this.tool.hover) { this.tool.hover = null; this.bench.dirty = true; } };

  get overlayOpen() { const s = this.state; return s.showShare || s.showInfo || s.showBug; }
  onKeyDown = (e) => { const tag = (e.target && e.target.tagName) || '', key = e.key;
    if (this.overlayOpen) { if (key === 'Escape') this.setState({ showShare: false, showInfo: false, showBug: false }); return; }
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') { if (key === 'Enter' && e.target.blur) e.target.blur(); return; }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (key === ' ' && tag !== 'BUTTON') { e.preventDefault(); this.bench.toggle(); this.refresh(); }
    else if (key === 'Escape') { if (this.tool.cancel()) this.refresh(); else if (this.state.menuOpen || this.state.presetsOpen) this.setState({ menuOpen: false, presetsOpen: false }); } };

  publish() { try { const b = this.bench; window.simState = { sim: 'fluids-lab', ...b.summary() }; window.simAPI = { get: () => b.summary(), preset: (k) => { const ok = b.loadPreset(k); this.refresh(); return ok; }, share: () => Link.url(b) }; } catch (e) {} }
  componentDidUpdate() { this.publish(); this.text.draw(); }

  copyShare() { const url = Link.url(this.bench, { hideValues: this.state.shareHide }), done = () => this.setState({ shareCopied: true });
    try { const r = navigator.clipboard && navigator.clipboard.writeText(url); if (r && r.then) r.then(done, done); else done(); } catch (e) { done(); } }

  submitBug() { const st = this.state, text = (st.bugText || '').trim(); if (text.length < 3) { this.setState({ bugResult: 'err:Please describe the problem first.' }); return; } if (st.bugSending) return;
    this.setState({ bugSending: true, bugResult: '' });
    const payload = { sim: 'fluids-lab', text: text.slice(0, 4000), email: (st.bugEmail || '').trim().slice(0, 200), pageUrl: location.href, userAgent: navigator.userAgent, simState: window.simState || null, website: '' };
    fetch('https://sims-api.sethhopper.com/report', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      .then((r) => r.json().catch(() => ({})).then((j) => ({ ok: r.ok, j })))
      .then((res) => { if (res.ok && res.j && res.j.ok) this.setState({ bugSending: false, bugResult: 'ok:Thanks — your report was filed.', bugText: '' });
        else this.setState({ bugSending: false, bugResult: 'err:Could not send' + (res.j && res.j.error ? ' (' + res.j.error + ')' : '') + '. Please try again later.' }); })
      .catch(() => this.setState({ bugSending: false, bugResult: 'err:Network error — please try again.' })); }
}
