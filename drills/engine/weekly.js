// drills/engine/weekly.js: a drill packaged as ONE WEEK's "Weekly Sprint N: <topic>" activity in Moodle (built by
// moodle/make_course.py, sprint_package): the drill's own files with <html data-sprint-week="2027-W04"
// data-sprint-n="1" data-sprint-title="Weekly Sprint 1: Unit conversions" data-sprint-points="1" data-sprint-keep="1">.
//
// In such a package (and only there):
//   - the levels are practice: their medals are never reported to Moodle (the drill's own score would otherwise
//     become this activity's grade);
//   - the activity's grade is the week's BRONZE: as soon as the board says this player reached the week's goal in a
//     sprint of THIS week (the board's own answer, `bronze: true`, to join or finish), the page reports 100 to Moodle,
//     completed. Moodle's gradebook turns 100 into the bronze point (category "Weekly Sprint bronze", weight = points);
//   - the player's CLAIM CODE (the board's, the same code the student sees on the sprint screen) is written into the
//     student's own Moodle record as an interaction (cmi.interactions.0, id "claim-code-<week>", response "<code> <week>",
//     e.g. "K7Q-2MX 2027-W06"),
//     so Moodle's SCORM Interactions report lists each student's code next to their name. Seth's medals script
//     (moodle/sprint-import.mjs) joins that report with the board's points file. The board itself never learns who is
//     who: it stores no names (board/README.md);
//   - data-sprint-keep="1" (moodle/make_course.py SPRINT_SAME_PLAYER_ALL_TERM): the board's player token is also kept
//     in this browser (localStorage on the Moodle site, under a scrambled form of the Moodle username), so next
//     week's activity starts as the same player: the same avatar on the board (board/README.md) and the same
//     claim code. Each week's activity keeps its own copy in its own Moodle record; a new device starts as a new
//     player for that week only. "0": every week's activity is a new player (a new code each week).
//   - the course journey (journey/, the banner on the course home): when the board has recognized the student (its answer
//     says linked: true), their player token and their chosen avatar are also kept in this browser, so that the home page
//     can ask for and draw the student's own avatar: localStorage on the Moodle site, key "journey-me:u<Moodle user id>",
//     value { "phys1": { t: token, a: avatar or null, d: the day } } (journey/src/embed-logic.mjs reads it).
// Nothing else changes: the sprint panel, the board calls and the drill's questions are the drill's own.

/** The package's settings, or null for an ordinary drill page. */
export function weeklyConfig(doc = globalThis.document) {
  const d = doc?.documentElement?.dataset;
  if (!d || !/^\d{4}-W\d\d$/.test(d.sprintWeek || '')) return null;
  const n = Number(d.sprintN), points = Number(d.sprintPoints);
  return {
    week: d.sprintWeek, n: Number.isInteger(n) && n > 0 ? n : null, title: String(d.sprintTitle || 'Weekly Sprint'),
    points: Number.isFinite(points) && points > 0 ? points : 1, keep: d.sprintKeep === '1',
  };
}

/** The interaction that carries the claim code, and the codes the board makes ("K7Q-2MX"). */
export const claimId = (week) => `claim-code-${week}`;
export const CODE_RE = /^[A-Z0-9]{3}-[A-Z0-9]{3}$/;
/** What the record holds: the code and the week, "K7Q-2MX 2027-W06" (moodle/sprint-import.mjs reads both). */
export const claimText = (code, week) => `${code} ${week}`;

/** A short scramble of the Moodle username for the localStorage key (never the username itself). */
export function keepKey(learnerId) {
  let h = 2166136261;
  const s = 'weekly-sprint|' + String(learnerId || '');
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return 'weekly-sprint-player:' + (h >>> 0).toString(36);
}

/** The Moodle user id of the page around this one (Moodle's M.cfg.userId, in the player or the window that opened it),
 *  or 0. Read only; only same-site windows can be read. */
export function moodleUserId(win = globalThis.window) {
  const look = (w) => {
    for (let i = 0; w && i < 6; i++) {
      try { const id = Number(w.M && w.M.cfg && w.M.cfg.userId); if (id > 0) return id; } catch { /* another site */ }
      try { w = w.parent && w.parent !== w ? w.parent : null; } catch { w = null; }
    }
    return 0;
  };
  let id = look(win);
  if (!id) { try { id = look(win && win.opener); } catch { id = 0; } }
  return id;
}
/** The journey's key and the value with one course's student in it (journey/src/embed-logic.mjs keptMe reads it). */
export const meKeyFor = (uid) => `journey-me:u${uid}`;
export function withPlayer(raw, course, token, avatar, day) {
  let all = {};
  try { const v = JSON.parse(raw || '{}'); if (v && typeof v === 'object' && !Array.isArray(v)) all = v; } catch { all = {}; }
  if (/^[a-z0-9-]{1,20}$/.test(course || '') && /^[A-Za-z0-9_-]{22}$/.test(token || '')) all[course] = { t: token, a: avatar && typeof avatar === 'object' ? avatar : null, d: day };
  return JSON.stringify(all);
}
const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/**
 * Wrap the drill's Moodle store (scorm.js connect) for a weekly package.
 *   api: Moodle's SCORM 1.2 API (scorm12.js findAPI), for the claim code and for reading the score already there
 *   ls:  localStorage (only with cfg.keep)
 * Returns the store the drill uses (the same methods), plus:
 *   bronze(state)     -> report 100, completed (once; nothing if Moodle already has 100)
 *   claim(code, state) -> write the claim code into the record (once per session, and again if it changed)
 *   keptToken()       -> the token kept in this browser for this student ('' if none)
 *   keepToken(token)
 *   hasBronze         -> whether Moodle has the bronze (at the start, or since)
 */
