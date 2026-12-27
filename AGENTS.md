# Guide for coding agents

LGTM is a static browser game. The player reviews pull requests and rejects one by typing an input that breaks it. Read [docs/PLAN.md](docs/PLAN.md) for the rules and scope, and [CONTRIBUTING.md](CONTRIBUTING.md) before you write a puzzle.

## Commands

- `pnpm install`: install dependencies
- `pnpm dev`: start the development server
- `pnpm check`: type check, lint, formatting check, unit tests, import rules and texts
- `pnpm exec vitest run <path>`: run one test file
- `pnpm format`: fix formatting
- `pnpm build`, then `pnpm test:e2e`: test the production build in a browser
- `pnpm test:lanes` and `pnpm test:museum`: test the two lanes, or the museum, on their own page
- `pnpm test:languages`: test the game with a made-up long language, on a build of its own
- `pnpm check:texts`: find text for players that is written in a component and not in `src/ui/languages/en.ts`
- `pnpm check:imports`: check the table below, as written in `scripts/import-rules.json`
- `pnpm build`, then `pnpm check:size`: check the size limits in `scripts/size-budgets.json`

## Boundaries

| Folder         | Job                                               | May import                                          |
| -------------- | ------------------------------------------------- | --------------------------------------------------- |
| `src/engine`   | Run and compare code                              | Types from `src/puzzles/types.ts`                   |
| `src/puzzles`  | Puzzle content and its tests                      | `src/engine`, in tests only                         |
| `src/game`     | Pure state, money, daily order                    | `src/puzzles`, and types from `src/engine/types.ts` |
| `src/world`    | The 3D company, drawn from facts it is given      | Three.js only                                       |
| `src/drawings` | Pure helpers that describe pictures as plain data | Nothing from other folders                          |
| `src/sound`    | Sound effects, made in the browser                | Nothing from other folders                          |
| `src/ui`       | Preact components                                 | Everything, but `src/world` as below                |

Only `src/ui` may import `src/world`. It may import its types and `src/world/name.ts` statically, and the rest only with a dynamic import, because the 3D code loads after the game. A puzzle may also have a `drawing.ts`, which may import only `src/drawings`. `pnpm check:imports` checks these rules.

There is no backend, analytics or AI call. Do not add a dependency without a reason in the pull request.

## Invariants

1. **Determinism.** The same puzzle and input give the same verdict on every machine. Do not use a clock, time zone, locale or randomness in the engine or in puzzle code. The daily order depends only on the UTC date.
2. **Puzzle honesty.** Verdicts come from running code. Each `bug` has an input that breaks it, and each `clean` change matches its reference on generated inputs. If a test disagrees with a puzzle, fix the puzzle, not the test.
3. **Player input stays in the sandbox.** Never pass it to `eval`, `Function`, `innerHTML` or a script URL. Only `src/engine` evaluates it, in QuickJS. Show it on the page as plain text.

## Roles

One agent holds one role for a change. The author of a change never reviews or verifies it.

| Role                 | Job                                                           | Done when                                                                                                           |
| -------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Planner              | Set the scope, contracts and file ownership in `docs/PLAN.md` | Each task has one owner, and its result can be checked                                                              |
| Puzzle author        | Write puzzles and their proofs in `src/puzzles`               | `pnpm check` passes, and the spec settles every input that `accepts` allows                                         |
| Interface builder    | Build `src/game`, `src/ui`, `src/drawings` and `src/sound`    | `pnpm check`, `pnpm build` and `pnpm test:e2e` pass; keyboard and phone layouts work                                |
| World builder        | Build `src/world`                                             | `pnpm check`, `pnpm build` and `pnpm test:world` pass, and the picture gives no hint about the request under review |
| Independent reviewer | Read the diff and try to break it                             | Each finding has a failing input or a file and line, and none that blocks merging is open                           |
| Verifier             | Run the merged result as a player would                       | A full shift is played on the production build, and the commands and results are reported                           |

Report what you ran and what happened. If you skipped a check, say so.
