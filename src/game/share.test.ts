import { expect, it } from 'vitest';
import { bug, clean } from './fixtures';
import { shareText } from './share';
import type { Shift } from './shift';

const proof = { input: '0', expected: '0', actual: '1' };
const shift: Shift = {
  status: 'finished',
  number: 12,
  queue: [clean('a'), bug('b'), bug('c'), clean('d'), bug('e'), clean('f')],
  results: [
    { decision: 'approved', misses: 0 },
    { decision: 'broken', misses: 1, proof },
    { decision: 'approved', misses: 0 },
    { decision: 'blocked', misses: 0 },
    { decision: 'blocked', misses: 0 },
  ],
  misses: 0,
};

it('has a symbol per request, the balance, the shift and the address', () => {
  expect(shareText(shift, 'https://example.test/')).toBe(
    'LGTM shift 12\n🟩🟨🟥🟥🟥⬛\nFinal balance: $213,000\nhttps://example.test/',
  );
});

it('names practice as practice', () => {
  expect(shareText({ ...shift, number: null }, '')).toMatch(/^LGTM practice shift\n/);
});

it('contains no spoilers', () => {
  const text = shareText(shift, '');
  for (const { title, incident, explanation } of shift.queue) {
    expect(text).not.toContain(title);
    expect(text).not.toContain(explanation);
    if (incident) expect(text).not.toContain(incident);
  }
});
