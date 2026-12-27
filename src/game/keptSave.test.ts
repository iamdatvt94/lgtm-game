import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { currentDaily, isAhead, isFromFuture } from './daily';
import { bug, clean } from './fixtures';
import { entriesOf } from './log';
import { loadLog } from './logStorage';
import { INTRO, reduce, type Action, type GameState, type Shift } from './shift';
import { KEPT_KEY, loadDaily, saveDaily } from './storage';

const KEY = 'lgtm.daily';
const puzzles = [bug('b'), clean('a'), clean('c')];

const approve = (puzzleId: string): Action => ({ type: 'approve', puzzleId });
const block = (puzzleId: string): Action => ({ type: 'block', puzzleId });
const next = (puzzleId: string): Action => ({ type: 'next', puzzleId });
const miss = (puzzleId: string): Action => ({ type: 'miss', puzzleId, input: '1' });
/** A whole shift, action by action. */
const script = [
  miss('b'),
  block('b'),
  next('b'),
  approve('a'),
  next('a'),
  miss('c'),
  approve('c'),
  next('c'),
];
/** Shift `number` after the first `steps` actions of the script. */
const at = (number: number, steps: number) =>
  script
    .slice(0, steps)
    .reduce(reduce, reduce(INTRO, { type: 'start', number, queue: puzzles })) as Shift;
/** Two requests decided, and one miss on the third. */
const half = (number: number) => at(number, 6);
const report = (number: number) => at(number, script.length);

/** One browser. `writes` lists the keys that were written, and removed ones with a minus sign. */
function browser(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  const writes: string[] = [];
  const storage = () => ({
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      writes.push(key);
      values.set(key, value);
    },
    removeItem: (key: string) => {
      writes.push(`-${key}`);
      values.delete(key);
    },
  });
  return { storage, values, writes, dailyWrites: () => writes.filter((key) => key !== 'lgtm.log') };
}
type GetStorage = ReturnType<typeof browser>['storage'];

/** The text that `saveDaily` writes for `shift`. */
function textOf(shift: Shift): string {
  const { storage, values } = browser();
  saveDaily(shift, puzzles, storage);
  return values.get(KEY)!;
}
const kept = (storage: GetStorage) => storage().getItem(KEPT_KEY);
const logged = (storage: Parameters<typeof loadLog>[0], number: number) =>
  (loadLog(storage)?.entries ?? []).filter((entry) => entry.shift === number);

/** A tab that does what `App.tsx` does, with the day passed to `saveDaily`. */
function page(storage: GetStorage, clock: { today: number }) {
  let state: GameState = INTRO;
  const save = () => {
    if (state.status !== 'intro') saveDaily(state, puzzles, storage, clock.today);
  };
  const set = (to: GameState) => {
    if (to === state) return;
    state = to;
    save();
  };
  const current = () => currentDaily(state, loadDaily(puzzles, storage), clock.today);
  return {
    state: () => state,
    reload: () => {
      state = currentDaily(INTRO, loadDaily(puzzles, storage), clock.today);
      save();
    },
    refresh: () => set(current()),
    act: (...actions: Action[]) => actions.forEach((action) => set(reduce(current(), action))),
    start: () => set(reduce(current(), { type: 'start', number: clock.today, queue: puzzles })),
  };
}

describe('a clock that is wrong in the past', () => {
  it.each(['a reload', 'the next action'])(
    'does not cost the real shift: it is back after %s',
    (way) => {
      const { storage, values } = browser();
      const clock = { today: 20 };
      const tab = page(storage, clock);
      tab.start();
      tab.act(...script.slice(0, 6));
      expect(tab.state()).toEqual(half(20));
      const text = values.get(KEY);

      clock.today = 15;
      tab.refresh();
      expect(tab.state()).toBe(INTRO);
      expect(values.get(KEY)).toBe(text);
      expect(kept(storage)).toBeNull();
      tab.start();
      tab.act(approve('b'));
      expect(loadDaily(puzzles, storage)).toMatchObject({ number: 15, status: 'reviewed' });
      expect(kept(storage)).toBe(text);

      clock.today = 20;
      tab.refresh();
      expect(tab.state()).toMatchObject({ number: 15 });
      if (way === 'a reload') tab.reload();
      else tab.act(next('b'));
      expect(values.get(KEY)).toBe(text);
      expect(kept(storage)).toBeNull();
      tab.refresh();
      expect(tab.state()).toEqual(half(20));

      tab.act(approve('c'), next('c'));
      expect(tab.state()).toEqual(report(20));
      expect(logged(storage, 20)).toEqual(entriesOf(report(20)));
      expect(logged(storage, 15)).toMatchObject([{ id: 'b', outcome: 'shipped-bug' }]);
    },
  );

  it('gives the shift back on the day before its number too, like a save of that number', () => {
    const { storage } = browser({ [KEY]: textOf(half(20)) });
    saveDaily(at(15, 1), puzzles, storage, 15);
    saveDaily(at(15, 2), puzzles, storage, 18);
    expect(kept(storage)).toBe(textOf(half(20)));
    saveDaily(at(15, 3), puzzles, storage, 19);
    expect(loadDaily(puzzles, storage)).toEqual(half(20));
    expect(kept(storage)).toBeNull();
  });
});

