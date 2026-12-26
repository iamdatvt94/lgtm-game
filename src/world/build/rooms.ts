import type { Kit, Paint } from '../kit';
import {
  CARD,
  GREEN,
  INK,
  LAMP,
  LEAF,
  LEAF_DARK,
  PAPER,
  PINK,
  scheme,
  SCREEN,
  STEEL,
  STEEL_DARK,
  WOOD,
  WOOD_DARK,
  YELLOW,
} from '../palette';
import { DEPTH, type Layout, type RoomKind } from '../plan';
import { random } from '../random';
import { drawRoom, drawWindow, INSIDE, type Interior } from './shell';

/** Furniture that later marks have to line up with. */
export const RACKS = { 'rack-left': 0.62, 'rack-right': 2.72 } as const;
export const BELT = { x: 2.55, z: 0.95, top: 0.55 } as const;
export const OFFICE_DESK_Z = 1.75;
export const DESK_TOP = 0.46;
export const CASE = { x: 1.45, z: 0.42, columns: 5, shelf: 0.38 } as const;

/** Where a jar sits in the display case, relative to the lab. */
export function jarPlace(slot: number): [x: number, y: number, z: number] {
  const row = Math.floor(slot / CASE.columns);
  return [CASE.x - 0.84 + (slot % CASE.columns) * 0.42, 0.86 - row * CASE.shelf, CASE.z + 0.02];
}

export function drawRooms(kit: Kit, layout: Layout): void {
  const colours = scheme(layout.scheme);
  const { rooms, seed } = layout;
  drawRoom(kit, rooms.server, { ...colours, wall: 0x6f9188, floor: 0x86a59c }, 'tiles', drawServer);
  drawRoom(kit, rooms.archive, colours, 'planks', (room) => drawArchive(room, seed));
  drawRoom(kit, rooms.shipping, { ...colours, floor: 0x9aa69c }, 'concrete', drawShipping);
  drawRoom(kit, rooms.agents, colours, 'planks', (room) => drawAgents(room, layout));
  drawRoom(kit, rooms.lab, { ...colours, floor: 0xd8ddc9 }, 'tiles', drawLab);
  drawRoom(kit, rooms.office, { ...colours, wall: 0xe6c793 }, 'planks', (room) =>
    drawOffice(room, seed),
  );
}

/** A pendant or tube on the ceiling, matching where the shader puts the room's light. */
function ceilingLamp({ kit, width }: Interior, room: RoomKind, colour: number): void {
  const length = width * 0.4;
  kit.box(width / 2, INSIDE - 0.12, 1.35, [length + 0.1, 0.08, 0.16], PAPER, 0.02);
  kit.box(width / 2, INSIDE - 0.15, 1.35, [length, 0.04, 0.1], [colour, 1.6, room]);
  kit.halo(width / 2, INSIDE - 0.2, 1.35, 0.9, 0x4a3820, room);
}

export function drawRack(kit: Kit, x: number, room: RoomKind, body: number, seed: number): void {
  const blink = random('rack', seed);
  kit.box(x, 0, 0.42, [0.92, 1.42, 0.62], body, 0.03);
  for (let unit = 0; unit < 6; unit++) {
    const y = 0.1 + unit * 0.21;
    kit.box(x, y, 0.735, [0.78, 0.17, 0.03], INK);
    for (let light = 0; light < 5; light++) {
      if (blink() < 0.3) continue;
      const paint: Paint = [blink() < 0.75 ? SCREEN : YELLOW, 1.5, room];
      kit.tile(x - 0.3 + light * 0.1, y + 0.06, 0.755, 0.055, 0.05, paint);
    }
    kit.tile(x + 0.27, y + 0.045, 0.755, 0.16, 0.08, STEEL_DARK);
  }
  kit.halo(x, 0.7, 0.85, 0.75, 0x0d3a2b, room);
}

