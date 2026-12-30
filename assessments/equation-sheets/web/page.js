// One explanation panel at a time. Mouse: pointing opens it, a click keeps it open. Touch: tap. Keyboard: Enter or
// Space opens, Escape closes. The panel goes beside the sheet when there is room, otherwise above or below the
// equation it explains, and never on top of it.
(() => {
  const main = document.querySelector('main'), GAP = 8, EDGE = 10; let cur = null, pinned = false, timer = 0;
  const panelOf = t => document.getElementById('p-' + t.id), btn = t => t.querySelector('[role=button]');
  const hit = (t, s) => { for (const e of [...t.querySelectorAll('.hit'), ...panelOf(t).querySelectorAll('.hit')]) e.classList.remove('hit');
    if (s == null) return; t.querySelectorAll(`[data-s="${s}"]`).forEach(e => e.classList.add('hit')); const li = panelOf(t).querySelector(`li[data-s="${s}"]`); if (li) li.classList.add('hit') };
  function place(t, mayScroll) { const p = panelOf(t), vw = document.documentElement.clientWidth, vh = window.innerHeight, m = main.getBoundingClientRect(); let r = t.getBoundingClientRect();
    p.style.maxHeight = 'none'; p.style.left = p.style.top = '0';
    const side = vw - m.right - EDGE; let left, top, max;
    if (side >= 340) { p.style.width = Math.min(460, side) + 'px'; max = vh - 2 * EDGE; const h = Math.min(p.offsetHeight, max); left = m.right; top = Math.max(EDGE, Math.min(r.top, vh - EDGE - h)) }
    else { const w = Math.min(600, vw - 2 * EDGE); p.style.width = w + 'px'; left = Math.max(EDGE, Math.min(r.left, vw - EDGE - w)); const h = p.offsetHeight, below = () => vh - r.bottom - GAP - EDGE, above = () => r.top - GAP - EDGE;
      if (mayScroll && h > below() && h > above()) { window.scrollBy(0, r.top - EDGE); r = t.getBoundingClientRect() }
      if (h <= below() || below() >= above()) { max = below(); top = r.bottom + GAP } else { max = above(); top = r.top - GAP - Math.min(h, max) } }
    p.style.maxHeight = max + 'px'; const m2 = main.getBoundingClientRect(); p.style.left = left - m2.left + 'px'; p.style.top = top - m2.top + 'px' }
  function close(focus) { clearTimeout(timer); if (!cur) return; const t = cur; cur = null; pinned = false; hit(t); panelOf(t).hidden = true; t.classList.remove('on'); btn(t).setAttribute('aria-expanded', 'false'); if (focus) btn(t).focus({preventScroll: true}) }
  function open(t, pin, s) { clearTimeout(timer); if (cur !== t) { close(); cur = t; const p = panelOf(t); p.hidden = false; p.scrollTop = 0; t.classList.add('on'); btn(t).setAttribute('aria-expanded', 'true'); place(t, pin) } else if (pin && !pinned) place(t, true); pinned = pin || pinned; hit(t, s) }
  const later = (f, ms) => { clearTimeout(timer); timer = setTimeout(f, ms) };
  for (const t of document.querySelectorAll('.trig')) { const p = panelOf(t), symAt = e => { const x = e.target.closest('[data-s]'); return x ? x.dataset.s : null };
    t.addEventListener('click', e => { const s = symAt(e); if (cur === t && pinned && s == null) close(); else open(t, true, s) });
    btn(t).addEventListener('keydown', e => { if (e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); if (cur === t && pinned) return close(true); open(t, true); p.focus({preventScroll: true}) });
    for (const el of [t, p]) { el.addEventListener('pointerenter', e => { if (e.pointerType !== 'mouse') return; if (cur === t) clearTimeout(timer); else if (!pinned) later(() => open(t, false), 220) });
      el.addEventListener('pointerleave', e => { if (e.pointerType !== 'mouse' || pinned) return; later(() => close(), 350) }) }
    t.addEventListener('pointerover', e => { if (e.pointerType === 'mouse' && cur === t && !pinned) hit(t, symAt(e)) });
    p.querySelector('.x').addEventListener('click', () => close(true));
    p.addEventListener('click', () => { pinned = true; clearTimeout(timer) });
    p.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); const g = document.getElementById(b.dataset.go); close(); const r = g.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight * .6) window.scrollBy(0, r.top - 60); open(g, true); panelOf(g).focus({preventScroll: true}) })) }
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && cur) close(true) });
  document.addEventListener('pointerdown', e => { if (cur && !cur.contains(e.target) && !panelOf(cur).contains(e.target) && !e.target.closest('.trig')) close() });
  document.addEventListener('toggle', e => { if (cur && panelOf(cur).contains(e.target)) place(cur, false) }, true);
  window.addEventListener('resize', () => { if (cur) place(cur, false) });
})();
