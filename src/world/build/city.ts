import type { Kit, Paint } from '../kit';
import {
  GREEN,
  INK,
  LEAF,
  LEAF_DARK,
  PAPER,
  PINK,
  RED,
  ROBOTS,
  STEEL_DARK,
  WOOD,
  YELLOW,
} from '../palette';
import type { Flat, Layout } from '../plan';
import { random } from '../random';

const PAINTS = [0xe9d9ae, 0xe5aab0, 0x8cc0b0, 0xe8bf62, 0xa9c4d2] as const;
const CARD_BACK = 0x3a6a61;
const CARD_FRONT = 0x5b8d81;

/** What the company has done to a block: nothing, bought, given a roof, given a billboard, crowned. */
export type Stage = 0 | 1 | 2 | 3 | 4;

/** Blocks are bought one by one, then improved in the same order, round after round. */
export function blockStage({ purchases }: Layout, block: number, bought: number): Stage {
  const turn = purchases.indexOf(block);
  if (turn < 0) return 0;
  return Math.min(4, Math.ceil(Math.max(0, bought - turn) / purchases.length)) as Stage;
}

/** The city is stage scenery: flats of painted card, propped up behind the building. */
export function drawCity(kit: Kit, layout: Layout, lit: number, bought: number): void {
  layout.city.forEach((flat, block) =>
    drawFlat(kit, layout, flat, block, lit, blockStage(layout, block, bought)),
  );
}

function drawFlat(kit: Kit, layout: Layout, flat: Flat, block: number, lit: number, stage: Stage): void {
  const { x, z, width, height, top } = flat;
  const taste = random(layout.seed, 'flat', block);
  const middle = x + width / 2;
  const owned = taste.pick(PAINTS);
  const colour = stage ? owned : z < -1.5 ? CARD_BACK : CARD_FRONT;
  kit.box(middle, 0, z, [width, height, 0.07], colour);
  if (stage < 2) {
    if (top === 'box') kit.box(middle, height, z, [width * 0.55, 0.34, 0.07], colour);
    if (top === 'mast') kit.box(middle, height, z, [0.05, 0.6, 0.05], colour);
    if (top === 'slope') {
      kit.poly([[x, height, z], [x + width, height, z], [x + width, height + 0.4, z]], colour);
    }
  } else {
    drawCrown(kit, middle, height, z, width, taste.pick(['garden', 'tank', 'dome', 'clock'] as const));
  }
  if (stage) kit.box(middle, height - 0.08, z + 0.03, [width + 0.08, 0.1, 0.1], PAPER);
  if (stage >= 3) drawBillboard(kit, middle, height - 0.95, z + 0.06, width, taste);
  if (stage >= 4) {
    kit.box(middle, height - 0.17, z + 0.06, [width + 0.04, 0.045, 0.05], [YELLOW, 1.5, 'city']);
    for (const side of [x, x + width]) {
      kit.box(side, 0, z + 0.05, [0.045, height - 0.1, 0.05], [YELLOW, 1.1, 'city']);
    }
  }

  const columns = Math.floor((width - 0.2) / 0.27);
  const inset = (width - (columns - 1) * 0.27) / 2;
  const face = z + 0.037;
  const ceiling = height - (stage >= 3 ? 1.05 : 0.3);
  const order = random(layout.seed, 'windows', block);
  for (let y = 0.7; y < height - 0.3; y += 0.42) {
    for (let column = 0; column < columns; column++) {
      const rank = order();
      if (y + 0.21 > ceiling) continue;
      const left = x + inset + column * 0.27 - 0.07;
      const glow: Paint = [column % 2 ? 0xffd694 : 0xf9e7b4, 0.85, 'city'];
      const paint = rank < lit ? glow : stage ? 0x5c6f64 : 0x28473f;
      kit.poly([[left, y, face], [left + 0.14, y, face], [left + 0.14, y + 0.21, face], [left, y + 0.21, face]], paint);
    }
  }
} // prettier-ignore

function drawCrown(kit: Kit, x: number, y: number, z: number, width: number, crown: 'garden' | 'tank' | 'dome' | 'clock'): void {
  kit.at(x, y, z, () => {
    switch (crown) {
      case 'garden':
        kit.box(0, 0, 0, [width, 0.1, 0.3], WOOD);
        for (const side of [-0.28, 0, 0.28]) kit.ball(side * width, 0.05, 0, 0.2, side ? LEAF : LEAF_DARK);
        return;
      case 'tank':
        for (const side of [-0.2, 0.2]) kit.box(side, 0, 0, [0.05, 0.25, 0.05], STEEL_DARK);
        kit.cylinder(0, 0.22, 0, 0.32, 0.4, WOOD, 8);
        kit.lathe(0, 0.62, 0, [[0.36, 0], [0, 0.24]], GREEN, 8);
        return;
      case 'dome':
        kit.lathe(0, 0, 0, [[0.42, 0], [0.42, 0.1], [0.34, 0.3], [0.14, 0.46], [0, 0.48]], YELLOW, 9, true);
        kit.bar([0, 0.45, 0], [0, 0.8, 0], 0.035, INK);
        return;
      case 'clock':
        kit.box(0, 0, 0, [0.62, 0.72, 0.16], PAPER);
        kit.at(0, 0.38, 0.08, () => kit.cylinder(0, 0, 0, 0.23, 0.02, [0xfff3cf, 0.8, 'city'], 14), { rx: Math.PI / 2 });
        kit.bar([0, 0.38, 0.11], [0, 0.54, 0.11], 0.03, INK);
        kit.bar([0, 0.38, 0.11], [0.1, 0.34, 0.11], 0.03, INK);
    }
  });
} // prettier-ignore

/** Company advertising: a tick, a bug crossed out, or a smiling robot. */
function drawBillboard(kit: Kit, x: number, y: number, z: number, width: number, taste: ReturnType<typeof random>): void {
  const wide = Math.min(width - 0.1, 1.1);
  const advert = taste.pick(['tick', 'bug', 'robot'] as const);
  kit.at(x, y, z, () => {
    kit.box(0, 0, 0, [wide, 0.68, 0.05], PAPER);
    kit.tile(0, 0.05, 0.035, wide - 0.1, 0.58, [advert === 'bug' ? PINK : advert === 'tick' ? GREEN : YELLOW, 0.5, 'city']);
    if (advert === 'tick') {
      kit.bar([-0.2, 0.36, 0.05], [-0.05, 0.2, 0.05], 0.08, PAPER);
      kit.bar([-0.05, 0.2, 0.05], [0.24, 0.5, 0.05], 0.08, PAPER);
    } else if (advert === 'bug') {
      kit.ball(0, 0.2, 0.02, 0.13, INK);
      for (const leg of [0.24, 0.33, 0.42]) kit.box(0, leg, 0.04, [0.42, 0.025, 0.02], INK);
      kit.bar([-0.24, 0.14, 0.16], [0.24, 0.55, 0.16], 0.05, RED);
    } else {
      kit.box(0, 0.16, 0.04, [0.44, 0.34, 0.04], taste.pick(ROBOTS.slice(2)), 0.02);
      for (const eye of [-0.1, 0.1]) kit.box(eye, 0.32, 0.07, [0.06, 0.09, 0.01], INK);
      kit.box(0, 0.24, 0.07, [0.2, 0.03, 0.01], INK);
    }
  });
} // prettier-ignore
