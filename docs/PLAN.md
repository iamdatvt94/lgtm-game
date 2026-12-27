# LGTM: plan for the first playable version

## Primary goal

A developer opens a link, and within ten seconds is reviewing a pull request written by an AI agent.
Five minutes later they know how much their judgement cost the company, and want to share the result.

## The game

You are the last human reviewer at a company run by AI agents. A shift is eight pull requests.
For each one you read the spec, the agent's message and the diff, then choose:

| Action                                  | If the change is buggy    | If the change is clean |
| --------------------------------------- | ------------------------- | ---------------------- |
| **Approve**                             | Incident: `-incidentCost` | Shipped: `+$5,000`     |
| **Probe**: run an input, up to 3 misses | Break it: `+$20,000`      | Each miss: `-$2,000`   |
| **Block, no proof**                     | `-$10,000`                | `-$10,000`             |

The company starts with $250,000. At $0 or less the shift ends early. A proof ends the
review immediately. After three misses only Approve and Block remain.

Three probes are free and do not count as a miss: invalid input, an input already tried on the same
request, and the example input. The example cannot reveal a bug, and running it teaches how probing
works.

Everyone gets the same order on the same UTC date. The result can be copied as text: right
and wrong calls only, because amounts would tell others which requests are buggy.

## Rules that keep it honest

1. Code really runs. A verdict is never read from a table.
2. `reference` defines correct. The spec must be precise enough that the reference is the only
   reasonable reading.
3. Every `bug` ships with an input that proves it. Every `clean` change survives fuzzing against the
   reference. Both are checked in CI.
4. Player input is never run as code in the page. It runs only in QuickJS, compiled to WebAssembly, in a
   worker. The page shows it as plain text, and a drawing reads only the values that a strict parser of
   literals took from it. It never reaches `eval`, `Function`, `innerHTML` or a script URL.

## Architecture

| Folder         | Job                                                       | May import                       |
| -------------- | --------------------------------------------------------- | -------------------------------- |
| `src/engine`   | Run and compare code in the sandbox                       | `puzzles/types`                  |
| `src/puzzles`  | Puzzle content, plus the tests that prove it              | `engine` (tests)                 |
| `src/game`     | Pure shift state: reducer, money, daily order, share text | `puzzles`, types of `engine`     |
| `src/world`    | The 3D company, drawn from facts it is given              | Three.js only                    |
| `src/drawings` | Pure helpers that describe pictures as plain data         | nothing                          |
| `src/sound`    | Sound effects, made in the browser                        | nothing                          |
| `src/ui`       | Preact components                                         | everything, but `world` as below |

`ui` may import `world/name.ts` and the types of `world` statically, and the rest of `world` only with a
dynamic import. A puzzle's `drawing.ts` may import only `drawings`.

There is no backend, account, analytics or AI call. The build is a folder of static files.

### API reference

- `src/puzzles/types.ts`: `Puzzle`
- `src/puzzles/index.ts`: `export const puzzles: readonly Puzzle[]`
- `src/engine/client.ts`: `createJudge(): Judge`, `judge.judge(request): Promise<JudgeResult>`
- `src/engine/sandbox.ts`: `judge(quickjs, request)`, synchronous, for tests

## Phases

Each phase is a branch, reviewed by someone who did not write it, and merged when `pnpm check` passes.

1. **Foundation** (`main`): contracts, sandbox engine and its tests.
2. **Puzzles** (`feat/puzzles`): eight puzzles, five buggy and three clean, with proofs.
3. **Game** (`feat/game`): state, interface, end-to-end test.
4. **Project** (`chore/project`): README, contributing guide, CI, issue forms, security policy.
5. **Review**: correctness, security and playability, each by a separate reviewer.
6. **Verify**: production build played through in a real browser at desktop and phone sizes.

## Not now

Accounts, leaderboards, a server, AI-generated puzzles, programming languages other than JavaScript.

The interface and the puzzles can be in other languages than English. [ARCHITECTURE.md](ARCHITECTURE.md#languages) says how. English is the default, and a language is offered only when all of it is there.

## Decide after launch

Ten developers play before anything is announced. If fewer than five start a second shift unprompted,
the game changes before the puzzle count does.
