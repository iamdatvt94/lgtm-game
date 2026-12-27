import type { Judge } from '../../engine/client';
import type { JudgeResult } from '../../engine/types';
import type { Exhibit } from './exhibits';

/** A run in the sandbox in which the two versions differ. */
export interface Proof {
  result: Extract<JudgeResult, { kind: 'different' }>;
  /** Whether it is the input that the player typed. */
  isOwn: boolean;
}

/**
 * Runs the bugs of the museum again, each one once. A proof is `null` when no input splits the lanes
 * any more. When the sandbox breaks, the promise rejects, and the next call tries again.
 */
export function createLab({ judge }: Pick<Judge, 'judge'>) {
  const proofs = new Map<string, Promise<Proof | null>>();

  const run = async ({ puzzle, input }: Exhibit): Promise<Proof | null> => {
    const { fn, after, reference, accepts, breakingInput } = puzzle;
    for (const text of [input, breakingInput]) {
      if (text === undefined) continue;
      const result = await judge({ fn, after, reference, accepts, input: text });
      if (result.kind === 'different') return { result, isOwn: text === input };
    }
    return null;
  };

  return (exhibit: Exhibit): Promise<Proof | null> => {
    let proof = proofs.get(exhibit.key);
    if (!proof) {
      proof = run(exhibit);
      proofs.set(exhibit.key, proof);
      proof.catch(() => proofs.delete(exhibit.key));
    }
    return proof;
  };
}
