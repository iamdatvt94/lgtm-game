import type { Dispatch } from 'react';
import { formatMoney } from '../game/money';
import { balance, currentIndex, type Action, type Shift } from '../game/shift';
import { DecisionSlip } from './DecisionSlip';
import { RequestSheet } from './RequestSheet';
import { RevealSlip } from './RevealSlip';

export function ReviewDesk({ shift, dispatch }: { shift: Shift; dispatch: Dispatch<Action> }) {
  const index = currentIndex(shift);
  const puzzle = shift.queue[index]!;
  const result = shift.results[index];

  return (
    <>
      <header className="desk-bar">
        <strong>LGTM</strong>
        <span>{shift.number === null ? 'Practice' : `Shift ${shift.number}`}</span>
        <span>
          Request {index + 1} of {shift.queue.length}
        </span>
        <span className="funds">
          Company balance <b>{formatMoney(balance(shift))}</b>
        </span>
      </header>
      <main className="desk" key={puzzle.id}>
        <RequestSheet puzzle={puzzle} />
        {result ? (
          <RevealSlip shift={shift} puzzle={puzzle} result={result} dispatch={dispatch} />
        ) : (
          <DecisionSlip puzzle={puzzle} misses={shift.misses} dispatch={dispatch} />
        )}
      </main>
    </>
  );
}
