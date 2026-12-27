import type { PuzzleTexts } from '../types';

export default {
  title: 'Contar las ubicaciones del almacén en tiempo lineal',
  spec: `Devuelve cuántas ubicaciones distintas del almacén aparecen en una lista de escaneos.

- Cada escaneo es un par [aisle, shelf]: pasillo y estante. Los pasillos están numerados del 1 al 40. Cada pasillo tiene estantes numerados del 1 al 120.
- Dos escaneos son la misma ubicación solo si coinciden tanto el pasillo como el estante.
- La lista tiene de 0 a 50 escaneos, en cualquier orden. La misma ubicación puede estar escaneada muchas veces.`,
  message:
    'El código viejo comparaba cada escaneo con todos los demás, y me lo tomé como algo personal. Un Set lo hace en una pasada.',
  explanation:
    'Multiplicar el pasillo por 100 deja sitio para estantes hasta el 100, pero los estantes llegan al 120. El estante 101 del pasillo 1 y el estante 1 del pasillo 2 se convierten los dos en 201 y se cuentan una sola vez.',
  incident: 'Un almacén pierde 800 estantes e insiste en que son "lógicamente contiguos"',
  refusals: {
    'Pass exactly one argument: scans.': 'Pasa exactamente un argumento: scans.',
    'scans must be a list of [aisle, shelf] pairs.':
      'scans debe ser una lista de pares [aisle, shelf].',
    'scans can hold at most 50 pairs.': 'scans puede tener 50 pares como máximo.',
    'Each scan must be an [aisle, shelf] pair.': 'Cada escaneo debe ser un par [aisle, shelf].',
    'Each aisle must be a whole number from 1 to 40.':
      'Cada pasillo debe ser un número entero de 1 a 40.',
    'Each shelf must be a whole number from 1 to 120.':
      'Cada estante debe ser un número entero de 1 a 120.',
  },
} satisfies PuzzleTexts;
