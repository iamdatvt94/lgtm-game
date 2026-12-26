# LGTM

LGTM is a browser game where you review pull requests written by AI agents, and reject a bad one by typing an input that breaks it.

## How to play

A shift is eight pull requests. The company starts with $250,000. For each pull request, read the spec, the agent's message and the diff, then choose:

| Action                                  | If the change is buggy            | If the change is clean |
| --------------------------------------- | --------------------------------- | ---------------------- |
| **Approve**                             | An incident, priced by the bug    | +$5,000                |
| **Probe**: run an input, up to 3 misses | +$20,000 when the input breaks it | -$2,000 per miss       |
| **Block without proof**                 | -$10,000                          | -$10,000               |

You type a probe as function arguments, for example `[1, 2, 3], 2`. These probes are free and do not count as a miss: the example input, an input you already tried on this pull request, and input the spec does not allow. After three misses, only Approve and Block remain. At $0 or less, the shift ends early.

Everyone gets the same order on the same UTC date.

## Why you can trust a verdict

- **The code runs.** Your input goes to the changed function and to a reference implementation. The input breaks the change if the two return different values, change their arguments differently, or if only one of them throws or times out.
- **CI checks the puzzles.** Each buggy puzzle includes an input that must break it. Each clean puzzle is compared with its reference on generated inputs. That is strong evidence that a clean change is safe, but not a formal proof.
- **Timeouts do not depend on your computer.** The sandbox counts work done instead of reading a clock.

The code runs in QuickJS, compiled to WebAssembly, inside a web worker. [SECURITY.md](SECURITY.md) describes what that does and does not protect. There is no server, account or analytics.

## Run it locally

You need Node.js 22.13 or newer, and pnpm. The exact pnpm version is in the `packageManager` field of `package.json`.

```sh
pnpm install
pnpm dev
```

To build the static files into `dist/` and serve them, run `pnpm build`, then `pnpm preview`.

## Add a puzzle

A puzzle is one typed object: a spec, the code before and after the change, a reference implementation, and a verdict that the tests check. [CONTRIBUTING.md](CONTRIBUTING.md#write-a-puzzle) has the steps and a complete example.

## Project layout

| Path                           | Contents                                              |
| ------------------------------ | ----------------------------------------------------- |
| `src/engine`                   | The sandbox and the judge that compares two functions |
| `src/puzzles`                  | The puzzles and the tests that check them             |
| `src/game`                     | Shift rules, money, daily order and share text        |
| `src/ui`                       | React components                                      |
| [`docs/PLAN.md`](docs/PLAN.md) | Goals, architecture and what is out of scope          |

## License

[MIT](LICENSE)
