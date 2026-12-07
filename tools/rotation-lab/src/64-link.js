// =====================================================================
// TaskLink -- what the address asks for, and the bench as a share link.
//   ?lab=<code>        a set-up someone built (base64url JSON, see 20-setup.js)
//   ?preset=<key>      a preset (its scene follows) · ?scene=<name> that scene's first preset
//   &hide=1            values hidden (predict first) · &values=0 arrows without numbers
//   &t=<seconds>       run straight to that time and stop there (for screenshots, "look at this moment")
//   &view=3d           the 3D view · &cam=tilt|flat|edge or yaw,pitch[,zoom] in degrees: where the camera is
//   &graph=<tab>       open with that graph · &sel=<id> with that part picked ('scene': the platform, ramp or beam)
// The task protocol (docs/BENCH-TASKS.md, version 1):
//   task=1  setup=<code>  allow=a,b  lock=a,b  show=a,b  hide=a,b
// Unknown parameters and words are ignored.
//
// Protocol -- the messages between a bench in a frame and the page around it.
// =====================================================================
const TaskLink = {
  list(q, k) { const v = q.get(k); return v == null ? null : v.split(',').map((x) => x.trim()).filter(Boolean).slice(0, 40); },
  read(search) { let q; try { q = new URLSearchParams(search == null ? (typeof location !== 'undefined' ? location.search : '') : search); } catch (e) { q = new URLSearchParams(''); }
    const flag = (k) => { const v = q.get(k); return v != null && v !== '0' && v !== 'false'; }, hide = TaskLink.list(q, 'hide') || [];
    const t = q.get('t') != null && isFinite(Number(q.get('t'))) ? Math.max(0, Math.min(60, Number(q.get('t')))) : null;
    return { task: flag('task'), setup: q.get('setup') ? Setup.decode(q.get('setup')) : null, lab: q.get('lab') ? Setup.decode(q.get('lab')) : null, preset: q.get('preset'), scene: q.get('scene'),
      allow: TaskLink.list(q, 'allow'), lock: TaskLink.list(q, 'lock') || [], show: TaskLink.list(q, 'show') || [], hide: hide.filter((x) => x !== '1' && x !== 'true'),
      hidden: hide.includes('1') || hide.includes('true'), values: q.get('values') !== '0' && q.get('values') !== 'false', t, graph: q.get('graph'), sel: q.get('sel'), view: q.get('view'), cam: q.get('cam') }; },
  // put what the address asks for onto a Lab
  apply(lab, k) { const setup = k.setup || k.lab;
    if (setup) lab.use(setup, true); else if (k.preset && PRESET_ANY(k.preset)) { const a = PRESET_ANY(k.preset); lab.load(a.scene, a.p.key); } else if (k.scene && SCENES[k.scene]) lab.load(k.scene, PRESETS[k.scene][0].key);
    // (the view before the locks: a task may open in 3D and lock the toggle)
    if (k.view === '3d') lab.setDim(true); else if (k.view === '2d') lab.setDim(false);
    if (k.cam && lab.is3d) { const n = k.cam.split(',').map(Number); if (n.length >= 2 && n.every(isFinite)) { const c = lab.cam; c.yaw = n[0]; c.pitch = Math.max(-30, Math.min(89, n[1])); if (n[2]) c.zoom = Math.max(0.4, Math.min(4, n[2])); c.view = null; c.update(); } else lab.cam.setView(k.cam); }
    if (k.task) { lab.task = { setup: Setup.clone(lab.setup) }; lab.locks = new Set(['scene', ...k.lock]); lab.allow = k.allow ? k.allow.filter((x) => SCENES[lab.scene].parts[x]) : null; }
    else if (k.lock.length) lab.locks = new Set(k.lock);
    for (const w of k.hide) { lab.hideKeys.add(w); if (w in lab.show) lab.show[w] = false; }
    for (const w of k.show) { if (w in lab.show) lab.show[w] = true; lab.hideKeys.delete(w); lab.showKeys.add(w); }
    if (k.hidden) lab.hide(true); if (!k.values) lab.show.values = false;
    if (k.graph) lab.setGraph(k.graph); if (k.t) lab.runTo(k.t); if (k.sel && (k.sel === 'scene' || Setup.part(lab.setup, k.sel))) lab.select(k.sel); return lab; },
  url(lab, hidden) { const p = new URLSearchParams(); p.set('lab', Setup.encode(lab.setup)); if (hidden) p.set('hide', '1'); if (!lab.show.values) p.set('values', '0'); if (lab.is3d) { const c = lab.cam; p.set('view', '3d'); p.set('cam', c.view || [Math.round(c.yaw), Math.round(c.pitch), Math.round(c.zoom * 100) / 100].join(',')); }
    const loc = typeof location !== 'undefined' ? location : { origin: '', pathname: '' }; return (loc.origin || '') + loc.pathname + '?' + p.toString(); },
};

class Protocol {
  static GAP = 200;                     // ms between state messages (at most five a second)
  constructor(lab, post) { this.lab = lab; this.post = post; this.last = -Infinity; this.text = ''; this.due = false; }
  send(msg) { this.post({ source: 'bench', v: 1, lab: 'rotation-lab', ...msg }); }
  // (each state carries the bench as a set-up code, for the page to save and send back with `load` after a reload)
  state() { const st = this.lab.summary(); this.text = JSON.stringify(st); this.send({ type: 'state', state: st, setup: Setup.encode(this.lab.setup) }); }
  ready() { this.send({ type: 'ready' }); this.state(); this.last = Date.now(); }
  // a message from the page: answers go out through post
  receive(d) { if (!d || typeof d !== 'object' || d.source !== 'task' || d.v !== 1) return false; const lab = this.lab;
    if (d.type === 'get') this.state(); else if (d.type === 'reset') { lab.restart(); this.state(); } else if (d.type === 'run') lab.play(); else if (d.type === 'pause') lab.pause();
    else if (d.type === 'load') { if (!lab.restore(d.setup)) return false; this.state(); } else return false; return true; }
  // called every frame: events out at once; the state when it has changed, at most every GAP ms (and at once when a run starts, stops or ends)
  pump(now) { const lab = this.lab, out = lab.outbox.splice(0); let force = false;
    for (const m of out) { this.send(m); if (['run-start', 'run-end', 'paused'].includes(m.name)) force = true; }
    if (!force && now - this.last < Protocol.GAP) return; const st = lab.summary(), text = JSON.stringify(st); if (text === this.text && !force) { this.last = now; return; }
    this.text = text; this.last = now; this.send({ type: 'state', state: st, setup: Setup.encode(lab.setup) }); }
}
