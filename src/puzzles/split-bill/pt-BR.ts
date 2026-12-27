import type { PuzzleTexts } from '../types';

export default {
  title: 'Dividir a conta sem uma variável para o resto',
  spec: `Divide uma conta entre as pessoas de uma mesa. Retorna uma lista com quanto cada pessoa paga, em centavos inteiros, na ordem dos lugares.

- Cada pessoa paga total dividido por people, arredondado para baixo.
- Os centavos que sobram são cobrados a mais, um por pessoa, começando pela primeira.
- total é um número inteiro de centavos de 0 a 100000. people é um número inteiro de 1 a 20.`,
  message:
    'Agora cada parte é calculada sozinha, então não há resto para manter em sincronia com o loop. O numerador diminui um por pessoa, e os centavos que sobram nunca precisaram de mais contabilidade do que isso.',
  explanation:
    'Escreva total como share * people + left, com left menor que people. A pessoa i, contando a partir de 0, paga share mais (left + people - 1 - i) dividido por people, arredondado para baixo. Essa parte extra é 1 quando i é menor que left e 0 nos outros casos, então as primeiras left pessoas pagam um centavo a mais, exatamente como antes, e nenhum centavo se perde.',
  refusals: {
    'Pass exactly two arguments: total, people.':
      'Passe exatamente dois argumentos: total, people.',
    'total must be a whole number from 0 to 100000.':
      'total deve ser um número inteiro de 0 a 100000.',
    'people must be a whole number from 1 to 20.': 'people deve ser um número inteiro de 1 a 20.',
  },
} satisfies PuzzleTexts;
