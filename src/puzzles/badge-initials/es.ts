import type { PuzzleTexts } from '../types';

export default {
  title: 'Sacar las iniciales de la credencial encadenando métodos de string',
  spec: `Devuelve las iniciales que se imprimen en la credencial de una conferencia: la primera letra de cada palabra del nombre, en mayúscula, en el orden de las palabras y sin nada entre ellas.

- name tiene de 0 a 40 caracteres y solo contiene espacios y letras de la a a la z y de la A a la Z, sin ñ ni acentos.
- Una palabra es una secuencia de letras seguidas. Las palabras se separan con uno o más espacios, y name también puede empezar o terminar con espacios.
- Si name no tiene palabras, el resultado es un string vacío.`,
  message:
    'Adiós al bucle y a su flag. El nombre pasa por trim, se parte en palabras y cada palabra entrega su primera letra. Un nombre sin nada dentro sigue recibiendo una credencial vacía.',
  explanation:
    'split(" ") corta en cada espacio, así que dos espacios seguidos dejan una palabra vacía entre ellos. Una palabra vacía no tiene primera letra: word[0] es undefined, y llamar a toUpperCase sobre eso lanza un error. El bucle viejo trataba cualquier secuencia de espacios como una sola separación.',
  incident:
    'La entrada a la conferencia se detiene ante un invitado con dos espacios en el nombre; la cola llega al estacionamiento',
  refusals: {
    'Pass exactly one argument: name.': 'Pasa exactamente un argumento: name.',
    'name must be a string.': 'name debe ser un string.',
    'name can be at most 40 characters long.': 'name puede tener 40 caracteres como máximo.',
    'name can hold only the letters a to z and A to Z, and spaces.':
      'name solo puede contener espacios y letras de la a a la z y de la A a la Z, sin ñ ni acentos.',
  },
} satisfies PuzzleTexts;
