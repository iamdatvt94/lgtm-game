import { useEffect, useLayoutEffect, useReducer, useRef, useState } from 'preact/hooks';
import { currentDaily } from '../game/daily';
import { loadLog, openLog } from '../game/logStorage';
import { cleanName, isBlank, loadName, saveName } from '../game/name';
import { dailyQueue, puzzlesInEffect, shiftNumber, shuffledQueue } from '../game/queue';
import { MAX_MISSES, SHIFT_LENGTH } from '../game/rules';
import { currentIndex, INTRO, reduce, type Action, type GameState } from '../game/shift';
import { loadDaily, saveDaily } from '../game/storage';
import { puzzles } from '../puzzles';
import { companyName } from '../world/name';
import { Intro } from './Intro';
import { LANGUAGES, loadChoice, preferred, Spoken, useChoice, type Language } from './language';
import { kit, outcomes, pictures } from './later';
import { MuseumRoom } from './MuseumRoom';
import { PlainReport } from './Plain';
import { ReviewDesk } from './ReviewDesk';
import { Bar } from './shell/Bar';
import { LanguageSwitch } from './shell/LanguageSwitch';
import type { Screen } from './shell/facts';
import { WorldSlot } from './shell/WorldSlot';

const today = () => shiftNumber(new Date());

