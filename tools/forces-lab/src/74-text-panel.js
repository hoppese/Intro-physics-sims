// =====================================================================
// TextPanel -- the text view's page: the list of nodes TextKit puts on the page (07-text-kit.js), each control wired to
// the same workbench actions the picture's controls use. What may be changed, added or seen follows the task's rules and
// the stage exactly as in Panel. `say` speaks through the page's live region; one sentence for one action.
// =====================================================================
class TextPanel {
  static KEY = 'benches.textView';      // remembered in this browser, for every bench that has a text view
  // on at the start? The address decides (?text=1, ?text=0), else what was chosen last time
  static wanted(search, store) { let q = null; try { q = new URLSearchParams(search).get('text'); } catch (e) {} if (q != null) return /^(1|true|yes)$/i.test(q); try { return store.getItem(TextPanel.KEY) === '1'; } catch (e) { return false; } }
  static remember(on, store) { try { store.setItem(TextPanel.KEY, on ? '1' : '0'); } catch (e) {} }

  // app: { bench, state, refresh(), say(text) }
  constructor(app) { this.app = app; this.kind = ''; this.form = {}; this.preset = PRESETS[0].key; this.seconds = 2; this.when = 0; this.last = ''; this.spot = ''; this.far = ''; }
  get b() { return this.app.bench; }
  // do something, draw the result, then say one thing about it
  act(fn) { const b = this.b, was = b.notice, out = fn(), note = b.notice && b.notice !== was ? b.notice.text : ''; b.dirty = true; this.app.refresh(); this.app.say(out || note || ''); }

  nodes() { const b = this.b; if (!b.selected) { const el = TextBench.first(b); if (el) { b.selId = el.id; b.dirty = true; } }
    return [...this.intro(), ...this.bench(), ...this.change(), ...this.adding(), ...this.whole(), ...this.clock(), ...this.results()]; }

  intro() { const b = this.b; return [{ k: 'top', t: 'h', level: 2, text: 'Text view' }, { k: 'intro', t: 'p', text: [
    b.task ? 'The task is above this bench on the page, and its Check button and feedback are below it. Everything on the bench can be read and changed here in words. Where the task says to click something, choose it under “Change a part”.' : 'Everything on the bench can be read and changed here in words. The sections are: what is on the bench, change a part, add a part, the whole bench, run the clock, and results.',
    'x is measured to the right and y upward, in meters. Type a value and press Enter, or leave the box, to set it.', TextBench.mayChange(b)] }]; }

  bench() { const b = this.b, items = TextBench.parts(b), g = b.has('g') || Math.abs(b.scene.opts.g - 9.8) > 1e-9; return [{ k: 'h-on', t: 'h', level: 2, text: 'What is on the bench' }, items.length ? { k: 'on', t: 'list', label: 'Parts on the bench, as set up', items } : { k: 'none', t: 'p', text: 'Nothing yet. Add a floor or a ramp, then a block on it.' }, ...(g ? [{ k: 'g-now', t: 'p', text: 'Gravity here: g = ' + Fmt.num(b.scene.opts.g, 2) + ' m/s².' }] : [])]; }

