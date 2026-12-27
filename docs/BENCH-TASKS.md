# Benches and tasks

Decided with Seth on 2026-12-04: **one main digital lab ("bench") per unit, many tasks inside it.**
Students learn a bench once and come back to it. A drill or a prep question is a *task*: the bench opens already set
up, shows only the parts the task needs, and the page around it checks a goal and gives feedback. The full open bench
is always one click away, ungraded. Old single-purpose sims are not thrown away: their core idea becomes a small
embedded element in a book page (a few sliders, something to draw, a short loop), with nothing to learn.

Benches: Motion Bench, Forces Bench, Circular Motion, Energy Track, Momentum Bench, Rotation Bench, Fluids Bench (Physics 1);
Circuit Bench, Optics Bench, Electrostatics Bench, and later a magnetic-field lab (Physics 2).

## Three strengths of task

1. **Watch and predict**: everything locked; the student changes one thing or presses Go after committing to a prediction.
2. **Fix it**: the setup is wrong in one way; find it and put it right.
3. **Build it**: start from an empty or nearly empty bench ("build an RC circuit with this time constant").

Feedback after a wrong try names ONE thing, most important first, gently at first and more directly on later tries.
It never gives the answer away on the first try.

## Bench task protocol, version 1

The bench does not grade. It reports what the student has built; the page (the after-class engine in
`intro-physics-i/afterclass`, later an LTI server) decides whether the goal is met. That keeps answers out of the bench
and lets one bench serve any number of tasks.

### Opening a bench for a task (URL parameters)

| parameter | meaning |
|---|---|
| `task=1` | task mode: hide the preset menu, the share button and anything else that would let the student leave the task; keep Reset (which returns to this task's setup, not to the bench's default) |
| `setup=<text>` | the starting state, as base64url-encoded JSON in the bench's own setup format (the same format its share links and presets use; document it in the bench's README) |
| `allow=a,b,c` | the only kinds of part the student may add (the palette shows these and no others); absent = everything; present but empty (`allow=`) or `allow=none` = nothing |
| `lock=a,b,c` | things the student may not change: ids of parts in the setup (`3`), one setting of one part (`3.angle`), or bench-specific words such as `gravity`, `mass`, `friction`, `view` (documented per bench) |
| `show=a,b,c` / `hide=a,b,c` | readouts, graphs and switches to show or hide (a prediction task hides the values it asks about) |
| `knob=<what>\|<label>\|<unit>\|<step>` | the task's one editable thing, repeated in a yellow bar above the picture, already open and with + and − (`tools/task-knob.js`; several, separated by `;`). `<what>` names it as the bench does: `f1.F` (one setting of one part), `w1.to+w2.to` (one box for two settings that must be equal), `w2.d` (Rotation Bench: the distance from the pivot), or the accessible name of a panel box A bench whose task is a toss or a launch marks that button `data-knob-go`: the bar then has one that presses it, and `derived.game.typed` tells the page which number is in the box, so that one not thrown yet costs no try. |
| `stage=N` | only the controls of stage N, with an All controls button for the rest; not only for tasks. Which stages each bench has: see `STAGED-CONTROLS.md` |

Locks bind only the parts the task's setup starts with: a part the student adds (as `allow=` lets them) is theirs to
change, move and remove, while words that are not about a part (such as `gravity` or `view`) still hold for everything;
the catch-all check and `load` use the same rule.

Unknown parameters and unknown words are ignored, never an error. Without `task=1` the bench behaves exactly as before.

### Messages (window.postMessage between the bench's page and its parent page)

From the bench to `window.parent` (only when it is inside a frame), always with `{ source: 'bench', v: 1, lab: '<id>' }`:

- `{ type: 'ready' }` once, when the bench can accept messages.
- `{ type: 'size', width, height }`: the bench's own card in CSS pixels, at the start and whenever it changes, so the
  page can size its frame exactly (nothing cut off, no grey margin). A frame cannot measure a page on another site.
- `{ type: 'state', state, setup }` whenever something the student did changes the state (debounced, at most about five a
  second; also once right after `ready`, and when a run starts, stops or ends).
  `setup` is the bench as it is now, in its setup format, for the page to save and send back after a reload
  (the summary is for goal tests, not for restoring).
- `{ type: 'number', text, stays: true }` when a number box could not use what was typed ("0.0.4544" is not a number, the
  largest allowed is 16, or the box was left empty). The page shows the text at every Check and uses no try, until the same
  message comes with an empty text: a usable number was typed (`tools/number-box.js`). The yellow bar keeps what was typed.
- `{ type: 'event', name, data }` for moments worth knowing about (for example `run-start`, `run-end`, `collision`,
  `left-the-track`), where the bench has them.

From the parent to the bench, with `{ source: 'task', v: 1 }`:

