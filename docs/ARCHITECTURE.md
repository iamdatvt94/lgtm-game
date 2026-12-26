# Architecture

One agent proposed this design. Another challenged it by building and running the main claims. This page keeps what survived. Sizes are gzip.

## Decisions

| Topic             | Decision                                  | Why                                                                                                   |
| ----------------- | ----------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Language          | TypeScript                                | The heavy part, running player code, is already WebAssembly. A warm probe takes about 3 ms.           |
| Interface library | Move from React to Preact                 | A trial cut the main chunk from 79.5 kB to 19.9 kB and passed every browser test.                     |
| Diff              | Build it at build time, remove CodeMirror | A trial replaced a 131 kB chunk with about 0.7 kB. It also allows a stricter Content-Security-Policy. |
| 3D company        | Plain Three.js, loaded after the game     | The game must be complete without it, and without WebGL.                                              |
| Storage           | A decision log in localStorage            | Small and synchronous. IndexedDB is not kept any longer by browsers.                                  |
| Server            | None                                      | Nothing needs one. Players can edit their own score, and nothing is competitive.                      |

Rejected as unnecessary: a session layer, numeric puzzle codes, a plugin system for renderers, signed saves.

## A company for every player

- Everyone reviews the same pull requests on the same day. Only the company is personal, and it gives no advantage.
- The log of decisions is the truth. The company is derived from a random seed and the log, and is never stored.
- Every daily decision counts. Practice may animate the company but is never logged.
- Each entry keeps the money it changed, because later rule changes must not rewrite the past.
- Before every write, read the log again and merge. The first decision wins. This protects players with two tabs.
- A save that cannot be read is copied aside, never overwritten. A save from a newer version is read-only.

The world receives facts only. It never receives the pull request under review, because it must not hint at the answer. After any event, `setState` with the same facts must give the same picture. An HTML list shows the same facts for people who cannot see the canvas.

## Same puzzles for everyone

Each puzzle gets a `since` shift, always in the future when it is added, and the list is sorted by id before it is shuffled. Otherwise a release at noon changes that day's shift. Retired puzzles stay in the build so old saves can still be read.

## Budgets, checked in CI

| Group                         | Limit  |
| ----------------------------- | ------ |
| First screen: HTML, JS, CSS   | 30 kB  |
| Engine, loaded in advance     | 260 kB |
| World code, loaded afterwards | 200 kB |

## Order of work

Steps 1 to 5 can run in parallel after the first playable game is merged.

1. Static diff and a stricter Content-Security-Policy.
2. `since`, retired puzzles, and sorting by id.
3. Decision log and seed, with tests for two tabs and for a new day.
4. Size and import checks in CI.
5. The 3D company as a separate renderer.
6. Preact, after step 1. Repeat the trial on the current major version first.
7. Test bench, then the company in the game, after steps 3, 5 and 6.
8. More puzzles, at least 25, so that a second shift is new.

Before launch: steps 1 to 8, a test on real phones and in Safari and Firefox, and ten people who play it.

After launch: export and import of a company, then a link to visit one. A shared company must not show which puzzles had bugs.
