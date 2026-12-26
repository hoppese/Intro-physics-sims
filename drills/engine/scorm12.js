// afterclass/engine/scorm12.js: the SCORM 1.2 connection for the Bridges. Same job as the drills' scorm.js
// (find Moodle's API in a parent frame, the learner's id, suspend_data, score and status), but it never fails
// silently: every save says whether Moodle confirmed it, so the page can tell the student when work is NOT saved.
//
//   const lms = connect(win)  -> { inLMS, learnerId, learnerName, load() -> { state, unreadable }, save(raw) -> result,
//                                  report(score, max, done) -> result, retry() -> result, finish(), lastError }
//   result: { ok: true } or { ok: false, why: 'words for the student', code }
//
// Moodle's LMSCommit sends only the values that changed since its last commit, and it counts them as sent BEFORE it
// knows whether the request worked (mod/scorm/datamodels/scorm_12.js, CollectData). So after a failed commit, setting
// the same values again would send nothing. This file remembers what a failed commit carried and sends it again: the
// progress as the same JSON with a trailing space, the score and status (which Moodle compares as numbers / words) by
// one commit of a slightly different value straight followed by one of the real value.
// Moodle's player (mod/scorm/request.js) turns a request that fails (no network) into a "beacon" and answers
// "true" anyway, so a confirmed commit is followed by a quick check that Moodle's server can be reached at all
// (navigator.onLine, then a small HEAD request to this page's own address). A session that has expired is caught by
// the commit itself (it answers "false").
// suspend_data holds 4096 characters in SCORM 1.2; the caller makes the state fit (adapter.js), this never cuts it.

export const SUSPEND_MAX = 4096;   // (the page keeps one character spare: see resend())

export function findAPI(win) {
  let w = win;
  for (let i = 0; w && i < 12; i++) {
    try { if (w.API) return w.API; } catch { /* another origin */ }
    if (w === w.parent) break;
    w = w.parent;
  }
  try { if (win.opener) return findAPI(win.opener); } catch { /* no opener */ }
  return null;
}

const isTrue = (v) => v === true || v === 'true';

/** Can Moodle's server be reached right now? A synchronous HEAD to this page's own file (Moodle's player itself saves
 *  with synchronous requests). */
/** What Moodle answers for this page's own address just now (a HEAD request): its status, or 0 when nothing came back.
 *  null: this is not a web page of a server, so there is nothing to ask. */
export function probeStatus(win) {
  if (typeof win.XMLHttpRequest !== 'function' || !win.location || !/^https?:/.test(win.location.href)) return null;
  try {
    const x = new win.XMLHttpRequest();
    const u = new URL(win.location.href); u.searchParams.set('ac-probe', String(Date.now()));
    x.open('HEAD', u.href, false); x.send();
    return x.status || 0;
  } catch { return 0; }
}
export function reachable(win) {
  try {
    if (win.navigator && win.navigator.onLine === false) return false;
    const st = probeStatus(win); if (st === null) return true;
    // any answer from Moodle means it is there: a closed activity answers 404 for its own page while it still takes the score
    return st > 0 && st < 500;
  } catch { return false; }
}
/** Has Moodle closed this activity for the student (the due time has come)? Moodle then answers 404 for the activity's own
 *  files, though its SCORM connection would go on taking scores (tried in Moodle 4.5, 2026-12-25: open 200, closed 404; a hidden
 *  activity or a login that ran out is sent elsewhere and answers 200). So the page itself must stop (adapter.js). */
export function closedByMoodle(win) { try { return probeStatus(win) === 404; } catch { return false; } }

