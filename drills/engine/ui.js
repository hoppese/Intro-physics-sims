// drills/engine/ui.js: the page for any streak drill. Shows the levels, the streak dots, one question at a time, and the
// feedback; saves progress after every answer and reports levels mastered to Moodle (SCORM 1.2, through scorm.js).
import { connect } from './scorm.js';
import { h, mountQuestion, markAnswer, revealKey, showAnswered } from './question.js';
import { mountSprint } from './sprintui.js';
import { findAPI } from './scorm12.js';
import { weeklyConfig, weeklyStore, weeklyHooks, weeklyHeader } from './weekly.js';
import * as S from './streak.js';
import { tellParent } from './size.js';

const NEXT_DELAY = 1400; // ms a right answer stays on screen before the next question
const MAXRAW = S.MAX;

/** Practice pages can ask for some of a drill's levels, by id, in the address: forces/?levels=aim,net (a Bridge that comes
 *  before class 14 leaves out static friction). Medals of such a page are kept apart, since levels are saved by place. */
export function onlyLevels(drill, search = globalThis.location?.search || '') {
  const ids = (new URLSearchParams(search).get('levels') || '').split(',').filter(Boolean);
  const levels = drill.levels.filter((lv) => ids.includes(lv.id));
  return levels.length && levels.length < drill.levels.length ? { ...drill, id: `${drill.id}-${levels.map((l) => l.id).join('-')}`, levels } : drill;
}

/** The level a practice page opens on, counted from 1, in the address: forces/?level=4 (the page asks about that level). */
export function openLevel(drill, search = globalThis.location?.search || '') {
  const n = Math.round(+new URLSearchParams(search).get('level'));
  return n >= 1 && n <= drill.levels.length ? n - 1 : null;
}

