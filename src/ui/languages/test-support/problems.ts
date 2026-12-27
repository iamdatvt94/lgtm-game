import type { Drawing } from '../../../drawings';
import type { Puzzle, PuzzleTexts } from '../../../puzzles/types';
import { en } from '../en';
import { lookUp } from '../lookUp';
import type { LanguageFile, Texts } from '../types';

const MARKS = ['§1', '§2', '§3'];

/**
 * Every text that comes out of `value`. Functions get marks for their arguments, and then a 1 in the
 * place of each, because many languages have a text of its own for one thing.
 */
function* textsIn(value: unknown, path = ''): Generator<[path: string, text: string]> {
  if (typeof value === 'string') yield [path, value];
  // The pieces around a part of the page are one text.
  else if (Array.isArray(value)) yield [path, value.join('')];
  else if (typeof value === 'function') {
    yield* textsIn(value(...MARKS), path);
    for (let place = 0; place < value.length; place++) {
      const args = MARKS.slice(0, value.length).map((mark, at) => (at === place ? 1 : mark));
      let one: unknown;
      try {
        one = value(...args);
      } catch {
        // This argument is always a text, so it is never 1.
        continue;
      }
      yield* textsIn(one, `${path}(${args.join(', ')})`);
    }
  } else for (const key in value as object) yield* textsIn(value![key as never], `${path}.${key}`);
}

/** What must be the same in every language: the marks above, and names. */
const FIXED = /§\d|\bLGTM\b|\bUTC\b/g;

/**
 * Words that may be the same in another language, because it has the same word or uses the English
 * one. A text of these words alone may stay as it is. Add a word only when that is right for it.
 */
const SHARED_WORDS = ['bug', 'extra', 'input', 'item', 'items', 'request', 'status', 'test'];
const SHARED = new RegExp(`\\b(${SHARED_WORDS.join('|')})\\b`, 'gi');

/** Whether nobody has translated `text`. `fixed` finds the names and the code in it. */
function isStillEnglish(english: string, text: string, fixed: RegExp): boolean {
  if (text.trim() !== english.trim()) return false;
  return /\p{L}/u.test(english.replace(fixed, '').replace(SHARED, ''));
}

/** What is wrong with the texts of the interface that TypeScript cannot see. */
export function problemsOfTexts(texts: Texts): string[] {
  const theirs = new Map(textsIn(texts));
  return [...textsIn(en)].flatMap(([path, english]) => {
    const general = path.replace(/\(.*\)/, '');
    const text = theirs.get(path);
    if (text === undefined && path !== general) return [];
    if (!text?.trim()) return [`${path} is empty.`];
    if (isStillEnglish(english, text, FIXED)) return [`${path} is still English.`];
    const problems = missing(english.match(FIXED), text).map((part) => `${path} has no ${part}.`);
    if (path !== general) {
      // "One try" is as good as "1 try", but another number is not, unless the text always has it.
      const usual = ['1', ...(numbersIn(theirs.get(general)!) ?? [])];
      const wrong = (numbersIn(text) ?? []).filter((number) => !usual.includes(number));
      problems.push(...wrong.map((number) => `${path} has ${number} instead of 1.`));
    }
    return problems;
  });
}

const numbersIn = (text: string) => text.replace(FIXED, '').match(NUMBERS);

/** What is wrong with the refusals of the engine. */
export const problemsOfRefusals = (refusals: LanguageFile['refusals']): string[] =>
  Object.entries(refusals).flatMap(([english, text]) => {
    if (text.trim() === '') return [`refusals, "${english}" is empty.`];
    if (isStillEnglish(english, text, FIXED)) return [`refusals, "${english}" is still English.`];
    return missing(english.match(NUMBERS), text).map(
      (number) => `refusals, "${english}" has no ${number}.`,
    );
  });

