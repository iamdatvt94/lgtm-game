# LGTM interface specification

This is the target design. Open `prototype.html` in a browser to play it. The prototype fakes its results, and the building is a stand-in for the 3D company.

If this file and `docs/ARCHITECTURE.md` disagree, the architecture wins. In particular, the museum reads the decision log and has no storage of its own.

Working reference: `prototype.html` (open it directly). Where this text and the prototype differ, this text wins.
Deep links: `#review-1` to `#review-3`, `#museum`, `#museum-empty`, `#states` (every drawing and edge case).
The prototype runs the real puzzle sources in the page. The game must keep running them in the sandbox.

## 1. The idea

One four-part carbon form. Each colour of paper has one meaning everywhere, including the diff:

| Paper  | Means               | Used for                                              |
| ------ | ------------------- | ----------------------------------------------------- |
| White  | You and the request | Spec, input, clues                                    |
| Canary | Old code            | Removed lines, old lane                               |
| Mint   | New code            | Added lines, new lane                                 |
| Pink   | It went wrong       | Outage page, blocked receipt, frame of an escaped bug |

Reading happens on paper. Acting happens on a dark machine, the bench. The two lanes are the carbon copies of
what you typed. While they agree they stay joined. At the first difference they part. That split is the one
memorable moment, so everything around it stays quiet.

Honesty rules:

1. Before Run, draw only the input and numbers written in the spec (the 60 s ruler, the limit).
2. After Run, draw only what the sandbox returned. Never draw steps inside the code.
3. The interface never says which line matters, or that a bug exists. A challenge link is the only exception.
4. "Old code" is correct only while `reference === before`. Add a puzzle test for that. If a puzzle ever needs
   a different reference, label that lane "The spec says".

## 2. Layout

| Screen                      | 1100 px and up                                      | 700 to 1099 px                   | Under 700 px                                 |
| --------------------------- | --------------------------------------------------- | -------------------------------- | -------------------------------------------- |
| Bar                         | 56 px: LGTM, company, request slips, balance, sound | same                             | 48 px, no company name                       |
| World, review               | full-width strip, 96 px                             | 96 px                            | hidden                                       |
| World, intro / outage / end | 300 / 240 / 220 px                                  | same                             | 200 / 240 / 200 px                           |
| World, proof and receipts   | 130 px                                              | 130 px                           | 130 px                                       |
| Review                      | sheet `1fr`, bench 480 px, gap 32, bench sticky     | sheet, bench docked: `1fr 340px` | sheet, bench docked: input `1fr`, Run 104 px |
| Proof                       | evidence full width, then 5/7: explanation, diff    | one column                       | one column                                   |
| Outage                      | centred, 860 px, sticky Next                        | same                             | edge to edge                                 |
| Receipt                     | centred, 520 px                                     | same                             | full width                                   |
| End                         | report `1fr`, share 340 px                          | one column                       | one column                                   |
| Museum                      | columns of at least 480 px                          | one column                       | one column                                   |

- Page padding 24 px, 12 px on phones. Content stops at 1180 px, review uses the full width.
- One world canvas stays mounted under the bar and only changes height. Call `resize()` after a change. It is
  never beside or behind moving text. Do not animate the balance, because the bar touches the canvas.
- Phone sheet order, also the reading order everywhere: title, what it must do, code, agent's message, rules.
  Wide screens place the message beside the first paragraph with grid areas. Rules are open above 700 px, closed below.
- Phone dock: drawing, input and Run, clues, decision. After a run the lanes replace the drawing. Editing brings
  the drawing back. The sheet needs bottom padding equal to the dock (`ResizeObserver` into `--dock`).
- Phone keyboard: `interactive-widget=resizes-content` plus `visualViewport` for iOS. While it is open, show only
  drawing, input and Run.
- Short laptops (up to 760 px high): world 52 px, compact drawing, 35 px lanes.
- Landscape up to 480 px high (200% zoom, sideways phone): the bench is not docked, it follows the sheet.

## 3. Tokens

```css
--desk #24403a  --machine #14302a  --machine-line #3d6458  --on-desk #e6eee8  --quiet-on-desk #a9c3b8
--paper #fcfdf9 --canary #f7e08a --canary-row #fdf3c4 --mint #a9dcb4 --mint-row #def3df --pink #f7cdd2
--ink #18231f --form #14564a --rule #8fb3a8 --red #a31526 --on-machine-red #ff9aa4
--lamp #ffc53d (the one action that matters: Start, Run, Copy, Next after a proof)   --focus #1d4fc4
code: keyword #1b3f86  number #8a3412  string #7a2a63  comment #4c5f58
```

