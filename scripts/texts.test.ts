import { API } from 'typescript/sync';
import { afterAll, describe, expect, test } from 'vitest';
import { findTexts } from './lib/texts.mjs';

const api = new API();
afterAll(() => api.close());
const textsIn = (code: string) => findTexts(api, 'part.tsx', code).map(({ text }) => text);

describe('findTexts', () => {
  test.each([
    ['text between tags', '<p>Copied</p>', 'Copied'],
    ['one word in lower case between tags', '<p>{count} left</p>', 'left'],
    ['a choice between texts', "<p>{isOpen ? 'close' : t.open}</p>", 'close'],
    ['a text that depends', "<p>{isOpen && 'close'}</p>", 'close'],
    ['a label for screen readers', '<ul aria-label="clues" />', 'clues'],
    ['a label with a value in it', '<ul aria-label={`clue ${number}`} />', 'clue'],
    ['a sentence in plain code', "const note = 'Copied. No spoilers.';", 'Copied. No spoilers.'],
    ['a part of a sentence in plain code', 'say(`${name} went well`);', 'went well'],
  ])('finds %s', (_, code, text) => {
    expect(textsIn(code)).toEqual([text]);
  });

  test.each([
    ['texts from the language', '<p title={t.edit}>{t.left(3)}</p>'],
    ['LGTM, signs and entities', '<p>LGTM&nbsp;: {name} →</p>'],
    [
      'class names and other attributes',
      '<p className={isBad ? "stamp bad" : "stamp"} id="Notes" />',
    ],
    ['names of keys', "if (event.key === 'Enter') run();"],
    ['imports', "import { Bench } from './bench/Bench';"],
    ['errors for developers', "throw new Error('The file did not come.');"],
    ['queries and drawings', "matchMedia('(pointer: coarse)'); draw('M0 4h8');"],
  ])('leaves %s alone', (_, code) => {
    expect(textsIn(code)).toEqual([]);
  });

  test('names the line', () => {
    expect(findTexts(api, 'part.tsx', 'const a = 1;\n\nconst b = <p>Copied</p>;')).toEqual([
      { line: 3, text: 'Copied' },
    ]);
  });
});
