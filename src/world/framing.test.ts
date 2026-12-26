import { OrthographicCamera, Vector3 } from 'three';
import { expect, test } from 'vitest';
import { frame, viewFor } from './framing';
import { DEPTH, planLayout, STOREY } from './plan';

test('a low strip shows the floor where it happened', () => {
  expect(viewFor(1280, 96, 'shipped-clean')).toBe('middle');
  expect(viewFor(1280, 130)).toBe('middle');
  expect(viewFor(1280, 130, 'caught')).toBe('middle');
  expect(viewFor(1280, 130, 'shipped-bug')).toBe('middle');
  expect(viewFor(1280, 130, 'shipped-clean')).toBe('ground');
  expect(viewFor(1280, 130, 'blocked')).toBe('ground');
});

test('anything taller or narrower shows the whole company', () => {
  expect(viewFor(1280, 200, 'blocked')).toBe('company');
  expect(viewFor(360, 220)).toBe('company');
  expect(viewFor(360, 130, 'blocked')).toBe('company');
});

test('the whole floor fits, whatever the company', () => {
  const camera = new OrthographicCamera();
  for (let seed = 0; seed < 40; seed++) {
    const layout = planLayout(seed);
    frame(camera, layout, 'middle', 1280 / 96);
    for (const x of [0, layout.width]) {
      const { x: across, y: up } = new Vector3(x, STOREY, DEPTH).project(camera);
      expect(Math.abs(across)).toBeLessThan(1);
      expect(Math.abs(up)).toBeLessThan(1);
    }
  }
});
