import type { PuzzleTexts } from '../types';

export default {
  title: 'Atender um pedido em uma única passada',
  spec: `Retira um pedido do estoque de um depósito: ou tudo, ou nada. Retorna o estoque depois do pedido.

- stock associa o nome de cada produto às unidades na prateleira: de 0 a 6 produtos, cada um com um número inteiro de 0 a 100. Um nome tem de 1 a 8 letras minúsculas (a-z).
- lines contém de 0 a 6 linhas do pedido. Cada linha é um par [product, quantity], e cada quantidade é um número inteiro de 1 a 100.
- Um produto pode aparecer em várias linhas. As quantidades dessas linhas se somam.
- O pedido pode ser atendido quando, para cada produto nele, a quantidade total pedida não passa das unidades em estoque. Pedir exatamente o que há em estoque é permitido. Um produto que não está no estoque não tem unidades, então uma linha com ele não pode ser atendida.
- Se o pedido puder ser atendido, o resultado é o estoque com todas as quantidades pedidas descontadas. Um produto que chega a 0 continua no resultado.
- Se não puder ser atendido, nada é enviado, e o resultado é o estoque exatamente como estava.
- O resultado é um objeto novo com os mesmos produtos de stock, na mesma ordem. stock e lines não podem ser alterados.`,
  message:
    'A versão antiga percorria o pedido três vezes e montava um segundo objeto só para somar. Agora cada linha é conferida e retirada da prateleira em uma única passada. Continua trabalhando em uma cópia, então ninguém encosta no estoque recebido.',
  explanation:
    'O código novo desconta cada linha da cópia assim que passa por ela. Quando uma linha mais adiante não pode ser atendida, ele retorna essa cópia, e as linhas anteriores ficam descontadas mesmo sem nada ser enviado. O código antigo conferia o pedido inteiro antes de descontar qualquer coisa.',
  incident: 'Depósito registra sumiço de 300 barracas e encontra todas na prateleira',
  refusals: {
    'Pass exactly two arguments: stock, lines.': 'Passe exatamente dois argumentos: stock, lines.',
    'stock must be an object such as { tent: 4, stove: 2 }.':
      'stock deve ser um objeto como { tent: 4, stove: 2 }.',
    'stock can hold at most 6 products.': 'stock pode ter no máximo 6 produtos.',
    'Each product name must be 1 to 8 lowercase letters, a to z.':
      'Cada nome de produto deve ter de 1 a 8 letras minúsculas (a-z).',
    'Each stock count must be a whole number from 0 to 100.':
      'Cada quantidade em estoque deve ser um número inteiro de 0 a 100.',
    'lines must be a list of [product, quantity] pairs.':
      'lines deve ser uma lista de pares [product, quantity].',
    'lines can hold at most 6 order lines.': 'lines pode ter no máximo 6 linhas do pedido.',
    'Each order line must be a [product, quantity] pair.':
      'Cada linha do pedido deve ser um par [product, quantity].',
    'Each quantity must be a whole number from 1 to 100.':
      'Cada quantidade deve ser um número inteiro de 1 a 100.',
  },
} satisfies PuzzleTexts;
