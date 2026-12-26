import type { Dispatch } from 'react';
import { formatChange, formatMoney } from '../game/money';
import { balance, currentIndex, lastChange, type Action, type Shift } from '../game/shift';
import { DecisionSlip } from './DecisionSlip';
import { RequestSheet } from './RequestSheet';
import { RevealSlip } from './RevealSlip';

export function ReviewDesk({ shift, dispatch }: { shift: Shift; dispatch: Dispatch<Action> }) {
  const index = currentIndex(shift);
  const puzzle = shift.queue[index]!;
  const result = shift.results[index];
  const change = lastChange(shift);

  return (
    <>
      <header className="desk-bar">
        <strong>LGTM</strong>
        <span className="shift-name">
          {shift.number === null ? 'Practice' : `Shift ${shift.number}`}
        </span>
        <span>
          Request {index + 1} of {shift.queue.length}
        </span>
        <span className="funds">
          Balance <b>{formatMoney(balance(shift))}</b>
          {change !== null && (
            // The key restarts the animation when the same amount changes hands again.
            <span key={`${index} ${shift.tried.length}`} className={change < 0 ? 'loss' : 'gain'}>
              {formatChange(change)}
            </span>
          )}
        </span>
      </header>
      <main className="desk" key={puzzle.id}>
        <RequestSheet puzzle={puzzle} />
        {result ? (
          <RevealSlip shift={shift} puzzle={puzzle} result={result} dispatch={dispatch} />
        ) : (
          <DecisionSlip puzzle={puzzle} tried={shift.tried} dispatch={dispatch} />
        )}
      </main>
    </>
  );
}
