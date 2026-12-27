import { pile, token, units, type Drawing } from '../../drawings';

/** The items to pack, beside one box of each size. How to pack them is for the player to find. */
export const drawing: Drawing = {
  words: ['item', 'items', 'box sizes', '# box', '# boxes', 'No exact fit (-1)'],
  input: (...args) =>
    args.length === 2
      ? units(args[0], args[1], {
          unit: args[0] === 1 ? 'item' : 'items',
          container: 'box sizes',
        })
      : null,
  // The spec gives -1 a meaning of its own.
  output: (count) => (count === -1 ? token('No exact fit (-1)') : pile(count, 'box', 'boxes')),
};
