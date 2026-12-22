// =====================================================================
// Hold -- holding a stepper keeps it going (docs/CONVENTIONS.md, "Holding a stepper keeps it going", Seth 2026-12-07).
// A press steps once at once; after DELAY it repeats every RATE ms (8 a second), a little faster (FAST) once it has
// gone on for FASTER_AFTER, until stop() (release, the pointer leaving the button, the page losing focus) or until the
// step itself says it can go no further (returns false: the end of the range). One click is exactly one step.
// Optics Bench's steppers: the ↺ ↻ turn buttons, every zoom − + button, ☀− ☀+, and the − + beside a Thin films number.
// The clock can be swapped for a fake one, so a test can hold a button for two seconds without waiting.
// (A native number box's own arrows, and the arrow keys in it, repeat by themselves: the browser does that.)
// =====================================================================
class Hold {
  static DELAY = 400; static RATE = 125; static FAST = 80; static FASTER_AFTER = 1500;
  constructor(clock) { this.clock = clock || { set: (f, ms) => setTimeout(f, ms), clear: (id) => clearTimeout(id), now: () => Date.now() }; this.key = null; this.fn = null; this.timer = null; this.src = null; this.steps = 0; }
  get on() { return this.key != null; }
  // press: one step now, then repeat while held. `key` names the button (a re-render may re-create it: the key stays)
  start(key, fn, src) { this.stop(); this.steps = 0; if (fn() === false) return false; this.steps = 1; this.key = key; this.fn = fn; this.src = src || 'pointer'; this.t0 = this.clock.now(); this.timer = this.clock.set(() => this.tick(), Hold.DELAY); return true; }
  tick() { this.timer = null; if (!this.key) return; if (this.fn() === false) { this.stop(); return; } this.steps++;
    const fast = this.clock.now() - this.t0 >= Hold.DELAY + Hold.FASTER_AFTER; this.timer = this.clock.set(() => this.tick(), fast ? Hold.FAST : Hold.RATE); }
  stop() { if (this.timer != null) this.clock.clear(this.timer); this.timer = null; this.key = null; this.fn = null; this.src = null; }
}
// A fake clock for the tests: advance(ms) runs whatever timers fall due, in order.
class FakeClock {
  constructor() { this.t = 0; this.q = []; this.n = 0; }
  now() { return this.t; }
  set(f, ms) { const id = ++this.n; this.q.push({ id, at: this.t + ms, f }); return id; }
  clear(id) { this.q = this.q.filter((x) => x.id !== id); }
  advance(ms) { const end = this.t + ms; for (;;) { this.q.sort((a, b) => a.at - b.at); const x = this.q[0]; if (!x || x.at > end) break; this.q.shift(); this.t = x.at; x.f(); } this.t = end; }
}
