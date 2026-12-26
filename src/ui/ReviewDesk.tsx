import { useState, type Dispatch } from 'react';
import { currentIndex, type Action, type Shift } from '../game/shift';
import { Bench, type Desk } from './bench/Bench';
import { RequestSheet } from './RequestSheet';
import { RevealSlip } from './RevealSlip';

interface Props extends Omit<Desk, 'onStamp'> {
  shift: Shift;
  dispatch: Dispatch<Action>;
}

export function ReviewDesk({ shift, dispatch, ...desk }: Props) {
  const index = currentIndex(shift);
  const puzzle = shift.queue[index]!;
  const result = shift.results[index];
  const [stamped, setStamped] = useState<string | null>(null);

  return (
    <main className="desk" key={puzzle.id}>
      <RequestSheet puzzle={puzzle} isStamped={!result && stamped === puzzle.id} />
      {result ? (
        <RevealSlip shift={shift} puzzle={puzzle} result={result} dispatch={dispatch} />
      ) : (
        <Bench
          puzzle={puzzle}
          tried={shift.tried}
          desk={{ ...desk, onStamp: () => setStamped(puzzle.id) }}
        />
      )}
    </main>
  );
}
