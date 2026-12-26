import type { Kit, Point } from '../kit';
import {
  CARD,
  GREEN,
  INK,
  LEAF,
  LEAF_DARK,
  PAPER,
  PINK,
  RED,
  ROBOTS,
  SCREEN,
  SOOT,
  STEEL,
  STEEL_DARK,
  WOOD,
  WOOD_DARK,
  YELLOW,
} from '../palette';
import {
  DAMAGE,
  DEPTH,
  STOREY,
  type Damage,
  type Growth,
  type History,
  type Layout,
  type Look,
  type Mark,
  type Room,
} from '../plan';
import { random } from '../random';
import { drawCity } from './city';
import { spell } from './lettering';
import { CASE, drawPlant, drawRack, jarPlace, RACKS } from './rooms';
import { INSIDE, terraces } from './shell';

/** Where a mark is, in the world. New ones grow out of this point. */
export function markPlace(layout: Layout, { kind, slot }: Mark): Point {
  const inRoom = (room: keyof Layout['rooms'], [x, y, z]: Point): Point => [
    layout.rooms[room].x + x,
    layout.rooms[room].y + y,
    z,
  ];
  if (kind === 'jar') return inRoom('lab', jarPlace(slot));
  if (kind === 'paper') return paperPlace(layout, slot);
  if (kind === 'damage' || kind === 'repair') return damagePlace(layout, layout.damage[slot]!);
  return growthPlace(layout, layout.growth[slot]!);
}

export function drawMark(kit: Kit, layout: Layout, mark: Mark): void {
  if (mark.kind === 'jar') drawJar(kit, mark.id);
  else if (mark.kind === 'paper') drawPile(kit, mark.id);
  else if (mark.kind === 'damage') drawDamage(kit, layout, layout.damage[mark.slot]!);
  else if (mark.kind === 'repair') drawRepair(kit, layout, layout.damage[mark.slot]!);
  else drawGrowth(kit, layout, layout.growth[mark.slot]!);
}

/** What the state adds up to, beyond single marks. Its size does not grow with the history. */
export function drawCondition(kit: Kit, layout: Layout, look: Look, history: History): void {
  const { rooms, damage, width } = layout;
  drawCity(kit, layout, look.city, history.blocks);
  drawSign(kit, layout, look.sign);

  const touched = history.marks.flatMap(({ kind, slot }): Damage[] =>
    kind === 'damage' || kind === 'repair' ? [damage[slot]!] : [],
  );
  kit.at(rooms.server.x, rooms.server.y, 0, () => {
    for (const site of DAMAGE) {
      if (!(site in RACKS) || touched.includes(site)) continue;
      const x = RACKS[site as keyof typeof RACKS];
      drawRack(kit, x, 'server', STEEL_DARK, x);
    }
  });

  kit.at(rooms.lab.x, rooms.lab.y, 0, () => {
    // A brass star for every case that has been filled and packed away.
    for (let star = 0; star < Math.min(history.cases, 36); star++) {
      const x = CASE.x - 1.02 + (star % 18) * 0.12;
      kit.at(
        x,
        0.06 + Math.floor(star / 18) * 1.18,
        CASE.z + 0.28,
        () => kit.box(0, 0, 0, [0.07, 0.07, 0.03], [YELLOW, 0.7, 'lab']),
        { rz: Math.PI / 4 },
      );
    }
  });
  drawTally(kit, rooms.lab, history.caught, SCREEN);
  drawTally(kit, rooms.shipping, history.clean, YELLOW);
  drawTally(kit, rooms.archive, history.blocked, PINK);
  drawTally(kit, rooms.agents, history.incidents, 0xff5a5a);

  for (let bale = 0; bale < Math.min(history.bales, 40); bale++) {
    const column = Math.floor(bale / 5);
    kit.at(
      width + 0.45 + column * 0.42,
      (bale % 5) * 0.27,
      -0.4,
      () => {
        kit.box(0, 0, 0, [0.39, 0.26, 0.36], [PAPER, YELLOW, PINK][(bale * 2 + column) % 3]!, 0.02);
        kit.box(0, 0, 0, [0.05, 0.264, 0.365], INK);
      },
      { ry: bale % 2 ? 0.06 : -0.05 },
    );
  }
}

