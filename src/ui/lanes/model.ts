import { drawOutput, visible, type Drawing, type Print } from '../../drawings';
import type { JudgeResult, Outcome } from '../../engine/types';
import { en } from '../languages/en';
import type { Texts } from '../languages/types';

export type LanesResult = Exclude<JudgeResult, { kind: 'invalid' }>;

type Token = Extract<Print, { kind: 'token' }>;

export interface Item {
  text: string;
  /** Only for marks. */
  on?: boolean;
}

export interface TextLane extends Pick<Token, 'icon' | 'pile' | 'text'> {
  /** Our own words before the value, and fewer of them for a narrow lane. */
  lead?: { long: string; short: string };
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

type Words = Texts['lanes'];

export function lanesOf(result: LanesResult, drawing?: Drawing, t: Words = en.lanes): Lanes {
  if (result.kind === 'same') return printed(t, result.expected, result.expected, drawing);
  const { input, expected, actual } = result;
  const changed = changedInput(t, input, expected, actual);
  if (changed) return changed;
  const lanes = printed(t, expected, actual, drawing);
  // The verdict decides, not the picture. Two prints can be equal although the results differ, for
  // example when only the end of a long list does. Then print what the sandbox said.
  return lanes.at === null ? asSource(t, expected, actual) : lanes;
}

/** The outcome in the words of `compare` in `src/game/comparison.ts`, but never shortened. */
const said = (t: Words, outcome: Outcome): string =>
  outcome.type === 'return'
    ? outcome.value
    : outcome.type === 'throw'
      ? t.throws(outcome.message)
      : t.neverFinishes;

const asSource = (t: Words, ...outcomes: [Outcome, Outcome]): Lanes => {
  const [old, now] = outcomes.map((outcome) => ({
    text: said(t, outcome),
    ...(outcome.type !== 'return' && { icon: 'problem' as const }),
  }));
  return { kind: 'text', at: 0, old: old!, new: now! };
};

/** Both versions returned the same value, and only what they did to their input tells them apart. */
function changedInput(t: Words, input: string, before: Outcome, after: Outcome): Lanes | null {
  if (before.type !== 'return' || after.type !== 'return') return null;
  if (before.value !== after.value || before.args === after.args) return null;
  const lane = ({ args }: { args: string }) => ({
    lead: args === `[${input}]` ? t.still : t.now,
    text: args.slice(1, -1),
  });
  return { kind: 'text', at: 0, old: lane(before), new: lane(after) };
}

function printed(t: Words, before: Outcome, after: Outcome, drawing?: Drawing): Lanes {
  const a = drawOutput(drawing, before, t);
  const b = drawOutput(drawing, after, t);
  if (a.kind === 'token' && b.kind === 'token') {
    const same = a.text === b.text && a.icon === b.icon;
    return {
      kind: 'text',
      at: same ? null : 0,
      old: complete(t, a, before),
      new: complete(t, b, after),
    };
  }
  if (a.kind === 'marks' && b.kind === 'marks') {
    const at = firstDifference(a.items, b.items, ({ on }) => on);
    return { ...a, at, old: a.items, new: b.items };
  }
  if (a.kind === 'list' && b.kind === 'list') {
    const at = firstDifference(a.items, b.items, ({ text }) => text);
    return { kind: 'list', at, old: a.items, new: b.items, each: t.item };
  }
  // A list beside an error, or `[5]` beside `5`. As source, no two values look the same.
  return asSource(t, before, after);
}

/** A drawing shortens long text at its end. The lanes shorten it themselves, around the difference. */
function complete(t: Words, print: Token, outcome: Outcome): Token {
  const text = said(t, outcome);
  return print.text.endsWith('…') && visible(text).startsWith(print.text.slice(0, -1))
    ? { ...print, text }
    : print;
}

function firstDifference<Of>(a: Of[], b: Of[], look: (item: Of) => unknown): number | null {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (i >= a.length || i >= b.length || look(a[i]!) !== look(b[i]!)) return i;
  }
  return null;
}
