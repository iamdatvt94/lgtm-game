import type { Dispatch } from 'react';
import { currentIndex, type Action, type Shift } from '../game/shift';
import { DecisionSlip } from './DecisionSlip';
import { RequestSheet } from './RequestSheet';
import { RevealSlip } from './RevealSlip';

export function ReviewDesk({ shift, dispatch }: { shift: Shift; dispatch: Dispatch<Action> }) {
  const index = currentIndex(shift);
  const puzzle = shift.queue[index]!;
  const result = shift.results[index];

  return (
    <main className="desk" key={puzzle.id}>
      <RequestSheet puzzle={puzzle} />
      {result ? (
        <RevealSlip shift={shift} puzzle={puzzle} result={result} dispatch={dispatch} />
      ) : (
        <DecisionSlip puzzle={puzzle} tried={shift.tried} dispatch={dispatch} />
      )}
    </main>
  );
}
