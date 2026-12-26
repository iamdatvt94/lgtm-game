# Security

## Report a vulnerability

Do not open a public issue. In the repository, open the **Security** tab and choose **Report a vulnerability**. Include the input or steps, what happened, and your browser version.

Maintainers: this button appears only after you turn on private vulnerability reporting in the repository's security settings.

Fixes are made on the `main` branch. There are no older supported versions.

## What the sandbox does

The game runs two kinds of code: puzzle sources from this repository, and text typed by the player. A player's text is evaluated as JavaScript, so it can be any expression, not only a literal value.

- **Isolation.** All of this code runs in QuickJS, compiled to WebAssembly, inside a web worker. The page never evaluates it. QuickJS has its own globals, without `fetch`, the DOM, storage or worker functions.
- **Fresh state.** The player's text, the input check, the reference and the change under review each run in a new QuickJS runtime, which is then discarded.
- **Data only.** What the player's text produces must consist of plain literal values before it is passed to the reference and the change under review. Anything else is rejected as invalid input.
- **No compiler.** `eval` and the function constructors are removed, so code in the sandbox cannot turn a string into code.
- **Limits.** Player input is limited to 2,000 characters and 50 levels of brackets, both checked before it runs. Puzzle code gets 32 MiB of memory, a 24 KiB stack and a fixed budget of interrupt checks, which stops infinite loops. Player input gets less of each. These limits do not depend on the speed of the machine.
- **Failure.** If QuickJS itself fails, its WebAssembly module is discarded and the next request loads a new one.
- **Watchdog.** Some loops inside QuickJS's own functions cannot be interrupted. The page terminates a worker that spends more than 3 seconds on player input, which then counts as invalid, or 15 seconds on puzzle code, which is reported as an engine failure. Loading has its own limit of 60 seconds. Other waiting requests run again in a new worker.

### Limits count as behavior

Running out of stack or memory counts as an exception, and running out of interrupt checks counts as a timeout. A correct change that needs much more of either than the reference can therefore differ from it on large input. Puzzles prevent this by limiting the size of their input in `accepts`. See [CONTRIBUTING.md](CONTRIBUTING.md).

The code is in `src/engine`: `sandbox.ts`, `prelude.ts`, `worker.ts` and `client.ts`.

## What it does not do

- The worker is an ordinary web worker, with the network access of the page's origin. Code that escaped QuickJS could use it. The boundary depends on QuickJS, its WebAssembly build and the browser.
- The 3 second limit on player input uses a clock. Input that keeps one of QuickJS's own functions busy for about that long can be accepted on a fast machine and refused on a slow one. Refused input costs the player nothing.
- Puzzle sources are trusted for correctness, not for access. A dishonest puzzle can give wrong verdicts, which is why puzzles are tested and reviewed.
- The game runs entirely in the player's browser. Players can read the answers or change their own score, and that is not a vulnerability.

## What to report

- Player input or a puzzle source that runs outside QuickJS, or that reaches the page, the network or storage.
- Input that freezes the page, or that the limits above do not stop.
- Shared text or a link that runs code in another player's browser.
- A problem in the build or the GitHub workflows that could change what is published.
