import { checkPrint, checkSketch } from './check';
import { MAX_ITEMS, MAX_ROWS, bars, clip, token, visible } from './helpers';
import { name, parseArgs, show } from './parse';
import type { Drawing, Print, Sketch, Words } from './types';

/** Above this, the cells of a printed list are too narrow to read. */
const MAX_PRINTED = 12;
/** The longest number that fits under a bar. */
const MAX_LABEL = 9;

const ENGLISH: Words = {
  throws: (message) => `Throws ${message}`,
  neverFinishes: 'Never finishes',
  extra: (number) => `extra ${number}`,
};

/** What a call did, as the sandbox reports it. `value` is JavaScript source. */
type Outcome =
  { type: 'return'; value: string } | { type: 'throw'; message: string } | { type: 'timeout' };

/** A drawing must never stop the game, so an exception counts as "cannot draw this". */
function attempt<Result>(draw: () => Result | null | undefined): Result | null {
  try {
    return draw() ?? null;
  } catch {
    return null;
  }
}

/**
 * Draws the arguments that `parseArgs` read. `names` are the names of the parameters. Gives `null`
 * when there is nothing to draw, or far more arguments than any puzzle takes.
 */
export function drawInput(
  drawing: Drawing | undefined,
  args: readonly unknown[],
  names: readonly string[],
  words = ENGLISH,
): Sketch | null {
  if (args.length === 0 || args.length > MAX_ROWS) return null;
  // The drawing gets a copy, or one that sorts in place would change the automatic picture.
  return (
    attempt(() => checkSketch(drawing?.input?.(...structuredClone(args)))) ??
    autoInput(args, names, words)
  );
}

/**
 * Draws one lane. A picture can be the same for two different results, because a drawing may leave
 * things out and long text is cut. So the caller must:
 *
 * - part the lanes when the verdict is `different`, and never because the prints differ or agree.
 *   The prints only say where to part: at the first item that differs, or else at the start.
 * - take the rows of text beside the lanes from the raw outcome, not from the print.
 * - compare `outcome.args` to find changed input. This function sees only what was returned.
 */
export function drawOutput(drawing: Drawing | undefined, outcome: Outcome, words = ENGLISH): Print {
  if (outcome.type === 'throw') return token(words.throws(outcome.message), 'problem');
  if (outcome.type === 'timeout') return token(words.neverFinishes, 'problem');
  const parsed = parseArgs(outcome.value);
  if (parsed?.length !== 1) return token(outcome.value);
  const [value] = parsed;
  const custom = attempt(() => checkPrint(drawing?.output?.(structuredClone(value))));
  if (custom) return custom;
  return Array.isArray(value) && value.length > 0 && value.length <= MAX_PRINTED
    ? // Whole, not cut: the lanes part at the first text that differs, which may be at its end.
      { kind: 'list', items: value.map((item) => ({ text: visible(show(item)) })) }
    : token(outcome.value);
}

function autoInput(args: readonly unknown[], names: readonly string[], words: Words): Sketch {
  const label = (index: number) => names[index] ?? words.extra(index + 1);
  const [list, other] = args;
  if (
    args.length <= 2 &&
    Array.isArray(list) &&
    list.length > 1 &&
    list.every((item) => show(item).length <= MAX_LABEL) &&
    (typeof other !== 'object' || other === null)
  ) {
    const sketch = bars(list, args.length > 1 ? { aside: `${label(1)} ${show(other)}` } : {});
    if (sketch) return sketch;
  }
  return {
    kind: 'cells',
    rows: args.map((value, index) => ({ name: label(index), items: cells(value).map(clip) })),
  };
}

/**
 * A list of two or more items has a cell for each, and an object one for each field. Every other
 * value is one cell that holds its source, so `[5]` and `5` look different.
 */
function cells(value: unknown): string[] {
  const parts = Array.isArray(value) ? value.map(show) : fields(value);
  const isSplit = parts.length > (Array.isArray(value) ? 1 : 0) && parts.length <= MAX_ITEMS;
  return isSplit ? parts : [show(value)];
}

/** Fields of nested objects become `alerts.email: true`, which stays readable in a narrow cell. */
function fields(value: unknown, path = ''): string[] {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return [];
  return Object.entries(value).flatMap(([key, field]) => {
    const step = name(key);
    const full = path && step[0] !== '[' ? `${path}.${step}` : path + step;
    const nested = fields(field, full);
    return nested.length ? nested : [`${full}: ${show(field)}`];
  });
}
