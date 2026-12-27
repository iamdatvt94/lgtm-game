import type { Dispatch } from 'react';
import { formatChange } from '../game/money';
import { MISS } from '../game/rules';
import {
  balance,
  decisionChange,
  isLastReview,
  totalChange,
  type Action,
  type Result,
  type Shift,
} from '../game/shift';
import type { Puzzle } from '../puzzles/types';
import { ComparisonTable } from './ComparisonTable';
import { useFocusOnMount } from './useFocusOnMount';
import { useSettled } from './useSettled';
import { describeVerdict } from './verdicts';

interface Props {
  shift: Shift;
  puzzle: Puzzle;
  result: Result;
  dispatch: Dispatch<Action>;
}

export function RevealSlip({ shift, puzzle, result, dispatch }: Props) {
  const heading = useFocusOnMount<HTMLHeadingElement>();
  const { settled, counts } = useSettled(puzzle.id);
  const { stamp, heading: title, bad } = describeVerdict(puzzle, result);
  const { misses } = result;
  const incident = result.decision === 'approved' && puzzle.verdict === 'bug';
  const missedBug = result.decision !== 'broken' && puzzle.breakingInput !== undefined;

  return (
    <section className={`sheet slip ${bad ? 'pink' : 'canary'}`} aria-label="Verdict">
      <header className="form-head">
        <span>{bad ? 'Pink copy: regrets' : 'Yellow copy: shipping'}</span>
      </header>
      <p className="stamp">{stamp}</p>
      <h2 ref={heading} tabIndex={-1}>
        {title}
      </h2>
      <p className="change">
        <b>{formatChange(totalChange(puzzle, result))}</b>
        {misses > 0 && (
          <span>
            {formatChange(decisionChange(puzzle, result))} for the decision,{' '}
            {formatChange(misses * MISS)} for {misses === 1 ? '1 miss' : `${misses} misses`}
          </span>
        )}
      </p>
      {incident && (
        <div className="incident">
          <h3>{puzzle.incident}</h3>
          <p>Status: investigating. An agent has been assigned. It is the same agent.</p>
        </div>
      )}
      {result.decision === 'broken' && <ComparisonTable comparison={result.proof} />}
      {missedBug && (
        <>
          <h3>This input would have broken it</h3>
          <pre className="proof">
            {puzzle.fn}({puzzle.breakingInput})
          </pre>
        </>
      )}
      <h3>{puzzle.verdict === 'bug' ? 'What was wrong' : 'Why it was fine'}</h3>
      <p>{puzzle.explanation}</p>
      <button
        type="button"
        className="primary"
        aria-disabled={!settled}
        onClick={({ nativeEvent }) =>
          counts(nativeEvent) && dispatch({ type: 'next', puzzleId: puzzle.id })
        }
      >
        {nextLabel(shift)}
      </button>
    </section>
  );
}

function nextLabel(shift: Shift): string {
  if (balance(shift) <= 0) return 'Face the consequences';
  return isLastReview(shift) ? 'End the shift' : 'Next request';
}
