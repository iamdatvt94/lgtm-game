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

/** A run that parts the lanes, with its result as text. */
export interface Proof {
  result: Extract<JudgeResult, { kind: 'different' }>;
  comparison: Comparison;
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

type Did = Pick<Comparison, 'expected' | 'actual'>;
const isPairAlike = (one?: Did, other?: Did) =>
  one?.expected === other?.expected && one?.actual === other?.actual;

/** Whether both versions did the same in two comparisons, to their arguments too. */
const isAlike = (one: Comparison, other: Comparison) =>
  isPairAlike(one, other) && isPairAlike(one.mutation, other.mutation);

export function createSandbox(judge: Judge = createJudge()) {
  const examples = new Map<Puzzle, Promise<string>>();
  const proofs = new Map<string, Proof>();
  const keyOf = ({ id }: Puzzle, input: string) => `${id} ${input}`;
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
    if (result.kind === 'different') {
      proofs.set(keyOf(puzzle, comparison.input), { result, comparison });
      return { kind: 'broken', note: 'The copies differ.', result, comparison };
    }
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

    /** A proof that is known already. */
    proofOf: (puzzle: Puzzle, input: string) => proofs.get(keyOf(puzzle, input)),

    /**
     * Runs an input that should part the lanes, and remembers it. `null` when it does not, or not in
     * the way that was saved: the lanes must not say something else than the words beside them.
     */
    prove: async (puzzle: Puzzle, input: string, saved?: Comparison): Promise<Proof | null> => {
      const result = await run(puzzle, input);
      if (result.kind !== 'different') return null;
      const proof = { result, comparison: compare(result) };
      if (saved && !isAlike(saved, proof.comparison)) return null;
      proofs.set(keyOf(puzzle, input), proof);
      return proof;
    },

    /** What an input from an earlier visit did. */
    recall: async (puzzle: Puzzle, input: string): Promise<Clue | null> => {
      const result = await run(puzzle, input).catch(() => null);
      return result?.kind === 'same' ? { input: result.input, did: didOf(result.expected) } : null;
    },
  };
}

export const sandbox = createSandbox();
