// drills/engine/sprintui.js: the Weekly Sprint on the drill page (the panel above the levels, the sprint itself, the
// result). The rules are in sprint.js, the board's API in board.js; questions are shown and checked by question.js,
// exactly as in the ordinary drill. A sprint never changes the drill's progress, medals or Moodle grade: the only
// thing it saves is the player token the board gives (st.bd), and saving that resends the same score.
//
// The panel appears only when the drill was opened from Moodle (or, on this computer only, with ?sprint=dev) AND the
// board says this drill is this week's sprint (open Monday to Friday 5 p.m.: it counts) or was a Weekly Sprint
// (after the Friday close, or an earlier week: PRACTICE ONLY, nothing is sent). If the board cannot be reached or the
// drill never was a sprint, nothing at all is added to the page.
//
// A link token from the grade page (?link= in the address, or the shell's init message `boardLink`; board.js) is sent
// with join, so the badges reach the student's My grade page. Without one the sprint is anonymous.
//
// SKILL BADGES (board/src/skills.js): when the drill is one of its course's skill badges, the board's /api/now answer
// also carries `skill`, a standing event that is always open ("skill-vecmag"). When no Weekly Sprint of this drill is
// counting now, the panel offers that instead: the same timed run, the same join / start / finish calls, recorded
// against the skill event. A linked student who reaches the standard earns the badge (1 point, once); no nickname, no
// board. Opened outside Moodle with a ?link= from My grade, the panel shows too (the run is then the student's own).
//
// TIME. The board says how long each sprint is, and for a student to whom the instructor gave extended time (the board's
// instructor page) it says a longer one, in join and start: the page only shows it, and shows no other mark of it.
// "Practice without a clock" (every panel) is the same mix of questions with no time limit; nothing is sent.
//
// WEEKLY PACKAGE (weekly.js, `weekly` below: a "Weekly Sprint N" activity in Moodle): the first join may use the player
// token kept for the next week's activity, each join and finish answer of THIS week goes to weekly.seen (bronze to
// Moodle, the claim code into the record), and when the board does not have this game as this week's sprint the page
// says so instead of showing nothing.
import { h, mountQuestion, markAnswer, revealKey, showAnswered } from './question.js';
import { boardClient, isLocal, linkFromUrl, listenForLink } from './board.js';
import { makeSprint, lengthWords, clockText, ANNOUNCE, closeWords, goalWords } from './sprint.js';
import { boardToken } from './streak.js';

const RIGHT_DELAY = 600; // ms a right answer stays on screen before the next question
const TICK = 200;        // ms between clock checks
const REPAINT = 60000;   // ms between updates of "Closes Friday 5 p.m. (… left)"

/** Words for the top runs: [9, 8] -> "The top two are at 9 and 8." */
export function topLine(runs) {
  if (!runs.length) return '';
  if (runs.length === 1) return `The leader is at ${runs[0]}.`;
  const words = ['', '', 'two', 'three'];
  const list = runs.length === 2 ? `${runs[0]} and ${runs[1]}` : `${runs.slice(0, -1).join(', ')} and ${runs[runs.length - 1]}`;
  return `The top ${words[runs.length]} are at ${list}.`;
}

const MEDAL = { gold: 'gold', silver: 'silver' };

/** 1 -> "1st", 2 -> "2nd", 11 -> "11th", 23 -> "23rd" */
export function ordinal(n) {
  const t = n % 100, e = n % 10;
  return n + (t >= 11 && t <= 13 ? 'th' : e === 1 ? 'st' : e === 2 ? 'nd' : e === 3 ? 'rd' : 'th');
}