function drawServer(room: Interior): void {
  const { kit, width, stand } = room;
  // The other two racks can burn, so they are drawn with the marks.
  for (const x of [...Object.values(RACKS), 1.67]) stand(x, 0.42, 0.92, 0.62);
  drawRack(kit, 1.67, 'server', STEEL_DARK, 1);
  kit.box(width / 2, INSIDE - 0.24, 0.45, [width - 0.2, 0.05, 0.4], STEEL);
  for (const [index, colour] of [YELLOW, GREEN, PINK].entries()) {
    kit.box(width / 2, INSIDE - 0.19, 0.33 + index * 0.1, [width - 0.2, 0.06, 0.06], colour);
  }
  for (const x of [0.62, 1.67, 2.72]) {
    kit.bar([x + 0.2, 1.4, 0.4], [x + 0.2, INSIDE - 0.2, 0.4], 0.06, x === 1.67 ? YELLOW : GREEN);
  }
  stand(0.45, 1.75, 0.5, 0.5);
  kit.box(0.45, 0, 1.75, [0.5, 0.62, 0.5], PAPER, 0.04);
  kit.box(0.45, 0.62, 1.75, [0.4, 0.03, 0.4], STEEL_DARK);
  kit.lathe(
    0.45,
    0.65,
    1.75,
    [
      [0.05, 0],
      [0.16, 0.03],
      [0.16, 0.06],
      [0, 0.06],
    ],
    STEEL,
  );
  ceilingLamp(room, 'server', 0xc8fff0);
}

function drawArchive(room: Interior, seed: number): void {
  const { kit, width, stand } = room;
  const files = random(seed, 'files');
  const across = width - 0.3;
  stand(width / 2, 0.25, across, 0.4);
  kit.box(width / 2, 0, 0.06, [across, 1.5, 0.05], WOOD_DARK);
  for (const x of [0.17, width / 2, width - 0.17]) {
    kit.box(x, 0, 0.25, [0.05, 1.5, 0.4], WOOD);
  }
  for (let shelf = 0; shelf < 4; shelf++) {
    const y = 0.04 + shelf * 0.37;
    kit.box(width / 2, y, 0.25, [across, 0.04, 0.4], WOOD);
    if (shelf === 3) continue;
    let x = 0.25;
    while (x < width - 0.3) {
      const thick = files.between(0.07, 0.13);
      const near = Math.abs(x - width / 2) < 0.12;
      if (files() < 0.88 && !near) {
        const colour = files.pick([PAPER, YELLOW, PINK, GREEN, 0x7fa595, CARD]);
        kit.box(x, y + 0.04, 0.28, [thick, files.between(0.22, 0.29), 0.28], colour);
      }
      x += thick + 0.015;
    }
  }
  ceilingLamp(room, 'archive', LAMP);
}

function drawShipping(room: Interior): void {
  const { kit, width, stand } = room;
  // The belt runs out of the open right-hand side, to the van.
  const from = 1.25;
  const length = width - from + 0.25;
  stand(from + length / 2, BELT.z, length, 0.7);
  kit.box(from + length / 2, 0.34, BELT.z, [length, 0.17, 0.74], STEEL_DARK, 0.03);
  kit.box(from + length / 2, 0.51, BELT.z, [length - 0.08, 0.04, 0.6], INK);
  kit.box(from + length / 2, 0.44, BELT.z + 0.38, [length, 0.05, 0.03], YELLOW);
  for (let leg = 0; leg < 4; leg++) {
    const x = from + 0.2 + (leg * (length - 0.4)) / 3;
    for (const z of [-0.28, 0.28]) kit.box(x, 0, BELT.z + z, [0.07, 0.36, 0.07], STEEL);
  }
  // The scanner arch every parcel goes through.
  for (const z of [-0.42, 0.42]) kit.box(2.05, 0.5, BELT.z + z, [0.4, 0.68, 0.08], PAPER, 0.02);
  kit.box(2.05, 1.14, BELT.z, [0.44, 0.16, 0.94], GREEN, 0.03);
  kit.box(2.05, 1.18, BELT.z + 0.475, [0.2, 0.07, 0.02], [SCREEN, 1.4, 'shipping']);

  const box = (x: number, y: number, z: number, size: number, turn = 0) =>
    kit.at(x, y, z, () => {
      kit.box(0, 0, 0, [size * 1.2, size, size], CARD, 0.02);
      kit.box(0, 0, 0, [size * 0.22, size + 0.008, size + 0.01], PAPER);
    }, { ry: turn }); // prettier-ignore
  stand(0.55, 0.5, 0.8, 0.6);
  box(0.45, 0, 0.5, 0.46);
  box(0.5, 0.46, 0.48, 0.34, 0.2);
  box(0.98, 0, 0.45, 0.32, -0.15);
  kit.box(3.1, 0.95, 0.03, [1, 0.6, 0.04], WOOD, 0.01);
  for (const [index, colour] of [PAPER, YELLOW, PINK, PAPER].entries()) {
    kit.tile(2.76 + index * 0.22, 1.05 + (index % 2) * 0.1, 0.06, 0.16, 0.22, colour);
  }
  for (let stripe = 0; stripe < 8; stripe++) {
    const x = 0.2 + stripe * (width / 8);
    kit.box(x, 0.001, DEPTH - 0.12, [0.26, 0.01, 0.12], stripe % 2 ? INK : YELLOW);
  }
  ceilingLamp(room, 'shipping', LAMP);
}