- **Display** (headings, buttons, money, lane labels): `Bahnschrift, 'DIN Alternate', 'Franklin Gothic Medium', 'Nimbus Sans Narrow', sans-serif-condensed, sans-serif`.
  **Body**: `'Helvetica Neue', Helvetica, Arial, sans-serif`. **Code**: `ui-monospace, 'Cascadia Mono', 'SF Mono', Menlo, Consolas, monospace`.
- Sizes: 14, 16, 20, 28, 44, 64. Code 14, or 13 on phones. The input is always 16, or iOS zooms. Numbers are tabular.
- Space: 4, 8, 12, 16, 24, 32, 48. Radius: paper 0, buttons 3, machine 5. No blurred shadow on paper, only the three copies at 4, 8 and 12 px.
- Lane height: 44, phone 30 (34 in evidence), evidence 56, short laptop 35. Split gap: 0.62 of the lane.

### Contrast (WCAG 2.x, computed with a script)

| Text                     | Ratio               | Text               | Ratio |
| ------------------------ | ------------------- | ------------------ | ----- |
| on-desk / desk           | 9.50                | red / pink         | 5.43  |
| quiet-on-desk / desk     | 5.98                | red / paper        | 7.63  |
| on-desk / machine        | 11.95               | white / red        | 7.80  |
| quiet-on-desk / machine  | 7.53                | ink / canary-row   | 14.47 |
| on-machine-red / machine | 7.01                | ink / mint-row     | 13.85 |
| form / paper             | 8.36                | keyword, worst row | 8.56  |
| ink / lamp               | 10.24               | number, worst row  | 6.97  |
| white / form             | 8.54                | string, worst row  | 7.69  |
| ink / canary, mint, pink | 12.30, 10.46, 11.25 | comment, worst row | 5.83  |

Shapes: lamp / desk 7.12, canary / machine 10.76, mint / machine 9.14, focus / white 7.08, white focus / machine 14.13.
Canary-row against mint-row is only 1.04, so colour alone cannot separate them. That is why added lines have a dark
green gutter with a white plus, and removed lines a plain minus.

## 4. States

| Part                    | States                                                                                                                                          |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Drawing                 | value, empty ("Your input is drawn here as you type."), incomplete ("Still typing? This will be drawn once it is a complete value."), automatic |
| Run                     | ready, pressed, running (`aria-disabled`, 70% opacity, "Running both versions…" only after 200 ms), gone after 3 misses                         |
| Lanes                   | blank, printing, match (joined), split                                                                                                          |
| Lane content            | marks, list, one value, count of things, throws, never finishes, changed its input ("Input still …" / "Input now …")                            |
| Result line             | empty, not allowed (free), match (−$2,000), sandbox broke (free)                                                                                |
| Clue                    | pinned newest first; pressing one puts its input back in the field                                                                              |
| Decision                | ready, busy (ignores presses while running), out of tries                                                                                       |
| Request slip in the bar | waiting, now, good (mint), bad (pink)                                                                                                           |
| Exhibit                 | caught (dark frame), escaped (pink frame). The museum also has an empty state                                                                   |
| World                   | night, incident, dawn, health 0 to 1, WebGL lost: keep the strip's height and show a still picture                                              |

A miss is not styled as an error. A proof is wide and dark with the split as hero. An outage is a tall pink status
page with the world on fire above it. A clean approval is one small slip and takes no time.

## 5. Motion

| Moment            | Timing                                                                            | Easing                     | Reduced motion      |
| ----------------- | --------------------------------------------------------------------------------- | -------------------------- | ------------------- |
| Press Run         | button down 4 px, 90 ms                                                           | ease                       | none                |
| Print             | starts at 120 ms, up to 80 ms per item, at most 420 ms in all, both lanes in step | steps                      | final state at once |
| Match             | done 60 ms after the last item                                                    | none                       | instant             |
| Split             | 220 ms, straight after the first differing item                                   | smoothstep along the paper | already split       |
| Bench to proof    | lanes morph by View Transition, 200 ms. Without support: plain swap               | browser default            | plain swap          |
| Stamp on proof    | 100 ms wait, 180 ms, scale 1.7 to 1, rotate −11° to −6°                           | `cubic-bezier(.2,.9,.3,1)` | already there       |
| Approve           | stamp on the sheet 180 ms, held until 520 ms. **Same for good and bad code**      | same                       | none                |
| Receipt feeds out | 320 ms clip and 24 px rise                                                        | same                       | none                |

Measured, Run to stamp at rest: about 1.1 s. Budget 1.5 s. Any key or press inside the bench skips to the result.
Nothing moves when nobody is acting, except the world. Keep the same lane height during a run whatever the verdict,
so layout never gives the answer away early.

## 6. Sound