/** A three-digit board on the front edge above a room. It never stops counting. */
function drawTally(kit: Kit, room: Room, count: number, colour: number): void {
  const dot = 0.036;
  kit.at(room.x + room.width - 0.4, room.y + INSIDE - 0.03, DEPTH + 0.35, () => {
    kit.box(0, 0, 0, [dot * 14, dot * 5 + 0.07, 0.07], INK, 0.015);
    const digits = String(Math.min(999, count)).padStart(3, '0');
    for (const { left, strokes } of spell(digits).letters) {
      for (const [column, row, rows] of strokes) {
        const x = (left + column - 5) * dot;
        kit.tile(x, 0.035 + row * dot, 0.04, dot, dot * rows, [colour, 1.3, 'always']);
      }
    }
  });
}

const SIGN_BOARD = 0x15231f;
const SIGN_SIDE = 0x4a2c12;

/** The company's name, on the roof terrace beside the tower. */
function drawSign(kit: Kit, layout: Layout, lit: number): void {
  const upper = layout.storeys[1]!;
  const tower = layout.storeys[2]!;
  const towerLeft = tower.x === upper.x;
  const from = towerLeft ? tower.x + tower.width : upper.x;
  const space = upper.width - tower.width;
  const { columns, letters } = spell(layout.name);
  const dot = Math.min(0.2, (space - 0.5) / columns);
  // Clear of the tower, whichever side it is on.
  const left = from + (towerLeft ? 0.12 : -0.22) + (space - columns * dot) / 2;
  const y = 2 * STOREY + 0.42;
  const z = 2.45;
  const failing = random(layout.seed, 'sign').shuffle([...letters.keys()]);
  const dark = new Set(failing.slice(0, Math.round((1 - lit) * layout.name.length)));
  for (const post of [0.12, 0.5, 0.88]) {
    const x = from + space * post;
    kit.bar([x, 2 * STOREY, z - 0.1], [x, y + dot * 5, z - 0.1], 0.05, STEEL_DARK);
    kit.bar([x, 2 * STOREY, z - 0.75], [x, y + dot * 3, z - 0.1], 0.04, STEEL_DARK);
  }
  // A dark board behind, so the letters stand out against whatever the city has become.
  kit.box(
    left + (columns * dot) / 2,
    y - dot * 0.7,
    z - 0.1,
    [columns * dot + 0.16, dot * 6.4, 0.04],
    SIGN_BOARD,
  );
  letters.forEach(({ left: start, width, strokes }, index) => {
    const off = dark.has(index);
    const x = left + (start + width / 2) * dot;
    // Letters that have failed also slip on their fixings.
    kit.at(
      x,
      y - (off ? dot * 0.8 : 0),
      z,
      () => {
        for (const [column, row, rows] of strokes) {
          const across = (column + 0.5 - width / 2) * dot;
          kit.box(across, row * dot, 0, [dot, dot * rows, 0.12], off ? 0x2c3631 : SIGN_SIDE);
          kit.tile(
            across,
            row * dot,
            0.062,
            dot,
            dot * rows,
            off ? 0x6d7a72 : [0xffe3a0, 1, 'sign'],
          );
        }
      },
      { rz: off ? (index % 2 ? 0.16 : -0.16) : 0 },
    );
    if (!off) kit.halo(x, y + dot * 2.5, z + 0.1, dot * 5, 0x241606, 'sign');
  });
}

/** Slope of the gable roof, for whatever lies on it. */
const ROOF_PITCH = 0.515;

const SPECIMENS = [RED, 0xe58a2b, 0x7d4fa0, 0x3f8f5f, 0x2f6fa8] as const;

export function drawJar(kit: Kit, id: string): void {
  const specimen = random(id, 'specimen');
  const colour = specimen.pick(SPECIMENS);
  // The back of the jar only: the front would hide what is in it.
  kit.lathe(
    0,
    0,
    0,
    [
      [0.14, 0],
      [0.14, 0.035],
      [0, 0.035],
    ],
    0xcfe9df,
    7,
  );
  kit.box(0, 0.02, -0.11, [0.24, 0.26, 0.02], [0xbfe8da, 0.45, 'lab']);
  kit.lathe(
    0,
    0.28,
    0,
    [
      [0.14, 0],
      [0.14, 0.05],
      [0, 0.05],
    ],
    specimen.pick([YELLOW, PINK, PAPER, GREEN]),
    7,
  );
  kit.ball(0, 0.06, 0, 0.085, [colour, 0.5, 'lab'], specimen.between(0.8, 1.15), 5);
  for (const side of [-1, 1]) {
    kit.bar([side * 0.05, 0.12, 0.05], [side * 0.12, 0.07, 0.08], 0.018, INK);
    kit.tile(side * 0.03, 0.16, 0.09, 0.03, 0.03, INK);
  }
}

