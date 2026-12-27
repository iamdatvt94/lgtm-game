import type { PuzzleTexts } from '../types';

export default {
  title: 'Contar las coincidencias de una búsqueda con una expresión regular',
  spec: `Cuenta cuántas veces aparece un término de búsqueda en una línea de texto. El número se muestra junto a cada resultado de la búsqueda.

- text tiene de 0 a 80 caracteres y term tiene de 1 a 6 caracteres. Ambos contienen solo caracteres ASCII imprimibles (códigos 32 a 126, del espacio a ~).
- Solo cuentan las copias exactas de term. Una letra mayúscula y su minúscula son distintas.
- Las coincidencias se buscan de izquierda a derecha y no se solapan: después de una coincidencia, la búsqueda sigue justo donde esta termina. Por eso "aa" aparece 2 veces en "aaaaa".`,
  message:
    'Adiós al bucle de búsqueda hecho a mano. Ahora del recorrido se encarga el motor de expresiones regulares, el flag g hace que encuentre todas las coincidencias, y si no hay ninguna el resultado sigue siendo 0.',
  explanation:
    'new RegExp(term) lee el término como un patrón, no como texto literal. En "C++", el segundo + no tiene nada que repetir, así que construir el patrón lanza un error. Otros términos fallan en silencio: "1.5" también cuenta "125", porque un punto coincide con cualquier carácter.',
  incident:
    'El buscador de empleos se cae con "C++"; los candidatos creen que es la primera pregunta de la entrevista',
  refusals: {
    'Pass exactly two arguments: text, term.': 'Pasa exactamente dos argumentos: text, term.',
    'text must be a string of 0 to 80 printable ASCII characters.':
      'text debe ser un string de 0 a 80 caracteres ASCII imprimibles.',
    'term must be a string of 1 to 6 printable ASCII characters.':
      'term debe ser un string de 1 a 6 caracteres ASCII imprimibles.',
  },
} satisfies PuzzleTexts;