describe('a clock that was wrong in the future', () => {
  it('keeps the lock away, and the report of the wrong day is back when its number is real', () => {
    const { storage, values } = browser();
    const clock = { today: 300 };
    const tab = page(storage, clock);
    tab.start();
    tab.act(...script);
    const text = values.get(KEY);

    for (const today of [10, 11, 298]) {
      clock.today = today;
      tab.reload();
      expect(tab.state()).toBe(INTRO);
      tab.start();
      tab.act(...script.slice(0, 2));
      tab.reload();
      expect(tab.state()).toEqual(at(today, 2));
      tab.act(...script.slice(2));
      expect(loadDaily(puzzles, storage)).toEqual(report(today));
      expect(kept(storage)).toBe(text);
    }

    // The day before its number, the kept save is no longer from the future, as a save would be.
    clock.today = 299;
    tab.reload();
    expect(tab.state()).toBe(INTRO);
    tab.start();
    expect(values.get(KEY)).toBe(text);
    expect(kept(storage)).toBeNull();
    tab.refresh();
    expect(tab.state()).toEqual(report(300));
    expect(logged(storage, 300)).toEqual(entriesOf(report(300)));
    expect(logged(storage, 299)).toEqual([]);

    clock.today = 300;
    tab.reload();
    expect(tab.state()).toEqual(report(300));
    clock.today = 301;
    tab.reload();
    expect(tab.state()).toBe(INTRO);
  });
});

