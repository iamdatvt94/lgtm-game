import { random } from './random';
import type { WorldDecision, WorldState } from './types';

/** Heights and depths, in robot-sized units. x runs along the facade, z towards the viewer. */
export const STOREY = 2.05;
export const SLAB = 0.16;
export const DEPTH = 2.7;

export const ROOMS = ['server', 'archive', 'shipping', 'agents', 'lab', 'office'] as const;
export type RoomKind = (typeof ROOMS)[number];

export interface Room {
  kind: RoomKind;
  x: number;
  y: number;
  width: number;
}

export type Head = 'screen' | 'dome' | 'bucket';
export type Hat = 'none' | 'aerial' | 'cap' | 'party' | 'headphones' | 'mug';

export interface RobotPlan {
  room: RoomKind;
  /** Position within the room. */
  x: number;
  z: number;
  /** Facing, in radians; 0 looks at the viewer's side. */
  turn: number;
  head: Head;
  hat: Hat;
  /** Index into the palette's robot colours. */
  colour: number;
  desk: boolean;
}

export const GROWTH = [
  'tree',
  'greenhouse',
  'solar',
  'lights',
  'vines',
  'parasol',
  'beehive',
  'planter',
  'duck',
  'flag',
] as const;
export type Growth = (typeof GROWTH)[number];

export const DAMAGE = [
  'rack-left',
  'agents-wall',
  'shipping-wall',
  'lab-window',
  'archive-leak',
  'rack-right',
  'roof',
] as const;
export type Damage = (typeof DAMAGE)[number];

export interface Layout {
  seed: number;
  name: string;
  scheme: number;
  rooms: Record<RoomKind, Room>;
  width: number;
  /** Extent of each storey, ground first. */
  storeys: readonly { x: number; width: number }[];
  towerRoof: 'gable' | 'tank' | 'sawtooth';
  pet: 'cat' | 'vacuum';
  robots: readonly RobotPlan[];
  reviewer: { skin: number; hair: number };
  mug: number;
  /** The order in which clean ships are rewarded and incidents land. */
  growth: readonly Growth[];
  damage: readonly Damage[];
  /** The order in which rooms lose power as health falls. The office never does. */
  darkens: readonly RoomKind[];
  city: readonly Flat[];
  /** Indices into `city`, in the order the company buys them. */
  purchases: readonly number[];
}

/** A trace of one decision that can still be pointed at. */
export interface Mark {
  /** The decision that left it. */
  id: string;
  kind: 'jar' | 'growth' | 'damage' | 'repair' | 'paper';
  /** Which place of its kind it takes. */
  slot: number;
}

/**
 * What all decisions so far add up to. Marks are the recent, individual ones; a company that is
 * months old folds its older ones into stars, bales, repairs and city blocks, so the picture
 * keeps changing while its size stays bounded.
 */
export interface History {
  marks: readonly Mark[];
  caught: number;
  clean: number;
  incidents: number;
  blocked: number;
  /** Display cases filled and packed away. */
  cases: number;
  /** Paper stacks strapped into bales and put out by the dock. */
  bales: number;
  /** Improvements bought in the city: one for every ten good decisions. */
  blocks: number;
}

/** One card building of the city behind the company. */
export interface Flat {
  x: number;
  z: number;
  width: number;
  height: number;
  top: 'box' | 'mast' | 'slope' | 'flat';
  /** How much of it shows above the company, in units. */
  exposed: number;
}

const NAMES_START = ['BIT', 'LOOP', 'NULL', 'MERGE', 'HEX', 'PING', 'FORK', 'CRON', 'DIFF', 'YAK'];
const NAMES_END = ['CO', 'LY', 'IO', 'WORKS', 'HAUS', 'OPS', 'INC', 'ERY'];
const LONGEST_NAME = 8;
/** Enough of the city to buy for months. */
const FEWEST_PURCHASES = 12;

