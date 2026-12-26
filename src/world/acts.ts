import type { Object3D } from 'three';
import { markPlace } from './build/marks';
import { VAN } from './build/outside';
import { BELT } from './build/rooms';
import { robotHome, show, wave, type Cast } from './cast';
import type { Point } from './kit';
import { arc, clamp, ease, mix, settle, span } from './motion';
import { PAPER, PINK, YELLOW } from './palette';
import type { Pieces } from './particles';
import {
  DEPTH,
  type Flat,
  type Growth,
  type History,
  type Layout,
  type Look,
  type Mark,
  type RoomKind,
} from './plan';
import { random } from './random';
import type { WorldEvent } from './types';

/** What an act may touch. Everything was just put in its resting place, so acts keep no state. */
export interface Set {
  cast: Cast;
  layout: Layout;
  history: History;
  /** Already part of the way from the old look to the new one. */
  look: Look;
  cotton: Pieces;
  sheets: Pieces;
  /** Holds a lamp over one place. */
  shine(at: Point, size: Point, strength: number): void;
  /** The mark this decision leaves, if it leaves one, scaled about its own place. */
  newest: { mark: Mark; mesh: Object3D } | null;
}

/** One staged reaction. Times are in seconds. */
export interface Act {
  length: number;
  /** When the old look starts giving way to the new one, and when it is gone. */
  change: readonly [from: number, to: number];
  play(time: number, set: Set): void;
}

const STOREYS: readonly (readonly RoomKind[])[] = [['server', 'archive', 'shipping'], ['agents', 'lab'], ['office']]; // prettier-ignore
const SHEETS = [PAPER, PAPER, YELLOW, PINK] as const;

function place(part: Object3D, x: number, y: number, z: number, scale = 1): void {
  part.position.set(x, y, z);
  part.scale.setScalar(scale);
}

const pop = ({ newest }: Set, amount: number) => newest?.mesh.scale.setScalar(settle(amount));

/** The bug makes a run for it, and a jar comes down. */
const caught: Act = {
  length: 2.4,
  change: [0.9, 1.4],
  play(time, set) {
    const { cast, layout, look, newest } = set;
    const { agents, lab } = layout.rooms;
    const run = span(time, 0, 0.42);
    const drop = span(time, 0.38, 0.55);
    const carry = ease(span(time, 0.8, 1.36));
    const from = [agents.x + mix(4.5, 2.9, run), agents.y + 0.03, 2.35] as const;
    const to = newest ? markPlace(layout, newest.mark) : ([lab.x + 1.4, lab.y + 1, 0.4] as const);
    const size = mix(1.4, 0.3, carry);
    const x = mix(from[0], to[0], carry);
    const y = mix(from[1], to[1], carry) + 0.5 * arc(carry);
    const z = mix(from[2], to[2], carry) + 0.6 * arc(carry);

    if (time < 1.36) {
      const struggle = time > 0.55 ? 0.12 * wave(time, 0.12) : 0;
      place(cast.bug.root, x, y, z, size);
      cast.bug.root.rotation.set(0, -Math.PI / 2 + 0.5 + struggle, 0);
      cast.bug.legs[0].rotation.x = 0.35 * wave(time, 0.12);
      cast.bug.legs[1].rotation.x = -0.35 * wave(time, 0.12);
      if (time > 0.34) {
        const bounce = 0.16 * arc(span(time, 0.55, 0.7));
        place(cast.jar, x, y + mix(1.1, 0, drop * drop) + bounce, z, size);
        cast.jar.rotation.z = 0.5 * bounce;
      }
    }
    pop(set, span(time, 1.34, 1.5));
    look.power.lab += 0.8 * arc(span(time, 1.1, 1.5));
    // On a full shelf one more jar is easy to miss, so the lab dims around it for a moment.
    if (newest) {
      const lamp = ease(span(time, 1.4, 1.5)) * (1 - ease(span(time, 2.2, 2.4)));
      set.shine([to[0], to[1] + 0.15, to[2]], [0.3, 0.34, 0.4], 1.3 * lamp);
      look.power.lab *= 1 - 0.65 * lamp;
    }

    const fright = arc(span(time, 0.1, 0.5));
    const joy = arc(span(time, 0.6, 1)) + arc(span(time, 1, 1.4));
    for (const { plan, root, left, right } of cast.robots) {
      if (plan.room !== 'agents') continue;
      root.position.y += 0.22 * fright + 0.12 * joy;
      const up = 2.5 * Math.max(fright, ease(span(time, 0.55, 0.7)) * (1 - span(time, 1.3, 1.5)));
      left.rotation.z -= up;
      right.rotation.z += up;
    }
  },
};