/** What is wrong with the translation of a puzzle. */
export function problemsOfPuzzle(
  puzzle: Puzzle,
  told: PuzzleTexts,
  /** Sentences that `accepts` returned in a test. */
  reasons: readonly string[],
  words: Drawing['words'] = [],
): string[] {
  const problems: string[] = [];
  const names = [puzzle.agent, puzzle.fn, ...puzzle.params.map(({ name }) => name)];
  const fixed = new RegExp(`${CODE.source}|\\b(${names.join('|')})\\b`, 'g');
  const compare = (name: string, english = '', text = '') => {
    if (english !== '' && text.trim() === '') problems.push(`${name} is empty.`);
    if (isStillEnglish(english, text, fixed)) problems.push(`${name} is still English.`);
    const parts = [...(english.match(NUMBERS) ?? []), ...codeIn(puzzle, english)];
    if (english.includes(puzzle.agent)) parts.push(puzzle.agent);
    problems.push(...missing(parts, text).map((part) => `${name} has no ${part}.`));
    // A language may write "two" as 2, so a small number can be new.
    const added = missing(text.match(NUMBERS), english).filter((number) => Number(number) > 12);
    problems.push(...added.map((number) => `${name} has ${number}, and the English does not.`));
  };
  const table = (name: string, texts: Readonly<Record<string, string>> = {}) => {
    for (const [english, text] of Object.entries(texts)) {
      compare(`${name}, "${english}"`, english, text);
      if (english.split('#').length !== text.split('#').length)
        problems.push(`${name}, "${english}" needs as many # as the English.`);
    }
  };

  compare('title', puzzle.title, told.title);
  compare('message', puzzle.message, told.message);
  compare('explanation', puzzle.explanation, told.explanation);
  compare('incident', puzzle.incident, told.incident);
  // The first line leads, and each other line is one of the rules.
  const [lines, theirs] = [puzzle.spec.split('\n'), told.spec.split('\n')];
  if (lines.length !== theirs.length)
    problems.push(`spec has ${theirs.length} lines instead of ${lines.length}.`);
  if (theirs.some((line, index) => line.startsWith('- ') !== lines[index]?.startsWith('- ')))
    problems.push('spec needs "- " before each rule, and only there.');
  lines.forEach((line, index) => compare(`spec, line ${index + 1}`, line, theirs[index]));

  table('refusals', told.refusals);
  const keys = Object.keys(told.refusals).map(withoutNumbers);
  const written = sentencesIn(puzzle.accepts);
  for (const part of written)
    if (!keys.some((key) => key.includes(part))) problems.push(`refusals has no "${part}".`);
  for (const key of keys)
    if (!written.some((part) => key.includes(part)))
      problems.push(`refusals has "${key}", and the puzzle never says it.`);
  for (const reason of reasons)
    if (lookUp(told.refusals, reason) === undefined) problems.push(`refusals has no "${reason}".`);

  table('words', told.words);
  for (const word of words)
    if (told.words?.[word] === undefined) problems.push(`words has no "${word}".`);
  return problems;
}

const NUMBERS = /\d+/g;
/** Names such as `dayOfYear`, and values in quotation marks. */
const CODE = /\b[a-z]+[A-Z]\w*|"[^"\n]*"/g;

/**
 * The names and quoted values in a text of `puzzle`, which every language keeps. Some quotation marks
 * are around what somebody says, such as "ship it for free", and that can be translated: two or more
 * plain words that are neither in the code of the puzzle nor in its inputs.
 */
export function codeIn(puzzle: Puzzle, text: string): string[] {
  const { before, after, reference, accepts, exampleInput, breakingInput } = puzzle;
  const code = [before, after, reference, accepts, exampleInput, breakingInput].join('\n');
  return (text.match(CODE) ?? []).filter(
    (part) => !/^"[a-z]+( [a-z]+)+[.,!?]?"$/i.test(part) || code.includes(part.slice(1, -1)),
  );
}

const withoutNumbers = (text: string) => text.replace(NUMBERS, '#');

/** The sentences, or parts of sentences, in the code of `accepts`. `#` stands for a number. */
function sentencesIn(accepts: string): string[] {
  const texts = accepts.match(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/g) ?? [];
  return texts
    .map((text) => text.slice(1, -1).replace(/\\(.)/g, '$1'))
    .filter((text) => /[a-z]{2} [a-z]/.test(text))
    .map(withoutNumbers);
}

/** The parts that `text` does not have, or has less often. */
function missing(parts: readonly string[] | null, text: string): string[] {
  const rest = new Map<string, number>();
  return (parts ?? []).filter((part) => {
    const from = text.indexOf(part, rest.get(part) ?? 0);
    if (from === -1) return true;
    rest.set(part, from + part.length);
    return false;
  });
}
