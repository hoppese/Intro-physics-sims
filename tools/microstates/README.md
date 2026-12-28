# Microstates sources

`microstates/index.html` is built from the files here: one self-contained page, no libraries. **Edit the files here,
never the built page**, then from the repo root:

    sh tools/microstates/build.sh        # tests, then write the page
    sh tools/microstates/build.sh test   # tests only

| Activity | What it does |
| --- | --- |
| **Coins** (`coins`) | 1 to 100 coins, turned by hand or flipped at random; ways for each number of heads |
| **One block** (`block`) | up to 8 oscillators and 12 energy units; drag units; keeps a list of the different microstates found |
| **Two blocks** (`two`) | A and B (1 to 500 oscillators each) share up to 1,000 units; drag units, or let them hop; ways for every split |

**Counting** is exact (BigInt): `(q+N-1)! / (q! (N-1)!)` for a block, the product for two. The tests compare it with
arrangements written out one by one. **The hop** picks two different oscillators at random; if the first has a unit it
gives one to the second. Each step is as likely as its reverse, so every microstate is equally likely in the long run.
Do not change it to "pick a random unit": that favors some microstates.

**Optional layers**, off until their button is pressed (for a second day): *Entropy*, ln(ways) of A, of B and of both,
with curves in place of the bars; *Temperature*, the factor by which each block's count grows with one more unit, and
`k_B T / ε = 1 / ln(factor)`. That is a step of one whole unit, so it is a good temperature only for many oscillators.

## Links and tasks (`docs/BENCH-TASKS.md`, lab id `microstates`)

- `?mode=coins&N=10`, `?mode=block&N=3&q=2`, `?mode=two&NA=10&NB=40&q=100&qA=100`, or `?setup=<base64url JSON>`:
  `{ "mode": "two", "two": { "NA": 3, "NB": 3, "q": 6, "qA": 6 } }`. A setup may give `units` (each oscillator's units,
  A's first) in place of `qA`, or `heads` (`[1,0,1]`) for coins.
- `layers=entropy,temperature` opens the layers. In a task their buttons appear only if this names one.
- `lock=`: `N` (sizes), `q`, `move` (dragging, turning coins), `run`, `jump` (All in A, tapping a bar). In a task the
  activity is always locked.
- `hide=`: `ways` (every count and the chart), `product`, `total`, `share`, `ratio`, `average`, `chart`, `trace`, `log`.
  The curves of the entropy layer go with `chart`.
- State: `parts` (coins with `heads`, or blocks with `units`), `derived` (`heads`, `ways`, `total`; or `found`, `ways`;
  or `qA`, `qB`, `waysA`, `waysB`, `ways`, `max`, `most`). Counts too long for a plain number are sent as text.
- Goal test, "drag units to the split with the most ways": `s.derived.most.includes(s.derived.qA)`. "Build every
  microstate": `s.derived.found === s.derived.ways`.
