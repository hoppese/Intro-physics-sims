// drills/engine/scorm.js: saving to Moodle for the drills AND the pre-labs (prelabs/engine/scorm.js is a link to this
// file). A thin layer over the after-class pages' SCORM 1.2 connection, afterclass/engine/scorm12.js (linked here as
// ./scorm12.js), so all three kinds of package save the same way and a fix there reaches them all:
//   - every save says whether Moodle confirmed it (a refused LMSSetValue, an unconfirmed LMSCommit, an expired login,
//     the network down); a failure is shown to the student in a red bar with "Try saving again" (./savenotice.js, the
//     same bar the after-class pages show), and the next save that works also resends what the failed one held;
//   - progress and score go in ONE commit per answer; progress is never cut off (too long is refused whole, or made to
//     fit by the page's own `fit`), so it can always be read back;
//   - saved progress that cannot be read is not overwritten with a fresh start; progress the OLD code cut off at 4096
//     characters is repaired as far as it can be (readState);
//   - a second tab of the same activity: the older one stops saving and says so;
//   - an old copy of the page (the browser's Back button, another device) never writes over newer work (scorm12.js saveSafe): with `merge` (the
//     streak drills) both are put together, without it (the pre-labs) the old copy writes nothing; either way it stops, with a Reload button;
//   - on leaving: the time spent, a last commit, LMSFinish; closing the tab while a save has failed asks first.
// The stored format is unchanged (the page's own JSON in cmi.suspend_data), so progress saved by the old code loads.
// Outside Moodle (no SCORM API anywhere: a plain page, the public practice copy) progress is kept in localStorage
// exactly as before and nothing is shown, apart from the page's own note.
//
//   const lms = connect('drill-components', { fit, what: 'drill' })
//   lms.inLMS, lms.learnerId, lms.learnerName, lms.load() -> state | null, lms.unreadable
//   lms.save(state), lms.report(score, max, done), lms.saveAndReport(state, score, max, done)  -> { ok } | { ok: false, why }
//   lms.retry(), lms.finish(), lms.locked, lms.saved (the last result)
import { connect as connect12, findAPI, SUSPEND_MAX } from './scorm12.js';
import { mountSaveNotice, oneTab, MESSAGES } from './savenotice.js';

const OK = { ok: true };

/** Read saved progress. Returns { state, unreadable, repaired }. Accepts the page's JSON as the old and new code both
 *  write it (the new code may add a trailing space when it resends), and repairs JSON that the old code cut off at
 *  4096 characters: it keeps everything up to the last complete value and closes the brackets. */
export function readState(raw) {
  if (raw == null || raw === '') return { state: null, unreadable: false, repaired: false };
  if (typeof raw === 'object') return { state: raw, unreadable: false, repaired: false };
  try { return { state: JSON.parse(raw), unreadable: false, repaired: false }; } catch { /* below */ }
  const fixed = repairJSON(String(raw));
  if (fixed && typeof fixed === 'object' && !Array.isArray(fixed)) return { state: fixed, unreadable: false, repaired: true };
  return { state: null, unreadable: true, repaired: false };
}

/** JSON cut off somewhere: remember each point where a value had just ended (outside a string), and from the last one
 *  back, cut there and close whatever is still open. Returns the parsed value, or null. */
export function repairJSON(s) {
  const stack = [], ends = [];   // [index just after a complete value, the open brackets there]
  const word = /[0-9a-z.+-]/i;
  let inStr = false, esc = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inStr) {
      if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') { inStr = false; ends.push([i + 1, stack.slice()]); }
      continue;
    }
    if (c === '"') inStr = true;
    else if (c === '{' || c === '[') stack.push(c);
    else if (c === '}' || c === ']') { stack.pop(); ends.push([i + 1, stack.slice()]); }
    // the end of a number, true, false or null (not at the very end: it may have been cut, 123 -> 12)
    else if (word.test(c) && i + 1 < s.length && !word.test(s[i + 1])) ends.push([i + 1, stack.slice()]);
  }
  for (let k = ends.length - 1; k >= 0; k--) {
    const [at, open] = ends[k];
    const head = s.slice(0, at), close = open.slice().reverse().map((b) => (b === '{' ? '}' : ']')).join('');
    // as it is; or without a last key that lost its value (',"k"' or '{"k"')
    for (const cand of [head, head.replace(/,\s*"(?:[^"\\]|\\.)*"\s*$/, ''), head.replace(/\{\s*"(?:[^"\\]|\\.)*"\s*$/, '{')]) {
      try { return JSON.parse(cand + close); } catch { /* the next */ }
    }
  }
  return null;
}

