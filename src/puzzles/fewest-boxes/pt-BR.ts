import type { PuzzleTexts } from '../types';

export default {
  title: 'Encaixotar sem a tabela auxiliar',
  spec: `Retorna o menor número de caixas em que cabe exatamente a quantidade de itens dada.

- Toda caixa deve estar completamente cheia. Cada tamanho pode ser usado quantas vezes for preciso.
- Se em nenhuma combinação de caixas cheias couber exatamente essa quantidade de itens, o resultado é -1.
- items é um número inteiro de 1 a 60. sizes contém de 1 a 5 números inteiros diferentes entre si, de 1 a 60, em qualquer ordem, e não pode ser modificado.`,
  message:
    'A versão antiga preenchia uma tabela para todos os pedidos menores, inclusive os que ninguém fez. Esta enche primeiro as caixas maiores e volta atrás quando os itens não cabem.',
  explanation:
    'Ele retorna a primeira combinação que serve, não a menor. Para 6 itens, começa com a caixa de 4 e termina com duas caixas de 1, o que dá 3 caixas. Duas caixas de 3 bastariam.',
  incident: 'Pedido que cabe em 2 caixas chega em 30, 29 delas com uma meia cada',
  refusals: {
    'Pass exactly two arguments: items, sizes.': 'Passe exatamente dois argumentos: items, sizes.',
    'items must be a whole number from 1 to 60.': 'items deve ser um número inteiro de 1 a 60.',
    'sizes must be a list of 1 to 5 numbers.': 'sizes deve ser uma lista de 1 a 5 números.',
    'Each size must be a whole number from 1 to 60.':
      'Cada tamanho deve ser um número inteiro de 1 a 60.',
    'sizes must all be different.': 'Os valores de sizes devem ser todos diferentes.',
  },
  words: {
    item: 'item',
    items: 'itens',
    'box sizes': 'tamanhos de caixa',
    '# box': '# caixa',
    '# boxes': '# caixas',
    'No exact fit (-1)': 'Sem encaixe exato (-1)',
  },
} satisfies PuzzleTexts;
