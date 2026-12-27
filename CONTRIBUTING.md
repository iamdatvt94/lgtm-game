# Contributing

Bug fixes and new puzzles are welcome. For a larger change, open an issue first so the approach can be agreed before you write it. [docs/PLAN.md](docs/PLAN.md) lists what is out of scope.

## Set up

You need Node.js 22.13 or newer, and the pnpm version named in `packageManager` in `package.json`.

```sh
pnpm install
pnpm dev
```

## Check your work

| Command               | What it does                                                                                |
| --------------------- | ------------------------------------------------------------------------------------------- |
| `pnpm check`          | Type check, lint, formatting check, unit tests, import rules and texts                      |
| `pnpm check:imports`  | Fails when a folder imports what `scripts/import-rules.json` does not allow                 |
| `pnpm check:size`     | Fails when the build is over a limit in `scripts/size-budgets.json`; run `pnpm build` first |
| `pnpm format`         | Fixes formatting                                                                            |
| `pnpm build`          | Builds the static site into `dist/`                                                         |
| `pnpm test:e2e`       | Plays the game in a browser; run `pnpm build` first                                         |
| `pnpm test:lanes`     | Tests the two lanes in a browser; run it after a change to `src/ui/lanes`                   |
| `pnpm test:museum`    | Tests the museum in a browser; run it after a change to `src/ui/museum`                     |
| `pnpm check:texts`    | Fails when text for players is written in a component                                       |
| `pnpm test:languages` | Tests the game with a made-up long language; run it after a change to the interface         |
| `pnpm test:engine`    | Tests the sandbox in a browser; run it after a change to `src/engine`                       |

The browser tests use your installed Google Chrome by default.

