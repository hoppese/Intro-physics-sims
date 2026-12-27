// One finger on the picture (src/08-touch-scroll.js): what can be dragged is dragged, anything else scrolls the page.
const fs = require('fs'), path = require('path');
const text = fs.readFileSync(path.join(__dirname, '..', 'src', '08-touch-scroll.js'), 'utf8'), TouchScroll = new Function(text + '\nreturn TouchScroll;')();
let n = 0, bad = 0;
const ok = (c, msg) => { n++; if (!c) { bad++; console.log('FAIL: ' + msg); } };
ok(text === fs.readFileSync(path.join(__dirname, '..', '..', 'touch-scroll.js'), 'utf8'), 'the same as the master copy, tools/touch-scroll.js');
ok(/TouchScroll\.use\(el,/.test(fs.readFileSync(path.join(__dirname, '..', 'src', '80-component.js'), 'utf8')), 'the bench uses it');
const W = {}, C = {}, win = { addEventListener: (t, f) => { W[t] = f; } }, canvas = { addEventListener: (t, f) => { C[t] = f; } };
let kind = false; new TouchScroll(canvas, () => kind, win);
const go = (k, fingers = 1, type = 'touch') => { kind = k; let stopped = 0, kept = 0; for (let i = 0; i < fingers; i++) W.pointerdown({ pointerType: type, target: canvas, pointerId: i });
  C.touchstart({ cancelable: true, touches: Array(fingers), preventDefault() { kept++; } }); W.pointermove({ pointerType: type, pointerId: 0, stopImmediatePropagation() { stopped++; } }); for (let i = 0; i < fingers; i++) W.pointerup({ pointerId: i }); return [stopped, kept].join(); };
ok(go(false) === '1,0', 'on nothing: the page scrolls, and the bench never sees the move');
ok(go(true) === '0,1', 'on a part: the bench has the finger and the page stays');
ok(go('side') === '0,0', 'from side to side: both');
ok(go(false, 2) === '0,1', 'two fingers are the bench\u2019s');
ok(go(false, 1, 'mouse') === '0,0', 'a mouse is left alone');
console.log(bad ? bad + ' of ' + n + ' FAILED' : 't-touch: all ' + n + ' checks passed'); process.exit(bad ? 1 : 0);
