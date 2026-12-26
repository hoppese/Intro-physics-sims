// drills/engine/question.js: one question on the page (the prompt, the picture, the answer input, the Check and Next
// buttons, the feedback box) and the marking after an answer. Shared by the ordinary drill (ui.js) and the weekly
// sprint (sprintui.js), so both show and check questions exactly the same way.
import { makeScene, S } from './scene.js';
import { mountArrows } from './arrow.js';
import { mountRays } from './ray.js';
import { mountSketch, mountPoint, mountTrack } from './shape.js';
import { mountSort } from './sort.js';
import { mountPick } from './pick.js';
import { mountPlot } from './plot.js';
import { mountBars } from './bars.js';
import { mountSteps } from './steps.js';
import { describe, arrowSaid } from './describe.js';

/** A small element maker: h('p', { class: 'x', onclick: f }, 'text', child, ...). */
export const h = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'html') e.innerHTML = v; else if (v != null && v !== false) e.setAttribute(k, v === true ? '' : v); }
  for (const k of kids.flat()) if (k != null && k !== false) e.append(k instanceof Node ? k : document.createTextNode(String(k)));
  return e;
};

/** Build question q of level lv. opts: { onSubmit() (Check pressed, or Enter), ids (true: the ids the ordinary drill
 *  uses: #answer, #check, #next, #fb) }. Returns { form, input, scene, fb, live, checkBtn, nextBtn }. Nothing is
 *  put on the page: the caller places `form`, then calls view.paint() to draw the picture and the input. */