  change() { const b = this.b, el = b.selected, out = [{ k: 'h-change', t: 'h', level: 2, text: 'Change a part' }]; if (!el) return [...out, { k: 'nopart', t: 'p', text: 'There is nothing on the bench to change yet.' }];
    const L = b.scene.label(el), all = TextBench.settings(b, el), fixed = all.filter((s) => !s.open);
    out.push({ k: 'part', t: 'select', label: 'Part to change', value: el.id, options: b.scene.els.map((e) => ({ v: String(e.id), l: b.scene.label(e) })), on: (v) => this.act(() => { b.select(b.scene.get(+v)); return TextBench.describe(b, b.selected); }) });
    if (all.some((s) => s.open)) for (const s of all.filter((x) => x.open)) out.push({ k: 'f-' + el.id + '-' + s.key, t: 'field', label: s.name + ' of ' + L + (s.unit ? ', in ' + s.unit : ''), value: s.value, hint: TextBench.hint(b, el, s), on: (text) => this.act(() => TextBench.change(b, el, s.key, text)) });
    if (fixed.length) out.push({ k: 'fixed', t: 'p', text: 'Fixed for this task: ' + fixed.map((s) => s.name.charAt(0).toLowerCase() + s.name.slice(1) + ' ' + TextBench.num(s.value) + (s.short === '°' ? '°' : s.short ? ' ' + s.short : '')).join('; ') + '.' });
    if (TextBench.mayMove(b, el)) { const places = TextBench.places(b, 'block', el).filter((p) => p.v); if (places.length) { if (!places.some((p) => p.v === this.spot)) this.spot = places[0].v; const on = this.spot.startsWith('on:') && b.scene.get(+this.spot.slice(3)) instanceof Surface;
      out.push({ k: 'move', t: 'group', label: 'Move ' + L, nodes: [{ k: 'move-to', t: 'select', label: 'Put it', value: this.spot, options: places, on: (v) => this.act(() => { this.spot = v; }) },
        ...(on ? [{ k: 'move-far', t: 'field', label: 'Distance along the surface, in meters', hint: 'From the low end of a ramp, or the left end of a floor. Empty: the middle.', value: this.far, on: (v) => { this.far = isFinite(TextBench.parse(v)) ? String(TextBench.parse(v)) : ''; this.app.refresh(); } }] : []),
        { k: 'move-go', t: 'button', label: 'Move ' + L, on: () => this.act(() => { const ok = TextBench.move(b, b.selected, this.spot, on && this.far !== '' ? +this.far : null); return ok && b.selected ? TextBench.describe(b, b.selected) : ''; }) }] }); } }
    if (b.has('build') && !el.isLink && b.canAdd(el instanceof Surface ? 'floor' : el.type)) out.push({ k: 'copy', t: 'button', label: 'Copy ' + L, on: () => this.act(() => { const c = b.duplicate(); return c ? 'Copied. ' + TextBench.describe(b, c) : ''; }) });
    if (b.mayDelete(el)) out.push({ k: 'remove-' + el.id, t: 'button', label: 'Remove ' + L, on: () => this.act(() => { const n = b.scene.els.length; b.remove(); const more = n - b.scene.els.length - 1; return more < 0 ? '' : L + ' is removed' + (more > 0 ? ', and ' + more + (more === 1 ? ' thing' : ' things') + ' joined to it.' : '.'); }) });
    return out; }

  adding() { const b = this.b, R = b.task && b.task.rules, kinds = ADD_MENU.filter((m) => b.canAdd(m.key)); if (!kinds.length || !(b.has('build') || (R && R.allow))) return [];
    if (!kinds.some((m) => m.key === this.kind)) this.kind = (kinds.find((m) => !b.scene.blocks.length && !b.scene.isEmpty && m.key === 'block') || (b.scene.isEmpty && kinds.find((m) => m.key === 'floor')) || kinds[0]).key;
    const key = this.kind, m = kinds.find((x) => x.key === key), f = this.form, sc = b.scene, opt = (list) => list.map((e) => ({ v: String(e.id), l: sc.label(e) })), pick = (k, label, options, dflt) => { if (!options.some((o) => o.v === f[k])) f[k] = (options[dflt || 0] || options[0]).v; return { k: 'add-' + k, t: 'select', label, value: f[k], options, on: (v) => this.act(() => { f[k] = v; }) }; };
    const nodes = [{ k: 'add-kind', t: 'select', label: 'Kind of part', value: key, options: kinds.map((x) => ({ v: x.key, l: x.label })), on: (v) => this.act(() => { this.kind = v; f.where = undefined; }) }];
    const ends = sc.els.filter((e) => e instanceof Block || e instanceof Anchor), pulleys = sc.ofType(Pulley); let why = '';
    if (key === 'push') { if (sc.blocks.length) nodes.push(pick('on', 'Push or pull on', opt(sc.blocks))); else why = 'An applied force needs a block to act on.'; }
    else if (m.link) { if (ends.length < 2 || !sc.blocks.length) why = 'A ' + key + ' joins two things, blocks or anchors. Put them on the bench first.';
      else { nodes.push(pick('from', 'From', opt(ends))); if (key === 'rope' && pulleys.length) { nodes.push(pick('p1', 'Over', [...opt(pulleys), { v: '0', l: 'No pulley' }])); if (pulleys.length > 1 && f.p1 !== '0') nodes.push(pick('p2', 'Then over', [{ v: '0', l: 'No other pulley' }, ...opt(pulleys.filter((p) => String(p.id) !== f.p1))])); }
        nodes.push(pick('to', 'To', opt(ends.filter((e) => String(e.id) !== f.from)))); } }
    else { const places = TextBench.places(b, key); if (places.length > 1) nodes.push(pick('where', 'Where', places)); else f.where = ''; }
    if (why) nodes.push({ k: 'add-why', t: 'p', text: why });
    else nodes.push({ k: 'add-go', t: 'button', label: 'Add ' + m.label.toLowerCase(), on: () => this.act(() => { const el = TextBench.add(b, key, { where: f.where, on: f.on, from: f.from, to: f.to, over: [f.p1, f.p2].filter((x, i) => x && x !== '0' && pulleys.some((p) => String(p.id) === x) && (i === 0 || f.p1 !== '0')) }); return el ? 'Added. ' + TextBench.describe(b, el) + ' It is now the part to change.' : ''; }) });
    return [{ k: 'h-add', t: 'h', level: 2, text: 'Add a part' }, { k: 'add', t: 'group', label: 'New part', nodes }]; }

