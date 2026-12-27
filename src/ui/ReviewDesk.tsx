import { useState, type Dispatch } from 'preact/hooks';
import { currentIndex, type Action, type Shift } from '../game/shift';
import { Bench, type Desk } from './bench/Bench';
import { PlainSlip } from './Plain';
import { RequestSheet } from './RequestSheet';

interface Props extends Omit<Desk, 'onStamp'> {
  shift: Shift;
  /** `undefined` while it loads, and `null` when it does not come. */
  results: typeof import('./outcomes') | null | undefined;
  dispatch: Dispatch<Action>;
}

export function ReviewDesk({ shift, results, dispatch, ...desk }: Props) {
  const index = currentIndex(shift);
  const puzzle = shift.queue[index]!;
  const result = shift.results[index];
  const [stamped, setStamped] = useState<string | null>(null);

  return (
    <main className="desk" key={puzzle.id}>
      <RequestSheet puzzle={puzzle} isStamped={!!results && !result && stamped === puzzle.id} />
      {!result ? (
        <Bench
          puzzle={puzzle}
          tried={shift.tried}
          desk={{ ...desk, onStamp: () => setStamped(puzzle.id) }}
        />
      ) : results ? (
        <results.RevealSlip shift={shift} puzzle={puzzle} result={result} dispatch={dispatch} />
      ) : (
        results === null && (
          <PlainSlip
            shift={shift}
            puzzle={puzzle}
            result={result}
            onNext={() => dispatch({ type: 'next', puzzleId: puzzle.id })}
          />
        )
      )}
    </main>
  );
}
