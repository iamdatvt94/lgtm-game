import * as fc from 'fast-check';
import { expect, test } from 'vitest';
import { roofName, spell } from './build/lettering';
import { companyName } from './name';
import { planLayout } from './plan';

const seeds = Array.from({ length: 500 }, (_, seed) => seed);

test('the sign and the page show the same name', () => {
  for (const seed of seeds) expect(planLayout(seed).name).toBe(companyName(seed));
});

test('every name can be spelled, and there are plenty of them', () => {
  const names = new Set(seeds.map(companyName));
  expect(names.size).toBeGreaterThan(40);
  for (const name of names) expect(spell(name).letters).toHaveLength(name.length);
});

test('no company has a name that is rude in some language', () => {
  const refused = ['BITETTE', 'BITCH', 'SHIT', 'NIQUE'];
  const names = new Set(Array.from({ length: 5000 }, (_, seed) => companyName(seed)));
  for (const name of names) {
    expect(
      refused.filter((word) => name.includes(word)),
      name,
    ).toEqual([]);
  }
});

test.each([
  ['BITBARN', 'BITBARN'],
  ['Halloway Paper Company', 'HALLOWAY'],
  ['Zoë’s Đặng Ltd.', 'ZOES DANG'],
  ['Straße 9', 'STRASSE 9'],
  ['Internationalisation', 'INTERNATIONA'],
  ['株式会社 🦆', 'LGTM'],
  ['<b>x</b>', 'B X B'],
  ['Vercel', 'VERCEL'],
  ['JQV', 'JQV'],
])('the sign for %s says %s', (name, sign) => {
  expect(roofName(name)).toBe(sign);
  expect(spell(sign).letters).toHaveLength(sign.length);
});

test('every name of the seeds fits on the roof as it is', () => {
  for (const seed of seeds) expect(roofName(companyName(seed))).toBe(companyName(seed));
});

test('the sign maker has every plain capital and digit, each of its own shape', () => {
  const all = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  const shapes = [...all].map((letter) => JSON.stringify(spell(letter)));
  expect(shapes).toHaveLength(36);
  // The letter O and the digit 0 look the same on this sign.
  expect(new Set(shapes).size).toBe(35);
});

test('whatever the name, the sign can be spelled', async () => {
  await fc.assert(
    fc.property(fc.string({ unit: 'binary' }), (name) => {
      const sign = roofName(name);
      expect(sign.length).toBeGreaterThan(0);
      expect(sign.length).toBeLessThanOrEqual(12);
      expect(spell(sign).letters).toHaveLength(sign.length);
    }),
    { numRuns: 1000 },
  );
});