function drawAgents(room: Interior, { robots, seed }: Layout): void {
  const { kit, width, stand } = room;
  const clutter = random(seed, 'clutter');
  drawWindow(kit, 1.78, 0.7, 0.7, 0.7);
  drawWindow(kit, 3.32, 0.7, 0.7, 0.7);
  for (const robot of robots) {
    if (!robot.desk) continue;
    kit.at(robot.x, 0, robot.z + 0.52, () => {
      stand(robot.x, robot.z + 0.52, 1.12, 0.48);
      kit.box(0, DESK_TOP - 0.06, 0, [1.18, 0.06, 0.5], WOOD, 0.02);
      kit.box(-0.5, 0, 0, [0.08, DESK_TOP - 0.06, 0.42], PAPER);
      kit.box(0.4, 0, 0, [0.28, DESK_TOP - 0.06, 0.42], GREEN, 0.02);
      kit.tile(0.4, 0.2, 0.215, 0.1, 0.03, PAPER);
      // The screen is turned enough for both the robot and the viewer to see it.
      kit.at(-0.36, DESK_TOP, 0.02, () => {
        kit.box(0, 0, 0, [0.06, 0.1, 0.06], INK);
        kit.box(0, 0.08, 0, [0.5, 0.34, 0.05], INK);
        kit.tile(0, 0.115, 0.03, 0.43, 0.27, [0x3aa57f, 0.8, 'agents']);
        for (let line = 0; line < 4; line++) {
          const long = clutter.between(0.1, 0.32);
          kit.tile(-0.18 + long / 2, 0.32 - line * 0.055, 0.034, long, 0.022, [
            line === 2 ? YELLOW : 0xe6ffe9,
            1.1,
            'agents',
          ]);
        }
      }, { ry: 0.75 }); // prettier-ignore
      kit.halo(-0.3, DESK_TOP + 0.25, 0.1, 0.55, 0x0f4a35, 'agents');
      const papers = 1 + Math.floor(clutter() * 4);
      for (let sheet = 0; sheet < papers; sheet++) {
        kit.at(0.36, DESK_TOP + sheet * 0.025, 0.04, () =>
          kit.box(0, 0, 0, [0.28, 0.022, 0.2], clutter.pick([PAPER, PAPER, YELLOW, PINK])),
          { ry: clutter.between(-0.25, 0.25) }); // prettier-ignore
      }
    });
  }
  // A rug, a cooler and a plant keep the front of the room lived in.
  const rug = clutter.pick([PINK, YELLOW, 0x7fa595]);
  kit.box(2.9, 0.012, 2.12, [2.5, 0.015, 0.9], rug);
  kit.box(2.9, 0.016, 2.12, [2.3, 0.015, 0.77], PAPER);
  kit.box(2.9, 0.02, 2.12, [2.14, 0.015, 0.61], rug);
  stand(0.32, 0.35, 0.34, 0.34);
  kit.box(0.32, 0, 0.35, [0.34, 0.6, 0.34], PAPER, 0.03);
  kit.lathe(0.32, 0.6, 0.35, [[0.08, 0], [0.15, 0.08], [0.15, 0.4], [0, 0.44]], [0x7fc4d6, 0.12, 'agents']); // prettier-ignore
  stand(width - 0.32, 0.4, 0.3, 0.3);
  drawPlant(kit, width - 0.32, 0, 0.4, 0.9, seed);
  ceilingLamp(room, 'agents', LAMP);
}

