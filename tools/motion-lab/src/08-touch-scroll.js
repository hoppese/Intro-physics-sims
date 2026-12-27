// =====================================================================
// TouchScroll -- one finger on a bench's picture, when the bench is part of a page.
// The picture used to keep every swipe for itself, so on a phone the page stood still and the view slid away instead.
// Now one finger moves only what can be dragged; anywhere else the swipe scrolls the page, and the view stays where it
// is (two fingers still move and zoom it). Opened by itself, a bench is unchanged.
//   TouchScroll.use(canvas, (e) => what is under this finger:
//     true    something that is dragged: the finger is the bench's
//     'side'  dragged from side to side (a cart, a time graph, a turning view): up and down still scrolls the page
//     false   nothing: the swipe is the page's)
// Master copy: tools/touch-scroll.js. The benches carry it as src/08-touch-scroll.js; keep every copy identical to this one.
// =====================================================================
class TouchScroll {
  static CSS = 'canvas[data-touch-scroll]{touch-action:pan-y !important}';
  static framed() { try { return window.self !== window.top; } catch (e) { return true; } }
  static use(canvas, under) { if (!canvas || !canvas.setAttribute || !TouchScroll.framed()) return null; if (canvas.__touchScroll) { canvas.__touchScroll.under = under; return canvas.__touchScroll; }
    if (!document.getElementById('ts-css')) { const s = document.createElement('style'); s.id = 'ts-css'; s.textContent = TouchScroll.CSS; document.head.appendChild(s); }
    canvas.setAttribute('data-touch-scroll', ''); return (canvas.__touchScroll = new TouchScroll(canvas, under, window)); }
  constructor(canvas, under, win) { this.under = under; this.canvas = canvas; this.fingers = new Set(); this.kind = false;
    // (on the window, before the bench's own listeners: a move that is the page's never reaches them; a tap still does)
    win.addEventListener('pointerdown', (e) => this.down(e), true); win.addEventListener('pointermove', (e) => this.move(e), true);
    for (const t of ['pointerup', 'pointercancel']) win.addEventListener(t, (e) => this.fingers.delete(e.pointerId), true);
    // (refusing the touch is what keeps the page still while something is dragged)
    canvas.addEventListener('touchstart', (e) => { if (e.cancelable && (this.kind === true || (e.touches && e.touches.length > 1))) e.preventDefault(); }, { passive: false }); }
  down(e) { if (e.pointerType !== 'touch' || e.target !== this.canvas) return; if (!this.fingers.size) { try { this.kind = this.under(e); } catch (err) { this.kind = false; } } this.fingers.add(e.pointerId); }
  move(e) { if (e.pointerType === 'touch' && this.fingers.size === 1 && this.fingers.has(e.pointerId) && !this.kind) e.stopImmediatePropagation(); }
}
