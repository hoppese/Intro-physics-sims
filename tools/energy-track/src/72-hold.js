// =====================================================================
// Hold -- holding a stepper keeps it going (docs/CONVENTIONS.md, "Holding a stepper keeps it going"). The step at once,
// then after DELAY it repeats every RATE ms (about 8 a second), a little faster (FAST) once it has repeated for a while,
// until stop() (release, the pointer leaving the button, blur) or until the step itself says it can go no further (returns
// false: the end of the run, the first or last event). Energy Track's steppers: ⏭ (the clock on 1/30 s) and the event
// stepper's ◀ ▶. The clock is injectable, so a test can hold a button for 1.5 s without waiting.
// =====================================================================
class Hold {
  static DELAY = 400; static RATE = 125; static FAST = 90; static FASTER_AFTER = 1500;
  constructor(clock) { this.clock = clock || { set: (f, ms) => setTimeout(f, ms), clear: (id) => clearTimeout(id), now: () => Date.now() }; this.key = null; this.fn = null; this.timer = null; this.src = null; }
  get on() { return this.key != null; }
  // press: one step now; then repeat while held. `key` names the button (a re-render may re-create it: the key stays)
  start(key, fn, src) { this.stop(); if (fn() === false) return false; this.key = key; this.fn = fn; this.src = src || 'pointer'; this.t0 = this.clock.now(); this.timer = this.clock.set(() => this.tick(), Hold.DELAY); return true; }
  tick() { this.timer = null; if (!this.key) return; if (this.fn() === false) { this.stop(); return; }
    const fast = this.clock.now() - this.t0 >= Hold.DELAY + Hold.FASTER_AFTER; this.timer = this.clock.set(() => this.tick(), fast ? Hold.FAST : Hold.RATE); }
  stop() { if (this.timer != null) this.clock.clear(this.timer); this.timer = null; this.key = null; this.fn = null; this.src = null; }
}
