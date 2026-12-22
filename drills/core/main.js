// drills/core/main.js: one core-skill round on the page, chosen by the address (core/?round=vec-7) or, in a SCORM
// package, by <html data-round="vec-7"> (build-scorm.sh). With no round, or one not built yet, the page lists them all.
// With &embed=1 the round runs inside a Bridge page (core/embed.js): no header, and the Bridge saves it (never Moodle);
// there it is only its required levels, or with &part=extra only its extra-credit levels (the extra-credit page).
import { mountDrill } from '../engine/ui.js';
import { h } from '../engine/question.js';
import { roundDrill, ROUNDS, ROUND } from './round.js';
import { SKILLS } from './rounds.js';
import { startEmbed } from './embed.js';

export function main() {
  const params = new URLSearchParams(location.search);
  const id = params.get('round') || document.documentElement.dataset.round || '';
  // part (in a frame): 'bridge' (the default there: the required levels) or 'extra' (the extra-credit levels); the
  // stand-alone page plays every level (core/round.js roundDrill)
  const embed = params.get('embed') === '1', part = params.get('part') === 'extra' ? 'extra' : embed ? 'bridge' : '';
  const drill = roundDrill(id, part);
  if (embed) { document.documentElement.classList.add('embed'); startEmbed(drill, id); return; }
  if (drill) mountDrill(drill);
  else {
    const r = ROUND[id];
    document.title = 'Foundational skills';
    document.querySelector('#title').textContent = r ? `${SKILLS[r.skill].name}, Bridge ${r.bridge}: ${r.title}` : 'Foundational skills';
    document.querySelector('.scorebox').style.display = 'none';
    document.querySelector('#lmsnote').textContent = r ? `This streak is not ready yet: it waits for ${r.waits}.` : (id ? `There is no streak called “${id}”. ` : '') + 'Pick a streak.';
    document.querySelector('#levels').hidden = true;
    const list = h('div', { class: 'roundlist' });
    for (const [k, S] of Object.entries(SKILLS)) {
      list.append(h('h3', {}, S.name), h('ul', {}, ...ROUNDS.filter((x) => x.skill === k).map((x) => h('li', {},
        x.built ? h('a', { href: `?round=${x.id}` }, `Bridge ${x.bridge}: ${x.title}`) : h('span', {}, `Bridge ${x.bridge}: ${x.title} `, h('span', { class: 'nb' }, '(not built yet)')),
        h('span', { class: 'nb' }, ` · ${x.kind === 'first' ? 'first time' : 'return'}`)))));
    }
    document.querySelector('#card').replaceChildren(list);
  }
}

main();