describe('the kept save', () => {
  const seeded = (save: Shift | null, aside: Shift | string | null) =>
    browser({
      ...(save && { [KEY]: textOf(save) }),
      ...(aside !== null && { [KEPT_KEY]: typeof aside === 'string' ? aside : textOf(aside) }),
    });

  it('is the save from the future, unchanged, and is written before the save is replaced', () => {
    const { storage, values, dailyWrites } = seeded(half(300), null);
    saveDaily(at(10, 0), puzzles, storage, 10);
    expect(dailyWrites()).toEqual([KEPT_KEY, KEY]);
    expect(values.get(KEPT_KEY)).toBe(textOf(half(300)));
    expect(loadDaily(puzzles, storage)).toEqual(at(10, 0));
    saveDaily(at(10, 1), puzzles, storage, 10);
    expect(dailyWrites()).toEqual([KEPT_KEY, KEY, KEY]);
  });

  it.each<[string, Shift, Shift, Shift]>([
    ['a later number', half(300), at(200, 8), half(300)],
    ['a later number', at(200, 8), half(300), half(300)],
    ['more progress', at(300, 5), at(300, 3), at(300, 5)],
    ['more progress', at(300, 3), at(300, 5), at(300, 5)],
  ])('is one: of two saves from the future, %s stays', (_name, save, aside, stays) => {
    const { storage, values } = seeded(save, aside);
    saveDaily(at(10, 1), puzzles, storage, 10);
    expect(values.get(KEPT_KEY)).toBe(textOf(stays));
    expect(loadDaily(puzzles, storage)).toEqual(at(10, 1));
    // Both are in the log, also the one that is gone.
    expect(logged(storage, save.number!)).not.toEqual([]);
    expect(logged(storage, aside.number!)).not.toEqual([]);
  });

  it('stays while it is from the future, and the save goes on beside it', () => {
    const { storage, values, dailyWrites } = seeded(at(10, 1), half(300));
    for (const today of [10, 11, 298]) saveDaily(at(10, 2), puzzles, storage, today);
    expect(dailyWrites()).toEqual([KEY]);
    expect(values.get(KEPT_KEY)).toBe(textOf(half(300)));
  });

  it.each<[string, Shift | null, Shift, Shift]>([
    ['there is no save', null, at(20, 0), half(20)],
    ['the save has a lower number', report(15), at(20, 0), half(20)],
    ['the save has the same number and less progress', at(20, 2), at(20, 3), half(20)],
    ['the shift to save has a lower number', at(15, 1), at(15, 2), half(20)],
  ])('is the save again when %s', (_name, save, shift, back) => {
    const { storage, values, dailyWrites } = seeded(save, back);
    saveDaily(shift, puzzles, storage, 20);
    expect(dailyWrites()).toEqual([KEY, `-${KEPT_KEY}`]);
    expect(values.get(KEY)).toBe(textOf(back));
    expect(values.has(KEPT_KEY)).toBe(false);
  });

  it.each<[string, Shift | null, Shift, Shift]>([
    ['the save has a higher number', at(21, 1), at(21, 1), at(21, 1)],
    ['the save has the same number and as much progress', half(20), half(20), half(20)],
    ['the save has the same number and more progress', at(20, 7), at(20, 7), at(20, 7)],
    ['the shift to save has a higher number', report(15), at(21, 0), at(21, 0)],
    ['the shift to save has the same number and more progress', at(20, 2), at(20, 7), at(20, 7)],
  ])('is removed, not restored, when %s', (_name, save, shift, stays) => {
    const { storage, values } = seeded(save, half(20));
    saveDaily(shift, puzzles, storage, 20);
    expect(loadDaily(puzzles, storage)).toEqual(stays);
    expect(values.has(KEPT_KEY)).toBe(false);
    expect(logged(storage, 20).slice(0, 2)).toEqual(entriesOf(half(20)));
  });

  it('is logged before the shift to save, so the log agrees with it when it is the save again', () => {
    const { storage, values } = seeded(null, half(20));
    const other = [approve('b'), next('b')].reduce(reduce, at(20, 0)) as Shift;
    expect(entriesOf(other)).not.toEqual(entriesOf(half(20)).slice(0, 1));
    saveDaily(other, puzzles, storage, 20);
    expect(values.get(KEY)).toBe(textOf(half(20)));
    expect(logged(storage, 20)).toEqual(entriesOf(half(20)));
  });

  it.each<[string, string]>([
    ['is not JSON', '{oops'],
    ['is JSON null', 'null'],
    ['has another version', textOf(half(20)).replace('"version":1', '"version":2')],
    ['names an unknown puzzle', textOf(half(20)).replace('"c"]', '"gone"]')],
    ['is not consistent', textOf(half(20)).replace('"reviewing"', '"finished"')],
  ])('is ignored and left alone when its text %s', (_name, text) => {
    const { storage, values, dailyWrites } = seeded(at(15, 1), text);
    expect(() => saveDaily(at(15, 2), puzzles, storage, 20)).not.toThrow();
    expect(dailyWrites()).toEqual([KEY]);
    expect(loadDaily(puzzles, storage)).toEqual(at(15, 2));
    expect(values.get(KEPT_KEY)).toBe(text);
    expect(logged(storage, 20)).toEqual([]);

    // Only a save from the future takes the place of the bad text.
    values.set(KEY, textOf(half(300)));
    saveDaily(at(15, 3), puzzles, storage, 20);
    expect(values.get(KEPT_KEY)).toBe(textOf(half(300)));
  });

  it('is not read or written without the day', () => {
    for (const aside of [half(20), half(300), '{oops']) {
      const { storage, values, dailyWrites } = seeded(half(300), aside);
      const before = values.get(KEPT_KEY);
      const reads: string[] = [];
      const watched = () => ({
        ...storage(),
        getItem: (key: string) => {
          reads.push(key);
          return storage().getItem(key);
        },
      });
      saveDaily(at(10, 1), puzzles, watched);
      saveDaily(report(301), puzzles, watched);
      expect(reads).not.toContain(KEPT_KEY);
      expect(dailyWrites()).toEqual([KEY]);
      expect(values.get(KEPT_KEY)).toBe(before);
      expect(loadDaily(puzzles, storage)).toEqual(report(301));
    }
  });
});

