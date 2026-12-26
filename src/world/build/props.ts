import type { Kit, Paint } from '../kit';
import { CARD, GREEN, INK, PAPER, RED, STEEL, WOOD, WOOD_DARK, YELLOW } from '../palette';

const GLASS = 0xcaf5e6;

/** The big specimen jar. Ribs and rims stand in for glass, which would need its own pass. */
export function drawBigJar(kit: Kit): void {
  for (let rib = 0; rib < 8; rib++) {
    const angle = (rib / 8) * Math.PI * 2;
    kit.box(
      Math.cos(angle) * 0.46,
      0,
      Math.sin(angle) * 0.46,
      [0.03, 0.72, 0.03],
      [GLASS, 0.7, 'always'],
    );
  }
  kit.lathe(
    0,
    0,
    0,
    [
      [0.44, 0],
      [0.49, 0],
      [0.49, 0.05],
      [0.44, 0.05],
    ],
    GLASS,
    16,
  );
  kit.lathe(
    0,
    0.7,
    0,
    [
      [0.47, 0],
      [0.4, 0.1],
      [0, 0.1],
    ],
    GLASS,
    16,
  );
  kit.lathe(
    0,
    0.78,
    0,
    [
      [0.42, 0],
      [0.42, 0.15],
      [0, 0.15],
    ],
    YELLOW,
    16,
  );
}

export function drawParcel(kit: Kit): void {
  kit.box(0, 0, 0, [0.54, 0.42, 0.44], CARD, 0.025);
  kit.box(0, 0, 0, [0.12, 0.427, 0.447], PAPER);
  kit.box(0.17, 0.2, 0.221, [0.13, 0.1, 0.01], GREEN);
}

export function drawVan(kit: Kit): void {
  kit.box(-0.3, 0.2, 0, [1.55, 0.95, 0.98], PAPER, 0.06);
  kit.box(-0.3, 0.44, 0.488, [1.5, 0.16, 0.02], GREEN);
  kit.box(-0.3, 0.7, 0.488, [0.42, 0.26, 0.02], YELLOW, 0.01);
  kit.bar([-0.42, 0.84, 0.505], [-0.34, 0.76, 0.505], 0.045, GREEN);
  kit.bar([-0.34, 0.76, 0.505], [-0.18, 0.92, 0.505], 0.045, GREEN);
  kit.box(0.76, 0.2, 0, [0.62, 0.66, 0.92], GREEN, 0.09);
  kit.box(0.86, 0.52, 0, [0.44, 0.24, 0.94], 0x9fc9cf, 0.02);
  kit.box(-1.09, 0.26, 0, [0.03, 0.78, 0.8], INK);
  kit.box(1.07, 0.3, 0, [0.06, 0.1, 0.94], STEEL, 0.02);
  for (const side of [-0.32, 0.32]) {
    kit.box(1.075, 0.42, side, [0.04, 0.1, 0.13], [0xffe9b0, 1.5, 'always']);
  }
  for (const x of [-0.65, 0.68]) {
    for (const z of [-0.42, 0.42]) {
      kit.at(
        x,
        0.19,
        z,
        () => {
          kit.cylinder(0, -0.06, 0, 0.19, 0.12, INK, 12);
          kit.cylinder(0, 0.055, 0, 0.09, 0.02, STEEL, 8);
        },
        { rx: z > 0 ? Math.PI / 2 : -Math.PI / 2 },
      );
    }
  }
}

export function drawPet(kit: Kit, pet: 'cat' | 'vacuum'): void {
  if (pet === 'vacuum') {
    kit.lathe(
      0,
      0.02,
      0,
      [
        [0.24, 0],
        [0.25, 0.08],
        [0.21, 0.12],
        [0, 0.12],
      ],
      PAPER,
      14,
    );
    kit.cylinder(0, 0.13, 0, 0.09, 0.03, GREEN);
    kit.box(0, 0.08, 0.235, [0.1, 0.035, 0.02], [0xb8ffe0, 1.4, 'eyes']);
    return;
  }
  const fur = 0x3a3f3c;
  kit.ball(0, 0, -0.04, 0.16, fur, 0.85);
  kit.ball(0, 0.16, 0.12, 0.11, fur);
  for (const side of [-0.06, 0.06]) {
    kit.lathe(
      side,
      0.34,
      0.12,
      [
        [0.04, 0],
        [0, 0.08],
      ],
      fur,
      4,
    );
    kit.box(side * 0.7, 0.27, 0.225, [0.03, 0.03, 0.01], [YELLOW, 1.3, 'always']);
    kit.ball(side, 0, 0.15, 0.045, PAPER);
  }
  kit.bar([0, 0.05, -0.18], [0.2, 0.07, -0.28], 0.05, fur);
  kit.bar([0.2, 0.07, -0.28], [0.28, 0.2, -0.24], 0.045, fur);
}

export function drawBeacon(kit: Kit): void {
  kit.cylinder(0, 0, 0, 0.17, 0.07, INK, 12);
  kit.lathe(
    0,
    0.07,
    0,
    [
      [0.13, 0],
      [0.13, 0.16],
      [0.07, 0.25],
      [0, 0.26],
    ],
    [RED, 1.6, 'beacon'],
    12,
  );
}

/** A paper sun or moon on a stick. */
function drawDisc(kit: Kit, radius: number, face: Paint): void {
  kit.bar([0, -9, -0.04], [0, 0, -0.04], 0.07, WOOD);
  kit.at(0, 0, 0, () => kit.cylinder(0, -0.03, 0, radius, 0.07, face, 28), { rx: Math.PI / 2 });
}

export function drawSun(kit: Kit): void {
  drawDisc(kit, 0.95, [0xffc65c, 0.95, 'always']);
  for (let ray = 0; ray < 12; ray++) {
    kit.at(
      0,
      0,
      0,
      () =>
        kit.poly(
          [
            [1.03, -0.13, 0],
            [1.37, 0, 0],
            [1.03, 0.13, 0],
          ],
          [0xe58a2b, 0.9, 'always'],
        ),
      { rz: (ray * Math.PI) / 6 },
    );
  }
}

export function drawMoon(kit: Kit): void {
  drawDisc(kit, 0.62, [0xe9edd2, 0.62, 'always']);
  for (const [x, y, size] of [
    [-0.2, 0.15, 0.13],
    [0.18, -0.1, 0.17],
    [0.1, 0.3, 0.08],
  ] as const) {
    kit.at(x, y, 0.045, () => kit.cylinder(0, 0, 0, size, 0.012, 0xc9d1b4, 10), {
      rx: Math.PI / 2,
    });
  }
}

/** The "closed" board: small print, and a cross nobody can misread. */
export function drawNotice(kit: Kit): void {
  kit.bar([0, 0, 0], [0, 1.1, 0], 0.09, WOOD_DARK);
  kit.box(0, 0.62, 0.06, [1.35, 0.62, 0.06], PAPER, 0.02);
  kit.box(0, 1.14, 0.06, [1.35, 0.1, 0.07], RED);
  kit.box(0, 0.71, 0.095, [0.8, 0.04, 0.01], INK);
  kit.bar([-0.35, 0.8, 0.1], [0.35, 1.08, 0.1], 0.08, RED);
  kit.bar([-0.35, 1.08, 0.1], [0.35, 0.8, 0.1], 0.08, RED);
}
