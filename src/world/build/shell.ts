import type { Kit, Point } from '../kit';
import { GREEN, INK, PAPER, STEEL, STEEL_DARK, WOOD, WOOD_DARK } from '../palette';
import { DEPTH, ROOMS, SLAB, STOREY, type Layout, type Room } from '../plan';
import { random } from '../random';

export const INSIDE = STOREY - SLAB;
const WALL = 0.12;
const CELL = 0.3;
/** Keeps painted surfaces clear of the card they are painted on. */
const LIFT = 0.008;
const NIGHT = 0x2c5a63;

export interface Interior {
  kit: Kit;
  width: number;
  /** Marks where something stands, so the floor darkens around it. */
  stand(x: number, z: number, width: number, depth: number): void;
}

type Floor = 'planks' | 'tiles' | 'concrete';

/** Draws a room's walls, whatever `furnish` puts in it, and then the floor beneath. */
export function drawRoom(
  kit: Kit,
  { kind, x, y, width }: Room,
  colours: { wall: number; dado: number; floor: number },
  floor: Floor,
  furnish: (interior: Interior) => void,
): void {
  kit.at(x, y, 0, () => {
    const feet: Point[][] = [];
    kit.tile(width / 2, 0, LIFT, width, 0.6, colours.dado);
    kit.tile(width / 2, 0.6, LIFT, width, INSIDE - 0.6, colours.wall);
    kit.box(width / 2, 0.58, 0.02, [width, 0.05, 0.05], PAPER);
    kit.box(width / 2, 0, 0.02, [width, 0.1, 0.05], colours.dado);
    furnish({
      kit,
      width,
      stand: (px, pz, w, d) => feet.push([[px, 0, pz], [w / 2, 0, d / 2]]), // prettier-ignore
    });
    drawFloor(kit, kind, width, colours.floor, floor, feet);
  });
}

function drawFloor(
  kit: Kit,
  key: string,
  width: number,
  colour: number,
  floor: Floor,
  feet: readonly Point[][],
): void {
  const grain = random(key, 'floor');
  const shade = (x: number, z: number) =>
    feet.reduce((light, [centre, half]) => {
      const gap = Math.hypot(
        Math.max(0, Math.abs(x - centre![0]) - half![0]),
        Math.max(0, Math.abs(z - centre![2]) - half![2]),
      );
      return light * Math.min(1, 0.5 + gap * 1.6);
    }, 1);
  const columns = Math.round(width / CELL);
  const step = width / columns;
  for (let row = 0; row < DEPTH / CELL; row++) {
    let tone = 1;
    for (let column = 0; column < columns; column++) {
      if (floor === 'planks' && (column + row * 3) % 7 === 0) tone = grain.between(0.8, 1.08);
      if (floor === 'tiles') tone = ((column >> 1) + (row >> 1)) % 2 ? 1 : 0.7;
      if (floor === 'concrete') tone = grain.between(0.94, 1.02);
      const [x0, x1, z0, z1] = [column * step, (column + 1) * step, row * CELL, (row + 1) * CELL];
      const corners: Point[] = [[x0, LIFT, z1], [x1, LIFT, z1], [x1, LIFT, z0], [x0, LIFT, z0]]; // prettier-ignore
      kit.poly(corners, colour, corners.map(([x, , z]) => tone * shade(x, z))); // prettier-ignore
    }
  }
}

/** A window in the back wall, looking out at the dark. */
export function drawWindow(kit: Kit, x: number, y: number, width: number, height: number): void {
  kit.box(x, y, 0.02, [width + 0.14, height + 0.14, 0.05], PAPER, 0.015);
  kit.box(x, y + 0.07, 0.035, [width, height, 0.04], [NIGHT, 0.25, 'always']);
  kit.box(x, y + 0.07, 0.05, [0.035, height, 0.04], PAPER);
  kit.box(x, y + 0.05 + height / 2, 0.05, [width, 0.035, 0.04], PAPER);
  kit.box(x, y - 0.03, 0.08, [width + 0.22, 0.05, 0.16], PAPER, 0.01);
}

export function drawShell(kit: Kit, layout: Layout): void {
  const { storeys } = layout;
  storeys.forEach(({ x, width }, level) => {
    const y = level * STOREY;
    const middle = x + width / 2;
    // Cut edges stay paper-white: the section through the model is its outline.
    kit.box(middle, y, -WALL / 2, [width + WALL * 2, INSIDE, WALL], PAPER);
    kit.box(x - WALL / 2, y, DEPTH / 2, [WALL, INSIDE, DEPTH], PAPER);
    kit.box(x + width + 0.03, y, DEPTH - 0.03, [0.09, INSIDE, 0.09], PAPER, 0.02);
    kit.box(x + width + 0.03, y, 0.03, [0.09, INSIDE, 0.12], PAPER);
    // The slab above, which is also the floor of whatever stands on it.
    kit.box(middle, y + INSIDE, DEPTH / 2, [width + 0.3, SLAB, DEPTH + 0.3], PAPER, 0.03);
    kit.box(middle, y + INSIDE - 0.05, DEPTH + 0.02, [width + 0.1, 0.06, 0.06], GREEN);
  });

  for (const kind of ROOMS) {
    const { x, y } = layout.rooms[kind];
    const level = Math.round(y / STOREY);
    if (x <= storeys[level]!.x) continue;
    kit.box(x, y, 0.4, [0.1, INSIDE, 0.8], PAPER);
    kit.box(x, y + INSIDE - 0.3, 1.3, [0.1, 0.3, 1], PAPER);
  }

  drawTerraces(kit, layout);
  drawTowerRoof(kit, layout);
}