Off until chosen with the "Sound off / Sound on" button. Create the `AudioContext` in that click. Master gain 0.5.
Every envelope falls exponentially to 0.0001. `hiss` is looped white noise through a filter. The recipes are in the script of `prototype.html`.

| Name     | When                     | Recipe                                                                    |
| -------- | ------------------------ | ------------------------------------------------------------------------- |
| press    | Run                      | noise, lowpass 900 to 200 Hz, 90 ms, 0.5; sine 140 to 70 Hz, 90 ms, 0.3   |
| print    | each item                | noise, bandpass 3200 to 2600 Hz, 18 ms, 0.22                              |
| match    | miss                     | sine 523 Hz 120 ms, then 659 Hz 200 ms at +80 ms, 0.14                    |
| split    | lanes part               | noise, bandpass 700 to 4200 Hz, 240 ms, 0.5                               |
| stamp    | approve, broken, blocked | sine 110 to 45 Hz, 160 ms, 0.8; noise, lowpass 1400 to 300 Hz, 50 ms, 0.6 |
| shipped  | clean approval           | triangle 784 Hz, 300 ms, 0.16                                             |
| incident | bug shipped              | saws 92 to 46 and 97 to 49 Hz, 1.1 s, 0.16                                |
| dawn     | end of shift             | sines 392, 494, 587 Hz, 120 ms apart, 600 ms, 0.12                        |

Sound never carries information that is not also on screen.

## 7. Copy

| Place                   | Text                                                                                                                                                                                                                                |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Intro                   | You are the last human code reviewer. / Everyone else here is an AI agent. Tonight they want you to approve 8 pull requests. Read each change, then approve it or type an input that breaks it. / **Start the shift** / No account. |
| Bench                   | Try to break it / **Run** A miss costs $2,000. 3 tries left (phone: Miss −$2,000 / 3 tries left)                                                                                                                                    |
| Decide                  | **Approve** +$5,000, or an outage / **Block, no proof** −$10,000 either way                                                                                                                                                         |
| Not allowed             | That input is not allowed. No charge. {reason}                                                                                                                                                                                      |
| Miss                    | The copies match. No bug found, −$2,000.                                                                                                                                                                                            |
| Broken sandbox          | The sandbox broke, not the code. No charge. Run it again.                                                                                                                                                                           |
| Out of tries            | No tries left. Approve it or block it.                                                                                                                                                                                              |
| Split                   | Different from {request} {4} (lists only; a single value explains itself)                                                                                                                                                           |
| Proof / clean / blocked | Keep the headings in `verdicts.ts`, stamp words included                                                                                                                                                                            |
| Outage                  | {company} status / Major outage / {incident} / 02:14 You approved the change. 02:31 A customer found the bug. 02:32 An agent was assigned. It is the same agent. / This input would have caught it                                  |
| Museum                  | Your bug museum / 2 caught, 2 escaped. Kept in this browser only. / Would a friend have caught it?                                                                                                                                  |
| Empty museum            | Nothing on the walls yet / Every bug you catch, or let through, is hung here with the input that exposed it.                                                                                                                        |
| Challenge               | Would you have caught it? This change has a bug. Find an input that shows it. / Show me the bug                                                                                                                                     |
| Challenge end           | You caught it on try 2. / It would have got past you too. / **Take a night shift yourself**                                                                                                                                         |

Add "About five minutes" only once real shifts have been timed. Use a true minus sign, sentence case, no arrows.

## 8. Focus and announcements

1. Tab order in review: skip link (to the input), sound, rules, input, Run, clues, Approve, Block.
2. A new screen moves focus to its `h1` (`tabindex=-1`), with no scroll. The heading is read, then the page follows.
3. Enter runs, Shift+Enter adds a line. After a miss or a refused input, focus stays in the input.
4. After the third miss focus goes to "No tries left", because the form is gone.
5. One polite live region. Miss: "The copies match. Both versions returned {value}. $2,000 charged. 2 tries left."
   Refused: the visible sentence. Never announce each printed item.
6. Drawings and lanes are `aria-hidden`. Proof and outage repeat input, old and new output as text. Each changed line
   starts with a hidden "Added:" or "Removed:". Clues name the full value ("both returned [true, false]").
7. The world is `role=img` with a label that says what changed ("Smoke is coming out of one room.").
8. Focus ring 3 px: blue on paper, white on the desk and machine. Targets are 44 px, except clues on wide screens (34 px).

## 9. Drawings for a puzzle

Live drawings need values before Run, but player input must never be evaluated in the page. `parseArgs` reads literals
only: numbers, strings, booleans, null, undefined, NaN, Infinity and arrays. Anything else (an object, `Array(5)`)
gives `null`, shows the "Still typing" sentence, and still runs in the sandbox. Afterwards draw from the sandbox's own values.

