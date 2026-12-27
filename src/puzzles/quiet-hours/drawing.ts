import { dial, show, token, type Drawing } from '../../drawings';

/** The three hours on a clock of 24. It marks no quiet stretch, because that would be the answer. */
export const drawing: Drawing = {
  input: (...args) =>
    args.length === 3
      ? dial(24, [
          { at: args[0], label: 'hour', hand: true },
          { at: args[1], label: 'start' },
          { at: args[2], label: 'end' },
        ])
      : null,
  output: (quiet) =>
    typeof quiet === 'boolean' ? token(show(quiet), quiet ? 'bell-off' : 'bell') : null,
};
