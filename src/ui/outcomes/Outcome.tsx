import { useEffect, useState } from 'preact/hooks';
import type { Comparison } from '../../game/comparison';
import { formatChange } from '../../game/money';
import { MISS } from '../../game/rules';
import { decisionChange, totalChange, type Result, type Shift } from '../../game/shift';
import type { Puzzle } from '../../puzzles/types';
import type { Proof as Proven } from '../bench/sandbox';
import { Diff } from '../Diff';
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
  const isOutage = result.decision === 'approved' && puzzle.verdict === 'bug';
  const Paper = result.decision === 'broken' ? Proof : isOutage ? Outage : Receipt;
  const skip = ({ currentTarget }: { currentTarget: Element }) =>
    currentTarget.getAnimations({ subtree: true }).forEach((animation) => animation.finish());
  return (
    <section aria-label="Verdict" onKeyDown={skip} onPointerDown={skip}>
      <Paper {...props} />
    </section>
  );
}

/** The lanes part once more, large, over what both versions did. */
function Proof(props: OutcomeProps) {
  const { puzzle, result } = props;
  const heading = useFocusOnMount<HTMLHeadingElement>();
  const { stamp, heading: title } = describeVerdict(puzzle, result);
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

const LOG = [
  ['02:14', 'You approved the change.'],
  ['02:31', 'A customer found the bug.'],
  ['02:32', 'An agent was assigned. It is the same agent.'],
];

/** The status page of the company, on the paper of things that went wrong. */
function Outage(props: OutcomeProps) {
  const { puzzle, company } = props;
  const heading = useFocusOnMount<HTMLHeadingElement>();
  const input = puzzle.breakingInput!;
  const proof = useProof(props, input);
  return (
    <article className="outage">
      <header>
        <span>{company} status</span> <span>Major outage</span>
      </header>
      <div>
        <h1 ref={heading} tabIndex={-1}>
          {puzzle.incident}
        </h1>
        <Money {...props} />
        <ol className="log">
          {LOG.map(([time, what]) => (
            <li key={time}>
              <time>{time}</time> <span>{what}</span>
            </li>
          ))}
        </ol>
        <h2>This input would have caught it</h2>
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

/** One small slip. It is pink when the decision cost more than it had to. */
function Receipt(props: OutcomeProps) {
  const { puzzle, result } = props;
  const heading = useFocusOnMount<HTMLHeadingElement>();
  const { stamp, heading: title, bad } = describeVerdict(puzzle, result);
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
          <h2>This input would have proved it</h2>
          <code>
            {puzzle.fn}({puzzle.breakingInput})
          </code>
        </>
      )}
      <Why puzzle={puzzle} />
      <NextButton {...props} />
      <Again puzzle={puzzle} />
    </article>
  );
}

function Money({ puzzle, result }: OutcomeProps) {
  const { misses } = result;
  return (
    <p className="change">
      <b>{formatChange(totalChange(puzzle, result))}</b>{' '}
      {misses > 0 && (
        <span>
          {formatChange(decisionChange(puzzle, result))} for the decision,{' '}
          {formatChange(misses * MISS)} for {misses === 1 ? '1 miss' : `${misses} misses`}
        </span>
      )}
    </p>
  );
}

const Why = ({ puzzle }: { puzzle: Puzzle }) => (
  <>
    <h2>{puzzle.verdict === 'bug' ? 'What was wrong' : 'Why it was fine'}</h2>
    <p>{puzzle.explanation}</p>
  </>
);

/** The request has left the screen, and the reason is about its code. */
const Again = ({ puzzle }: { puzzle: Puzzle }) => (
  <details>
    <summary>Read the change again</summary>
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
    kit.sandbox.prove(puzzle, input).then(
      (next) => {
        const { expected, actual } = next?.comparison ?? {};
        const isSaved = !saved || (saved.expected === expected && saved.actual === actual);
        take(isSaved ? next : null);
      },
      () => take(null),
    );
    return () => {
      isHere = false;
    };
    // The outcome of one request, from its first moment to the next one.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [kit]);
  return kit === null ? null : proof;
}
