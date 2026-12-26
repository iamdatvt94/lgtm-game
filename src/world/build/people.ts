import type { Object3D } from 'three';
import type { Kit, Paint } from '../kit';
import {
  GREEN,
  INK,
  PAPER,
  PINK,
  RED,
  ROBOTS,
  STEEL,
  STEEL_DARK,
  WOOD_DARK,
  YELLOW,
  hair,
  skin,
} from '../palette';
import type { Layout, RobotPlan } from '../plan';
import type { Rig } from '../rig';

export interface Robot {
  plan: RobotPlan;
  root: Object3D;
  head: Object3D;
  /** Arms pivot at the shoulder: 0 hangs down. */
  left: Object3D;
  right: Object3D;
}

const FACE = 0x17352f;
const EYES = 0xb8ffe0;

export function buildRobot(rig: Rig, plan: RobotPlan): Robot {
  const colour = ROBOTS[plan.colour]!;
  const chest = plan.head === 'screen' ? 0.16 : 0.22;
  const root = rig.part(null, (kit) => {
    for (const side of [-0.13, 0.13]) {
      kit.box(side, 0, 0.03, [0.17, 0.1, 0.25], INK);
      kit.box(side, 0.08, 0, [0.07, 0.12, 0.07], STEEL_DARK);
    }
    if (plan.head === 'dome') {
      kit.lathe(
        0,
        0.17,
        0,
        [
          [0.17, 0],
          [0.25, 0.08],
          [0.24, 0.26],
          [0.13, 0.36],
        ],
        colour,
        10,
      );
    } else if (plan.head === 'bucket') {
      kit.lathe(
        0,
        0.17,
        0,
        [
          [0.25, 0],
          [0.2, 0.34],
          [0.08, 0.34],
        ],
        colour,
        8,
      );
    } else {
      kit.box(0, 0.17, 0, [0.44, 0.35, 0.32], colour, 0.06);
    }
    kit.box(0, 0.27, chest, [0.15, 0.09, 0.03], PAPER);
    kit.tile(0.03, 0.3, chest + 0.02, 0.04, 0.035, [YELLOW, 1.2, 'eyes']);
  });
  const head = rig.part(root, (kit) => drawHead(kit, plan, colour));
  head.position.y = 0.57;
  const arm = (side: number) => {
    const bone = rig.part(root, (kit) => {
      kit.box(side * 0.02, -0.26, 0, [0.085, 0.27, 0.095], colour);
      kit.ball(side * 0.02, -0.35, 0, 0.07, INK, 1, 5);
    });
    bone.position.set(side * 0.28, 0.46, 0);
    return bone;
  };
  return { plan, root, head, left: arm(-1), right: arm(1) };
}

function drawHead(kit: Kit, { head, hat }: RobotPlan, colour: number): void {
  let top = 0.42;
  let front = 0.215;
  if (head === 'screen') {
    kit.box(0, 0, 0, [0.6, 0.42, 0.38], colour, 0.07);
    kit.box(0, 0.06, 0.185, [0.48, 0.3, 0.03], FACE);
  } else if (head === 'dome') {
    kit.lathe(
      0,
      0,
      0,
      [
        [0.2, 0],
        [0.3, 0.06],
        [0.3, 0.2],
        [0.24, 0.36],
        [0.12, 0.44],
        [0, 0.46],
      ],
      colour,
      11,
      true,
    );
    kit.box(0, 0.07, 0.24, [0.44, 0.23, 0.16], FACE, 0.04);
    top = 0.45;
    front = 0.325;
  } else {
    kit.lathe(
      0,
      0,
      0,
      [
        [0.21, 0],
        [0.3, 0.38],
        [0.31, 0.38],
        [0.31, 0.42],
        [0, 0.42],
      ],
      colour,
      8,
    );
    kit.box(0, 0.08, 0.24, [0.42, 0.23, 0.14], FACE);
    front = 0.315;
  }
  for (const side of [-0.105, 0.105]) {
    kit.tile(side, 0.13, front, 0.1, 0.14, [EYES, 1.7, 'eyes']);
  }
  kit.tile(0, 0.085, front, 0.09, 0.022, [EYES, 0.9, 'eyes']);
  for (const side of [-1, 1]) kit.box(side * 0.3, 0.13, 0, [0.06, 0.15, 0.15], STEEL_DARK);

  kit.at(0, top, 0, () => {
    switch (hat) {
      case 'none':
        return;
      case 'aerial':
        kit.bar([0, -0.02, 0], [0.04, 0.22, 0], 0.025, STEEL_DARK);
        kit.ball(0.04, 0.2, 0, 0.05, [PINK, 0.6, 'eyes'], 1, 5);
        return;
      case 'cap':
        kit.lathe(
          0,
          -0.04,
          0,
          [
            [0.27, 0],
            [0.24, 0.12],
            [0, 0.16],
          ],
          GREEN,
          10,
        );
        kit.box(0, -0.04, 0.27, [0.34, 0.03, 0.2], GREEN, 0.01);
        return;
      case 'party':
        kit.lathe(
          0.05,
          -0.02,
          0,
          [
            [0.15, 0],
            [0, 0.36],
          ],
          PINK,
          9,
        );
        kit.lathe(
          0.05,
          0.08,
          0,
          [
            [0.115, 0],
            [0.085, 0.07],
          ],
          PAPER,
          9,
        );
        kit.ball(0.05, 0.31, 0, 0.05, YELLOW, 1, 5);
        return;
      case 'headphones':
        kit.bar([-0.33, -0.2, 0], [-0.24, 0.04, 0], 0.05, INK);
        kit.bar([0.33, -0.2, 0], [0.24, 0.04, 0], 0.05, INK);
        kit.bar([-0.25, 0.035, 0], [0.25, 0.035, 0], 0.05, INK);
        for (const side of [-0.34, 0.34]) kit.box(side, -0.34, 0, [0.1, 0.2, 0.2], YELLOW, 0.03);
        return;
      case 'mug':
        kit.lathe(
          0.04,
          0,
          0,
          [
            [0.1, 0],
            [0.11, 0.18],
            [0.085, 0.18],
            [0.08, 0.13],
            [0, 0.13],
          ],
          PAPER,
          9,
        );
        kit.box(0.17, 0.05, 0, [0.06, 0.09, 0.03], PAPER);
    }
  });
}

