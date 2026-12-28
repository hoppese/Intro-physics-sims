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
//
// OLD COPIES (2026-12-27: a browser's Back button turned a finished Bridge's 100 into 0). Moodle's player page carries the saved
// work INSIDE it, as it was when the page was made, and Moodle lets the browser keep that page for the Back button (lib/weblib.php
// send_headers: "Allow caching on back", no `no-store`). A copy put back that way, another tab or a second device therefore holds an
// OLD state, and LMSGetValue only repeats it. So, when the page runs in Moodle's own player:
//   read()     asks Moodle's server what is stored NOW (the player's page once more, never from the cache);
//   load()     gives that, not the copy inside the page;
//   saveSafe() reads first, merges what is there with what the page has (the caller's `merge`), never sends a lower score or takes
//              "completed" back, writes, and reads again to see that it arrived. What could not be sent is kept in this browser (unsent())
//              and goes in the next time the page opens.
// Where the server cannot be asked (tests, another LMS) it all works as before: { state: 'none' }.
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

/** The arguments Moodle's player gives its SCORM connection, from the text of the player's page (mod/scorm/datamodels/scorm_12.php), or null. */
export function initArgs(html) {
  const mark = 'M.scorm_api.init(Y, ', at = html.indexOf(mark); if (at < 0) return null;
  let i = at + mark.length, str = false, esc = false, depth = 0; const from = i;
  for (; i < html.length; i++) {
    const c = html[i];
    if (str) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') str = false; continue; }
    if (c === '"') str = true; else if (c === '{' || c === '[' || c === '(') depth++; else if (c === '}' || c === ']') depth--; else if (c === ')' && depth-- === 0) break;
  }
  try { const a = JSON.parse('[' + html.slice(from, i) + ']'); return a.length > 12 && a[0] && typeof a[0] === 'object' ? { def: a[0], scorm: String(a[7]), sco: String(a[10]), attempt: +a[11], mode: String(a[12]) } : null; } catch { return null; }
}
/** The window that holds the API: Moodle's player. */
function playerOf(win) {
  for (let w = win, i = 0; w && i < 12; i++) { try { if (w.API) return w; } catch { /* another origin */ } if (w === w.parent) break; w = w.parent; }
  return null;
}
/** Ask Moodle's server, through its player page, what is stored now. None of this is cached, and nothing is changed by asking.
 *  -> { ask() , url } or null when the page is not in Moodle's own player. */
export function playerReader(win) {
  const pl = win && playerOf(win); if (!pl) return null;
  let own = null, base;
  try {
    if (typeof win.XMLHttpRequest !== 'function' || !/^https?:.*\/mod\/scorm\/player\.php/.test(pl.location.href)) return null;
    for (const x of pl.document.scripts) { own = initArgs(x.textContent || ''); if (own) break; }
    base = new URL(pl.location.href);
  } catch { return null; }
  if (!own) return null;
  const at = (display) => `${base.origin}${base.pathname}?a=${own.scorm}&scoid=${own.sco}&currentorg=&mode=normal${display ? '&display=popup' : ''}`;
  return {
    own, url: at(/[?&]display=popup\b/.test(base.search)), window: pl,
    ask() {
      let x;
      try {
        if (win.navigator && win.navigator.onLine === false) throw new Error('offline');
        x = new win.XMLHttpRequest(); x.open('GET', `${at(true)}&fresh=${Date.now()}`, false); x.setRequestHeader('Cache-Control', 'no-cache'); x.send();
      } catch { return { state: 'away', why: 'no connection to Moodle', code: 'offline' }; }
      if (!x.status || x.status >= 500) return { state: 'away', why: 'no connection to Moodle', code: 'offline' };
      if (/\/(login|enrol)\//.test(x.responseURL || '')) return { state: 'away', why: 'signed out of Moodle', code: 'signed-out' };
      const a = initArgs(x.responseText || ''), d = a && a.def[own.sco]; if (!d) return { state: 'unknown' };
      return { state: 'ok', learnerId: String(d['cmi.core.student_id'] ?? ''), attempt: a.attempt, raw: String(d['cmi.suspend_data'] ?? '').trimEnd(),
        score: d['cmi.core.score.raw'] === '' || d['cmi.core.score.raw'] == null ? null : +d['cmi.core.score.raw'], status: String(d['cmi.core.lesson_status'] ?? '') };
    },
  };
}
/** The same content, whatever the order of the keys and whatever the revision number: how two states are compared. */
export const sameText = (x) => JSON.stringify(x, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().filter((j) => !(k === '' && j === 'n')).map((j) => [j, v[j]])) : v));
const parsed = (raw) => { try { const o = JSON.parse(raw); return o && typeof o === 'object' ? o : null; } catch { return null; } };

