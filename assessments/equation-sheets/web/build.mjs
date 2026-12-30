// Web pages of the Physics 1 equation sheets.
//
// The printed sheets (../*.tex) are the only place where an equation, a label, a band or a section number is written.
// This script reads them, joins on the explanations in panels/*.txt, and writes one page per sheet plus index.html.
// It stops with an error when an equation has no explanation, an explanation matches no equation, a letter in an
// equation is not in the symbol list, or a Bridge or OpenStax number on the sheet has no link.
//
//   node build.mjs           write the pages; rebuild a PDF when its .tex has changed (needs pdflatex)
//   node build.mjs --check   write nothing; fail if a page or PDF is older than its .tex or panels file
import {readFileSync as rd, writeFileSync as wr, existsSync, mkdtempSync, copyFileSync, rmSync} from 'fs';
import {createRequire} from 'module'; import {createHash} from 'crypto'; import {execFileSync} from 'child_process'; import {join} from 'path'; import {tmpdir} from 'os';
const HERE = import.meta.dirname, TEX = join(HERE, '..');
const katex = createRequire(import.meta.url)('./katex/katex.min.js');
export const SHEETS = ['kinematics', 'forces', 'energy-momentum', 'rotation-gravity', 'fluids-heat'];
const BOOK = 'https://hoppese.github.io/physics1-book/', SIMS = 'https://hoppese.github.io/Intro-physics-sims/';
const OS = JSON.parse(rd(join(HERE, 'openstax.json'))), LINKS = JSON.parse(rd(join(HERE, 'book-links.json')));
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const strict = c => c === 'htmlExtension' ? 'ignore' : 'error';
const math = (t, output = 'html') => { try { return render(t, output) } catch (e) { throw Error(e.message.slice(0, 300) + '\n  in ' + t) } };
const render = (t, output) => katex.renderToString(t.replace(/@\{\}/g, '').replace(/·/g, '${\\cdot}$$'), {throwOnError: true, strict, trust: c => c.command === '\\htmlData', output});

// ---------- reading LaTeX ----------
function grp(s, i) { // the {...} group that starts at i
  while (/\s/.test(s[i])) i++; if (s[i] !== '{') throw Error('no group at ' + s.slice(i, i + 40));
  let n = 0, j = i; for (; j < s.length; j++) { if (s[j] === '\\') { j++; continue } if (s[j] === '{') n++; if (s[j] === '}' && --n === 0) break }
  return [s.slice(i + 1, j), j + 1] }
