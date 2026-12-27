import type { PuzzleTexts } from '../types';

export default {
  title: 'Acortar la comprobación de reservas solapadas',
  spec: `Indica si dos reservas de la misma parcela de un camping se solapan. Devuelve true o false.

- Una reserva es un par [arrival, departure] de números de día: el de llegada y el de salida. Los días son números enteros de 1 a 365, y arrival es anterior a departure.
- Una reserva ocupa la parcela desde su día de llegada hasta su día de salida, sin incluir el día de salida.
- Dos reservas se solapan cuando hay al menos un día que ocupan ambas.
- Las reservas que solo se tocan no se solapan: un huésped puede llegar el día en que el otro se va.`,
  message:
    'Dos reservas chocan cuando cada una llega antes de que la otra se vaya. Esa es toda la regla, así que la lista de casos sobra.',
  explanation:
    'Dos reservas comparten un día si y solo si cada una llega antes de que la otra se vaya. Una reserva contenida en otra cumple las dos comparaciones. Las que solo se tocan fallan una de ellas, porque < es estricto. Toda reserva llega antes de irse, así que no hay más casos.',
  refusals: {
    'Pass exactly two arguments: a, b.': 'Pasa exactamente dos argumentos: a, b.',
    'Each booking must be an [arrival, departure] pair.':
      'Cada reserva debe ser un par [arrival, departure].',
    'arrival and departure must be whole numbers from 1 to 365.':
      'arrival y departure deben ser números enteros de 1 a 365.',
    'Each booking must arrive before it departs.':
      'En cada reserva, la llegada debe ser anterior a la salida.',
  },
} satisfies PuzzleTexts;
