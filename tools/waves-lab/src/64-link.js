// =====================================================================
// TaskLink -- what the address asks for, and the bench as a share link.
//   ?setup=<code>      a set-up (base64url JSON, see README; plain JSON or the share form)
//   ?preset=<key>      a preset (its scene follows) · ?scene=<name> that scene's first preset
//   &values=0          numbers hidden (the Values switch off) · &hide=1 the same, as a "predict first" link
//   &t=<seconds>       run straight to that time and stop there (screenshots, "look at this moment")
//   &graph=<tab> &sel=<id> &view=3d &speed=<x> &ruler=1
// The task protocol (docs/BENCH-TASKS.md, version 1): task=1 setup= allow= lock= show= hide=
// Unknown parameters and words are ignored.
//
// Bridge -- the messages between a bench in a frame and the page around it
// (only with task=1, inside a frame): ready, size, state { state, setup },
// event; from the parent (and only from it) get, reset, run, pause, load.
// =====================================================================
const TaskLink = {
  list(q, k) { const v = q.get(k); return v == null ? null : v.split(',').map((x) => x.trim()).filter(Boolean).slice(0, 40); },
  read(search) { let q; try { q = new URLSearchParams(search == null ? (typeof location !== 'undefined' ? location.search : '') : search); } catch (e) { q = new URLSearchParams(''); }
    const flag = (k) => { const v = q.get(k); return v != null && v !== '0' && v !== 'false'; }, hide = TaskLink.list(q, 'hide') || [], num = (k, lo, hi) => (q.get(k) != null && isFinite(Number(q.get(k))) ? clamp(Number(q.get(k)), lo, hi) : null);
    const allow = TaskLink.list(q, 'allow');
    return { task: flag('task'), setup: q.get('setup') ? Setup.decode(q.get('setup')) : null, preset: q.get('preset'), scene: q.get('scene'), allow: allow && allow.includes('none') ? [] : allow, lock: TaskLink.list(q, 'lock') || [], show: TaskLink.list(q, 'show') || [],
      hide: hide.filter((x) => x !== '1' && x !== 'true'), hidden: hide.includes('1') || hide.includes('true'), values: q.get('values') !== '0' && q.get('values') !== 'false', t: num('t', 0, 600), graph: q.get('graph'), sel: q.get('sel'), view: q.get('view'), speed: num('speed', 0.0001, 4), ruler: flag('ruler') }; },
  apply(lab, k) { if (k.setup) { lab.use(k.setup, true); lab.presetKey = null; lab.graph = Graphs.tabs(lab)[0][0]; lab.speed = Lab.SPEEDS[lab.kind][0]; }
    else if (k.preset && PRESET(k.preset)) lab.load(k.preset); else if (k.scene && SCENES[k.scene]) lab.load(PRESETS.find((p) => p.scene === k.scene).key);
    if (k.view === '3d') lab.setDim(true);
    if (k.task) { lab.task = { setup: Setup.clone(lab.setup) }; lab.locks = new Set(['scene', ...k.lock]); lab.allow = k.allow; } else if (k.lock.length) lab.locks = new Set(k.lock);
    for (const w of k.hide) { lab.hideKeys.add(w); if (w in lab.show && w !== 'values') lab.show[w] = false; }
    for (const w of k.show) { if (w in lab.show) lab.show[w] = true; lab.hideKeys.delete(w); }
    if (k.hidden && !k.task) lab.hide(true); /* the share links' old hide=1 means nothing in a task: hide= there names words */ if (!k.values) lab.show.values = false;
    if (k.graph) lab.setGraph(k.graph); if (k.speed && Lab.SPEEDS[lab.kind].includes(k.speed)) lab.speed = k.speed; if (k.ruler) lab.toggleRuler();
    if (k.t) lab.runTo(k.t); if (k.sel && lab.group(k.sel)) lab.select(k.sel); lab.fit(); return lab; },
  url(lab, hidden) { const p = new URLSearchParams(); p.set('setup', Setup.encode(lab.setup)); if (hidden) p.set('hide', '1'); if (!lab.show.values) p.set('values', '0'); if (lab.is3d) p.set('view', '3d'); if (lab.graph !== Graphs.tabs(lab)[0][0]) p.set('graph', lab.graph);
    const loc = typeof location !== 'undefined' ? location : { origin: '', pathname: '' }; return (loc.origin || '') + loc.pathname + '?' + p.toString(); },
};

class Bridge {
  static GAP = 200;
  // post: send one message to the parent; card: the bench's card element (for its size)
  constructor(lab, post, card) { this.lab = lab; this.post = post; this.card = card; this.last = ''; this.at = 0; this.wh = ''; this.due = false; this.wasRunning = false; }
  send(msg) { if (this.post) this.post({ source: 'bench', v: 1, lab: 'waves-lab', ...msg }); }
  start() { this.send({ type: 'ready' }); this.size(); this.state(true); }
  size() { const c = this.card && this.card(); if (!c) return; const r = c.getBoundingClientRect(), w = Math.ceil(r.right + (typeof window !== 'undefined' ? window.scrollX : 0)), h = Math.ceil(r.bottom + (typeof window !== 'undefined' ? window.scrollY : 0)); if (w + 'x' + h === this.wh) return; this.wh = w + 'x' + h; this.send({ type: 'size', width: w, height: h }); }
  // a message from the parent (the caller checks it came from window.parent)
  receive(d) { if (!d || typeof d !== 'object' || d.source !== 'task' || d.v !== 1) return false; const lab = this.lab;
    if (d.type === 'get') { this.state(true); return true; } if (d.type === 'reset') lab.restart(); else if (d.type === 'run') lab.play(); else if (d.type === 'pause') lab.pause(); else if (d.type === 'load' && (typeof d.setup === 'string' || (d.setup && typeof d.setup === 'object'))) lab.loadSaved(d.setup); else return false;
    this.pump(null, true); return true; }
  // every frame: events at once (before the state they lead to); the state when it changed, at most five a second
  // (at once when a run starts, stops or ends, or after a message from the parent)
  pump(now, force) { now = now == null ? Date.now() : now; const out = this.lab.outbox.splice(0);
    for (const m of out) { if (m.type === 'event') { this.send({ type: 'event', name: m.name, data: m.data || {} }); if (['run-start', 'run-end', 'pause'].includes(m.name)) force = true; } }
    if (force) return this.state(true, now); if (now - this.at < Bridge.GAP) return; this.state(false, now); }
  state(force, now) { now = now == null ? Date.now() : now; let s; try { s = this.lab.summary(); } catch (e) { return; } const txt = JSON.stringify(s); if (!force && txt === this.last) { this.at = now; return; }
    this.last = txt; this.at = now; this.send({ type: 'state', state: s, setup: Setup.encode(this.lab.setup) }); }
}
