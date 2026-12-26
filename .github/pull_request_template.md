## What changes, and why

<!-- One or two sentences. Link the issue if there is one. -->

## How you checked it

<!-- Commands you ran and what happened. Add a screenshot for a visible change. -->

- [ ] `pnpm check` passes
- [ ] `pnpm build` and `pnpm test:e2e` pass, if the game or interface changed

## For a new or changed puzzle

<!-- Delete this section if it does not apply. -->

- [ ] The spec settles every input that `accepts` allows
- [ ] `exampleInput` does not reveal the bug
- [ ] The tests prove the verdict: a `breakingInput` for `bug`, a generator for `clean`
- [ ] Inputs just outside the spec are listed in `outsideSpec`, and each is rejected
