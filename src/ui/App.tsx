import { useEffect, useReducer, useState } from 'react';
import { currentDaily } from '../game/daily';
import { dailyQueue, puzzlesInEffect, shiftNumber, shuffledQueue } from '../game/queue';
import { SHIFT_LENGTH } from '../game/rules';
import { INTRO, reduce, type Action } from '../game/shift';
import { loadDaily, saveDaily } from '../game/storage';
import { puzzles } from '../puzzles';
import { FinalReport } from './FinalReport';
import { Intro } from './Intro';
import { ReviewDesk } from './ReviewDesk';

const today = () => shiftNumber(new Date());

export function App() {
  const [number, setNumber] = useState(today);
  const [daily, setDaily] = useState(() => currentDaily(INTRO, loadDaily(puzzles), number));
  // Practice has its own state, so it cannot overwrite the daily result.
  const [practice, dispatchPractice] = useReducer(reduce, INTRO);

  useEffect(() => {
    if (daily.status !== 'intro') saveDaily(daily, puzzles);
  }, [daily]);

  useEffect(() => {
    const refresh = () => {
      setNumber(today());
      setDaily((state) => currentDaily(state, loadDaily(puzzles), today()));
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

  const practising = practice.status !== 'intro';
  const shift = practising ? practice : daily;

  if (shift.status === 'intro') {
    return <Intro number={number} onStart={startDaily} />;
  }
  if (shift.status === 'finished') {
    return (
      <FinalReport
        key={practising ? 'practice' : 'daily'}
        shift={shift}
        poolIsLarger={puzzlesInEffect(puzzles, number).length > SHIFT_LENGTH}
        onPractice={startPractice}
        onLeavePractice={() => dispatchPractice({ type: 'leave' })}
      />
    );
  }
  return <ReviewDesk shift={shift} dispatch={practising ? dispatchPractice : dispatchDaily} />;
}
