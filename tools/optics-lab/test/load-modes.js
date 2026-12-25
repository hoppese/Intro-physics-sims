// Loads every model-layer source file (everything before the Component, which needs a browser), plus the shared
// G3 kit the 3D view draws with, into one scope and hands back the classes, for the suites of the Waves and
// Polarization modes and the task protocol. (load.js, which the ray-bench suites use, is left exactly as it was.)
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[0-7]\d-.*\.js$/.test(f)).sort();
const kit = fs.readFileSync(path.join(__dirname, '..', '..', 'g3-kit.js'), 'utf8');
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n') + '\n' + kit;
const names = ['V', 'Angle', 'Spectrum', 'Glass', 'Fmt', 'BOARD', 'Num', 'Fraun', 'Light', 'Cx', 'Pol', 'Fresnel', 'Element', 'Laser', 'Lens', 'Figure', 'Scene', 'Tracer', 'MODES', 'MODE_KEYS', 'FIELDS', 'Setup',
  'AP_KINDS', 'SRC_KINDS', 'PSRC_KINDS', 'PEL_KINDS', 'PRESETS', 'PRESET', 'MODE_PRESETS', 'MODE_PRESET', 'WaveModel', 'PolModel', 'History', 'View', 'Renderer', 'Workbench', 'PointerTool', 'ShareLink', 'Panel', 'UI',
  'Lab', 'TaskLink', 'Bridge', 'RayRules', 'TaskBench', 'ModeRenderer', 'WaveRenderer', 'PolRenderer', 'ModePanel', 'ModePointer', 'G3', 'Hold', 'FakeClock', 'Film', 'FilmModel', 'FilmRenderer', 'Stage', 'Cover', 'ADD_MENU', 'A11y', 'TextKit', 'TextPane', 'Words'];
const body = src + '\nconst __o = {};' + names.map((n) => `try { __o.${n} = ${n}; } catch (e) {}`).join('') + 'return __o;';
module.exports = new Function(body)();
let n = 0, bad = 0;
module.exports.ok = (cond, msg) => { n++; if (!cond) { bad++; console.log('FAIL: ' + msg); } };
module.exports.near = (x, y, tol, msg) => { n++; if (!(Math.abs(x - y) <= tol)) { bad++; console.log('FAIL: ' + msg + '  (got ' + x + ', wanted ' + y + ')'); } };
module.exports.rel = (x, y, tol, msg) => { n++; if (!(Math.abs(x - y) <= tol * Math.abs(y))) { bad++; console.log('FAIL: ' + msg + '  (got ' + x + ', wanted ' + y + ')'); } };
module.exports.done = (name) => { if (bad) { console.log(name + ': ' + bad + ' of ' + n + ' checks FAILED'); process.exit(1); } console.log(name + ': all ' + n + ' checks passed'); };
// a 2D context that draws nothing but measures text like a canvas would (0.6 em per character for mono, 0.5 for the rest)
module.exports.fakeCtx = () => { const g = { font: '12px x', lineWidth: 1, globalAlpha: 1, _t: [], canvas: { width: 560, height: 400 } };
  const noop = () => {}; for (const k of ['save', 'restore', 'beginPath', 'closePath', 'moveTo', 'lineTo', 'arc', 'ellipse', 'rect', 'fill', 'stroke', 'fillRect', 'strokeRect', 'clearRect', 'setLineDash', 'setTransform', 'translate', 'rotate', 'scale', 'quadraticCurveTo', 'bezierCurveTo', 'clip', 'drawImage', 'putImageData', 'strokeText', 'arcTo']) g[k] = noop;
  g.fillText = (t, x, y) => { g._t.push({ t: String(t), x, y, font: g.font, align: g.textAlign, base: g.textBaseline }); };
  g.measureText = (t) => { const m = /(\d+(?:\.\d+)?)px/.exec(g.font), px = m ? +m[1] : 12, k = /Mono|mono/.test(g.font) ? 0.6 : 0.52; return { width: String(t).length * px * k }; };
  g.createLinearGradient = g.createRadialGradient = () => ({ addColorStop: noop }); g.createImageData = (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) });
  return g; };
