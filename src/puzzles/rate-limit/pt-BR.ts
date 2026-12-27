import type { PuzzleTexts } from '../types';

export default {
  title: 'Rate limiter: parar de guardar cada requisição',
  spec: `Decide quais requisições de um cliente são permitidas. Retorna uma lista com true (permitida) ou false (recusada) para cada requisição, em ordem.

- times contém o segundo em que cada requisição chegou: de 0 a 30 números inteiros de 0 a 3600, em ordem crescente. Tempos iguais são permitidos e tratados na ordem da lista.
- Uma requisição no segundo t é recusada se limit ou mais requisições anteriores foram permitidas em um segundo maior que t - 60. Caso contrário, é permitida.
- Requisições recusadas não contam para o limite.
- limit é um número inteiro de 1 a 10.`,
  message:
    'A gente guardava uma lista de todas as requisições permitidas só para contar quantas eram. Agora há um contador e um timestamp, e o uso de memória não depende mais da nossa popularidade.',
  explanation:
    'A spec olha 60 segundos para trás a partir de cada requisição. O código novo zera o contador 60 segundos depois que uma janela abriu e esquece as requisições feitas no fim dessa janela. Com um limite de 2, as requisições em 0, 50, 60 e 70 passam todas, embora 50, 60 e 70 caibam em apenas 20 segundos.',
  incident: 'Rate limiter é derrotado por cliente com bom timing',
  refusals: {
    'Pass exactly two arguments: times, limit.': 'Passe exatamente dois argumentos: times, limit.',
    'times must be a list of numbers.': 'times deve ser uma lista de números.',
    'times can hold at most 30 numbers.': 'times pode ter no máximo 30 números.',
    'Each time must be a whole number from 0 to 3600.':
      'Cada tempo deve ser um número inteiro de 0 a 3600.',
    'times must be in ascending order.': 'times deve estar em ordem crescente.',
    'limit must be a whole number from 1 to 10.': 'limit deve ser um número inteiro de 1 a 10.',
  },
  words: { allowed: 'permitida', refused: 'recusada', request: 'requisição' },
} satisfies PuzzleTexts;
