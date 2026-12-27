import type { PuzzleTexts } from '../types';

export default {
  title: 'Encontrar la posición de inserción partiendo la lista por la mitad',
  spec: `Busca el lugar que le toca a una lectura nueva de un sensor en una lista que se mantiene ordenada.

- readings tiene de 0 a 20 lecturas en orden ascendente, cada una un número entero de 0 a 1000. Puede haber lecturas iguales.
- value es un número entero de 0 a 1000.
- Devuelve el índice de la primera lectura mayor o igual que value. Si no hay ninguna, devuelve la longitud de la lista.
- Así, al insertar value en ese índice la lista sigue ordenada, y si ya había lecturas iguales a value, el value nuevo queda delante de ellas.
- La función no debe modificar readings.`,
  message:
    'El recorrido empezaba siempre por el principio de la lista. Ahora el rango se reduce a la mitad en cada paso, así que con veinte lecturas basta con mirar cinco como máximo. hi empieza una posición después del final, y es a propósito.',
  explanation:
    'La respuesta siempre está entre los índices lo y hi, ambos incluidos, y por eso hi empieza en la longitud: esa es la respuesta cuando todas las lecturas son menores. mid siempre es menor que hi, así que el código nunca lee más allá del final. hi = mid conserva una lectura que puede ser la respuesta y lo = mid + 1 descarta una que no puede serlo, así que cuando los dos índices se encuentran, apuntan a la primera lectura que no es menor que value.',
  refusals: {
    'Pass exactly two arguments: readings, value.':
      'Pasa exactamente dos argumentos: readings, value.',
    'readings must be a list of numbers.': 'readings debe ser una lista de números.',
    'readings can hold at most 20 numbers.': 'readings puede tener 20 números como máximo.',
    'Each reading must be a whole number from 0 to 1000.':
      'Cada lectura debe ser un número entero de 0 a 1000.',
    'readings must be in ascending order.': 'readings debe estar en orden ascendente.',
    'value must be a whole number from 0 to 1000.': 'value debe ser un número entero de 0 a 1000.',
  },
} satisfies PuzzleTexts;
