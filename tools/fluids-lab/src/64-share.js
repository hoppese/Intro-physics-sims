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
    bench.base = JSON.parse(JSON.stringify(bench.setup)); bench.bump(); },
};

// A task's limits. lock words: part ids, or liquid, gravity, scene, add (no adding or removing), move (no dragging), run,
// and field words: density, size, fill, flow, pressure, shape, temperature, volume, hang, wind, gas.
// allow: the kinds of part that may be added (probe, straight, funnel, bottle, slant, utube or vessel for any shape, block, gauge, section, hole).
// show / hide: values, forces, graph, readouts, pressure, speed, depth, buoyant, scale, volume, range, fraction, theory.
class Task {
  static FIELD = { block: { rho: 'density', mass: 'density', mat: 'density', w: 'size', h: 'size', d: 'size', hang: 'hang' }, vessel: { fill: 'fill', w: 'size', H: 'size', shape: 'shape', gas: 'pressure', closed: 'pressure', oil: 'fill' },
    tank: { fill: 'fill' }, pipe: { Q: 'flow', p1: 'pressure' }, section: { d: 'shape', y: 'shape' }, leak: { h: 'fill', stand: 'size', keep: 'fill' }, hole: { y: 'shape', d: 'size' }, roof: { v: 'wind', A: 'size', m: 'density' },
    gas: { T: 'temperature', Lx: 'volume', N: 'size', gas: 'gas' }, probe: {}, gauge: {} };
  constructor(o) { this.on = !!o.on; this.allow = o.allow || null; this.lock = o.lock || new Set(); this.show = o.show || new Set(); this.hide = o.hide || new Set(); }
  static none() { return new Task({}); }
  static read(q) { const list = (k) => { const v = q.get(k); return v == null ? null : new Set(v.split(',').map((s) => s.trim()).filter(Boolean)); }, t = q.get('task');
    return new Task({ on: t === '1' || t === 'true', allow: list('allow'), lock: list('lock') || new Set(), show: list('show') || new Set(), hide: list('hide') || new Set() }); }
  locked(word) { return this.lock.has(word); }
  lockedField(kind, key) { const w = (Task.FIELD[kind] || {})[key]; return !!w && this.lock.has(w); }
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
  state() { this.last = this.now(); this.pending = false; this.sentRev = this.b.rev; this.send('state', { state: this.b.summary() }); }
  // called every frame: pass on the bench's events, and a state message when something changed (no more than five a second)
  pulse() { const b = this.b; while (this.sentEv < b.events.length) { const e = b.events[this.sentEv++]; this.send('event', { name: e.name, data: e.data }); if (/^run-/.test(e.name)) this.pending = true; }
    if (b.events.length > 40) { b.events.splice(0, this.sentEv); this.sentEv = 0; }
    if (b.rev !== this.sentRev) this.pending = true; if (this.pending && this.now() - this.last >= Protocol.GAP) this.state(); }
  receive(msg) { if (!msg || msg.source !== 'task' || msg.v !== 1) return false; const b = this.b;
    switch (msg.type) { case 'get': this.state(); return true; case 'reset': b.restart(); this.state(); return true; case 'run': b.play(); return true; case 'pause': b.pause(); return true; } return false; }
}
