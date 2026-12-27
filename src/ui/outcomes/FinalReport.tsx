import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { formatChange, formatMoney } from '../../game/money';
import { MISS, STARTING_BALANCE } from '../../game/rules';
import { shareText } from '../../game/share';
import { balance, totalChange, type Shift } from '../../game/shift';
import { IN_ENGLISH, textsOf, useLanguage } from '../language';
import type { Texts } from '../languages/types';
import { sentences } from '../sentences';
import { useFocusOnMount } from '../useFocusOnMount';
import { describeVerdict } from '../verdicts';

interface Props {
  shift: Shift;
  /** Whether practice can bring requests that this shift did not have. */
  poolIsLarger: boolean;
  onPractice(): void;
  onLeavePractice(): void;
  /** More to do after the shift, such as a button to the museum. It stands under "Copy result". */
  children?: ComponentChildren;
}

export function FinalReport(props: Props) {
  const { shift, poolIsLarger, onPractice, onLeavePractice, children } = props;
  const language = useLanguage();
  const t = language.texts.report;
  const heading = useFocusOnMount<HTMLHeadingElement>();
  const [copied, setCopied] = useState<'no' | 'yes' | 'failed'>('no');
  const total = balance(shift);
  const { title, remark } = outcome(t, total);
  const text = shareText(shift, location.origin + location.pathname);
  const [score, symbols, link] = text.split('\n');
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
        <p className="form-name">{shift.number === null ? t.practice : t.shift(shift.number)}</p>
        <h1 ref={heading} tabIndex={-1}>
          {title}
        </h1>
        <p className="lead">{remark}</p>
        <p className="change">
          <b>{formatMoney(total)}</b>{' '}
          <span>{t.overShift(formatChange(total - STARTING_BALANCE))}</span>
        </p>
        <table>
          <thead>
            <tr>
              <th scope="col">{t.request}</th>
              <th scope="col">{t.outcome}</th>
              <th scope="col">{t.money}</th>
            </tr>
          </thead>
          <tbody>
            {shift.queue.map((puzzle, index) => {
              const result = shift.results[index];
              // Only a miss that emptied the account leaves a request undecided but paid for.
              const unfinished = index === shift.results.length ? shift.tried.length * MISS : 0;
              const verdict = result && describeVerdict(language.texts, puzzle, result);
              const { title, lang } = textsOf(language, puzzle);
              return (
                <tr key={puzzle.id}>
                  <th scope="row" lang={lang}>
                    {title}
                  </th>
                  <td className={verdict?.bad ? 'bad-word' : undefined}>
                    {verdict?.stamp ?? t.notDecided}
                  </td>
                  <td>{formatChange(result ? totalChange(puzzle, result) : unfinished)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </article>
      <aside className="share">
        <h2 id="share">{t.share}</h2>
        <pre aria-labelledby="share" {...IN_ENGLISH}>
          {score}
          {'\n'}
          <b>{symbols}</b>
          {'\n'}
          {link}
        </pre>
        <button type="button" className="primary" onClick={copy}>
          {t.copy}
        </button>
        <p role="status">
          {copied === 'yes' && t.copied}
          {copied === 'failed' && t.copyFailed}
        </p>
        {children}
        <button type="button" onClick={onPractice}>
          {practising ? t.practiseAgain : t.practise}
        </button>
        {practising && (
          <button type="button" onClick={onLeavePractice}>
            {t.leavePractice}
          </button>
        )}
        <p>
          {sentences(
            poolIsLarger ? t.allRequests : t.sameRequests,
            practising ? t.noChange : t.nextShift,
          )}
        </p>
      </aside>
    </main>
  );
}

function outcome(t: Texts['report'], total: number): { title: string; remark: string } {
  if (total <= 0) return t.bankrupt;
  return total < STARTING_BALANCE ? t.survived : t.thriving;
}
