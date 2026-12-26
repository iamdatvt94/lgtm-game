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
])('the sign for %s says %s', (name, sign) => {
  expect(roofName(name)).toBe(sign);
  expect(spell(sign).letters).toHaveLength(sign.length);
});

test('every name of the seeds fits on the roof as it is', () => {
  for (const seed of seeds) expect(roofName(companyName(seed))).toBe(companyName(seed));
});