/** The parts of each roof that nothing stands on. */
export function terraces({ storeys }: Layout): { x: number; y: number; width: number }[] {
  return storeys.slice(0, 2).flatMap((below, level) => {
    const above = storeys[level + 1]!;
    const y = (level + 1) * STOREY;
    const left = { x: below.x, y, width: above.x - below.x };
    const rightX = above.x + above.width;
    const right = { x: rightX, y, width: below.x + below.width - rightX };
    return [left, right].filter(({ width }) => width > 0.6);
  });
}

function drawTerraces(kit: Kit, layout: Layout): void {
  for (const { x, y, width } of terraces(layout)) {
    const middle = x + width / 2;
    for (let plank = 0; plank < 9; plank++) {
      const z = 0.16 + plank * 0.297;
      kit.box(middle, y, z, [width - 0.1, 0.03, 0.27], plank % 3 ? WOOD : 0xa9734a);
    }
    for (const z of [0.02, DEPTH - 0.02]) {
      kit.box(middle, y + 0.36, z, [width - 0.06, 0.035, 0.035], STEEL_DARK);
      const posts = Math.max(2, Math.round(width / 0.8));
      for (let post = 0; post <= posts; post++) {
        kit.box(x + 0.06 + ((width - 0.12) * post) / posts, y, z, [0.03, 0.37, 0.03], STEEL_DARK);
      }
    }
  }
}

function drawTowerRoof(kit: Kit, { storeys, towerRoof }: Layout): void {
  const { x, width } = storeys[2]!;
  const y = 3 * STOREY;
  kit.at(x + width / 2, y, DEPTH / 2, () => {
    const half = width / 2 + 0.15;
    const deep = DEPTH / 2 + 0.15;
    if (towerRoof === 'gable') {
      const ridge = 0.85;
      kit.poly([[-half, 0, deep], [half, 0, deep], [half, ridge, 0], [-half, ridge, 0]], GREEN);
      kit.poly([[half, 0, -deep], [-half, 0, -deep], [-half, ridge, 0], [half, ridge, 0]], GREEN);
      kit.poly([[half, 0, deep], [half, 0, -deep], [half, ridge, 0]], PAPER);
      kit.poly([[-half, 0, -deep], [-half, 0, deep], [-half, ridge, 0]], PAPER);
      for (let row = 1; row < 6; row++) {
        const amount = row / 6;
        kit.at(0, amount * ridge, deep * (1 - amount), () =>
          kit.box(0, -0.01, 0.01, [width + 0.34, 0.035, 0.05], 0x1d6b5c),
        );
      }
      kit.box(0, ridge - 0.04, 0, [width + 0.36, 0.08, 0.12], PAPER, 0.02);
      kit.box(-width / 4, 0.4, -0.4, [0.32, 0.8, 0.32], PAPER, 0.03);
      kit.box(-width / 4, 1.18, -0.4, [0.4, 0.08, 0.4], INK, 0.02);
    } else if (towerRoof === 'sawtooth') {
      const teeth = 3;
      const tooth = (half * 2) / teeth;
      for (let index = 0; index < teeth; index++) {
        const from = -half + index * tooth;
        const to = from + tooth;
        kit.poly([[from, 0, deep], [to, 0, deep], [to, 0.6, deep]], PAPER);
        kit.poly([[to, 0, -deep], [from, 0, -deep], [to, 0.6, -deep]], PAPER);
        kit.poly([[from, 0, deep], [to, 0.6, deep], [to, 0.6, -deep], [from, 0, -deep]], GREEN);
        kit.poly([[to, 0, deep], [to, 0, -deep], [to, 0.6, -deep], [to, 0.6, deep]], [
          0xffd694,
          0.5,
          'office',
        ]);
        for (let bar = 0; bar < 5; bar++) {
          kit.box(to, 0, -deep + 0.03 + (bar * (deep * 2 - 0.06)) / 4, [0.05, 0.62, 0.05], PAPER);
        }
      }
    } else {
      kit.box(0, 0, 0, [width + 0.3, 0.12, DEPTH + 0.3], PAPER, 0.03);
      kit.box(0, 0.1, 0, [width, 0.03, DEPTH], 0x51756a);
      kit.at(width / 4, 0.12, -0.2, () => {
        for (const [px, pz] of [[-0.35, -0.35], [0.35, -0.35], [-0.35, 0.35], [0.35, 0.35]] as const) {
          kit.bar([px * 1.1, 0, pz * 1.1], [px * 0.8, 0.45, pz * 0.8], 0.06, STEEL_DARK);
        }
        kit.lathe(0, 0.42, 0, [[0, 0], [0.55, 0], [0.52, 0.8], [0, 0.8]], WOOD, 12);
        for (const hoop of [0.14, 0.62]) kit.cylinder(0, 0.42 + hoop, 0, 0.56, 0.05, STEEL_DARK, 12);
        kit.lathe(0, 1.22, 0, [[0.62, 0], [0, 0.34]], GREEN, 12);
      });
      kit.box(-width / 4, 0.12, 0.3, [0.8, 0.42, 0.6], STEEL, 0.04);
      kit.cylinder(-width / 4, 0.54, 0.3, 0.2, 0.04, STEEL_DARK);
      kit.bar([-width / 2.4, 0.1, -0.9], [-width / 2.4, 1.2, -0.9], 0.035, WOOD_DARK);
      for (const rung of [0.7, 0.9, 1.1]) {
        kit.box(-width / 2.4, rung, -0.9, [0.6 - rung * 0.3, 0.025, 0.025], WOOD_DARK);
      }
    }
  });
} // prettier-ignore
