import { describe, expect, it } from 'vitest';
import { puzzles } from '../src/puzzles';
import type { DiffLine, Token } from '../src/puzzles/types';
import { diffLines, tokenize } from './lib/diff.mjs';

const text = (tokens: readonly Token[]) =>
  tokens.map((token) => (typeof token === 'string' ? token : token[1])).join('');

const rebuild = (lines: readonly DiffLine[], without: DiffLine['kind']) =>
  lines
    .filter(({ kind }) => kind !== without)
    .map(({ tokens }) => text(tokens))
    .join('\n');

/** The coloured pieces of a source, after checking that no text was lost. */
function colours(source: string) {
  const tokens = tokenize(source);
  expect(text(tokens)).toBe(source);
  return tokens.flatMap((token) => (typeof token === 'string' ? [] : [token.join(' ')]));
}

const kinds = (before: string, after: string) =>
  diffLines(before, after).map(({ kind, tokens }) => `${kind} ${text(tokens)}`);

describe.each(puzzles.map((puzzle) => [puzzle.id, puzzle] as const))('%s', (_, puzzle) => {
  const lines = diffLines(puzzle.before, puzzle.after);

  it('rebuilds both versions from the diff', () => {
    expect(rebuild(lines, 'added')).toBe(puzzle.before);
    expect(rebuild(lines, 'removed')).toBe(puzzle.after);
  });

  it('keeps every character in the tokens', () => {
    expect(text(tokenize(puzzle.before))).toBe(puzzle.before);
    expect(text(tokenize(puzzle.after))).toBe(puzzle.after);
  });

  it('holds only lines and tokens, and is the same every time', () => {
    for (const line of lines) {
      expect(Object.keys(line)).toEqual(['kind', 'tokens']);
      expect(text(line.tokens)).not.toContain('\n');
    }
    expect(diffLines(puzzle.before, puzzle.after)).toEqual(lines);
  });
});

describe('diffLines', () => {
  it('puts removed lines before added ones', () => {
    expect(kinds('a\nb\nc\nd', 'a\nx\ny\nd')).toEqual([
      'same a',
      'removed b',
      'removed c',
      'added x',
      'added y',
      'same d',
    ]);
  });

  it('keeps as many lines as possible', () => {
    expect(kinds('a\nb\nc', 'b\nc\na')).toEqual(['removed a', 'same b', 'same c', 'added a']);
  });

  it('handles blank, first and last lines', () => {
    expect(kinds('a', 'a\n\nb')).toEqual(['same a', 'added ', 'added b']);
    expect(kinds('a\nb', 'b')).toEqual(['removed a', 'same b']);
  });
});

describe('tokenize', () => {
  it.each<[string, string[]]>([
    [
      'const a1 = 1_000 + 0xfF - .5e-3;',
      ['keyword const', 'number 1_000', 'number 0xfF', 'number .5e-3'],
    ],
    ['x === Infinity || 10n', ['number Infinity', 'number 10n']],
    [`'it\\'s' + "a // b"`, [`string 'it\\'s'`, 'string "a // b"']],
    ['a.delete(b); Array.of(c); of', ['keyword of']],
    ['[...new Set(a)]', ['keyword new']],
  ])('colours %s', (source, expected) => expect(colours(source)).toEqual(expected));

  it.each<[string, string[]]>([
    ['s.split(/[/"]\\/"/g)', ['string /[/"]\\/"/g']],
    ['return /a b/.test(s)', ['keyword return', 'string /a b/']],
    ['a / b / c', []],
    ['(a + b) / 2 / c[0] / d', ['number 2', 'number 0']],
    ['i++ / 2 / j', ['number 2']],
    ['this / a / b', ['keyword this']],
    ['a.return / b / c', []],
  ])('tells a regular expression from a division in %s', (source, expected) =>
    expect(colours(source)).toEqual(expected),
  );

  it.each<[string, string[]]>([
    ['`a // b`', ['string `a // b`']],
    ['`${a}`', ['string `', 'string `']],
    ['`$${a} \\${b} \\``', ['string `$', 'string  \\${b} \\``']],
    [
      '`x${{ a: { b: `y${1}` } }.a / 2}z` / 3',
      ['string `x', 'string `y', 'number 1', 'string `', 'number 2', 'string z`', 'number 3'],
    ],
  ])('reads the template literal %s', (source, expected) =>
    expect(colours(source)).toEqual(expected),
  );

  it.each<[string, string[]]>([
    ["a // it's `b`\nc", ["comment // it's `b`"]],
    ['a /* "b" // */ / 2', ['comment /* "b" // */', 'number 2']],
    ['/* never closed', ['comment /* never closed']],
    ["'never closed\nif", ["string 'never closed", 'keyword if']],
    ['`never ${closed', ['string `never ']],
  ])('reads %j', (source, expected) => expect(colours(source)).toEqual(expected));

  it('colours each line of a long comment and a long template literal', () => {
    expect(diffLines('', '/* a\n\n  b */ `c\n${d}`')).toEqual([
      { kind: 'added', tokens: [['comment', '/* a']] },
      { kind: 'same', tokens: [] },
      { kind: 'added', tokens: [['comment', '  b */'], ' ', ['string', '`c']] },
      { kind: 'added', tokens: ['${d}', ['string', '`']] },
    ]);
  });
});
