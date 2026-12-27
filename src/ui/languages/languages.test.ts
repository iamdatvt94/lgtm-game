import { describe, expect, test } from 'vitest';
import type { Drawing } from '../../drawings';
import { loadQuickJS } from '../../engine/quickjs';
import { judge, MAX_INPUT_LENGTH } from '../../engine/sandbox';
import { REFUSALS } from '../../engine/types';
import { puzzles } from '../../puzzles';
import { outsideSpec } from '../../puzzles/test-support/outside-spec';
import { UNTRANSLATED } from '../../puzzles/test-support/untranslated';
import type { Puzzle, PuzzleTexts } from '../../puzzles/types';
import { en } from './en';
import { abouts, files } from './files';
import { lookUp } from './lookUp';
import { problemsOfPuzzle, problemsOfTexts } from './test-support/problems';

const drawings = import.meta.glob<Drawing>('../../puzzles/*/drawing.ts', {
  eager: true,
  import: 'drawing',
});
const quickjs = await loadQuickJS();

/** What `accepts` answers to the inputs that the tests of the puzzles refuse. */
const reasonsOf = (puzzle: Puzzle): string[] => {
  const reasons = new Set<string>();
  for (const input of outsideSpec[puzzle.id] ?? []) {
    const result = judge(quickjs, { ...puzzle, input });
    if (result.kind === 'invalid') reasons.add(result.reason);
  }
  for (const sentence of Object.values(REFUSALS)) reasons.delete(sentence);
  return [...reasons];
};

test('every language is complete', { timeout: 60_000 }, async () => {
  for (const [path, about] of Object.entries(abouts)) {
    const code = path.split('/')[1]!;
    const problems = await problemsOf(code);
    if (about.name.trim() === '' || about.offer.trim() === '') problems.push('about is empty.');
    if (Intl.getCanonicalLocales(code)[0] !== code)
      problems.push('The code is not a language tag.');
    expect(problems, code).toEqual([]);
  }
});

async function problemsOf(code: string): Promise<string[]> {
  const { texts, refusals, puzzles: told } = await files[`./${code}/index.ts`]!();
  const problems = problemsOfTexts(texts);
  if (Object.values(refusals).some((text) => text.trim() === ''))
    problems.push('refusals is empty.');
  for (const puzzle of puzzles) {
    const translation = told[`../../../puzzles/${puzzle.id}/${code}.ts`];
    const words = drawings[`../../puzzles/${puzzle.id}/drawing.ts`]?.words;
    const found = translation
      ? problemsOfPuzzle(puzzle, translation, reasonsOf(puzzle), words)
      : UNTRANSLATED.includes(puzzle.id)
        ? []
        : ['The translation is missing.'];
    problems.push(...found.map((problem) => `${puzzle.id}: ${problem}`));
  }
  return problems;
}

test('only puzzles that exist may miss translations', () => {
  expect(puzzles.map(({ id }) => id)).toEqual(expect.arrayContaining([...UNTRANSLATED]));
});

test('the engine names its own limit', () => {
  expect(REFUSALS.tooLong).toContain(`${MAX_INPUT_LENGTH}`);
});

describe('lookUp', () => {
  const table = { 'Pass 3.': 'Drei.', 'from # to #': 'von # bis #', '# of': 'von' };

  test.each([
    ['Pass 3.', 'Drei.'],
    ['from 1 to 31', 'von 1 bis 31'],
    ['Pass 4.', undefined],
    ['toString', undefined],
    ['constructor 1', undefined],
  ])('%s', (text, translation) => {
    expect(lookUp(table, text)).toBe(translation);
  });
});

describe('the checks of a language', () => {
  test('find a text without its number, and an empty one', () => {
    expect(problemsOfTexts(en)).toEqual([]);
    const bench = { ...en.bench, triesLeft: () => 'einige Versuche', run: ' ' };
    expect(problemsOfTexts({ ...en, bench })).toEqual([
      '.bench.run is empty.',
      '.bench.triesLeft has no §1.',
    ]);
  });

  const puzzle = {
    title: 'Round fees in feeOf',
    agent: 'Half Cent Hal',
    spec: 'Returns two fees.\n- A fee is from 1 to 500.',
    message: 'It is "exact" now.',
    explanation: 'Half Cent Hal rounds 12 down.',
    accepts: `if (a < 1) return "fee must be from 1 to 500."; return "day must be 1 to " + days + ".";`,
  } as Puzzle;
  const good: PuzzleTexts = {
    title: 'Gebühren in feeOf runden',
    spec: 'Gibt 2 Gebühren zurück.\n- Eine Gebühr ist von 1 bis 500.',
    message: 'Es ist jetzt "exact".',
    explanation: 'Half Cent Hal rundet 12 ab.',
    refusals: {
      'fee must be from 1 to 500.': 'fee muss von 1 bis 500 sein.',
      'day must be # to #.': 'day muss # bis # sein.',
    },
    words: { '# box': '# Kiste' },
  };
  const reasons = ['day must be 1 to 31.'];

  test('accept a good translation of a puzzle', () => {
    expect(problemsOfPuzzle(puzzle, good, reasons, ['# box'])).toEqual([]);
  });

  test.each<[Partial<PuzzleTexts>, string]>([
    [{ title: 'Gebühren runden' }, 'title has no feeOf.'],
    [{ message: 'Es ist jetzt genau.' }, 'message has no "exact".'],
    [{ explanation: 'Hal rundet 12 ab.' }, 'explanation has no Half Cent Hal.'],
    [{ explanation: 'Half Cent Hal rundet 12 auf 13.' }, 'explanation has 13, and'],
    [{ spec: 'Eine Gebühr ist von 1 bis 500.' }, 'spec has 1 lines instead of 2.'],
    [{ spec: 'Zwei.\n- Eine Gebühr ist von 1 bis 50.' }, 'spec, line 2 has no 500.'],
    [{ spec: 'Zwei.\nVon 1 bis 500.' }, 'spec needs "- " before each rule'],
    [{ refusals: {} }, 'refusals has no "fee must be from # to #."'],
    [{ refusals: { ...good.refusals, 'Go away.': 'Weg.' } }, 'refusals has "Go away."'],
    [
      { refusals: { ...good.refusals, 'day must be # to #.': 'Falscher Tag.' } },
      'needs as many # as the English.',
    ],
    [{ words: {} }, 'words has no "# box".'],
  ])('find what is wrong with %o', (change, problem) => {
    const problems = problemsOfPuzzle(puzzle, { ...good, ...change }, reasons, ['# box']);
    expect(problems.join('\n')).toContain(problem);
  });
});
