// =====================================================================
// The address and the page around it (docs/BENCH-TASKS.md, protocol version 1).
//   ?mode=coins|block|two  &N= &q= (coins, block)  &NA= &NB= &q= &qA= (two)  or  ?setup=<base64url of a setup>
//   &hide=ways,chart,...   leaves read-outs out, for predicting first (with or without a task)
//   &layers=entropy,temperature   opens the optional layers (off otherwise; in a task they are not offered unless named here)
//   &task=1 &lock=...      a graded task: the activity tabs, presets and "All sims" go; ↺ returns to the task's setup
// lock: mode is always locked in a task; N, q (sizes), move (dragging, coins), run, jump (all in A/B, tapping a bar)
// hide: ways (every count), product (two blocks: A × B only), total, share, ratio, average, chart, trace, log (the list)
// =====================================================================
const B64 = {
  enc(o) { return btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },
  dec(s) { try { let b = String(s).replace(/-/g, '+').replace(/_/g, '/'); while (b.length % 4) b += '='; const o = JSON.parse(decodeURIComponent(escape(atob(b)))); return o && typeof o === 'object' ? o : null; } catch (e) { return null; } },
};
class Task {
  constructor(search) { let q; try { q = new URLSearchParams(search || ''); } catch (e) { q = new URLSearchParams(''); } const set = (k) => new Set(String(q.get(k) || '').split(',').map((s) => s.trim()).filter(Boolean));
    this.on = q.get('task') === '1' || q.get('task') === 'true'; this.lock = this.on ? set('lock') : new Set(); this.hide = set('hide'); this.layers = set('layers'); this.big = q.get('big') === '1';
    if (this.hide.has('ways')) for (const w of ['product', 'total', 'share', 'ratio', 'chart']) this.hide.add(w);
    this.setup = q.get('setup') ? B64.dec(q.get('setup')) : null;
    if (!this.setup && MODES.includes(q.get('mode'))) { const m = q.get('mode'), o = {}; for (const k of ['N', 'q', 'NA', 'NB', 'qA']) if (q.get(k) != null && /^\d+$/.test(q.get(k))) o[k] = +q.get(k); this.setup = { mode: m, [m]: o }; } }
  locked(w) { return this.lock.has(w) || this.lock.has('all'); }
  shows(w) { return !this.hide.has(w); }
  // may a saved setup b replace the task's own setup a?
  lawful(a, b) { if (a.mode !== b.mode) return false; const x = a[a.mode], y = b[b.mode]; if (this.locked('N') && ['N', 'NA', 'NB'].some((k) => x[k] !== y[k])) return false; if (this.locked('q') && x.q !== y.q) return false;
    if (this.locked('move') && JSON.stringify(x.units || x.heads) !== JSON.stringify(y.units || y.heads)) return false; return true; }
}
class Protocol {
  constructor(model, task, post, now) { this.m = model; this.task = task; this.post = post; this.now = now || (() => Date.now()); this.last = -1e9; this.sent = -1; this.was = false; }
  send(type, extra) { if (this.post) this.post({ source: 'bench', v: 1, lab: 'microstates', type, ...extra }); }
  ready() { this.send('ready'); this.state(); }
  state() { this.last = this.now(); this.sent = this.m.rev; this.send('state', { state: this.m.summary(), setup: B64.enc(this.m.setup) }); }
  pulse() { while (this.m.events.length) this.send('event', { name: this.m.events.shift(), data: {} }); if (this.m.rev !== this.sent && this.now() - this.last >= 200) this.state(); }
  receive(d) { if (!d || d.source !== 'task' || d.v !== 1) return false; const m = this.m;
    if (d.type === 'get') this.state(); else if (d.type === 'reset') { m.load(m.base); this.state(); } else if (d.type === 'run') { if (!this.task.locked('run')) m.running = true; } else if (d.type === 'pause') m.running = false;
    else if (d.type === 'load') { const o = B64.dec(d.setup); if (!o) return false; const next = Model.clean(o); if (this.task.on && !this.task.lawful(m.base, next)) return false; m.load(next); this.state(); } else return false; return true; }
}
