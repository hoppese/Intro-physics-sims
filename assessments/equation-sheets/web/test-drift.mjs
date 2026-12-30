// Proves that build.mjs --check notices a sheet and a page that disagree. Works on a copy in a temporary folder.
import {cpSync, mkdtempSync, readFileSync as rd, writeFileSync as wr, rmSync} from 'fs'; import {join} from 'path'; import {tmpdir} from 'os'; import {spawnSync} from 'child_process';
const d = mkdtempSync(join(tmpdir(), 'eq-')), run = () => spawnSync('node', [join(d, 'web/build.mjs'), '--check'], {encoding: 'utf8'}).status, tex = join(d, 'forces.tex');
let fail = 0; const t = (name, want, got) => { const ok = want === got; if (!ok) fail = 1; console.log((ok ? 'ok   ' : 'FAIL ') + name) };
try { cpSync(join(import.meta.dirname, '..'), d, {recursive: true}); const s = rd(tex, 'utf8');
  t('unchanged sheets pass', 0, run());
  for (const [name, a, b] of [['a changed formula', 'F_\\text{G} = mg}', 'F_\\text{G} = gm}'], ['an added equation', '\\R{Weight', '\\R{New}{F_\\text{N} = mg}\n  \\R{Weight'], ['a removed equation', '  \\R{Kinetic friction', '  %\\R{Kinetic friction'], ['a changed label', '\\R{Weight', '\\R{Weights'], ['a changed OpenStax number', 'OpenStax 6.3)', 'OpenStax 6.4)'], ['a changed Bridge number', 'Bridges 17--19', 'Bridges 17--18']]) {
    if (!s.includes(a)) throw Error('test is out of date: ' + a); wr(tex, s.replace(a, b)); t(name + ' is caught', 1, run()) } ; wr(tex, s);
  for (const [name, f, a, b] of [['a changed formula in a shared Physics 2 body', 'magnetism-body.tex', '= BLv}', '= BvL}'], ['a changed formula on a Physics 2 sheet', 'optics.tex', 'f = \\dfrac{R}{2}', 'f = \\dfrac{2}{R}'], ['a changed OpenStax number on a Physics 2 sheet', 'circuits.tex', 'OpenStax 10.4)', 'OpenStax 10.5)']]) {
    const p = join(d, f), o = rd(p, 'utf8'); if (!o.includes(a)) throw Error('test is out of date: ' + a); wr(p, o.replace(a, b)); t(name + ' is caught', 1, run()); wr(p, o) } } finally { rmSync(d, {recursive: true}) }
process.exit(fail);