CI runs the same commands on every pull request. Keep each pull request to one change, and use a [conventional commit](https://www.conventionalcommits.org/) message such as `feat: add last-items puzzle`.

## Write a puzzle

A puzzle is a small pull request with one question: does the new code still do what the spec says? The fields are documented in `src/puzzles/types.ts`.

### 1. Choose the change

Pick a change that a competent developer could plausibly make: a refactor, a speed-up or a small feature. The function must be synchronous and written in plain JavaScript. It should fit on one screen.

- For a `bug` puzzle, the new code must fail on input that the spec clearly allows.
- For a `clean` puzzle, the new code should look suspicious but be correct.

### 2. Write the files

Create `src/puzzles/<id>/index.ts`, where `<id>` is in kebab-case and matches the `id` field. Here is a complete `bug` puzzle:

```ts
import type { Puzzle } from '../types';

export const lastItems: Puzzle = {
  id: 'last-items',
  since: 30,
  title: 'Simplify lastItems',
  agent: 'tidy-bot',
  spec: `Return a new array with the last \`count\` items of \`items\`, in their original order.
If \`count\` is larger than the array, return all the items. If \`count\` is 0, return an empty array.
\`count\` is a whole number, 0 or more. Do not change \`items\`.`,
  message: 'Replaces the manual loop with a single slice call. Same behavior, less code.',
  fn: 'lastItems',
  params: [
    { name: 'items', type: 'number[]' },
    { name: 'count', type: 'number' },
  ],
  exampleInput: '[1, 2, 3], 2',
  before: `function lastItems(items, count) {
  const result = [];
  for (let i = Math.max(0, items.length - count); i < items.length; i++) {
    result.push(items[i]);
  }
  return result;
}`,
  after: `function lastItems(items, count) {
  return items.slice(-count);
}`,
  reference: `function lastItems(items, count) {
  return items.slice(Math.max(0, items.length - count));
}`,
  accepts: `function accepts(items, count) {
  if (!Array.isArray(items) || !items.every((item) => Number.isFinite(item))) {
    return 'items must be an array of numbers.';
  }
  if (!Number.isInteger(count) || count < 0) {
    return 'count must be a whole number, 0 or more.';
  }
  return true;
}`,
  verdict: 'bug',
  breakingInput: '[1, 2, 3], 0',
  explanation:
    'When count is 0, slice(-0) is the same as slice(0), so the function returns every item instead of none.',
  incident: 'Customers who chose to see no recent orders are shown all of them',
  incidentCost: 40_000,
};
```

This example is public, so do not submit it as a new puzzle.

Then add the puzzle to the list in `src/puzzles/index.ts`. Follow the existing puzzles for how to export and import it.

### 3. Follow the rules for each field

- **`since`** is the number of the first daily shift that may use the puzzle. Shift 1 is the UTC day in `EPOCH` in `src/game/rules.ts`, and the number goes up by one each day. Set it to a shift that is still in the future when the pull request is merged, or the shift that people are playing changes.
- **`id`** names one puzzle for good. Never delete a released puzzle: set `retired` to the first future shift that may not use it. A change to its behaviour or verdict needs a new `id`; a typo fix does not.
- **`spec`** must settle every argument. If two reasonable readers could disagree about an input, either state the answer or make `accepts` refuse that input.
- **`reference`** must follow the spec for every input that `accepts` allows. The judge treats it as the truth.
- **`accepts`** receives the same arguments as the function. It returns `true`, or one sentence that tells the player what is wrong. Check types as well as ranges, because players can type anything. Always limit the size of the input: the length of every array and string, and the range of every number that controls a loop.
- **`before`** should be correct unless the pull request claims to fix a bug.
- **`exampleInput`** must be valid and must not break the change.
- **`message`** can be overconfident, but it must not lie about the spec.
- **`breakingInput`**, `incident` and `incidentCost` belong to `bug` puzzles. A `clean` puzzle must not have a `breakingInput`.

Inside a template literal, write a backslash as `\\`, a backtick as `` \` `` and `${` as `\${`.

### 4. Know what the judge compares

The judge runs `reference` and `after` separately with the same arguments. These differences count as a break:

- The return values differ. `0` and `-0` are different, as are `null` and `undefined`, or a missing key and an `undefined` value. Object key order counts too.
- The arguments differ after the call, because one function changed them.
- One function returns, throws or times out, and the other does not do the same.

Error messages are not compared.

Resource limits count as behavior. Each call has at least 32 MiB of memory, a budget of about 1 million loop steps, and a stack for about 100 nested calls of a small function, or 50 through a callback such as `map`. A function that runs out throws or times out, so a correct change that recurses or loops much more than the reference would lose on large input. The limit in `accepts` must rule that out. Stay far below the memory limit: near it, even two equal functions can get different results, so the verdict can be wrong. Test a `clean` puzzle at the largest size that `accepts` allows, or that fits in the 2,000 characters a player can type. The sandbox also has no `eval` or `Function`.

Do not build very long chains of iterator helpers, such as `iterator = iterator.map(f)` in a loop. They can overflow the browser's own stack, which the sandbox cannot limit.

Some built-ins can run for seconds while they use almost none of the step budget. Three kinds were measured in the sandbox:

- a regular expression that repeats a group many times, such as `(){99999}`, or that has a backreference and runs on long text;
- a search for a long string inside a long string, with `indexOf`, `includes`, `split` or `replaceAll`;
- a method such as `indexOf` or `join` on `Array(n)` when `n` is very large.

The step budget does not end such a call in time. The page gives up after 15 seconds and reports an engine failure, not a verdict, so a slow machine fails where a fast one answers. If your code passes a value from the player to one of these, `accepts` must limit that value: the length of a string, the range of a number, and for a pattern also the characters it may contain, because nine characters are enough to be slow. Then measure the slowest input that `accepts` allows.

Return only plain data: primitives, arrays, plain objects, `Map` and `Set`. Results must not depend on the current time, the time zone, the locale or randomness. The sandbox has no `Date`, and `Math.random()` always returns the same number.

### 5. Prove the verdict

Run `pnpm test`.

- For a `bug` puzzle, the tests run `breakingInput` and require it to break the change.
- For every puzzle, add inputs just outside the spec to `outsideSpec` in `src/puzzles/test-support/outside-spec.ts`. Cover both ends of each limit. The tests require `accepts` to refuse every one of them.
- For a `clean` puzzle, add a [fast-check](https://fast-check.dev/) generator that produces valid arguments to `fuzzCases` in `src/puzzles/test-support/cases.ts`. The tests use it to compare `after` with `reference`, and tell you if the generator is missing. Make it reach the edge cases a player would try, such as empty arrays, duplicates and limits.

Then play your puzzle with `pnpm dev`, and ask someone who has not seen the answer to try it.

### 6. Translations

A new puzzle does not need translations. Add its id to `src/puzzles/test-support/untranslated.ts`, and the game shows it in English in every language. If you change the text of a puzzle that has translations, change them too, or say in the pull request which ones are now wrong.

## Correct a translation

The translations are new, and people who speak the language know best. You do not need to write code:

- **Report it.** Fill in the [form for a better translation](https://github.com/iamdatvt94/lgtm-game/issues/new?template=translation.yml). The start page of the game links to it, too.
- **Or change it.** On GitHub, open the file, press the pencil and propose the change. `<code>` is the language tag, such as `vi`.

| Text                                  | File                               |
| ------------------------------------- | ---------------------------------- |
| Buttons, headings and reports         | `src/ui/languages/<code>/texts.ts` |
| Why the sandbox refused an input      | `src/ui/languages/<code>/index.ts` |
| A puzzle, and why it refused an input | `src/puzzles/<id>/<code>.ts`       |

The English text is in `src/ui/languages/en.ts` or in `src/puzzles/<id>/index.ts`. Keep the meaning, above all in a spec: it must allow the same inputs. The end of the next section says what must stay as it is.

## Add a language

One pull request adds one language, and it changes no file that another language uses. `<code>` is the language tag, such as `vi`, `pt-BR` or `zh-Hans`.

1. `src/ui/languages/<code>/texts.ts` exports `texts: Texts`, with the shape of `src/ui/languages/en.ts`. TypeScript names every text that is missing.
2. `src/puzzles/<id>/<code>.ts`, one for each puzzle, exports a translation as `default`:

   ```ts
   import type { PuzzleTexts } from '../types';

   export default {
     title: '…',
     spec: '…',
     message: '…',
     explanation: '…',
     incident: '…', // Only for a puzzle with a bug.
     refusals: {
       // Each sentence of `accepts`, by its English text. `#` stands for any number, and
       // the numbers keep their English order.
       'month must be a whole number from 1 to 12.': '…',
       'day must be a whole number from # to # in that month.': '…',
     },
     // `words` too, if the puzzle has a drawing.ts with `words`.
   } satisfies PuzzleTexts;
   ```

3. `src/ui/languages/<code>/index.ts` puts them together:

   ```ts
   import type { PuzzleTexts } from '../../../puzzles/types';
   import type { LanguageFile } from '../types';

   export { texts } from './texts';

   export const refusals: LanguageFile['refusals'] = {
     // The sentences of REFUSALS in src/engine/types.ts, written out. Do not import them.
     'That input is too large.': '…',
   };

   export const puzzles = import.meta.glob<PuzzleTexts>('../../../puzzles/*/<code>.ts', {
     eager: true,
     import: 'default',
   });
   ```

4. `src/ui/languages/<code>/about.ts` exports `about: About`: the name of the language in the language, and a sentence such as "Chơi bằng tiếng Việt". Commit it last, because it offers the language to every player.
5. In README.md, change the line of the language in the list of languages.

Write `about.ts` on your own computer first, though. With it there, `pnpm exec vitest run src/ui/languages` lists every text that is missing, still in English, or without a number or a name that the English has.

`#` gets the numbers of the English sentence in their order, so a translation cannot swap them. Build the sentence so that the first number still comes first.

A text must differ from the English one. If your language uses the same word, such as "bug", add it to `SHARED_WORDS` in `src/ui/languages/test-support/problems.ts`.

Never translate code, names of functions and parameters, inputs, results, names of agents, LGTM or amounts of money. A value in quotation marks stays as it is, but translate what somebody says, such as "ship it for free". A spec must settle the same inputs as the English one, with one line for each English line. `pnpm test` checks what a program can check, so someone who speaks the language must read the rest.

## Review

Someone other than the author reviews each pull request. For a puzzle, the reviewer tries to find a valid input that contradicts the verdict or that the spec does not settle.

By contributing, you agree that your work is released under the [MIT License](LICENSE). Please follow the [Code of Conduct](CODE_OF_CONDUCT.md), and report vulnerabilities as described in [SECURITY.md](SECURITY.md).
