import { createJudge, type Judge } from '../../engine/client';
import type { JudgeResult } from '../../engine/types';
import { compare, type Comparison } from '../../game/comparison';
import type { Puzzle } from '../../puzzles/types';
import { didOf, noteOf, spokenOf, type MatchKind } from './words';

export type Compared = Exclude<JudgeResult, { kind: 'invalid' }>;

/** Both versions did the same. Only `missed` costs money. */
export interface Match {
  kind: MatchKind;
  note: string;
  /** For a screen reader. */
  spoken: string;
  result: Compared;
  comparison: Comparison;
  did: [string, string];
}

export type Finding =
  | { kind: 'refused'; note: string; reason: string }
  /** Only this is a proof. */
  | { kind: 'broken'; note: string; result: Compared; comparison: Comparison }
  | Match;

/** An earlier miss: the whole input, and what both versions did with it. */
export interface Clue {
  input: string;
  did: [string, string];
}

interface Run {
  puzzle: Puzzle;
  input: string;
  /** Inputs that already found nothing. Another tab can add one during the run. */
  tried: () => readonly string[];
  /** What a miss costs, as text. */
  price: string;
}

const codeOf = ({ fn, after, reference, accepts }: Puzzle) => ({ fn, after, reference, accepts });

export function createSandbox(judge: Judge = createJudge()) {
  const examples = new Map<Puzzle, Promise<string>>();
  const run = (puzzle: Puzzle, input: string) => judge.judge({ ...codeOf(puzzle), input });

  /**
   * The example as the judge writes it. Asking for it early also starts the engine, so that the
   * first run is as quick as the others.
   */
  const exampleOf = (puzzle: Puzzle): Promise<string> => {
    let example = examples.get(puzzle);
    if (!example) {
      example = run(puzzle, puzzle.exampleInput).then((result) => {
        if (result.kind !== 'same') throw new Error('The example did not run.');
        return result.input;
      });
      examples.set(puzzle, example);
      example.catch(() => examples.delete(puzzle));
    }
    return example;
  };

  const examineOnce = async ({ puzzle, input, tried, price }: Run): Promise<Finding> => {
    const result = await run(puzzle, input);
    if (result.kind === 'invalid') {
      const note = 'That input is not allowed. No charge.';
      return { kind: 'refused', note, reason: result.reason };
    }
    const comparison = compare(result);
    if (result.kind === 'different')
      return { kind: 'broken', note: 'The copies differ.', result, comparison };
    // The judge writes input in one form, so other spaces or quotes do not hide a repeat.
    const isExample = (await exampleOf(puzzle)) === result.input;
    const isOld = tried().includes(comparison.input);
    const kind = isExample ? 'example' : isOld ? 'tried' : 'missed';
    const { expected } = result;
    const words = {
      note: noteOf(kind, price),
      spoken: spokenOf(kind, price, expected),
      did: didOf(expected),
    };
    return { kind, result, comparison, ...words };
  };

  return {
    prepare: (puzzle: Puzzle) => void exampleOf(puzzle).catch(() => {}),

    /** Runs both versions. Rejects when the sandbox breaks: nothing is known then, or owed. */
    examine: (asked: Run): Promise<Finding> =>
      examineOnce(asked).catch((error) => {
        // A worker that failed to load keeps failing, so the next run gets a new one.
        judge.dispose();
        throw error;
      }),

    /** What an input from an earlier visit did. */
    recall: async (puzzle: Puzzle, input: string): Promise<Clue | null> => {
      const result = await run(puzzle, input).catch(() => null);
      return result?.kind === 'same' ? { input: result.input, did: didOf(result.expected) } : null;
    },
  };
}

export const sandbox = createSandbox();