describe('storage that fails', () => {
  const broken = (
    values: Map<string, string>,
    fails: (operation: 'get' | 'set' | 'remove', key: string) => boolean,
  ) => {
    const check = (operation: 'get' | 'set' | 'remove', key: string) => {
      if (fails(operation, key)) throw new DOMException('refused', 'QuotaExceededError');
    };
    return () => ({
      getItem: (key: string) => {
        check('get', key);
        return values.get(key) ?? null;
      },
      setItem: (key: string, value: string) => {
        check('set', key);
        values.set(key, value);
      },
      removeItem: (key: string) => {
        check('remove', key);
        values.delete(key);
      },
    });
  };
  const far = textOf(half(300));
  const back = textOf(half(20));

  it('never throws, whatever is refused', () => {
    const operations = ['get', 'set', 'remove'] as const;
    for (const refused of operations) {
      for (const key of [KEY, KEPT_KEY, 'lgtm.log', 'any']) {
        for (const [save, aside, today] of [
          [far, null, 10],
          [far, back, 10],
          [textOf(at(15, 1)), back, 20],
          [null, back, 20],
        ] as const) {
          const values = new Map<string, string>();
          if (save) values.set(KEY, save);
          if (aside) values.set(KEPT_KEY, aside);
          const storage = broken(values, (operation, name) => {
            return operation === refused && (key === 'any' || key === name);
          });
          expect(() => saveDaily(at(today, 1), puzzles, storage, today)).not.toThrow();
          // When only writes are refused, each shift that was there is still under one of the keys.
          // A save that cannot be read counts as no save and is replaced, as it always was.
          if (refused === 'get') continue;
          const left = [values.get(KEY), values.get(KEPT_KEY)];
          if (save === far) expect(left).toContain(far);
          if (aside === back && save !== far) expect(left).toContain(back);
        }
      }
    }
  });

  it.each(['is refused', 'is accepted, but the text is not there afterwards'])(
    'leaves the save from the future where it is when the write of the copy %s',
    (how) => {
      const values = new Map([[KEY, far]]);
      const storage = () => ({
        getItem: (key: string) => values.get(key) ?? null,
        setItem: (key: string, value: string) => {
          if (key !== KEPT_KEY) values.set(key, value);
          else if (how === 'is refused') throw new DOMException('full', 'QuotaExceededError');
        },
      });
      saveDaily(at(10, 1), puzzles, storage, 10);
      expect(values.get(KEY)).toBe(far);
      expect(values.has(KEPT_KEY)).toBe(false);
      // The shift of the wrong day still does not lock the page, and its decisions are logged.
      expect(currentDaily(INTRO, loadDaily(puzzles, storage), 10)).toBe(INTRO);
      expect(logged(storage, 300)).toEqual(entriesOf(half(300)));
      expect(logged(storage, 10)).toEqual(entriesOf(at(10, 1)));
    },
  );

  it('saves without a way to remove: the kept save stays and does no harm', () => {
    const values = new Map([
      [KEY, textOf(at(15, 1))],
      [KEPT_KEY, back],
    ]);
    const storage = () => ({
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => void values.set(key, value),
    });
    saveDaily(at(15, 2), puzzles, storage, 20);
    expect(values.get(KEY)).toBe(back);
    saveDaily(at(20, 7), puzzles, storage, 20);
    saveDaily(at(20, 2), puzzles, storage, 20);
    expect(loadDaily(puzzles, storage)).toEqual(at(20, 7));
  });
});

describe('two tabs', () => {
  it('end with the shift that is furthest, whoever saves first', () => {
    const [stale, newer] = [at(15, 2), at(20, 7)];
    for (const order of [
      [stale, newer],
      [newer, stale],
    ]) {
      const { storage, values } = browser({
        [KEY]: textOf(at(15, 1)),
        [KEPT_KEY]: textOf(half(20)),
      });
      for (const shift of order) saveDaily(shift, puzzles, storage, 20);
      expect(loadDaily(puzzles, storage)).toEqual(newer);
      expect(values.has(KEPT_KEY)).toBe(false);
    }
  });

  it('does not put the kept save over what another tab saved after the read', () => {
    const { storage, values } = browser({ [KEY]: textOf(at(15, 1)), [KEPT_KEY]: textOf(half(20)) });
    const other = textOf(at(21, 1));
    let reads = 0;
    // The other tab saves a newer shift between this tab's first and second read of the save.
    const slow = () => ({
      ...storage(),
      getItem: (key: string) => {
        if (key === KEY && reads++ === 1) values.set(KEY, other);
        return storage().getItem(key);
      },
    });
    saveDaily(at(15, 2), puzzles, slow, 20);
    expect(reads).toBe(2);
    expect(values.get(KEY)).toBe(other);
    // The next save, in any tab, settles the kept one: here it is behind and goes.
    saveDaily(at(21, 2), puzzles, storage, 20);
    expect(loadDaily(puzzles, storage)).toEqual(at(21, 2));
    expect(values.has(KEPT_KEY)).toBe(false);
  });

  it('take the restored shift over, and their late saves change nothing', () => {
    const { storage, values } = browser({ [KEY]: textOf(half(20)) });
    const clock = { today: 15 };
    const [one, other] = [page(storage, clock), page(storage, clock)];
    one.reload();
    other.reload();
    one.start();
    other.refresh();
    other.act(approve('b'), next('b'));
    one.refresh();
    expect(one.state()).toEqual(other.state());

    clock.today = 20;
    one.act(approve('a'));
    expect(values.get(KEY)).toBe(textOf(half(20)));
    other.act(approve('a'));
    expect(values.get(KEY)).toBe(textOf(half(20)));
    one.refresh();
    expect(one.state()).toEqual(half(20));
    expect(other.state()).toEqual(half(20));
    expect(logged(storage, 15).map(({ id }) => id)).toEqual(['b', 'a']);
  });
});

