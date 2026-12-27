import type { PuzzleTexts } from '../types';

export default {
  title: 'Extrair discountOn para os recibos reaproveitarem',
  spec: `Retorna quanto o cliente paga por um carrinho de compras, em centavos inteiros.

- O desconto é percentOff por cento da soma de todos os preços, arredondado para o centavo mais próximo. Exatamente meio centavo arredonda para cima.
- O resultado é a soma de todos os preços menos esse desconto.
- prices contém de 0 a 20 números inteiros de centavos, cada um de 1 a 100000. percentOff é um número inteiro de 0 a 100.`,
  message:
    'Passei o desconto para uma função própria, assim a página do recibo pode mostrá-lo ao lado de cada item. A fórmula foi copiada caractere por caractere.',
  explanation:
    'A spec arredonda uma vez só, na soma. O código novo arredonda uma vez por item, e os erros de arredondamento se acumulam. Para dois itens de 5 centavos com 10% de desconto, o desconto deveria ser de 1 centavo, mas cada item arredonda seu meio centavo para cima e o cliente ganha 2.',
  incident:
    'Promoção pela metade do preço deixa parafusos de 1 centavo de graça, cliente chega de caminhão',
  refusals: {
    'Pass exactly two arguments: prices, percentOff.':
      'Passe exatamente dois argumentos: prices, percentOff.',
    'prices must be a list of numbers.': 'prices deve ser uma lista de números.',
    'prices can hold at most 20 numbers.': 'prices pode ter no máximo 20 números.',
    'Each price must be a whole number from 1 to 100000.':
      'Cada preço deve ser um número inteiro de 1 a 100000.',
    'percentOff must be a whole number from 0 to 100.':
      'percentOff deve ser um número inteiro de 0 a 100.',
  },
} satisfies PuzzleTexts;
