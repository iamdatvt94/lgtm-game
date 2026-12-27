import type { PuzzleTexts } from '../types';

export default {
  title: 'Dar nome aos números mágicos de shippingFee',
  spec: `Retorna o frete de um pedido. Todos os valores são centavos inteiros.

- override é o frete definido pela equipe de suporte, de 0 a 10000, ou null se ela não definiu nenhum. Quando está definido, ele é o frete, seja qual for o subtotal.
- Caso contrário, o frete é grátis a partir de um subtotal de 5000 e custa 599 abaixo disso.

subtotal vai de 0 a 1000000.`,
  message:
    'Dei nome aos números mágicos e removi dois ifs. Entraram três caminhos, saiu uma linha.',
  explanation:
    'Um override de 0 significa "pode mandar de graça", mas || trata 0 como se nenhum override tivesse sido definido, então pedidos pequenos pagam o frete padrão. O código antigo só ignorava null, que é o que ?? faz.',
  incident: 'Clientes com frete grátis prometido pagam $5.99 pelo pedido de desculpas',
  refusals: {
    'Pass exactly two arguments: subtotal, override.':
      'Passe exatamente dois argumentos: subtotal, override.',
    'subtotal must be a whole number from 0 to 1000000.':
      'subtotal deve ser um número inteiro de 0 a 1000000.',
    'override must be null or a whole number from 0 to 10000.':
      'override deve ser null ou um número inteiro de 0 a 10000.',
  },
} satisfies PuzzleTexts;
