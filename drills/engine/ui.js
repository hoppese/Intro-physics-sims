// drills/engine/ui.js: the page for any streak drill. Shows the levels, the streak dots, one question at a time, and the
// feedback; saves progress after every answer and reports levels mastered to Moodle (SCORM 1.2, through scorm.js).
import { connect } from './scorm.js';
import { h, mountQuestion, markAnswer, revealKey } from './question.js';
import { mountSprint } from './sprintui.js';
import * as S from './streak.js';

const NEXT_DELAY = 1400; // ms a right answer stays on screen before the next question

export function mountDrill(drill) {
  const lms = connect('drill-' + drill.id, { what: 'drill' });
  const st = S.restore(lms.load(), drill);
  const $ = (s) => document.querySelector(s);
  document.title = drill.title;
  $('#title').textContent = drill.title;
  $('#lmsnote').textContent = lms.inLMS
    ? 'Your progress is saved in Moodle after every answer.'
    : 'Not opened from Moodle: your progress is saved in this browser only, and no grade is recorded.';

  let q = null, phase = 'ask', input = null, view = null, timer = 0;

  // progress and score in one commit; a failed save shows the red bar with "Try saving again" (scorm.js)
  function save() {
    const sc = S.score(st, drill);
    lms.saveAndReport(st, sc.raw, sc.max, sc.done);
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
    view = mountQuestion(q, lv, { onSubmit: () => { if (phase === 'ask') check(); else next(); } });
    view.nextBtn.onclick = next;
    $('#card').replaceChildren(
      h('h2', {}, h('span', { class: 'n' }, String(i + 1)), lv.title),
      h('p', { class: 'intro', html: lv.intro }), dots(i), view.form);
    input = view.paint().input;
    paintHeader();
  }

  function check() {
    const i = st.cur, lv = drill.levels[i], fb = view.fb;
    const a = input.value();
    const res = lv.check(q, a);
    if (res.incomplete) { fb.className = 'fb'; fb.textContent = res.incomplete; return; }
    phase = 'done';
    input.lock();
    const rec = S.record(st, drill, i, res.right, q.key);
    save();
    markAnswer(view, q, res, a); // the picked option / typed boxes, and the right answer on the picture
    const streakRow = $('#card').querySelector('.streak');
    streakRow.replaceWith(dots(i));
    fb.className = 'fb ' + (res.right ? 'good' : 'bad');
    fb.replaceChildren();
    const need = S.needFor(lv, drill);
    if (res.right && rec.medalNow && !rec.masteredNow) {
      const nx = S.nextMedal(st, drill, i), nextLevel = i + 1 < drill.levels.length && !S.medal(st, drill, i + 1) ? i + 1 : null;
      fb.append(h('b', {}, 'Right. '), h('span', { html: res.reason || '' }),
        h('p', { class: 'win' }, h('b', {}, `${rec.streak} in a row: ${rec.medalNow.name.toLowerCase()}!`), ` That is ${Math.round(rec.medalNow.credit * 100)}% of this level's credit, and it is yours to keep.` + (nx ? ` Keep the streak going for ${nx.name.toLowerCase()} (${nx.streak} in a row).` : '')));
      view.checkBtn.hidden = true; const btn = view.nextBtn; btn.hidden = false; btn.textContent = nx ? `Keep going for ${nx.name.toLowerCase()}` : 'Next question'; btn.focus();
      if (nextLevel != null) fb.append(h('p', {}, h('button', { type: 'button', class: 'btn', onclick: () => { st.cur = nextLevel; lms.save(st); show(); focusFirst(); } }, `Or go on to level ${nextLevel + 1}`)));
    } else if (res.right) {
      fb.append(h('b', {}, 'Right. '), h('span', { html: res.reason || '' }));
      if (rec.masteredNow) {
        const last = i === drill.levels.length - 1 || S.allMastered(st);
        fb.append(h('p', { class: 'win' }, h('b', {}, `${need} in a row: gold on level ${i + 1}!`),
          last && S.allMastered(st) ? ' You have gold on every level. Your credit is saved; you can keep practicing any level.' : ' Full credit for this level.'));
        const nextLevel = S.allMastered(st) ? null : S.firstOpen(st);
        const btn = view.nextBtn;
        if (nextLevel != null && nextLevel !== i) {
          btn.textContent = `Go on to level ${nextLevel + 1}`;
          btn.onclick = () => { st.cur = nextLevel; lms.save(st); show(); focusFirst(); };
        } else btn.textContent = 'Keep practicing';
        btn.hidden = false; view.checkBtn.hidden = true; btn.focus();
      } else {
        view.checkBtn.hidden = true; const btn = view.nextBtn; btn.hidden = false;
        const hadFocus = document.activeElement && document.activeElement !== document.body;
        // a right answer stays on screen until the student presses Next question, so there is time to look at the
        // picture and read the reason (Seth, 2026-12-15: "I get to choose"). Before, the next question came by itself
        // after NEXT_DELAY; a level can still ask for that with res.stay === false. The timed sprint moves on by itself.
        if (res.stay === false) timer = setTimeout(() => { next(); if (hadFocus) focusFirst(); }, NEXT_DELAY); else btn.focus();
      }
    } else {
      fb.append(h('b', {}, 'Not this time: your streak starts again' + (S.medal(st, drill, i) ? ' (you keep your medal). ' : '. ')), h('span', { html: res.reason || '' }));
      const key = revealKey(q, res); if (key) fb.append(key);
      view.checkBtn.hidden = true; const btn = view.nextBtn; btn.hidden = false; btn.focus();
    }
  }
  function focusFirst() { input?.focus?.(); }
  function next() { clearTimeout(timer); show(); }

  show();
  // (saved work that could not be read is not overwritten by a fresh start: the page says so, and the grade in Moodle
  // stays as it was until the next answer)
  if (lms.unreadable) paintHeader(); else save();
  // the weekly sprint (sprintui.js): a panel above the levels only in the drill of the week, opened from Moodle
  mountSprint({ drill, lms, st, levelsEl: $('#levels'), hide: [$('#levels'), $('#card')] });
}
