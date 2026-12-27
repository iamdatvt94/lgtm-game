# Architecture

One agent proposed this design. Another challenged it by building and running the main claims. This page keeps what survived. Sizes are gzip.

## Decisions

| Topic             | Decision                                  | Why                                                                                                                            |
| ----------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Language          | TypeScript                                | The heavy part, running player code, is already WebAssembly. A warm probe took about 3 ms in Node; browsers were not measured. |
| Interface library | Preact 11, without its React layer        | React made the first screen 81.8 kB, against a target of 30 kB. With Preact it is about 20 kB.                                 |
| Diff              | Build it at build time, remove CodeMirror | A trial replaced a 131 kB chunk with about 0.7 kB. It also allows a stricter Content-Security-Policy.                          |
| 3D company        | Plain Three.js, loaded after the game     | The game must be complete without it, and without WebGL.                                                                       |
| Storage           | A decision log in localStorage            | Small and synchronous. IndexedDB is not kept any longer by browsers.                                                           |
| Server            | None                                      | Nothing needs one. Players can edit their own score, and nothing is competitive.                                               |

Rejected as unnecessary: a session layer, numeric puzzle codes, a plugin system for renderers, signed saves.

## A company for every player

- Everyone reviews the same pull requests on the same day. Only the company is personal, and it gives no advantage.
- The log of decisions is the truth. The company is derived from a random 32-bit seed, created once and saved with the log, and the log itself. The company is never stored.
- Every daily decision counts. Practice may animate the company but is never logged.
- The log lives in `src/game`, under its own key beside `lgtm.daily`. An entry is `{ shift, id, outcome, misses, delta, input? }`. `outcome` is `caught`, `shipped-clean`, `shipped-bug` or `blocked`. `delta` is the total change to the balance, misses included. It is stored because later rule changes must not rewrite the past.
- `input` is kept only when `outcome` is `caught`. It is the canonical input from the judge, at most 200 characters; a longer one is left out, never cut. On load, a bad `input` is dropped and the entry is kept. It is shown as plain text, given only to the sandbox, and never leaves the device. If storage is full, drop inputs, oldest first, never a decision.
- The company name has its own key beside the log. `src/game` owns both keys. It is optional, at most 32 characters, and shown as plain text. Without it, the seed gives the name. The bar shows it whole. The roof shows as many whole words as fit in 12 letters, without accents, or LGTM when the sign has no letters for it.
- An entry is identified by `shift` and `id` together, because puzzles repeat. Entries are ordered by shift, then by position in that day's queue.
- On load, before `lgtm.daily` can be replaced, add its decisions to the log, whatever day they belong to.
- Check every field of a saved entry, as `storage.ts` does.
- `lgtm.daily.kept` holds one daily shift from the future that a shift of today replaced, so a clock that is wrong for a while does not cost a real shift. `saveDaily` puts it back when its number is no longer from the future. The key stays until a later save finds `lgtm.daily` ahead of it, so a write that fails loses nothing. That happens only in a save, so the page saves again when it is shown, and reads after each save.
- Before every write, read the log again and merge. The first decision wins. This protects players with two tabs.
- A save that cannot be read is copied aside, never overwritten. A save from a newer version is read-only.

The world receives facts only. It never receives the pull request under review, because it must not hint at the answer. After any event, `setState` with the same facts must give the same picture. An HTML list shows the same facts for people who cannot see the canvas. `createWorld` throws without WebGL, and the decision ids passed to it are `shift/id`.

## Limits of the sandbox

A verdict must not depend on the machine, so the sandbox counts work and never reads a clock. QuickJS asks after a fixed number of steps whether it may go on, and the engine stops the code at a fixed number of questions. All memory of a module is 64 MiB, fixed when it loads.

Two limits are left:

