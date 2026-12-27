import type { PuzzleTexts } from '../types';

export default {
  title: 'Llenar cajas sin la tabla de consulta',
  spec: `Devuelve el menor número de cajas que hacen falta para guardar exactamente la cantidad de artículos indicada.

- Todas las cajas deben quedar completamente llenas. Cada tamaño se puede usar cualquier número de veces.
- Si ninguna combinación de cajas llenas suma exactamente esa cantidad de artículos, el resultado es -1.
- items es un número entero de 1 a 60. sizes tiene de 1 a 5 tamaños, sin repetir y en cualquier orden, cada uno un número entero de 1 a 60. sizes no se debe modificar.`,
  message:
    'La versión vieja rellenaba una tabla con todos los pedidos más pequeños, incluidos los que nadie hizo. Esta llena primero las cajas más grandes y retrocede cuando los artículos no encajan.',
  explanation:
    'Devuelve la primera combinación que encaja, no la que usa menos cajas. Con 6 artículos empieza por la caja de 4 y termina con dos cajas de 1, es decir, 3 cajas. Bastaban dos cajas de 3.',
  incident:
    'Un pedido que cabe en 2 cajas llega en 30, y 29 de ellas traen un solo calcetín cada una',
  refusals: {
    'Pass exactly two arguments: items, sizes.': 'Pasa exactamente dos argumentos: items, sizes.',
    'items must be a whole number from 1 to 60.': 'items debe ser un número entero de 1 a 60.',
    'sizes must be a list of 1 to 5 numbers.': 'sizes debe ser una lista de 1 a 5 números.',
    'Each size must be a whole number from 1 to 60.':
      'Cada tamaño debe ser un número entero de 1 a 60.',
    'sizes must all be different.': 'sizes no puede tener tamaños repetidos.',
  },
  words: {
    item: 'artículo',
    items: 'artículos',
    'box sizes': 'tamaños de caja',
    '# box': '# caja',
    '# boxes': '# cajas',
    'No exact fit (-1)': 'Sin combinación exacta (-1)',
  },
} satisfies PuzzleTexts;