/** Parcel, van, gone. The money comes back as something new. */
const shippedClean: Act = {
  length: 2.2,
  change: [1.5, 1.8],
  play(time, set) {
    const { cast, layout, look } = set;
    const { shipping } = layout.rooms;
    const ride = ease(span(time, 0, 0.62));
    const end = layout.width + 1.2;
    if (time < 0.62) {
      place(cast.parcel, mix(shipping.x + 1.2, end, ride), BELT.top, BELT.z, 1.75);
    }
    const loaded = arc(span(time, 0.57, 0.78));
    const away = span(time, 0.78, 1.15) ** 2;
    cast.van.position.x += 3.6 * away;
    cast.van.position.y += 0.18 * loaded + (away > 0.6 ? -0.4 : 0);
    cast.van.rotation.z = 0.1 * arc(span(time, 0.76, 1));
    if (time > 0.78) cast.van.scale.setScalar(time < 1.15 ? 1 - 0.85 * away ** 2 : 0);
    if (time > 1.65) {
      // The bay has stood empty for half a second. The next one backs in.
      place(cast.van, layout.width + VAN.x, 0, VAN.z, settle(span(time, 1.65, 1.95)));
    }
    burst(set, layout.width + VAN.x - 0.6, 1.1, VAN.z + 0.4, span(time, 0.62, 1.4));
    pop(set, span(time, 1.45, 1.7));
    reward(set, 1.6 * ease(span(time, 1.5, 1.65)) * (1 - ease(span(time, 2, 2.2))));
    look.power.shipping += 0.5 * arc(span(time, 0, 0.9));
    for (const { plan, right } of cast.robots) {
      if (plan.room === 'shipping') right.rotation.z += 2.6 * arc(span(time, 0.6, 1.7)) ** 0.5;
    }
  },
};

/** A handful of paper in the air. */
function burst({ sheets }: Set, x: number, y: number, z: number, age: number): void {
  if (age === 0 || age === 1) return;
  const spread = age * (2 - age);
  for (let sheet = 0; sheet < 18; sheet++) {
    const angle = sheet * 2.4;
    sheets.add(
      x + Math.cos(angle) * 1.5 * spread,
      y + (0.8 + (sheet % 3) * 0.4) * arc(age * 0.7),
      z + Math.sin(angle) * 0.8 * spread,
      1.2 * (1 - age ** 3),
      SHEETS[sheet % 4]!,
      [angle + age * 4, angle, age * 3],
    );
  }
}

const WIDE: readonly Growth[] = ['vines', 'lights', 'planter'];

/** Lights what a clean ship bought: a growth, a city block, or one it is saving up for. */
function reward({ layout, history, newest, shine }: Set, strength: number): void {
  if (newest) {
    const [x, y, z] = markPlace(layout, newest.mark);
    if (WIDE.includes(layout.growth[newest.mark.slot]!)) shine([x, y, z], [7, 0.8, 0.6], strength);
    else shine([x, y + 0.6, z], [1.3, 1.5, 1.2], strength);
    return;
  }
  const { city, purchases } = layout;
  const turn = (offset: number) => city[purchases[(history.blocks + offset) % purchases.length]!]!;
  // The building hides most of the others from where the camera stands.
  const inView = (flat: Flat) => flat.z > -1.5 && flat.x + flat.width / 2 > layout.width;
  const next = purchases.map((_, offset) => turn(offset)).find(inView);
  const { x, z, width, height } = history.boughtNow ? turn(-1) : (next ?? turn(0));
  shine([x + width / 2, height / 2, z], [width * 0.75, height * 0.8, 0.5], strength);
}