- Some built-in functions run for a long time and ask rarely or never. Examples are `indexOf` on an object with a huge `length`, and a regular expression such as `/(a*){300000}b/`, which repeats a group that can match nothing. QuickJS cannot be made to ask more often without a change to its WebAssembly build. The page then stops the worker by the clock: after 3 seconds in the player's text, or 15 seconds in puzzle code. That is never a verdict. The first is refused input and the second is a broken sandbox. Both are free, and neither proves nor misses anything. So a slow machine may give no verdict where a fast one gives one, but the clock never makes two machines give opposite verdicts. Puzzle code must stay far from this limit, and `accepts` must keep it there.
- Code that uses almost all the memory can get a wrong verdict. How much fits depends a little on what the same module ran before, and running out of memory is an ordinary error, which counts as a throw. In one test the edge was at about 44 MB held by the code: the same function as `reference` and `after`, with the same input, was `different` in a new module and `same` in later requests. Nothing in the engine prevents this, so a puzzle must stay far below the limit, and `accepts` must keep it there. QuickJS can also crash when memory runs out. Then the module is replaced and there is no verdict.

## Same puzzles for everyone

`Puzzle` gets `since`, the first shift that may use it, and optional `retired`, the first shift that may not. The first eight use `since: 1`. A new puzzle uses a shift that is still in the future when it is merged; otherwise a release at noon changes that day's shift.

The daily shift draws from puzzles where `since <= max(shift, 1)` and `retired` is absent or later, sorted by id before shuffling. Practice draws from the same set, so it cannot reveal a future puzzle. Retired puzzles stay in the build so old saves can still be read. A change to a puzzle's behaviour or verdict needs a new id; a typo fix does not.

## Budgets, checked in CI

| Group                                               | Limit  |
| --------------------------------------------------- | ------ |
| First screen: HTML, JS, CSS, without puzzle content | 30 kB  |
| Puzzle content, in its own file                     | 30 kB  |
| Interface, loaded afterwards                        | 25 kB  |
| Outcomes, loaded afterwards                         | 6 kB   |
| Museum, loaded when opened                          | 4 kB   |
| Each language, when chosen                          | 25 kB  |
| Engine                                              | 260 kB |
| World code, loaded afterwards                       | 200 kB |

The first screen holds the bar, the intro, the request, the diff and a plain text field. `src/ui/bench` holds that field, so it belongs to this group. The lanes, drawings and sound are in "Interface, loaded afterwards", and `src/ui/outcomes` has a group of its own, so the first screen loads them only with a dynamic import. The museum has one too, because only a player who opens it loads it.

`src/ui/bench/kit.ts`, with the sandbox, the clues and the sounds, is in that group too. `src/ui/later.ts` loads these parts. The game goes on without each of them: results show as text without the lanes or the outcomes, and without the kit a run counts as a broken sandbox, which is free. A run waits 10 seconds for the kit at most. After that, runs on the same page wait only a moment, until the kit arrives.

A player loads at most one language besides English, so that limit is for each file and not for their sum.

## Languages

English is always the default, and it is in the first screen. Every other language is one file of its own, which loads when the player chooses it. So another language adds nothing to what an English player loads but its name and the sentence that offers it.

- `src/ui/languages/en.ts` holds every text of the interface, and its type is the shape that each language must fill. A text with a number or a name in it is a function, because languages put them in different places. Components take their texts from a context, and `pnpm check:texts` finds text that is written in a component.
- `src/ui/languages/<code>/` holds one language. Its `about.ts` offers it, and `import.meta.glob` finds it, so there is no list that two pull requests would both change. An `about.ts` must come last: with it on `main`, players can choose the language. A unit test then fails unless every text is there, with the same numbers, names and code as in English.
- `src/puzzles/<id>/<code>.ts` translates a puzzle. The puzzle itself stays in English, and its English spec decides any argument. A puzzle without a translation is shown in English with a note. A new puzzle may come without them when its id is in `src/puzzles/test-support/untranslated.ts`.
- The engine and `accepts` know only English. The page looks up their sentences by the exact text, with `#` for numbers. It shows one that it does not know, such as a message from JavaScript, in English.
- Findings, clues, the save and the log hold what happened, not sentences in the language of the page. So the language can change at any time, and never changes a verdict, the daily order, the save or the text to share.
- The choice is in `lgtm.language`, and only a language of this build counts. A language that was saved has 1.5 seconds before the page starts in English; the page changes when the file comes later. When it does not come within 10 seconds, the page stays as it was and says so.
- `lang` on the page follows the language. Code and everything else that stays English has `lang="en"`.

