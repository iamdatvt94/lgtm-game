import type { PuzzleTexts } from '../types';

export default {
  title: 'Simplificar isPaidInFull',
  spec: `Informa se uma fatura está paga. Retorna true quando a soma dos pagamentos é maior ou igual a amountDue, e false caso contrário.

- Todo valor é um número inteiro de centavos, escrito em dólares com no máximo duas casas decimais, como 12.5 ou 30.25.
- payments contém de 0 a 10 valores, cada um de 1 a 500 dólares.
- amountDue vai de 1 a 5000 dólares.
- Sem nenhum pagamento, a fatura não está paga.`,
  message:
    'Troquei o loop por um reduce. Os dois lados da comparação estavam multiplicados por 100, então cortei dos dois, como se faz em uma fração.',
  explanation:
    'A maioria dos valores com casas decimais não tem forma binária exata, então somá-los direto deixa um erro minúsculo. 1.2 + 2.4 dá 3.5999999999999996, que é menor que 3.6, e uma fatura paga até o último centavo aparece como não paga. O código antigo primeiro arredondava cada valor para centavos inteiros, e a soma de números inteiros é exata.',
  incident: 'Clientes que pagaram tudo vão parar na cobrança por dever $0.0000000000000004',
  refusals: {
    'Pass exactly two arguments: payments, amountDue.':
      'Passe exatamente dois argumentos: payments, amountDue.',
    'payments must be a list of numbers.': 'payments deve ser uma lista de números.',
    'payments can hold at most 10 amounts.': 'payments pode ter no máximo 10 valores.',
    'Each payment must be from 1 to 500 dollars, with at most two decimals.':
      'Cada pagamento deve ser de 1 a 500 dólares, com no máximo duas casas decimais.',
    'amountDue must be from 1 to 5000 dollars, with at most two decimals.':
      'amountDue deve ser de 1 a 5000 dólares, com no máximo duas casas decimais.',
  },
} satisfies PuzzleTexts;
