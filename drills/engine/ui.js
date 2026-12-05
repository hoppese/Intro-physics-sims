// drills/engine/ui.js: the page for any streak drill. Shows the levels, the streak dots, one question at a time, and the
// feedback; saves progress after every answer and reports levels mastered to Moodle (SCORM 1.2).
import { connect } from './scorm.js';
import { makeScene } from './scene.js';
import { mountArrows } from './arrow.js';
import { mountRays } from './ray.js';
import * as S from './streak.js';

const NEXT_DELAY = 1400; // ms a right answer stays on screen before the next question

export function mountDrill(drill) {
  const lms = connect('drill-' + drill.id);
  const st = S.restore(lms.load(), drill);
  const $ = (s) => document.querySelector(s);
  const h = (tag, attrs = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) { if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'html') e.innerHTML = v; else if (v != null && v !== false) e.setAttribute(k, v === true ? '' : v); }
    for (const k of kids.flat()) if (k != null && k !== false) e.append(k instanceof Node ? k : document.createTextNode(String(k)));
    return e;
  };

  document.title = drill.title;
  $('#title').textContent = drill.title;
  $('#lmsnote').textContent = lms.inLMS
    ? 'Your progress is saved in Moodle after every answer.'
    : 'Not opened from Moodle: your progress is saved in this browser only, and no grade is recorded.';

  let q = null, phase = 'ask', input = null, timer = 0;

  function save() {
    lms.save(st);
    const sc = S.score(st, drill);
    lms.report(sc.raw, sc.max, sc.done);
    paintHeader();
  }
  function paintHeader() {
    const sc = S.score(st, drill);
    $('#score').textContent = `${sc.raw}% of the credit`;
    $('#scorebar i').style.width = `${sc.raw}%`;
    paintLevels();
  }

  function paintLevels() {
    const nav = $('#levels');
    nav.replaceChildren(...drill.levels.map((lv, i) => {
      const L = S.level(st, i), open = S.isUnlocked(st, i, drill), cur = i === st.cur, md = S.medal(st, drill, i);
      const state = md ? `${md.name} (${Math.round(md.credit * 100)}%)` : open ? (cur ? 'Working on it' : 'Open') : `Locked: earn a medal on level ${i} first`;
      return h('button', { type: 'button', class: `lvbtn${cur ? ' cur' : ''}${md ? ' done medal-' + md.id : ''}`, disabled: !open, 'aria-current': cur ? 'step' : null,
        onclick: () => { if (i !== st.cur) { st.cur = i; lms.save(st); show(); } } },
        h('span', { class: 'lvn' }, String(i + 1)), h('span', { class: 'lvt' }, h('b', {}, lv.title), h('small', {}, state)));
    }));
  }

  function dots(i) {
    const need = S.needFor(drill.levels[i], drill), L = S.level(st, i), ms = S.medalsOf(drill), md = S.medal(st, drill, i), nx = S.nextMedal(st, drill, i);
    const row = h('div', { class: 'streak', role: 'img', 'aria-label': `Streak: ${Math.min(L.streak, need)} of ${need} right in a row. Best so far: ${L.best}.` });
    for (let k = 0; k < need; k++) { const at = ms.find((m) => m.streak === k + 1); row.append(h('i', { class: (k < L.streak ? 'on' : '') + (at ? ' at-' + at.id : ''), title: at ? `${at.name}: ${at.streak} in a row` : null })); }
    row.append(h('span', { class: 'streaktxt' }, `${Math.min(L.streak, need)} of ${need} in a row`, h('span', { class: 'best' }, ` · best so far ${L.best}`)));
    row.append(h('span', { class: 'badge' + (md ? ' medal-' + md.id : '') }, md ? `${md.name} earned` + (nx ? `: ${nx.streak} in a row for ${nx.name.toLowerCase()}` : ': extra tries are practice') : `${ms.map((m) => `${m.streak} in a row = ${m.name.toLowerCase()}`).join(', ')}`));
    return row;
  }

  function show() {
    clearTimeout(timer);
    const i = st.cur, lv = drill.levels[i];
    q = S.questionFor(drill, st, i, lms.learnerId);
    phase = 'ask';
    const card = $('#card');
    const form = h('form', { class: 'qform', novalidate: true, onsubmit: (e) => { e.preventDefault(); if (phase === 'ask') check(); else next(); } });
    const fb = h('div', { class: 'fb', id: 'fb', 'aria-live': 'polite' });
    const live = h('p', { class: 'sr', 'aria-live': 'polite' });
    form.append(h('p', { class: 'prompt', html: q.prompt }));
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'pic'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', q.alt || 'The picture for this question');
    const fig = h('figure', { class: 'fig' }, svg);
    const side = h('div', { class: 'side' }, h('div', { class: 'answer', id: 'answer' }), h('div', { class: 'actions' },
      h('button', { type: 'submit', class: 'btn primary', id: 'check' }, 'Check'),
      h('button', { type: 'button', class: 'btn', id: 'next', hidden: true }, 'Next question')), fb, live);
    form.append(h('div', { class: 'qbody' + (q.scene ? '' : ' nofig') }, q.scene ? fig : null, side));
    form.querySelector('#next').onclick = next;
    card.replaceChildren(
      h('h2', {}, h('span', { class: 'n' }, String(i + 1)), lv.title),
      h('p', { class: 'intro', html: lv.intro }), dots(i), form);

    const scene = q.scene ? makeScene(svg, q.view) : null; // a question may have no picture
    scene?.draw(q.scene);
    const ans = form.querySelector('#answer');
    if (q.input.type === 'arrows') {
      // q.input.zero (optional): a toggle button for "the answer is zero"; pressing it removes any arrow, drawing an arrow
      // releases it, and nothing counts as zero unless it is pressed. q.input.exclusive: one arrow among the slots.
      let zero = null;
      const arrows = mountArrows(scene, q.input.slots, { live, exclusive: q.input.exclusive, onSubmit: () => form.requestSubmit(),
        onChange: () => { if (zero?.on && Object.values(arrows.value()).some(Boolean)) zero.set(false); },
        describe: (s, v) => (v ? `${s.aria || 'Arrow'} drawn.` : `${s.aria || 'Arrow'} removed.`) });
      input = arrows;
      fig.classList.add('drawable');
      ans.append(h('p', { class: 'hint' }, q.input.hint || (q.input.slots.length > 1
        ? 'Drag from the dot along one axis, then along the other, to draw each arrow. Drag an arrow\'s tip to change it.'
        : 'Drag from the dot to draw the arrow. Drag again to change it.')),
      h('p', { class: 'hint small' }, 'Keyboard: Tab to the dot, then use the arrow keys (Shift for bigger steps); Enter checks.'));
      if (q.input.zero) {
        const btn = h('button', { type: 'button', class: 'btn zero', 'aria-pressed': 'false' }, q.input.zero);
        const note = h('p', { class: 'hint small zeronote' });
        zero = { on: false, set(on) {
          zero.on = on; btn.setAttribute('aria-pressed', String(on)); btn.classList.toggle('on', on);
          note.textContent = on ? 'Your answer: zero. Draw an arrow instead if you change your mind.' : '';
          if (on) arrows.clear();
          live.textContent = on ? 'Answer set to zero.' : '';
        } };
        btn.addEventListener('click', () => zero.set(!zero.on));
        ans.append(h('div', { class: 'zerobox' }, h('span', { class: 'hint small' }, 'Or, if there is no arrow to draw:'), btn), note);
        input = { ...arrows, value: () => ({ ...arrows.value(), zero: zero.on }), lock() { arrows.lock(); btn.disabled = true; } };
      }
    } else if (q.input.type === 'rays') {
      // light rays drawn from dots (engine/ray.js); q.input.marker adds a marker for "where is the image?", and the
      // level's extras(q, answer) draws helper shapes (dashed back-extensions) as the student draws
      input = mountRays(scene, q.input.slots, { view: q.view, live, marker: q.input.marker, onSubmit: () => form.requestSubmit(),
        extras: lv.extras ? (a) => lv.extras(q, a) : null });
      fig.classList.add('drawable');
      ans.append(h('p', { class: 'hint' }, q.input.hint || 'Drag from the dot: the ray follows your finger. Drag again to change it.'),
        h('p', { class: 'hint small' }, 'Keyboard: Tab to the dot, press an arrow key, then Left and Right turn the ray (Shift for 10°); Enter checks.'));
    } else if (q.input.type === 'choice') {
      const fs = h('fieldset', { class: 'choices' + (q.input.tiles ? ' tiles' : '') }, h('legend', { class: 'sr' }, 'Choose one'));
      q.input.options.forEach((o, k) => fs.append(h('label', { class: 'opt' }, h('input', { type: 'radio', name: 'pick', value: k }), h('span', { html: o }))));
      ans.append(fs);
      input = { value: () => { const r = fs.querySelector('input:checked'); return r ? +r.value : null; }, lock() { fs.querySelectorAll('input').forEach((x) => { x.disabled = true; }); }, focus() { fs.querySelector('input')?.focus(); } };
    } else if (q.input.type === 'numbers') {
      const box = h('div', { class: 'nums' });
      for (const f of q.input.fields) {
        box.append(h('label', { class: 'num' }, h('span', { class: 'nl', html: f.label }),
          h('input', { type: 'text', name: f.id, autocomplete: 'off', spellcheck: 'false', autocapitalize: 'off', size: 8, 'aria-label': f.aria || (f.id === 'x' ? 'x-component' : 'y-component') }),
          h('span', { class: 'nu' }, f.unit)));
      }
      ans.append(box, h('p', { class: 'hint small' }, q.input.hint || 'Type - for a minus sign.'));
      input = { value: () => Object.fromEntries(q.input.fields.map((f) => [f.id, box.querySelector(`input[name="${f.id}"]`).value])),
        lock() { box.querySelectorAll('input').forEach((x) => { x.readOnly = true; }); }, focus() { box.querySelector('input')?.focus(); } };
    }
    input.scene = scene;
    paintHeader();
  }

  function check() {
    const i = st.cur, lv = drill.levels[i], fb = $('#fb');
    const a = input.value();
    const res = lv.check(q, a);
    if (res.incomplete) { fb.className = 'fb'; fb.textContent = res.incomplete; return; }
    phase = 'done';
    input.lock();
    const rec = S.record(st, drill, i, res.right, q.key);
    save();
    // mark the picked option / typed boxes
    if (q.input.type === 'choice') {
      const labels = document.querySelectorAll('.choices .opt');
      labels[q.answer]?.classList.add('right');
      if (!res.right && a != null) labels[a]?.classList.add('wrong');
    } else if (q.input.type === 'numbers') {
      document.querySelectorAll('.nums input').forEach((x) => x.classList.add(res.right ? 'right' : 'wrong'));
    }
    if (!res.right && res.reveal && input.scene) input.scene.draw(res.reveal, 'reveal');
    if (res.after && input.scene) input.scene.draw(res.after, 'reveal'); // shown after any answer, e.g. a dashed back-extension
    const streakRow = document.querySelector('.streak');
    streakRow.replaceWith(dots(i));
    fb.className = 'fb ' + (res.right ? 'good' : 'bad');
    fb.replaceChildren();
    const need = S.needFor(lv, drill);
    if (res.right && rec.medalNow && !rec.masteredNow) {
      const nx = S.nextMedal(st, drill, i), nextLevel = i + 1 < drill.levels.length && !S.medal(st, drill, i + 1) ? i + 1 : null;
      fb.append(h('b', {}, 'Right. '), h('span', { html: res.reason || '' }),
        h('p', { class: 'win' }, h('b', {}, `${rec.streak} in a row: ${rec.medalNow.name.toLowerCase()}!`), ` That is ${Math.round(rec.medalNow.credit * 100)}% of this level's credit, and it is yours to keep.` + (nx ? ` Keep the streak going for ${nx.name.toLowerCase()} (${nx.streak} in a row).` : '')));
      $('#check').hidden = true; const btn = $('#next'); btn.hidden = false; btn.textContent = nx ? `Keep going for ${nx.name.toLowerCase()}` : 'Next question'; btn.focus();
      if (nextLevel != null) fb.append(h('p', {}, h('button', { type: 'button', class: 'btn', onclick: () => { st.cur = nextLevel; lms.save(st); show(); focusFirst(); } }, `Or go on to level ${nextLevel + 1}`)));
    } else if (res.right) {
      fb.append(h('b', {}, 'Right. '), h('span', { html: res.reason || '' }));
      if (rec.masteredNow) {
        const last = i === drill.levels.length - 1 || S.allMastered(st);
        fb.append(h('p', { class: 'win' }, h('b', {}, `${need} in a row: gold on level ${i + 1}!`),
          last && S.allMastered(st) ? ' You have gold on every level. Your credit is saved; you can keep practicing any level.' : ' Full credit for this level.'));
        const nextLevel = S.allMastered(st) ? null : S.firstOpen(st);
        const btn = $('#next');
        if (nextLevel != null && nextLevel !== i) {
          btn.textContent = `Go on to level ${nextLevel + 1}`;
          btn.onclick = () => { st.cur = nextLevel; lms.save(st); show(); focusFirst(); };
        } else btn.textContent = 'Keep practicing';
        btn.hidden = false; $('#check').hidden = true; btn.focus();
      } else {
        $('#check').hidden = true; const btn = $('#next'); btn.hidden = false;
        const hadFocus = document.activeElement && document.activeElement !== document.body;
        timer = setTimeout(() => { next(); if (hadFocus) focusFirst(); }, NEXT_DELAY);
      }
    } else {
      fb.append(h('b', {}, 'Not this time: your streak starts again' + (S.medal(st, drill, i) ? ' (you keep your medal). ' : '. ')), h('span', { html: res.reason || '' }));
      if (res.reveal) fb.append(h('p', { class: 'key' }, h('i', { class: 'sw ans' }), ' the right answer', q.input.type === 'arrows' || q.input.type === 'rays' ? [h('i', { class: 'sw me' }), ' your answer'] : null));
      $('#check').hidden = true; const btn = $('#next'); btn.hidden = false; btn.focus();
    }
  }
  function focusFirst() { input?.focus?.(); }
  function next() { clearTimeout(timer); show(); }

  show();
  save();
}
