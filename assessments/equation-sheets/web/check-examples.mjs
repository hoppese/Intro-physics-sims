// Recomputes every worked example in panels/*.txt from its "calc:" lines, and checks the house rules for numbers.
//   node check-examples.mjs
import {panels, SHEETS} from './build.mjs';
const rad = Math.PI / 180, F = {sin: x => Math.sin(x * rad), cos: x => Math.cos(x * rad), tan: x => Math.tan(x * rad), atan: x => Math.atan(x) / rad, asin: x => Math.asin(x) / rad, sinr: Math.sin, cosr: Math.cos, exp: Math.exp, sqrt: Math.sqrt, pi: Math.PI};
const ev = e => Function(...Object.keys(F), `return ${e.replace(/\^/g, '**').replace(/^-(?=[\d.])/, '0-')}`)(...Object.values(F));
const nums = t => [...t.replace(/\\times10\^\{?(-?\d+)\}?/g, 'e$1').replace(/(\d)\{?,?\}?(?=e)/g, '$1').matchAll(/\d+(?:\.\d+)?(?:e-?\d+)?/g)].map(m => m[0]);
const place = s => { const [m, e] = s.replace('-', '').split('e'), d = m.includes('.') ? -m.split('.')[1].length : m.match(/0*$/)[0].length; return 10 ** (d + +(e || 0)) };
const done = new Set; let n = 0, none = [], bad = [], look = [];
for (const s of SHEETS) for (const r of panels(s).rows) { const id = r.file + r.line; if (done.has(id)) continue; done.add(id); const at = `${s}, ${r.label}`, t = r.ex + ' ' + (r.more || ''), have = nums(t).map(Number);
  if (!r.calc.length) none.push(at);
  for (const c of r.calc) { n++; const [e, a] = c.split(/ = /), v = ev(e); if (!(Math.abs(v - +a) <= place(a) / 2 * 1.0001)) bad.push(`${at}: ${e} is ${v}, not ${a}`);
    if (!have.includes(Math.abs(+a))) bad.push(`${at}: the answer ${a} is not in the text`);
    for (const q of nums(e).map(Number)) if (!have.includes(q) && ![2, 3, 4, 5, 6, 0.5, 1.5, 9.8, 12, 60, 180, 360, 1000, 3600, 6.67e-11, 5.97e24, 6.37e6, 1.01e5, 8.31, 1.38e-23, 4186, 8.99e9, 8.85e-12, 1e-7, 1e-9, 1e-4, 1e-3, 1e7, 100, 90].includes(q)) bad.push(`${at}: ${q} is used but not given`);
    if (Math.abs(+a) === 1) bad.push(`${at}: an answer is exactly 1`) }
  const first = r.ex.split(' || ')[0].replace(/\b(charge|lens|image) \d/gi, '$1'), given = nums(first.replace(/\^\\?circ|m\/s²|_\d|t=0|\bx_0=0/g, '')).map(Number); if (given.includes(1)) bad.push(`${at}: a given value is exactly 1`);
  const all = [...given, ...r.calc.filter(c => r.ex.includes(c.split(' = ')[1].replace(/e.*/, ''))).map(c => Math.abs(+c.split(' = ')[1]))], twice = all.filter((x, i) => all.indexOf(x) !== i); if (twice.length) look.push(`${at}: ${[...new Set(twice)]}`) }
console.log(`${n} calculations recomputed; ${none.length} examples in words only: ${none.join(' | ')}`);
if (look.length) console.log('The same number appears twice (fine if it is the same quantity):\n  ' + look.join('\n  '));
if (bad.length) { console.error('PROBLEMS\n  ' + bad.join('\n  ')); process.exit(1) } console.log('All examples check out.');