  whole() { const b = this.b, R = b.task && b.task.rules, out = [{ k: 'h-all', t: 'h', level: 2, text: 'The whole bench' }];
    if (!b.task && b.has('presets')) { const list = PRESETS.filter((p) => b.has(Stage.preset(p.key))); out.push({ k: 'presets', t: 'group', label: 'Classic problems', nodes: [{ k: 'preset', t: 'select', label: 'Problem', value: this.preset, options: list.map((p) => ({ v: p.key, l: p.label })), on: (v) => { this.preset = v; } },
      { k: 'preset-go', t: 'button', label: 'Open this problem', on: () => this.act(() => { const p = PRESET(this.preset); b.loadPreset(p.key); this.last = ''; return p.label + ' is on the bench, with ' + b.scene.els.length + ' parts.' + (b.hidden ? '' : ' ' + p.note + '.'); }) }] }); }
    if (b.can(null, 'g') && b.has('gravity')) { const near = Panel.G.find(([g]) => Math.abs(g - b.scene.opts.g) < 1e-9); out.push({ k: 'gravity', t: 'select', label: 'Gravity', value: near ? near[0] : '', options: [...(near ? [] : [{ v: '', l: 'g = ' + Fmt.num(b.scene.opts.g, 2) + ' m/s²' }]), ...Panel.G.map(([g, n]) => ({ v: String(g), l: n + ', g = ' + g + ' m/s²' }))], on: (v) => this.act(() => { if (v) b.setG(+v); return 'g is now ' + Fmt.num(b.scene.opts.g, 2) + ' m/s².'; }) }); }
    out.push({ k: 'new', t: 'button', label: b.task ? 'Reset the task' : b.staged ? 'Reset to the set-up you started from' : 'Clear the bench', on: () => this.act(() => { b.clear(); this.last = ''; return b.scene.isEmpty ? 'The bench is empty.' : 'The bench is back to its starting set-up.'; }) });
    if (!(R && R.hides('undo')) && b.has('undo')) out.push({ k: 'undo', t: 'button', label: 'Undo', on: () => this.act(() => (b.undo() ? 'Undone.' : 'There is nothing to undo.')) }, { k: 'redo', t: 'button', label: 'Redo', on: () => this.act(() => (b.redo() ? 'Done again.' : 'There is nothing to redo.')) });
    return out; }

  clock() { const b = this.b, R = b.task && b.task.rules; if (R && R.hides('clock')) return []; const told = (s) => { this.last = s; return s; };
    if (!b.started) this.last = b.scene.blocks.length ? '' : this.last;
    return [{ k: 'h-run', t: 'h', level: 2, text: 'Run the clock' }, { k: 'now', t: 'p', text: 'The clock is at t = ' + Fmt.time(b.time) + (b.started ? '.' : ', with everything as it was set up.') },
      { k: 'run-for', t: 'field', label: 'Run for, in seconds', value: this.seconds, hint: 'From 0.1 to ' + TextBench.MAXRUN + '. The result comes at once, without waiting.', on: (v) => { const s = TextBench.parse(v); if (isFinite(s)) this.seconds = Math.max(0.1, Math.min(TextBench.MAXRUN, s)); this.app.refresh(); if (!isFinite(s) || s !== this.seconds) this.app.say('Run for ' + this.seconds + ' seconds.'); } },
      { k: 'run', t: 'button', label: b.started && !b.world.stopped ? 'Run on' : 'Run', on: () => this.act(() => told(TextBench.run(b, this.seconds))) },
      { k: 'back', t: 'button', label: 'Back to the start', on: () => this.act(() => { b.reset(); this.last = ''; return 'The clock is back at zero.'; }) },
      ...(b.started ? [{ k: 'when', t: 'field', label: 'Look at the bench at time t, in seconds', value: Math.round(b.time * 100) / 100, hint: 'Goes back in the run, or on to a later time. The results below are for this time.', on: (v) => this.act(() => { const t = TextBench.parse(v); return isFinite(t) && t >= 0 ? TextBench.look(b, t) : 'That is not a time.'; }) }] : []),
      ...(this.last ? [{ k: 'h-what', t: 'h', level: 3, text: 'What happened' }, { k: 'what', t: 'p', text: this.last }] : [])]; }

