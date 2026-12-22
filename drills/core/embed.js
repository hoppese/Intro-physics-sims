// drills/core/embed.js: a core-skill round inside a Bridge page (afterclass/engine/roundframe.js is the other side).
// Opened as core/index.html?round=gra-2&embed=1 in a frame of the Bridge, from the Bridge's own package (same origin).
//
// The round NEVER talks to Moodle and never uses localStorage here: its store is the Bridge page. (engine/scorm.js
// finds Moodle's API by walking up the parent windows, so a round that connected itself would overwrite the Bridge's
// saved work and score.) The Bridge keeps the round's progress inside its own saved progress, so it follows the
// student from device to device.
//
// Messages (protocol v1; the pattern and checks of afterclass/engine/benchframe.js):
//   round -> Bridge  { source: 'round', v: 1, round, type: 'ready' }                    once, on opening
//                    { source: 'round', v: 1, round, type: 'state', state, score }      after every change
//                       score: { fraction 0-1 (the drill's own medal credit), medals: ['bronze' | 'silver' | 'gold' | null per required level],
//                                done, extra: [earned per extra-credit level] }
//                    { source: 'round', v: 1, round, type: 'size', height }             whenever the page's height changes
//                    { source: 'round', v: 1, round, type: 'video' }                    "show me the video on this skill"
//   Bridge -> round  { source: 'bridge', v: 1, round, type: 'load', state, seed, help } the saved progress (or null), the
//                                                                                       seed that picks the questions, and
//                      the help rule for a stuck student (engine/streak.js), or null: { after, credit, video, book, sprint }
//                      video: the title of the page's video on the skill ('' if none); book: the address to book a time
//                      with Seth; sprint: { [game]: the Weekly Sprint still to come that has it }
// Each side accepts a message only from the other's window (event.source) at its own origin ('null' from disk).
import { mountDrill } from '../engine/ui.js';
import * as S from '../engine/streak.js';

const OK = { ok: true };

/** The round's credit as the drill reports it: the mean of each required level's medal credit (0, 0.8, 0.9, 1); extra:
 *  for each extra-credit level, earned or not (they never change the fraction; rounds.js `required`). */
export function scoreOf(st, drill) {
  const R = S.requiredOf(drill, st.lv.length);
  const medals = st.lv.slice(0, R).map((_, i) => S.medal(st, drill, i));
  const fraction = medals.reduce((a, _, i) => a + S.creditOf(st, drill, i), 0) / R;
  return { fraction, medals: medals.map((m) => (m ? m.id : null)), done: medals.every((m, i) => !!m || S.helped(st, drill, i)), extra: S.extraEarned(st, drill) };
}

/** This page's origin as a message from it would carry it: 'null' from disk. */
export const originOf = (loc) => (loc && /^https?:$/.test(loc.protocol) ? loc.origin : 'null');

/** Is a message from the Bridge page that holds this round? Its window must be our parent, its origin ours. */
export function fromBridge(e, parentWin, selfOrigin, round) {
  const d = e && e.data;
  if (!parentWin || e.source !== parentWin) return false;
  if (!d || typeof d !== 'object' || d.source !== 'bridge' || d.v !== 1 || d.round !== round) return false;
  if (selfOrigin === 'null' || selfOrigin === 'file://') return e.origin === 'null' || e.origin === 'file://';
  return e.origin === selfOrigin;
}

/** The store engine/ui.js saves through: everything goes to the Bridge by postMessage; nothing is kept here. */
export function bridgeStore(drill, { state = null, seed, post }) {
  const save = (st) => { post({ type: 'state', state: st, score: scoreOf(st, drill) }); return OK; };
  return {
    inLMS: false, learnerId: seed, learnerName: '', unreadable: false, repaired: false, locked: false, saved: OK, embedded: true,
    load: () => state, save, saveAndReport: save,
    report: () => OK, retry: () => OK, finish() {},
  };
}

/** The help rule as the Bridge sent it, cleaned, or null. */
export function helpFrom(x) {
  if (!x || typeof x !== 'object' || !(x.after >= 1) || !(x.credit > 0 && x.credit < 1)) return null;
  const str = (s, n) => (typeof s === 'string' ? s.slice(0, n) : '');
  const sprint = {};
  for (const [g, name] of Object.entries(x.sprint && typeof x.sprint === 'object' ? x.sprint : {})) if (typeof name === 'string') sprint[g] = name.slice(0, 120);
  return { after: Math.floor(x.after), credit: +x.credit, video: str(x.video, 200), book: /^https:\/\//.test(x.book || '') ? str(x.book, 200) : '', sprint };
}

/** Start the round in its frame: say ready, wait for the saved progress, then play. */
export function startEmbed(drill, round, { win = globalThis.window, doc = globalThis.document, mount = mountDrill, wait = 5000 } = {}) {
  const parentWin = win.parent && win.parent !== win ? win.parent : null;
  const self = originOf(win.location);
  const target = self === 'null' ? '*' : self;
  const post = (msg) => { try { parentWin?.postMessage({ source: 'round', v: 1, round, ...msg }, target); } catch { /* gone */ } };
  const card = doc.querySelector('#card'), levels = doc.querySelector('#levels');
  const say = (t) => { if (levels) levels.hidden = true; if (card) card.textContent = t; };
  if (!drill) { say('This streak is not available.'); return null; }
  if (!parentWin) { say('This streak runs inside its Bridge page. Open the Bridge to play it.'); return null; }
  say('Loading the streak…');
  let started = false;
  const timer = setTimeout(() => { if (!started) say('This streak runs inside its Bridge page. If it does not start, reload the Bridge.'); }, wait);
  function onMessage(e) {
    if (started || !fromBridge(e, parentWin, self, round) || e.data.type !== 'load') return;
    started = true; clearTimeout(timer);
    if (levels) levels.hidden = false;
    const seed = typeof e.data.seed === 'string' && e.data.seed ? e.data.seed.slice(0, 120) : 'bridge';
    const state = e.data.state && typeof e.data.state === 'object' ? e.data.state : null;
    const help = helpFrom(e.data.help), d = help ? { ...drill, help } : drill;
    mount(d, { lms: bridgeStore(d, { state, seed, post }), onVideo: () => post({ type: 'video' }) });
    watchSize(win, doc, (height) => post({ type: 'size', height }));
  }
  win.addEventListener('message', onMessage);
  post({ type: 'ready' });
  return { onMessage };
}

/** Report the page's height whenever it changes (the Bridge sizes the frame to it, so nothing scrolls inside). */
function watchSize(win, doc, send) {
  let last = 0;
  const measure = () => {
    const H = Math.ceil(doc.documentElement.getBoundingClientRect().height);
    if (H > 0 && Math.abs(H - last) > 1) { last = H; send(H); }
  };
  measure();
  if (win.ResizeObserver) { const ro = new win.ResizeObserver(measure); ro.observe(doc.documentElement); ro.observe(doc.body); }
  win.addEventListener('load', measure);
  win.setInterval?.(measure, 1000);   // (fonts and pictures that settle late)
}
