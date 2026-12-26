import { expect, test } from 'vitest';
import { spell } from './build/lettering';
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
