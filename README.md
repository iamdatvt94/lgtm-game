# LGTM

**You are the last human code reviewer.** Everyone else at the company is an AI agent, and tonight they want you to approve eight pull requests. Some of them have a bug. Find an input that breaks the code, or let it ship and read about it in the morning.

**[Play it in your browser](https://iamdatvt94.github.io/lgtm-game/)**

![The start of a shift: a small 3D office building at night, with robots at their desks, between a coffee mug and a rubber stamp](docs/images/company.png)

LGTM is a free browser game. The code you review really runs, on your input, in your browser. There is no account, no server and no tracking.

[How to play](#how-to-play) · [Languages](#languages) · [Run it](#run-it) · [Why you can trust a verdict](#why-you-can-trust-a-verdict) · [Add a puzzle](#add-a-puzzle)

## How to play

![A player types 6, [1, 3, 4] and presses Run. The old code needs 2 boxes, the new code needs 3, and the change is stamped as broken](docs/images/play.gif)

1. **Read the request.** You get what the code must do, what the agent says about its change, and the diff.
2. **Try to break it.** Type arguments for the function, for example `6, [1, 3, 4]`. The game draws your input while you type.
3. **Press Run.** Your input goes through the old code and the new code. If the results split, you have proof and the change is blocked.
4. **Found nothing?** Approve the change, or block it without proof.

(The pictures on this page give away one puzzle.)

| Your decision                   | The change has a bug         | The change is fine |
| ------------------------------- | ---------------------------- | ------------------ |
| **Run** an input that breaks it | +$20,000                     | Cannot happen      |
| **Run** an input, find nothing  | -$2,000                      | -$2,000            |
| **Approve**                     | An outage, priced by the bug | +$5,000            |
| **Block, no proof**             | -$10,000                     | -$10,000           |

The company starts with $250,000. At $0 or less, the shift ends early. You have three misses for each request; after that, only Approve and Block are left. The example input, an input you already tried on this request, and an input the spec does not allow are free.

Everyone gets the same eight requests on the same day, and a new shift starts at midnight UTC. After your shift you can copy your result to share it, or practice in random order.

### When you approve a bug

![A status page titled "Order that fits in 2 boxes arrives in 30, 29 of them holding one sock". It costs 120,000 dollars, and one room of the 3D office has gone dark red](docs/images/outage.png)

Your customers find it, and your company shows the damage. The page then gives you the input that would have caught it.

### Your own company

- **It is yours.** Each player gets a company with its own name and look. You can rename it, and the new name goes on the roof.
- **It remembers.** What you catch and what you let through in a daily shift changes the building.
- **The bug museum** keeps each bug you catch or let through in a daily shift, with an input that breaks it and what was wrong. Practice does not count.
- **It stays with you.** Everything is saved in your browser only. If you clear the data of the site, it is gone.

The game works on a phone and with the keyboard alone. It respects the reduced motion setting of your system, and the sound is off until you turn it on.

<img src="docs/images/phone.png" width="260" alt="The game on a phone: the request and its diff, with the input, Run, Approve and Block at the bottom of the screen">

## Languages

The game starts in English. The list at the top of the start page changes the language.

- English

- Español: in progress

- 日本語: in progress

- Português (Brasil): in progress

- Tiếng Việt

- 简体中文: in progress

The translations are new. If a text is wrong or sounds unnatural, [suggest a better one](CONTRIBUTING.md#correct-a-translation).

## Run it

You need [Node.js](https://nodejs.org) 22.13 or newer, and [pnpm](https://pnpm.io). The exact pnpm version is in the `packageManager` field of `package.json`.

```sh
git clone https://github.com/iamdatvt94/lgtm-game.git
cd lgtm-game
pnpm install
pnpm dev
```

Then open the address that `pnpm dev` prints. To build the static files into `dist/` and serve them, run `pnpm build`, then `pnpm preview`.

## Why you can trust a verdict

- **The code runs.** Your input goes to the changed function and to a reference implementation. The input breaks the change if the two return different values, change their arguments differently, or if only one of them throws or times out.
- **CI checks the puzzles.** Each buggy puzzle includes an input that must break it. Each clean puzzle is compared with its reference on generated inputs. That is strong evidence that a clean change is safe, but not a formal proof.
- **Timeouts do not depend on your computer.** The sandbox counts work done instead of reading a clock.

The code runs in QuickJS, compiled to WebAssembly, inside a web worker. [SECURITY.md](SECURITY.md) describes what that does and does not protect.

## Add a puzzle

A puzzle is one typed object: a spec, the code before and after the change, a reference implementation, and a verdict that the tests check. [CONTRIBUTING.md](CONTRIBUTING.md#write-a-puzzle) has the steps and a complete example.

## Project layout

| Path                                           | Contents                                              |
| ---------------------------------------------- | ----------------------------------------------------- |
| `src/engine`                                   | The sandbox and the judge that compares two functions |
| `src/puzzles`                                  | The puzzles and the tests that check them             |
| `src/game`                                     | Shift rules, money, daily order and share text        |
| `src/world`                                    | The 3D company, drawn with Three.js                   |
| `src/drawings`                                 | Helpers that describe pictures as plain data          |
| `src/sound`                                    | Sound effects, made in the browser                    |
| `src/ui`                                       | Preact components                                     |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | How the parts fit together, and why                   |
| [`docs/design/SPEC.md`](docs/design/SPEC.md)   | How every screen looks and behaves                    |
| [`docs/PLAN.md`](docs/PLAN.md)                 | Goals, architecture and what is out of scope          |

## License

[MIT](LICENSE)
