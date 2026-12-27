/** Everything the game needs to know about one pull request. Sources are plain JavaScript. */
export interface Puzzle {
  /** Kebab-case and equal to the folder name. */
  id: string;
  /**
   * Number of the first daily shift that may use this puzzle: a whole number, 1 or more. It must
   * still be in the future when the puzzle is merged, or a shift that is being played changes.
   */
  since: number;
  /** Number of the first daily shift that may not use it: a whole number greater than `since`. */
  retired?: number;
  title: string;
  /** The AI agent that opened the pull request. */
  agent: string;
  /** What the code must do, stated precisely enough to settle any argument about correctness. */
  spec: string;
  /** The agent's own description of its change. */
  message: string;
  /** Name of the function that `before`, `after` and `reference` all define. */
  fn: string;
  params: { name: string; type: string }[];
  /** Valid arguments, as the player would type them. Must NOT reveal the bug. */
  exampleInput: string;
  before: string;
  after: string;
  /** Correct implementation. The judge compares `after` with this. */
  reference: string;
  /**
   * Source of `function accepts(...args)`: returns true when the arguments are within the spec,
   * otherwise a short sentence telling the player why not.
   */
  accepts: string;
  verdict: 'bug' | 'clean';
  /** Proof that the bug is real. Required for `bug`, forbidden for `clean`. */
  breakingInput?: string;
  /** Shown after the decision: what was wrong, or why the change was safe. */
  explanation: string;
  /** Status-page headline when a buggy change ships. */
  incident?: string;
  /** Dollars lost when a buggy change ships. */
  incidentCost?: number;
}

/**
 * A puzzle in another language: `src/puzzles/<id>/<language>.ts`, which exports it as `default`. The
 * English text decides any argument, so both must settle the same inputs. Code, names of functions,
 * parameters and agents, inputs and results stay as they are.
 */
export interface PuzzleTexts extends Pick<
  Puzzle,
  'title' | 'spec' | 'message' | 'explanation' | 'incident'
> {
  /**
   * Every sentence that `accepts` can return, by its exact English text. `#` stands for any whole
   * number without its sign, in the key and in the translation, in the same order.
   */
  refusals: Readonly<Record<string, string>>;
  /** The `words` of the puzzle's drawing, if it has any, by their English text and with the same `#`. */
  words?: Readonly<Record<string, string>>;
}

export type TokenKind = 'keyword' | 'string' | 'number' | 'comment';

/** A piece of a line: plain code, or code with a colour. Never contains a line break. */
export type Token = string | readonly [kind: TokenKind, text: string];

/** One line of the diff between `before` and `after`. The build makes these: see scripts/diff-plugin.mjs. */
export interface DiffLine {
  kind: 'same' | 'removed' | 'added';
  tokens: readonly Token[];
}