export function connect(win = globalThis.window, { probe = reachable, closedProbe = closedByMoodle, reader = playerReader, ls = null } = {}) {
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
  const R = ok ? reader(win) : null; lms.canAsk = !!R;
  try { ls = ls || win.localStorage || null; } catch { ls = null; }
  let known = null, seen = null, old = false;   // known: the progress Moodle was last seen to hold; seen: the last answer of read(); old: this copy has been found to be behind, and writes nothing more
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
  function commit(ask = probe) {
    if (!ok) return fail('not connected to Moodle');
    if (finished && !init()) return fail('the connection to Moodle was closed');
    const c = commit1(ask);
    if (!c.ok) return c;
    if (unconfirmed.size) return retry(ask);   // something from an earlier failure is still not in Moodle
    lms.lastError = null; return c;
  }
  /** One commit. What it carried counts as saved only if Moodle confirmed it and the server can be reached, and only
   *  if it went in a form different from the one a failed commit carried (else Moodle did not send it at all). */
  function commit1(ask = probe) {
    const carried = batch; batch = new Set();
    // Moodle's player sends without waiting for an answer once a page has begun to be left (request.js), even if it then stayed: not while it is being looked at
    try { if (R && win.document.visibilityState === 'visible') R.window.mod_scorm_useBeaconAPI = false; } catch { /* as it was */ }
    let r, res;
    try { r = api.LMSCommit(''); } catch (e) { r = null; res = fail('Moodle did not answer', { code: 'exception', text: String(e) }); }
    if (!res && !isTrue(r)) res = fail('Moodle did not confirm the save');
    if (!res && !ask(win)) res = fail('no connection to Moodle', { code: 'offline', text: '' });
    if (res) { for (const k of carried) unconfirmed.set(k, sent[k]); return res; }
    for (const k of carried) if (unconfirmed.get(k) !== sent[k] && (k === SUSPEND ? sent[k].trimEnd() : sent[k]) === want[k]) unconfirmed.delete(k);
    return { ok: true };
  }
  /** Send again everything a failed commit carried. Moodle sends a value only if it differs from what it last
   *  counted as sent, and it stores scores as numbers, so: progress goes in another form (a trailing space), and the
   *  score and status are committed once with another value and then with the real one. */
  function retry(ask = probe) {
    if (!ok) return fail('not connected to Moodle');
    if (finished && !init()) return fail('the connection to Moodle was closed');
    if (!unconfirmed.size) return commit1(ask);
    const keys = [...unconfirmed.keys()].filter((k) => want[k] != null);
    const two = keys.filter((k) => k !== SUSPEND);
    for (const k of keys) {
      const r = put(k, k === SUSPEND ? resend(k, want[k]) : other(k, want[k]));
      if (!r.ok) return r;
    }
    if (two.length) {
      const c1 = commit1(ask); if (!c1.ok) return c1;
      for (const k of two) { const r = put(k, want[k]); if (!r.ok) return r; }
    }
    const c = commit1(ask);
    if (c.ok) { unconfirmed.clear(); lms.lastError = null; }
    return c;
  }
  const SUSPEND = 'cmi.suspend_data';
  /** The progress in a form Moodle will see as changed (JSON with or without a trailing space). */
  function resend(k, v) { const last = unconfirmed.get(k); return [v, v + ' '].find((f) => f !== last) ?? v; }
  /** A different value for one commit (immediately followed by the real one). */
  function other(k, v) {
    if (k === 'cmi.core.lesson_status') return v === 'completed' ? 'incomplete' : 'completed';
    const n = +v; return String(n > 0 ? Math.round((n - 0.01) * 100) / 100 : 0.01);   // (just below, so that the pair never ends with a step down)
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
  /** What Moodle's server holds now: { state: 'ok', raw, score, status } | 'away' (offline, signed out) | 'unknown' (an answer that
   *  cannot be read) | 'none' (nobody to ask). */
  lms.read = () => {
    if (!R) return { state: 'none' };
    let r = R.ask();
    if (r.state === 'ok') {
      if (r.learnerId !== lms.learnerId) r = { state: 'away', why: 'signed in to Moodle as somebody else', code: 'other-user' };
      else if (r.attempt < R.own.attempt) r = { ...r, attempt: R.own.attempt, raw: '', score: null, status: '' };   // (an attempt that has only just begun)
      else if (r.attempt > R.own.attempt) r = { ...r, over: true };                                                  // (this copy is of an earlier attempt)
    }
    seen = r; return r;
  };
  // ---- what could not be sent, kept in this browser until it is in Moodle
  const KEEP = () => `ac-unsent:${R.own.scorm}:${R.own.sco}:${lms.learnerId}`;
  const keepUnsent = (raw) => { try { ls?.setItem(KEEP(), JSON.stringify({ attempt: R.own.attempt, base: (parsed(known || '') || {}).n || 0, raw })); } catch { /* no room, or a private window */ } };
  const dropUnsent = () => { try { ls?.removeItem(KEEP()); } catch { /* */ } };
  /** Work of this student in this activity that never reached Moodle, or null. Not after a teacher has deleted the attempt (then Moodle holds
   *  less than the work was built on). */
  lms.unsent = () => {
    if (!R || !seen || seen.state !== 'ok') return null;
    let k = null; try { k = JSON.parse(ls?.getItem(KEEP()) || 'null'); } catch { k = null; }
    if (!k) return null;
    const st = parsed(String(k.raw || ''));
    if (st && k.attempt === R.own.attempt && ((parsed(seen.raw) || {}).n || 0) >= k.base) return st;
    dropUnsent(); return null;
  };
  /** Was that work built on exactly what Moodle holds (nothing saved since)? */
  lms.unsentIsNext = () => { try { return JSON.parse(ls.getItem(KEEP())).base === ((parsed(seen.raw) || {}).n || 0); } catch { return false; } };
  lms.forgetUnsent = () => { if (R) dropUnsent(); };
  /** Is Moodle ahead of this copy? { behind, lacks, away }: behind: it holds work this copy does not have; lacks: this copy has work it does not hold. */
  lms.compare = ({ mine, merge, pack, asked = null }) => {
    const r = asked || lms.read(); if (r.state !== 'ok') return { behind: false, lacks: false, away: r.state === 'away', r };
    if (r.over) return { behind: true, lacks: false, away: false, r };
    if (r.raw === known) return { behind: false, lacks: false, away: false, r };
    const theirs = parsed(r.raw); if (!theirs) return { behind: false, lacks: !!mine, away: false, r };
    if (!merge) return { behind: sameText(theirs) !== sameText(mine), lacks: false, away: false, r, theirs };
    const all = merge(mine, theirs), behind = sameText(all) !== sameText(mine);
    return { behind, lacks: sameText(parsed(pack(all))) !== sameText(theirs), away: false, r, theirs, all };
  };
  /** Save so that nothing stored can be lost or go down. mine: the page's whole state ({ ..., n: its revision }); merge(mine, theirs): both together
   *  (left out: a copy that is behind does not write at all); pack(state): the text to store; grade(state): { score, done }, score null for none;
   *  force: write even if nothing changed (something else goes with it).
   *  asked: what compare() was told a moment ago, in the same breath (its `r`), to spare a second question.
   *  -> { ok, why, behind: this copy is old (Moodle had more), n: the revision stored } */
  lms.saveSafe = ({ mine, merge = null, pack = (s) => JSON.stringify(s), grade = () => null, force = false, asked = null }) => {
    const write = (raw, g) => { const r = all(set(SUSPEND, raw), g ? setScore(g.score, 100, g.done) : { ok: true }); return r; };
    const long = (raw) => raw.length > SUSPEND_MAX - 1 && fail(`progress too long for SCORM (${raw.length} characters)`, { code: 'too-long', text: '' });
    if (old) return { ok: true, behind: true, n: mine.n };
    let st = mine, behind = false;
    for (let k = 0; k < 3; k++) {
      const c = lms.compare({ mine: st, merge, pack, asked: k ? null : asked });
      if (c.away) { keepUnsent(pack(st)); return { ...fail(c.r.why, { code: c.r.code, text: '' }), behind, n: st.n }; }
      if (c.r.state !== 'ok') {   // nobody to ask: as before, with the score never lower than the one this page was given
        const n = (mine.n || 0) + 1, raw = pack({ ...mine, n }), g = grade(mine), had = +get('cmi.core.score.raw');
        if (long(raw)) return long(raw);
        const r = write(raw, g && g.score !== null && c.r.state === 'unknown' && had > g.score ? { ...g, score: had } : g), e = r.ok ? commit() : r;
        return { ...e, behind: false, n };
      }
      if (c.behind) behind = old = true;
      if (c.behind && (!merge || c.r.over)) return { ok: true, behind, n: st.n };
      if (c.all) st = { ...c.all, n: Math.max(st.n || 0, c.theirs.n || 0) };
      // the score: worked out from all of it, and never below the one in Moodle
      let g = grade(st); if (g && g.score === null && c.r.score !== null) g = { ...g, score: c.r.score };
      if (g && g.score !== null) g = { score: Math.max(Math.round(g.score * 100) / 100, c.r.score ?? 0), done: g.done || c.r.status === 'completed' };
      else if (g && c.r.status === 'completed') g = null;
      const n = (st.n || 0) + 1, raw = pack({ ...st, n }); if (long(raw)) return long(raw);
      const sameWork = !force && c.r.raw && sameText(parsed(c.r.raw)) === sameText(parsed(raw)), sameGrade = !g || (g.score === null ? !!c.r.status : g.score === c.r.score && (g.done ? 'completed' : 'incomplete') === c.r.status);
      if (sameWork && sameGrade) { known = c.r.raw; dropUnsent(); lms.lastError = null; return { ok: true, behind, n: Math.max(st.n || 0, (parsed(c.r.raw) || {}).n || 0) }; }
      // Moodle's player sends only what differs from what IT last sent or was given, which may be older than what the server holds
      if (finished) init();
      const need = { [SUSPEND]: [raw, c.r.raw], ...(g && g.score !== null ? { 'cmi.core.score.raw': [String(g.score), String(c.r.score ?? '')] } : {}), ...(g ? { 'cmi.core.lesson_status': [g.done ? 'completed' : 'incomplete', c.r.status] } : {}) };
      unconfirmed.clear();
      for (const [key, [w, has]] of Object.entries(need)) { const v = get(key); if (w !== has && (key === 'cmi.core.score.raw' ? v !== '' && +v === +w && +w > 0 : v.trimEnd() === w)) unconfirmed.set(key, key === SUSPEND ? v : w); }
      const s1 = write(sameWork ? c.r.raw : raw, g), e = s1.ok ? commit(() => true) : s1;
      const v = lms.read();   // did it arrive?
      if (v.state === 'ok' && v.raw === (sameWork ? c.r.raw : raw) && (!g || g.score === null || v.score >= g.score)) { known = v.raw; unconfirmed.clear(); dropUnsent(); lms.lastError = null; return { ok: true, behind, n }; }
      if (v.state !== 'ok' || !e.ok) { st = { ...st, n }; keepUnsent(raw); return { ...(e.ok ? fail(v.why || 'Moodle did not confirm the save', { code: v.code || 'unread', text: '' }) : e), behind, n }; }
      st = { ...st, n };      // something else was written at the same moment: once more, with it
    }
    keepUnsent(pack(st)); return { ...fail('Moodle did not keep the save', { code: 'overwritten', text: '' }), behind, n: st.n };
  };
  /** The page again, from the server (Moodle's player with it: its own copy of the saved work is as old as the page). */
  lms.reload = () => { try { if (R) R.window.location.replace(R.url); else win.location.reload(); } catch { win.location.reload(); } };
  lms.load = () => {
    const r = lms.read();
    if (r.state === 'ok') known = r.raw;
    const raw = r.state === 'ok' ? r.raw : get('cmi.suspend_data');
    const score = r.state === 'ok' ? { score: r.score } : R ? { sure: false } : {};   // sure: false: the server did not say; this may be an old copy's
    if (!raw) return { state: null, unreadable: false, ...score };
    try { return { state: JSON.parse(raw), unreadable: false, ...score }; } catch { return { state: null, unreadable: true, raw }; }
  };
  lms.save = (raw) => {
    if (raw.length > SUSPEND_MAX - 1) return fail(`progress too long for SCORM (${raw.length} characters)`, { code: 'too-long', text: '' });
    const r = set('cmi.suspend_data', raw);
    return r.ok ? commit() : r;
  };
  /** score 0..max; status 'incomplete' until every question is right or out of tries, then 'completed'. */
  // (score null: nothing graded yet, so no score at all; the status is still sent, or Moodle would call the page completed when it is left)
  const setScore = (score, max, done) => score === null ? set('cmi.core.lesson_status', 'incomplete') : all(set('cmi.core.score.min', 0), set('cmi.core.score.max', max), set('cmi.core.score.raw', Math.round(score * 100) / 100),
    set('cmi.core.lesson_status', done ? 'completed' : 'incomplete'));
  lms.report = (score, max, done) => { const r = setScore(score, max, done); return r.ok ? commit() : r; };
  /** progress and score together, in one commit (one request to Moodle per answer) */
  lms.saveAndReport = (raw, score, max, done) => {
    if (raw.length > SUSPEND_MAX - 1) return fail(`progress too long for SCORM (${raw.length} characters)`, { code: 'too-long', text: '' });
    const r = all(set('cmi.suspend_data', raw), setScore(score, max, done));
    return r.ok ? commit() : r;
  };
  function finish() {
    if (!ok || finished) return;
    // Moodle calls an activity "completed" when it is left with no status (scorm_12.js StoreData): this copy says what Moodle holds, never more
    if (R && want['cmi.core.lesson_status'] == null) put('cmi.core.lesson_status', [seen && seen.status, get('cmi.core.lesson_status')].find((v) => /^(passed|completed|failed|incomplete|browsed)$/.test(v || '')) || 'incomplete');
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