/** A beat of silence. Then the building goes, one floor at a time. */
const shippedBug: Act = {
  length: 2.8,
  change: [1.9, 2.5],
  play(time, set) {
    const { cast, layout, look, cotton, newest } = set;
    const recovery = span(time, 1.9, 2.6);
    STOREYS.forEach((rooms, storey) => {
      const failed = span(time, 0.25 + storey * 0.22, 0.32 + storey * 0.22) * (1 - recovery);
      for (const room of rooms) {
        look.power[room] *= 1 - failed;
        // One slow pulse, well under the three a second that can harm someone.
        const pulse = 0.65 + 0.35 * wave(time, 0.8);
        look.alarm[room] = Math.max(look.alarm[room], failed * span(time, 0.85, 1) * pulse);
      }
    });
    look.sign *= 1 - span(time, 0.5, 0.56) * (1 - recovery);
    look.beacon = Math.max(look.beacon, span(time, 0.8, 0.95) * (0.65 + 0.35 * wave(time, 0.8)) * (1 - recovery)); // prettier-ignore

    pop(set, span(time, 0.8, 0.95));
    if (newest) {
      const [x, y, z] = markPlace(layout, newest.mark);
      // It rolls out of the front of the building, where nobody can miss it.
      for (let puff = 0; puff < 20; puff++) {
        const age = span(time, 0.7 + (puff % 5) * 0.09, 2 + (puff % 4) * 0.2);
        if (age === 0) continue;
        const spread = Math.sqrt(age);
        const angle = puff * 2.4;
        cotton.add(
          x + Math.cos(angle) * 1.1 * spread,
          y + 0.35 + Math.abs(Math.sin(angle)) * 0.6 * spread + age * 1.1,
          mix(z + 0.3, DEPTH + 0.6, Math.min(1, age * 4)),
          (0.35 + 0.75 * spread) * Math.min(1, (1 - age) * 2),
          puff % 3 ? 0x6e746f : 0xa9aea8,
        );
      }
    }

    const panic = span(time, 0.8, 0.95) * (1 - span(time, 1.95, 2.2));
    cast.robots.forEach(({ plan, root, head, left, right }, index) => {
      const [homeX, , homeZ] = robotHome(layout, plan);
      const room = layout.rooms[plan.room];
      const lap = (time - 0.8) * (5.5 + (index % 3)) * (index % 2 ? 1 : -1) + index;
      const runX = room.x + room.width / 2 + Math.cos(lap) * room.width * 0.34;
      const runZ = 2 + Math.sin(lap) * 0.4;
      root.position.x = mix(homeX, runX, panic);
      root.position.z = mix(homeZ, runZ, panic);
      root.position.y += 0.1 * panic * Math.abs(wave(time, 0.3, index * 0.2));
      const heading = Math.atan2(-Math.sin(lap) * room.width * 0.34, Math.cos(lap) * 0.4);
      root.rotation.y = mix(plan.turn, index % 2 ? heading : heading + Math.PI, panic);
      left.rotation.set(
        mix(left.rotation.x, 0.3 * wave(time, 0.26), panic),
        0,
        -0.12 - 2.6 * panic,
      );
      right.rotation.set(mix(right.rotation.x, -0.3 * wave(time, 0.26), panic), 0, 0.12 + 2.6 * panic); // prettier-ignore
      head.rotation.y = 0;
    });
    cast.reviewer.head.rotation.z = -0.16 - 0.35 * span(time, 1, 1.2) * (1 - recovery);
  },
};