export function weeklyStore(base, cfg, { api = null, ls = globalThis.localStorage, uid } = {}) {
  if (uid === undefined) { try { uid = moodleUserId(); } catch { uid = 0; } }
  const get = (k) => { try { return api ? String(api.LMSGetValue(k) ?? '') : ''; } catch { return ''; } };
  let hasBronze = base.inLMS && Number(get('cmi.core.score.raw')) >= 100;
  let claimed = '';
  const store = Object.create(base);
  Object.assign(store, {
    // the levels' own score never reaches Moodle: progress only (the score already there, if any, stays)
    saveAndReport(state) { return base.save(state); },
    save(state) { return base.save(state); },
    report() { return { ok: true }; },
    bronze(state) {
      if (hasBronze || !base.inLMS) return { ok: true, already: hasBronze };
      const r = base.saveAndReport(state, 100, 100, true);
      if (r && r.ok) hasBronze = true;
      return r;
    },
    claim(code, state) {
      if (!base.inLMS || !api || !CODE_RE.test(code || '') || claimed === code) return { ok: true, skipped: true };
      try {
        const set = (k, v) => api.LMSSetValue(k, v);
        const ok = [set('cmi.interactions.0.id', claimId(cfg.week)), set('cmi.interactions.0.type', 'fill-in'), set('cmi.interactions.0.student_response', claimText(code, cfg.week))]
          .every((x) => x === true || x === 'true');
        if (!ok) return { ok: false, why: 'Moodle refused the claim code' };
      } catch { return { ok: false, why: 'Moodle refused the claim code' }; }
      const r = base.save(state);   // (one commit carries it)
      if (r && r.ok) claimed = code;
      return r;
    },
    keptToken() {
      if (!cfg.keep || !base.inLMS) return '';
      try { const t = ls?.getItem(keepKey(base.learnerId)) || ''; return /^[A-Za-z0-9._~-]{8,128}$/.test(t) ? t : ''; } catch { return ''; }
    },
    // the linked student, for the course journey's banner on the home page (this browser only)
    keepMe(course, token, avatar) {
      if (!base.inLMS || !(uid > 0)) return;
      try { const k = meKeyFor(uid), old = ls?.getItem(k), v = withPlayer(old, course, token, avatar, today()); if (v !== old) ls?.setItem(k, v); } catch { /* private window */ }
    },
    keepToken(t) {
      if (!cfg.keep || !base.inLMS || !/^[A-Za-z0-9._~-]{8,128}$/.test(t || '')) return;
      try { ls?.setItem(keepKey(base.learnerId), t); } catch { /* private window: this week only */ }
    },
  });
  Object.defineProperty(store, 'hasBronze', { get: () => hasBronze, enumerable: true });   // (a getter: Object.assign would copy its value)
  return store;
}

/** The sprint hooks (sprintui.js mountSprint `weekly`): after a join or a finish, the board's answer for this week. */
export function weeklyHooks(store, cfg, st) {
  const mine = (ev) => !!(ev && ev.week === cfg.week);
  return {
    token: () => store.keptToken(),
    seen(d, ev) {
      if (!mine(ev) || !d) return;
      if (typeof d.token === 'string') store.keepToken(d.token);
      if (d.linked === true && typeof d.token === 'string' && store.keepMe) store.keepMe(d.course || ev.course || 'phys1', d.token, d.avatar);
      if (typeof d.code === 'string') store.claim(d.code, st);
      if (d.bronze === true) store.bronze(st);
    },
    // a different game is this week's sprint on the board, or none: say so (Seth sets it on the board's instructor page)
    mine,
  };
}

/** The page's header in a weekly package: its own title and what counts here. */
export function weeklyHeader(doc, cfg, store) {
  const $ = (s) => doc.querySelector(s);
  doc.title = cfg.title;
  const t = $('#title'); if (t) t.textContent = cfg.title;
  const box = $('.scorebox'); if (box) { box.hidden = true; box.style.display = 'none'; }   // (the stylesheet's display wins over hidden)
  const note = $('.top .note:not(#lmsnote)');
  const pts = cfg.points === 1 ? '1 extra-credit point' : `${cfg.points} extra-credit points`;
  if (note) note.textContent = `Reach this week's bronze goal in one sprint (open Monday to Friday 5 p.m.) and ${pts} goes into Moodle by itself. `
    + 'Top score and Most improved medals (2 or 1 points) are added by Seth after the week closes. The levels below are practice: they are not graded here.';
  const ln = $('#lmsnote');
  if (ln) ln.textContent = !store.inLMS ? 'Not opened from Moodle: nothing is recorded.' : store.hasBronze ? 'Bronze is in Moodle for this week.' : 'Your bronze is recorded in Moodle as soon as you reach the goal.';
  return { paint() { if (ln && store.inLMS) ln.textContent = store.hasBronze ? 'Bronze is in Moodle for this week.' : 'Your bronze is recorded in Moodle as soon as you reach the goal.'; } };
}