export function text(s, keep = [], top = true) { // running text with $math$
  s = s.replace(/(?:[^\s$\\{}]|\$[^$]+\$)*\$[^$]+\$(?:[^\s$\\{}]|\$[^$]+\$)*/g, m => m.length < 45 && !/^\$[^$]*\$$/.test(m) ? `\u0003${m}\u0004` : m); // keep "m/s²," and "ω." in one piece
  s = s.replace(/\$([^$]+)\$/g, (_, m) => { keep.push(math(m)); return `\u0001${keep.length - 1}\u0002` });
  if (top) s = s.replace(/(\d|\$) (?=(?:N|J|W|m|kg|s|K|Pa|rad|cm|km|°C)(?:[\s,.;:/·²³)]|$))/g, '$1~').replace(/(^|[\s(])"/g, '$1“').replace(/"/g, '”').replace(/\*\*(.+?)\*\*/g, '\\textbf{$1}');
  let o = '', i = 0;
  while (i < s.length) { const r = s.slice(i); let m;
    if (m = r.match(/^\\(bul|emph|texttt|textbf|textsc)(?=\{)/)) { const [g, j] = grp(s, i + m[0].length), x = text(g, keep, false);
      o += {bul: `<span class="bul">• ${x}</span>`, emph: `<em>${x}</em>`, textbf: `<b>${x}</b>`, textsc: x, texttt: `<code>${x}</code>`}[m[1]]; i = j }
    else if (m = r.match(/^\\textcolor\{(\w+)\}/)) { const [g, j] = grp(s, i + m[0].length); o += `<span class="c-${m[1]}">${text(g, keep, false)}</span>`; i = j }
    else if (r.startsWith('\\quad')) { o += '&emsp;'; i += 5 }
    else if (m = r.match(/^\\textbullet(\\ )?\s*/)) { o += '• '; i += m[0].length }
    else if (m = r.match(/^\\(footnotesize|small|normalfont|bfseries|raggedright)\s*/)) i += m[0].length;
    else if (m = r.match(/^\\\\/)) { o += '<br>'; i += 2 }
    else if (m = r.match(/^\\([&%, ])/)) { o += {'&': '&amp;', '%': '%', ',': '', ' ': ' '}[m[1]]; i += 2 }
    else if (s[i] === '\\') throw Error('unknown text macro: ' + r.slice(0, 50));
    else if (r.startsWith('---')) { o += '—'; i += 3 } else if (r.startsWith('--')) { o += '–'; i += 2 }
    else if (r.startsWith('``')) { o += '“'; i += 2 } else if (r.startsWith("''")) { o += '”'; i += 2 } else if (s[i] === "'") { o += '’'; i++ }
    else if (s[i] === '~') { o += '&nbsp;'; i++ } else if ('{}'.includes(s[i])) i++;
    else o += s[i] === '&' ? (i++, '&amp;') : s[i] === '<' ? (i++, '&lt;') : s[i++] }
  return top ? o.replace(/\u0001(\d+)\u0002/g, (_, k) => keep[+k]).replace(/\u0003/g, '<span class="nb">').replace(/\u0004/g, '</span>') : o }
const plain = s => text(s.replace(/\\bul\{.*$/s, '')).replace(/<span class="katex">.*?<\/span>(?=[^<]*$|[^<]*<span class="katex">)/gs, '').replace(/<[^>]+>/g, '').trim();
const unbul = s => { const k = s.indexOf('\\bul{'); return k < 0 ? s : s.slice(0, k) };

export function sheet(name) { // .tex -> {title, sub, legend, symbols, sections:[{title, sub, items:[band|row|gap]}], foot}
  let s = rd(join(TEX, name + '.tex'), 'utf8'); s = s.slice(s.indexOf('\\begin{document}')).replace(/^\s*%.*$/gm, '').replace(/([^\\])%.*$/gm, '$1');
  const out = {title: grp(s, s.indexOf('{\\LARGE'))[0].replace('\\LARGE\\bfseries ', ''), sub: grp(s, s.indexOf('{\\large'))[0].replace('\\large ', ''), legend: grp(s, s.indexOf('{\\small \\textbf'))[0].replace('\\small ', ''), symbols: [], notes: [], sections: []};
  const tb = s.indexOf('\\begin{tabular}'), te = s.indexOf('\\end{tabular}'); let t = s.slice(tb + 15, te); t = t.slice(grp(t, 0)[1]);
  for (const r of t.split(/\\\\\s*\n/).map(x => x.trim()).filter(Boolean)) {
    const mc = r.match(/\\multicolumn\{5\}/); if (mc) { let j = grp(r, mc.index + mc[0].length)[1]; out.notes.push(grp(r, j)[0]); continue }
    const c = r.split(/(?<!\\)&/).map(x => x.trim()); for (let k = 0; k < c.length; k += 2) if (c[k]) out.symbols.push({sym: c[k], def: c[k + 1]}) }
  let i = te; while ((i = s.indexOf('\\section{', i)) >= 0) {
    const [h, j] = grp(s, i + 8), q = h.indexOf('\\quad {'), sec = {title: h.slice(0, q).trim(), sub: grp(h, q + 6)[0].replace(/\\(normalfont|footnotesize)\s*/g, '').trim(), items: []}, e = s.indexOf('\\eqtab', j), [g, j2] = grp(s, e + 6);
    let k = 0, band = ''; while (k < g.length) { const r = g.slice(k); let m; if (/^\s/.test(r)) { k++; continue }
      if (m = r.match(/^\\(bonus)?band(?=\{)/)) { const [x, y] = grp(g, k + m[0].length); band = x; sec.items.push({band: x, bonus: !!m[1]}); k = y }
      else if (r.startsWith('\\R{')) { const [x, y] = grp(g, k + 2), [f, z] = grp(g, y); sec.items.push({label: x, tex: f.trim().replace(/\s+/g, ' '), of: band}); k = z }
      else if (m = r.match(/^\\addlinespace\[[^\]]*\]/)) k += m[0].length;
      else throw Error(name + ' unexpected: ' + r.slice(0, 60)) }
    out.sections.push(sec); i = j2 }
  out.foot = s.match(/\{\\footnotesize\\color\{gray\}\\raggedright\s*([\s\S]*?)\\par\}/)[1].trim(); return out }

// ---------- reading panels/*.txt ----------
export function panels(name) { const P = {symbols: new Map, table: new Map, rows: []}; let part = '', row, last;
  rd(join(HERE, 'panels', name + '.txt'), 'utf8').split('\n').forEach((l, n) => { const bad = m => { throw Error(`panels/${name}.txt line ${n + 1}: ${m}`) };
    if (!l.trim()) return; if (l.startsWith('# ')) { part = l.slice(2).trim(); return }
    if (part === 'symbols') { const [a, b, c] = l.split(' :: '); if (!c) bad('needs symbol :: meaning :: unit'); if (P.symbols.has(a)) bad('twice: ' + a); P.symbols.set(a, {def: b, unit: c.trim()}) }
    else if (part === 'table') { const [a, b] = l.split(' :: '); if (!b) bad('needs symbol :: note'); P.table.set(a, b) }
    else if (l.startsWith('@ ')) P.rows.push(row = {label: l.slice(2).trim(), sym: new Map, calc: [], line: n + 1});
    else if (l.startsWith('= ')) row.tex = l.slice(2).trim();
    else { const m = l.match(/^(when|ex|more|calc|sym): (.*)$/) || bad('cannot read this line');
      if (m[1] === 'calc') row.calc.push(m[2]); else if (m[1] === 'sym') { const [a, b, c] = m[2].split(' :: '); row.sym.set(a, {def: b, unit: c}) } else row[m[1]] = m[2] } });
  return P }

// ---------- finding the symbols in a formula ----------
const SKIP = /^\\(dfrac|tfrac|sqrt|cdot|cdots|pm|le|sin|cos|tan|sum|int|pi|left|right|qquad|quad|displaystyle|textstyle|times|circ|Rightarrow)(?![a-zA-Z])|^\\[,;: ]/;
export function mark(tex, dict, used) { const keys = [...dict.keys()].sort((a, b) => b.length - a.length); let o = '', i = 0;
  while (i < tex.length) { const r = tex.slice(i); let m;
    if (m = r.match(/^\\(text|begin|end)(?=\{)/)) { let [, j] = grp(tex, i + m[0].length); if (m[1] === 'begin') j = grp(tex, j)[1]; o += tex.slice(i, j); i = j; continue }
    if (m = r.match(/^\\\\\[[^\]]*\]/)) { o += m[0]; i += m[0].length; continue }
    const k = keys.find(k => r.startsWith(k) && !(/[a-zA-Z]$/.test(k) && /\\[a-zA-Z]+$/.test(k) && /^[a-zA-Z]/.test(r.slice(k.length))));
    if (k) { if (!used.includes(k)) used.push(k); let j = i + k.length, x = ''; if (m = tex.slice(j).match(/^\^(\d|\{[^}]*\})/)) { x = m[0]; j += x.length } o += `\\htmlData{s=${used.indexOf(k)}}{${k}${x}}`; i = j; continue }
    if (m = r.match(SKIP)) { o += m[0]; i += m[0].length; continue }
    if (/[a-zA-Z\\]/.test(tex[i])) throw Error(`no entry in the symbol list for "${r.slice(0, 24)}" in ${tex}`);
    o += tex[i++] }
  return o }

// ---------- links ----------
const ORDER = [...Array(36)].flatMap((_, i) => [32, 34, 35].includes(i + 1) ? [`${i + 1}`, `${i + 1}b`] : [`${i + 1}`]);
const span = (s, order) => s.split(/,\s*/).flatMap(p => { const [a, b] = p.split('--').map(x => x.trim()), i = order.indexOf(a), j = b ? order.indexOf(b) : i; if (i < 0 || j < i) throw Error('cannot read the range ' + p); return order.slice(i, j + 1) });
const A = (u, t, title) => `<a href="${esc(u)}" target="_blank" rel="noopener"${title ? ` title="${esc(title)}"` : ''}>${t}</a>`;
function links(name, n, sub) { const refs = LINKS[name][n], bad = m => { throw Error(`${name}, section ${n + 1}: ${m}`) };
  const inner = sub.replace(/^\(|\)$/g, '').split(/\s*\\textbullet\\ /), note = []; let os = '', book = '';
  for (const part of inner) { let m;
    if (m = part.match(/^OpenStax (?:Vol\.\\ (\d): )?(.*)$/)) { const v = OS[m[1] || '1'];
      os = (m[1] ? `OpenStax, Volume ${m[1]}: ` : 'OpenStax: ') + span(m[2], Object.keys(v.sections)).map(k => A(`https://openstax.org/books/${v.book}/pages/${v.sections[k][0]}`, `${k} ${text(v.sections[k][1])}`)).join(' · ') }
    else if (m = part.match(/^Bridges? (.*)$/)) { const want = span(m[1], ORDER).join(), have = [...new Set(refs.map(r => r[0].split('#')[0].replace(/^0/, '')).filter(p => !p.startsWith('opt')))].join(); if (want !== have) bad(`the sheet says Bridges ${want}, book-links.json has ${have}`) }
    else if (!part.startsWith('optional page')) note.push(text(part)) }
  if (!os || !refs) bad('no links');
  const by = new Map; for (const [ref, t] of refs) { const p = ref.split('#')[0]; if (!by.has(p)) by.set(p, []); by.get(p).push([ref, t]) }
  book = [...by].map(([p, l]) => { const url = r => BOOK + r.replace('#', '.html#'), opt = p.startsWith('opt');
    if (opt) return l.map(([r, t]) => A(url(r), esc(t), t)).join(', ');
    return `Bridge ${p.replace(/^0/, '')} ` + l.map(([r, t]) => { const m = t.match(/^(Practice|Prep): (.*)$/); return A(url(r), m ? m[1] : l.length > 1 || p === '20' ? 'test review' : 'the last class', `Bridge ${p.replace(/^0/, '')}, ${t}`) }).join(', ') }).join(' · ');
  return `<p class="links">${note.length ? `<span class="note">${note.join('; ')}</span>` : ''}<span>Our book: ${book}</span><span>${os}</span></p>` }

// ---------- one page ----------
const para = s => s.split(' || ').map(p => { const m = p.trim().match(/^\$([^$]+)\$$/); return m ? `<div class="eq">${m[1].split(/\\q?quad(?=[^a-z])/).filter(x => x.trim()).map(x => `<span>${math('\\displaystyle ' + x.trim().replace(/^\\text\{,/, '\\text{'))}</span>`).join(' ')}</div>` : `<p>${text(p)}</p>` }).join('');
const PDFNAME = n => `pdf/${n}.pdf`;
const head = (title, extra = '') => `<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>\n<link rel="stylesheet" href="katex/katex.min.css"><link rel="stylesheet" href="page.css">${extra}</head>\n`;
export function page(name) { const S = sheet(name), P = panels(name), seen = new Set, rows = S.sections.flatMap((s, i) => s.items.filter(x => x.tex).map((x, j) => Object.assign(x, {id: `eq-${i + 1}-${j + 1}`})));
  if (rows.length !== P.rows.length) throw Error(`${name}: ${rows.length} equations on the sheet, ${P.rows.length} in panels/${name}.txt`);
  rows.forEach((r, i) => { const p = P.rows[i], at = `panels/${name}.txt line ${p.line}`;
    if (p.tex !== r.tex) throw Error(`${at}: the sheet has  ${r.tex}\n  but the panel was written for  ${p.tex}\n  Check the explanation and example, then copy the new formula to the "= " line.`);
    for (const k of ['when', 'ex']) if (!p[k]) throw Error(`${at}: no "${k}:"`);
    const dict = new Map([...P.symbols, ...p.sym]); r.used = []; r.marked = mark(r.tex, dict, r.used); r.dict = dict; r.p = p; r.used.forEach(k => seen.add(k)); for (const k of p.sym.keys()) if (!r.used.includes(k)) throw Error(`${at}: ${k} is not in this formula`) });
  for (const k of P.symbols.keys()) if (!seen.has(k)) throw Error(`panels/${name}.txt: the symbol ${k} is in no formula`);
  // symbol table
  const base = k => k.replace(/^\\Delta\s*/, ''); const tab = S.symbols.map((c, i) => { const key = c.sym === 'CoM' ? '\\text{CoM}' : c.sym.replace(/^\$|\$$/g, ''), note = P.table.get(key); if (!note) throw Error(`panels/${name}.txt: no note under "# table" for ${key}`); P.table.delete(key);
    const list = key.split(/,\s*(?![^{]*\})/).map(x => x.trim()), use = rows.filter(r => r.used.some(k => list.includes(k) || list.includes(base(k))) || (key === '\\text{CoM}' && /CoM/.test(r.tex + r.label)));
    return `<div class="cell trig" id="sym-${i + 1}"><div class="s" role="button" tabindex="0" aria-expanded="false" aria-controls="p-sym-${i + 1}">${text(c.sym)}</div><div class="d">${text(c.def)}</div></div>` +
      `<div class="panel" id="p-sym-${i + 1}" role="dialog" aria-label="Symbol" tabindex="-1" hidden><button class="x" aria-label="Close">×</button><h3>${text(c.sym)}</h3><p>${text(c.def).replace(/^./, x => x.toUpperCase())}.</p><p>${text(note)}</p>${use.length ? `<p class="used">Used in: ${use.slice(0, 6).map(r => `<button data-go="${r.id}">${text(unbul(r.label))}</button>`).join(' ')}${use.length > 6 ? ` and ${use.length - 6} more` : ''}</p>` : ''}</div>` }).join('\n');
  if (P.table.size) throw Error(`panels/${name}.txt: not in the sheet's symbol table: ${[...P.table.keys()]}`);
  const row = r => `<div class="row trig" id="${r.id}"><div class="L">${text(r.label)}</div><div class="F" role="button" tabindex="0" aria-expanded="false" aria-controls="p-${r.id}">${math('\\displaystyle ' + r.marked, 'htmlAndMathml')}</div></div>` +
    `<div class="panel" id="p-${r.id}" role="dialog" aria-label="${esc(plain(r.label)) || 'Equation'}" tabindex="-1" hidden><button class="x" aria-label="Close">×</button><h3>${text(unbul(r.label))}</h3>` +
    (r.used.length ? `<ul class="syms">${r.used.map((k, i) => { const d = r.dict.get(k); return `<li data-s="${i}"><span class="k">${math(k)}</span><span>${text(d.def)} ${d.unit === '-' ? '' : `<span class="u">(${text(d.unit)})</span>`}</span></li>` }).join('')}</ul>` : '') +
    `<p><b>When it works.</b> ${text(r.p.when)}</p><div class="ex"><b>Example.</b> ${para(r.p.ex)}</div>${r.p.more ? `<details><summary>Dig deeper</summary>${para(r.p.more)}</details>` : ''}</div>`;
  const secs = S.sections.map((s, i) => `<section><h2>${i + 1}. ${text(s.title)}</h2>${links(name, i, s.sub)}<div class="tab">${s.items.map(x => x.tex ? row(x) : `<div class="band${x.bonus ? ' bon' : ''}">${text(x.band)}</div>`).join('\n')}</div></section>`).join('\n');
  const foot = text(S.foot.replace(/\\\\/g, ' ')).replace(/<code>(hoppese[^<]*)<\/code>/g, (_, u) => A('https://' + u, u)).replace(/<code>([a-z-]+)<\/code>/g, (_, u) => A(SIMS + u + '/', u));
  const title = text(S.title);
  return {title, sub: text(S.sub), rows, html: head(title.replace('Equation Sheet: ', '') + ' · Physics 1 equation sheet') + `<body><main>\n<nav><a href="index.html">All sheets</a> <a class="pdf" href="${PDFNAME(name)}" download="physics1-${name}.pdf">Download the printable sheet (PDF)</a></nav>\n<header><h1>${title}</h1><p>${text(S.sub)}</p></header>\n<p class="how">Point at any equation or symbol, or tap it, to see what it means and an example.</p>\n<p class="leg">${text(S.legend)}</p>\n<h3 class="sy">Symbols and constants</h3>\n<div class="sym">${tab}</div>\n${S.notes.map(n => `<p class="snote">${text(n)}</p>`).join('')}\n${secs}\n<footer>${foot}</footer>\n</main><script src="page.js"></script></body></html>\n`} }
const index = ps => head('Physics 1 equation sheets') + `<body><main class="index">\n<header><h1>Physics 1 equation sheets</h1><p>Every equation opens to show what it means, when it works and an example.</p></header>\n${SHEETS.map((n, i) => `<div class="card"><h2><a href="${n}.html">${ps[i].title.replace('Equation Sheet: ', '')}</a></h2><p>${ps[i].sub.replace(/^Physics 1\s*(&emsp;)?\s*•\s*(&emsp;)?/, '')}</p><p><a href="${n}.html">Open the sheet</a> · <a href="${PDFNAME(n)}" download="physics1-${n}.pdf">Printable PDF</a></p></div>`).join('\n')}\n</main></body></html>\n`;

if ((process.argv[1] || '').endsWith('build.mjs')) { const check = process.argv.includes('--check'), stale = [], ps = SHEETS.map(page);
  const files = [...SHEETS.map((n, i) => [n + '.html', ps[i].html]), ['index.html', index(ps)]];
  for (const [f, h] of files) { const p = join(HERE, f), old = existsSync(p) ? rd(p, 'utf8') : ''; if (old !== h) { if (check) stale.push(f); else wr(p, h) } }
  const sp = join(HERE, 'pdf/sources.json'), src = existsSync(sp) ? JSON.parse(rd(sp)) : {};
  for (const n of SHEETS) { const t = join(TEX, n + '.tex'), h = createHash('sha256').update(rd(t)).digest('hex'); if (src[n] === h && existsSync(join(HERE, PDFNAME(n)))) continue; if (check) { stale.push(PDFNAME(n)); continue }
    const d = mkdtempSync(join(tmpdir(), 'eq-')); try { for (const _ of [1, 2]) execFileSync('pdflatex', ['-interaction=nonstopmode', '-halt-on-error', '-output-directory=' + d, n + '.tex'], {cwd: TEX, stdio: 'pipe'});
      const over = rd(join(d, n + '.log'), 'latin1').match(/Overfull.*/g); if (over) throw Error(`${n}.tex: ${over.join('; ')}`); copyFileSync(join(d, n + '.pdf'), join(HERE, PDFNAME(n))); src[n] = h } finally { rmSync(d, {recursive: true}) } }
  if (!check) wr(sp, JSON.stringify(src, null, 1) + '\n');
  if (stale.length) { console.error('Out of date: ' + stale.join(', ') + '. Run: node build.mjs'); process.exit(1) }
  console.log(SHEETS.map((n, i) => `${n}: ${ps[i].rows.length} equations`).join(', ') + (check ? '; everything matches the printed sheets' : '; written')) }