describe('for any days and saves', () => {
  /** A day and a shift that is not from the future on that day, as the page saves it. */
  const saveOn = (days: fc.Arbitrary<number>, back = 3) =>
    fc
      .tuple(days, fc.integer({ min: -1, max: back }), fc.integer({ min: 0, max: script.length }))
      .map(([today, behind, steps]) => ({ today, shift: at(today - behind, steps) }));
  const further = (a: Shift | null, b: Shift | null) => (a && (!b || isAhead(a, b)) ? a : b);
  const read = (storage: GetStorage, key: string) => {
    const { storage: copy } = browser({ [KEY]: storage().getItem(key) ?? '' });
    return loadDaily(puzzles, copy);
  };

  it('the furthest shift ever saved is under one of the two keys, and each key holds what it should', async () => {
    const saves = fc.array(saveOn(fc.integer({ min: 1, max: 12 })), { maxLength: 12 });
    await fc.assert(
      fc.property(saves, (list) => {
        const { storage, values } = browser();
        let furthest: Shift | null = null;
        for (const { today, shift } of list) {
          saveDaily(shift, puzzles, storage, today);
          furthest = further(shift, furthest);
          const [save, aside] = [read(storage, KEY), read(storage, KEPT_KEY)];
          expect(isAhead(furthest!, further(save, aside)!)).toBe(false);
          expect(save && !isFromFuture(save, today)).toBe(true);
          expect(aside ? isFromFuture(aside, today) : !values.has(KEPT_KEY)).toBe(true);
        }
        // Every decision of every shift that was saved is in the log.
        const inLog = new Set(loadLog(storage)?.entries.map(({ shift, id }) => `${shift}/${id}`));
        for (const { shift } of list) {
          for (const { shift: number, id } of entriesOf(shift)) {
            expect(inLog).toContain(`${number}/${id}`);
          }
        }
      }),
      { numRuns: 1000 },
    );
  });

  it('a clock that is wrong in the past for a while leaves the furthest shift as the save', async () => {
    const right = fc.array(saveOn(fc.integer({ min: 20, max: 21 }), 1), {
      minLength: 1,
      maxLength: 4,
    });
    const wrong = fc.array(saveOn(fc.integer({ min: 1, max: 15 })), { maxLength: 6 });
    // The days of the last part do not go back: that would be a second wrong clock.
    const rightAgain = fc
      .integer({ min: 21, max: 23 })
      .chain((day) => fc.array(saveOn(fc.constant(day)), { minLength: 1, maxLength: 4 }));
    await fc.assert(
      fc.property(right, wrong, rightAgain, (first, spell, last) => {
        const { storage, values } = browser();
        let furthest: Shift | null = null;
        for (const { today, shift } of [...first, ...spell, ...last]) {
          saveDaily(shift, puzzles, storage, today);
          furthest = further(shift, furthest);
        }
        const save = loadDaily(puzzles, storage)!;
        expect(isAhead(furthest!, save)).toBe(false);
        expect(values.has(KEPT_KEY)).toBe(false);
        // The save is one of the shifts that were saved, whole.
        expect([...first, ...spell, ...last].map(({ shift }) => textOf(shift))).toContain(
          values.get(KEY),
        );
      }),
      { numRuns: 1000 },
    );
  });

  it('nothing differs from a save without the day while no shift is from the future', async () => {
    const saves = fc.array(saveOn(fc.constant(20), 25), { maxLength: 8 });
    await fc.assert(
      fc.property(saves, fc.integer({ min: 20, max: 60 }), (list, later) => {
        const [withDay, without] = [browser(), browser()];
        for (const { shift } of list) {
          saveDaily(shift, puzzles, withDay.storage, later);
          saveDaily(shift, puzzles, without.storage);
        }
        expect(withDay.writes).toEqual(without.writes);
        expect(withDay.values.get(KEY)).toBe(without.values.get(KEY));
        expect(loadLog(withDay.storage)?.entries).toEqual(loadLog(without.storage)?.entries);
      }),
    );
  });
});
