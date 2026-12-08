// =====================================================================
// Link, Task, Protocol -- the bench as a URL, a task's limits, and the
// messages between the bench and a page it is framed in (task protocol v1,
// docs/BENCH-TASKS.md).
//
//   ?preset=<key>          a ready-made setup (PRESETS)
//   ?setup=<base64url>     a setup as JSON, the same format the presets use
//   &values=0              numbers off (arrows and symbols stay)
//   &graph=<tab>           which graph is open
//   &task=1&allow=..&lock=..&show=..&hide=..   task mode (see Task)
// =====================================================================
const B64 = {
  enc(obj) { const s = JSON.stringify(obj); let b; if (typeof btoa === 'function') b = btoa(unescape(encodeURIComponent(s))); else b = Buffer.from(s, 'utf8').toString('base64'); return b.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },
  dec(str) { try { let b = String(str).replace(/-/g, '+').replace(/_/g, '/'); while (b.length % 4) b += '='; const s = typeof atob === 'function' ? decodeURIComponent(escape(atob(b))) : Buffer.from(b, 'base64').toString('utf8'); const o = JSON.parse(s); return o && typeof o === 'object' ? o : null; } catch (e) { return null; } },
};

const Link = {
  url(bench, opts) { const q = new URLSearchParams(); q.set('setup', B64.enc(bench.setup)); if (!bench.values || (opts && opts.hideValues)) q.set('values', '0'); if (bench.graph && bench.graph !== (bench.graphTabs()[0] || [])[0]) q.set('graph', bench.graph);
    let base = ''; try { base = location.origin + location.pathname; } catch (e) {} return base + '?' + q.toString(); },
  read(search) { let q; try { q = new URLSearchParams(search == null ? location.search : search); } catch (e) { q = new URLSearchParams(''); }
    const setup = q.get('setup') ? B64.dec(q.get('setup')) : null, preset = q.get('preset'); return { setup, preset: preset && PRESET(preset) ? preset : null, values: q.get('values') !== '0' && q.get('values') !== 'false', graph: q.get('graph'), task: Task.read(q) }; },
  // open the bench as the address says
  apply(bench, link) { if (link.setup) bench.load(link.setup); else if (link.preset) bench.loadPreset(link.preset); bench.task = link.task; if (!link.values || !link.task.shows('values')) bench.values = false;
    if (link.graph && bench.graphTabs().some((t) => t[0] === link.graph)) bench.graph = link.graph; else if (!bench.graphTabs().some((t) => t[0] === bench.graph)) bench.graph = (bench.graphTabs()[0] || ['off'])[0];
    bench.base = JSON.parse(JSON.stringify(bench.setup)); if (bench.task.on) bench.selId = bench.defaultSel(); bench.bump(); },
};

