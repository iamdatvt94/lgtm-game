import type { PuzzleTexts } from '../types';

export default {
  title: 'Generar el mapa de asientos sin los bucles anidados',
  spec: `Genera el mapa de asientos de una proyección. Devuelve una lista de filas. Cada fila es una lista con un número por asiento: 1 si el asiento está ocupado, 0 si está libre.

- rows es el número de filas, un número entero de 1 a 6. seatsPerRow es el número de asientos de cada fila, un número entero de 1 a 8.
- taken tiene de 0 a 10 pares [row, seat]. Las filas y los asientos se numeran desde 0, así que row va de 0 a rows - 1 y seat va de 0 a seatsPerRow - 1.
- Un asiento puede aparecer más de una vez. Queda ocupado de todos modos.
- Todos los asientos que no aparecen están libres. taken no se debe modificar.`,
  message:
    'Dos bucles anidados y siete líneas, todo para escribir una cuadrícula de ceros. fill lo hace en una línea. La parte que marca los asientos ocupados es la misma de antes.',
  explanation:
    'fill pone el mismo array de fila en todas las posiciones, así que el mapa es una sola fila repetida varias veces. Marcar un asiento en una fila lo marca en todas. Los bucles viejos creaban un array nuevo para cada fila.',
  incident: 'El estreno se agota con 8 entradas vendidas y se proyecta para 8 personas',
  refusals: {
    'Pass exactly three arguments: rows, seatsPerRow, taken.':
      'Pasa exactamente tres argumentos: rows, seatsPerRow, taken.',
    'rows must be a whole number from 1 to 6.': 'rows debe ser un número entero de 1 a 6.',
    'seatsPerRow must be a whole number from 1 to 8.':
      'seatsPerRow debe ser un número entero de 1 a 8.',
    'taken must be a list of [row, seat] pairs.': 'taken debe ser una lista de pares [row, seat].',
    'taken can hold at most 10 pairs.': 'taken puede tener 10 pares como máximo.',
    'Each taken seat must be a [row, seat] pair.':
      'Cada asiento ocupado debe ser un par [row, seat].',
    'Each row must be a whole number from 0 to rows - 1.':
      'Cada row debe ser un número entero de 0 a rows - 1.',
    'Each seat must be a whole number from 0 to seatsPerRow - 1.':
      'Cada seat debe ser un número entero de 0 a seatsPerRow - 1.',
  },
} satisfies PuzzleTexts;