function paperPlace({ rooms }: Layout, slot: number): Point {
  // Four stacks along the front of the archive, then a second and third layer on top.
  const { x, y, width } = rooms.archive;
  return [
    x + 0.4 + (slot % 4) * ((width - 0.8) / 3),
    y + Math.floor(slot / 4) * 0.42,
    1.3 + (slot % 2) * 0.65,
  ];
}

function drawPile(kit: Kit, id: string): void {
  const pile = random(id, 'pile');
  for (let sheet = 0; sheet < 6; sheet++) {
    kit.at(
      pile.between(-0.04, 0.04),
      sheet * 0.067,
      pile.between(-0.03, 0.03),
      () => kit.box(0, 0, 0, [0.46, 0.06, 0.34], pile.pick([PAPER, PAPER, YELLOW, PINK])),
      { ry: pile.between(-0.3, 0.3) },
    );
  }
  // Rejected, with no reason given.
  kit.at(0, 0.406, 0, () => {
    kit.bar([-0.12, 0, -0.1], [0.12, 0, 0.1], 0.03, RED);
    kit.bar([-0.12, 0, 0.1], [0.12, 0, -0.1], 0.03, RED);
  });
}

function damagePlace({ rooms, storeys, towerRoof }: Layout, damage: Damage): Point {
  const { server, agents, shipping, lab, archive } = rooms;
  switch (damage) {
    case 'rack-left':
    case 'rack-right':
      return [server.x + RACKS[damage], server.y, 0.42];
    case 'agents-wall':
      return [agents.x + 2.55, agents.y + 0.72, 0.02];
    case 'shipping-wall':
      return [shipping.x + 1.5, shipping.y + 0.85, 0.02];
    case 'lab-window':
      return [lab.x + 0.5, lab.y, 1.35];
    case 'archive-leak':
      return [archive.x + archive.width / 2, archive.y, 1.05];
    case 'roof': {
      const height = { gable: 0.5, sawtooth: 0.62, tank: 0.14 }[towerRoof];
      return [storeys[2]!.x + storeys[2]!.width * 0.66, 3 * STOREY + height, 2];
    }
  }
}

function drawDamage(kit: Kit, layout: Layout, damage: Damage): void {
  drawFlames(kit, damage);
  drawScorch(kit, layout, damage);
  switch (damage) {
    case 'rack-left':
    case 'rack-right':
      kit.at(0, 0, -0.42, () => drawBurntRack(kit), { rz: 0.1 });
      return;
    case 'agents-wall':
    case 'shipping-wall':
      drawPatchedHole(kit);
      return;
    case 'lab-window':
      drawFallenShelf(kit);
      return;
    case 'archive-leak':
      kit.lathe(
        0,
        0,
        0,
        [
          [0.15, 0],
          [0.21, 0.32],
          [0.18, 0.32],
          [0.17, 0.24],
          [0, 0.24],
        ],
        0x5c9fb8,
        10,
      );
      kit.lathe(
        0,
        0.001,
        0,
        [
          [0.5, 0],
          [0, 0.004],
        ],
        0x4a7d86,
        12,
      );
      kit.poly(
        [
          [-0.45, INSIDE - 0.01, 0.4],
          [-0.3, INSIDE - 0.01, -0.35],
          [0.4, INSIDE - 0.01, -0.3],
          [0.5, INSIDE - 0.01, 0.35],
        ],
        SOOT,
      );
      kit.box(0, 0.9, 0, [0.02, 0.12, 0.02], [0x9fdcea, 0.5, 'archive']);
      kit.box(0, 1.45, 0, [0.02, 0.09, 0.02], [0x9fdcea, 0.5, 'archive']);
      return;
    case 'roof':
      drawTarp(kit, layout.towerRoof === 'gable');
  }
}

