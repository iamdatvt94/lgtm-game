import type { Compared, Finding } from './examine';

export interface BenchState {
  input: string;
  /** Only `ready` takes a press. `leaving` ends with another screen. */
  phase: 'ready' | 'running' | 'printing' | 'leaving';
  /** The last run. What it found is a secret until `phase` is no longer `printing`. */
  finding: Finding | { kind: 'failed' } | null;
  /** What earlier inputs returned, by the text that the shift keeps of them. */
  known: Readonly<Record<string, Compared>>;
}

export type BenchAction =
  | { type: 'edit'; input: string }
  | { type: 'run' }
  | { type: 'found'; finding: NonNullable<BenchState['finding']> }
  /** The lanes have shown the result, or never will. */
  | { type: 'shown' }
  | { type: 'decide' }
  | { type: 'recall'; key: string; result: Compared };

export const startOf = (input: string): BenchState => ({
  input,
  phase: 'ready',
  finding: null,
  known: {},
});

export function reduceBench(state: BenchState, action: BenchAction): BenchState {
  const { phase, finding, known } = state;
  switch (action.type) {
    case 'edit':
      // Typing never waits. The result of a run that is on its way still belongs on the screen.
      return { ...state, input: action.input, finding: phase === 'ready' ? null : finding };
    case 'run':
      return phase === 'ready' ? { ...state, phase: 'running', finding: null } : state;
    case 'found': {
      if (phase !== 'running') return state;
      const { finding: found } = action;
      if (!('result' in found)) return { ...state, phase: 'ready', finding: found };
      return {
        ...state,
        phase: 'printing',
        finding: found,
        known: { ...known, [found.comparison.input]: found.result },
      };
    }
    case 'shown':
      if (phase !== 'printing') return state;
      return { ...state, phase: finding?.kind === 'broken' ? 'leaving' : 'ready' };
    case 'decide':
      return phase === 'ready' ? { ...state, phase: 'leaving' } : state;
    case 'recall':
      return { ...state, known: { [action.key]: action.result, ...known } };
  }
}
