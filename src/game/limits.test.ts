import { describe, expect, it } from 'vitest';
import { MAX_INPUT_LENGTH } from './log';
import { MAX_NAME_LENGTH } from './name';
import { isPlainText } from './text';

/**
 * The numbers here are written out, not read from the code. A saved log or name must mean the same
 * in every later build, so a change to one of them has to be made on purpose, here as well.
 */
describe('limits of saved text', () => {
  it('keeps an input of at most 200 code units', () => {
    expect(MAX_INPUT_LENGTH).toBe(200);
  });

  it('keeps a company name of at most 32 code units', () => {
    expect(MAX_NAME_LENGTH).toBe(32);
  });

  it('accepts text up to the length given, and not one code unit more', () => {
    expect(isPlainText('a'.repeat(200), 200)).toBe(true);
    expect(isPlainText('a'.repeat(201), 200)).toBe(false);
    expect(isPlainText('', 0)).toBe(true);
  });

  it('refuses exactly the control characters, DEL and the two line separators', () => {
    const refused: number[] = [];
    for (let code = 0; code <= 0xffff; code++) {
      if (!isPlainText(String.fromCharCode(code), 1)) refused.push(code);
    }
    const expected: number[] = [];
    for (let code = 0x00; code <= 0x1f; code++) expected.push(code);
    for (let code = 0x7f; code <= 0x9f; code++) expected.push(code);
    expected.push(0x2028, 0x2029);
    expect(refused).toEqual(expected);
  });
});
