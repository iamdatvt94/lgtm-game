import type { Drawing } from '../../../drawings';
import type { Puzzle, PuzzleTexts } from '../../../puzzles/types';
import { en } from '../en';
import { lookUp } from '../lookUp';
import type { Texts } from '../types';

/** Every text that comes out of `value`: functions get marks for their arguments. */
function* textsIn(value: unknown, path = ''): Generator<[path: string, text: string]> {
  if (typeof value === 'string') yield [path, value];
  else if (typeof value === 'function') yield* textsIn(value('§1', '§2', '§3'), path);
  // The pieces around a part of the page are one text.
  else if (Array.isArray(value)) yield [path, value.join('')];
  else for (const key in value as object) yield* textsIn(value![key as never], `${path}.${key}`);
}

/** What must be the same in every language: numbers, the marks above, and names. */
const FIXED = /§\d|\bLGTM\b|\bUTC\b/g;

/** What is wrong with the texts of the interface that TypeScript cannot see. */
export function problemsOfTexts(texts: Texts): string[] {
  const theirs = new Map(textsIn(texts));
  return [...textsIn(en)].flatMap(([path, english]) => {
    const text = theirs.get(path) ?? '';
    if (text.trim() === '') return [`${path} is empty.`];
    return missing(english.match(FIXED), text).map((part) => `${path} has no ${part}.`);
  });
}

/** What is wrong with the translation of a puzzle. */
export function problemsOfPuzzle(
  puzzle: Puzzle,
  told: PuzzleTexts,
  /** Sentences that `accepts` returned in a test. */
  reasons: readonly string[],
  words: Drawing['words'] = [],
): string[] {
  const problems: string[] = [];
  const compare = (name: string, english = '', text = '') => {
    if (english !== '' && text.trim() === '') problems.push(`${name} is empty.`);
    const parts = [...(english.match(NUMBERS) ?? []), ...(english.match(CODE) ?? [])];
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
