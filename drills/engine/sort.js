// drills/engine/sort.js: the "drag the card into the right box" answer (plain HTML, no picture needed).
//   spec: { cards: [{ id, html, short }], targets: [{ id, html }], layout: 'bins' (side by side) | 'steps' (one under the other),
//           tray: words over the cards' starting place,
//           equation: optional HTML holding <span class="slot">ID</span> for each target: the boxes are then those places
//                     in the equation itself (the card is dropped onto the letter), with no row of boxes under it;
//                     with a single box there is no letter, only an empty box }
// A card or a target may also have `say`: its words for a screen reader, where the HTML (a fraction, a power) reads badly.
// Each box holds one card; dropping a card on a full box sends the card already there back to the tray.
// value(): { [targetId]: cardId } for the boxes that hold a card.
// spec.multi (true): every box takes any number of cards (sorting into groups, e.g. "vectors" and "numbers");
// value() is then { [targetId]: [cardIds] } for every box, and mark(solution) takes the same shape and marks each card.
// Mouse or finger: drag a card onto a box (a card dropped anywhere else goes back). Or tap a card, then tap a box; with
// a single card, tapping a box is enough. Keyboard: Tab to a card; Right and Down move it into the next free box, Left
// and Up back (the tray comes before the first box); Enter checks.
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

