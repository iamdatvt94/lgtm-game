import { useEffect, useState } from 'preact/hooks';
import type { Comparison } from '../../game/comparison';
import { formatChange } from '../../game/money';
import { MISS } from '../../game/rules';
import { decisionChange, totalChange, type Result, type Shift } from '../../game/shift';
import type { Puzzle } from '../../puzzles/types';
import type { Proof as Proven } from '../bench/sandbox';
import { Diff } from '../Diff';
import { IN_ENGLISH, textsOf, useLanguage, useTexts } from '../language';
import { NextButton } from '../Plain';
import { useFocusOnMount } from '../useFocusOnMount';
import { describeVerdict } from '../verdicts';
import { Evidence } from './Evidence';

type Loaded<Part> = Part | null | undefined;
type Kit = typeof import('../bench/kit');

export interface OutcomeProps {
  shift: Shift;
  puzzle: Puzzle;
  result: Result;
  company: string;
  /** Without the sandbox the evidence is only text, and without the pictures too. */
  kit: Loaded<Kit>;
  pictures: Loaded<typeof import('../lanes')>;
  dropPictures(): void;
  onNext(): void;
}

/** What the decision on one request led to. A key or a press ends its movement, and nothing else. */
export function Outcome(props: OutcomeProps) {
  const { puzzle, result } = props;
  const t = useTexts();
  const isOutage = result.decision === 'approved' && puzzle.verdict === 'bug';
  const Paper = result.decision === 'broken' ? Proof : isOutage ? Outage : Receipt;
  const skip = ({ currentTarget }: { currentTarget: Element }) =>
    currentTarget.getAnimations({ subtree: true }).forEach((animation) => animation.finish());
  return (
    <section aria-label={t.verdict.label} onKeyDown={skip} onPointerDown={skip}>
      <Paper {...props} />
    </section>
  );
}

/** The lanes part once more, large, over what both versions did. */
function Proof(props: OutcomeProps) {
  const { puzzle, result } = props;
  const heading = useFocusOnMount<HTMLHeadingElement>();
  const { stamp, heading: title } = describeVerdict(useTexts(), puzzle, result);
  const saved = result.decision === 'broken' ? result.proof : undefined;
  const proof = useProof(props, saved!.input, saved);
  return (
    <div className="proof">
      <div className="hero">
        <header>
          <h1 ref={heading} tabIndex={-1}>
            {title}
          </h1>
          <p className="stamp">{stamp}</p>
        </header>
        <Evidence {...props} input={saved!.input} proof={proof} comparison={saved}>
          <Money {...props} />
          <NextButton {...props} />
        </Evidence>
      </div>
      <div className="lesson">
        <section className="sheet">
          <Why puzzle={puzzle} />
        </section>
        <Diff puzzleId={puzzle.id} />
      </div>
    </div>
  );
}

/** The status page of the company, on the paper of things that went wrong. */
function Outage(props: OutcomeProps) {
  const { puzzle, company } = props;
  const language = useLanguage();
  const { outage: t, verdict } = language.texts;
  const { incident, lang } = textsOf(language, puzzle);
  const log = [
    ['02:14', t.approved],
    ['02:31', t.found],
    ['02:32', t.assigned],
  ];
  const heading = useFocusOnMount<HTMLHeadingElement>();
  const input = puzzle.breakingInput!;
  const proof = useProof(props, input);
  return (
    <article className="outage">
      <header>
        <span>{t.status(company)}</span> <span>{t.major}</span>
      </header>
      <div>
        <h1 ref={heading} tabIndex={-1} lang={lang}>
          {incident}
        </h1>
        <Money {...props} />
        <ol className="log">
          {log.map(([time, what]) => (
            <li key={time}>
              <time>{time}</time> <span>{what}</span>
            </li>
          ))}
        </ol>
        <h2>{verdict.wouldHaveCaught}</h2>
        <div className="hero">
          <Evidence {...props} input={input} proof={proof} comparison={proof?.comparison} />
        </div>
        <Why puzzle={puzzle} />
        <Again puzzle={puzzle} />
      </div>
      <footer>
        <NextButton {...props} />
      </footer>
    </article>
  );
}

/**
 * One small slip. It is pink when the decision cost more than it had to. As on a proof, the reason
 * comes last, because it can be long and Next must be on the first screen.
 */
function Receipt(props: OutcomeProps) {
  const { puzzle, result } = props;
  const heading = useFocusOnMount<HTMLHeadingElement>();
  const t = useTexts().verdict;
  const { stamp, heading: title, bad } = describeVerdict(useTexts(), puzzle, result);
  return (
    <article className={bad ? 'receipt bad-news' : 'receipt'}>
      <h1 ref={heading} tabIndex={-1}>
        {title}
      </h1>
      <div>
        <Money {...props} />
        <p className="stamp">{stamp}</p>
      </div>
      {puzzle.verdict === 'bug' && (
        <>
          <h2>{t.wouldHaveProved}</h2>
          <code {...IN_ENGLISH}>
            {puzzle.fn}({puzzle.breakingInput})
          </code>
        </>
      )}
      <NextButton {...props} />
      <Why puzzle={puzzle} />
      <Again puzzle={puzzle} />
    </article>
  );
}

function Money({ puzzle, result }: OutcomeProps) {
  const t = useTexts().verdict;
  const { misses } = result;
  return (
    <p className="change">
      <b>{formatChange(totalChange(puzzle, result))}</b>{' '}
      {misses > 0 && (
        <span>
          {t.parts(
            formatChange(decisionChange(puzzle, result)),
            misses,
            formatChange(misses * MISS),
          )}
        </span>
      )}
    </p>
  );
}

function Why({ puzzle }: { puzzle: Puzzle }) {
  const language = useLanguage();
  const { wasWrong, wasFine } = language.texts.verdict;
  const { explanation, lang } = textsOf(language, puzzle);
  return (
    <>
      <h2>{puzzle.verdict === 'bug' ? wasWrong : wasFine}</h2>
      <p lang={lang}>{explanation}</p>
    </>
  );
}

/** The request has left the screen, and the reason is about its code. */
const Again = ({ puzzle }: { puzzle: Puzzle }) => (
  <details>
    <summary>{useTexts().verdict.readAgain}</summary>
    <Diff puzzleId={puzzle.id} />
  </details>
);

/**
 * The run that parts the lanes. The run of the player is there at once, and after a reload the
 * sandbox runs it again. `undefined` means not yet. `null` means never: the sandbox broke, or the
 * input no longer gives what the shift has saved, and what was saved is what counts.
 */
function useProof({ kit, puzzle }: OutcomeProps, input: string, saved?: Comparison) {
  const [proof, setProof] = useState<Loaded<Proven>>(() => kit?.sandbox.proofOf(puzzle, input));
  useEffect(() => {
    if (proof || !kit) return;
    let isHere = true;
    const take = (next: Loaded<Proven>) => isHere && setProof(next);
    kit.sandbox.prove(puzzle, input, saved).then(take, () => take(null));
    return () => {
      isHere = false;
    };
    // The outcome of one request, from its first moment to the next one.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [kit]);
  return kit === null ? null : proof;
}
