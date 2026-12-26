import type { JudgeResult, Outcome } from '../engine/types';

/** A probe result as text: short enough to show and to store. */
export interface Comparison {
  input: string;
  expected: string;
  actual: string;
  /** Present when either version modified its arguments. */
  mutation?: { expected: string; actual: string };
}

const MAX_LENGTH = 1_000;

export function compare(result: Exclude<JudgeResult, { kind: 'invalid' }>): Comparison {
  const { input, expected } = result;
  const actual = result.kind === 'same' ? expected : result.actual;
  const mutated = [expected, actual].some(
    (outcome) => outcome.type === 'return' && outcome.args !== `[${input}]`,
  );
  return {
    input: clip(input),
    expected: describe(expected),
    actual: describe(actual),
    ...(mutated && {
      mutation: { expected: describeArgs(expected), actual: describeArgs(actual) },
    }),
  };
}

function describe(outcome: Outcome): string {
  if (outcome.type === 'return') return clip(outcome.value);
  return outcome.type === 'throw' ? `Throws ${clip(outcome.message)}` : 'Never finishes';
}

function describeArgs(outcome: Outcome): string {
  return outcome.type === 'return' ? clip(outcome.args.slice(1, -1)) : 'Unknown: the call failed';
}

/** Short enough to show and to store. */
export function clip(text: string): string {
  const extra = text.length - MAX_LENGTH;
  return extra > 0 ? `${text.slice(0, MAX_LENGTH)}… (${extra} more characters)` : text;
}