/** Damage from a while ago: mended, and a little proud of it. */
function drawRepair(kit: Kit, layout: Layout, damage: Damage): void {
  const plaster = (x: number, y: number, z: number, turn: number) =>
    kit.at(
      x,
      y,
      z,
      () => {
        kit.box(0, 0, 0, [0.42, 0.13, 0.02], 0xe8b48a, 0.008);
        kit.box(0, 0.02, 0.006, [0.13, 0.09, 0.02], PINK);
      },
      { rz: turn },
    );
  switch (damage) {
    case 'rack-left':
    case 'rack-right':
      kit.at(0, 0, -0.42, () => drawRack(kit, 0, 'server', GREEN, RACKS[damage]));
      plaster(-0.05, 0.78, 0.36, 0.5);
      plaster(0.13, 0.7, 0.37, -0.6);
      return;
    case 'agents-wall':
    case 'shipping-wall':
      // Nobody asks what is behind the picture.
      kit.box(0, -0.38, 0.02, [0.92, 0.74, 0.05], WOOD_DARK, 0.015);
      kit.box(0, -0.31, 0.04, [0.78, 0.6, 0.03], PAPER);
      kit.box(0, -0.31, 0.05, [0.78, 0.2, 0.02], LEAF);
      kit.ball(0.18, -0.02, 0.02, 0.09, YELLOW);
      kit.lathe(
        -0.16,
        -0.14,
        0.045,
        [
          [0.2, 0],
          [0, 0.26],
        ],
        LEAF_DARK,
        4,
      );
      plaster(0.5, 0.3, 0.02, 0.7);
      return;
    case 'lab-window':
      kit.at(0, INSIDE - 0.02, 0, () => {
        kit.box(0, 0, 0, [0.9, 0.03, 0.7], 0xe3cf9a);
        for (const x of [-0.38, 0.38])
          for (const z of [-0.28, 0.28]) kit.box(x, -0.01, z, [0.05, 0.02, 0.05], INK);
      });
      drawCone(kit, -0.1, 0.62);
      return;
    case 'archive-leak':
      // The bucket did so well it was kept on.
      drawPlant(kit, 0, 0, 0, 0.95, layout.seed + 11);
      plaster(0, 1.25, -1, 0.3);
      return;
    case 'roof':
      kit.at(
        0,
        0,
        0,
        () => {
          for (let row = 0; row < 3; row++) {
            for (let tile = 0; tile < 4; tile++)
              kit.box(
                -0.45 + tile * 0.3,
                0.02,
                -0.25 + row * 0.25,
                [0.27, 0.04, 0.22],
                (tile + row) % 2 ? 0x7fb59f : PINK,
                0.008,
              );
          }
        },
        { rx: layout.towerRoof === 'gable' ? ROOF_PITCH : 0 },
      );
  }
}

/** Cut-paper flames, small enough to be ignored in a status update. */
function drawFlames(kit: Kit, damage: Damage): void {
  if (damage === 'archive-leak') return;
  const [x, y, z] = damage.startsWith('rack')
    ? [0.05, 1.25, 0.2]
    : damage.endsWith('wall')
      ? [0.2, 0.28, 0.12]
      : [0.3, 0.1, 0.2];
  for (const [dx, tall, colour] of [
    [-0.24, 0.42, 0xf07a22],
    [0.22, 0.34, 0xf07a22],
    [0, 0.6, 0xf39a2b],
    [-0.02, 0.36, 0xffdf7a],
  ] as const) {
    const wide = tall * 0.36;
    const near = z + (colour === 0xffdf7a ? 0.03 : 0) + dx * 0.05;
    kit.poly(
      [
        [x + dx - wide * 0.6, y, near],
        [x + dx + wide * 0.6, y, near],
        [x + dx + wide, y + tall * 0.36, near],
        [x + dx + wide * 0.35, y + tall * 0.62, near],
        [x + dx + wide * 0.1, y + tall, near],
        [x + dx - wide * 0.7, y + tall * 0.55, near],
        [x + dx - wide, y + tall * 0.3, near],
      ],
      [colour, 1.25, 'always'],
    );
  }
  kit.halo(x, y + 0.25, z + 0.1, 0.95, 0x6b2a08, 'always');
}

