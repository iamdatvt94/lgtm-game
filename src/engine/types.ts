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

/** The page says this too, when it has to stop the worker. */
export const TOO_SLOW = 'That input takes too long to build.';