// opts.lms: a store of the page's own in place of Moodle (core/embed.js: a round inside a Bridge, whose page saves
// it), and opts.onVideo: ask that page to show its video on the skill. With a store, this page never looks for Moodle's API and never touches localStorage.
// A "Weekly Sprint N" package (<html data-sprint-week=...>, weekly.js): the levels are practice and the activity's grade
// is the week's bronze, reported when the board says it was reached.
export function mountDrill(drill, opts = {}) {
  const wk = opts.lms ? null : weeklyConfig(document);
  const base = opts.lms || connect(wk ? 'sprint-' + wk.week : 'drill-' + drill.id, { what: 'drill', merge: S.mergeSaved, ...(wk ? {} : { grade: (s) => S.score(S.restore(s, drill), drill) }) });
  const lms = wk ? weeklyStore(base, wk, { api: base.inLMS ? findAPI(window) : null }) : base;
  // Ungraded practice: not opened from Moodle, not a streak inside a Bridge. No credit, so no lock either, and nothing on
  // the page speaks of credit (audit of 2026-12-22: "0% of the credit" inside a Bridge read as a grade).
  const free = !opts.lms && !wk && !lms.inLMS;
  if (free) drill = { ...onlyLevels(drill), open: true };
  // a Weekly Sprint's levels are practice, not graded: their marks are words (bronze is the week's medal there), and no credit is named
  if (wk) drill = { ...drill, medals: S.WORD_MEDALS };
  const quiet = free || !!wk;
  const st = S.restore(lms.load(), drill);
  if (free && openLevel(drill) !== null) st.cur = openLevel(drill);
  const $ = (s) => document.querySelector(s);
  document.title = drill.title;
  $('#title').textContent = drill.title;
  $('#lmsnote').textContent = lms.inLMS
    ? 'Your progress is saved in Moodle after every answer.'
    : free ? 'Practice: not graded. Every level is open; your medals are kept in this browser only.' : 'Your progress is saved in this browser only, and no grade is recorded.';
  if (free) for (const n of document.querySelectorAll('.top .note:not(#lmsnote)')) n.textContent = 'Each level gives medals for your best streak: 3 right in a row is bronze, 4 is silver, 5 is gold. A miss only starts the count again, and you keep any medal you have earned.';
  const head = wk ? weeklyHeader(document, wk, lms) : null;

  let q = null, phase = 'ask', input = null, view = null, timer = 0;

  // progress and score in one commit; a failed save shows the red bar with "Try saving again" (scorm.js)
  function save() {
    const sc = S.score(st, drill);
    lms.saveAndReport(st, sc.raw, sc.max, sc.done);
    paintHeader();
  }
  function paintHeader() {
    const sc = S.score(st, drill);
    $('#score').textContent = free ? `Medals: ${st.lv.filter((_, i) => S.medal(st, drill, i)).length} of ${st.lv.length} levels` : `${sc.raw}% of the credit`;
    $('#scorebar i').style.width = `${sc.raw}%`;
    paintLevels();
  }

  // required levels and extra credit (drill.required, core/rounds.js): the levels after R are under "Extra credit"
  const R = S.requiredOf(drill), N = drill.levels.length;
  // a level's number as the student sees it: an extra-credit activity (core/round.js part 'extra') plays levels 4 and 5
  // of its streak, so its first level is 4 (drill.levelOffset)
  const OFF = drill.levelOffset || 0, num = (i) => i + 1 + OFF;
  const levelList = (a, b) => (b - a === 1 ? `level ${num(a)}` : b - a === 2 ? `levels ${num(a)} and ${num(b - 1)}` : `levels ${num(a)} to ${num(b - 1)}`);
  /** "levels 4 and 5" for the extra levels earned (indices from R), or '' */
  const extraSaid = () => { const e = S.extraEarned(st, drill).map((x, k) => (x ? num(R + k) : 0)).filter(Boolean); return !e.length ? '' : e.length === 1 ? `level ${e[0]}` : `levels ${e.slice(0, -1).join(', ')} and ${e.at(-1)}`; };
  /** The line between the required levels and the extra credit. */
  function extraNote() {
    const sc = S.score(st, drill), earned = extraSaid();
    const head = sc.raw >= MAXRAW ? h('b', { class: 'lvdone' }, '✓ Streak complete: full points. ')
      : sc.done ? h('b', { class: 'lvdone' }, `✓ Streak done: every required level has a medal (${sc.raw}% of the points). `) : null;
    return h('div', { class: 'lvextra', role: 'note' }, head,
      h('span', {}, h('b', {}, 'Extra credit: '), `${levelList(R, N)} (optional). ${sc.done ? 'They are open' : `They open once level ${R} has a medal`}, and they never change the points of this streak.`),
      earned ? h('span', { class: 'lvearned' }, ` ✓ Extra credit earned: ${earned}.`) : null);
  }
  function elsewhereNote(x) {
    const ls = x.levels.length === 1 ? `Level ${x.levels[0]} is` : `Levels ${x.levels.join(' and ')} are`;
    return h('div', { class: 'lvextra', role: 'note' },
      h('span', {}, h('b', {}, 'Extra credit: '), `${ls} a separate activity: the lines above this streak say where.`));
  }
  function paintLevels() {
    const nav = $('#levels');
    const btns = drill.levels.map((lv, i) => {
      const L = S.level(st, i), open = S.isUnlocked(st, i, drill), cur = i === st.cur, md = S.medal(st, drill, i), extra = i >= R;
      const state = extra && L.mastered ? 'Extra credit earned' : md ? quiet ? md.name : `${md.name} (${Math.round(md.credit * 100)}%)` : S.helped(st, drill, i) ? `Done with help (${Math.round(drill.help.credit * 100)}%)` : open ? (cur ? 'Working on it' : extra ? 'Extra credit: open' : 'Open') : `Locked: ${wk ? 'get 3 in a row' : 'earn a medal'} on level ${num(i - 1)} first`;
      return h('button', { type: 'button', class: `lvbtn${cur ? ' cur' : ''}${S.helped(st, drill, i) ? ' helped' : ''}${md ? ' done medal-' + md.id : ''}${extra ? ' extra' : ''}`, disabled: !open, 'aria-current': cur ? 'step' : null,
        onclick: () => { if (i !== st.cur) { st.cur = i; lms.save(st); show(); } } },
        h('span', { class: 'lvn' }, String(num(i))), h('span', { class: 'lvt' }, h('b', {}, lv.title), h('small', {}, state)));
    });
    if (R < N) btns.splice(R, 0, extraNote());
    // inside a Bridge, a streak whose extra-credit levels are an activity of their own (core/round.js part 'bridge'):
    // say so under the levels, plainly (a link from inside the Bridge to another Moodle activity cannot be made reliably)
    if (drill.extraElsewhere) btns.push(elsewhereNote(drill.extraElsewhere));
    const had = [...nav.children].indexOf(document.activeElement);   // (the keyboard stays on the level just opened)
    nav.replaceChildren(...btns);
    if (had >= 0) nav.children[had]?.focus({ preventScroll: true });
  }

  function dots(i) {
    const need = S.needFor(drill.levels[i], drill), L = S.level(st, i), ms = S.medalsOf(drill), md = S.medal(st, drill, i), nx = S.nextMedal(st, drill, i);
    const row = h('div', { class: 'streak', role: 'img', 'aria-label': `Streak: ${Math.min(L.streak, need)} of ${need} right in a row. Best so far: ${L.best}.` });
    for (let k = 0; k < need; k++) { const at = ms.find((m) => m.streak === k + 1); row.append(h('i', { class: (k < L.streak ? 'on' : '') + (at ? ' at-' + at.id : ''), title: at ? `${at.name}: ${at.streak} in a row` : null })); }
    row.append(h('span', { class: 'streaktxt' }, `${Math.min(L.streak, need)} of ${need} in a row`, h('span', { class: 'best' }, ` · best so far ${L.best}`)));
    row.append(h('span', { class: 'badge' + (md ? ' medal-' + md.id : '') }, md ? `${md.name} earned` + (nx ? `: ${nx.streak} in a row for ${nx.name.toLowerCase()}` : ': extra tries are practice') : (S.helped(st, drill, i) ? 'Done with help. ' : '') + `${ms.map((m) => `${m.streak} in a row = ${m.name.toLowerCase()}`).join(', ')}`));
    return row;
  }

  function show() {
    clearTimeout(timer);
    const i = st.cur, lv = drill.levels[i];
    q = S.questionFor(drill, st, i, lms.learnerId);
    phase = 'ask';
    view = mountQuestion(q, lv, { onSubmit: () => { if (phase === 'ask') check(); else next(true); } });
    view.nextBtn.onclick = (e) => next(e?.detail === 0);   // (0: pressed with the keyboard or a screen reader)
    // a question dealt from another game's level (a mixed level, core/) names where it comes from and shows that level's intro
    const from = null;   // (which drill a mixed question came from means nothing to a student: 'FROM MOTION GRAPHS · WITH NUMBERS', 2026-12-27)
    $('#card').replaceChildren(...[
      h('h2', {}, h('span', { class: 'n' }, String(num(i))), lv.title),
      from, h('p', { class: 'intro', html: q.core?.intro ?? lv.intro }), dots(i), view.form].filter(Boolean));
    input = view.paint().input;
    paintHeader();
  }

  function check() {
    const i = st.cur, lv = drill.levels[i], fb = view.fb;
    const a = input.value();
    const res = lv.check(q, a);
    if (res.incomplete) { fb.className = 'fb'; fb.innerHTML = res.incomplete; return; }
    phase = 'done';
    input.lock();
    const rec = S.record(st, drill, i, res.right, q.key, q.subject);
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
        h('p', { class: 'win' }, h('b', {}, `${rec.streak} in a row: ${rec.medalNow.name.toLowerCase()}!`), (quiet ? ' It is yours to keep.' : ` That is ${Math.round(rec.medalNow.credit * 100)}% of this level's credit, and it is yours to keep.`) + (nx ? ` Keep the streak going for ${nx.name.toLowerCase()} (${nx.streak} in a row).` : '')));
      view.checkBtn.hidden = true; const btn = view.nextBtn; btn.hidden = false; btn.textContent = nx ? `Keep going for ${nx.name.toLowerCase()}` : 'Next question'; btn.focus({ preventScroll: true });
      if (i < R && R < N && rec.medalNow === S.medalsOf(drill)[0] && S.score(st, drill).done) fb.append(h('p', { class: 'win' }, h('b', {}, 'Streak done: every required level has a medal. '), 'Keep going for gold for full points.'));
      if (nextLevel != null) fb.append(h('p', {}, h('button', { type: 'button', class: 'btn', onclick: () => { st.cur = nextLevel; lms.save(st); show(); focusFirst(); } }, nextLevel >= R ? `Or try extra credit: level ${num(nextLevel)}` : `Or go on to level ${num(nextLevel)}`)));
    } else if (res.right) {
      fb.append(h('b', {}, 'Right. '), h('span', { html: res.reason || '' }));
      if (rec.masteredNow) {
        const last = i === drill.levels.length - 1 || S.allMastered(st);
        const full = R < N && i < R && S.score(st, drill).raw >= MAXRAW;
        fb.append(h('p', { class: 'win' }, h('b', {}, wk ? `${need} in a row: level ${num(i)} mastered!` : `${need} in a row: gold on level ${num(i)}!`),
          i >= R ? ` Extra credit earned: level ${num(i)}. It is saved with your streak.`
            : full ? ' Streak complete: full points. Levels after this one are extra credit, if you want more.'
              : last && S.allMastered(st) ? (wk ? ' You have mastered every level. You can keep practicing any level.' : ' You have gold on every level. You can keep practicing any level.') : quiet ? '' : ' Full credit for this level.'));
        // the next level without gold after this one; only when there is none, an earlier one
        const later = st.lv.findIndex((r, k) => k > i && !r[2]), nextLevel = S.allMastered(st) ? null : later >= 0 ? later : S.firstOpen(st);
        const btn = view.nextBtn;
        if (nextLevel != null && nextLevel !== i) {
          btn.textContent = nextLevel >= R ? `Try extra credit: level ${num(nextLevel)}` : `Go on to level ${num(nextLevel)}`;
          btn.onclick = () => { st.cur = nextLevel; lms.save(st); show(); focusFirst(); };
        } else btn.textContent = 'Keep practicing';
        btn.hidden = false; view.checkBtn.hidden = true; btn.focus({ preventScroll: true });
      } else {
        view.checkBtn.hidden = true; const btn = view.nextBtn; btn.hidden = false;
        const hadFocus = document.activeElement && document.activeElement !== document.body;
        // a right answer stays on screen until the student presses Next question, so there is time to look at the
        // picture and read the reason (Seth, 2026-12-15: "I get to choose"). Before, the next question came by itself
        // after NEXT_DELAY; a level can still ask for that with res.stay === false. The timed sprint moves on by itself.
        if (res.stay === false) timer = setTimeout(() => { next(); if (hadFocus) focusFirst(); }, NEXT_DELAY); else btn.focus({ preventScroll: true });
      }
    } else {
      fb.append(h('b', {}, 'Not this time: your streak starts again' + (S.medal(st, drill, i) ? (wk ? ' (you keep what you earned). ' : ' (you keep your medal). ') : '. ')), h('span', { html: res.reason || '' }));
      const key = revealKey(q, res); if (key) fb.append(key);
      if (rec.stuckNow) fb.append(stuckPanel(i, q));
      if (rec.helpNow) fb.append(helpPanel(i));
      view.checkBtn.hidden = true; const btn = view.nextBtn; btn.hidden = false; btn.focus({ preventScroll: true });
    }
    showAnswered(view);
  }
  // the stuck rule (engine/streak.js): once per level, after enough misses without a medal
  function stuckPanel(i, q) {
    const ex = drill.worked?.(i, q) || drill.levels[i].intro;
    return h('div', { class: 'stuck', role: 'note' },
      h('p', { class: 'stuckhead' }, h('b', {}, 'Stuck? Here is one worked through.'), ' Read it, then carry on: a miss never takes away a medal.'),
      h('div', { class: 'worked', html: ex }),
      h('p', { class: 'help' }, h('b', {}, 'Still not clicking? '), S.helpOf(drill) ? `After ${drill.help.after} misses without a medal, this level counts as done with help, and you can go on.` : drill.stuckHelp || 'Bring this streak to Seth or to the tutors: show them the question you are on. Bronze (3 in a row) already earns most of the credit.'));
  }
  // the help rule (engine/streak.js): the miss that makes a level done with help. What it earned, what to do next, and that
  // the medals are still there to win. The Weekly Sprint is promised only when one still to come has this skill: at
  // least half of the level's questions come from games that Sprint brings back.
  function helpPanel(i) {
    const H = drill.help, games = drill.gamesOf?.(i) || [];
    const names = H.sprint || {}, sprint = games.map((g) => names[g]).find((s) => s && 2 * games.filter((x) => names[x] === s).length >= games.length);
    const nx = i + 1 < drill.levels.length && !S.medal(st, drill, i + 1) ? i + 1 : null;
    return h('div', { class: 'stuck', role: 'note' },
      h('p', { class: 'stuckhead' }, h('b', {}, `This level now counts as done with help: you have ${S.shareWords(H.credit)} of its credit.`), ' Good next steps:'),
      h('ul', {},
        h('li', {}, ...(H.video ? ['Watch the video on this skill again: ', h('button', { type: 'button', class: 'aslink', onclick: () => opts.onVideo?.() }, H.video), '.']
          : ['Go over the Practice part of this Bridge again, with its videos and examples.'])),
        h('li', {}, 'See Seth or the tutors, and show them a question from this level.', ...(H.book ? [' ', h('a', { href: H.book, target: '_blank', rel: 'noopener' }, 'Book a time with Seth'), '.'] : [])),
        h('li', {}, 'Keep trying whenever you like: a medal replaces this credit with more, and it never goes down.'),
        sprint ? h('li', {}, `This skill comes back in ${sprint}, where you can earn extra-credit points.`) : null),
      nx != null ? h('p', { class: 'help' }, h('button', { type: 'button', class: 'btn', onclick: () => { st.cur = nx; lms.save(st); show(); focusFirst(); } }, `Go on to level ${num(nx)}`)) : null);
  }
  function focusFirst() { input?.focus?.(); }
  /** The next question. byKey: it was asked for with the keyboard, whose place (the button just pressed) is gone: it goes to
   *  the new question's words, which a screen reader then reads. (The arrow keys still go on to the picture: question.js.) */
  function next(byKey) {
    clearTimeout(timer); show();
    if (byKey !== true) return;
    const p = view.form.querySelector('.prompt'); if (!p) return;
    p.setAttribute('tabindex', '-1'); p.focus({ preventScroll: true });
  }

  show();
  if (!opts.lms) tellParent();   // in a frame of a Bridge: the frame takes the drill's height (a graded streak does this in core/embed.js)
  // (saved work that could not be read is not overwritten by a fresh start: the page says so, and the grade in Moodle
  // stays as it was until the next answer)
  if (lms.unreadable) paintHeader(); else save();
  // the weekly sprint (sprintui.js): a panel above the levels only in the drill of the week, opened from Moodle
  if (wk) {
    const hooks = weeklyHooks(lms, wk, st);
    const seen = hooks.seen;
    hooks.seen = (d, ev) => { seen(d, ev); head.paint(); };
    mountSprint({ drill, lms, st, levelsEl: $('#levels'), hide: [$('#levels'), $('#card')], weekly: hooks });
  } else if (!drill.noSprint) mountSprint({ drill, lms, st, levelsEl: $('#levels'), hide: [$('#levels'), $('#card')] });
}
