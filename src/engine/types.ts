export type Outcome =
  /** `value` and `args` are JavaScript source. `args` is captured after the call to expose mutation. */
  | { type: 'return'; value: string; args: string }
  | { type: 'throw'; message: string }
  | { type: 'timeout' };

export type JudgeResult =
  /** The input is malformed or outside the spec. It says nothing about the code. */
  | { kind: 'invalid'; reason: string }
  | { kind: 'same'; input: string; expected: Outcome }
  | { kind: 'different'; input: string; expected: Outcome; actual: Outcome };

export type JudgeRequest = Pick<
  import('../puzzles/types').Puzzle,
  'fn' | 'after' | 'reference' | 'accepts'
> & {
  input: string;
};

/**
 * Every sentence of the engine itself about refused input. The page finds the translation of a
 * sentence by its exact text, so each one stands here and nowhere else.
 */
export const REFUSALS = {
  /** The page says this too, when it has to stop the worker. */
  tooSlow: 'That input takes too long to build.',
  tooLong: 'Keep the input under 2000 characters.',
  tooDeep: 'That input is nested too deeply.',
  unchecked:
    'The nesting of that input cannot be checked. Use fewer brackets, above all after a / or a template.',
  tooLarge: 'That input is too large.',
  notPlain: 'That input is not a list of plain values.',
  tooComplex: 'That input is too complex to run.',
  noMatch: 'That input does not match the parameters.',
  outside: 'That input is outside the spec.',
  notAnError: 'The code threw a value that is not an error.',
} as const;

export type Refusal = (typeof REFUSALS)[keyof typeof REFUSALS];
