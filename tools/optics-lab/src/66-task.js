// =====================================================================
// The task protocol (docs/BENCH-TASKS.md, version 1) and the links that open
// the bench in one of its modes.
//
//   TaskLink   what the address asks for:
//                ?lab=<code>          a ray bench (the old share link; unchanged)
//                ?preset=<key>        any preset of any mode (its mode follows)
//                ?mode=waves|pol      that mode's first preset
//                ?setup=<code>        a setup (Setup.encode, the ray share code, or plain JSON)
//                &hide=1              rays hidden (Rays) or values hidden (Waves, Polarization)
//                &values=0 &view=3d &info=1
//                &cover=wavelength,meters,images   under a "Show the …" button, to be worked out first (67-stage.js, Cover)
//                &hide=wavelength,images,meters,note   gone for good (&note=0 is the same as hide=note)
//                &cursors=0|1         the Waves cursors put away, or out (as without the option)
//                &show=eye,power      the last lens and the screen drawn as an eye; each lens's power in diopters
//                &stage=1 … 6         only the controls a class has reached (67-stage.js)
//              and for a task: task=1 setup= allow= lock= show= hide=
//   RayRules   what a task allows on the ray bench, and the check behind every lock
//   TaskBench  the ray Workbench with that check on every change (the catch-all)
//   Bridge     the messages between the bench in a frame and the page around it
// Without task=1 nothing here limits anything.
// =====================================================================
const TaskLink = {
  list(q, k) { const v = q.get(k); return v == null ? null : v.split(',').map((x) => x.trim()).filter(Boolean).slice(0, 60); },
  read(search) { let q; try { q = new URLSearchParams(search == null ? (typeof location !== 'undefined' ? location.search : '') : search); } catch (e) { q = new URLSearchParams(''); }
    const NAMED = ['wavelength', 'images', 'note'], onoff = (k) => { const v = q.get(k); return v == null || v === '' ? null : v !== '0' && v !== 'false'; };      // (hide= with only these words hides just them)
    const flag = (k) => { const v = q.get(k); return v != null && v !== '0' && v !== 'false'; }, hide = TaskLink.list(q, 'hide') || [], allow = TaskLink.list(q, 'allow');
    return { task: flag('task'), lab: q.get('lab'), setup: q.get('setup') ? Setup.decode(q.get('setup')) : null, preset: q.get('preset'), mode: MODES[q.get('mode')] ? q.get('mode') : null,
      allow: allow && (allow.includes('none') || !allow.length) ? [] : allow && allow.map((a) => ({ lens: 'lens+', converging: 'lens+', diverging: 'lens-' })[a] || a), lock: TaskLink.list(q, 'lock') || [], show: TaskLink.list(q, 'show') || [],
      hide: hide.filter((x) => x !== '1' && x !== 'true'), hidden: hide.includes('1') || hide.includes('true'), values: q.get('values') !== '0' && q.get('values') !== 'false',
      view: q.get('view'), info: flag('info'), rayHide: (() => { const h = q.get('hide'); return !!h && h !== '0' && h !== 'false' && !hide.every((w) => NAMED.includes(w)); })(),
      cover: Cover.read(TaskLink.list(q, 'cover')), note: onoff('note') !== false && !hide.includes('note'), cursors: onoff('cursors'), stage: Stage.read(search) }; },
  // what the old ray links (?lab=, ?preset=<ray preset>) ask for: exactly ShareLink's reading, so they open as before
  rayScene(k) { return ShareLink.scene({ lab: k.lab, preset: k.preset, hide: k.hidden }); },
  // the address of the bench as it is now: the old ray link in Rays, a setup in the other modes
  url(lab, hidden) { const loc = typeof location !== 'undefined' ? location : { origin: '', pathname: '' }; if (lab.mode === 'rays') return ShareLink.url(lab.bench.scene, hidden);
    const p = new URLSearchParams(); p.set('setup', lab.code()); if (hidden) p.set('hide', '1'); if (lab.cover.size) p.set('cover', [...lab.cover].join(',')); return (loc.origin || '') + loc.pathname + '?' + p.toString(); },
};