`pnpm test:languages` runs the whole game with a made-up language that is about 40 % longer and marks each text, so a text that was left out or does not fit fails the test. It has a build of its own and never ships.

## Results are saved first and shown later

A miss or a decision is saved when it is known, so a reload can neither lose nor repeat it. The page, with the balance and the company, shows the state from before until the lanes have printed or the stamp has landed. `App` keeps both, and the bench says when to change with `commit` and `reveal`.

These are targets. The check starts at the size measured when it is added, and a limit goes down when its group gets smaller. A group that does not exist yet passes.

## Imports, checked in CI

`src/world` imports only Three.js and its own files. Only `src/ui` may import `src/world`. It may import its types and `src/world/name.ts`, which does not load Three.js, statically, and the rest only with a dynamic import. `src/drawings` and `src/sound` import nothing from other folders. `src/puzzles/*/drawing.ts` may import only `src/drawings`, and only `src/ui` collects those files. `src/game` may also import types from `src/engine/types.ts`. Tests and the build plugin may import `src/puzzles` and `src/engine`. Browser tests in `tests/e2e` may also import `src/game`, and tests in `tests/world` may import `src/world`. Otherwise the table in `AGENTS.md` applies.

## Diff

Render tokens as text, never with `innerHTML`. Use `<ins>` and `<del>`, with `user-select: none` on `<del>`, so that copied text is the new code.

`scripts/diff-plugin.mjs` makes the diff while Vite builds. Import `src/puzzles/<id>/index.ts?diff` to get its lines and coloured tokens as plain data. The data comes from `before` and `after` only, never from the answer. In development the plugin also allows inline styles, because Vite needs them; the built page does not.

## Preact

Import from `preact` and `preact/hooks`, with their own types. `preact/compat` and `@types/react` are not used. JSX uses `className`, as before. The Vite plugin is `@prefresh/vite`, which shows an edit in the browser and keeps the state of the page.

Preact differs from React in ways that no type check finds:

- `useEffect` runs after the next frame, also after a click. What must happen before the player can act again, such as saving a decision or moving the focus, belongs in `useLayoutEffect`.
- Events are the browser's own. A field uses `onInput`, because `onChange` waits until the player leaves the field.
- A field keeps what was typed when the new state equals the old one. A handler that shortens the text must also write it to the field.
- An unknown property becomes an attribute with the same name. So SVG needs `text-anchor` and `font-size`, and `spellcheck` is in lower case: `spellCheck={false}` would be left out.
- A number in `style` gets no `px`.
- State changes are drawn together in one microtask. Code that needs the new page waits for a microtask, as `src/ui/bench/smoothly.ts` does.

## Order of work

Steps 1 to 5 can run in parallel after the first playable game is merged.

1. Static diff and a stricter Content-Security-Policy.
2. `since`, retired puzzles, and sorting by id.
3. Decision log and seed, with tests for two tabs and for a new day.
4. Size and import checks in CI.
5. The 3D company as a separate renderer.
6. Preact, after step 1.
7. Test bench, then the company in the game, after steps 3, 5 and 6.
8. More puzzles, at least 25, so that a second shift is new.

Before launch: steps 1 to 8, a test on real phones and in Safari and Firefox, and ten people who play it.

After launch: export and import of a company, then a link to visit one. A shared company carries only the seed and the counts of good and bad results, because the same puzzles return on other days.
