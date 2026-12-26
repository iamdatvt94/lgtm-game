import { ROOMS, type RoomKind } from './plan';

/** Everything that glows is wired to a circuit, so one uniform switches it. Rooms come first. */
const EXTRA = ['always', 'sign', 'eyes', 'beacon', 'city'] as const;

export type Circuit = RoomKind | (typeof EXTRA)[number];

const ALL: readonly Circuit[] = [...ROOMS, ...EXTRA];

export const CIRCUITS = ALL.length;
export const circuitIndex = (circuit: Circuit) => ALL.indexOf(circuit);