/** Soot and cracks on the front edge above the damage, where they show from across the room. */
function drawScorch(kit: Kit, layout: Layout, damage: Damage): void {
  if (damage === 'roof') return;
  const [, , z] = damagePlace(layout, damage);
  const edge = DEPTH + 0.155 - z;
  const low = damage.endsWith('wall') ? INSIDE - (damage === 'agents-wall' ? 0.72 : 0.85) : INSIDE;
  kit.poly(
    [
      [-0.62, low, edge],
      [0.7, low, edge],
      [0.42, low + 0.1, edge],
      [0.16, low + 0.07, edge],
      [-0.05, low + 0.155, edge],
      [-0.32, low + 0.06, edge],
    ],
    SOOT,
  );
}

function drawBurntRack(kit: Kit): void {
  kit.box(0, 0, 0.42, [0.92, 1.3, 0.62], SOOT, 0.04);
  for (let unit = 0; unit < 5; unit++) {
    kit.at(
      0,
      0.12 + unit * 0.23,
      0.735,
      () => kit.box(0, 0, 0, [0.76, 0.15, 0.04], 0x2b2620, 0.01),
      {
        rz: [0.1, -0.05, 0.16, -0.12, 0.04][unit]!,
      },
    );
  }
  kit.box(-0.22, 0.42, 0.77, [0.07, 0.05, 0.02], [RED, 1.8, 'always']);
  // Soot climbs the wall behind it.
  kit.poly(
    [
      [-0.55, 0.9, 0.02],
      [0.55, 0.9, 0.02],
      [0.38, 1.7, 0.02],
      [0.05, 1.86, 0.02],
      [-0.3, 1.76, 0.02],
    ],
    SOOT,
  );
  drawTape(kit, 0.8);
}

/** Yellow and black, so everybody knows it is being handled. */
function drawTape(kit: Kit, z: number): void {
  for (const tilt of [0.22, -0.2]) {
    kit.at(
      0,
      0.62,
      z,
      () => {
        for (let stripe = 0; stripe < 8; stripe++) {
          kit.box(-0.49 + stripe * 0.14, 0, 0, [0.14, 0.085, 0.012], stripe % 2 ? INK : YELLOW);
        }
      },
      { rz: tilt },
    );
  }
}

function drawPatchedHole(kit: Kit): void {
  const hole: Point[] = [
    [-0.52, -0.2, 0.01],
    [-0.2, -0.38, 0.01],
    [0.3, -0.33, 0.01],
    [0.56, -0.02, 0.01],
    [0.34, 0.42, 0.01],
    [-0.1, 0.36, 0.01],
    [-0.42, 0.44, 0.01],
  ];
  kit.poly(
    hole.map(([x, y]) => [x * 1.3, y * 1.3 + 0.08, 0.006]),
    0x5d5346,
  );
  kit.poly(hole, SOOT);
  for (const [y, tilt] of [
    [-0.24, 0.12],
    [0.02, -0.08],
    [0.26, 0.15],
  ] as const) {
    kit.at(
      0,
      y,
      0.04,
      () => {
        kit.box(0, 0, 0, [1.3, 0.15, 0.045], y ? WOOD : CARD, 0.012);
        for (const nail of [-0.58, 0.58]) kit.box(nail, 0.06, 0.03, [0.035, 0.035, 0.02], INK);
      },
      { rz: tilt },
    );
  }
}

/** The lab's bench end, crushed by a ceiling panel. */
function drawFallenShelf(kit: Kit): void {
  kit.at(0, 0, 0, () => kit.box(0, 0.1, 0, [0.95, 0.07, 0.7], PAPER, 0.01), { rz: 0.42, ry: 0.3 });
  kit.box(0.1, 0, 0.1, [0.3, 0.16, 0.26], 0xb9b5a4, 0.04);
  kit.box(-0.25, 0, 0.3, [0.16, 0.1, 0.14], 0x8d897a, 0.03);
  kit.box(0.42, 0, 0.35, [0.12, 0.08, 0.12], 0xb9b5a4, 0.03);
  kit.poly(
    [
      [-0.4, INSIDE - 0.01, 0.45],
      [-0.3, INSIDE - 0.01, -0.4],
      [0.35, INSIDE - 0.01, -0.35],
      [0.45, INSIDE - 0.01, 0.3],
    ],
    SOOT,
  );
  kit.bar([0.1, INSIDE, 0], [0.16, 1.2, 0.05], 0.025, INK);
  drawCone(kit, -0.1, 0.62);
}

