import { DESK_Y } from './build/outside';
import { markPlace } from './build/marks';
import { towerIsLeft } from './cast';
import { PAPER, PINK, YELLOW } from './palette';
import type { Pieces } from './particles';
import { DEPTH, type History, type Layout, type Look } from './plan';
import { random } from './random';

const CLOUD = [[0, 0, 1.15], [-0.62, -0.12, 0.8], [0.6, -0.14, 0.85], [0.28, 0.26, 0.75], [-1.05, -0.24, 0.48], [1.05, -0.26, 0.5]] as const; // prettier-ignore

/** Cotton clouds, smoke over anything still broken, and steam from the reviewer's mug. */
export function drawCotton(
  cotton: Pieces,
  layout: Layout,
  look: Look,
  { marks }: History,
  time: number,
): void {
  const { width } = layout;
  const left = towerIsLeft(layout);
  const drift = 0.12 * Math.sin(time * 0.25);
  const clouds = left ? [[width * 0.78, 6.15], [width + 2.3, 5.5], [-0.3, 5.9]] : [[width * 0.2, 6.15], [width + 2.3, 5.6], [-0.9, 5.4]]; // prettier-ignore
  clouds.forEach(([x, y], index) => {
    const size = Math.min(1, look.rain * 3 - index * 0.6);
    for (const [dx, dy, puff] of CLOUD) {
      cotton.add(x! + dx * size + drift, y! + dy * size, -0.9, puff * size, 0x9fb0ab);
    }
  });

  for (const mark of marks) {
    if (mark.kind !== 'damage' || look.smoke === 0) continue;
    const [x, y, z] = markPlace(layout, mark);
    for (let puff = 0; puff < 6; puff++) {
      const age = (puff / 6 + 0.08 + time * 0.08) % 1;
      const size = (0.22 + 0.42 * age) * Math.min(1, (1 - age) * 3, age * 6) * look.smoke;
      const sway = 0.16 * Math.sin(puff * 2.6);
      cotton.add(x + sway + 0.35 * age, y + 0.65 + age, z + 0.25 + age * 0.4, size, 0x7d827d);
    }
  }

  for (let puff = 0; puff < 5; puff++) {
    const age = (puff / 5 + 0.1 + time * 0.05) % 1;
    const size = (0.45 + 0.4 * Math.sin(age * 3)) * Math.min(1, (1 - age) * 2.5, age * 5);
    cotton.add(-5.5 + 0.35 * Math.sin(age * 6), DESK_Y + 3 + age * 2.2, 0.2, size, 0xdde8e2);
  }
}

/** After a night survived, the pavement is still covered in confetti. */
export function drawConfetti(sheets: Pieces, layout: Layout, amount: number): void {
  if (amount < 1) return;
  const scatter = random(layout.seed, 'confetti');
  for (let sheet = 0; sheet < 34; sheet++) {
    sheets.add(
      scatter.between(-1, layout.width + 3.4),
      0.03,
      scatter.between(DEPTH + 0.15, DEPTH + 1.5),
      scatter.between(0.4, 0.75),
      scatter.pick([PAPER, YELLOW, PINK]),
      [0, scatter.between(0, 3), 0],
    );
  }
}
