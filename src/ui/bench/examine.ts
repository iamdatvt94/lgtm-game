import type { Judge } from '../../engine/client';
import type { JudgeResult } from '../../engine/types';
import { compare, type Comparison } from '../../game/comparison';
import type { Puzzle } from '../../puzzles/types';

export type Compared = Exclude<JudgeResult, { kind: 'invalid' }>;

/** What a run found. Only `missed` costs money, and only `broken` is a proof. */
export type Finding =
  | { kind: 'refused'; reason: string }
  | { kind: 'example' | 'tried' | 'missed' | 'broken'; result: Compared; comparison: Comparison };

const codeOf = ({ fn, after, reference, accepts }: Puzzle) => ({ fn, after, reference, accepts });

const examples = new Map<Puzzle, Promise<string>>();

/**
 * The example as the judge writes it. Asking for it early also loads the sandbox, so that the first
 * run is as quick as the others.
 */
export function exampleOf(judge: Judge, puzzle: Puzzle): Promise<string> {
  let example = examples.get(puzzle);
  if (!example) {
    example = judge.judge({ ...codeOf(puzzle), input: puzzle.exampleInput }).then((result) => {
      if (result.kind !== 'same') throw new Error('The example did not run.');
      return result.input;
    });
    examples.set(puzzle, example);
    example.catch(() => examples.delete(puzzle));
  }
  return example;
}

/** Runs both versions. Rejects when the sandbox breaks: then nothing is known and nothing is owed. */
export async function examine(
  judge: Judge,
  puzzle: Puzzle,
  input: string,
  /** Inputs that already found nothing. Another tab can add one during the run. */
  tried: () => readonly string[],
): Promise<Finding> {
  const result = await judge.judge({ ...codeOf(puzzle), input });
  if (result.kind === 'invalid') return { kind: 'refused', reason: result.reason };
  const comparison = compare(result);
  const found = (kind: Exclude<Finding['kind'], 'refused'>) => ({ kind, result, comparison });
  if (result.kind === 'different') return found('broken');
  // The judge writes input in one form, so other spaces or quotes do not hide a repeat.
  if ((await exampleOf(judge, puzzle)) === result.input) return found('example');
  return found(tried().includes(comparison.input) ? 'tried' : 'missed');
}

/** What an input from an earlier visit returned, for its clue. */
export async function recall(judge: Judge, puzzle: Puzzle, input: string) {
  const result = await judge.judge({ ...codeOf(puzzle), input });
  return result.kind === 'same' ? result : null;
}