function drawCone(kit: Kit, x: number, z: number): void {
  kit.box(x, 0, z, [0.26, 0.03, 0.26], YELLOW);
  kit.lathe(
    x,
    0.03,
    z,
    [
      [0.1, 0],
      [0.066, 0.12],
      [0.066, 0.12],
    ],
    YELLOW,
    8,
  );
  kit.lathe(
    x,
    0.15,
    z,
    [
      [0.066, 0],
      [0.043, 0.08],
    ],
    INK,
    8,
  );
  kit.lathe(
    x,
    0.23,
    z,
    [
      [0.043, 0],
      [0.015, 0.1],
      [0, 0.1],
    ],
    YELLOW,
    8,
  );
}

function drawTarp(kit: Kit, sloped: boolean): void {
  const blue = 0x4f8fb3;
  kit.at(
    0,
    0,
    0,
    () => {
      kit.box(0, 0, 0, [1.35, 0.05, 1], blue, 0.01);
      kit.box(0, 0.045, 0, [1.35, 0.012, 0.06], 0x79b2cf);
      for (const x of [-0.5, 0.48]) kit.box(x, 0.04, 0.3, [0.2, 0.14, 0.16], 0xb9694a, 0.02);
      kit.box(0.05, 0.04, -0.2, [0.2, 0.14, 0.16], 0xb9694a, 0.02);
    },
    { rx: sloped ? ROOF_PITCH : 0 },
  );
}

export function growthPlace(layout: Layout, growth: Growth): Point {
  const { storeys, width, rooms } = layout;
  const upper = storeys[1]!;
  const tower = storeys[2]!;
  const towerLeft = tower.x === upper.x;
  const terrace = towerLeft ? tower.x + tower.width : upper.x;
  const space = upper.width - tower.width;
  const ground = terraces(layout).reduce((best, next) =>
    next.y < best.y || (next.y === best.y && next.width > best.width) ? next : best,
  );
  const roof = 2 * STOREY + 0.03;
  switch (growth) {
    case 'tree':
      return [-0.72, 0, 1.1];
    case 'greenhouse':
      return [ground.x + ground.width / 2, ground.y + 0.03, 0.75];
    case 'solar':
      return [terrace + space * (towerLeft ? 0.28 : 0.56), roof, 0.7];
    case 'parasol':
      return [terrace + space * (towerLeft ? 0.78 : 0.22), roof, 0.6];
    case 'beehive':
      return [ground.x + 0.36, ground.y + 0.03, 2.2];
    case 'duck':
      return [ground.x + ground.width - 0.68, ground.y + 0.03, 1.95];
    case 'planter':
      return [rooms.office.x + rooms.office.width / 2, rooms.office.y - SLAB_LIP, DEPTH + 0.2];
    case 'vines':
      return [upper.x + upper.width / 2, STOREY - SLAB_LIP, DEPTH + 0.17];
    case 'lights':
      return [width / 2, STOREY - SLAB_LIP - 0.02, DEPTH + 0.2];
    case 'flag':
      return [towerLeft ? tower.x + 0.2 : tower.x + tower.width - 0.2, 3 * STOREY, 0.3];
  }
}

const SLAB_LIP = 0.08;

