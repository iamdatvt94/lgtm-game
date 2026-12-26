export const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** How far `time` is between two moments, from 0 to 1. */
export const span = (time: number, from: number, to: number) => clamp((time - from) / (to - from));

export const mix = (from: number, to: number, amount: number) => from + (to - from) * amount;

export const ease = (amount: number) => amount * amount * (3 - 2 * amount);

/** Overshoots a little before it settles, like something set down in a hurry. */
export function settle(amount: number): number {
  const left = amount - 1;
  return 1 + 2.7 * left ** 3 + 1.7 * left ** 2;
}

/** Up and back down: 0, 1, 0. */
export const arc = (amount: number) => 4 * amount * (1 - amount);
