import type { Kit, Point } from '../kit';
import {
  GREEN,
  INK,
  LEAF,
  mugColour,
  PAPER,
  PINK,
  STEEL,
  WOOD,
  WOOD_DARK,
  YELLOW,
} from '../palette';
import { DEPTH, STOREY, type Layout } from '../plan';
import { random } from '../random';
import { spell } from './lettering';
import { drawPlant } from './rooms';

/** Top of the desk the model stands on. */
export const DESK_Y = -0.42;
export const VAN = { x: 2.05, z: 0.95 } as const;

/** On the corner of the tower that is easiest to see. */
export function beaconPlace({ storeys }: Layout): Point {
  const [, upper, tower] = storeys;
  const x = tower!.x === upper!.x ? tower!.x + tower!.width - 0.3 : tower!.x + 0.3;
  return [x, 3 * STOREY, DEPTH - 0.05];
}

/** The base is a stack of the same three copies the paperwork is printed on. */
export function drawOutside(kit: Kit, layout: Layout): void {
  const { width } = layout;
  const [beaconX, beaconY, beaconZ] = beaconPlace(layout);
  kit.halo(beaconX, beaconY + 0.2, beaconZ, 2.4, 0x8c1218, 'beacon');
  const west = -1.3;
  const east = width + 3.9;
  const north = -2.4;
  const south = DEPTH + 1.75;
  const [x, z] = [(west + east) / 2, (north + south) / 2];
  const size = (height: number): Point => [east - west, height, south - north];
  kit.box(x + 0.22, DESK_Y, z + 0.22, size(0.12), PINK, 0.02);
  kit.box(x + 0.11, DESK_Y + 0.12, z + 0.11, size(0.12), YELLOW, 0.02);
  kit.box(x, DESK_Y + 0.24, z, size(0.14), PAPER, 0.02);

  const ground = 0x3f6157;
  kit.box(x, -0.045, z, [east - west - 0.3, 0.02, south - north - 0.3], ground);
  // Pavement along the front, road at the edge.
  kit.box(x, -0.03, DEPTH + 0.42, [east - west - 0.3, 0.03, 0.84], 0x9db3a6);
  kit.box(x, -0.028, DEPTH + 1.22, [east - west - 0.3, 0.01, 0.72], 0x2d4841);
  for (let dash = 0; dash < 13; dash++) {
    kit.box(west + 0.8 + dash * 1.15, -0.02, DEPTH + 1.22, [0.5, 0.006, 0.05], PAPER);
  }
  // The van's bay.
  kit.box(width + VAN.x + 0.05, -0.03, VAN.z, [3.1, 0.012, 1.5], 0x2d4841);
  for (const edge of [-0.75, 0.75]) {
    kit.box(width + VAN.x + 0.05, -0.02, VAN.z + edge, [3, 0.008, 0.05], YELLOW);
  }
  for (const [lampX, lampZ] of [[-0.75, DEPTH + 0.55], [width + 0.9, DEPTH + 0.55]] as const) {
    kit.lathe(lampX, 0, lampZ, [[0.09, 0], [0.035, 0.12], [0.025, 1.55], [0, 1.55]], INK, 7);
    kit.lathe(lampX, 1.5, lampZ, [[0.05, 0], [0.13, 0.05], [0.13, 0.22], [0, 0.22]], [0xffd694, 1.7, 'always'], 8);
    kit.lathe(lampX, 1.71, lampZ, [[0.17, 0], [0.03, 0.12], [0, 0.12]], INK, 8);
    kit.halo(lampX, 1.6, lampZ, 1.15, 0x6b4a1c, 'always');
    kit.halo(lampX, 0.05, lampZ, 1.3, 0x2c2110, 'always');
  }
  const street = random(layout.seed, 'street');
  for (let bush = 0; bush < 4; bush++) {
    const bushX = 0.8 + bush * (width / 4) + street.between(0, 0.8);
    kit.box(bushX, 0, DEPTH + 0.36, [0.72, 0.12, 0.24], WOOD_DARK, 0.02);
    for (let ball = 0; ball < 3; ball++) {
      kit.ball(bushX - 0.22 + ball * 0.22, 0.05, DEPTH + 0.36, street.between(0.1, 0.15), LEAF, 1, 6);
    }
  }
  drawPlant(kit, width + 0.55, 0, 2.55, 1.2, layout.seed + 7);
} // prettier-ignore