export function mountQuestion(q, lv, { onSubmit, ids = true } = {}) {
  const id = (s) => (ids ? s : null);
  // q.phone(): the same question laid out for a narrow screen (energybars: the chart under the situation, not beside it)
  if (q.phone && globalThis.matchMedia?.('(max-width: 560px)').matches) { const p = q.phone(); Object.assign(q, p, { input: { ...q.input, ...p.input }, phone: null }); }
  const form = h('form', { class: 'qform', novalidate: true, onsubmit: (e) => { e.preventDefault(); onSubmit?.(); } });
  const fb = h('div', { class: 'fb', id: id('fb'), 'aria-live': 'polite' });
  const live = h('p', { class: 'sr', 'aria-live': 'polite' });
  form.append(h('p', { class: 'prompt', html: q.prompt }));
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'pic'); svg.setAttribute('aria-label', q.alt || (q.scene ? describe(q.scene) : 'The picture for this question'));
  // a picture the student draws on is an `application`: a screen reader then passes the arrow keys on to its dots, and does not use
  // them to walk through the text
  svg.setAttribute('role', DRAWN_ON_PICTURE.has(q.input.type) ? 'application' : 'img');
  const fig = h('figure', { class: 'fig' }, svg);
  const checkBtn = h('button', { type: 'submit', class: 'btn primary', id: id('check') }, 'Check');
  const nextBtn = h('button', { type: 'button', class: 'btn', id: id('next'), hidden: true }, 'Next question');
  const ans = h('div', { class: 'answer', id: id('answer') });
  // q.given (optional): what the question gives, one quantity per line (HTML, or { html, note: true } for a short note
  // such as "Read it from the picture"), shown large at the top of the right-hand column; on a phone it sits between
  // the picture and the answer. Questions without it look as before.
  const given = Array.isArray(q.given) && q.given.length
    ? h('div', { class: 'given', role: 'group', 'aria-label': 'Given' }, h('p', { class: 'ghead' }, 'Given'),
      ...q.given.map((g) => (typeof g === 'string' ? h('p', { class: 'gline', html: g }) : h('p', { class: 'gline' + (g.note ? ' gnote' : ''), html: g.html }))))
    : null;
  // the feedback opens where the Check button was, above Next question, so it is read before Next is pressed (on a phone it
  // used to open under Next, often below the screen)
  const actions = h('div', { class: 'actions' }, checkBtn, nextBtn);
  const side = h('div', { class: 'side' }, given, ans, fb, actions, live);
  form.append(h('div', { class: 'qbody' + (q.scene ? '' : ' nofig') }, q.scene ? fig : null, side));
  const view = { form, fb, live, actions, checkBtn, nextBtn, input: null, scene: null };

  // the picture and the input need the svg on the page (sizes), so they are drawn once the form is placed
  view.paint = () => {
    if (q.scene) svg.style.setProperty('--w', ((q.view[2] - q.view[0]) * S).toFixed(0)); // drill.css: the lettering's smallest size on a phone
    const scene = q.scene ? makeScene(svg, q.view, { zoom: q.zoom }) : null; // a question may have no picture
    if (scene?.zoomable) {
      // a picture to zoom and slide: + and - and "whole view" buttons in its corner (the wheel, a pinch and a drag also work)
      fig.classList.add('zoomable');
      const zb = (label, title, fn) => h('button', { type: 'button', class: 'zbtn', title, 'aria-label': title, onclick: fn }, label);
      fig.append(h('div', { class: 'zoombox' }, zb('+', 'Zoom in', () => scene.zoomBy(1.4)), zb('−', 'Zoom out', () => scene.zoomBy(1 / 1.4)), zb('⟲', 'Back to the first view', () => scene.resetView())));
    }
    scene?.draw(q.scene);
    let input = null;
    if (q.input.type === 'arrows') {
      // q.input.zero (optional): a toggle button for "the answer is zero"; pressing it removes any arrow, drawing an arrow
      // releases it, and nothing counts as zero unless it is pressed. q.input.exclusive: one arrow among the slots.
      let zero = null;
      const arrows = mountArrows(scene, q.input.slots, { live, exclusive: q.input.exclusive, onSubmit: () => form.requestSubmit(),
        onChange: () => { if (zero?.on && Object.values(arrows.value()).some(Boolean)) zero.set(false); },
        describe: arrowSaid });
      input = arrows;
      fig.classList.add('drawable');
      ans.append(h('p', { class: 'hint' }, q.input.hint || (q.input.slots.length > 1
        ? 'Drag from the dot along one axis, then along the other, to draw each arrow. Drag an arrow\'s tip to change it.'
        : 'Drag from the dot to draw the arrow. Drag again to change it.')),
      h('p', { class: 'hint small' }, `Keyboard: Tab to the dot, then use the arrow keys (${q.input.slots.some((x) => x.axis != null && x.step === 0.5) ? 'one press is half a square, ' : ''}Shift for bigger steps); Enter checks.`));
      if (q.input.zero) {
        const btn = h('button', { type: 'button', class: 'btn zero', 'aria-pressed': 'false' }, q.input.zero);
        const note = h('p', { class: 'hint small zeronote' });
        zero = { on: false, set(on) {
          zero.on = on; btn.setAttribute('aria-pressed', String(on)); btn.classList.toggle('on', on);
          note.textContent = on ? 'Your answer: zero. Draw an arrow instead if you change your mind.' : '';
          if (on) arrows.clear();
          live.textContent = on ? 'Answer set to zero.' : '';
        } };
        btn.addEventListener('click', () => zero.set(!zero.on));
        ans.append(h('div', { class: 'zerobox' }, h('span', { class: 'hint small' }, 'Or, if there is no arrow to draw:'), btn), note);
        input = { ...arrows, value: () => ({ ...arrows.value(), zero: zero.on }), lock() { arrows.lock(); btn.disabled = true; } };
      }
    } else if (q.input.type === 'rays') {
      // light rays drawn from dots (engine/ray.js); q.input.marker adds a marker for "where is the image?", and the
      // level's extras(q, answer) draws helper shapes (dashed back-extensions) as the student draws
      input = mountRays(scene, q.input.slots, { view: q.view, live, marker: q.input.marker, onSubmit: () => form.requestSubmit(),
        extras: lv.extras ? (a) => lv.extras(q, a) : null });
      fig.classList.add('drawable');
      ans.append(h('p', { class: 'hint' }, q.input.hint || 'Drag from the dot: the ray follows your finger. Drag again to change it.'),
        h('p', { class: 'hint small' }, 'Keyboard: Tab to the dot, press an arrow key, then Left and Right turn the ray (Shift for 10°); Enter checks.'));
    } else if (q.input.type === 'sketch') {
      // shape a graph by moving its points (engine/shape.js)
      input = mountSketch(scene, q.input, { live, onSubmit: () => form.requestSubmit() });
      fig.classList.add('drawable');
      ans.append(h('p', { class: 'hint' }, q.input.hint || 'Drag across the graph to sketch it: each dot follows your finger. Drag again to change it.'),
        h('p', { class: 'hint small' }, 'Keyboard: Tab to a dot; Up and Down move it (Shift for bigger steps), Left and Right go to the next dot; Enter checks.'));
    } else if (q.input.type === 'plot') {
      // draw a graph against time in pieces (engine/plot.js): motion graphs
      input = mountPlot(scene, q.input, { live, onSubmit: () => form.requestSubmit() });
      fig.classList.add('drawable');
      ans.append(h('p', { class: 'hint' }, q.input.hint || 'Drag across the graph to draw it: each dot follows your finger. Drag again to change it.'),
        h('p', { class: 'hint small' }, 'Keyboard: Tab to a dot; Up and Down move it (Shift for bigger steps), Left and Right go to the next dot; Enter checks.'));
    } else if (q.input.type === 'point') {
      input = mountPoint(scene, q.input, { live, onSubmit: () => form.requestSubmit() });
      fig.classList.add('drawable');
      ans.append(h('p', { class: 'hint' }, q.input.hint || 'Tap or drag to put the dot on the graph.'),
        h('p', { class: 'hint small' }, (scene.zoomable ? 'Drag to slide the sky; scroll, pinch or use + and − to zoom. ' : '') + 'Keyboard: Tab to the dot, then use the arrow keys (Shift for bigger steps); Enter checks.'));
    } else if (q.input.type === 'track') {
      // slide a marker along a row of stops; the side shows the answer in words as it moves
      const said = h('p', { class: 'readout', 'aria-hidden': 'true', html: q.input.idle || 'Drag the marker.' });
      input = mountTrack(scene, q.input, { live, onSubmit: () => form.requestSubmit(), onChange: (st) => { said.innerHTML = st.say || String(st.v); said.classList.add('on'); } });
      fig.classList.add('drawable');
      ans.append(said, h('p', { class: 'hint' }, q.input.hint || 'Drag the marker along the line.'),
        h('p', { class: 'hint small' }, 'Keyboard: Tab to the marker, then Left and Right; Enter checks.'));
    } else if (q.input.type === 'bars') {
      // drag bars up or down to their heights (engine/bars.js): energy bar charts, a new bar beside an old one
      input = mountBars(scene, q.input, { live, onSubmit: () => form.requestSubmit() });
      fig.classList.add('drawable');
      ans.append(h('p', { class: 'hint' }, q.input.hint || 'Drag each bar up or down to its height.'),
        h('p', { class: 'hint small' }, 'Keyboard: Tab to a bar; Up and Down change it (Shift for bigger steps), Left and Right go to the next bar; Enter checks.'));
    } else if (q.input.type === 'sort') {
      // drag a card into a box (engine/sort.js): plain HTML, so it also works on questions with no picture
      input = mountSort(ans, q.input, { live, onSubmit: () => form.requestSubmit() });
      ans.append(h('p', { class: 'hint small' }, q.input.hint || 'Drag a card into a box, or tap the card and then the box. Keyboard: Tab to a card, then the arrow keys; Enter checks.'));
    } else if (q.input.type === 'pick') {
      // tap one part of an equation, or one line (engine/pick.js): no card to drag
      input = mountPick(ans, q.input, { live, onSubmit: () => form.requestSubmit() });
      ans.append(h('p', { class: 'hint small' }, q.input.hint || 'Tap one, then Check. Keyboard: Tab, then the arrow keys to move and Space to choose; Enter checks.'));
    } else if (q.input.type === 'steps') {
      // rearrange an equation one move at a time (engine/steps.js): plain HTML, no picture
      input = mountSteps(ans, q.input, { live, onSubmit: () => form.requestSubmit() });
      ans.append(h('p', { class: 'hint small' }, q.input.hint || 'Pick what to do to both sides, then what to do it with (or the other way round). You do the same thing to both whole sides each time, so no move is wrong; you have 10 moves. Swapping the sides is free.'));
    } else if (q.input.type === 'choice') {
      const fs = h('fieldset', { class: 'choices' + (q.input.tiles ? ' tiles' : '') }, h('legend', { class: 'sr' }, 'Choose one'));
      q.input.options.forEach((o, k) => fs.append(h('label', { class: 'opt' }, h('input', { type: 'radio', name: 'pick', value: k }), h('span', { html: o }))));
      ans.append(fs);
      if (scene?.zoomable) ans.append(h('p', { class: 'hint small' }, 'Drag to slide the sky; scroll, pinch or use + and − to zoom.'));
      input = { value: () => { const r = fs.querySelector('input:checked'); return r ? +r.value : null; }, lock() { fs.querySelectorAll('input').forEach((x) => { x.disabled = true; }); }, focus() { fs.querySelector('input')?.focus(); } };
    } else if (q.input.type === 'numbers') {
      const box = h('div', { class: 'nums' });
      const field = (f) => h('input', { type: 'text', name: f.id, autocomplete: 'off', spellcheck: 'false', autocapitalize: 'off', size: 8, 'aria-label': f.aria || (f.id === 'x' ? 'x-component' : 'y-component') });
      if (q.input.equation) {
        // the boxes inside an equation (q.input.equation holds {{id}} for each field): ⟨[ ], [ ]⟩ N or ([ ] x̂ + [ ] ŷ) N
        box.classList.add('eqnums');
        const line = h('p', { class: 'numeq' });
        for (const part of q.input.equation.split(/(\{\{\w+\}\})/)) {
          const m = part.match(/^\{\{(\w+)\}\}$/), f = m && q.input.fields.find((x) => x.id === m[1]);
          if (f) line.append(field(f)); else if (part) line.append(h('span', { html: part }));
        }
        box.append(line);
      } else {
        for (const f of q.input.fields) box.append(h('label', { class: 'num' }, h('span', { class: 'nl', html: f.label }), field(f), h('span', { class: 'nu' }, f.unit)));
      }
      ans.append(box, h('p', { class: 'hint small' }, q.input.hint || 'Type - for a minus sign.'));
      input = { value: () => Object.fromEntries(q.input.fields.map((f) => [f.id, box.querySelector(`input[name="${f.id}"]`).value])),
        lock() { box.querySelectorAll('input').forEach((x) => { x.readOnly = true; }); }, focus() { box.querySelector('input')?.focus(); } };
    }
    input.scene = scene;
    view.input = input; view.scene = scene;
    if (scene && DRAWN_ON_PICTURE.has(q.input.type)) keysFollowPointer(svg, form, input, q.input.type);
    return view;
  };
  return view;
}