export interface Reviewer {
  body: Object3D;
  head: Object3D;
  arm: Object3D;
}

/** The player, in a clerk's green visor. */
export function buildReviewer(rig: Rig, { reviewer }: Layout): Reviewer {
  const face = skin(reviewer.skin);
  const locks = hair(reviewer.hair);
  const trousers = 0x2f4a5c;
  const body = rig.part(null, (kit) => {
    kit.cylinder(0, 0, 0, 0.2, 0.05, INK);
    kit.cylinder(0, 0.05, 0, 0.04, 0.3, STEEL);
    kit.cylinder(0, 0.33, 0, 0.21, 0.07, WOOD_DARK, 12);
    kit.box(-0.26, 0.4, 0, [0.06, 0.55, 0.36], WOOD_DARK, 0.02);
    kit.box(0.14, 0.38, 0, [0.42, 0.14, 0.32], trousers, 0.04);
    for (const side of [-0.1, 0.1]) {
      kit.box(0.3, 0.06, side, [0.13, 0.34, 0.13], trousers, 0.03);
      kit.box(0.35, 0, side, [0.24, 0.08, 0.13], INK, 0.02);
    }
    kit.lathe(
      0,
      0.42,
      0,
      [
        [0.2, 0],
        [0.23, 0.2],
        [0.19, 0.42],
        [0.07, 0.5],
        [0, 0.5],
      ],
      PAPER,
      12,
      true,
    );
    kit.box(0.2, 0.5, 0, [0.03, 0.3, 0.07], GREEN, 0.01);
  });
  const head = rig.part(body, (kit) => {
    kit.cylinder(0, -0.04, 0, 0.07, 0.1, face, 8);
    kit.ball(0.01, 0, 0, 0.21, face, 1.02, 9);
    kit.ball(-0.085, 0.085, 0, 0.205, locks, 0.94, 9);
    kit.ball(0.02, 0.14, 0.2, 0.045, face, 1, 5);
    kit.ball(0.215, 0.14, 0, 0.04, face, 1, 5);
    for (const side of [-0.08, 0.08]) kit.ball(0.175, 0.2, side, 0.028, INK, 1, 5);
    kit.lathe(
      0.02,
      0.29,
      0,
      [
        [0.215, 0],
        [0.215, 0.06],
      ],
      INK,
      14,
    );
    kit.at(
      0.2,
      0.29,
      0,
      () => kit.box(0.06, 0, 0, [0.24, 0.03, 0.4], [0x2fae7f, 0.25, 'office'], 0.012),
      { rz: -0.22 },
    );
  });
  head.position.y = 0.94;
  const arm = rig.part(body, (kit) => {
    kit.bar([0, 0, 0], [0.2, -0.16, 0.02], 0.12, PAPER);
    kit.bar([0.2, -0.16, 0.02], [0.44, -0.12, -0.02], 0.09, face);
    kit.bar([0.42, -0.16, -0.02], [0.47, 0.02, -0.02], 0.025, YELLOW);
  });
  arm.position.set(0.02, 0.82, 0.22);
  return { body, head, arm };
}

export interface Bug {
  root: Object3D;
  /** Two sets of three legs that step in turn. */
  legs: readonly [Object3D, Object3D];
}

export function buildBug(rig: Rig): Bug {
  const shell: Paint = [RED, 0.55, 'always'];
  const root = rig.part(null, (kit) => {
    kit.lathe(
      0,
      0.08,
      0,
      [
        [0.24, 0],
        [0.27, 0.08],
        [0.2, 0.24],
        [0.08, 0.31],
        [0, 0.32],
      ],
      shell,
      12,
      true,
    );
    kit.box(0, 0.2, -0.02, [0.025, 0.215, 0.44], INK);
    for (const [x, z] of [
      [0.14, 0.06],
      [-0.14, 0.06],
      [0.13, -0.12],
      [-0.13, -0.12],
    ] as const) {
      kit.ball(x, 0.27, z, 0.055, INK, 0.7, 5);
    }
    kit.ball(0, 0.08, 0.25, 0.13, INK);
    for (const side of [-0.06, 0.06]) {
      kit.ball(side, 0.2, 0.33, 0.05, [PAPER, 1, 'always']);
      kit.ball(side, 0.225, 0.37, 0.022, INK, 1, 5);
      kit.bar([side, 0.3, 0.28], [side * 2.4, 0.46, 0.36], 0.022, INK);
    }
  });
  const legs = (offset: number) =>
    rig.part(root, (kit) => {
      for (let leg = 0; leg < 3; leg++) {
        const side = (leg + offset) % 2 ? 1 : -1;
        const z = -0.16 + leg * 0.16;
        kit.bar([side * 0.18, 0.13, z], [side * 0.34, 0.16, z], 0.035, INK);
        kit.bar([side * 0.34, 0.17, z], [side * 0.4, 0, z], 0.035, INK);
      }
    });
  return { root, legs: [legs(0), legs(1)] };
}
