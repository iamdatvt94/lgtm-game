import type { PuzzleTexts } from '../types';

export default {
  title: 'Montar as iniciais do crachá encadeando métodos de string',
  spec: `Retorna as iniciais impressas em um crachá de conferência: a primeira letra de cada palavra do nome, em maiúscula, na ordem das palavras, sem nada entre elas.

- name tem de 0 a 40 caracteres e contém apenas letras (a-z e A-Z) e espaços.
- Uma palavra é uma sequência de letras. As palavras são separadas por um ou mais espaços, e name também pode começar ou terminar com espaços.
- Se name não tiver nenhuma palavra, o resultado é uma string vazia.`,
  message:
    'O loop e a flag dele sumiram. O nome passa por um trim, é dividido em palavras, e cada palavra entrega a primeira letra. Um nome sem nada continua ganhando um crachá vazio.',
  explanation:
    'split(" ") corta em cada espaço, então dois espaços seguidos deixam uma palavra vazia entre eles. Palavra vazia não tem primeira letra: word[0] é undefined, e chamar toUpperCase nele lança um erro. O loop antigo tratava qualquer sequência de espaços como um intervalo só.',
  incident:
    'Credenciamento de conferência trava em convidado com dois espaços no nome, fila chega ao estacionamento',
  refusals: {
    'Pass exactly one argument: name.': 'Passe exatamente um argumento: name.',
    'name must be a string.': 'name deve ser uma string.',
    'name can be at most 40 characters long.': 'name pode ter no máximo 40 caracteres.',
    'name can hold only the letters a to z and A to Z, and spaces.':
      'name só pode conter letras (a-z e A-Z) e espaços.',
  },
} satisfies PuzzleTexts;
