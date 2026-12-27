import { describe, expect, test } from 'vitest';
import { REFUSALS } from '../engine/types';
import type { Puzzle } from '../puzzles/types';
import { ENGLISH, loadChoice, preferred, refusalIn, textsOf, type Language } from './language';
import { en } from './languages/en';
import { inWords } from './results';

const known = ['en', 'vi', 'pt-BR', 'zh-Hans'].map((code) => ({ code }));

describe('preferred', () => {
  test.each<[string[], string | null]>([
    [['vi-VN', 'en'], 'vi'],
    [['fr', 'vi'], 'vi'],
    [['pt-PT'], 'pt-BR'],
    [['zh-CN'], 'zh-Hans'],
    [['zh-SG', 'en'], 'zh-Hans'],
    // Another writing is another language to read.
    [['zh-TW', 'en-US'], null],
    [['zh-TW', 'vi'], 'vi'],
    [['en-GB', 'vi'], null],
    [['', 'not a tag', 'vi'], 'vi'],
    [[], null],
  ])('%j gives %s', (wanted, code) => {
    expect(preferred(wanted, known)?.code ?? null).toBe(code);
  });
});

test('a saved choice counts only when the game has the language', () => {
  const saved = (code: string | null) =>
    loadChoice(() => ({ getItem: () => code, setItem: () => {} }));
  expect(saved('en')).toBe('en');
  expect(saved('../en')).toBeNull();
  expect(saved(null)).toBeNull();
  expect(
    loadChoice(() => {
      throw new Error('blocked');
    }),
  ).toBeNull();
});

const puzzle = {
  id: 'fees',
  title: 'Fees',
  spec: 'S',
  message: 'M',
  explanation: 'E',
} as Puzzle;
const german: Language = {
  code: 'de',
  texts: { ...en, lanes: { ...en.lanes, throws: (text) => `Wirft ${text}`, neverFinishes: 'Nie' } },
  refusals: { [REFUSALS.outside]: 'Nicht erlaubt.' },
  puzzles: {
    '../../../puzzles/fees/de.ts': {
      title: 'Gebühren',
      spec: 'S',
      message: 'M',
      explanation: 'E',
      refusals: { 'at most # fees': 'höchstens # Gebühren' },
    },
  },
};

test('a puzzle is shown in the language, or in English and marked as such', () => {
  expect(textsOf(german, puzzle)).toMatchObject({ title: 'Gebühren', lang: 'de' });
  expect(textsOf(german, { ...puzzle, id: 'new' })).toMatchObject({ title: 'Fees', lang: 'en' });
  expect(textsOf(ENGLISH, puzzle)).toMatchObject({ title: 'Fees', lang: 'en' });
});

test('a refusal is looked up in the puzzle, then in the engine, and else stays English', () => {
  const say = (reason: string) => refusalIn(german, puzzle, reason);
  expect(say('at most 7 fees')).toEqual({ text: 'höchstens 7 Gebühren', lang: 'de' });
  expect(say(REFUSALS.outside)).toEqual({ text: 'Nicht erlaubt.', lang: 'de' });
  expect(say('x is not defined')).toEqual({ text: 'x is not defined', lang: 'en' });
});

test('a saved result keeps its code, and gets our words around it', () => {
  expect(inWords(german, 'Throws Empty list')).toEqual({
    children: 'Wirft Empty list',
    lang: 'de',
  });
  expect(inWords(german, 'Never finishes')).toEqual({ children: 'Nie', lang: 'de' });
  expect(inWords(german, '"Throws up"')).toEqual({ children: '"Throws up"', lang: 'en' });
  for (const text of ['Throws a', 'Never finishes', '[1, 2]', '"abc… (12 more characters)'])
    expect(inWords(ENGLISH, text).children).toBe(text);
});
