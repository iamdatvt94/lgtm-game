import { marks, show, timeline, type Drawing } from '../../drawings';

/** Requests on a line of time. The ruler is the 60 seconds of the spec, as a length only. */
export const drawing: Drawing = {
  words: ['allowed', 'refused', 'request'],
  input: (...args) =>
    args.length <= 2
      ? timeline(args[0], {
          unit: 's',
          ruler: 60,
          // While the player has not typed a limit yet, there is none to show.
          ...(args.length === 2 && { aside: `limit ${show(args[1])}` }),
        })
      : null,
  output: (allowed) => marks(allowed, { yes: 'allowed', no: 'refused', each: 'request' }),
};
