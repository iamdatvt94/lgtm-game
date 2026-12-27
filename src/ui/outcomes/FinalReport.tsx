import { useState } from 'preact/hooks';
import { formatChange, formatMoney } from '../../game/money';
import { MISS, STARTING_BALANCE } from '../../game/rules';
import { shareText } from '../../game/share';
import { balance, totalChange, type Shift } from '../../game/shift';
import { useFocusOnMount } from '../useFocusOnMount';
import { describeVerdict } from '../verdicts';

interface Props {
  shift: Shift;
  /** Whether practice can bring requests that this shift did not have. */
  poolIsLarger: boolean;
  onPractice(): void;
  onLeavePractice(): void;
  onMuseum(): void;
}

export function FinalReport({ shift, poolIsLarger, onPractice, onLeavePractice, onMuseum }: Props) {
  const heading = useFocusOnMount<HTMLHeadingElement>();
  const [copied, setCopied] = useState<'no' | 'yes' | 'failed'>('no');
  const total = balance(shift);
  const { title, remark } = outcome(total);
  const text = shareText(shift, location.origin + location.pathname);
  const practising = shift.number === null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied('yes');
    } catch {
      setCopied('failed');
    }
  };

  return (
    <main className="report">
      <article className="sheet">
        <header className="form-head">
          <strong>LGTM</strong>
          <span>{practising ? 'Practice shift report' : `Shift ${shift.number} report`}</span>
        </header>
        <h1 ref={heading} tabIndex={-1}>
          {title}
        </h1>
        <p className="lead">{remark}</p>
        <p className="change">
          <b>{formatMoney(total)}</b>
          <span>{formatChange(total - STARTING_BALANCE)} over the shift</span>
        </p>
        <h2>What you decided</h2>
        <ul className="recap">
          {shift.queue.map((puzzle, index) => {
            const result = shift.results[index];
            // Only a miss that emptied the account leaves a request undecided but paid for.
            const unfinished = index === shift.results.length ? shift.tried.length * MISS : 0;
            const verdict = result && describeVerdict(puzzle, result);
            return (
              <li key={puzzle.id}>
                <span>{puzzle.title}</span>
                <b className={verdict?.bad ? 'bad' : undefined}>
                  {verdict?.stamp ?? 'Not decided'}
                </b>
                <b>{formatChange(result ? totalChange(puzzle, result) : unfinished)}</b>
              </li>
            );
          })}
        </ul>
        <div className="share">
          <pre aria-label="Result to share">{text}</pre>
          <div>
            <button type="button" className="primary" onClick={copy}>
              Copy result
            </button>
            <p role="status">
              {copied === 'yes' && 'Copied. No spoilers in it.'}
              {copied === 'failed' && 'The browser refused. Select the text and copy it yourself.'}
            </p>
          </div>
        </div>
        <div className="after">
          <button type="button" onClick={onPractice}>
            {practising ? 'Practice again' : 'Practice in random order'}
          </button>
          {practising && (
            <button type="button" onClick={onLeavePractice}>
              Back to today’s result
            </button>
          )}
          <button type="button" id="visit" onClick={onMuseum}>
            Visit your bug museum
          </button>
          <p>
            {poolIsLarger
              ? 'Practice draws from every request on file.'
              : 'Practice is these same requests in another order. There are no others on file yet.'}{' '}
            {practising
              ? 'It does not change today’s result.'
              : 'The next shift starts at midnight UTC. You are on it. There is nobody else.'}
          </p>
        </div>
      </article>
    </main>
  );
}

function outcome(total: number): { title: string; remark: string } {
  if (total <= 0) {
    return {
      title: 'The company is out of money.',
      remark: 'The agents have been let go. They are writing a pull request about it.',
    };
  }
  if (total < STARTING_BALANCE) {
    return {
      title: 'The company survived the night, barely.',
      remark: 'It would have more money if you had stayed home. Management has noticed.',
    };
  }
  return {
    title: 'The company is better off with you.',
    remark: 'Management is surprised, and has asked an agent to find out what you do.',
  };
}
