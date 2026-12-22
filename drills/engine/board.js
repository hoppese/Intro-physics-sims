// drills/engine/board.js: a small client for the Weekly Sprint board (a Cloudflare Worker, intro-physics-i/board/;
// its API contract is in board/README.md).
// Every call answers { ok: true, data } or { ok: false, why, network?, refused?, status? }; it never throws, so a board
// that is down or slow can never break the drill. `why` is a plain sentence that can be shown to the student.
// network: true means the request may not have arrived (worth trying again); refused: true means the board said no
// (a 4xx answer: trying the same thing again will not help).
//
// The board's address is one constant. Only when the page itself is on localhost or 127.0.0.1 may a ?board= query
// point it at a local board (and only at http(s)://localhost or 127.0.0.1); it is never honored anywhere else.

export const BOARD = 'https://board.sethhopper.com';
export const TIMEOUT = 8000; // ms

const LOCAL = /^(localhost|127\.0\.0\.1)$/;
const LOCAL_URL = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?\/?$/;

/** True when the page is served from this computer (testing). */
export const isLocal = (loc = globalThis.location) => { try { return !!loc && LOCAL.test(loc.hostname); } catch { return false; } };

/** The board's address for this page: the constant, or a local ?board= override on a local page. */
export function boardBase(loc = globalThis.location, ls = globalThis.localStorage) {
  try {
    if (isLocal(loc)) {
      // (a Weekly Sprint package inside the LOCAL test Moodle cannot be given a query: there the same override may sit
      // in this site's localStorage, key 'drill-board-test'; it too is honored only on a local page, for a local board)
      const o = new URLSearchParams(loc.search).get('board') || (() => { try { return ls?.getItem('drill-board-test') || ''; } catch { return ''; } })();
      if (o && LOCAL_URL.test(o)) return o.replace(/\/$/, '');
    }
  } catch { /* the constant */ }
  return BOARD;
}

export function boardClient({ base = boardBase(), fetchFn = globalThis.fetch, timeout = TIMEOUT } = {}) {
  async function call(method, path, body) {
    if (typeof fetchFn !== 'function') return { ok: false, network: true, why: 'The board could not be reached.' };
    const ctl = typeof AbortController === 'function' ? new AbortController() : null;
    let timedOut = false, t2 = 0;
    const t = setTimeout(() => { timedOut = true; ctl?.abort(); }, timeout);
    try {
      const init = { method, signal: ctl?.signal, credentials: 'omit', cache: 'no-store' };
      if (body) { init.headers = { 'Content-Type': 'application/json' }; init.body = JSON.stringify(body); }
      const res = await Promise.race([fetchFn(base + path, init),
        new Promise((_, no) => { t2 = setTimeout(() => { timedOut = true; no(new Error('timeout')); }, timeout + 50); })]); // (a fetch that ignores the signal)
      let data = null;
      try { data = await res.json(); } catch { data = null; }
      if (!res.ok) {
        const why = data && typeof data.error === 'string' && data.error.trim() ? data.error.trim().slice(0, 300) : `The board answered with an error (${res.status}).`;
        return res.status >= 400 && res.status < 500 ? { ok: false, refused: true, status: res.status, why } : { ok: false, network: true, status: res.status, why };
      }
      if (!data || typeof data !== 'object') return { ok: false, network: true, status: res.status, why: 'The board sent an answer that could not be read.' };
      return { ok: true, data };
    } catch {
      return { ok: false, network: true, why: timedOut ? 'The board did not answer in time.' : 'The board could not be reached.' };
    } finally { clearTimeout(t); clearTimeout(t2); }
  }
  const q = encodeURIComponent;
  return {
    base,
    now: (drill) => call('GET', `/api/now?drill=${q(drill)}`),
    join: (event, token, link) => call('POST', '/api/join', { event, ...(token ? { token } : {}), ...(link ? { link } : {}) }),
    start: (event, token) => call('POST', '/api/start', { event, token }),
    finish: (event, token, run, { streak, right, asked }) => call('POST', '/api/finish', { event, token, run, streak, right, asked }),
    board: (event) => call('GET', '/api/board' + (event ? `?event=${q(event)}` : '')),
  };
}

// ---------------------------------------------------------------------------------------------- the grade-page link
// The grade service (grades/) can hand the page a short-lived signed LINK TOKEN for the student it has identified in
// Moodle; sent with join, it makes the player that student's linked player, so the badges reach their My grade page.
// It arrives in the address (?link=...) or in the thin shell's init message ({ type: 'init', boardLink }). Without
// one the sprint is anonymous, exactly as before (prizes by claim code).

/** The shape of a link token: <payload>.<signature>, base64url (the board checks the signature). */
export const LINK_RE = /^[A-Za-z0-9_-]{10,300}\.[A-Za-z0-9_-]{20,100}$/;
/** The only pages allowed to pass a link by message: Moodle (the shell is served from Moodle). */
export const LINK_ORIGINS = ['https://moodle.earlham.edu'];

/** The link token in the address, or ''. It is taken out of the address at once (history.replaceState), so it does
 *  not stay in the browser's history or travel with a copied link. */
export function linkFromUrl(loc = globalThis.location, hist = globalThis.history) {
  try {
    const u = new URL(loc.href);
    const t = u.searchParams.get('link');
    if (!t) return '';
    u.searchParams.delete('link');
    try { hist?.replaceState?.(hist.state, '', u.pathname + u.search + u.hash); } catch { /* the address stays as it is */ }
    return LINK_RE.test(t) ? t : '';
  } catch { return ''; }
}

/** Waits for the shell's init message with a link token: only from the parent window, only from LINK_ORIGINS (or any
 *  localhost when this page is itself local). Calls onLink(token) once. Returns a function that stops listening. */
export function listenForLink(onLink, { win = globalThis.window, origins = LINK_ORIGINS } = {}) {
  if (!win || typeof win.addEventListener !== 'function') return () => {};
  const local = isLocal(win.location);
  const h = (e) => {
    if (!e || e.source !== win.parent || win.parent === win) return;
    if (!origins.includes(e.origin) && !(local && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(e.origin))) return;
    const d = e.data;
    if (!d || d.type !== 'init' || typeof d.boardLink !== 'string' || !LINK_RE.test(d.boardLink)) return;
    win.removeEventListener('message', h);
    onLink(d.boardLink);
  };
  win.addEventListener('message', h);
  return () => win.removeEventListener('message', h);
}
