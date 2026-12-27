import { useEffect, useLayoutEffect, useReducer, useRef, useState } from 'preact/hooks';
import { formatChange, formatMoney } from '../../game/money';
import { BLOCKED, MAX_MISSES, MISS, SHIPPED } from '../../game/rules';
import type { Action } from '../../game/shift';
import type { Puzzle } from '../../puzzles/types';
import type { SoundName } from '../../sound';
import { IN_ENGLISH, refusalIn, textsOf, useLanguage } from '../language';
import { gapAfter, sentences } from '../sentences';
import { useSettled } from '../useSettled';
import * as later from '../later';
import type { Match } from './sandbox';
import { reduceBench, startOf } from './state';
import { costOf, spokenOf } from './words';

/** What the bench asks of the page around it. */
export interface Desk {
  /** Saves a decision or a miss at once. The page goes on showing what it was until `reveal`. */
  commit(action: Action): void;
  reveal(): void;
  /** Both versions start to run. It says nothing about the result. */
  onProbe(): void;
  /** The stamp lands on the request. */
  onStamp(): void;
}

interface Props {
  puzzle: Puzzle;
  /** Inputs that already found nothing. */
  tried: readonly string[];
  desk: Desk;
}

/** From the press on Approve to the result. The same for good and bad code. */
const STAMP_MS = 520;
/** The stamp on a proof lands a moment after the page has changed. See arrival.css. */
const LANDED_MS = 180;
const SLOW_MS = 200;

const PRICE = formatMoney(-MISS);

const FAILED = { kind: 'failed' } as const;

