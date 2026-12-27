import { formatChange } from '../game/money';
import { balance, isLastReview, totalChange, type Result, type Shift } from '../game/shift';
import type { Puzzle } from '../puzzles/types';
import { useFocusOnMount } from './useFocusOnMount';
import { useSettled } from './useSettled';
import { describeVerdict } from './verdicts';

interface NextProps {
  shift: Shift;
  puzzle: Puzzle;
  onNext(): void;
}

export function NextButton({ shift, puzzle, onNext }: NextProps) {
  const { settled, counts } = useSettled(puzzle.id);
  return (
    <button
      type="button"
      className="primary"
      aria-disabled={!settled}
      onClick={({ nativeEvent }) => counts(nativeEvent) && onNext()}
    >
      {balance(shift) <= 0
        ? 'Face the consequences'
        : isLastReview(shift)
          ? 'End the shift'
          : 'Next request'}
    </button>
  );
}

/** Stands in for the slip with the result when its file is slow or does not load. */
export function PlainSlip({ result, ...next }: NextProps & { result: Result }) {
  const heading = useFocusOnMount<HTMLHeadingElement>();
  const { puzzle } = next;
  return (
    <section className="sheet slip" aria-label="Verdict">
      <h2 ref={heading} tabIndex={-1}>
        {describeVerdict(puzzle, result).heading}
      </h2>
      <p>
        <b>{formatChange(totalChange(puzzle, result))}</b> {puzzle.explanation}
      </p>
      <NextButton {...next} />
    </section>
  );
}

/** Stands in for the report. The bar shows the balance and the results. */
export function PlainReport() {
  const heading = useFocusOnMount<HTMLHeadingElement>();
  return (
    <main className="desk">
      <article className="sheet">
        <h1 ref={heading} tabIndex={-1}>
          The shift is over.
        </h1>
        <p>The report did not load. Reload the page to read it.</p>
      </article>
    </main>
  );
}
