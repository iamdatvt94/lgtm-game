import type { PuzzleTexts } from '../types';

export default {
  title: 'Páginas de la clasificación: un slice en vez de un bucle',
  spec: `Devuelve una página de una clasificación. La clasificación muestra las puntuaciones de mayor a menor, divididas en páginas.

- scores tiene de 0 a 30 puntuaciones en cualquier orden, cada una un número entero de 0 a 9999. Puede haber puntuaciones iguales, y cada una ocupa su propia fila.
- pageSize es el número de filas por página, de 1 a 10. page es el número de página, de 1 a 10. La página 1 empieza por la puntuación más alta.
- La última página puede tener menos filas que pageSize. Una página posterior a la última es una lista vacía.
- El resultado es una lista nueva. La función no debe modificar scores.`,
  message:
    'El bucle que copiaba fila por fila ahora es un solo slice. A slice no le importa que una página se pase del final, así que Math.min también se fue. Las nueve líneas ahora son dos, y ya estoy trabajando en la segunda.',
  explanation:
    'La página que se devuelve siempre es correcta, pero sort() ordena la propia lista: cambia el orden de scores, la lista que recibió la función, y la spec dice que scores no se debe modificar. El código viejo ordenaba una copia. slice solo copia la página, cuando la lista original ya está reordenada.',
  incident:
    'La clasificación ordena las puntuaciones pero no los nombres; el primero que se registró ya es campeón',
  refusals: {
    'Pass exactly three arguments: scores, page, pageSize.':
      'Pasa exactamente tres argumentos: scores, page, pageSize.',
    'scores must be a list of numbers.': 'scores debe ser una lista de números.',
    'scores can hold at most 30 numbers.': 'scores puede tener 30 números como máximo.',
    'Each score must be a whole number from 0 to 9999.':
      'Cada puntuación debe ser un número entero de 0 a 9999.',
    'page must be a whole number from 1 to 10.': 'page debe ser un número entero de 1 a 10.',
    'pageSize must be a whole number from 1 to 10.':
      'pageSize debe ser un número entero de 1 a 10.',
  },
} satisfies PuzzleTexts;