export function connect(storeKey, { win = globalThis.window, ls = globalThis.localStorage, doc = globalThis.document, fit = null, what = 'drill', notice = true, probe, merge = null, grade = null } = {}) {
  const lms12 = connect12(win, probe ? { probe } : {});
  const apiThere = !!(win && findAPI(win));
  let n = null;
  let quiet = false;   // (the bar's own retry button reports its result itself)
  const fromBar = () => { quiet = true; try { return lms.retry(); } finally { quiet = false; } };
  const note = () => n || (n = notice && doc && doc.body ? mountSaveNotice({ retry: fromBar, reload: () => lms12.reload(), what, doc }) : null);

  if (!lms12.inLMS) {
    // not in Moodle: this browser only (the format the old code used: { learnerId, state: JSON string })
    let local = {};
    try { local = JSON.parse(ls?.getItem(storeKey) || '{}') || {}; } catch { local = {}; }
    if (!local.learnerId) local.learnerId = 'guest-' + Math.random().toString(36).slice(2, 8);
    const write = () => { try { ls?.setItem(storeKey, JSON.stringify(local)); } catch { /* private window */ } };
    const read = readState(local.state);
    const lms = {
      inLMS: false, learnerId: local.learnerId, learnerName: '', unreadable: false, repaired: read.repaired, locked: false, saved: OK,
      load: () => read.state,
      save(state) { local.state = JSON.stringify(state); write(); return OK; },
      report: () => OK,
      saveAndReport(state) { return lms.save(state); },
      retry: () => OK, finish() {},
    };
    // a SCORM API was there but would not start: inside Moodle, so the student must know nothing is saved
    if (apiThere) note()?.offline(MESSAGES.noConnection(what));
    return lms;
  }

  const l = lms12.load();
  const read = l.unreadable ? readState(l.raw) : { state: l.state, unreadable: false, repaired: false };
  // work that never reached Moodle (offline, or the page closed in the middle of a save): with it, or, if nothing was saved since, instead
  const un = lms12.canAsk && !read.unreadable ? lms12.unsent() : null;
  if (un) { if (merge && read.state) read.state = merge(read.state, un); else if (!read.state || lms12.unsentIsNext()) read.state = un; else lms12.forgetUnsent(); }
  let rev = (read.state && read.state.n) || 0;
  let last = null;            // what the page last asked to save and report, for retry()
  let lastSaved = OK, locked = false, first = true;
  const lms = {
    inLMS: true, learnerId: lms12.learnerId, learnerName: lms12.learnerName, unreadable: read.unreadable, repaired: read.repaired,
    get locked() { return locked; },
    get saved() { return lastSaved; },
    /** The score Moodle's server holds (null: none, or not known). */
    storedScore: l.score ?? null,
    load: () => read.state,
    save(state, force) { return lms.saveAndReport(state, undefined, undefined, undefined, force); },
    report(score, max, done) { last = { ...(last || {}), score, max, done }; return send(last); },
    /** Progress and score in one commit. Without a score (e.g. the student only moved to another level) the last score
     *  goes again, so a retry always carries both. */
    saveAndReport(state, score, max, done, force = false) {
      const p = last || {};
      last = { state, force, raw: stringify(state), score: score ?? p.score, max: max ?? p.max, done: done ?? p.done };
      return send(last);
    },
    retry() { return last ? send(last) : track(lms12.retry()); },
    finish() { lms12.finish(); },
  };
  function stringify(state) {
    let raw = JSON.stringify(state);
    if (raw.length > SUSPEND_MAX - 1 && fit) raw = JSON.stringify(fit(state, SUSPEND_MAX - 1));
    return raw;
  }
  const pack = (s) => stringify(s);
  const mine = () => ({ ...(last && last.state ? JSON.parse(JSON.stringify(last.state)) : read.state || {}), ...(rev ? { n: rev } : {}) });
  /** This copy cannot be used any more (its work would not be saved): it stays visible, its controls do not work, and the bar says why. */
  function stop(how) { if (locked) return; locked = true; note()?.[how](); for (const m of doc?.querySelectorAll?.('main') || []) m.inert = true; }
  function send({ raw, score, max, done, force }) {
    if (locked) return lastSaved;
    let r = OK;
    // (the page saves once as it opens: not when the server did not say what it holds, which may be more than this copy was given)
    if (first) { first = false; if (l.sure === false) return lastSaved; }
    if (lms12.canAsk && raw != null) {
      const g = (s) => { if (score == null) return null; const w = 100 * score / (max || 100), x = grade ? grade(s) : null; return { score: x ? Math.max(w, 100 * x.raw / x.max) : w, done: !!done || !!(x && x.done) }; };
      r = lms12.saveSafe({ mine: mine(), merge, pack, grade: g, force }); if (r.n > rev) rev = r.n;
      track(r); if (r.behind) stop('stale'); return lastSaved;
    }
    if (raw != null && score != null) r = lms12.saveAndReport(raw, score, max, !!done);
    else if (raw != null) r = lms12.save(raw);
    else if (score != null) r = lms12.report(score, max, !!done);
    return track(r);
  }
  function track(r) { lastSaved = r || OK; if (!quiet) note()?.saved(lastSaved); return lastSaved; }

  if (read.unreadable) note()?.unreadable();
  oneTab(`scorm:${storeKey}:${lms.learnerId}`, () => {
    stop('locked');
  });
  // looked at again, back on the network, or put back by the browser's Back button (`persisted`): is it still the newest copy?
  let at = 0;
  const look = (back = false) => {
    if (locked || !lms12.canAsk || !last || doc?.visibilityState === 'hidden') return; at = Date.now();
    const c = lms12.compare({ mine: mine(), merge, pack }); if (c.away) return;
    if (c.behind && back) lms12.reload(); else if (c.behind && !c.lacks) stop('stale'); else if (c.lacks || !lastSaved.ok) send(last); else if (back && c.r.state === 'unknown') lms12.reload();
  };
  win?.addEventListener?.('pageshow', (e) => { if (e.persisted) look(true); });
  win?.addEventListener?.('online', () => look()); win?.addEventListener?.('focus', () => { if (Date.now() - at > 20000) look(); }); doc?.addEventListener?.('visibilitychange', () => look());
  win?.addEventListener?.('pagehide', () => lms.finish());
  win?.addEventListener?.('beforeunload', (e) => { if (!lastSaved.ok && !locked) { e.preventDefault(); e.returnValue = ''; } });
  return lms;
}

/** A small seeded random generator (mulberry32) from any string, so each learner always gets the same data. */
export function seeded(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
