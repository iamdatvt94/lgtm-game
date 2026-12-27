import { useId, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { visible } from '../../drawings';
import { compare } from '../../game/comparison';
import { textsOf, useLanguage, useTexts } from '../language';
import { inWords } from '../results';
import { storyOf, type Exhibit } from './exhibits';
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
  const { puzzle, how } = exhibit;
  const language = useLanguage();
  const { museum: t, bench } = language.texts;
  const { title, words, lang } = textsOf(language, puzzle);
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
              drawing={shown && pictures.drawingOf?.(puzzle.id, words)}
            />
          </pictures.Shield>
        )}
      </div>
      <h2 id={`${id}title`} lang={lang}>
        {title}
      </h2>
      <p>{storyOf(t, exhibit)}</p>
      <button
        type="button"
        className="link"
        id={`${id}button`}
        aria-labelledby={`${id}button ${id}title`}
        aria-disabled={status === 'running'}
        onClick={press}
      >
        {shown ? t.hide : t.show}
      </button>
      <p role="status" className={status === 'done' ? 'sr' : undefined}>
        {status === 'running' && bench.running}
        {status === 'done' && t.shown}
        {status === 'failed' && t.failedToRun}
      </p>
      {shown && <Label exhibit={exhibit} proof={shown} />}
    </li>
  );
}

/** The card under the picture. It says in words all that the lanes show. */
function Label({ exhibit: { puzzle, how }, proof }: { exhibit: Exhibit; proof: Proof }) {
  const language = useLanguage();
  const { museum, verdict: t } = language.texts;
  const { explanation, lang } = textsOf(language, puzzle);
  const { input, expected, actual, mutation } = compare(proof.result);
  const whose = proof.isOwn
    ? museum.yourInput
    : how === 'caught'
      ? museum.anInput
      : t.wouldHaveCaught;
  return (
    <dl className="label">
      <Row name={whose} code={`${puzzle.fn}(${input})`} />
      <Row name={t.oldCode} code={expected} />
      <Row name={t.newCode} code={actual} />
      {mutation && (
        <>
          <Row name={t.inputAfterOld} code={mutation.expected} />
          <Row name={t.inputAfterNew} code={mutation.actual} />
        </>
      )}
      <div className="why">
        <dt>{t.wasWrong}</dt>
        <dd lang={lang}>{explanation}</dd>
      </div>
    </dl>
  );
}

/** `code` is text from the player or the sandbox. It is shown, and nothing else. */
const Row = ({ name, code }: { name: string; code: string }) => (
  <div>
    <dt>{name}</dt>
    <dd>
      <code {...inWords(useTexts(), visible(code))} />
    </dd>
  </div>
);
