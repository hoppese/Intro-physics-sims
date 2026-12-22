// drills/engine/pick.js: "tap the part that ..." (input `pick`): one of several marked parts of an equation (or one of
// several lines) is chosen by tapping it, with no card to drag. Plain HTML, no picture needed.
//   spec: { html: HTML holding <span class="part" data-part="ID">...</span> (or a <div class="part" ...> for a whole
//                 line) for each part that can be chosen; everything else is shown as it is,
//           parts: [{ id, aria }]: the parts, in reading order, with the words a screen reader says for each
//                  ("fraction 2 of 3: 1 km over 1000 m"),
//           rows: true when each part is a whole line (the parts then stack, one under the other),
//           label: what the group is called ("The fractions of the chain") }
// value(): the chosen part's id, or null. mark(rightId, chosenId): the right part green, a wrong choice red.
// Mouse or finger: tap a part; tapping another moves the choice. Keyboard (radio semantics): Tab to the parts, Left/Right
// or Up/Down move between them, Space or Enter chooses; Enter on the part already chosen checks.
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

export function mountPick(host, spec, opts = {}) {
  let chosen = null, locked = false;
  const say = (t) => { if (opts.live) opts.live.textContent = t; };
  const box = el('div', 'pickbox' + (spec.rows ? ' rows' : ''), spec.html);
  box.setAttribute('role', 'radiogroup');
  box.setAttribute('aria-label', spec.label || 'Choose one');
  const els = spec.parts.map((p) => {
    const e = box.querySelector(`.part[data-part="${p.id}"]`);
    if (!e) throw new Error(`pick: no part ${p.id} in the html`);
    e.setAttribute('role', 'radio');
    e.setAttribute('aria-checked', 'false');
    e.setAttribute('aria-label', p.aria || p.id);
    e.setAttribute('tabindex', '-1');
    return e;
  });
  const ids = spec.parts.map((p) => p.id);
  host.append(box);

  function paint() {
    els.forEach((e, k) => {
      const on = ids[k] === chosen;
      e.classList.toggle('chosen', on);
      e.setAttribute('aria-checked', String(on));
    });
    // one stop for Tab: the chosen part, or the first
    const stop = chosen != null ? ids.indexOf(chosen) : 0;
    els.forEach((e, k) => e.setAttribute('tabindex', !locked && k === stop ? '0' : '-1'));
  }
  function choose(k) {
    if (locked) return;
    chosen = ids[k]; paint(); opts.onChange?.();
    say(`Chosen: ${spec.parts[k].aria || spec.parts[k].id}.`);
  }
  els.forEach((e, k) => {
    e.addEventListener('click', (ev) => { ev.preventDefault(); choose(k); e.focus({ preventScroll: true }); });
    e.addEventListener('keydown', (ev) => {
      if (locked) { if (ev.key === 'Enter') { ev.preventDefault(); opts.onSubmit?.(); } return; }
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[ev.key];
      if (d) {
        ev.preventDefault();
        const to = (k + d + els.length) % els.length;
        els.forEach((x, j) => x.setAttribute('tabindex', j === to ? '0' : '-1'));
        els[to].focus();
        return;
      }
      if (ev.key === ' ' || ev.key === 'Spacebar') { ev.preventDefault(); choose(k); return; }
      if (ev.key === 'Enter') { ev.preventDefault(); if (chosen === ids[k]) opts.onSubmit?.(); else choose(k); }
    });
  });
  paint();
  return {
    value: () => chosen,
    lock() { locked = true; box.classList.add('locked'); els.forEach((e) => e.setAttribute('aria-disabled', 'true')); paint(); },
    focus() { (els[chosen != null ? ids.indexOf(chosen) : 0])?.focus(); },
    /** After an answer: the right part green; a wrong choice red. */
    mark(right, got = chosen) {
      els.forEach((e, k) => {
        if (ids[k] === right) e.classList.add('right');
        else if (ids[k] === got) e.classList.add('wrong');
      });
    },
  };
}
