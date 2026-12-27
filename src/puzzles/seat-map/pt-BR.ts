import type { PuzzleTexts } from '../types';

export default {
  title: 'Montar o mapa de assentos sem os loops aninhados',
  spec: `Monta o mapa de assentos de uma sessão de cinema. Retorna uma lista de fileiras. Cada fileira é uma lista com um número por assento: 1 se o assento está ocupado, 0 se está livre.

- rows é o número de fileiras, um número inteiro de 1 a 6. seatsPerRow é o número de assentos em cada fileira, um número inteiro de 1 a 8.
- taken contém de 0 a 10 pares [row, seat]: fileira e assento. Ambos são numerados a partir de 0, então row vai de 0 a rows - 1 e seat vai de 0 a seatsPerRow - 1.
- Um assento pode aparecer mais de uma vez na lista. Fica ocupado do mesmo jeito.
- Todo assento que não está na lista está livre. taken não pode ser alterado.`,
  message:
    'Dois loops aninhados e sete linhas, tudo isso para escrever uma grade de zeros. O fill resolve em uma linha. A parte que marca os assentos ocupados é a mesma de antes.',
  explanation:
    'O fill coloca o mesmo array em todas as posições, então o mapa é uma única fileira listada várias vezes. Marcar um assento em uma fileira marca esse assento em todas. Os loops antigos criavam um array novo para cada fileira.',
  incident: 'Estreia esgota depois de 8 ingressos e é exibida para 8 pessoas',
  refusals: {
    'Pass exactly three arguments: rows, seatsPerRow, taken.':
      'Passe exatamente três argumentos: rows, seatsPerRow, taken.',
    'rows must be a whole number from 1 to 6.': 'rows deve ser um número inteiro de 1 a 6.',
    'seatsPerRow must be a whole number from 1 to 8.':
      'seatsPerRow deve ser um número inteiro de 1 a 8.',
    'taken must be a list of [row, seat] pairs.': 'taken deve ser uma lista de pares [row, seat].',
    'taken can hold at most 10 pairs.': 'taken pode ter no máximo 10 pares.',
    'Each taken seat must be a [row, seat] pair.':
      'Cada assento ocupado deve ser um par [row, seat].',
    'Each row must be a whole number from 0 to rows - 1.':
      'Cada fileira deve ser um número inteiro de 0 a rows - 1.',
    'Each seat must be a whole number from 0 to seatsPerRow - 1.':
      'Cada assento deve ser um número inteiro de 0 a seatsPerRow - 1.',
  },
} satisfies PuzzleTexts;