/** No reason given, so the paperwork lands on everybody. */
const blocked: Act = {
  length: 1.75,
  change: [0.7, 1.2],
  play(time, set) {
    const { cast, layout, sheets } = set;
    const { archive, office } = layout.rooms;
    const fall = random(layout.seed, 'fall');
    for (let sheet = 0; sheet < 66; sheet++) {
      const room = sheet % 3 ? archive : office;
      const start = fall.between(0, 0.5);
      const x = room.x + fall.between(0.25, room.width - 0.25);
      const z = fall.between(1.2, 2.6);
      // Half of it slides out of the building and lies about on the pavement.
      const spills = sheet % 2 === 0;
      const landZ = spills ? DEPTH + fall.between(0.25, 1.3) : z;
      const landX = x + (spills ? fall.between(-0.8, 0.8) : 0);
      const landY = (spills ? 0.05 : room.y + 0.04) + fall.between(0, spills ? 0.12 : 0.35);
      const colour = fall.pick(SHEETS);
      const turn = fall.between(0, 6);
      const drop = span(time, start, start + (spills && room === office ? 0.6 : 0.45));
      if (drop === 0) continue;
      const flutter = (1 - drop) * 1.2;
      sheets.add(
        mix(x, landX, drop) + 0.12 * wave(time, 0.5, turn) * (1 - drop),
        // Out over the edge first, then down.
        mix(room.y + 1.6, landY, spills ? drop ** 2 : drop * (2 - drop)),
        mix(z, landZ, drop * (2 - drop)),
        2 * (1 - ease(span(time, 1.45, 1.75))),
        colour,
        [flutter * Math.sin(turn + time * 9), turn, flutter * Math.cos(turn + time * 8)],
      );
    }
    pop(set, span(time, 0.75, 1.05));
    const sulk = ease(span(time, 0.5, 0.75)) * (1 - ease(span(time, 1.45, 1.75)));
    for (const { head, left, right } of cast.robots) {
      head.rotation.x += 0.42 * sulk;
      head.position.y -= 0.04 * sulk;
      left.rotation.x = mix(left.rotation.x, 0, sulk);
      right.rotation.x = mix(right.rotation.x, 0, sulk);
    }
    cast.reviewer.arm.rotation.z += 0.9 * arc(span(time, 0, 0.35));
  },
};

/** Nothing found. Everyone involved agrees it was worth a try. */
const miss: Act = {
  length: 0.9,
  change: [0, 0.1],
  play(time, { cast, layout, sheets }) {
    const shrug = ease(span(time, 0.05, 0.25)) * (1 - ease(span(time, 0.6, 0.9)));
    cast.robots.forEach(({ plan, root, head, left, right }, index) => {
      if (plan.room !== 'agents') return;
      root.position.y += 0.03 * shrug;
      head.rotation.z = (index % 2 ? -0.35 : 0.35) * shrug;
      left.rotation.set(mix(left.rotation.x, 0, shrug), 0, -0.12 - 1.25 * shrug);
      right.rotation.set(mix(right.rotation.x, 0, shrug), 0, 0.12 + 1.25 * shrug);
    });
    cast.reviewer.head.rotation.y -= 0.35 * shrug;
    const { x, y, width } = layout.rooms.office;
    const toss = span(time, 0.1, 0.7);
    if (toss < 1) {
      sheets.add(
        x + width / 2 - 0.2 + toss * 1.1,
        y + 0.7 * (1 - toss) + 0.75 * arc(toss),
        1.9 + 0.6 * toss,
        1.1,
        PAPER,
        [toss * 7, 1, toss * 5],
      );
    }
  },
};

/** A new request goes up to the lit window. */
const reviewStarted: Act = {
  length: 1.1,
  change: [0, 0.1],
  play(time, { cast, layout, look, sheets }) {
    const sender = cast.robots[1]!;
    const [fromX, fromY, fromZ] = robotHome(layout, sender.plan);
    const { office } = layout.rooms;
    const flight = ease(span(time, 0.15, 0.85));
    sender.right.rotation.x -= 1.5 * arc(span(time, 0, 0.45));
    if (time < 0.95) {
      sheets.add(
        mix(fromX, office.x + office.width / 2 + 0.3, flight),
        mix(fromY + 1, office.y + 0.62, flight) + 0.35 * arc(flight),
        mix(fromZ + 0.5, 1.6, flight) + 2.3 * arc(flight),
        mix(1.1, 1.7, arc(flight)),
        YELLOW,
        [0.9 * arc(flight), 0.4, 0.5 * arc(flight)],
      );
    }
    cast.reviewer.head.rotation.z += 0.3 * arc(span(time, 0.35, 1.1));
    look.power.office += 0.35 * arc(span(time, 0.7, 1.1));
  },
};

