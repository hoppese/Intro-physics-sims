// afterclass/engine/savenotice.js: the bar at the top of the page when saving to Moodle goes wrong, with its
// "Try saving again" button. ONE copy, used by the Bridges (page.js), the drills and the pre-labs
// (drills/engine/scorm.js; drills/engine/savenotice.js and prelabs/engine/savenotice.js are links to this file).
// Each page styles the classes .ac-alert, .ac-alert.bad / .good / .locked / .offline in its own CSS.
//
//   const n = mountSaveNotice({ retry: async () => savedResult, what: 'homework' })
//   n.saved(result, fromRetry)   result = { ok } from a save; a failure shows the red bar with the retry button
//   n.locked()                   this copy is open in another tab and has stopped saving
//   n.closed()                   the due time came while the page was open: it has stopped taking answers
//   n.offline(html)              not opened from Moodle (or Moodle could not be reached at the start)
//   n.unreadable()               saved work is there but cannot be read
// No imports, so the drills and pre-labs (plain ES modules, not bundled) can load it as it is.

export const MESSAGES = {
  bad: '<b>Not saved.</b> Moodle did not confirm your last answer, so it is <b>not in the grade book yet</b>. '
    + 'Do not close this page. Check your internet connection, then press “Try saving again”. If it still fails, your Moodle login may have '
    + 'run out: write down your answer, reload the page (log in again if Moodle asks), and enter it again. Tell your instructor if it keeps happening.',
  saving: 'Saving…',
  savedRetry: 'Saved: your work is in Moodle now.',
  savedAgain: 'Saved again: your work is in Moodle now.',
  locked: (what) => `<b>This ${what} is open in another tab or window.</b> This copy has stopped saving, so the two copies cannot overwrite each other. Work in the other one, or reload this tab to work here instead.`,
  closed: (what) => `<b>This ${what} has closed: its due time has come.</b> Everything you answered before then is saved in Moodle and counts. Nothing more can be answered here.`,
  unreadable: '<b>Your saved work could not be read back from Moodle.</b> Your grade so far is still in Moodle. Please tell your instructor before you answer anything here.',
  noConnection: (what) => `<b>Not connected to Moodle.</b> This ${what} could not start saving to Moodle, so nothing you do here is in the grade book. Reload the page (log in again if Moodle asks). Tell your instructor if it keeps happening.`,
  retry: 'Try saving again',
};

export function mountSaveNotice({ retry, what = 'homework', doc = globalThis.document } = {}) {
  const el = (tag, cls) => { const e = doc.createElement(tag); if (cls) e.className = cls; return e; };
  const box = el('div', 'ac-alert'); box.setAttribute('role', 'alert'); box.hidden = true;
  const text = el('p');
  const btn = el('button', 'btn primary'); btn.type = 'button'; btn.textContent = MESSAGES.retry; btn.hidden = true;
  box.append(text, btn);
  doc.body.prepend(box);
  let state = '', timer = null;
  const show = (kind, msg, canRetry = false) => { clearTimeout(timer); state = kind; box.hidden = false; box.className = 'ac-alert ' + kind; text.innerHTML = msg; btn.hidden = !canRetry; };
  const hide = () => { state = ''; box.hidden = true; };
  btn.addEventListener('click', async () => {
    if (!retry) return;
    btn.disabled = true; text.innerHTML = MESSAGES.saving;
    try { api.saved(await retry(), true); } catch { api.saved({ ok: false }, true); } finally { btn.disabled = false; }
  });
  const api = {
    box,
    saved(r, fromRetry = false) {
      if (!r || state === 'locked' || state === 'offline') return;
      if (!r.ok) show('bad', MESSAGES.bad, !!retry);
      else if (state === 'bad') {
        show('good', fromRetry ? MESSAGES.savedRetry : MESSAGES.savedAgain);
        timer = setTimeout(() => { if (state === 'good') hide(); }, 6000); timer?.unref?.();
      }
    },
    locked() { show('locked', MESSAGES.locked(what)); },
    /** The due time came while the page was open: the same quiet bar, and nothing after it changes it. */
    closed() { show('locked', MESSAGES.closed(what)); },
    offline(msg) { show('offline', msg); },
    unreadable() { show('bad', MESSAGES.unreadable); },
    get state() { return state; },
  };
  return api;
}

/** Two copies of the same page for the same student (two tabs of one browser) would each save over the other. The
 *  newest copy wins: the older one hears it open, calls onLock() and stops saving. Returns false when the browser
 *  cannot tell (no BroadcastChannel). */
export function oneTab(name, onLock) {
  if (typeof BroadcastChannel !== 'function') return false;
  let ch; try { ch = new BroadcastChannel(name); } catch { return false; }
  try { ch.unref?.(); } catch { /* browsers have no unref (Node, in the tests, would wait for the channel) */ }
  const me = Math.random().toString(36).slice(2);
  let done = false;
  ch.onmessage = (e) => { if (!done && e.data && e.data.type === 'open' && e.data.who !== me) { done = true; onLock(); } };
  ch.postMessage({ type: 'open', who: me });
  return true;
}
