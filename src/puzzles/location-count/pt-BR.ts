import type { PuzzleTexts } from '../types';

export default {
  title: 'Contar as posições do depósito em tempo linear',
  spec: `Retorna quantas posições diferentes do depósito aparecem em uma lista de leituras.

- Cada leitura é um par [aisle, shelf]: corredor e prateleira. Os corredores são numerados de 1 a 40. Todo corredor tem prateleiras numeradas de 1 a 120.
- Duas leituras são da mesma posição somente se tanto o corredor quanto a prateleira forem iguais.
- A lista contém de 0 a 50 leituras, em qualquer ordem. A mesma posição pode ser lida várias vezes.`,
  message:
    'O código antigo comparava cada leitura com todas as outras, e eu levei para o lado pessoal. Um Set resolve em uma passada.',
  explanation:
    'Multiplicar o corredor por 100 deixa espaço para prateleiras até 100, mas elas vão até 120. O corredor 1, prateleira 101, e o corredor 2, prateleira 1, dão os dois 201 e contam como uma posição só.',
  incident: 'Depósito perde 800 prateleiras e insiste que elas são "logicamente adjacentes"',
  refusals: {
    'Pass exactly one argument: scans.': 'Passe exatamente um argumento: scans.',
    'scans must be a list of [aisle, shelf] pairs.':
      'scans deve ser uma lista de pares [aisle, shelf].',
    'scans can hold at most 50 pairs.': 'scans pode ter no máximo 50 pares.',
    'Each scan must be an [aisle, shelf] pair.': 'Cada leitura deve ser um par [aisle, shelf].',
    'Each aisle must be a whole number from 1 to 40.':
      'Cada corredor deve ser um número inteiro de 1 a 40.',
    'Each shelf must be a whole number from 1 to 120.':
      'Cada prateleira deve ser um número inteiro de 1 a 120.',
  },
} satisfies PuzzleTexts;
