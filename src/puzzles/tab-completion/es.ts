import type { PuzzleTexts } from '../types';

export default {
  title: 'Autocompletar con Tab: ordenar los nombres y comparar dos',
  spec: `Devuelve lo que la tecla Tab completa en la línea de comandos: el texto más largo con el que empiezan todos los nombres de la lista.

- names tiene de 0 a 10 strings. Cada uno tiene de 0 a 20 caracteres y contiene solo caracteres ASCII imprimibles (códigos 32 a 126, del espacio a ~).
- Una letra mayúscula y su minúscula son distintas.
- Una lista con un solo nombre da ese nombre. Si no todos los nombres empiezan con el mismo carácter, o la lista está vacía, el resultado es un string vacío.
- names no se debe modificar.`,
  message:
    'Adiós al bucle que recorría todos los nombres. Después de ordenar, los dos nombres más distintos quedan en los extremos, así que solo se comparan el primero y el último. A los nombres del medio ya se les comunicó que no hacen falta.',
  explanation:
    'En una lista ordenada, cada nombre está entre el primero y el último. Un nombre que está entre dos strings con un prefijo común también tiene que empezar con ese prefijo, así que los dos extremos deciden la respuesta. El sort trabaja sobre una copia, así que names no cambia, y compara códigos de caracteres, que son los mismos en todas las máquinas.',
  refusals: {
    'Pass exactly one argument: names.': 'Pasa exactamente un argumento: names.',
    'names must be a list of strings.': 'names debe ser una lista de strings.',
    'names can hold at most 10 strings.': 'names puede tener 10 strings como máximo.',
    'Each name must be 0 to 20 printable ASCII characters long.':
      'Cada nombre debe tener de 0 a 20 caracteres ASCII imprimibles.',
  },
} satisfies PuzzleTexts;
