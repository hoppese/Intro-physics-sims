// =====================================================================
// ShareLink, Task and Summary -- the bench as a URL, the bench task
// protocol (version 1, docs/BENCH-TASKS.md), and the state summary a
// task page tests goals against.
//
//   ?setup=<base64url JSON>   a bench (Scene.toJSON(); the same format as presets and undo)
//   ?preset=<key>             one of PRESETS
//   &values=0                 open with the numbers hidden (the Values switch off)
//   &task=1 &allow= &lock= &show= &hide=     see Task
// =====================================================================
const ShareLink = {
  url(scene, values) { const p = new URLSearchParams(); p.set('setup', scene.encode()); if (values === false) p.set('values', '0');
    const loc = typeof location !== 'undefined' ? location : { origin: '', pathname: '' }; return (loc.origin || '') + loc.pathname + '?' + p.toString(); },
  read(search) { const none = { setup: null, preset: null, values: true }; try { const q = new URLSearchParams(search == null ? location.search : search), v = q.get('values');
      return { setup: q.get('setup') || q.get('lab'), preset: q.get('preset'), values: !(v === '0' || v === 'false') }; } catch (e) { return none; } },
};

// A task: what the page around the bench allows. Unknown words are ignored, never an error.
//   allow=  part kinds the palette offers: charge probe volt rod ring plates uniform conductor insulator gauss
//   lock=   part ids, or: all (every part as set up), add (nothing new), view (no zoom or pan), layers, values, unit
//   show= / hide=   layers: forces tip vectors field grid lines vmap equip axes;
//                   read-outs: values (every number), E V F U dV W flux (one kind of number), presets share
class Task {
  static none() { return Object.assign(new Task(), { on: false, allow: null, lock: new Set(), show: new Set(), hide: new Set(), setup: null }); }
  static read(search) { const t = Task.none(); let q; try { q = new URLSearchParams(search == null ? location.search : search); } catch (e) { return t; }
    const list = (k) => (q.get(k) || '').split(',').map((s) => s.trim()).filter(Boolean);
    t.on = q.get('task') === '1'; const kinds = new Set(ADD_MENU.map((m) => m.key)); if (q.get('allow') != null) t.allow = new Set(list('allow').filter((k) => kinds.has(k)));
    for (const w of list('lock')) t.lock.add(w); for (const w of list('show')) t.show.add(w); for (const w of list('hide')) t.hide.add(w);
    t.setup = q.get('setup'); if (t.on) { t.hide.add('presets'); t.hide.add('share'); } return t; }
}

