import { useEffect, useReducer, useState } from 'react';
import { dailyQueue, shiftNumber, shuffledQueue } from '../game/queue';
import { INTRO, reduce } from '../game/shift';
import { loadDaily, saveDaily } from '../game/storage';
import { puzzles } from '../puzzles';
import { FinalReport } from './FinalReport';
import { Intro } from './Intro';
import { ReviewDesk } from './ReviewDesk';

export function App() {
  const [today] = useState(() => shiftNumber(new Date()));
  const [daily, dispatchDaily] = useReducer(reduce, today, (number) => loadDaily(puzzles, number));
  // Practice has its own state, so it cannot overwrite the daily result.
  const [practice, dispatchPractice] = useReducer(reduce, INTRO);

  useEffect(() => {
    if (daily.status !== 'intro') saveDaily(daily);
  }, [daily]);

  const startPractice = () => {
    dispatchPractice({ type: 'leave' });
    dispatchPractice({ type: 'start', number: null, queue: shuffledQueue(puzzles, Math.random) });
  };

  const practising = practice.status !== 'intro';
  const shift = practising ? practice : daily;

  if (shift.status === 'intro') {
    return (
      <Intro
        number={today}
        onStart={() =>
          dispatchDaily({ type: 'start', number: today, queue: dailyQueue(puzzles, today) })
        }
      />
    );
  }
  if (shift.status === 'finished') {
    return (
      <FinalReport
        key={practising ? 'practice' : 'daily'}
        shift={shift}
        onPractice={startPractice}
        onLeavePractice={() => dispatchPractice({ type: 'leave' })}
      />
    );
  }
  return <ReviewDesk shift={shift} dispatch={practising ? dispatchPractice : dispatchDaily} />;
}