export function connect(win = globalThis.window, { probe = reachable, closedProbe = closedByMoodle } = {}) {
  const api = win ? findAPI(win) : null;
  let ok = false, finished = false, started = 0;
  const lms = { inLMS: false, learnerId: '', learnerName: '', lastError: null, finish, retry };
  const want = {};      // the values the page means, by element
  const sent = {};      // the form last handed to Moodle, by element
  let batch = new Set();             // elements set since the last commit
  const unconfirmed = new Map();     // element -> the form a failed commit carried (Moodle thinks it has it)
  function init() {
    try { ok = isTrue(api.LMSInitialize('')); } catch { ok = false; }
    // already initialized by an earlier copy of this page in the same player (back button, bfcache): error 101
    if (!ok) { try { ok = String(api.LMSGetLastError()) === '101'; } catch { /* */ } }
    if (ok) { finished = false; started = Date.now(); }
    return ok;
  }
  if (api) init();
  lms.inLMS = ok;
  const err = () => { try { const c = String(api.LMSGetLastError()); return { code: c, text: String(api.LMSGetErrorString(c) || '') }; } catch { return { code: '?', text: '' }; } };
  const get = (k) => { try { return ok ? String(api.LMSGetValue(k) ?? '') : ''; } catch { return ''; } };
  const fail = (why, e = err()) => { lms.lastError = { why, ...e }; return { ok: false, why, code: e.code }; };
  function put(k, v) {
    if (!ok) return fail('not connected to Moodle');
    if (finished && !init()) return fail('the connection to Moodle was closed');
    let r; try { r = api.LMSSetValue(k, v); } catch (e) { return fail('Moodle refused ' + k, { code: 'exception', text: String(e) }); }
    if (!isTrue(r)) return fail('Moodle refused ' + k);
    sent[k] = v; batch.add(k); return { ok: true };
  }
  function set(k, v) {
    v = String(v); want[k] = v;
    const stale = unconfirmed.get(k);
    // (the same progress again goes with a trailing space; a score or status that a failed commit carried is sent by
    // the commit, which then runs retry())
    return put(k, k === SUSPEND && stale != null && stale === v ? resend(k, v) : v);
  }
  function commit() {
    if (!ok) return fail('not connected to Moodle');
    if (finished && !init()) return fail('the connection to Moodle was closed');
    const c = commit1();
    if (!c.ok) return c;
    if (unconfirmed.size) return retry();   // something from an earlier failure is still not in Moodle
    lms.lastError = null; return c;
  }
  /** One commit. What it carried counts as saved only if Moodle confirmed it and the server can be reached, and only
   *  if it went in a form different from the one a failed commit carried (else Moodle did not send it at all). */
  function commit1() {
    const carried = batch; batch = new Set();
    let r, res;
    try { r = api.LMSCommit(''); } catch (e) { r = null; res = fail('Moodle did not answer', { code: 'exception', text: String(e) }); }
    if (!res && !isTrue(r)) res = fail('Moodle did not confirm the save');
    if (!res && !probe(win)) res = fail('no connection to Moodle', { code: 'offline', text: '' });
    if (res) { for (const k of carried) unconfirmed.set(k, sent[k]); return res; }
    for (const k of carried) if (unconfirmed.get(k) !== sent[k] && (k === SUSPEND ? sent[k].trimEnd() : sent[k]) === want[k]) unconfirmed.delete(k);
    return { ok: true };
  }
  /** Send again everything a failed commit carried. Moodle sends a value only if it differs from what it last
   *  counted as sent, and it stores scores as numbers, so: progress goes in another form (a trailing space), and the
   *  score and status are committed once with another value and then with the real one. */
  function retry() {
    if (!ok) return fail('not connected to Moodle');
    if (finished && !init()) return fail('the connection to Moodle was closed');
    if (!unconfirmed.size) return commit1();
    const keys = [...unconfirmed.keys()].filter((k) => want[k] != null);
    const two = keys.filter((k) => k !== SUSPEND);
    for (const k of keys) {
      const r = put(k, k === SUSPEND ? resend(k, want[k]) : other(k, want[k]));
      if (!r.ok) return r;
    }
    if (two.length) {
      const c1 = commit1(); if (!c1.ok) return c1;
      for (const k of two) { const r = put(k, want[k]); if (!r.ok) return r; }
    }
    const c = commit1();
    if (c.ok) { unconfirmed.clear(); lms.lastError = null; }
    return c;
  }
  const SUSPEND = 'cmi.suspend_data';
  /** The progress in a form Moodle will see as changed (JSON with or without a trailing space). */
  function resend(k, v) { const last = unconfirmed.get(k); return [v, v + ' '].find((f) => f !== last) ?? v; }
  /** A different value for one commit (immediately followed by the real one). */
  function other(k, v) {
    if (k === 'cmi.core.lesson_status') return v === 'completed' ? 'incomplete' : 'completed';
    const n = +v; return String(n >= 100 ? n - 0.01 : Math.round((n + 0.01) * 100) / 100);
  }
  const all = (...rs) => rs.find((r) => !r.ok) || { ok: true };
  if (ok) { lms.learnerId = get('cmi.core.student_id'); lms.learnerName = get('cmi.core.student_name'); lms.lessonMode = get('cmi.core.lesson_mode'); }
  /** True once Moodle has closed the activity (asked at most every 4 seconds; once closed, it stays closed for this page). */
  let isClosed = false, askedAt = -Infinity;
  lms.closed = () => {
    if (isClosed || !ok) return isClosed;
    const t = Date.now(); if (t - askedAt < 4000) return false;
    askedAt = t; isClosed = !!closedProbe(win); return isClosed;
  };
  lms.load = () => {
    const raw = get('cmi.suspend_data');
    if (!raw) return { state: null, unreadable: false };
    try { return { state: JSON.parse(raw), unreadable: false }; } catch { return { state: null, unreadable: true, raw }; }
  };
  lms.save = (raw) => {
    if (raw.length > SUSPEND_MAX - 1) return fail(`progress too long for SCORM (${raw.length} characters)`, { code: 'too-long', text: '' });
    const r = set('cmi.suspend_data', raw);
    return r.ok ? commit() : r;
  };
  /** score 0..max; status 'incomplete' until every question is right or out of tries, then 'completed'. */
  const setScore = (score, max, done) => all(set('cmi.core.score.min', 0), set('cmi.core.score.max', max), set('cmi.core.score.raw', Math.round(score * 100) / 100),
    set('cmi.core.lesson_status', done ? 'completed' : 'incomplete'));
  lms.report = (score, max, done) => { const r = setScore(score, max, done); return r.ok ? commit() : r; };
  /** progress and score together, in one commit (one request to Moodle per answer) */
  lms.saveAndReport = (raw, score, max, done) => {
    if (raw.length > SUSPEND_MAX - 1) return fail(`progress too long for SCORM (${raw.length} characters)`, { code: 'too-long', text: '' });
    const r = all(set('cmi.suspend_data', raw), setScore(score, max, done));
    return r.ok ? commit() : r;
  };
  /** progress and status with no score at all (the hand-in activity, handin/): 'incomplete' until something is handed in, then
   *  'completed'. Said from the start, because Moodle counts an activity that never set a status as completed when it closes. */
  lms.saveAndStatus = (raw, done) => {
    if (raw.length > SUSPEND_MAX - 1) return fail(`progress too long for SCORM (${raw.length} characters)`, { code: 'too-long', text: '' });
    const r = all(set('cmi.suspend_data', raw), set('cmi.core.lesson_status', done ? 'completed' : 'incomplete'));
    return r.ok ? commit() : r;
  };
  function finish() {
    if (!ok || finished) return;
    try { api.LMSSetValue('cmi.core.session_time', sessionTime(Date.now() - started)); } catch { /* */ }
    try { api.LMSCommit(''); } catch { /* */ }
    try { api.LMSFinish(''); } catch { /* */ }
    finished = true;
  }
  return lms;
}

/** SCORM 1.2 CMITimespan, HHHH:MM:SS.SS */
export function sessionTime(ms) {
  const s = Math.max(0, ms) / 1000, h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return `${String(h).padStart(4, '0')}:${String(m).padStart(2, '0')}:${sec.toFixed(2).padStart(5, '0')}`;
}