// A task's limits. lock words: part ids, or liquid, gravity, scene, add (no adding or removing), move (no dragging), run,
// and field words: density, size, fill, flow, pressure, shape, temperature, volume, hang, wind, gas.
// allow: the kinds of part that may be added (probe, straight, funnel, bottle, slant, utube or vessel for any shape, block, gauge, section, hole).
// show / hide: values, forces, graph, readouts, pressure, speed, depth, buoyant, scale, volume, range, fraction, theory,
// lift (the roof's lift, the wind speed that lifts it, whether it is torn off; its arrow goes with forces).
class Task {
  static FIELD = { block: { rho: 'density', mass: 'density', mat: 'density', w: 'size', h: 'size', d: 'size', hang: 'hang' }, vessel: { fill: 'fill', w: 'size', H: 'size', shape: 'shape', gas: 'pressure', closed: 'pressure', oil: 'fill' },
    tank: { fill: 'fill' }, pipe: { Q: 'flow', p1: 'pressure' }, section: { d: 'shape', y: 'shape' }, leak: { h: 'fill', stand: 'size', keep: 'fill' }, hole: { y: 'shape', d: 'size' }, roof: { v: 'wind', A: 'size', m: 'density' },
    gas: { T: 'temperature', Lx: 'volume', N: 'size', gas: 'gas' }, probe: {}, gauge: {} };
  constructor(o) { this.on = !!o.on; this.allow = o.allow || null; this.lock = o.lock || new Set(); this.show = o.show || new Set(); this.hide = o.hide || new Set(); }
  static none() { return new Task({}); }
  static read(q) { const list = (k) => { const v = q.get(k); return v == null ? null : new Set(v.split(',').map((s) => s.trim()).filter(Boolean)); }, t = q.get('task');
    return new Task({ on: t === '1' || t === 'true', allow: list('allow'), lock: list('lock') || new Set(), show: list('show') || new Set(), hide: list('hide') || new Set() }); }
  locked(word) { return this.lock.has(word); }
  // a whole part locked by its id; a lock word that is also a field word means the field word (the gas's id is `gas`,
  // and lock=gas means "not the kind of gas", not "nothing about the gas": before, it froze the temperature and the piston too)
  static WORDS = new Set([...Object.values(Task.FIELD).flatMap((o) => Object.values(o)), 'liquid', 'gravity', 'scene', 'add', 'move', 'run', 'connected', 'all']);
  partLocked(id) { return this.lock.has(id) && !Task.WORDS.has(id); }
  // a field word (lock=density), or one setting of one part (lock=b1.rho; a block's rho, mass and material go together)
  lockedField(kind, key, id) { const w = (Task.FIELD[kind] || {})[key]; if (w && this.lock.has(w)) return true; if (!id) return false;
    const k = kind === 'block' && (key === 'mass' || key === 'mat') ? 'rho' : key; return this.lock.has(id + '.' + k); }
  fieldLocked(id) { for (const w of this.lock) if (w.startsWith(id + '.')) return true; return false; }
  // Does set-up b keep to this task's rules, starting from set-up a? (for a saved set-up sent back with `load`)
  lawful(a, b) { if (!a || !b || a.scene !== b.scene) return false; const sc = a.scene, A = a[sc] || {}, B = b[sc] || {};
    if (sc === 'flow' && A.kind !== B.kind) return false;
    if (this.locked('liquid') && (a.liquid !== b.liquid || (a.rho || 0) !== (b.rho || 0))) return false;
    if (this.locked('gravity') && a.planet !== b.planet) return false;
    if (this.locked('all') && JSON.stringify(A) !== JSON.stringify(B)) return false;
    if (sc === 'tank' && this.locked('connected') && !!A.connected !== !!B.connected) return false;
    // the parts, by kind: [list key, kind for field words]
    const lists = { tank: [['vessels', 'vessel'], ['probes', 'probe']], float: [['blocks', 'block']], gas: [], flow: { pipe: [['pipe.sections', 'section'], ['pipe.gauges', 'gauge']], leak: [['leak.holes', 'hole']], roof: [] }[A.kind] || [] }[sc] || [];
    const get = (o, path) => path.split('.').reduce((x, k) => (x == null ? undefined : x[k]), o) || [];
    for (const [path, kind] of lists) { const pa = new Map(get(A, path).map((x) => [x.id, x])), pb = new Map(get(B, path).map((x) => [x.id, x]));
      for (const [id, x] of pa) { const y = pb.get(id); if (!y) { if (this.locked(id) || this.locked('add') || this.fieldLocked(id)) return false; continue; }
        if (this.locked(id) && JSON.stringify(x) !== JSON.stringify(y)) return false;
        for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) if (JSON.stringify(x[k]) !== JSON.stringify(y[k]) && this.lockedField(kind === 'vessel' ? 'vessel' : kind, k, id)) return false; }
      for (const [id, y] of pb) if (!pa.has(id) && (this.locked('add') || !this.allows(kind === 'vessel' ? y.shape : kind))) return false; }
    // the scene-wide pieces (the float tank, the leaky tank, the pipe, the roof, the gas)
    const one = { float: [['', 'tank']], flow: { pipe: [['pipe', 'pipe']], leak: [['leak', 'leak']], roof: [['roof', 'roof']] }[A.kind] || [], gas: [['', 'gas']] }[sc] || [];
    for (const [path, kind] of one) { const x = path ? A[path] : A, y = path ? B[path] : B; if (!x || !y) continue;
      for (const k of Object.keys(x)) if (typeof x[k] !== 'object' && JSON.stringify(x[k]) !== JSON.stringify(y[k]) && this.lockedField(kind, k)) return false; }
    return true; }
  allows(kind) { if (!this.allow) return true; return this.allow.has(kind) || (['straight', 'funnel', 'bottle', 'slant', 'utube'].includes(kind) && this.allow.has('vessel')); }
  shows(word) { return !this.hide.has(word) || this.show.has(word); }
}

// The messages. Everything from the bench carries { source: 'bench', v: 1, lab: 'fluids-lab' }; the parent's
// carry { source: 'task', v: 1 }. `post` sends one message to the parent (null when the bench is not framed).
class Protocol {
  static GAP = 200;              // ms: at most five state messages a second
  constructor(bench, post, now) { this.b = bench; this.post = post; this.now = now || (() => Date.now()); this.last = -Infinity; this.pending = false; this.sentRev = -1; this.sentEv = 0; this.wasRunning = false; }
  send(type, extra) { if (this.post) this.post({ source: 'bench', v: 1, lab: 'fluids-lab', type, ...extra }); }
  ready() { this.send('ready'); this.state(); }
  // (each state carries the bench as a set-up code, for the page to save and send back with `load` after a reload)
  state() { this.last = this.now(); this.pending = false; this.sentRev = this.b.rev; this.send('state', { state: this.b.summary(), setup: B64.enc(this.b.setup) }); }
  // called every frame: pass on the bench's events, and a state message when something changed (no more than five a second)
  pulse() { const b = this.b; while (this.sentEv < b.events.length) { const e = b.events[this.sentEv++]; this.send('event', { name: e.name, data: e.data }); if (/^run-/.test(e.name)) this.pending = true; }
    if (b.events.length > 40) { b.events.splice(0, this.sentEv); this.sentEv = 0; }
    if (b.rev !== this.sentRev) this.pending = true; if (this.pending && this.now() - this.last >= Protocol.GAP) this.state(); }
  receive(msg) { if (!msg || msg.source !== 'task' || msg.v !== 1) return false; const b = this.b;
    switch (msg.type) { case 'get': this.state(); return true; case 'reset': b.restart(); this.state(); return true; case 'run': b.play(); return true; case 'pause': b.pause(); return true;
      case 'load': { const o = typeof msg.setup === 'string' ? B64.dec(msg.setup) : null; if (!o) return false; const next = Bench.clean(o);
        if (b.task.on && !b.task.lawful(b.base, next)) return false; b.pause(); b.load(next, true); this.state(); return true; } } return false; }
}
