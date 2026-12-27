import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { cleanName, fitName, isBlank, loadName, MAX_NAME_LENGTH, NAME_KEY, saveName } from './name';

function memory(initial: string | null = null) {
  const values = new Map<string, string>();
  if (initial !== null) values.set(NAME_KEY, initial);
  const storage = () => ({
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
    removeItem: (key: string) => {
      values.delete(key);
    },
  });
  return { values, storage };
}

const blocked = () => {
  throw new Error('SecurityError');
};

describe('cleanName', () => {
  it.each<[string, unknown, string | null]>([
    ['a plain name', 'Acme Robotics', 'Acme Robotics'],
    ['space around it', '  Acme\n', 'Acme'],
    ['the longest name', 'x'.repeat(MAX_NAME_LENGTH), 'x'.repeat(MAX_NAME_LENGTH)],
    ['letters outside ASCII', 'Công ty Đạt 🚀', 'Công ty Đạt 🚀'],
    ['markup, which is only ever shown as text', '<b>Acme</b>', '<b>Acme</b>'],
    ['a name that is too long', 'x'.repeat(MAX_NAME_LENGTH + 1), null],
    ['nothing', '', null],
    ['only space', ' \t ', null],
    ['a line break inside', 'Acme\nRobotics', null],
    ['a NUL character', 'Ac\u0000me', null],
    ['an escape character', 'Ac\u001bme', null],
    ['a DEL character', 'Ac\u007fme', null],
    ['a C1 control character', 'Ac\u0085me', null],
    ['a line separator', 'Ac\u2028me', null],
    ['only invisible characters', '\u200b\u2060\u3164\u2800\ufe0f', null],
    ['a character that turns the text', '\u202egnp.exe', null],
    ['an isolate', '\u2067Acme\u2069', null],
    ['a name from right to left', 'שלום', 'שלום'],
    ['half an emoji', 'Acme \ud83d', null],
    ['a joined emoji', '👩‍🚀', '👩‍🚀'],
    ['a number', 7, null],
    ['null', null, null],
  ])('%s', (_name, value, expected) => {
    expect(cleanName(value)).toBe(expected);
  });

  it('returns the trimmed text or nothing, and never changes it otherwise', async () => {
    await fc.assert(
      fc.property(fc.oneof(fc.string(), fc.string({ unit: 'binary' })), (text) => {
        const name = cleanName(text);
        if (name === null) return;
        expect(name).toBe(text.trim());
        expect(name.length).toBeGreaterThan(0);
        expect(name.length).toBeLessThanOrEqual(MAX_NAME_LENGTH);
        expect(cleanName(name)).toBe(name);
      }),
    );
  });
});

describe('fitName', () => {
  it.each([
    ['Acme', 'Acme'],
    ['x'.repeat(40), 'x'.repeat(32)],
    ['x'.repeat(31) + '🚀', 'x'.repeat(31)],
    ['x'.repeat(29) + '👩‍🚀', 'x'.repeat(29)],
  ])('cuts %s between characters', (text, name) => {
    expect(fitName(text)).toBe(name);
    expect(cleanName(fitName(text))).toBe(name);
  });
});

it('knows which text cannot be seen', () => {
  expect(['', ' ', '\u200b', '\u202e \u00ad'].every(isBlank)).toBe(true);
  expect(['a', '.', '🚀', '\u0001'].some(isBlank)).toBe(false);
});

describe('the saved name', () => {
  it('is absent until the player chooses one', () => {
    expect(loadName(memory().storage)).toBeNull();
  });

  it('is saved trimmed and read back', () => {
    const { values, storage } = memory();
    expect(saveName('  Acme ', storage)).toBe(true);
    expect(values.get(NAME_KEY)).toBe('Acme');
    expect(loadName(storage)).toBe('Acme');
  });

  it.each([null, '', '   ', '\u200b'])('is removed by %j', (blank) => {
    const { values, storage } = memory('Acme');
    expect(saveName(blank, storage)).toBe(true);
    expect(values.has(NAME_KEY)).toBe(false);
    expect(loadName(storage)).toBeNull();
  });

  it.each(['x'.repeat(MAX_NAME_LENGTH + 1), 'Ac\u0000me'])(
    'refuses %j and keeps the old',
    (bad) => {
      const { storage } = memory('Acme');
      expect(saveName(bad, storage)).toBe(false);
      expect(loadName(storage)).toBe('Acme');
    },
  );

  it('ignores a saved value that is not a name', () => {
    expect(loadName(memory('x'.repeat(MAX_NAME_LENGTH + 1)).storage)).toBeNull();
    expect(loadName(memory('Ac\u0007me').storage)).toBeNull();
  });

  it('survives blocked storage', () => {
    expect(loadName(blocked)).toBeNull();
    expect(saveName('Acme', blocked)).toBe(false);
    expect(saveName(null, blocked)).toBe(false);
  });
});