  results() { const b = this.b, R = b.task && b.task.rules, out = [{ k: 'h-res', t: 'h', level: 2, text: 'Results' }]; if (!b.scene.blocks.length) return [...out, { k: 'nores', t: 'p', text: 'There is no block on the bench yet.' }];
    const slope = !b.hidden && !b.noValues && b.has('view.components') && !(R && R.hides('components')) && b.scene.blocks.some((k) => TextBench.under(b, k.id));
    if (slope) out.push({ k: 'comps', t: 'check', label: 'Also give each force along the slope and perpendicular to it', value: b.scene.opts.components, on: () => this.act(() => { b.toggleOpt('components'); return b.scene.opts.components ? 'The force tables have two more columns.' : 'The two extra columns are gone.'; }) });
    for (const el of b.scene.blocks) { const f = TextBench.forces(b, el); out.push(f.hidden ? { k: 'fh-' + el.id, t: 'p', text: f.hidden } : { k: 'ft-' + el.id, t: 'table', caption: f.caption, head: f.head, rows: f.rows }); }
    if (!b.hidden && b.noValues) out.push({ k: 'noval', t: 'p', text: 'The values of the forces are hidden for this task.' });
    const links = TextBench.links(b); if (links.length) out.push({ k: 'links', t: 'list', label: 'Ropes and springs now', items: links });
    const m = TextBench.motion(b); if (m) out.push({ k: 'motion', t: 'table', ...m }); else out.push({ k: 'nomotion', t: 'p', text: 'Velocities and accelerations are hidden for this task.' });
    if (TextBench.equilibrium(b)) out.push({ k: 'eq', t: 'p', text: 'Everything is in equilibrium: the forces on each block add to zero.' });
    return [...out, ...this.against()]; }

  // values against time, in place of the graphs
  against() { const b = this.b, R = b.task && b.task.rules, kinds = Panel.GRAPHS.filter(([k]) => k && b.hasGraph(k)); if ((R && (R.hides('graphs') || R.hides('motion'))) || !kinds.length) return [];
    const out = [{ k: 'h-time', t: 'h', level: 2, text: 'Values against time' }, { k: 'graph', t: 'select', label: 'Table of', value: b.graph || '', options: [...kinds.map(([k, l]) => ({ v: k, l })), { v: '', l: 'Nothing (no table)' }], on: (v) => this.act(() => { b.setGraph(v || null); }) }];
    const sub = b.scene.blocks.find((k) => String(k.id) === this.form.block) || (b.selected instanceof Block ? b.selected : b.scene.blocks[0]);
    if (b.graph && b.graph !== 'energy' && b.scene.blocks.length > 1) out.push({ k: 'of', t: 'select', label: 'For', value: sub.id, options: b.scene.blocks.map((k) => ({ v: String(k.id), l: b.scene.label(k) })), on: (v) => this.act(() => { this.form.block = v; }) });
    if (b.graph === 'motion' && b.has('axes')) out.push({ k: 'axis', t: 'select', label: 'Along', value: b.axis, options: Panel.AXES.filter(([k]) => k !== 's' || b.has('axis.s')).map(([k]) => ({ v: k, l: k === 's' ? 'the surface it starts on' : k })), on: (v) => this.act(() => { b.setAxis(v); }) });
    const s = TextBench.series(b, sub); if (b.graph) out.push(s ? b.started || b.world.rec.length > 1 ? { k: 'series', t: 'table', ...s } : { k: 'noseries', t: 'p', text: 'Run the clock first: the table fills in with the run.' } : { k: 'noseries', t: 'p', text: b.graph === 'forces' ? 'The forces are hidden.' : 'There is nothing to show.' });
    return out; }
}