- `{ type: 'get' }`: answer with a `state` message now.
- `{ type: 'reset' }`: go back to the task's setup, with the clock at zero, even when nothing has changed.
- `{ type: 'run' }` / `{ type: 'pause' }`: where the bench has a Go button.
- `{ type: 'load', setup }`: replace the bench with this setup (a student's saved work); Reset still returns to the
  task's own setup, and `changed` is still counted from it. The clock starts at zero. A setup that breaks the task's
  locks (or adds a part `allow=` forbids) is refused and the bench stays as it is.

The bench takes messages only from `window.parent` (`event.source`), and posts with target `*` (nothing it sends is
secret). The page takes messages only from its frame's own window (`event.source === frame.contentWindow`) and from
the origin it opened the frame at (`null` or `file://` when the page is opened from disk).

### Looks a task can ask for

- Forces Bench, setup `lift: { person, floor, stop, rest }`: the block `person` is drawn as a person on a scale in an
  elevator car, with its velocity beside it; the clock stops at `stop` seconds and the last picture stays.
- Rotation Bench, a force with `rope: 1`: drawn as a rope to a hook above the pin, with the angle marked.
- Momentum Bench, `show=axes` (axes, a cross at the origin, live coordinates) and `show=height` (a satellite's speed and
  height; also without `task=1`); `hide=elastic` and `hide=clock`.

### The state summary

`state` is plain JSON, small (well under 50 kB), and written for goal tests, not for restoring the bench:

- `parts`: what is on the bench, each with its kind, id, and the physical quantities a teacher would name
  (masses in kg, positions in m, angles in degrees, charges in C, resistances in Ω, ...), in SI units.
- `derived`: the quantities the bench computes and shows (net force and acceleration of each body, each force as a
  vector with its kind, currents and voltages, time constant, total momentum and energy, ...).
- `run`: `{ running, t, ended }`, and for a finished run a few summary numbers where they make sense.
- `changed`: what the student has changed since the setup (ids and a count), so "you have not changed anything yet"
  is possible.

Each bench documents its summary in its README, with one worked example of a goal test. Numbers are rounded to about
six significant figures. Internal ids must stay the same from one message to the next.

### Goal tests (in the page, not in the bench)

A goal is a list of checks over the state summary, each with the feedback to give when it fails, most important
first. A check is a small pure function or a declarative rule (`near`, `equals`, `exists`, `count`, `direction`),
with tolerances stated. The same checks must be able to run on a server later.

## Rules for every bench

- Follows `docs/CONVENTIONS.md` (notation, layout, label placement, panel fits the screen at 1440×800 and 1512×828
  with no page scroll, phone layout).
- Built like Forces Bench: `tools/<bench>/src/*.js`, `markup.html`, `build.sh` (runs the tests, then writes the bundle
  `<bench>/index.html`), tests in `tools/<bench>/test/` including a no-overlap check of canvas labels.
- Presets with realistic numbers; a derived quantity students compute never lands on exactly 1.
- An Info overlay with the formulas and one worked example; no answers to any graded question.
- Share links and `?setup=` use one format.

## Changes to version 1 while building the first bench (Forces Bench, 2026-12-04)

Added, all backward compatible (a bench or page that ignores them still works):

- `size` message (bench to page): the only way a page on another site (Moodle, the book) can make the frame exactly
  the bench's size.
- `setup` alongside every `state`, and the `load` message (page to bench): saved progress must put the bench back
  after a reload, and the summary is deliberately not a restore format.
- `allow=` empty (or `allow=none`) means "nothing may be added"; `lock=` takes `id.setting` as well as ids and words.

## A second bench joining the protocol: checklist

1. `tools/<bench>/src/NN-task.js` (copy Forces Bench's `66-task.js` and adapt): read `task`, `setup`, `allow`, `lock`,
   `show`, `hide`; ignore anything unknown. `setup=` takes the same code as the bench's share link (and the plain JSON
   form, base64url).
2. Task mode hides presets, share, "new / clear" and links to other sims; New becomes Reset (to the task's setup).
   If the bench's own share links already use a parameter name the protocol uses (Forces Bench's `hide=1`), that old
   meaning must be ignored when `task=1`.
3. Locks enforced at every path (typing, chips, keys, drags, handles, add, delete, undo), plus one catch-all that
   compares the scene before and after any change and takes back what breaks a lock. Locked values show as plain text.
4. Messages exactly as above, only with `task=1` and inside a frame: `ready`, `size`, `state { state, setup }`
   (throttled to about 5 a second, only when changed), `event`; accept `get`, `reset`, `run`, `pause`, `load` from
   `window.parent` only (check `event.source === window.parent`). A bench that is framed WITHOUT `task=1` sends
   nothing. `size` needs a `data-bench-card` element in `markup.html`. (Rotation Bench and Fluids Bench were first built
   without `size`, `setup` and `load`; found in testing on 2026-12-07.)
   Reset after a run with nothing changed still restarts the clock. Events already reported are counted per run
   (a second run reports them again), and the event that ends a run is sent before `run-end`.
5. The summary (`parts`, `derived`, `run`, `changed`) in SI, six significant figures, stable ids, under 50 kB,
   documented in the bench's README with one worked goal test.
6. Without `task=1` nothing changes: a test that the open bench's panel and presets are as before.
7. Tests in `tools/<bench>/test/t-task.js`, run by `build.sh`: parameter parsing, every lock path, the summary for the
   bench's real tasks, label no-overlap in the tasks' setups.
8. On the page side nothing new is needed: a task is a `kind: 'bench'` spec with `lab: '<bench>'` (afterclass
   `tasks/*.js`), and the frame URL is `<sims base><lab>/`.