```ts
// src/drawings/types.ts
export interface Drawing {
  /** Draws what the player typed, before Run. Arguments are NOT validated. */
  input?(...args: any[]): Sketch | null;
  /** Draws one returned value. Called once per lane. */
  output?(value: any): Print | null;
}
export type Sketch =
  | { kind: 'timeline'; at: number[]; unit: string; ruler?: number; aside?: string }
  | { kind: 'bars'; values: number[]; aside?: string }
  | { kind: 'spans'; list: [number, number][] }
  | { kind: 'dial'; of: number; marks: { at: number; label: string; hand?: boolean }[] }
  | { kind: 'units'; count: number; sizes: number[]; unit: string; container: string }
  | { kind: 'cells'; rows: { name: string; items: string[] }[] };
export type Print =
  | { kind: 'marks'; items: { on: boolean; text: string }[]; yes: string; no: string; each: string }
  | { kind: 'list'; items: { text: string }[] }
  | { kind: 'token'; text: string; icon?: 'bell' | 'bell-off' | 'problem'; pile?: number };
```

A contributor adds one file and registers nothing (`import.meta.glob('../puzzles/*/drawing.ts', { eager: true })`):

```ts
// src/puzzles/maintenance-windows/drawing.ts
import { spans, type Drawing } from '../../drawings';
export const drawing: Drawing = { input: (windows) => spans(windows) };
```

- Helpers (`timeline`, `bars`, `spans`, `dial`, `units`, `marks`, `pile`, `token`) return plain data, or `null` for values they cannot draw.
- `null`, an exception or a missing file gives the automatic drawing: a list of numbers becomes bars, anything else becomes
  named cells. Outputs: a list of up to 12 becomes cells, anything else is printed as text.
- Input and output share columns: item _n_ of a list sits above result _n_ in both lanes.
- `firstDifference` compares the prints. If two different results print the same, it splits at the start and the text rows show the values.
- Review rule for drawings: could the player have drawn this from the spec and their own input? If not, it is a hint.
- Test each drawing with its example, its breaking input and random junk.

## 10. Museum, challenge and the player's company

- Own storage keys, validated on read, separate from the shift: company name (32 characters, always rendered as text), world seed, exhibits `{ puzzleId, input, how, shift, misses }`. One exhibit per puzzle, latest wins. Rebuild lanes by running the stored input in the sandbox.
- Challenge link: `?catch=<puzzle id>`, accepted only if the id exists. It carries no name and no input, has no money, and does not touch the shift.
- A challenge says that this puzzle has a bug, and the same puzzles are in the daily shift. Offer the link only after that shift's day has ended, and label it "Spoils one request of the daily shift".

## 11. Pull requests

PR 1 lands first. PRs 2 to 7 then run in parallel and own the files listed. PRs 8 and 9 join them up.

| #   | Pull request                                                                               | Owns                                                    | Needs                       |
| --- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------- | --------------------------- |
| 1   | Tokens, base styles, `Drawing` types; split `styles.css` into one file per component       | `src/ui/styles/*`, `src/drawings/types.ts`              | none                        |
| 2   | Literal parser, helpers, automatic drawing, tests                                          | `src/drawings/*` except types                           | 1                           |
| 3   | `Sketch` and `Lanes` renderers, printing and skipping                                      | `src/ui/lanes/*`                                        | 1                           |
| 4   | Request sheet and diff: new order, canary and mint, gutter                                 | `RequestSheet`, `Diff`, `diffEditor`, their CSS         | 1                           |
| 5   | Sound                                                                                      | `src/sound/*`                                           | none                        |
| 6   | Bar, world slot, intro, company name                                                       | `src/ui/shell/*`, `Intro`, `src/game/company.ts`        | 1, world API                |
| 7   | Museum storage and pages, challenge route                                                  | `src/museum/*`                                          | 1; lanes from 3 when merged |
| 8   | Bench replaces `DecisionSlip`: dock, keyboard, clues, sound calls                          | `src/ui/bench/*`, `DecisionSlip`, `ReviewDesk`          | 2, 3, 5                     |
| 9   | Proof, outage, receipt, end; mount shell and museum in `App`                               | `src/ui/outcomes/*`, `RevealSlip`, `FinalReport`, `App` | 3, 6, 7                     |
| 10  | Three drawings, one PR each if wanted                                                      | `src/puzzles/*/drawing.ts`                              | 2                           |
| 11  | Browser tests: loop by keyboard, 360 px, short laptop, 200% zoom, reduced motion, contrast | `e2e/*`                                                 | 8, 9                        |

Done when: the browser tests of pull request 11 pass against the real app, no request leaves the site, and the new interface
adds under 25 KB gzipped before the world (the whole prototype's script and styles are about that size).
