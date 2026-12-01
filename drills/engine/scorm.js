// drills/engine/scorm.js: a copy of prelabs/engine/scorm.js from the intro-physics-i repo, unchanged below. SCORM 1.2 (Moodle's SCORM activity). Finds the LMS's API object in a parent frame, reads the
// learner's id (to seed their data), saves and restores progress in cmi.suspend_data (4096 characters at most in
// SCORM 1.2), and reports the score. Outside an LMS (opened as a plain page) it keeps progress in localStorage.

function findAPI(win) {
  for (let i = 0; win && i < 10; i++) {
    try { if (win.API) return win.API; } catch { /* another origin */ }
    if (win === win.parent) break;
    win = win.parent;
  }
  try { if (window.opener && window.opener.API) return window.opener.API; } catch { /* no opener */ }
  return null;
}

export function connect(storeKey) {
  const api = findAPI(window);
  let ok = false;
  if (api) { try { ok = api.LMSInitialize('') === 'true' || api.LMSInitialize('') === true; } catch { ok = false; } }
  const get = (k) => { try { return ok ? String(api.LMSGetValue(k) ?? '') : ''; } catch { return ''; } };
  const set = (k, v) => { try { if (ok) api.LMSSetValue(k, String(v)); } catch { /* ignore */ } };
  const commit = () => { try { if (ok) api.LMSCommit(''); } catch { /* ignore */ } };
  let local = {};
  if (!ok) { try { local = JSON.parse(localStorage.getItem(storeKey) || '{}'); } catch { local = {}; } }
  const lms = {
    inLMS: ok,
    learnerId: ok ? get('cmi.core.student_id') : (local.learnerId || (local.learnerId = 'guest-' + Math.random().toString(36).slice(2, 8))),
    learnerName: ok ? get('cmi.core.student_name') : '',
    load() {
      const raw = ok ? get('cmi.suspend_data') : local.state;
      try { return raw ? JSON.parse(raw) : null; } catch { return null; }
    },
    save(state) {
      const raw = JSON.stringify(state);
      if (ok) {
        if (raw.length > 4000) console.warn('progress is too long for SCORM 1.2 suspend_data', raw.length);
        set('cmi.suspend_data', raw.slice(0, 4096)); commit();
      } else { local.state = raw; try { localStorage.setItem(storeKey, JSON.stringify(local)); } catch { /* private window */ } }
    },
    /** score 0..max; status: 'incomplete' until everything has been tried, then 'completed' (Moodle grades by the score). */
    report(score, max, done) {
      set('cmi.core.score.min', 0); set('cmi.core.score.max', max); set('cmi.core.score.raw', Math.round(score * 100) / 100);
      set('cmi.core.lesson_status', done ? 'completed' : 'incomplete'); commit();
    },
    finish() { try { if (ok) { api.LMSFinish(''); } } catch { /* ignore */ } },
  };
  addEventListener('pagehide', () => lms.finish());
  return lms;
}

/** A small seeded random generator (mulberry32) from any string, so each learner always gets the same data. */
export function seeded(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
