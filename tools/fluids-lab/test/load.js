// Loads the model-layer source files (everything before the Component
// controller) into one scope and hands back the classes, for node tests.
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[0-7]\d-.*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
const names = ['ATM', 'KB', 'AIR', 'LIQUIDS', 'MATERIALS', 'PLANETS', 'GASES', 'Data', 'Fmt', 'Rand', 'clamp', 'r6', 'Tank', 'Float', 'Flow', 'Gas', 'SCENES', 'Bench', 'PRESETS', 'PRESET', 'DEFAULT_PRESET',
  'View', 'Renderer', 'Graphs', 'PointerTool', 'B64', 'Link', 'Task', 'Protocol', 'Panel', 'UI', 'Stage', 'A11y', 'TextKit', 'TextPane', 'Words'];
const body = src + '\nconst __o = {};' + names.map((n) => `try { __o.${n} = ${n}; } catch (e) {}`).join('') + 'return __o;';
module.exports = new Function(body)();

// the little test kit every suite uses
let n = 0, bad = 0;
module.exports.ok = (cond, msg) => { n++; if (!cond) { bad++; console.log('FAIL: ' + msg); } };
module.exports.near = (x, y, tol, msg) => { n++; if (!(Math.abs(x - y) <= tol)) { bad++; console.log('FAIL: ' + msg + '  (got ' + x + ', wanted ' + y + ')'); } };
module.exports.done = (name) => { if (bad) { console.log(name + ': ' + bad + ' of ' + n + ' checks FAILED'); process.exit(1); } console.log(name + ': all ' + n + ' checks passed'); };
// a canvas that draws nothing but notices every call (measureText: 0.6 em per character, from the font set last)
module.exports.fakeCanvas = () => { let font = 13; const grad = { addColorStop() {} }; const texts = [];
  const g = new Proxy({}, { get: (t, k) => k === 'measureText' ? (s) => ({ width: String(s).length * font * 0.6 }) : k === '__texts' ? texts : k === 'fillText' ? (s) => texts.push(String(s)) : (k === 'createRadialGradient' || k === 'createLinearGradient') ? () => grad : (typeof k === 'string' && /^[a-z]/.test(k) && !(k in t) ? () => {} : t[k]),
    set: (t, k, v) => { if (k === 'font') { const m = String(v).match(/(\d+(\.\d+)?)px/); if (m) font = parseFloat(m[1]); } t[k] = v; return true; } }); return g; };
