# Security

## Report a vulnerability

Do not open a public issue. In the repository, open the **Security** tab and choose **Report a vulnerability**. Include the input or steps, what happened, and your browser version.

Maintainers: this button appears only after you turn on private vulnerability reporting in the repository's security settings.

Fixes are made on the `main` branch. There are no older supported versions.

## What the sandbox does

The game runs two kinds of code: puzzle sources from this repository, and text typed by the player. A player's text is evaluated as JavaScript, so it can be any expression, not only a literal value.

- **Isolation.** All of this code runs in QuickJS, compiled to WebAssembly, inside a web worker. The page never evaluates it. QuickJS has its own globals, without `fetch`, the DOM, storage or worker functions.
- **Fresh state.** The player's text, the input check, the reference and the change under review each run in a new QuickJS runtime, which is then discarded.
- **Limits.** Player input is limited to 2,000 characters. Each runtime has 32 MiB of memory, a 256 KiB stack and a fixed budget of interrupt checks, which stops infinite loops.
- **Watchdog.** If the worker does not answer within 15 seconds, the page terminates it. The next request starts a new worker.

The code is in `src/engine`: `sandbox.ts`, `prelude.ts`, `worker.ts` and `client.ts`.

## What it does not do

- The worker is an ordinary web worker, with the network access of the page's origin. Code that escaped QuickJS could use it. The boundary depends on QuickJS, its WebAssembly build and the browser.
- Puzzle sources are trusted for correctness, not for access. A dishonest puzzle can give wrong verdicts, which is why puzzles are tested and reviewed.
- The game runs entirely in the player's browser. Players can read the answers or change their own score, and that is not a vulnerability.

### Known limitation: forged verdicts

The player's text is inserted into a wrapper expression before it is evaluated. Text that closes the wrapper early can return source code of its own, which then runs beside the function under review and can change the verdict. That code still runs inside QuickJS, so it affects only that player's own game.

## What to report

- Player input or a puzzle source that runs outside QuickJS, or that reaches the page, the network or storage.
- Input that freezes the page, or that the limits above do not stop.
- Shared text or a link that runs code in another player's browser.
- A problem in the build or the GitHub workflows that could change what is published.
