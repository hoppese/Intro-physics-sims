// The yellow bar of a graded task (src/08-task-knob.js, docs/BENCH-TASKS.md, knob=): what it reads from the address, how it
// steps and writes numbers, how it finds a box in the panel, and that every bench carries the same copy.
const fs = require('fs'), path = require('path');
const file = path.join(__dirname, '..', 'src', '08-task-knob.js'), text = fs.readFileSync(file, 'utf8');
const TaskKnob = new Function(text + '\nreturn TaskKnob;')();
let n = 0, bad = 0;
const ok = (c, msg) => { n++; if (!c) { bad++; console.log('FAIL: ' + msg); } };
ok(text === fs.readFileSync(path.join(__dirname, '..', '..', 'task-knob.js'), 'utf8'), 'the same as the master copy, tools/task-knob.js');
const R = (s) => TaskKnob.read(s);
ok(R('?task=1').length === 0 && R('').length === 0 && R('?knob=3.F').length === 0, 'nothing without both task=1 and knob=');
{ const k = R('?task=1&knob=' + encodeURIComponent('3.F|Push F|N|1;1.muS|Static μ_s||0.01'));
  ok(k.length === 2 && k[0].what === '3.F' && k[0].label === 'Push F' && k[0].unit === 'N' && k[0].step === 1 && k[1].unit === '' && k[1].step === 0.01, 'what, label, unit and step'); }
ok(R('?task=1&knob=a;b;c;d').length === 3 && R('?task=1&knob=a')[0].label === 'a' && R('?task=1&knob=a|b|c|x')[0].step === 0, 'three at most; a bad step is none');
ok(TaskKnob.show(0.1 + 0.2) === '0.3' && TaskKnob.show(793.8) === '793.8' && TaskKnob.show(NaN) === '' && TaskKnob.show(null) === '' && TaskKnob.show(1234.5678) === '1234.57', 'numbers without crumbs');
ok(TaskKnob.num('\u22122,5') === -2.5 && Number.isNaN(TaskKnob.num(' ')) && TaskKnob.num('7') === 7, 'a typed minus sign, a decimal comma, an empty box');
ok(TaskKnob.next(48.37, 1, 1) === 49 && TaskKnob.next(48.37, -1, 1) === 48 && TaskKnob.next(49, 1, 1) === 50 && TaskKnob.next(0.3, -1, 0.1) === 0.2, 'to the next whole step');
ok(TaskKnob.next(9.95, 1, 0.1, 0, 10) === 10 && TaskKnob.next(0, -1, 0.1, 0, 10) === 0, 'and never past the ends');
// a panel's own box, found by the words of its name; not the bar's own, not one that is locked
{ const box = (name, o) => ({ type: 'number', value: '3', disabled: false, readOnly: false, at: { 'aria-label': name, min: '0', max: '9', step: '0.1' }, log: [], getAttribute(k) { return k in this.at ? this.at[k] : null; }, closest: () => null, dispatchEvent(e) { this.log.push(e.type); }, ...o });
  const locked = box('Speed, locked', { disabled: true }), own = box('Speed', { closest: () => ({}) }), good = box('Speed, in meters per second');
  class HTMLInputElement {} Object.defineProperty(HTMLInputElement.prototype, 'value', { set(v) { this.typed = v; }, configurable: true });
  const src = TaskKnob.boxes({ querySelectorAll: () => [own, locked, good] }, { HTMLInputElement, Event: class { constructor(t) { this.type = t; } } });
  const g = src.get('speed'); ok(g && g.v === 3 && g.max === 9 && g.step === 0.1 && src.get('mass') === null, 'the box that can be changed, by name');
  src.put('speed', 4.5); src.end('speed'); ok(good.typed === '4.5' && good.log.join() === 'input,focusout', 'driven as a hand would'); }
if (bad) { console.log('t-knob: ' + bad + ' of ' + n + ' checks FAILED'); process.exit(1); }
console.log('t-knob: all ' + n + ' checks passed');