export function mountSort(host, spec, opts = {}) {
  const place = Object.fromEntries(spec.cards.map((c) => [c.id, null])); // card id -> target id (null: in the tray)
  let locked = false, picked = null;
  const say = (t) => { if (opts.live) opts.live.textContent = t; };
  const multi = !!spec.multi;
  const box = el('div', `sortbox ${spec.layout || 'bins'}${multi ? ' multi' : ''}`);
  const tray = el('div', 'tray');
  tray.dataset.target = '';
  if (spec.tray) tray.append(el('span', 'traylbl', spec.tray));
  const trayCards = el('div', 'traycards'); tray.append(trayCards);
  const targets = el('div', 'bins');
  const tEls = new Map(), cEls = new Map();
  // the boxes drawn inside an equation: each <span class="slot">ID</span> becomes the box for target ID
  const eq = spec.equation ? el('div', 'eqbins', spec.equation) : null;
  const slotOf = (id) => (eq ? [...eq.querySelectorAll('.slot')].find((x) => x.textContent.trim() === id) : null);
  // the letters (A, B, C) only tell several boxes apart: a lone box in an equation is an empty box with no letter
  // (Seth, 2026-12-19: "When there is only one blank, I think the A looks odd"); its name is still read out
  const lone = spec.targets.length === 1;
  for (const t of spec.targets) {
    const inl = slotOf(t.id);
    const b = inl || el('div', 'bin'); b.dataset.target = t.id;
    if (inl) {
      inl.className = 'bin inlinebin' + (lone ? ' lone' : '');
      inl.replaceChildren(...(lone ? [] : [el('span', 'binlbl', t.id)]), el('span', 'binslot'));
      inl.setAttribute('aria-label', (t.html || '').replace(/<[^>]+>/g, '') || 'the blank');
    }
    else b.append(el('span', 'binlbl', t.html), el('div', 'binslot'));
    b.addEventListener('click', () => { if (locked) return; const c = picked || (spec.cards.length === 1 ? spec.cards[0].id : null); if (c) { put(c, t.id); cEls.get(c).focus({ preventScroll: true }); } });
    tEls.set(t.id, b); if (!inl) targets.append(b);
  }
  for (const c of spec.cards) {
    const b = el('button', 'chip', c.html); b.type = 'button'; b.dataset.card = c.id;
    b.setAttribute('aria-roledescription', 'draggable card');
    b.setAttribute('aria-label', `${(c.say || c.short || c.html).replace(/<[^>]+>/g, '')}. Right and Left move it between the boxes; Enter checks.`);
    cEls.set(c.id, b);
    wire(b, c.id);
  }
  if (eq) box.append(eq, tray); else box.append(tray, targets);
  host.append(box);
  const order = ['', ...spec.targets.map((t) => t.id)];
  const nameOf = (tid) => (tid ? ((t) => t.say || t.html)(spec.targets.find((t) => t.id === tid)).replace(/<[^>]+>/g, '') : 'the tray');
  const shortOf = (cid) => (((c) => c.say || c.short)(spec.cards.find((c) => c.id === cid)) || '').replace(/<[^>]+>/g, '');

  function paint() {
    for (const [cid, tid] of Object.entries(place)) {
      const b = cEls.get(cid), into = tid ? tEls.get(tid).querySelector('.binslot') : trayCards;
      if (b.parentElement !== into) { const had = document.activeElement === b; into.append(b); if (had) b.focus({ preventScroll: true }); }
      b.classList.toggle('picked', picked === cid);
      b.setAttribute('aria-pressed', String(picked === cid));
    }
    for (const [tid, b] of tEls) b.classList.toggle('full', Object.values(place).includes(tid));
    tray.classList.toggle('empty', Object.values(place).every(Boolean));
  }
  function put(cid, tid) {
    if (tid && !multi) for (const [o, t] of Object.entries(place)) if (t === tid && o !== cid) place[o] = null;
    place[cid] = tid || null; picked = null;
    paint(); opts.onChange?.();
    say(`${shortOf(cid)} in ${nameOf(tid)}.`);
  }

  function wire(b, cid) {
    let start = null, moved = false, over = null;
    b.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') { ev.preventDefault(); opts.onSubmit?.(); return; }
      if (locked) return;
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[ev.key];
      if (!d) return;
      ev.preventDefault();
      // step to the next box that is free (the keyboard never knocks another card out; the tray is always free)
      const busy = (t) => !multi && t && Object.entries(place).some(([o, x]) => x === t && o !== cid);
      let k = order.indexOf(place[cid] || '') + d;
      while (k > 0 && k < order.length && busy(order[k])) k += d;
      if (k < 0 || k >= order.length) return;
      put(cid, order[k]);
    });
    b.addEventListener('pointerdown', (ev) => {
      if (locked || ev.button > 0) return;
      start = [ev.clientX, ev.clientY]; moved = false;
      try { b.setPointerCapture(ev.pointerId); } catch { /* ignore */ }
    });
    b.addEventListener('pointermove', (ev) => {
      if (!start) return;
      const dx = ev.clientX - start[0], dy = ev.clientY - start[1];
      if (!moved && Math.hypot(dx, dy) < 6) return;
      moved = true;
      b.classList.add('dragging'); b.style.transform = `translate(${dx}px, ${dy}px)`;
      const hit = dropAt(ev.clientX, ev.clientY, b);
      if (hit !== over) { over?.classList.remove('over'); over = hit; over?.classList.add('over'); }
    });
    const end = (ev, cancel) => {
      if (!start) return;
      start = null; b.classList.remove('dragging'); b.style.transform = '';
      over?.classList.remove('over'); over = null;
      if (!moved) return; // a tap: the click handler picks the card up
      const hit = cancel ? null : dropAt(ev.clientX, ev.clientY, b);
      put(cid, hit ? hit.dataset.target : null);
      b.dataset.dragged = '1';
    };
    b.addEventListener('pointerup', (ev) => end(ev, false));
    b.addEventListener('pointercancel', (ev) => end(ev, true));
    b.addEventListener('click', (ev) => {
      ev.stopPropagation();
      if (b.dataset.dragged) { delete b.dataset.dragged; return; }
      if (locked) return;
      // a box that takes several cards: tapping a card already in a box, while holding another, drops the held one there
      if (multi && picked && picked !== cid && place[cid]) { put(picked, place[cid]); return; }
      picked = picked === cid ? null : cid; paint();
      say(picked ? `${shortOf(cid)} picked up: now ${ev.detail === 0 ? 'press the Right arrow key to move it into a box' : 'tap a box'}.` : '');
    });
  }
  // the box (or the tray) under a point, looking past the dragged card itself
  function dropAt(x, y, card) {
    for (const e of document.elementsFromPoint(x, y)) {
      if (card.contains(e)) continue;
      const t = e.closest('[data-target]');
      return t && box.contains(t) ? t : null;
    }
    return null;
  }

  paint();
  return {
    value: () => (multi ? Object.fromEntries(spec.targets.map((t) => [t.id, Object.keys(place).filter((c) => place[c] === t.id)]))
      : Object.fromEntries(Object.entries(place).filter(([, t]) => t).map(([c, t]) => [t, c]))),
    lock() { locked = true; picked = null; paint(); box.classList.add('locked'); for (const b of cEls.values()) b.setAttribute('aria-disabled', 'true'); },
    focus() { cEls.values().next().value?.focus(); },
    /** After an answer: mark each box right or wrong, and name the card that belongs in a box that did not get it. */
    mark(solution) {
      if (multi) {
        for (const [cid, b] of cEls) b.classList.add((solution[place[cid]] || []).includes(cid) ? 'right' : 'wrong');
        for (const [tid, b] of tEls) {
          const miss = (solution[tid] || []).filter((c) => place[c] !== tid);
          if (miss.length) { b.classList.add('should'); b.append(el('span', 'binnote', `Belongs here: ${miss.map((c) => spec.cards.find((x) => x.id === c).html).join(', ')}`)); }
        }
        return;
      }
      const got = Object.fromEntries(Object.entries(place).filter(([, t]) => t).map(([c, t]) => [t, c]));
      for (const [tid, b] of tEls) {
        const want = solution[tid], has = got[tid];
        if (want && has === want) b.classList.add('right');
        else if (has) b.classList.add('wrong');
        if (want && has !== want) { b.classList.add('should'); b.append(el('span', 'binnote', b.classList.contains('inlinebin') ? spec.cards.find((c) => c.id === want).html : `${spec.cards.find((c) => c.id === want).short} goes here`)); }
      }
    },
  };
}