/** After an answer: mark the right (and the picked) option or the typed boxes, and draw the right answer on the picture. */
export function markAnswer(view, q, res, a) {
  if (q.input.type === 'choice') {
    const labels = view.form.querySelectorAll('.choices .opt');
    labels[q.answer]?.classList.add('right');
    if (!res.right && a != null) labels[a]?.classList.add('wrong');
  } else if (q.input.type === 'numbers') {
    view.form.querySelectorAll('.nums input').forEach((x) => x.classList.add(res.right ? 'right' : 'wrong'));
  } else if (q.input.type === 'sort') {
    view.input?.mark?.(res.solution || q.input.solution || {}); // (res.solution: the right filling nearest the student's, where tiles may trade places: calculus/)
  } else if (q.input.type === 'pick') {
    view.input?.mark?.(q.input.answer, a);
  }
  const scene = view.input?.scene;
  if (!res.right && res.reveal && scene) scene.draw(res.reveal, 'reveal');
  if (res.after && scene) scene.draw(res.after, 'reveal'); // shown after any answer, e.g. a dashed back-extension
}

/** After an answer: bring the feedback, and the Next button under it, onto the screen, moving the page no further than it takes
 *  (the picture, with the right answer on it, stays in sight as far as it can). In a frame, wait until the page around it has
 *  made the frame taller. */
