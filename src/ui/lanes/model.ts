import { drawOutput, type Drawing, type Print } from '../../drawings';
import type { JudgeResult, Outcome } from '../../engine/types';
import { fitPair, whole } from './text';
import { isPrint } from './valid';

export type LanesResult = Exclude<JudgeResult, { kind: 'invalid' }>;

type Token = Extract<Print, { kind: 'token' }>;

export interface Item {
  text: string;
  /** Only for marks. */
  on?: boolean;
}

export interface TextLane extends Pick<Token, 'icon' | 'pile' | 'text'> {
  /** Our own words before the value. */
  lead?: string;
}

export interface ItemLanes {
  kind: 'marks' | 'list';
  old: Item[];
  new: Item[];
  /** What one item is, such as `request`. */
  each: string;
  /** What the two marks mean. Only for marks. */
  yes?: string;
  no?: string;
}

export interface TextLanes {
  kind: 'text';
  old: TextLane;
  new: TextLane;
}

/** What the two lanes print. Both always have the same kind, so they can be compared. */
export type Lanes = (ItemLanes | TextLanes) & {
  /** Where the lanes part: the index of an item, 0 for one value, or `null` when they match. */
  at: number | null;
};

const STILL = 'Input still ';
const NOW = 'Input now ';

export function lanesOf(result: LanesResult, drawing?: Drawing): Lanes {
  if (result.kind === 'same') return printed(result.expected, result.expected, drawing);
  const { input, expected, actual } = result;
  const changed = changedInput(input, expected, actual);
  if (changed) return changed;
  const lanes = printed(expected, actual, drawing);
  // The verdict decides, not the picture. Two prints can be equal although the results differ, for
  // example when only the end of a long list does. Then print what the sandbox said.
  return lanes.at === null ? asSource(expected, actual) : lanes;
}

/** The outcome in the words of `compare` in `src/game/comparison.ts`, but never shortened. */
const said = (outcome: Outcome): string =>
  outcome.type === 'return'
    ? outcome.value
    : outcome.type === 'throw'
      ? `Throws ${outcome.message}`
      : 'Never finishes';

const asSource = (...outcomes: [Outcome, Outcome]): Lanes => {
  const [old, now] = outcomes.map((outcome) => ({
    text: said(outcome),
    ...(outcome.type !== 'return' && { icon: 'problem' as const }),
  }));
  return { kind: 'text', at: 0, old: old!, new: now! };
};

/** Both versions returned the same value, and only what they did to their input tells them apart. */
function changedInput(input: string, before: Outcome, after: Outcome): Lanes | null {
  if (before.type !== 'return' || after.type !== 'return') return null;
  if (before.value !== after.value || before.args === after.args) return null;
  const lane = ({ args }: { args: string }) => ({
    lead: args === `[${input}]` ? STILL : NOW,
    text: args.slice(1, -1),
  });
  return { kind: 'text', at: 0, old: lane(before), new: lane(after) };
}

function printed(before: Outcome, after: Outcome, drawing?: Drawing): Lanes {
  const [a, b] = [before, after].map((outcome) => {
    const print = drawOutput(drawing, outcome);
    return isPrint(print) ? print : drawOutput(undefined, outcome);
  }) as [Print, Print];
  if (a.kind === 'token' && b.kind === 'token') {
    const same = a.text === b.text && a.icon === b.icon;
    return { kind: 'text', at: same ? null : 0, old: complete(a, before), new: complete(b, after) };
  }
  if (a.kind === 'marks' && b.kind === 'marks') {
    const at = firstDifference(a.items, b.items, ({ on }) => on);
    return { ...a, at, old: a.items, new: b.items };
  }
  if (a.kind === 'list' && b.kind === 'list') {
    const at = firstDifference(a.items, b.items, ({ text }) => text);
    return { kind: 'list', at, old: a.items, new: b.items, each: 'item' };
  }
  // A list beside an error, or `[5]` beside `5`. As source, no two values look the same.
  return asSource(before, after);
}

/** A drawing shortens long text at its end. The lanes shorten it themselves, around the difference. */
function complete(print: Token, outcome: Outcome): Token {
  const text = said(outcome);
  return print.text.endsWith('…') && text.startsWith(print.text.slice(0, -1))
    ? { ...print, text }
    : print;
}

function firstDifference<Of>(a: Of[], b: Of[], look: (item: Of) => unknown): number | null {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (i >= a.length || i >= b.length || look(a[i]!) !== look(b[i]!)) return i;
  }
  return null;
}

const MAX_SPOKEN = 120;
const spoken = (a: string, b: string) => fitPair(a, b, MAX_SPOKEN).map(whole) as [string, string];
const end = (text: string): string => (/[.!?…]$/.test(text) ? text : `${text}.`);

/** The result in one sentence, for people who do not see the picture. */
export function describeResult(result: LanesResult, drawing?: Drawing): string {
  const did = ({ type }: Outcome, text: string) =>
    type === 'return' ? `returned ${text}` : type === 'throw' ? `threw ${text}` : 'never finished';
  const detail = (outcome: Outcome) =>
    outcome.type === 'return' ? outcome.value : outcome.type === 'throw' ? outcome.message : '';

  const { expected } = result;
  if (result.kind === 'same') {
    if (expected.type === 'timeout') return 'Neither version finished.';
    return end(`Both versions ${did(expected, spoken(detail(expected), detail(expected))[0])}`);
  }
  const { actual } = result;
  const lanes = lanesOf(result, drawing);
  const [a, b] = spoken(detail(expected), detail(actual));
  if (lanes.kind === 'text' && lanes.old.lead) {
    const [before, after] = spoken(lanes.old.text, lanes.new.text);
    const left = ({ lead }: TextLane) =>
      lead === STILL ? 'left its input as' : 'changed its input to';
    return end(
      `Both versions returned ${a}, but the old code ${left(lanes.old)} ${before} and the new code ${left(lanes.new)} ${after}`,
    );
  }
  const place = lanes.kind === 'text' ? '' : `, different from ${lanes.each} ${lanes.at! + 1}`;
  return end(`The old code ${did(expected, a)} and the new code ${did(actual, b)}${place}`);
}
