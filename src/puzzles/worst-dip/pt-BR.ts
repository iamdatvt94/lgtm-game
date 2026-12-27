import type { PuzzleTexts } from '../types';

export default {
  title: 'Achar a pior queda em uma única passada',
  spec: `Retorna a maior queda no saldo de uma conta: o maior valor de (saldo de um dia - saldo de um dia posterior) entre todos os pares de dias. Os dois dias não precisam ser seguidos.

- balances contém um número inteiro por dia, do mais antigo para o mais recente, cada um de -1000000 a 1000000.
- Se o saldo nunca cai, ou se há menos de dois dias, o resultado é 0.
- A lista contém de 0 a 50 dias.`,
  message:
    'Dois loops aninhados viraram um. Ele lê o histórico de trás para a frente, que também é como o financeiro lê.',
  explanation:
    'De trás para a frente, lowest é o menor saldo do dia atual em diante, que é o melhor par para esse dia. Incluir o próprio dia só acrescenta uma diferença de 0, que nunca supera o valor inicial de worst.',
  refusals: {
    'Pass exactly one argument: balances.': 'Passe exatamente um argumento: balances.',
    'balances must be a list of numbers.': 'balances deve ser uma lista de números.',
    'balances can hold at most 50 numbers.': 'balances pode ter no máximo 50 números.',
    'Each balance must be a whole number from -1000000 to 1000000.':
      'Cada saldo deve ser um número inteiro de -1000000 a 1000000.',
  },
} satisfies PuzzleTexts;
