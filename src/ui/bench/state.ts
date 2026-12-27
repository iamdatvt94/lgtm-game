import type { Clue, Finding } from './sandbox';

export interface BenchState {
  input: string;
  /** Only `ready` takes a press. `leaving` ends with another screen. */
  phase: 'ready' | 'running' | 'printing' | 'leaving';
  /** How many runs have ended. A press that began before the end belongs to that run. */
  runs: number;
  /** The last run. What it found is a secret until `phase` is no longer `printing`. */
  finding: Finding | { kind: 'failed'; note: string; reason: string } | null;
  /** What earlier inputs did, by the text that the shift keeps of them. */
  known: Readonly<Record<string, Clue>>;
}

export type BenchAction =
  | { type: 'edit'; input: string }
  | { type: 'run' }
  | { type: 'found'; finding: NonNullable<BenchState['finding']> }
  /** The lanes have shown the result, or never will. */
  | { type: 'shown' }
  | { type: 'decide' }
  | { type: 'recall'; key: string; clue: Clue };

export const startOf = (input: string): BenchState => ({
  input,
  phase: 'ready',
  runs: 0,
  finding: null,
  known: {},
});

export function reduceBench(state: BenchState, action: BenchAction): BenchState {
  const { phase, finding, known } = state;
  const runs = state.runs + 1;
  switch (action.type) {
    case 'edit':
      // Typing never waits. The result of a run that is on its way still belongs on the screen.
      return { ...state, input: action.input, finding: phase === 'ready' ? null : finding };
    case 'run':
      return phase === 'ready' ? { ...state, phase: 'running', finding: null } : state;
    case 'found': {
      if (phase !== 'running') return state;
      const { finding: found } = action;
      if (!('result' in found)) return { ...state, phase: 'ready', runs, finding: found };
      const next: BenchState = { ...state, phase: 'printing', finding: found };
      if (found.kind === 'broken') return next;
      const clue = { input: found.result.input, did: found.did };
      return { ...next, known: { ...known, [found.comparison.input]: clue } };
    }
    case 'shown':
      if (phase !== 'printing') return state;
      return { ...state, phase: finding?.kind === 'broken' ? 'leaving' : 'ready', runs };
    case 'decide':
      return phase === 'ready' ? { ...state, phase: 'leaving' } : state;
    case 'recall':
      return { ...state, known: { [action.key]: action.clue, ...known } };
  }
}
