import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { JudgeResult, Outcome as Did } from '../../engine/types';
import { compare } from '../../game/comparison';
import type { Result, Shift } from '../../game/shift';
import { puzzles } from '../../puzzles';
import { createSandbox } from '../bench/sandbox';
import { FinalReport } from './FinalReport';
import { Outcome, type OutcomeProps } from './Outcome';
import { show } from './test-support/page';

const bug = puzzles.find(({ verdict }) => verdict === 'bug')!;
const clean = puzzles.find(({ verdict }) => verdict === 'clean')!;

const did = (value: string, args = '[7]'): Did => ({ type: 'return', value, args });
const differs = (expected: Did, actual: Did) =>
  ({ kind: 'different', input: '7', expected, actual }) satisfies JudgeResult;
const parted = differs(did('"old"'), did('"new"'));
const broken = (misses = 0, result = parted): Result => ({
  decision: 'broken',
  misses,
  proof: compare(result),
});

beforeEach(() => {
  vi.stubGlobal('location', { origin: 'https://game.example', pathname: '/' });
  // Preact runs effects after the next frame.
  vi.stubGlobal('requestAnimationFrame', (run: () => void) => setTimeout(run));
  vi.stubGlobal('cancelAnimationFrame', clearTimeout);
});
afterEach(() => vi.unstubAllGlobals());

/** The page after a decision on `puzzle`. With `answer`, the sandbox can run the input again. */
function outcome(result: Result, puzzle = bug, answer?: JudgeResult) {
  const Lanes = vi.fn(() => null);
  const judge = { judge: async () => answer!, dispose: () => {} };
  const props = {
    shift: { status: 'reviewed', number: 1, queue: [puzzle, clean], results: [result], tried: [] },
    puzzle,
    result,
    company: 'Acme',
    kit: answer && { sandbox: createSandbox(judge) },
    pictures: {
      Lanes,
      Shield: ({ children }: { children: unknown }) => children,
      InputDrawing: () => null,
      drawingOf: () => undefined,
    },
    dropPictures() {},
    onNext() {},
  } as unknown as OutcomeProps;
  return { page: show(<Outcome {...props} />), Lanes };
}

test('the large amount is the whole price, and its parts stand under it', () => {
  const amount = (result: Result) => outcome(result).page.all('b')[0]!.textContent;
  expect(amount(broken(2))).toBe('+$16,000');
  expect(amount({ decision: 'blocked', misses: 1 })).toBe('−$12,000');
  const { page } = outcome(broken(2));
  expect(page.textContent).toContain('+$20,000 for the decision, −$4,000 for 2 misses');
});

test('the report counts the misses of every request', () => {
  const shift: Shift = {
    status: 'finished',
    number: 1,
    queue: [bug, clean],
    results: [broken(2), { decision: 'approved', misses: 1 }],
    tried: [],
  };
  const nothing = () => {};
  const page = show(
    <FinalReport shift={shift} poolIsLarger onPractice={nothing} onLeavePractice={nothing} />,
  );
  expect(page.all('td').map(({ textContent }) => textContent)).toEqual([
    'Broken',
    '+$16,000',
    'Shipped',
    '+$3,000',
  ]);
});

test('a proof says what the old and the new code did, each in its own row', () => {
  const { page } = outcome(broken(0, differs(did('"old"', '[1]'), did('"new"', '[2]'))));
  expect(page.under('Input')).toBe(`${bug.fn}(7)`);
  expect(page.under('Old code')).toBe('"old"');
  expect(page.under('New code')).toBe('"new"');
  expect(page.under('Input after the old code')).toBe('1');
  expect(page.under('Input after the new code')).toBe('2');
});

test('a blocked bug names the input that would have proved it', () => {
  const { page } = outcome({ decision: 'blocked', misses: 0 });
  expect(page.textContent).toContain('This input would have proved it');
  expect(page.all('code').map(({ textContent }) => textContent)).toContain(
    `${bug.fn}(${bug.breakingInput})`,
  );
  const fine = outcome({ decision: 'blocked', misses: 0 }, clean).page;
  expect(fine.textContent).not.toContain('would have proved it');
});

test('after a reload the lanes part only as the saved proof says', async () => {
  const drawn = ({ Lanes }: ReturnType<typeof outcome>) =>
    (Lanes.mock.calls as unknown as [{ result: unknown }][]).map(([{ result }]) => result);

  const same = outcome(broken(), bug, parted);
  await vi.waitFor(() => expect(drawn(same).at(-1)).toEqual(parted));

  const other = outcome(broken(), bug, differs(did('"old"'), did('"newer"')));
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(drawn(other)).toEqual([null]);
  expect(other.page.under('New code')).toBe('"new"');
});

test.each(['keydown', 'pointerdown'])('a %s on the result ends its movement', (press) => {
  const { page } = outcome({ decision: 'approved', misses: 0 }, clean);
  const [section] = page.all('section');
  const finish = vi.fn();
  page.all('p').find(({ textContent }) => textContent === 'Shipped')!.animations = [{ finish }];
  const listener = Object.entries(section!.listeners).find(
    ([type]) => type.toLowerCase() === press,
  )!;
  listener[1].call(section, { type: listener[0], currentTarget: section });
  expect(finish).toHaveBeenCalledOnce();
});

test('focus goes to the heading, and does not move the page', () => {
  const { page } = outcome({ decision: 'approved', misses: 0 });
  expect(page.all('h1')[0]!.focus).toHaveBeenCalledWith({ preventScroll: true });
});
