import { MeshBasicMaterial } from 'three';
import { expect, test } from 'vitest';
import { drawCondition, drawMark, markPlace } from './build/marks';
import { drawDesk, drawOutside } from './build/outside';
import { drawRooms } from './build/rooms';
import { drawShell } from './build/shell';
import { buildCast } from './cast';
import { VIEWS } from './framing';
import { Kit } from './kit';
import { planHistory, planLayout, planLook } from './plan';
import { scenarios } from './preview/scenarios';
import { Rig } from './rig';
import type { WorldState } from './types';

const MOST_TRIANGLES = 30_000;
/** Rain, and every sheet of paper and ball of cotton there is. */
const PARTICLES = 440 + 100 * 4 + 72 * 72;

function build(state: WorldState) {
  const layout = planLayout(state.seed);
  const history = planHistory(state.decisions);
  const outer = new Kit();
  drawShell(outer, layout);
  drawOutside(outer, layout);
  drawDesk(outer, layout);
  const kit = new Kit(VIEWS);
  drawRooms(kit, layout);
  drawCondition(kit, layout, planLook(state, layout), history);
  for (const mark of history.marks) {
    kit.at(...markPlace(layout, mark), () => drawMark(kit, layout, mark));
  }
  const rig = new Rig();
  buildCast(rig, layout);
  return [
    outer.geometry(),
    kit.geometry(),
    outer.haloGeometry(kit),
    rig.build(new MeshBasicMaterial()).geometry,
  ];
}

const vertices = (state: WorldState) =>
  build(state).map((geometry) => geometry.getAttribute('position').array);

test('the same state builds the same shapes, down to the last vertex', () => {
  const state = { ...scenarios['day-30'], seed: 11 };
  expect(vertices(state)).toEqual(vertices(state));
});

test('no company, however old, outgrows the triangle budget', () => {
  const heaviest = Array.from({ length: 40 }, (_, seed) => {
    const corners = vertices({ ...scenarios['day-60'], seed }).reduce((sum, { length }) => sum + length, 0);
    return corners / 9 + PARTICLES;
  });
  expect(Math.max(...heaviest)).toBeLessThan(MOST_TRIANGLES);
}); // prettier-ignore

test('every vertex is a real place', () => {
  for (const scenario of Object.values(scenarios)) {
    for (const array of vertices({ ...scenario, seed: 2 })) {
      expect(array.every(Number.isFinite)).toBe(true);
    }
  }
});