export function App({ firstLanguage }: { firstLanguage: Language }) {
  const choice = useChoice(firstLanguage);
  const t = choice.language.texts.page;
  const [number, setNumber] = useState(today);
  const [daily, setDaily] = useState(() => currentDaily(INTRO, loadDaily(puzzles), number));
  // Read after the daily shift, which adds its decisions to the log.
  const [log, setLog] = useState(() => openLog());
  const [chosenName, setChosenName] = useState(() => loadName());
  // Practice has its own state, so it cannot overwrite the daily result.
  const [practice, dispatchPractice] = useReducer(reduce, INTRO);

  // Before the page shows it: `useEffect` waits for a frame, and a reload can come sooner.
  useLayoutEffect(() => {
    if (daily.status !== 'intro') saveDaily(daily, puzzles, today());
    // The save can bring back a shift that waited for the clock. Only a shift that is ahead of this
    // one replaces it, so this ends, and a report stays when midnight has passed.
    setDaily((state) => {
      const next = currentDaily(state, loadDaily(puzzles), today());
      return next.status === 'intro' ? state : next;
    });
    setLog((known) => loadLog() ?? known);
  }, [daily]);

  useEffect(() => {
    const refresh = () => {
      setNumber(today());
      const mine = latest.current.daily;
      if (mine.status !== 'intro') saveDaily(mine, puzzles, today());
      setDaily((state) => currentDaily(state, loadDaily(puzzles), today()));
      setLog((known) => loadLog() ?? known);
      setChosenName(loadName());
    };
    addEventListener('storage', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      removeEventListener('storage', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  // Not every tab hears a storage event, so an action first catches up with what others saved.
  const dispatchDaily = (action: Action) =>
    setDaily((state) => reduce(currentDaily(state, loadDaily(puzzles), today()), action));

  const startDaily = () =>
    dispatchDaily({ type: 'start', number: today(), queue: dailyQueue(puzzles, today()) });

  const startPractice = () => {
    dispatchPractice({ type: 'leave' });
    dispatchPractice({
      type: 'start',
      number: null,
      queue: shuffledQueue(puzzles, Math.random, today()),
    });
  };

  const [probes, setProbes] = useState(0);
  // The first screen is complete without them, and the first run is better with them.
  useEffect(() => void pictures.get().catch(() => {}), []);
  const [results] = outcomes.use();
  const [tools] = kit.use();

  // A decision is saved at once, but the page must not tell it before the lanes or the stamp do. Until
  // then every part of the page shows how things were.
  const now = { daily, practice, log };
  const [held, setHeld] = useState<typeof now | null>(null);
  const latest = useRef(now);
  useLayoutEffect(() => {
    latest.current = now;
  });
  const shown = held ?? now;

  const practising = shown.practice.status !== 'intro';
  const shift = practising ? shown.practice : shown.daily;
  const dispatch = practising ? dispatchPractice : dispatchDaily;

  // Practice can be on the screen while another tab plays the daily shift, so both must allow it.
  const canVisit = !isUnderway(shift) && !isUnderway(shown.daily);
  const [isVisiting, setVisiting] = useState(false);
  const wasOnButton = document.activeElement?.id === 'visit';
  // Another tab can start the shift. The museum tells which requests had a bug, so it closes then. Its
  // button goes too, and must not take the focus with it.
  useLayoutEffect(() => {
    if (canVisit) return;
    setVisiting(false);
    if (wasOnButton) document.querySelector('h1')?.focus();
  }, [canVisit]);
  const wasVisiting = useRef(false);

  const screen = isVisiting && canVisit ? 'museum' : screenOf(shift);
  const request = shift.status === 'intro' ? 0 : currentIndex(shift);
  // Every new screen starts at the top, where the company shows what a decision did. In the same frame
  // as the focus, which scrolls too.
  useLayoutEffect(() => {
    if (screen !== 'intro') scrollTo(0, 0);
    // Whoever leaves the museum is back at the button that opened it.
    if (wasVisiting.current) document.getElementById('visit')?.focus();
    wasVisiting.current = screen === 'museum';
  }, [screen, request]);

  const visitButton = canVisit && (
    <button type="button" id="visit" className="visit" onClick={() => setVisiting(true)}>
      {t.museum}
    </button>
  );

  // Only until there is a choice, which may also be English.
  const offer =
    choice.language.code === 'en' && !loadChoice()
      ? preferred(navigator.languages, LANGUAGES)
      : null;
  const takeOffer = () => {
    // The button goes when the language comes, and the list says what was chosen.
    document.querySelector<HTMLElement>('.bar select')?.focus();
    choice.choose(offer!.code);
  };

  const company = chosenName ?? companyName(log.seed);

  const rename = (name: string) => {
    const clean = cleanName(name);
    if (clean === null && !isBlank(name)) return;
    // When storage refuses, the name lasts until the page closes.
    saveName(clean);
    setChosenName(clean);
  };

  return (
    <Spoken.Provider value={choice.language}>
      {shift.status === 'reviewing' && shift.tried.length < MAX_MISSES && (
        <a className="sr" href="#probe">
          {t.skip}
        </a>
      )}
      <Bar company={company} tonight={number} shift={shift.status === 'intro' ? null : shift}>
        <LanguageSwitch {...choice} />
        {tools && <tools.SoundSwitch isOver={shift.status === 'finished'} />}
      </Bar>
      <WorldSlot
        screen={screen}
        name={company}
        log={shown.log}
        shift={shift}
        daily={shown.daily}
        probes={probes}
      />
      {screen === 'museum' ? (
        <MuseumRoom
          log={shown.log}
          daily={shown.daily}
          leaveLabel={shift.status === 'intro' ? t.toStart : t.toReport}
          onLeave={() => setVisiting(false)}
          onStart={shift.status === 'intro' ? startDaily : undefined}
        />
      ) : shift.status === 'intro' ? (
        <Intro company={company} onRename={rename} onStart={startDaily}>
          {visitButton}
          {offer && (
            <button type="button" className="visit" lang={offer.code} onClick={takeOffer}>
              {offer.offer}
            </button>
          )}
        </Intro>
      ) : shift.status !== 'finished' ? (
        <ReviewDesk
          shift={shift}
          company={company}
          results={results}
          dispatch={dispatch}
          commit={(action) => {
            setHeld(latest.current);
            dispatch(action);
          }}
          reveal={() => setHeld(null)}
          onProbe={() => setProbes((count) => count + 1)}
        />
      ) : results ? (
        <results.FinalReport
          key={practising ? 'practice' : 'daily'}
          shift={shift}
          poolIsLarger={puzzlesInEffect(puzzles, number).length > SHIFT_LENGTH}
          onPractice={startPractice}
          onLeavePractice={() => dispatchPractice({ type: 'leave' })}
        >
          {visitButton}
        </results.FinalReport>
      ) : (
        results === null && <PlainReport />
      )}
      {shift.status !== 'intro' && (
        <footer className="foot">
          <LanguageSwitch {...choice} />
        </footer>
      )}
    </Spoken.Provider>
  );
}

const isUnderway = ({ status }: GameState) => status !== 'intro' && status !== 'finished';

function screenOf(state: GameState): Screen {
  if (state.status === 'intro') return 'intro';
  if (state.status === 'finished') return 'end';
  if (state.status === 'reviewing') return 'review';
  const index = currentIndex(state);
  const { decision } = state.results[index]!;
  if (decision === 'broken') return 'proof';
  const outage = decision === 'approved' && state.queue[index]!.verdict === 'bug';
  return outage ? 'outage' : 'receipt';
}