function drawGrowth(kit: Kit, layout: Layout, growth: Growth): void {
  const { seed, width, storeys, rooms } = layout;
  const taste = random(seed, growth);
  switch (growth) {
    case 'tree':
      kit.lathe(0, 0, 0, [[0.11, 0], [0.07, 0.3], [0.06, 1.3], [0, 1.4]], WOOD_DARK, 7);
      kit.ball(0, 0.95, 0, 0.55, LEAF);
      kit.ball(-0.3, 0.85, 0.15, 0.34, LEAF_DARK);
      kit.ball(0.22, 1.5, 0.1, 0.36, 0x7bb35d);
      for (let fruit = 0; fruit < 5; fruit++) {
        kit.ball(Math.cos(fruit * 2) * 0.4, 1.15 + fruit * 0.13, 0.32 + Math.sin(fruit * 2) * 0.1, 0.06, YELLOW, 1, 5);
      }
      return;
    case 'greenhouse':
      kit.box(0, 0, 0, [1.3, 0.1, 0.9], WOOD_DARK);
      for (const x of [-0.62, 0, 0.62]) {
        for (const z of [-0.42, 0.42]) kit.box(x, 0.1, z, [0.04, 0.62, 0.04], PAPER);
        kit.bar([x, 0.7, -0.44], [x, 1.02, 0], 0.04, PAPER);
        kit.bar([x, 0.7, 0.44], [x, 1.02, 0], 0.04, PAPER);
      }
      for (const [y, z] of [[0.7, 0.42], [0.7, -0.42], [1, 0]] as const) kit.box(0, y, z, [1.3, 0.04, 0.04], PAPER);
      kit.poly([[-0.62, 0.1, -0.4], [0.62, 0.1, -0.4], [0.62, 0.7, -0.4], [-0.62, 0.7, -0.4]], [0x9fe0a8, 0.35, 'always']);
      for (const x of [-0.32, 0.32]) drawPlant(kit, x, 0.1, 0, 0.55, seed + x * 10);
      kit.halo(0, 0.5, 0.1, 1.05, 0x1f4a24, 'always');
      return;
    case 'solar':
      // Up on a frame, to clear the sign.
      for (const x of [-0.42, 0.42]) {
        kit.at(x, 1.05, 0, () => {
          kit.box(0, 0, 0, [0.76, 0.04, 0.72], 0x274f74, 0.01);
          for (const line of [-0.19, 0, 0.19]) kit.box(line, 0.04, 0, [0.015, 0.004, 0.7], 0x9fc6dd);
          for (const line of [-0.17, 0.17]) kit.box(0, 0.04, line, [0.74, 0.004, 0.015], 0x9fc6dd);
        }, { rx: 0.5 });
        kit.box(x, 0, -0.2, [0.05, 1.23, 0.05], STEEL);
      }
      return;
    case 'lights': {
      const bulbs = Math.round(width / 0.42);
      const step = (width - 0.2) / bulbs;
      const sag = (bulb: number) => -0.16 * Math.abs(Math.sin((bulb * Math.PI) / 5));
      for (let bulb = 0; bulb <= bulbs; bulb++) {
        const x = -width / 2 + 0.1 + bulb * step;
        if (bulb < bulbs) kit.bar([x, sag(bulb), 0], [x + step, sag(bulb + 1), 0], 0.015, INK);
        const colour = [0xffe2a4, YELLOW, PINK, 0x9fe0c0][bulb % 4]!;
        kit.box(x, sag(bulb) - 0.09, 0, [0.07, 0.09, 0.07], [colour, 1.2, 'always']);
        if (bulb % 2) kit.halo(x, sag(bulb) - 0.05, 0, 0.26, 0x5a4420, 'always');
      }
      return;
    }
    case 'vines': {
      const across = storeys[1]!.width;
      kit.box(0, -0.02, 0, [across, 0.09, 0.1], LEAF_DARK, 0.02);
      for (let vine = 0; vine < 26; vine++) {
        const x = -across / 2 + 0.1 + (vine * (across - 0.2)) / 25;
        const leaves = 1 + Math.floor(taste() * 4);
        for (let leaf = 0; leaf < leaves; leaf++) {
          const y = -0.07 - leaf * 0.085;
          const side = leaf % 2 ? 0.07 : -0.07;
          kit.poly([[x, y, 0.06], [x + side, y - 0.09, 0.09], [x, y - 0.13, 0.06], [x - side * 0.5, y - 0.06, 0.05]], leaf % 2 ? LEAF : 0x7bb35d);
          kit.poly([[x - side * 0.5, y - 0.06, 0.05], [x, y - 0.13, 0.06], [x + side, y - 0.09, 0.09], [x, y, 0.06]], leaf % 2 ? LEAF : 0x7bb35d);
        }
      }
      return;
    }
    case 'parasol':
      kit.bar([0, 0, 0], [0, 1.05, 0], 0.045, WOOD);
      for (let panel = 0; panel < 10; panel++) {
        const [a, b] = [(panel / 10) * Math.PI * 2, ((panel + 1) / 10) * Math.PI * 2];
        const rim = (angle: number): Point => [Math.cos(angle) * 0.7, 0.86, -Math.sin(angle) * 0.7];
        kit.poly([rim(a), rim(b), [0, 1.14, 0]], panel % 2 ? PAPER : PINK);
      }
      kit.at(0.15, 0, 0.55, () => {
        kit.box(0, 0.16, 0, [0.8, 0.05, 0.32], YELLOW, 0.01);
        kit.at(-0.38, 0.18, 0, () => kit.box(-0.14, 0, 0, [0.36, 0.05, 0.32], YELLOW, 0.01), { rz: -0.8 });
        for (const x of [-0.3, 0.3]) kit.box(x, 0, 0, [0.05, 0.17, 0.28], WOOD);
      });
      return;
    case 'beehive':
      for (let box = 0; box < 3; box++) kit.box(0, 0.12 + box * 0.2, 0, [0.42, 0.18, 0.42], box % 2 ? PAPER : YELLOW, 0.02);
      kit.box(0, 0.72, 0, [0.5, 0.06, 0.5], GREEN, 0.01);
      kit.box(0, 0.16, 0.215, [0.2, 0.03, 0.02], INK);
      for (const x of [-0.16, 0.16]) kit.box(x, 0, 0, [0.05, 0.13, 0.36], WOOD);
      for (const [x, y, z] of [[0.35, 0.6, 0.3], [-0.32, 0.86, 0.25], [0.1, 1.02, 0.2]] as const) {
        kit.box(x, y, z, [0.07, 0.05, 0.05], [YELLOW, 0.5, 'always']);
        kit.box(x, y + 0.05, z, [0.03, 0.03, 0.09], PAPER);
      }
      return;
    case 'planter':
      kit.box(0, 0, 0, [rooms.office.width - 0.3, 0.17, 0.2], WOOD, 0.02);
      for (let flower = 0; flower < 9; flower++) {
        const x = (flower / 8 - 0.5) * (rooms.office.width - 0.6);
        const tall = taste.between(0.1, 0.22);
        kit.ball(x, 0.12, 0, 0.09, LEAF, 0.8, 5);
        kit.bar([x, 0.2, 0.02], [x, 0.22 + tall, 0.03], 0.02, LEAF_DARK);
        kit.ball(x, 0.2 + tall, 0.03, 0.055, taste.pick([PINK, YELLOW, PAPER]), 1, 5);
      }
      return;
    case 'duck':
      kit.lathe(0, 0, 0, [[0.52, 0], [0.55, 0.24], [0.49, 0.24], [0.48, 0.18], [0, 0.18]], PINK, 16);
      kit.lathe(0, 0.19, 0, [[0.48, 0], [0, 0.002]], [0x6fc3d4, 0.3, 'always'], 16);
      kit.ball(0.05, 0.16, 0, 0.17, YELLOW, 0.8);
      kit.ball(0.16, 0.36, 0.05, 0.115, YELLOW);
      kit.box(0.29, 0.44, 0.09, [0.1, 0.04, 0.09], 0xe58a2b);
      kit.box(0.23, 0.5, 0.13, [0.03, 0.035, 0.03], INK);
      return;
    case 'flag': {
      const cloth = taste.pick([PINK, YELLOW, ...ROBOTS]);
      kit.bar([0, 0, 0], [0, 1.25, 0], 0.045, PAPER);
      const wave = (x: number) => Math.sin(x * 7) * 0.05;
      for (let fold = 0; fold < 5; fold++) {
        const [a, b] = [fold * 0.15, (fold + 1) * 0.15];
        const strip: Point[] = [[a, 0.78, wave(a)], [b, 0.78, wave(b)], [b, 1.2, wave(b)], [a, 1.2, wave(a)]];
        kit.poly(strip, cloth);
        kit.poly([...strip].reverse(), cloth);
      }
      kit.bar([0.22, 0.98, 0.08], [0.32, 0.88, 0.08], 0.05, [SCREEN, 0.4, 'always']);
      kit.bar([0.32, 0.88, 0.08], [0.55, 1.12, 0.08], 0.05, [SCREEN, 0.4, 'always']);
    }
  }
} // prettier-ignore