/** The input is running. Every robot in the building looks up and stops typing. */
const probing: Act = {
  length: 1.4,
  change: [0, 0.1],
  play(time, { cast, layout, look }) {
    const stare = ease(span(time, 0, 0.2)) * (1 - ease(span(time, 1.1, 1.4)));
    const { office } = layout.rooms;
    for (const { plan, head, left, right, root } of cast.robots) {
      const [x, , z] = robotHome(layout, plan);
      const towards = Math.atan2(office.x + office.width / 2 - x, 1.2 + DEPTH - z);
      head.rotation.y = mix(
        head.rotation.y,
        clamp((towards - root.rotation.y + 1) / 2) * 2 - 1,
        stare,
      );
      head.rotation.x = -0.32 * stare;
      left.rotation.x = mix(left.rotation.x, -0.5, stare * 0.6);
      right.rotation.x = mix(right.rotation.x, -0.5, stare * 0.6);
    }
    cast.reviewer.body.rotation.z = -0.1 * stare;
    for (const room of layout.darkens) look.power[room] *= 1 - 0.3 * stare;
    look.power.office += 0.35 * stare;
  },
};

/** The sun is card too. */
const survived: Act = {
  length: 2.4,
  change: [0.1, 1.6],
  play(time, { cast, layout, sheets }) {
    const burst = random(layout.seed, 'burst');
    for (let sheet = 0; sheet < 66; sheet++) {
      const x = burst.between(-1, layout.width + 3);
      const start = burst.between(0.3, 1);
      const lands = start + burst.between(0.9, 1.3);
      const top = burst.between(5, 6.8);
      const turn = burst.between(0, 6);
      const colour = burst.pick(SHEETS);
      const fall = span(time, start, lands);
      if (fall === 0 || fall === 1) continue;
      sheets.add(
        x + 0.3 * wave(time, 0.9, turn),
        mix(top, 0.05, fall),
        burst.between(DEPTH + 0.2, DEPTH + 1.4),
        0.8 * Math.min(1, fall * 8),
        colour,
        [turn + time * 5, turn, time * 4],
      );
    }
    cast.robots.forEach(({ root }, index) => {
      root.position.y += 0.2 * Math.abs(wave(time, 0.8, index * 0.13)) * span(time, 0.4, 0.7) * (1 - span(time, 1.9, 2.4)); // prettier-ignore
    });
  },
};

/** The lights go out behind the last person in the building. */
const bankrupt: Act = {
  length: 2.6,
  change: [2.3, 2.6],
  play(time, { cast, layout, look }) {
    layout.darkens.forEach((room, index) => {
      const out = span(time, 0.2 + index * 0.24, 0.3 + index * 0.24);
      look.power[room] *= 1 - out;
      look.alarm[room] *= 1 - out;
    });
    look.sign *= 1 - span(time, 1.4, 1.5);
    look.eyes *= 1 - span(time, 1.5, 1.8);
    const slump = ease(span(time, 1.3, 1.8));
    for (const { head, left, right } of cast.robots) {
      head.rotation.x = 0.45 * slump;
      left.rotation.x = mix(left.rotation.x, -0.12, slump);
      right.rotation.x = mix(right.rotation.x, -0.12, slump);
    }
    cast.reviewer.head.rotation.z = mix(-0.16, -0.5, ease(span(time, 1.8, 2.3)));
    show(cast.notice, time > 1.7);
    cast.notice.position.y = mix(2.2, 0, span(time, 1.7, 1.9) ** 2);
  },
};

const DECISIONS = { caught, 'shipped-clean': shippedClean, 'shipped-bug': shippedBug, blocked };

/** Nothing for an event or outcome this version does not know. */
export function actFor(event: WorldEvent): Act | undefined {
  switch (event.type) {
    case 'review-started':
      return reviewStarted;
    case 'probing':
      return probing;
    case 'miss':
      return miss;
    case 'decision':
      return Object.hasOwn(DECISIONS, event.decision.outcome)
        ? DECISIONS[event.decision.outcome]
        : undefined;
    case 'shift-ended':
      return event.survived ? survived : bankrupt;
  }
}
