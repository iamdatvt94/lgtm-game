import type { ComponentChildren } from 'preact';
import { formatMoney } from '../../game/money';
import { balance, currentIndex, type Shift } from '../../game/shift';
import { useTexts } from '../language';
import { describeVerdict } from '../verdicts';

interface Props {
  company: string;
  /** Number of tonight's shift. */
  tonight: number;
  /** `null` before the shift starts. */
  shift: Shift | null;
  /** The switches for the language and the sound go here. */
  children?: ComponentChildren;
}

/** Shapes first, colours second: outlined, raised with a pointer, ticked, and torn with a cross. */
const SLIPS = {
  waiting: ['M1 4h12v15H1z'],
  now: ['M0 0h14v16H9.5L7 20l-2.5-4H0z', 'M3 5h8M3 8.5h8M3 12h5'],
  good: ['M0 3h14v17H0z', 'M3 11.5l3 3 5-6'],
  bad: ['M0 3h14v14l-2.3 3-2.4-3L7 20l-2.3-3-2.4 3L0 17z', 'M4 7l6 6M10 7l-6 6'],
};

export function Bar({ company, tonight, shift, children }: Props) {
  const texts = useTexts();
  const t = texts.bar;
  const at = shift && (shift.status === 'finished' ? -1 : currentIndex(shift));
  const slips = shift?.queue.map((puzzle, index) => {
    const result = shift.results[index];
    if (result) return describeVerdict(texts, puzzle, result).bad ? 'bad' : 'good';
    return index === at ? 'now' : 'waiting';
  });
  const bad = slips?.filter((slip) => slip === 'bad').length;

  return (
    <header className="bar">
      <strong>LGTM</strong>
      <span className="company">{company}</span>
      {shift ? (
        <>
          <span className={shift.number === null ? 'practice' : 'sr'}>
            {shift.number === null ? t.practice : t.shift(shift.number)}
          </span>
          <span className="slips">
            {at !== -1 && <span className="sr">{t.request(at! + 1, shift.queue.length)}</span>}
            <span className="sr">{t.results(shift.results.length - bad!, bad!)}</span>
            {slips!.map((slip, index) => (
              <svg key={index} className={slip} viewBox="0 0 14 20" aria-hidden="true">
                {SLIPS[slip].map((path) => (
                  <path key={path} d={path} />
                ))}
              </svg>
            ))}
          </span>
          <span className="funds">
            <span>{t.balance}</span> <b>{formatMoney(balance(shift))}</b>
          </span>
        </>
      ) : (
        <span className="sr">{t.tonight(tonight)}</span>
      )}
      {children}
    </header>
  );
}