export function mountSprint({ drill, lms, st, levelsEl, hide = [], loc = globalThis.location, client = null, win = globalThis.window, weekly = null }) {
  let dev = false;
  try { dev = isLocal(loc) && new URLSearchParams(loc.search).get('sprint') === 'dev'; } catch { dev = false; }
  let urlLink = '';
  try { urlLink = linkFromUrl(loc); } catch { urlLink = ''; }
  if (!lms.inLMS && !dev && !urlLink) return null;
  const board = client || boardClient();
  const S = { event: null, practice: false, skill: false, me: null, panel: null, pending: null, link: urlLink };
  // a link that arrives later from the shell: join again with it (the board hands back the linked player)
  listenForLink((t) => { S.link = t; if (S.event && !S.practice && S.me) join(boardToken(st.bd)).then(() => S.panel?.paint()); }, { win });

  // ask the board about this drill; show the panel if it is (or was) a Weekly Sprint
  async function load() {
    const r = await board.now(drill.id);
    const d = r.ok && r.data;
    const sk = d && d.skill;
    const skillOk = !!(sk && typeof sk.id === 'string' && sk.drill === drill.id && Number.isInteger(sk.threshold) && sk.threshold > 0);
    let ev = d && d.event;
    S.skill = false;
    if (weekly && !(d && d.open === true && ev && ev.drill === drill.id && weekly.mine(ev))) { notThisWeek(r); return; }
    if (skillOk && d.open !== true) { ev = sk; S.skill = true; } // a skill badge counts any day; a week's practice does not
    else {
      if (!ev || typeof ev.id !== 'string' || ev.drill !== drill.id) return; // never this drill's sprint, or no board
      if (d.open !== true && d.practice !== true) return;
    }
    S.event = { ...ev, seconds: Number.isFinite(ev.seconds) && ev.seconds > 0 ? ev.seconds : 180, threshold: Number.isInteger(ev.threshold) && ev.threshold > 0 ? ev.threshold : null };
    S.practice = !S.skill && d.open !== true;
    const token = boardToken(st.bd) || (weekly ? weekly.token() : '');
    if (weekly && weekly.link && !S.practice && !S.link) S.link = await weekly.link().catch(() => '');
    if (!S.practice && (token || S.link)) await join(token); // a returning or linked player: nickname and best this week
    S.panel = entryPanel();
    levelsEl.before(S.panel.el);
  }
  // a weekly package whose game is not this week's sprint on the board (or the board cannot be reached): a short note
  // where the panel would be, with a way to ask again
  function notThisWeek(r) {
    const again = h('button', { type: 'button', class: 'btn', onclick: () => { el.remove(); load().catch(() => {}); } }, 'Check again');
    const el = h('section', { class: 'sp-entry practice', 'aria-label': 'Weekly Sprint' },
      h('p', { class: 'sp-title' }, h('b', {}, 'Weekly Sprint')),
      h('p', {}, r && r.ok ? 'The Sprint board does not have this game as this week\'s Sprint right now, so nothing would count. Try again later, or tell Seth.'
        : `The Sprint board could not be reached (${r && r.why ? r.why : 'no answer'}). Check your connection, then try again.`),
      h('div', { class: 'sp-actions' }, again));
    levelsEl.before(el);
  }
  load().catch(() => { /* never into the page */ });
  /** The board said this sprint is over or not this drill's (410 / 404): take the panel away and ask again. */
  const gone = (r) => r && (r.status === 410 || r.status === 404);
  async function reload() {
    S.panel?.stop(); S.panel?.el.remove(); S.panel = null; S.event = null; S.me = null; S.pending = null;
    await load().catch(() => {});
  }

  // ---------------------------------------------------------------- the player
  function keepToken(t) {
    if (!t || boardToken({ t }) !== t || boardToken(st.bd) === t) return;
    st.bd = { t };
    // saved with the progress (the same score goes again); never over saved work that could not be read
    if (!lms.unreadable) lms.save(st);
  }
  async function join(token) {
    const r = await board.join(S.event.id, token || undefined, S.link || undefined);
    if (!r.ok) return r;
    const d = r.data;
    if (typeof d.token !== 'string' || typeof d.nick !== 'string') return { ok: false, why: 'The board sent an answer that could not be read.' };
    keepToken(d.token);
    if (d.linked) S.link = '';            // linked: the kept token is the student's own from now on
    weekly?.seen(d, S.event);
    S.me = {
      token: d.token, nick: d.nick, avatar: d.avatar || null, code: typeof d.code === 'string' ? d.code : '', best: Number.isFinite(d.best) ? d.best : 0, runs: Number.isFinite(d.runs) ? d.runs : 0,
      bronze: d.bronze === true, linked: d.linked === true, earned: d.earned === true,
      seconds: Number.isFinite(d.seconds) && d.seconds > 0 ? d.seconds : 0,
    };
    return r;
  }

  // a player's picture, from the board (a gray figure when they have no avatar yet); the name is always beside it
  function face(t) {
    const a = t.avatar, key = a && typeof a === 'object' ? [a.h, a.b, a.l, a.s, [a.c, a.cb, a.cl].join('-')].map((x) => encodeURIComponent(String(x))).join('.') : 'none';
    const img = h('img', { class: 'sp-face', alt: '', width: '44', height: '44', src: `${board.base}/avatar/pic/${key}.svg` });
    img.addEventListener?.('error', () => { img.remove?.(); });
    return img;
  }

  /** This player's sprint length: the board's own word for them (extended time), else the event's. */
  const mySeconds = () => (S.me && S.me.seconds) || S.event.seconds;
  /** The panel's second button: the same questions with no clock, any time, nothing sent. */
  const noClock = () => h('button', { type: 'button', class: 'btn', onclick: () => runSprint(null, Infinity) }, 'Practice without a clock');

  // ---------------------------------------------------------------- the panel above the levels
  function entryPanel() {
    if (S.skill) return skillPanel();
    const ev = S.event;
    const closes = h('span', { class: 'sp-closes' }), len = h('span', {});
    const bestTxt = h('p', { class: 'sp-best' });
    const nickRow = h('div', { class: 'sp-nick' });
    const goal = h('p', { class: 'sp-bronze' });
    const start = h('button', { type: 'button', class: 'btn primary', onclick: doStart }, S.practice ? 'Practice' : 'Start');
    const msg = h('p', { class: 'sp-msg', 'aria-live': 'polite' });
    const el = h('section', { class: 'sp-entry' + (S.practice ? ' practice' : ''), 'aria-label': 'Weekly Sprint' },
      h('p', { class: 'sp-title' }, h('b', {}, 'Weekly Sprint'), S.practice ? ' Practice only. ' : [' ', len, ', longest run of right answers. '], closes),
      S.practice ? null : nickRow,
      S.practice ? null : bestTxt,
      goal,
      h('div', { class: 'sp-actions' }, start, noClock(), h('a', { href: board.base + '/', target: '_blank', rel: 'noopener' }, 'See the board')),
      h('p', { class: 'sp-small' }, S.practice
        ? 'This sprint is closed, so nothing is sent. The Weekly Sprint is open Monday to Friday 5 p.m.'
        : 'Questions come from every level. A sprint can earn points, never lose any.'),
      msg);
    function paint() {
      len.textContent = lengthWords(mySeconds());
      closes.textContent = S.practice ? 'Closed Friday 5 p.m.' : closeWords(ev.closes) + '.';
      if (S.practice) {
        goal.textContent = ev.threshold ? `This week's bronze goal was ${goalWords(ev.threshold)}.` : '';
        goal.hidden = !ev.threshold;
        return;
      }
      bestTxt.textContent = S.me && S.me.runs > 0 ? `Your best this week: ${S.me.best}.` : 'Your best this week: no finished sprint yet.';
      if (S.me) nickRow.replaceChildren(...[face(S.me), h('span', {}, S.me.avatar ? 'On the board you are the ' : 'On the board you are ', h('b', { class: 'sp-nickname' }, S.me.nick),
        S.me.avatar ? '.' : S.me.linked ? ' until the class has chosen avatars.' : ', because this page does not know who you are. Open the sprint from Moodle to play as your avatar.',
        S.me.linked ? h('span', { class: 'sp-small' }, ' Linked to My grade.') : null)]);
      else nickRow.replaceChildren('You play as the avatar you chose in class. No names are shown.');
      goal.hidden = !ev.threshold;
      const has = !!(S.me && S.me.bronze) || !!weekly?.hasBronze?.();
      goal.classList.toggle('got', has);
      goal.textContent = !ev.threshold ? '' : has ? 'Bronze earned this week (1 point).' : `Bronze: ${goalWords(ev.threshold)} in one sprint earns 1 point.`;
    }
    async function doStart() {
      start.disabled = true; msg.textContent = S.practice ? '' : 'Starting…';
      const r = S.practice ? (runSprint(null, ev.seconds), { ok: true }) : await startSprint();
      start.disabled = false;
      if (gone(r)) { reload(); return; }
      msg.textContent = r.ok ? '' : `The sprint could not start: ${r.why}`;
    }
    const iv = setInterval(paint, REPAINT);
    paint();
    return { el, paint, start, msg, stop: () => clearInterval(iv) };
  }

  // the panel for a skill badge: the standard, the student's best, whether the badge is theirs; no nickname, no board
  function skillPanel() {
    const ev = S.event;
    const std = () => (mySeconds() === ev.seconds && typeof ev.standard === 'string' && ev.standard ? ev.standard : `${ev.threshold} in a row in ${lengthWords(mySeconds())}`);
    const len = h('span', {});
    const bestTxt = h('p', { class: 'sp-best' });
    const who = h('p', { class: 'sp-nick' });
    const goal = h('p', { class: 'sp-bronze' });
    const start = h('button', { type: 'button', class: 'btn primary', onclick: doStart }, 'Start');
    const msg = h('p', { class: 'sp-msg', 'aria-live': 'polite' });
    const el = h('section', { class: 'sp-entry', 'aria-label': 'Skill badge' },
      h('p', { class: 'sp-title' }, h('b', {}, 'Skill badge'), ' ', len, ', longest run of right answers. Any day of the term.'),
      goal, bestTxt, who,
      h('div', { class: 'sp-actions' }, start, noClock()),
      h('p', { class: 'sp-small' }, 'Questions come from every level. A run can earn the badge, never lose anything.'),
      msg);
    function paint() {
      len.textContent = lengthWords(mySeconds());
      const got = !!(S.me && S.me.earned);
      goal.classList.toggle('got', got);
      goal.textContent = got ? `Badge earned (${std()}). More runs only raise your best.` : `Reach ${std()} in one run to earn this badge: 1 point of extra credit.`;
      bestTxt.textContent = S.me && S.me.runs > 0 ? `Your best: ${S.me.best}.` : 'Your best: no finished run yet.';
      who.textContent = S.me && S.me.linked ? 'Linked to My grade.' : 'Not linked to My grade, so a badge cannot be earned here. Open this game from Moodle or from My grade to earn it.';
    }
    async function doStart() {
      start.disabled = true; msg.textContent = 'Starting…';
      const r = await startSprint();
      start.disabled = false;
      if (gone(r)) { reload(); return; }
      msg.textContent = r.ok ? '' : `The run could not start: ${r.why}`;
    }
    paint();
    return { el, paint, start, msg, stop: () => {} };
  }

  async function flushPending() {
    if (!S.pending) return;
    const p = S.pending, r = await board.finish(S.event.id, p.token, p.run, p.res);
    if (r.ok) weekly?.seen(r.data, S.event);
    if (r.ok || r.refused) S.pending = null;
  }

  async function startSprint() {
    await flushPending();
    if (!S.me) { const j = await join(boardToken(st.bd)); if (!j.ok) return j; S.panel?.paint(); }
    const r = await board.start(S.event.id, S.me.token);
    if (!r.ok) return r;
    if (typeof r.data.run !== 'string') return { ok: false, why: 'The board sent an answer that could not be read.' };
    const seconds = Number.isFinite(r.data.seconds) && r.data.seconds > 0 ? r.data.seconds : mySeconds();
    S.me.seconds = seconds;
    runSprint(r.data.run, seconds);
    return { ok: true };
  }

  // ---------------------------------------------------------------- the sprint (runId null: practice, nothing sent;
  // seconds Infinity: no clock, it ends with the Finish button)
  function runSprint(runId, seconds) {
    const practice = runId === null, untimed = seconds === Infinity;
    const sp = makeSprint(drill, { seconds }).start();
    const hidden = [S.panel?.el, ...hide].filter(Boolean);
    hidden.forEach((e) => { e.hidden = true; });
    const clock = untimed ? h('div', { class: 'sp-stat' }, 'No clock') : h('div', { class: 'sp-clock', role: 'timer', 'aria-label': 'Time left' }, clockText(sp.remaining()));
    const runNow = h('b', {}, '0'), runBest = h('b', {}, '0');
    const say = h('p', { class: 'sr', 'aria-live': 'assertive' });
    const stop = h('button', { type: 'button', class: 'btn', onclick: () => { end(false); } }, untimed ? 'Finish' : 'Stop the sprint');
    const area = h('div', { class: 'sp-q' });
    // the goal, in sight all the time, and what it says once the run has reached it
    const goalN = S.event?.threshold, had = !!(S.me?.bronze || S.me?.earned || weekly?.hasBronze?.());
    const goal = goalN && !untimed ? h('p', { class: 'sp-goal' }) : null;
    const wants = S.skill ? 'Badge' : 'Bronze';
    let reached = false;
    if (goal) goal.textContent = `${wants} goal: ${goalWords(goalN)}` + (practice ? '.' : had ? ' (you already have it).' : '.');
    const stopNote = practice ? null : h('p', { class: 'sp-small sp-stopnote' }, S.skill ? 'Only a run played until the clock ends counts.' : 'If you stop early, this sprint stays off the board. A bronze you have reached is kept.');
    const sec = h('section', { class: 'sp-run', 'aria-label': untimed ? 'Practice without a clock' : S.skill ? 'Skill badge' : practice ? 'Weekly Sprint, practice' : 'Weekly Sprint' },
      h('div', { class: 'sp-bar' }, clock,
        h('div', { class: 'sp-stats' }, practice ? h('span', { class: 'sp-stat' }, 'Practice') : null, h('span', { class: 'sp-stat sp-now' }, 'Run now ', runNow), h('span', { class: 'sp-stat' }, 'Best run ', runBest)),
        stop, goal),
      stopNote, say, area);
    levelsEl.before(sec);
    const announced = new Set(ANNOUNCE.filter((s) => s >= seconds));
    let q = null, lv = null, li = 0, view = null, phase = 'ask', wait = 0, done = false, bronze = false;

    function tick() {
      if (done || untimed) return;
      const left = sp.remaining();
      clock.textContent = clockText(left);
      clock.classList.toggle('low', left <= 10000);
      for (const s of ANNOUNCE) if (!announced.has(s) && left <= s * 1000) { announced.add(s); if (left > 0) say.textContent = s === 60 ? '1 minute left.' : `${s} seconds left.`; }
      if (left <= 0) end(true);
    }
    const iv = setInterval(tick, TICK);
    const onVis = () => tick();
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('focus', onVis);

    function ask() {
      clearTimeout(wait);
      if (done) return;
      if (sp.over()) { end(true); return; }
      ({ level: li, q } = sp.next()); lv = drill.levels[li];
      phase = 'ask';
      view = mountQuestion(q, lv, { ids: false, onSubmit: () => { if (phase === 'ask') check(); else if (phase === 'done') ask(); } });
      view.nextBtn.onclick = ask;
      view.nextBtn.textContent = 'Next';
      area.replaceChildren(h('p', { class: 'sp-level' }, `Level ${li + 1}: ${lv.title}`), view.form);
      view.paint();
      view.input?.focus?.();
    }

    function check() {
      if (done) return;
      if (sp.over()) { end(true); return; }
      const fb = view.fb, a = view.input.value(), res = lv.check(q, a);
      if (res.incomplete) { fb.className = 'fb'; fb.innerHTML = res.incomplete; return; }
      phase = 'done';
      view.input.lock();
      sp.answer(res.right);
      runNow.textContent = String(sp.run); runBest.textContent = String(sp.longest);
      // a Weekly Sprint's activity: the bronze is the student's as soon as the run reaches the goal, whatever happens to the rest of the sprint
      if (!bronze && !practice && !S.skill && S.event.threshold && sp.longest >= S.event.threshold && weekly?.reached?.(S.event)) { bronze = true; say.textContent = 'Bronze reached. It is in Moodle.'; }
      if (goal && !reached && sp.longest >= goalN) {
        reached = true; goal.classList.add('got');
        goal.textContent = `★ ${wants} goal reached: ${goalWords(goalN)}!` + (practice ? '' : bronze || (had && !S.skill) ? ' Your bronze is in Moodle.' : ' Play until the clock ends to have it counted.');
      }
      if (res.right) { runNow.parentElement.classList.remove('bump'); void runNow.offsetWidth; runNow.parentElement.classList.add('bump'); }
      markAnswer(view, q, res, a);
      fb.className = 'fb ' + (res.right ? 'good' : 'bad');
      view.checkBtn.hidden = true;
      if (res.right) {
        fb.replaceChildren(h('b', {}, 'Right. '), h('span', { html: res.reason || '' }));
        wait = setTimeout(ask, RIGHT_DELAY);
      } else {
        fb.replaceChildren(h('b', {}, 'Not this time: the run starts again. '), h('span', { html: res.reason || '' }));
        const key = revealKey(q, res); if (key) fb.append(key);
        view.nextBtn.hidden = false; view.nextBtn.focus({ preventScroll: true }); showAnswered(view);
      }
    }

    function end(timeUp) {
      if (done) return;
      done = true;
      clearInterval(iv); clearTimeout(wait);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('focus', onVis);
      if (untimed) sp.stop();
      if (untimed ? sp.asked === 0 : !timeUp) { sp.stop(); leave(practice ? 'Practice stopped.' : S.skill ? 'Run stopped. Nothing was sent; start again whenever you like.' : bronze ? 'Sprint stopped. Your bronze is in Moodle. This run is not on the board: only a sprint played to the end is.' : 'Sprint stopped. Nothing was sent; start again whenever you like.'); return; }
      if (!untimed) clock.textContent = clockText(0);
      phase = 'over';
      view?.input?.lock?.();
      if (view) { view.checkBtn.disabled = true; view.nextBtn.hidden = true; }
      stop.hidden = true;
      if (!untimed) say.textContent = 'Time is up.';
      const res = sp.result();
      if (!practice) S.pending = { token: S.me.token, run: runId, res };
      showResult(res);
    }

    function leave(note) {
      sec.remove();
      hidden.forEach((e) => { e.hidden = false; });
      S.panel?.paint();
      if (S.panel) { S.panel.msg.textContent = note || ''; S.panel.start.focus(); }
    }

    // ---------------------------------------------------------------- the result
    function showResult(res) {
      const status = h('div', { class: 'sp-status', 'aria-live': 'polite' }, h('p', {}, practice ? '' : 'Sending your score…'));
      const again = h('button', { type: 'button', class: 'btn primary', onclick: async () => { again.disabled = true; leave(''); if (untimed) runSprint(null, Infinity); else S.panel?.start.click(); } }, practice ? 'Practice again' : S.skill ? 'Try again' : 'Sprint again');
      const back = h('button', { type: 'button', class: 'btn', onclick: () => { flushPending(); leave(''); } }, 'Back to the drill');
      const title = h('h2', { class: 'sp-h', tabindex: '-1' }, untimed ? 'Practice finished' : 'Time is up');
      area.replaceChildren(h('div', { class: 'sp-result' }, title,
        h('p', { class: 'sp-big' }, S.skill || untimed ? 'Your longest run: ' : 'Your longest run this sprint: ', h('b', {}, String(sp.longest))),
        h('p', { class: 'sp-small' }, `${sp.right} right out of ${sp.asked} answered.`),
        status,
        h('div', { class: 'sp-actions' }, again, back)));
      title.focus();
      if (practice) { status.replaceChildren(...practicePart(res)); return; }
      send();

      async function send() {
        const p = S.pending;
        if (!p) return;
        const r = await board.finish(S.event.id, p.token, p.run, p.res);
        if (r.ok) { S.pending = null; weekly?.seen(r.data, S.event); status.replaceChildren(...(S.skill ? skillPart(r.data) : boardPart(r.data))); return; }
        if (r.refused) {
          S.pending = null;
          status.replaceChildren(h('p', { class: 'sp-warn' }, `This ${S.skill ? 'run' : 'sprint'} was not recorded: ${r.why}`), S.skill ? '' : codeLine());
          return;
        }
        const retry = h('button', { type: 'button', class: 'btn', onclick: () => { status.replaceChildren(h('p', {}, 'Sending your score…')); send(); } }, 'Try sending again');
        status.replaceChildren(h('p', { class: 'sp-warn' }, `Your score was not recorded yet: ${r.why}`), h('p', {}, retry));
      }
    }

    function practicePart(res) {
      const th = S.event.threshold;
      if (untimed) return [h('p', { class: 'sp-small' }, 'Practice without a clock: nothing was sent.')];
      return [
        h('p', { class: 'sp-warn' }, 'Practice only: not sent. The sprint is closed until Monday.'),
        th ? h('p', { class: 'sp-small' }, res.streak >= th ? `That reaches the bronze goal (${goalWords(th)}).` : `The bronze goal was ${goalWords(th)}.`) : null,
      ].filter(Boolean);
    }

    function skillPart(d) {
      const best = Number.isFinite(d.best) ? d.best : S.me.best;
      S.me.best = best; S.me.runs = Number.isFinite(d.runs) ? d.runs : Math.max(1, (S.me.runs || 0) + 1);
      if (d.earned === true) S.me.earned = true;
      const std = typeof d.standard === 'string' && d.standard ? d.standard : S.event.standard || '';
      const out = [h('p', { class: 'sp-weekbest' }, 'Your best: ', h('b', {}, String(best)), d.improved && best > 0 ? h('span', { class: 'sp-new' }, 'New best!') : null)];
      if (d.newly === true) out.push(h('p', { class: 'sp-bronze got' }, `Skill badge earned! ${std}: 1 point of extra credit. It shows on My grade.`));
      else if (d.earned === true) out.push(h('p', { class: 'sp-bronze got' }, 'You already have this badge. This run counts toward your best.'));
      else if (d.linked === false) out.push(h('p', { class: 'sp-warn' }, 'Not linked to My grade, so no badge was recorded. Open this game from Moodle or from My grade to earn it.'));
      else out.push(h('p', { class: 'sp-bronze' }, `Not yet: the standard is ${std}. Try again whenever you like.`));
      return out;
    }

    function codeLine() {
      return S.me.code ? h('p', { class: 'sp-code' }, 'Your claim code: ', h('b', {}, S.me.code), '. If you win a medal, show this code to Seth.') : null;
    }

    function boardPart(d) {
      const b = d.board && typeof d.board === 'object' ? d.board : {};
      const best = Number.isFinite(d.best) ? d.best : S.me.best;
      S.me.best = best; S.me.runs = Number.isFinite(d.runs) ? d.runs : Math.max(1, (S.me.runs || 0) + 1);
      if (d.bronze === true) S.me.bronze = true;
      const ok = (t) => t && typeof t.nick === 'string';
      const pod = Array.isArray(b.podium) ? b.podium : Array.isArray(b.top) ? b.top : [];
      const top = pod.filter((t) => ok(t) && Number.isFinite(t.best)).slice(0, 3);
      const imp = Array.isArray(b.improved) ? b.improved.filter((t) => ok(t) && Number.isFinite(t.by)).slice(0, 2) : [];
      // which rows are this player's: the board says so in their own answer (an older board: the same name)
      if (b.me && typeof b.me === 'object' && typeof b.me.nick === 'string') { S.me.nick = b.me.nick; S.me.avatar = b.me.avatar || null; }
      const isMe = (t) => (t.me === undefined ? t.nick === S.me.nick : t.me === true);
      const mine = top.some(isMe);
      // the player's own row under the top three: their place among those who scored (sent only to them)
      const me = b.me && typeof b.me === 'object' && Number.isInteger(b.me.place) && b.me.place > top.length && !mine ? b.me : null;
      const out = [];
      const newBest = d.improved ? h('span', { class: 'sp-new' }, 'New best!') : null;
      // the top three and the player's own place; never anyone else's
      out.push(h('p', { class: 'sp-weekbest' }, 'Your best this week: ', h('b', {}, String(best)), me ? ` (${ordinal(me.place)} of ${me.of}).` : '', newBest));
      const th = S.event.threshold;
      if (th) out.push(h('p', { class: 'sp-bronze' + (S.me.bronze ? ' got' : '') }, S.me.bronze ? 'Bronze earned this week (1 point).' : `Bronze: ${goalWords(th)} in one sprint earns 1 point.`));
      if (top.length) {
        const row = (t, i, cls) => h('li', { class: cls, 'data-place': String(t.place || i + 1), 'aria-label': MEDAL[t.medal] || null },
          face(t), h('span', { class: 'sp-tn' }, t.nick, isMe(t) ? h('span', { class: 'sp-you' }, 'you') : null), h('b', {}, String(t.best)));
        const rows = top.map((t, i) => row(t, i, isMe(t) ? 'me' : null));
        if (me) rows.push(row({ nick: S.me.nick, avatar: S.me.avatar, me: true, best, place: me.place }, me.place - 1, 'me sp-mine'));
        out.push(h('div', { class: 'sp-top' }, h('h3', {}, 'Top score'), h('ol', {}, rows)));
      }
      if (imp.length) {
        out.push(h('p', { class: 'sp-jump' }, h('b', {}, 'Most improved: '), imp.map((t) => `${t.nick}${isMe(t) ? ' (you)' : ''} +${t.by}`).join(', '), '.'));
      }
      if (th && Number.isFinite(b.bronze)) out.push(h('p', { class: 'sp-small' }, `${b.bronze} ${b.bronze === 1 ? 'player has' : 'players have'} earned bronze this week.`));
      const total = Number.isFinite(d.total) ? d.total : Number.isFinite(b.total) ? b.total : null, target = Number.isFinite(b.target) ? b.target : null;
      if (total != null && target) {
        const reached = b.reached || total >= target;
        out.push(h('div', { class: 'sp-total' },
          h('p', {}, h('b', {}, reached ? 'Class target reached! ' : 'Class total: '), `${total} of ${target} right answers this week.`),
          h('div', { class: 'bar sp-totalbar', role: 'img', 'aria-label': `${Math.min(100, Math.round((100 * total) / target))}% of the class target` }, h('i', { style: `width: ${Math.min(100, (100 * total) / target)}%` })),
          h('p', { class: 'sp-small' }, 'Every right answer counts toward the class target.')));
      }
      if (d.skillEarned && typeof d.skillEarned === 'object') out.push(h('p', { class: 'sp-bronze got' }, `Skill badge earned too: ${String(d.skillEarned.title || '')} (1 point).`));
      out.push(codeLine());
      return out.filter(Boolean);
    }

    ask();
  }

  return S;
}