function drawLab(room: Interior): void {
  const { kit, width, stand } = room;
  // The display case for caught bugs, lit even when it is empty.
  stand(CASE.x, CASE.z, 2.2, 0.44);
  kit.box(CASE.x, 0, CASE.z - 0.24, [2.24, 1.24, 0.05], [0xf3e2ae, 0.3, 'lab']);
  for (const x of [-1.1, 1.1]) kit.box(CASE.x + x, 0, CASE.z, [0.06, 1.24, 0.48], WOOD_DARK);
  for (let shelf = 0; shelf < 4; shelf++) {
    kit.box(CASE.x, 0.055 + shelf * CASE.shelf, CASE.z, [2.2, 0.045, 0.46], WOOD);
  }
  kit.box(CASE.x, 1.22, CASE.z, [2.36, 0.07, 0.54], WOOD_DARK, 0.02);
  kit.halo(CASE.x, 1, 0.45, 1.3, 0x3a2c10, 'lab');
  // A bench with a microscope: somebody has to look at them.
  stand(width - 0.75, 1.75, 1, 0.5);
  kit.box(width - 0.75, 0.42, 1.75, [1.05, 0.06, 0.52], PAPER, 0.02);
  for (const x of [-0.45, 0.45]) kit.box(width - 0.75 + x, 0, 1.75, [0.07, 0.42, 0.44], STEEL);
  kit.at(width - 0.6, 0.48, 1.75, () => {
    kit.box(0, 0, 0, [0.22, 0.04, 0.24], INK, 0.01);
    kit.bar([0.07, 0.02, -0.06], [0.07, 0.3, -0.06], 0.05, INK);
    kit.bar([-0.06, 0.1, 0.04], [0.05, 0.38, -0.03], 0.075, PAPER);
  });
  kit.lathe(width - 1.05, 0.48, 1.75, [[0.09, 0], [0.09, 0.06], [0.03, 0.13], [0.03, 0.2], [0, 0.2]], [SCREEN, 0.5, 'lab']); // prettier-ignore
  ceilingLamp(room, 'lab', 0xfff0c8);
}

function drawOffice(room: Interior, seed: number): void {
  const { kit, width, stand } = room;
  const taste = random(seed, 'office');
  drawWindow(kit, width / 2 + 0.1, 0.66, 1.3, 0.8);
  // The desk stands sideways, so the reviewer is seen in profile against the window.
  stand(width / 2 + 0.35, OFFICE_DESK_Z, 1.5, 0.62);
  kit.at(width / 2 + 0.35, 0, OFFICE_DESK_Z, () => {
    kit.box(0, 0.5, 0, [1.55, 0.07, 0.66], WOOD_DARK, 0.02);
    kit.box(-0.62, 0, 0, [0.1, 0.5, 0.56], WOOD_DARK);
    kit.box(0.5, 0, 0, [0.4, 0.5, 0.56], WOOD_DARK, 0.02);
    for (const y of [0.08, 0.28]) {
      kit.box(0.5, y, 0.29, [0.32, 0.17, 0.02], WOOD, 0.01);
      kit.box(0.5, y + 0.07, 0.31, [0.09, 0.025, 0.02], YELLOW);
    }
    // The banker's lamp: the last light in the building.
    kit.lathe(0.42, 0.57, -0.14, [[0.11, 0], [0.1, 0.03], [0.02, 0.05], [0.02, 0.26], [0, 0.26]], YELLOW); // prettier-ignore
    kit.box(0.36, 0.8, -0.1, [0.42, 0.11, 0.2], [0x1c8a68, 0.85, 'office'], 0.045);
    kit.box(0.36, 0.79, -0.1, [0.34, 0.02, 0.14], [0xffe2a4, 2.6, 'office']);
    kit.halo(0.36, 0.74, 0.05, 1.05, 0x8a5a20, 'office');
    kit.box(-0.05, 0.57, 0.06, [0.36, 0.012, 0.42], PAPER);
    kit.box(-0.05, 0.582, -0.05, [0.26, 0.004, 0.03], GREEN);
    kit.box(-0.05, 0.582, 0.04, [0.26, 0.004, 0.02], 0x8fb3a8);
    kit.box(-0.05, 0.582, 0.11, [0.26, 0.004, 0.02], 0x8fb3a8);
    kit.lathe(0.62, 0.57, 0.2, [[0.05, 0], [0.055, 0.11], [0.045, 0.11], [0.04, 0.08], [0, 0.08]], PINK, 8); // prettier-ignore
  });
  stand(0.3, 0.32, 0.42, 0.36);
  kit.box(0.3, 0, 0.32, [0.42, 0.95, 0.4], STEEL, 0.02);
  for (const y of [0.06, 0.36, 0.66]) {
    kit.box(0.3, y, 0.53, [0.34, 0.25, 0.02], 0xa9bbb3, 0.01);
    kit.box(0.3, y + 0.16, 0.55, [0.12, 0.03, 0.02], INK);
  }
  drawPlant(kit, 0.3, 0.95, 0.32, 0.45, seed + 1);
  stand(width - 0.3, 0.35, 0.3, 0.3);
  if (taste() < 0.5) {
    // A coat stand, with the coat the reviewer keeps meaning to put on.
    kit.bar([width - 0.3, 0, 0.35], [width - 0.3, 1.35, 0.35], 0.05, WOOD_DARK);
    kit.lathe(width - 0.3, 0.45, 0.42, [[0.2, 0], [0.16, 0.55], [0.05, 0.72], [0, 0.72]], taste.pick([PINK, YELLOW, GREEN]), 8); // prettier-ignore
  } else {
    drawPlant(kit, width - 0.3, 0, 0.35, 1.1, seed + 2);
  }
  for (const [index, y] of [0.92, 1.18].entries()) {
    kit.box(width - 0.42, y, 0.02, [0.24, 0.19, 0.03], index ? YELLOW : PAPER, 0.01);
  }
}

