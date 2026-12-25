// drills/engine/size.js: a drill or a streak in a frame says how tall it is, so the page around it can make the frame as
// tall as its content and nothing scrolls inside (core/embed.js for a Bridge's own streaks; ui.js for a practice drill).

/** Report the page's height whenever it changes: another level, the feedback, a phone turned. */
export function watchSize(win, doc, send) {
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

/** A practice drill in a frame of any page (a Bridge, a study page: afterclass/engine/drillframe.js listens). The message
 *  carries only the height, so it may go to any address. Nothing happens when the drill is a page of its own. */
export function tellParent(win = globalThis.window, doc = globalThis.document) {
  if (!win?.parent || win.parent === win) return false;
  watchSize(win, doc, (height) => { try { win.parent.postMessage({ source: 'drill', v: 1, type: 'size', height }, '*'); } catch { /* gone */ } });
  return true;
}
