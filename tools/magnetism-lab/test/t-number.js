// Typed numbers (src/08-number-box.js, docs/CONVENTIONS.md): what is said about a number that cannot be used, on a fake page:
// going in selects the old number, nothing is said while typing, and the page around a task hears of a bad number at once.
const fs = require('fs'), path = require('path');
const text = fs.readFileSync(path.join(__dirname, '..', 'src', '08-number-box.js'), 'utf8'), NumberBox = new Function(text + '\nreturn NumberBox;')();
let n = 0, bad = 0;
const ok = (c, msg) => { n++; if (!c) { bad++; console.log('FAIL: ' + msg); } }, V = (o) => NumberBox.verdict({ min: NaN, max: NaN, now: NaN, ...o });
ok(text === fs.readFileSync(path.join(__dirname, '..', '..', 'number-box.js'), 'utf8'), 'the same as the master copy, tools/number-box.js');
ok(NumberBox.num('0.0.4544') !== NumberBox.num('0.0.4544') && NumberBox.num('.5') === 0.5 && NumberBox.num('\u22122,5') === -2.5 && NumberBox.num('6e3') === 6000 && Number.isNaN(NumberBox.num('5 m')), 'what is a number');
ok(V({ typed: '0.0.4544', now: 0.44 }).kind === 'bad' && /“0\.0\.4544” is not a number\. The box still says 0\.44\./.test(V({ typed: '0.0.4544', now: 0.44 }).text), 'a malformed number');
ok(V({ typed: '', bad: true }).kind === 'bad' && V({ typed: '' }) === null, 'one the browser cannot read; an emptied box');
ok(V({ typed: '17.1', now: 16, max: 16 }).text === 'The largest allowed here is 16.' && V({ typed: '-3', min: 0 }).text === 'The smallest allowed here is 0.', 'past the range');
ok(V({ typed: '7530', now: 1000 }).text === 'The largest allowed here is 1000.' && V({ typed: '0.01', now: 0.1 }).text === 'The smallest allowed here is 0.1.', 'limited by the bench, with no range on the box');
ok(V({ typed: '3.14159', now: 3.142 }) === null && V({ typed: '12', now: 12, min: 0, max: 16 }) === null, 'its rounding is not a change; a good number');
{ const L = {}, sent = [], later = [], el = (o) => ({ tagName: 'INPUT', type: 'number', value: '0.44', at: { max: '9' }, isConnected: true, sel: 0, getAttribute(k) { return this.at[k] || null; }, getBoundingClientRect: () => ({ left: 0, top: 0, width: 50, bottom: 20 }), select() { this.sel++; }, remove() {}, setAttribute() {}, style: {}, ...o });
  const doc = { addEventListener: (t, f) => { L[t] = f; }, createElement: () => el({}), body: { appendChild(e) { doc.shown = e; } }, documentElement: { clientWidth: 400 } }, parent = { postMessage: (m) => sent.push(m) };
  const win = { location: { search: '?task=1' }, parent, innerHeight: 600, setTimeout: (f, ms) => { later.push([f, ms]); return later.length; }, clearTimeout() {} }; new NumberBox(doc, win);
  const i = el({}); L.focusin({ target: i }); ok(i.sel === 1, 'going in selects the old number');
  i.value = '17'; L.input({ target: i }); ok(!doc.shown && !sent.length, 'nothing is said while typing'); L.focusout({ target: i });
  ok(sent.length === 1 && sent[0].type === 'number' && /largest allowed here is 9/.test(sent[0].text), 'the page around a task hears it at once'); i.value = '9'; later.filter((x) => x[1] < 200).forEach((x) => x[0]());
  ok(doc.shown && doc.shown.textContent === 'The largest allowed here is 9.' && sent.length === 1, 'and a note stands by the box');
  L.focusin({ target: i }); L.focusout({ target: i }); ok(sent.length === 1 && sent[0].stays === true, 'looking into a box says nothing; the message stays until it is taken back');
  L.focusin({ target: i }); i.value = ''; L.input({ target: i }); L.focusout({ target: i }); ok(sent.length === 2 && /left empty/.test(sent[1].text), 'an emptied box is told');
  L.focusin({ target: i }); i.value = '8'; L.input({ target: i }); L.focusout({ target: i }); ok(sent.length === 3 && sent[2].text === '', 'a number that can be used takes it back'); sent.length = 1;
  { const W = {}, d2 = { ...doc, activeElement: null }, w2 = { ...win, addEventListener: (t, f) => { W[t] = f; } }; new NumberBox(d2, w2); const k = el({ blur() { this.gone = 1; L.focusout({ target: this }); } }), was = sent.length; d2.activeElement = k; L.focusin({ target: k });
    W.message({ data: { source: 'task', v: 1, type: 'get' } }); ok(!k.gone, 'a Check leaves an untouched box alone'); k.value = '17'; L.input({ target: k }); W.message({ data: { source: 'task', v: 1, type: 'get' } }); ok(k.gone && sent.length === was + 1 && /largest allowed/.test(sent[was].text), 'a Check while a box is typed in: the box is left first'); sent.length = was; new NumberBox(doc, win); }
  // (the yellow bar sets the panel's own box while it is being left: the bar's own bad number must still be told)
  const j = el({}); L.focusin({ target: i }); i.value = '55'; L.input({ target: i, isTrusted: true }); L.input({ target: j, isTrusted: false }); L.focusout({ target: j }); L.focusout({ target: i }); ok(sent.length === 2, 'a box set by the bar does not hide what was typed in the bar'); }
if (bad) { console.log('t-number: ' + bad + ' of ' + n + ' checks FAILED'); process.exit(1); }
console.log('t-number: all ' + n + ' checks passed');