/** A potted plant: rubber plant, cactus or fern. */
export function drawPlant(
  kit: Kit,
  x: number,
  y: number,
  z: number,
  size: number,
  seed: number,
): void {
  const grow = random(seed, 'plant');
  const pot = grow.pick([PAPER, YELLOW, PINK, 0xb9694a]);
  const species = grow.pick(['leafy', 'cactus', 'fern'] as const);
  kit.at(x, y, z, () => {
    kit.lathe(0, 0, 0, [[0.11, 0], [0.16, 0.24], [0.13, 0.24], [0.12, 0.2], [0, 0.2]], pot, 9); // prettier-ignore
    if (species === 'cactus') {
      kit.lathe(0, 0.2, 0, [[0.08, 0], [0.1, 0.1], [0.1, 0.5], [0.06, 0.6], [0, 0.63]], LEAF, 7, true); // prettier-ignore
      kit.bar([0.08, 0.38, 0], [0.2, 0.42, 0], 0.08, LEAF);
      kit.bar([0.2, 0.38, 0], [0.2, 0.62, 0], 0.08, LEAF);
      kit.ball(0, 0.8, 0, 0.05, PINK);
      return;
    }
    const leaves = species === 'fern' ? 11 : 9;
    for (let leaf = 0; leaf < leaves; leaf++) {
      const turn = leaf * 2.4;
      const lift = species === 'fern' ? 0.2 : 0.18 + leaf * 0.075;
      const reach = species === 'fern' ? grow.between(0.26, 0.36) : 0.26 - leaf * 0.012;
      const tip = species === 'fern' ? grow.between(0.1, 0.45) : 0.12;
      const wide = species === 'fern' ? 0.05 : 0.09;
      kit.at(0, lift, 0, () => {
        const colour = leaf % 3 ? LEAF : LEAF_DARK;
        const points = [[0, 0, 0], [reach * 0.55, tip, wide], [reach, tip * 0.9, 0], [reach * 0.55, tip, -wide]] as const; // prettier-ignore
        kit.poly(points, colour);
        kit.poly([...points].reverse(), colour);
      }, { ry: turn }); // prettier-ignore
    }
    if (species === 'leafy') kit.bar([0, 0.18, 0], [0, 0.85, 0], 0.03, WOOD_DARK);
  }, { scale: size }); // prettier-ignore
}