export function showAnswered(view) {
  const go = () => { view.actions.scrollIntoView?.({ block: 'nearest' }); view.fb.scrollIntoView?.({ block: 'nearest' }); };
  if (globalThis.parent && globalThis.parent !== globalThis) setTimeout(go, 150); else go();
}

const DRAWN_ON_PICTURE = new Set(['arrows', 'rays', 'sketch', 'point', 'track', 'plot', 'bars']);

// The arrow keys work on a dot, bar or marker only while it has the keyboard focus, and a press on the picture moves
// no focus (the controls take the press for the drag). So: (1) after a drag with a mouse or pen, the nearest
// keyboard stop gets the focus (arrows and rays do this themselves, for the arrow just drawn); (2) an arrow key
// pressed while nothing on the page has the focus goes to the picture's first stop.
function keysFollowPointer(svg, form, input, type) {
  const open = () => [...svg.querySelectorAll('.keystop[tabindex="0"]')];
  if (type !== 'arrows' && type !== 'rays') {
    svg.addEventListener('pointerup', (ev) => {
      if (ev.pointerType === 'touch') return;
      let best = null, bd = Infinity;
      for (const k of open()) {
        const r = k.getBoundingClientRect(), d = Math.hypot(ev.clientX - (r.left + r.width / 2), ev.clientY - (r.top + r.height / 2));
        if (d < bd) { bd = d; best = k; }
      }
      best?.focus({ preventScroll: true });
    });
  }
  const onKey = (ev) => {
    if (!form.isConnected) { document.removeEventListener('keydown', onKey); return; }
    if (!/^Arrow/.test(ev.key) || ev.altKey || ev.ctrlKey || ev.metaKey) return;
    const el = document.activeElement;
    if (el && el !== document.body && el !== document.documentElement && el !== form.querySelector('.prompt')) return; // something has the focus: leave it alone
    const first = open()[0];
    if (!first) return; // answered already
    ev.preventDefault();
    first.focus({ preventScroll: true });
    first.dispatchEvent(new KeyboardEvent('keydown', { key: ev.key, shiftKey: ev.shiftKey, bubbles: true, cancelable: true }));
  };
  document.addEventListener('keydown', onKey);
}
/** The color key under a miss ("the right answer / your answer"), or null when nothing was drawn. */
export const revealKey = (q, res) => (res.reveal
  ? h('p', { class: 'key' }, h('i', { class: 'sw ans' }), ' the right answer', DRAWN_ON_PICTURE.has(q.input.type) ? [h('i', { class: 'sw me' }), ' your answer'] : null)
  : null);
