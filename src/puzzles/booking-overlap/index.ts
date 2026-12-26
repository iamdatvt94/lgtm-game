import type { Puzzle } from '../types';

const before = `function bookingsOverlap(a, b) {
  const [aArrival, aDeparture] = a;
  const [bArrival, bDeparture] = b;
  // a arrives during b
  if (aArrival >= bArrival && aArrival < bDeparture) {
    return true;
  }
  // a departs during b
  if (aDeparture > bArrival && aDeparture <= bDeparture) {
    return true;
  }
  // b lies inside a
  if (aArrival <= bArrival && aDeparture >= bDeparture) {
    return true;
  }
  return false;
}`;

const after = `function bookingsOverlap(a, b) {
  return a[0] < b[1] && b[0] < a[1];
}`;

const accepts = `function accepts(...args) {
  if (args.length !== 2) return "Pass exactly two arguments: a, b.";
  const isDay = (value) => Number.isInteger(value) && value >= 1 && value <= 365;
  for (const booking of args) {
    if (!Array.isArray(booking) || booking.length !== 2) {
      return "Each booking must be an [arrival, departure] pair.";
    }
    const [arrival, departure] = booking;
    if (!isDay(arrival) || !isDay(departure)) {
      return "arrival and departure must be whole numbers from 1 to 365.";
    }
    if (arrival >= departure) return "Each booking must arrive before it departs.";
  }
  return true;
}`;

export const bookingOverlap: Puzzle = {
  id: 'booking-overlap',
  since: 2,
  title: 'Shorten the double-booking check',
  agent: 'Boolean Bea',
  spec: `Tells whether two bookings of the same campsite pitch overlap. Returns true or false.

- A booking is a pair [arrival, departure] of day numbers. Days are whole numbers from 1 to 365, and arrival is before departure.
- A booking occupies the pitch from its arrival day up to, but not including, its departure day.
- Two bookings overlap when at least one day is occupied by both.
- Bookings that only touch do not overlap: one guest may arrive on the day the other departs.`,
  message:
    'Two bookings clash when each one arrives before the other departs. That is the whole rule, so the list of cases can go.',
  fn: 'bookingsOverlap',
  params: [
    { name: 'a', type: '[number, number]' },
    { name: 'b', type: '[number, number]' },
  ],
  exampleInput: '[3, 8], [6, 10]',
  before,
  after,
  reference: before,
  accepts,
  verdict: 'clean',
  explanation:
    'Two bookings share a day exactly when each one arrives before the other departs. A booking that lies inside another passes both comparisons. Bookings that only touch fail one of them, because < is strict. Every booking arrives before it departs, so there is no other case.',
};
