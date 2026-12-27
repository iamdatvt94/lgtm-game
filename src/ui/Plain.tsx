import { formatChange } from '../game/money';
import { balance, isLastReview, totalChange, type Result, type Shift } from '../game/shift';
import type { Puzzle } from '../puzzles/types';
import { useLanguage, textsOf, useTexts } from './language';
import { useFocusOnMount } from './useFocusOnMount';
import { useSettled } from './useSettled';
import { describeVerdict } from './verdicts';

interface NextProps {
  shift: Shift;
  puzzle: Puzzle;
  onNext(): void;
}

export function NextButton({ shift, puzzle, onNext }: NextProps) {
  const t = useTexts().verdict;
  const { settled, counts } = useSettled(puzzle.id);
  return (
    <button
      type="button"
      className="primary"
      aria-disabled={!settled}
      onClick={(event) => counts(event) && onNext()}
    >
      {balance(shift) <= 0 ? t.bankrupt : isLastReview(shift) ? t.end : t.next}
    </button>
  );
}

/** Stands in for the slip with the result when its file is slow or does not load. */
export function PlainSlip({ result, ...next }: NextProps & { result: Result }) {
  const heading = useFocusOnMount<HTMLHeadingElement>();
  const { puzzle } = next;
  const language = useLanguage();
  const t = language.texts;
  const { explanation, lang } = textsOf(language, puzzle);
  return (
    <section className="sheet slip" aria-label={t.verdict.label}>
      <h1 ref={heading} tabIndex={-1}>
        {describeVerdict(t, puzzle, result).heading}
      </h1>
      <p>
        <b>{formatChange(totalChange(puzzle, result))}</b> <span lang={lang}>{explanation}</span>
      </p>
      <NextButton {...next} />
    </section>
  );
}

/** Stands in for the report. The bar shows the balance and the results. */
export function PlainReport() {
  const t = useTexts().report;
  const heading = useFocusOnMount<HTMLHeadingElement>();
  return (
    <main className="desk">
      <article className="sheet">
        <h1 ref={heading} tabIndex={-1}>
          {t.over}
        </h1>
        <p>{t.reload}</p>
      </article>
    </main>
  );
}