export function planLayout(seed: number): Layout {
  const shape = random(seed, 'shape');
  const serverFirst = shape() < 0.5;
  const agentsFirst = shape() < 0.5;
  const towerLeft = shape() < 0.5;
  const serverWidth = shape.between(3.2, 3.7);
  const archiveWidth = shape.between(2.4, 2.8);
  const shippingWidth = 4.3;
  const width = serverWidth + archiveWidth + shippingWidth;
  const agentsWidth = 5;
  const labWidth = shape.between(2.6, 2.9);
  const upperWidth = agentsWidth + labWidth;
  const upperX = shape.pick([0, 0.25, 1]) * (width - upperWidth);
  const officeWidth = shape.between(3.3, 3.7);
  const officeX = towerLeft ? upperX : upperX + upperWidth - officeWidth;

  const room = (kind: RoomKind, storey: number, x: number, roomWidth: number): Room => ({
    kind,
    x,
    y: storey * STOREY,
    width: roomWidth,
  });

  const name = random(seed, 'name');
  const names = NAMES_START.flatMap((start) => NAMES_END.map((end) => start + end)).filter(
    ({ length }) => length <= LONGEST_NAME,
  );

  const decor = random(seed, 'decor');
  const darkens: RoomKind[] = ['server', 'archive', 'shipping', 'agents', 'lab'];

  const storeys = [
    { x: 0, width },
    { x: upperX, width: upperWidth },
    { x: officeX, width: officeWidth },
  ];
  const city = planCity(seed, storeys);
  const visible = [...city.keys()]
    .sort((a, b) => city[b]!.exposed - city[a]!.exposed)
    .filter((block, rank) => rank < FEWEST_PURCHASES || city[block]!.exposed > 1);

  return {
    seed,
    name: name.pick(names),
    scheme: decor(),
    rooms: {
      server: room('server', 0, serverFirst ? 0 : archiveWidth, serverWidth),
      archive: room('archive', 0, serverFirst ? serverWidth : 0, archiveWidth),
      shipping: room('shipping', 0, serverWidth + archiveWidth, shippingWidth),
      agents: room('agents', 1, agentsFirst ? upperX : upperX + labWidth, agentsWidth),
      lab: room('lab', 1, agentsFirst ? upperX + agentsWidth : upperX, labWidth),
      office: room('office', 2, officeX, officeWidth),
    },
    width,
    storeys,
    towerRoof: decor.pick(['gable', 'tank', 'sawtooth']),
    pet: decor.pick(['cat', 'vacuum']),
    robots: planRobots(seed),
    reviewer: { skin: decor(), hair: decor() },
    mug: decor(),
    growth: random(seed, 'growth').shuffle(GROWTH),
    damage: random(seed, 'damage').shuffle(DAMAGE),
    darkens: random(seed, 'power').shuffle(darkens),
    city,
    purchases: random(seed, 'purchases').shuffle(visible),
  };
}

function planCity(seed: number, storeys: Layout['storeys']): Flat[] {
  const card = random(seed, 'city');
  const flats: Flat[] = [];
  for (const { z, low, high } of [
    { z: -1.95, low: 4.4, high: 6.6 },
    { z: -1.15, low: 2.6, high: 5 },
  ]) {
    let x = -1.1 + card.between(0, 0.3);
    while (x < storeys[0]!.width + 2.6) {
      const width = card.between(0.95, 1.7);
      const height = card.between(low, high);
      const middle = x + width / 2;
      const floors = storeys.filter(
        (storey) => middle > storey.x && middle < storey.x + storey.width,
      );
      const exposed = height - Math.max(0, floors.length * STOREY - 0.5);
      flats.push({
        x,
        z,
        width,
        height,
        top: card.pick(['box', 'mast', 'slope', 'flat']),
        exposed,
      });
      x += width + card.between(-0.05, 0.12);
    }
  }
  return flats;
}

function planRobots(seed: number): RobotPlan[] {
  const cast = random(seed, 'robots');
  const heads = cast.shuffle<Head>(['screen', 'dome', 'bucket', 'screen', 'dome', 'bucket']);
  const hats = cast.shuffle<Hat>(['none', 'aerial', 'cap', 'party', 'headphones', 'mug', 'aerial']);
  const colours = cast.shuffle([0, 1, 2, 3, 4, 0, 1]);
  const jitter = () => cast.between(-0.08, 0.08);
  const posts: Pick<RobotPlan, 'room' | 'x' | 'z' | 'turn' | 'desk'>[] = [
    { room: 'agents', x: 1, z: 1.05, turn: 0.35, desk: true },
    { room: 'agents', x: 2.55, z: 1.05, turn: 0.35, desk: true },
    { room: 'agents', x: 4.1, z: 1.05, turn: 0.35, desk: true },
    { room: 'agents', x: 3.35 + jitter(), z: 2.15, turn: 0.1, desk: false },
    { room: 'shipping', x: 0.85, z: 2.05, turn: 0.9, desk: false },
    { room: 'server', x: 1.9 + jitter(), z: 2, turn: 0.2, desk: false },
    { room: 'lab', x: 1.2, z: 2, turn: 0.5, desk: false },
  ];
  return posts.map((post, index) => ({
    ...post,
    head: heads[index % heads.length]!,
    hat: hats[index]!,
    colour: colours[index]!,
  }));
}

export const CASE_SIZE = 15;
export const PAPER_SIZE = 12;
/** Incidents are still being cleaned up while they are among the last few, and recent. */
const FRESH_INCIDENTS = 3;
const FRESH_DECISIONS = 16;
const DECISIONS_PER_BLOCK = 10;