// The state summary: small, plain JSON, SI units, rounded to 6 significant figures; ids never change between messages.
const Summary = {
  r: (x) => (typeof x === 'number' ? (isFinite(x) ? Number(x.toPrecision(6)) : null) : x),
  // (angle: in the page, from +x; elevation: above the page, for a vector with a z part)
  vec(v) { const z = v.z || 0, o = { x: Summary.r(v.x), y: Summary.r(v.y), z: Summary.r(z), mag: Summary.r(Math.hypot(v.x, v.y, z)), angle: Summary.r(Math.atan2(v.y, v.x) * 180 / Math.PI) }; if (z) o.elevation = Summary.r(Math.atan2(z, Math.hypot(v.x, v.y)) * 180 / Math.PI); return o; },
  state(b) { const sc = b.scene, f = b.field, r = Summary.r, parts = [], derived = { forces: {}, conductors: {} };
    for (const p of sc.parts) { const o = { kind: p.kind, id: p.id, label: sc.label(p) };
      if (p.kind === 'charge') Object.assign(o, { x: r(p.x), y: r(p.y), z: r(p.z || 0), q: r(p.q) });
      else if (p.kind === 'probe') Object.assign(o, { x: r(p.x), y: r(p.y), z: r(p.z || 0), q0: r(p.q0) });
      else if (p.kind === 'volt') Object.assign(o, { A: { x: r(p.ax), y: r(p.ay), z: r(p.az) }, B: { x: r(p.bx), y: r(p.by), z: r(p.bz) } });
      else if (p.kind === 'rod') Object.assign(o, { x: r(p.x), y: r(p.y), L: r(p.L), angle: r(p.ang), Q: r(p.Q) });
      else if (p.kind === 'ring') Object.assign(o, { x: r(p.x), y: r(p.y), R: r(p.R), axisAngle: r(p.ang), Q: r(p.Q) });
      else if (p.kind === 'plates') Object.assign(o, { x: r(p.x), y: r(p.y), L: r(p.L), d: p.n === 2 ? r(p.d) : null, sigma: r(p.sigma), plates: p.n, fieldAngle: r(p.ang) });
      else if (p.kind === 'uniform') Object.assign(o, { E: r(p.E), angle: r(p.ang) });
      else if (p.isBody) Object.assign(o, { x: r(p.x), y: r(p.y), size: r(p.R), shape: p.shape }, p.kind === 'conductor' ? { Q: r(p.Q), cavity: !!p.cav, grounded: !!p.ground } : p.kind === 'insulator' ? { Q: r(p.Q) } : {});
      parts.push(o); }
    const P = sc.probe; if (P) { const fa = b.fieldAt(P.x, P.y, P.z), E = fa.E, V0 = f.V(P.x, P.y, P.z); derived.P = { E: Summary.vec(E), V: r(V0), F: Summary.vec(V.mul(E, P.q0)), inMetal: fa.inMetal,
      parts: fa.parts.map((c) => ({ id: c.id, E: Summary.vec(c.E) })) }; }
    for (const c of sc.charges) { const F = f.forceOn(c.id); if (F) derived.forces[c.id] = { net: Summary.vec(F.net), parts: F.parts.map((x) => ({ from: x.id, F: Summary.vec(x.F) })) }; }
    const U = f.energy(); derived.energy = { pairs: r(U.pairs), withSpreadCharge: U.ext == null ? null : r(U.pairs + U.ext), note: U.cond ? 'not counting the energy of induced charge on conductors' : '' };
    const vm = sc.volt; if (vm) { const VA = f.V(vm.ax, vm.ay, vm.az), VB = f.V(vm.bx, vm.by, vm.bz), q0 = P ? P.q0 : null; derived.voltmeter = { VA: r(VA), VB: r(VB), dV: r(VB - VA), W: q0 == null ? null : r(q0 * (VB - VA)) }; }
    for (const c of f.conds) derived.conductors[c.id] = { V: r(c.V), Q: r(c.Qnet), Qouter: r(c.wallQ[0]), Qcavity: c.wallQ.length > 1 ? r(c.wallQ[1]) : null };
    const g = sc.ofKind('gauss')[0]; if (g) { const phi = f.flux(g), q = f.enclosed(g); derived.gauss = { id: g.id, flux: r(phi), Qenc: r(q), QencOverEps0: r(q / PHYS.EPS0) }; }
    const changed = [...b.changedIds].filter((id) => id); return { parts, derived, view: { mode: sc.opts.mode || '2d' }, run: { running: false, t: 0, ended: false }, changed: { ids: changed, count: changed.length }, unit: sc.opts.unit, values: b.values }; },
};

// postMessage between the bench and the page around it
class Bridge {
  constructor(app, lab) { this.app = app; this.lab = lab; this.framed = (() => { try { return window.parent && window.parent !== window; } catch (e) { return false; } })(); this.last = ''; this.timer = null; }
  send(msg) { if (!this.framed) return; try { window.parent.postMessage({ source: 'bench', v: 1, lab: this.lab, ...msg }, '*'); } catch (e) {} }
  start() { if (typeof window === 'undefined') return; this.onMsg = (e) => { const d = e.data; if (!d || d.source !== 'task' || d.v !== 1) return; const b = this.app.bench;
      if (d.type === 'get') this.state(true); else if (d.type === 'reset') { b.resetTask(); this.app.refresh(); this.state(true); } };
    window.addEventListener('message', this.onMsg); this.send({ type: 'ready' }); this.state(true); }
  stop() { if (this.onMsg) window.removeEventListener('message', this.onMsg); clearTimeout(this.timer); }
  // at most about five a second, and only when something changed
  state(now) { const go = () => { this.timer = null; let s; try { s = Summary.state(this.app.bench); } catch (e) { return; } const txt = JSON.stringify(s); if (!now && txt === this.last) return; this.last = txt; this.send({ type: 'state', state: s }); };
    if (now) { clearTimeout(this.timer); go(); } else if (!this.timer) this.timer = setTimeout(go, 200); }
  event(name, data) { this.send({ type: 'event', name, data: data || {} }); }
}