export function Bench({ puzzle, tried, desk }: Props) {
  const language = useLanguage();
  const t = language.texts.bench;
  const [state, send] = useReducer(reduceBench, puzzle.exampleInput, startOf);
  const { input, phase, runs, finding, known } = state;
  const [pictures, dropPictures] = later.pictures.use();
  const [kit] = later.kit.use();
  const [isSlow, setSlow] = useState(false);
  const bench = useRef<HTMLElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const decision = useRef<HTMLHeadingElement>(null);
  const [isTyping, setTyping] = useState(false);
  useLayoutEffect(() => kit?.dock(bench.current!, setTyping), [kit]);

  /** What just happened, for the ear. No sound comes before the screen shows the same. */
  const cue = (name: SoundName) => kit?.sound.play(name);

  const left = MAX_MISSES - tried.length;
  // A miss moves the buttons, so a second click could land on another one. And after each run, the
  // second half of a double click that skipped the print must not decide.
  const { settled, counts } = useSettled(`${runs} ${left}`);
  const isLocked = !settled || phase !== 'ready';
  const names = puzzle.params.map(({ name }) => name);

  const latest = useRef({ tried, isHere: false });
  useLayoutEffect(() => {
    latest.current = { tried, isHere: true };
    return () => {
      latest.current.isHere = false;
    };
  });

  useEffect(() => kit?.sandbox.prepare(puzzle), [kit, puzzle]);

  // The field is gone after the last miss, and the focus would go with it.
  useLayoutEffect(() => {
    if (left === 0) decision.current?.focus({ preventScroll: true });
  }, [left]);

  useLayoutEffect(() => {
    const area = field.current;
    // Where CSS can do this, it also follows a new text size.
    if (!area || CSS.supports('field-sizing', 'content')) return;
    area.style.height = 'auto';
    area.style.height = `${area.scrollHeight + 2}px`;
  }, [input]);

  useEffect(() => {
    if (phase !== 'running') return;
    const timer = setTimeout(() => setSlow(true), SLOW_MS);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [phase]);

  // After a reload the shift knows which inputs missed, but not what they returned.
  useEffect(() => {
    for (const key of tried) {
      if (Object.hasOwn(known, key)) continue;
      kit?.sandbox.recall(puzzle, key).then((clue) => clue && send({ type: 'recall', key, clue }));
    }
    // A miss of this visit is known before it is in the list.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [kit, tried.length]);

  const run = async (event: Event) => {
    event.preventDefault();
    if (isLocked) return;
    send({ type: 'run' });
    desk.onProbe();
    cue('press');
    const found = await later.kit
      .get()
      .then(({ sandbox }) => sandbox.examine({ puzzle, input, tried: () => latest.current.tried }))
      .catch(() => FAILED);
    // Another tab has decided this request in the meantime.
    if (!latest.current.isHere) return;
    // Saved now, so that a reload during the print neither loses nor repeats it.
    if (found.kind === 'missed')
      desk.commit({ type: 'miss', puzzleId: puzzle.id, input: found.comparison.input });
    if (found.kind === 'broken')
      desk.commit({ type: 'break', puzzleId: puzzle.id, proof: found.comparison });
    send({ type: 'found', finding: found });
  };

  const show = (name: SoundName) => {
    desk.reveal();
    setTimeout(() => cue(name));
  };

  const onShown = () => {
    if (phase !== 'printing') return;
    send({ type: 'shown' });
    if (finding?.kind === 'broken') {
      // Only `kit` finds a proof, so it is there.
      const wait = kit!.isStill() ? 0 : LANDED_MS;
      return kit!.smoothly(desk.reveal, () => setTimeout(() => cue('stamp'), wait));
    }
    desk.reveal();
    if (finding?.kind === 'missed') cue('match');
  };

  // Without the lanes the result shows as text, at once.
  useLayoutEffect(() => {
    if (phase === 'printing' && !pictures) onShown();
  });

  const decide = (type: 'approve' | 'block') => (event: MouseEvent) => {
    if (isLocked || !counts(event) || kit?.isWholePress() === false) return;
    send({ type: 'decide' });
    desk.commit({ type, puzzleId: puzzle.id });
    if (type === 'block') return show('stamp');
    const isBug = puzzle.verdict === 'bug';
    // The outage shows what this input does, and has it ready while the stamp lands.
    if (isBug) kit?.sandbox.prove(puzzle, puzzle.breakingInput!).catch(() => {});
    const outcome = isBug ? 'incident' : 'shipped';
    if (kit?.isStill()) return show(outcome);
    desk.onStamp();
    cue('stamp');
    const land = () => {
      clearTimeout(timer);
      stop?.();
      show(outcome);
    };
    const timer = setTimeout(land, STAMP_MS);
    // A key or a press here ends the wait. It does nothing else, as during the print.
    const stop = pictures?.onSkip(land, { current: bench.current!.closest('main') });
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const isField = event.target === field.current;
    if (event.key !== 'Enter' || (isField && (event.shiftKey || event.isComposing))) return;
    // A held Enter would press the button again with every repeat.
    if (isField || event.repeat) event.preventDefault();
    if (isField && !event.repeat) field.current!.form!.requestSubmit();
  };

  const edit = (text: string) => send({ type: 'edit', input: text });
  const pick = (old: string) => {
    edit(old);
    field.current?.focus();
  };
  const isPrinting = phase === 'printing';
  const result = finding && 'result' in finding ? finding.result : null;
  const told = isPrinting ? null : finding;
  let match: Match | null = null;
  let note = '';
  /** Why, or what it cost. A sentence that has no translation is in English. */
  let more: ReturnType<typeof refusalIn> | null = null;
  if (told?.kind === 'refused') {
    note = t.refused;
    more = refusalIn(language, puzzle, told.reason);
  } else if (told?.kind === 'failed') {
    note = t.broken;
    more = { text: t.again, lang: language.code };
  } else if (told?.kind === 'broken') {
    note = t.differ;
  } else if (told) {
    match = told;
    note = sentences(t.match, costOf(t, told.kind, PRICE));
  }
  const spoken = match
    ? spokenOf(t, match.kind, PRICE, match.result.expected, left)
    : note || (isSlow ? t.running : '');
  const drawing = pictures?.drawingOf(puzzle.id, textsOf(language, puzzle).words);
  const classes = [
    'bench',
    result && 'ran',
    left === 0 && 'spent',
    isTyping && 'typing',
    pictures === null && 'plain',
    phase === 'running' && 'running',
  ];

  return (
    <section
      className={classes.filter(Boolean).join(' ')}
      ref={bench}
      aria-label={t.label}
      onKeyDown={onKeyDown}
    >
      {left > 0 && (
        <form onSubmit={run}>
          <div className="ask">
            <h2>
              <label htmlFor="probe">{t.ask}</label>
            </h2>
            <p id="types" {...IN_ENGLISH}>
              {puzzle.params.map(({ name, type }) => `${name}: ${type}`).join(', ')}
            </p>
          </div>
          <div className="typed">
            <div className="call" {...IN_ENGLISH}>
              <span>{puzzle.fn}(</span>
              <textarea
                id="probe"
                ref={field}
                rows={1}
                value={input}
                onInput={(event) => edit(event.currentTarget.value)}
                aria-describedby="types cost"
                autoCapitalize="off"
                autoComplete="off"
                autoCorrect="off"
                enterkeyhint="go"
                spellcheck={false}
              />
              <span>)</span>
            </div>
            <div className="drawn-input">
              {pictures && (
                <pictures.Shield onBreak={dropPictures}>
                  <pictures.InputDrawing input={input} names={names} drawing={drawing} />
                </pictures.Shield>
              )}
            </div>
          </div>
          <button
            type="submit"
            className="run"
            aria-label={t.run}
            aria-describedby="cost"
            aria-disabled={isLocked}
          >
            {t.run}
            <small id="cost">
              <span className="wide">{t.missCosts(PRICE) + gapAfter(t.missCosts(PRICE))}</span>
              <span className="narrow">{t.missCostsShort(PRICE)} </span>
              {t.triesLeft(left)}
            </small>
          </button>
        </form>
      )}
      {(left > 0 || result) && (
        <div className="copies">
          {pictures && (
            <pictures.Shield onBreak={dropPictures}>
              <pictures.Lanes
                result={result}
                drawing={drawing}
                play={isPrinting}
                skipIn={bench}
                onPrint={() => cue('print')}
                onSplit={() => cue('split')}
                onEnd={onShown}
              />
            </pictures.Shield>
          )}
        </div>
      )}
      <div className="note">
        {isSlow && <p>{t.running}</p>}
        {told && (
          <p>
            <b>{note}</b>
            {gapAfter(note)}
            {more && <span lang={more.lang}>{more.text}</span>}
          </p>
        )}
        {match && kit && <kit.Full match={match} />}
      </div>
      {kit && tried.length > 0 && (
        <kit.Clues
          tried={tried}
          known={known}
          isLocked={isLocked}
          onPick={left ? pick : undefined}
        />
      )}
      <div className="decide">
        <h2 ref={decision} tabIndex={-1} className={left > 0 ? 'sr' : undefined}>
          {left > 0 ? t.decide : t.spent}
        </h2>
        <button
          type="button"
          className="approve"
          onClick={decide('approve')}
          aria-label={t.approve}
          aria-describedby="approve-pays"
          aria-disabled={isLocked}
        >
          {t.approve} <small id="approve-pays">{t.approvePays(formatChange(SHIPPED))}</small>
        </button>
        <button
          type="button"
          onClick={decide('block')}
          aria-label={t.block}
          aria-describedby="block-costs"
          aria-disabled={isLocked}
        >
          {t.block} <small id="block-costs">{t.blockCosts(formatChange(BLOCKED))}</small>
        </button>
      </div>
      <p className="sr" role="status">
        {spoken}
        {more && <span lang={more.lang}>{gapAfter(spoken) + more.text}</span>}
      </p>
    </section>
  );
}
