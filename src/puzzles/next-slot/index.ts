import type { Puzzle } from '../types';

const before = `function nextSlotStart(minute, slot) {
  return Math.ceil(minute / slot) * slot;
}`;

const after = `function nextSlotStart(minute, slot) {
  const untilNextStart = (slot - (minute % slot)) % slot;
  return minute + untilNextStart;
}`;

const accepts = `function accepts(...args) {
  if (args.length !== 2) return "Pass exactly two arguments: minute, slot.";
  const [minute, slot] = args;
  if (!Number.isInteger(minute) || Object.is(minute, -0) || minute < 0 || minute > 1439) {
    return "minute must be a whole number from 0 to 1439.";
  }
  if (!Number.isInteger(slot) || slot < 1 || slot > 240) {
    return "slot must be a whole number from 1 to 240.";
  }
  return true;
}`;

export const nextSlot: Puzzle = {
  id: 'next-slot',
  since: 2,
  title: 'Find the next appointment slot without dividing',
  agent: 'Integer Ingrid',
  spec: `Returns the start of the first appointment slot that begins at or after a given time. Times are minutes since midnight.

- slot is the length of a slot in minutes. Slots start at 0 and at every multiple of slot: 0, slot, 2 * slot and so on.
- If minute is the start of a slot, the result is minute itself.
- minute is a whole number from 0 to 1439. slot is a whole number from 1 to 240.
- Slots continue past the end of the day, so the result can be 1440 or more.`,
  message:
    'Dividing the minutes only to multiply them back never sat well with me. This version asks how far away the next slot is and adds that. Whole numbers in, whole numbers out.',
  fn: 'nextSlotStart',
  params: [
    { name: 'minute', type: 'number' },
    { name: 'slot', type: 'number' },
  ],
  exampleInput: '130, 15',
  before,
  after,
  reference: before,
  accepts,
  verdict: 'clean',
  explanation:
    'minute % slot is the time since the last slot started, so slot minus that is the wait for the next one. When minute is already the start of a slot, the wait comes out as a whole slot, and the second % slot turns it into 0. Both numbers are whole and never negative, so no remainder is negative.',
};