/** Real things on the reviewer's desk. They are what makes the company small. */
export function drawDesk(kit: Kit, layout: Layout): void {
  const { width, mug } = layout;
  kit.at(-5.4, DESK_Y, 0.2, () => {
    const colour = mugColour(mug);
    kit.lathe(0, 0, 0, [[1.3, 0], [1.45, 0.12], [1.5, 3.1], [1.38, 3.18], [1.3, 3.05], [1.28, 2.55], [0, 2.55]], colour, 22, true);
    kit.cylinder(0, 2.5, 0, 1.29, 0.09, 0x3a2016, 22);
    const handle = Array.from({ length: 9 }, (_, step): Point => {
      const angle = -Math.PI / 2 + (step / 8) * Math.PI;
      return [-1.4 - Math.cos(angle) * 0.9, 1.6 + Math.sin(angle) * 0.95, 0];
    });
    handle.slice(1).forEach((point, index) => kit.bar(handle[index]!, point, 0.3, colour));
    // LGTM, printed on the side that faces the viewer.
    kit.at(0, 1.1, 0, () => drawWord(kit, 'LGTM', 1.51, GREEN), { ry: 0.3 });
  });

  kit.at(-10.2, DESK_Y, 0.6, () => {
    drawForms(kit, 7);
    kit.at(0.2, 0.44, 0.2, () => {
      // A bulldog clip keeps the approvals together.
      kit.box(-0.4, 0, -1.9, [1.3, 0.34, 0.4], INK, 0.05);
      kit.bar([-0.8, 0.3, -1.9], [-0.7, 0.4, -2.9], 0.07, STEEL);
      kit.bar([0, 0.3, -1.9], [-0.1, 0.4, -2.9], 0.07, STEEL);
    });
  }, { ry: 0.2 });

  kit.at(-7.4, DESK_Y, 4.3, () => {
    kit.at(0, 0.2, 0, () => {
      kit.lathe(0, 0, 0, [[0.2, 0], [0.2, 5.2], [0, 5.2]], YELLOW, 6);
      kit.lathe(0, 5.2, 0, [[0.21, 0], [0.21, 0.35], [0, 0.35]], STEEL, 6);
      kit.lathe(0, 5.55, 0, [[0.19, 0], [0.19, 0.35], [0, 0.4]], PINK, 6);
      kit.lathe(0, -0.6, 0, [[0, 0], [0.06, 0.18], [0.2, 0.6]], WOOD, 6);
      kit.lathe(0, -0.61, 0, [[0, 0], [0.065, 0.19]], INK, 6);
    }, { rz: -Math.PI / 2, rx: 0 });
  }, { ry: 0.28 });

  // The stamp, waiting on its pad.
  kit.at(width + 6.9, DESK_Y, 0.4, () => {
    kit.box(0, 0, 0, [3.1, 0.3, 2.2], INK, 0.08);
    kit.box(0, 0.24, 0, [2.7, 0.1, 1.8], GREEN, 0.03);
    kit.at(0.1, 0.34, 0, () => {
      kit.box(0, 0, 0, [2.1, 0.22, 1.2], 0x2a7a68, 0.03);
      kit.box(0, 0.2, 0, [2.2, 0.42, 1.3], WOOD, 0.08);
      kit.lathe(0, 0.6, 0, [[0.42, 0], [0.26, 0.35], [0.24, 0.9], [0.46, 1.5], [0.5, 1.95], [0.3, 2.3], [0, 2.38]], 0x9a5f3a, 16, true);
    }, { ry: 0.12 });
  }, { ry: -0.25 });

  kit.at(width + 11.4, DESK_Y, 0.9, () => drawForms(kit, 3), { ry: -0.35 });

  // A paper clip, for scale.
  kit.at(width + 5.2, DESK_Y + 0.05, 3.7, () => {
    const wire: Point[] = [[0, 0, 0], [1.5, 0, 0], [1.75, 0, 0.25], [1.5, 0, 0.5], [-0.2, 0, 0.5], [-0.4, 0, 0.3], [-0.2, 0, 0.12], [1.3, 0, 0.12]];
    wire.slice(1).forEach((point, index) => kit.bar(wire[index]!, point, 0.07, 0xc9d6cf));
  }, { ry: 0.4 });
  kit.box(width + 9.4, DESK_Y, 3.4, [1.5, 0.42, 0.75], PINK, 0.1);
} // prettier-ignore

/** A pad of forms like the ones on the page. */
function drawForms(kit: Kit, copies: number): void {
  const colours = [PINK, YELLOW, PAPER];
  for (let copy = 0; copy < copies; copy++) {
    kit.at((copy % 3) * -0.05, copy * 0.07, (copy % 2) * 0.05, () =>
      kit.box(0, 0, 0, [3.6, 0.065, 4.6], colours[(copy + 3 - (copies % 3)) % 3]!),
      { ry: (copy % 3) * 0.02 });
  }
  const top = copies * 0.07 + 0.005;
  kit.box(-0.5, top, -1.75, [2.1, 0.01, 0.24], GREEN);
  kit.box(0, top, -1.4, [3, 0.01, 0.05], GREEN);
  for (let line = 0; line < 8; line++) {
    kit.box(-0.1 - (line % 3) * 0.2, top, -1 + line * 0.34, [2.8 - (line % 3) * 0.4, 0.01, 0.07], 0x8fb3a8);
  }
} // prettier-ignore

/** Letters wrapped around a drum of the given radius. */
function drawWord(kit: Kit, word: string, radius: number, colour: number): void {
  const dot = 0.15;
  const { columns, letters } = spell(word);
  for (const { left, strokes } of letters) {
    for (const [column, row, rows] of strokes) {
      const along = (left + column - (columns - 1) / 2) * dot;
      kit.at(0, 0, 0, () => kit.box(0, row * dot, radius, [dot, dot * rows, 0.05], colour), {
        ry: along / radius,
      });
    }
  }
}
