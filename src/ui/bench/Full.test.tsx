import { expect, test, vi } from 'vitest';
import type { Outcome } from '../../engine/types';
import { compare } from '../../game/comparison';
import { show } from '../outcomes/test-support/page';
import { Full } from './Full';

vi.stubGlobal('requestAnimationFrame', (run: () => void) => setTimeout(run));

test('a long changed input says how much of it is left out', () => {
  const left: Outcome = { type: 'return', value: 'true', args: `["${'x'.repeat(2_232)}"]` };
  const result = { kind: 'same', input: '"y"', expected: left, actual: left } as const;
  const page = show(<Full match={{ kind: 'missed', result, comparison: compare(result) }} />);
  expect(page.textContent).toContain('… (1234 more characters)');
});
