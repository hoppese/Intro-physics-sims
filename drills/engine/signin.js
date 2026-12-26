// drills/engine/signin.js: from a page inside Moodle, the student's sign-in to the course board (their avatar, their Weekly
// Sprint player). Used by the weekly Sprint packages (weekly.js), the avatar on a Bridge (afterclass/engine/companion.js)
// and the My grade page (grades/src/moodle-ring-client.js); no imports, so the last two can take this file as text.
//
//   the page knows the Moodle username -> the grade service answers with a sign-in link good for ten minutes
//   (POST /api/board-link, grades/README.md) -> the board says who that is there: { token, avatar, phase }.
//
// The grade service answers only pages of the course's Moodle. The username goes to it alone, never to the board, and is
// kept nowhere. Every call here answers null (or '') when a service is away: a page never waits for it or shows an error.

export const SIGNIN_LIFE = 8 * 60000;                     // a link is used for eight of its ten minutes
const LINK = /^[A-Za-z0-9_-]{10,300}\.[A-Za-z0-9_-]{20,100}$/, WAIT = 8000;

/** cfg: { signin: the grade service's /api/board-link, grades: the course there ("phys125-s27"), service: the board,
 *  course: the course there ("phys1") }. who(): the Moodle username, or a promise of it. */
export function signIn(cfg, who, { fetchFn = (...a) => globalThis.fetch(...a), now = Date.now } = {}) {
  let kept = null, asking = null;
  async function post(url, body) {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), WAIT);
    try {
      const r = await fetchFn(url, { method: 'POST', signal: stop.signal, credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      return r.ok ? await r.json() : null;
    } catch { return null; } finally { clearTimeout(t); }
  }
  const fresh = () => (kept && now() - kept.at < SIGNIN_LIFE ? kept.link : '');
  const S = {
    fresh,
    /** why the last link did not come: '' | 'away' (no answer) | 'unknown' (the course does not have this student) */
    why: '',
    async link() {
      if (fresh()) return fresh();
      asking ||= (async () => {
        const at = now(); let id = '';
        try { id = await who(); } catch { id = ''; }
        const d = id ? await post(cfg.signin, { course: cfg.grades, studentId: String(id) }) : null;
        const ok = !!d && typeof d.boardLink === 'string' && LINK.test(d.boardLink);
        S.why = ok ? '' : d ? 'unknown' : 'away'; kept = ok ? { link: d.boardLink, at } : null;
      })().finally(() => { asking = null; });
      await asking;
      return fresh();
    },
    /** Who the student is on the board: { token, avatar, phase } or null. Asking never counts as being in class. */
    async mine() {
      const link = await S.link(), d = link ? await post(`${cfg.service}/api/avatar/mine`, { link, course: cfg.course }) : null;
      if (link && !d) S.why = 'away';
      return d && typeof d.token === 'string' ? d : null;
    },
    page: (link) => `${cfg.service}/avatar?${new URLSearchParams({ course: cfg.course, link })}`,
    /** From a click: the avatar page in a new tab, signed in. With a link at hand it opens at once; otherwise the tab
     *  opens empty first (a tab opened after waiting would be blocked) and is closed again if no link comes. */
    async open(win = globalThis.window) {
      if (fresh()) { win.open(S.page(fresh()), '_blank', 'noopener'); return true; }
      const tab = win.open('', '_blank');
      if (tab) try { tab.opener = null; } catch { /* no matter */ }
      const link = await S.link();
      if (!link) { try { tab?.close(); } catch { /* no matter */ } return false; }
      if (tab) tab.location.replace(S.page(link)); else win.open(S.page(link), '_blank', 'noopener');
      return true;
    },
  };
  return S;
}
/** What to tell a student whose avatar page did not open. */
export const signInTrouble = (why) => (why === 'unknown' ? 'The course does not have you on its list yet. Please tell your teacher.' : 'The avatar page did not answer. Please try again in a minute.');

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
/** The student as this browser remembers them, for the picture on the course home (journey/src/embed-logic.mjs keptMe reads
 *  it): localStorage on the Moodle site, key "journey-me:u<Moodle user id>", one entry a course. */
export const meKeyFor = (uid) => `journey-me:u${uid}`;
export function withPlayer(raw, course, token, avatar, day) {
  let all = {};
  try { const v = JSON.parse(raw || '{}'); if (v && typeof v === 'object' && !Array.isArray(v)) all = v; } catch { all = {}; }
  if (/^[a-z0-9-]{1,20}$/.test(course || '') && /^[A-Za-z0-9_-]{22}$/.test(token || '')) all[course] = { t: token, a: avatar && typeof avatar === 'object' ? avatar : null, d: day };
  return JSON.stringify(all);
}
const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function rememberMe(uid, course, token, avatar, ls = globalThis.localStorage) {
  if (!(uid > 0)) return;
  try { const k = meKeyFor(uid), old = ls?.getItem(k), v = withPlayer(old, course, token, avatar, localDay()); if (v !== old) ls?.setItem(k, v); } catch { /* private window */ }
}
/** The avatar remembered for this student, or null. */
export function rememberedAvatar(uid, course, ls = globalThis.localStorage) {
  try { return (uid > 0 && JSON.parse(ls?.getItem(meKeyFor(uid)) || '{}')[course]?.a) || null; } catch { return null; }
}
