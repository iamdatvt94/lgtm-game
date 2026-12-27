import { useId, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { visible } from '../../drawings';
import { compare } from '../../game/comparison';
import type { Exhibit } from './exhibits';
import type { Proof } from './lab';
import type { Pictures } from './Museum';

interface Props {
  exhibit: Exhibit;
  /** `undefined` until the sandbox has answered. */
  proof: Proof | undefined;
  pictures: Pictures | null | undefined;
  prove(): Promise<unknown>;
  /** The exhibit goes away while the focus is in it, so the focus needs another place. */
  onFocusLost(): void;
}

/**
 * One exhibit. Puzzles return, and a screen can be shared, so the input and what it did are not in
 * the page in any form until the player asks for them.
 */
export function Bug({ exhibit, proof, pictures, prove, onFocusLost }: Props) {
  const { puzzle, how, story } = exhibit;
  const id = useId();
  const [isOpen, setOpen] = useState(false);
  const [status, setStatus] = useState<'' | 'running' | 'done' | 'failed'>('');
  const shown = isOpen ? proof : undefined;

  const card = useRef<HTMLLIElement>(null);
  // This runs just before the card leaves the page. It can go during the check in the background.
  useLayoutEffect(
    () => () => {
      if (card.current?.contains(document.activeElement)) onFocusLost();
    },
    // oxlint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const press = async () => {
    if (status === 'running') return;
    if (proof) {
      setOpen(!isOpen);
      setStatus('');
      return;
    }
    setStatus('running');
    try {
      await prove();
      setOpen(true);
      setStatus('done');
    } catch {
      setStatus('failed');
    }
  };

  return (
    <li className="exhibit" ref={card}>
      <div className={`frame ${how}`} aria-hidden="true">
        {pictures && (
          // The label says the same in words.
          <pictures.Shield onBreak={() => {}}>
            <pictures.Lanes
              result={shown?.result ?? null}
              drawing={shown && pictures.drawingOf?.(puzzle.id)}
            />
          </pictures.Shield>
        )}
      </div>
      <h2 id={`${id}title`}>{puzzle.title}</h2>
      <p>{story}</p>
      <button
        type="button"
        className="link"
        id={`${id}button`}
        aria-labelledby={`${id}button ${id}title`}
        aria-disabled={status === 'running'}
        onClick={press}
      >
        {shown ? 'Hide how it broke' : 'Show how it broke'}
      </button>
      <p role="status" className={status === 'done' ? 'sr' : undefined}>
        {status === 'running' && 'Running both versions…'}
        {status === 'done' && 'The input and what it did follow the button.'}
        {status === 'failed' && 'The sandbox broke, not the code. Try again.'}
      </p>
      {shown && <Label exhibit={exhibit} proof={shown} />}
    </li>
  );
}

/** The card under the picture. It says in words all that the lanes show. */
function Label({ exhibit: { puzzle, how }, proof }: { exhibit: Exhibit; proof: Proof }) {
  const { input, expected, actual, mutation } = compare(proof.result);
  const whose = proof.isOwn
    ? 'Your input'
    : how === 'caught'
      ? 'An input that shows it'
      : 'This input would have caught it';
  return (
    <dl className="label">
      <Row name={whose} code={`${puzzle.fn}(${input})`} />
      <Row name="Old code" code={expected} />
      <Row name="New code" code={actual} />
      {mutation && (
        <>
          <Row name="Input after the old code" code={mutation.expected} />
          <Row name="Input after the new code" code={mutation.actual} />
        </>
      )}
      <div className="why">
        <dt>What was wrong</dt>
        <dd>{puzzle.explanation}</dd>
      </div>
    </dl>
  );
}

/** `code` is text from the player or the sandbox. It is shown, and nothing else. */
const Row = ({ name, code }: { name: string; code: string }) => (
  <div>
    <dt>{name}</dt>
    <dd>
      <code>{visible(code)}</code>
    </dd>
  </div>
);