// ---- the ray bench in a task ----
const RayRules = {
  // the Add-menu key an element would have come from (allow= takes these)
  key(e) { const t = e.type || e.t; if (t === 'laser') return e.nm === 0 ? 'white' : 'laser'; if (t === 'lens') return e.f > 0 ? 'lens+' : 'lens-';
    if (t === 'mirror') return e.flat ? 'flat' : e.f > 0 ? 'concave' : 'convex'; return t; },
  // lock words: an element's id ("2"), one setting ("2.f"), or move, turn, add, real, chroma, view, light, all
  // returns '' when `after` keeps every lock (and every new element is allowed), else why not
  check(before, after, locks, allow) { if (!locks.size && !allow) return '';
    if (locks.has('all') && before.snapshot() !== after.snapshot()) return 'Nothing on this bench can be changed in this task.';
    for (const o of ['real', 'chroma']) if (locks.has(o) && before.opts[o] !== after.opts[o]) return 'The ' + (o === 'real' ? 'Real' : 'Chromatic') + ' switch is fixed for this task.';
    if (locks.has('view')) for (const o of ['images', 'extend', 'angles', 'partial', 'grid']) if (before.opts[o] !== after.opts[o]) return 'The View switches are fixed for this task.';
    const A = new Map(before.els.map((e) => [e.id, e.toJSON()])), B = new Map(after.els.map((e) => [e.id, e.toJSON()]));
    for (const [id, a] of A) { const b = B.get(id), name = before.label(before.get(id));
      if (!b) { if (locks.has('add') || locks.has(String(id))) return name + ' cannot be removed in this task.'; continue; }
      for (const k of Object.keys(a)) { if (JSON.stringify(a[k]) === JSON.stringify(b[k])) continue;
        if (locks.has(String(id)) || locks.has(id + '.' + k)) return name + ': ' + (k === 'x' || k === 'y' ? 'its place' : k === 'angle' ? 'its angle' : 'that setting') + ' is fixed for this task.';
        if ((k === 'x' || k === 'y') && locks.has('move')) return 'Nothing can be moved in this task.';
        if (k === 'angle' && locks.has('turn')) return 'Nothing can be turned in this task.';
        if (k === 'nm' && locks.has('light')) return 'The color of the light is fixed for this task.'; } }
    for (const [id, b] of B) if (!A.has(id)) { if (locks.has('add')) return 'Nothing can be added in this task.'; if (allow && !allow.includes(RayRules.key(b))) return 'That kind of element is not part of this task.'; }
    return ''; },
  // SI for the summary: centimetres to metres, nanometres to metres
  si(el) { const o = { id: String(el.id), kind: RayRules.key(el), type: el.type }, cm = new Set(['x', 'y']), j = el.toJSON(); for (const s of el.constructor.OWN) if (s.unit === 'cm') cm.add(s.key);
    for (const [k, v] of Object.entries(j)) { if (k === 't' || k === 'id') continue; if (k === 'nm') { if (v === 0) o.white = true; else o.lambda = Num.r6(v * 1e-9); continue; } o[k] = typeof v === 'number' ? Num.r6(cm.has(k) ? v / 100 : v) : v; }
    return o; },
};

class TaskBench extends Workbench {
  constructor() { super(); this.locks = new Set(); this.allow = null; this.lawfulSnap = null; this.refusals = 0; }
  get ruled() { return this.locks.size > 0 || !!this.allow; }
  // take the bench as it is now as the lawful starting point (a task's setup, a reset, a load)
  settle() { this.lawfulSnap = this.scene.snapshot(); }
  touch() { if (this.ruled && this.lawfulSnap != null) { const now = this.scene.snapshot();
      if (now !== this.lawfulSnap) { const before = Scene.restore(this.lawfulSnap), why = RayRules.check(before, this.scene, this.locks, this.allow);
        if (!why) this.lawfulSnap = now;
        else { const sel = this.selId; this.scene = before; if (!this.scene.get(sel)) this.selId = 0; this.refusals++; this.say(why);
          const p = this.history.past; if (p.length && p[p.length - 1] === this.lawfulSnap) p.pop(); } } }
    super.touch(); }
  // a whole new bench that the task itself puts down (not a student's change, so no lock applies)
  force(scene) { const keep = this.lawfulSnap; this.lawfulSnap = null; this.replace(scene); this.history.clear(); this.settle(); return keep; }
}

class Bridge {
  static GAP = 200;
  // post: send one message to the parent; card: the bench's card element (for its size)
  constructor(lab, post, card) { this.lab = lab; this.post = post; this.card = card; this.last = ''; this.at = 0; this.wh = ''; }
  send(msg) { if (this.post) this.post({ source: 'bench', v: 1, lab: 'optics-lab', ...msg }); }
  start() { this.send({ type: 'ready' }); this.size(); this.state(true); }
  size() { const c = this.card && this.card(); if (!c) return; const r = c.getBoundingClientRect(), sx = typeof window !== 'undefined' ? window.scrollX || 0 : 0, sy = typeof window !== 'undefined' ? window.scrollY || 0 : 0, w = Math.ceil(r.right + sx), h = Math.ceil(r.bottom + sy);
    if (w + 'x' + h === this.wh) return; this.wh = w + 'x' + h; this.send({ type: 'size', width: w, height: h }); }
  // a message from the parent (the caller has checked it came from window.parent)
  receive(d) { if (!d || typeof d !== 'object' || d.source !== 'task' || d.v !== 1) return false; const lab = this.lab;
    if (d.type === 'get') { this.state(true); return true; }
    if (d.type === 'reset') lab.restart(); else if (d.type === 'run') lab.play(true); else if (d.type === 'pause') lab.play(false);
    else if (d.type === 'load' && (typeof d.setup === 'string' || (d.setup && typeof d.setup === 'object'))) lab.loadSaved(d.setup); else return false;
    this.state(true); return true; }
  // every frame: events at once; the state when it changed, at most five a second
  pump(now) { now = now == null ? Date.now() : now; const out = this.lab.outbox.splice(0); let force = false;
    for (const m of out) { this.send({ type: 'event', name: m.name, data: m.data || {} }); if (['run-start', 'pause'].includes(m.name)) force = true; }
    if (force) return this.state(true, now); if (now - this.at < Bridge.GAP) return; this.state(false, now); }
  state(force, now) { now = now == null ? Date.now() : now; let s; try { s = this.lab.summary(); } catch (e) { return; } const txt = JSON.stringify(s); if (!force && txt === this.last) { this.at = now; return; }
    this.last = txt; this.at = now; this.send({ type: 'state', state: s, setup: this.lab.code() }); }
}
