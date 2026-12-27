import { useState, type Dispatch } from 'preact/hooks';
import { currentIndex, type Action, type Shift } from '../game/shift';
import { Bench, type Desk } from './bench/Bench';
import * as later from './later';
import { PlainSlip } from './Plain';
import { RequestSheet } from './RequestSheet';

interface Props extends Omit<Desk, 'onStamp'> {
  shift: Shift;
  company: string;
  /** `undefined` while it loads, and `null` when it does not come. */
  results: typeof import('./outcomes') | null | undefined;
  dispatch: Dispatch<Action>;
}

/** One request: the sheet with the bench, and after the decision what it led to. */
export function ReviewDesk({ shift, company, results, dispatch, ...desk }: Props) {
  const puzzle = shift.queue[currentIndex(shift)]!;
  const result = shift.results[currentIndex(shift)];
  const [stamped, setStamped] = useState<string | null>(null);
  // Here, so that the proof has them from its first moment.
  const [pictures, dropPictures] = later.pictures.use();
  const [kit] = later.kit.use();

  if (result) {
    const onNext = () => dispatch({ type: 'next', puzzleId: puzzle.id });
    const told = { shift, puzzle, result, onNext };
    return (
      <main className="desk told" key={`${puzzle.id} told`}>
        {results ? (
          <results.Outcome {...told} {...{ company, kit, pictures, dropPictures }} />
        ) : (
          results === null && <PlainSlip {...told} />
        )}
      </main>
    );
  }
  return (
    <main className="desk" key={puzzle.id}>
      <RequestSheet puzzle={puzzle} isStamped={!!results && stamped === puzzle.id} />
      <Bench
        puzzle={puzzle}
        tried={shift.tried}
        desk={{ ...desk, onStamp: () => setStamped(puzzle.id) }}
      />
    </main>
  );
}