export function planHistory(decisions: readonly WorldDecision[]): History {
  const ids = (outcome: WorldDecision['outcome']) =>
    decisions.filter((decision) => decision.outcome === outcome).map(({ id }) => id);
  const caught = ids('caught');
  const clean = ids('shipped-clean');
  const incidents = ids('shipped-bug');
  const blocked = ids('blocked');

  const cases = fullSets(caught.length, CASE_SIZE);
  const bales = fullSets(blocked.length, PAPER_SIZE);
  const mark = (kind: Mark['kind']) => (id: string, slot: number) => ({ id, kind, slot });
  // Incidents go round the sites, so the last one at each site decides how it looks now.
  const recent = new Set(decisions.slice(-FRESH_DECISIONS).map(({ id }) => id));
  const sites = incidents
    .map((id, index) => ({
      id,
      kind:
        index >= incidents.length - FRESH_INCIDENTS && recent.has(id)
          ? ('damage' as const)
          : ('repair' as const),
      slot: index % DAMAGE.length,
    }))
    .slice(-DAMAGE.length);

  return {
    marks: [
      ...caught.slice(cases * CASE_SIZE).map(mark('jar')),
      ...clean.slice(0, GROWTH.length).map(mark('growth')),
      ...sites,
      ...blocked.slice(bales * PAPER_SIZE).map(mark('paper')),
    ],
    caught: caught.length,
    clean: clean.length,
    incidents: incidents.length,
    blocked: blocked.length,
    cases,
    bales,
    blocks: Math.floor((caught.length + clean.length) / DECISIONS_PER_BLOCK),
  };
}

/** Sets put away. The last full one stays out until something needs its place. */
function fullSets(count: number, size: number): number {
  return Math.max(0, Math.ceil(count / size) - 1);
}

/** Light and weather, as amounts from 0 to 1 unless noted. */
export interface Look {
  /** Brightness of each room. */
  power: Record<RoomKind, number>;
  /** How far each room has gone over to red emergency light. */
  alarm: Record<RoomKind, number>;
  /** Lit letters of the sign. */
  sign: number;
  /** Lit windows in the paper city: a few more for every good decision, for years. */
  city: number;
  eyes: number;
  beacon: number;
  rain: number;
  smoke: number;
  dawn: number;
}

export function planLook(state: WorldState, layout: Layout): Look {
  const health = Math.min(1, Math.max(0, state.health));
  const { caught, clean, marks } = planHistory(state.decisions);
  const smoking = marks.filter(({ kind }) => kind === 'damage').length;
  const bankrupt = health === 0 && state.ended === true;
  const dawn = state.ended && !bankrupt ? 1 : 0;

  const power = { office: bankrupt ? 0.8 : 1 } as Record<RoomKind, number>;
  const alarm = { office: 0 } as Record<RoomKind, number>;
  layout.darkens.forEach((kind, index) => {
    // The first room to go fails just under half health, the last one just above bankruptcy.
    const dark = health < 0.42 - index * 0.085;
    power[kind] = bankrupt ? 0 : dark ? 0.12 : 0.62 + 0.5 * health;
    alarm[kind] = dark && !bankrupt ? 0.6 : 0;
  });

  return {
    power,
    alarm,
    sign: bankrupt ? 0 : Math.min(1, 0.35 + health * 1.2),
    city: 1 - 0.88 * Math.exp((caught + clean) / -110),
    eyes: bankrupt ? 0 : 1,
    beacon: smoking > 0 && health < 0.42 && !state.ended ? 0.7 : 0,
    rain: dawn ? 0 : Math.max(0, Math.min(1, (0.5 - health) * 3)),
    smoke: bankrupt ? 0 : smoking ? Math.min(1, Math.max(0, 0.65 - health) * 3) : 0,
    dawn,
  };
}

const mixRooms = (from: Look['power'], to: Look['power'], amount: number): Look['power'] =>
  Object.fromEntries(
    ROOMS.map((kind) => [kind, from[kind] + (to[kind] - from[kind]) * amount]),
  ) as Look['power'];

/** A fresh look part of the way between two others, safe for an act to change. */
export function mixLook(from: Look, to: Look, amount: number): Look {
  const mix = (key: Exclude<keyof Look, 'power' | 'alarm'>) =>
    from[key] + (to[key] - from[key]) * amount;
  return {
    power: mixRooms(from.power, to.power, amount),
    alarm: mixRooms(from.alarm, to.alarm, amount),
    sign: mix('sign'),
    city: mix('city'),
    eyes: mix('eyes'),
    beacon: mix('beacon'),
    rain: mix('rain'),
    smoke: mix('smoke'),
    dawn: mix('dawn'),
  };
}
