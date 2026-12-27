import type { PuzzleTexts } from '../types';

export default {
  title: 'Achar a posição de inserção cortando a lista ao meio',
  spec: `Descobre onde uma nova leitura de sensor entra em uma lista mantida em ordem.

- readings contém de 0 a 20 números inteiros de 0 a 1000, em ordem crescente. Leituras iguais são permitidas.
- value é um número inteiro de 0 a 1000.
- Retorna o índice da primeira leitura maior ou igual a value. Se não houver nenhuma, retorna o tamanho da lista.
- Assim, inserir value nesse índice mantém a lista em ordem e, se ela já tiver leituras iguais a value, ele entra antes de todas elas.
- A função não pode alterar readings.`,
  message:
    'A varredura começava do início da lista toda vez. Agora o intervalo cai pela metade a cada passo, então vinte leituras exigem no máximo cinco olhadas. hi começa uma posição depois do fim, e é de propósito.',
  explanation:
    'A resposta está sempre entre lo e hi, incluindo as duas pontas, e por isso hi começa no tamanho da lista: essa é a resposta quando todas as leituras são menores. mid é sempre menor que hi, então o código nunca lê além do fim. hi = mid mantém uma leitura que pode ser a resposta, e lo = mid + 1 descarta uma que não pode ser. Quando lo encontra hi, os dois apontam para a primeira leitura que não é menor que value.',
  refusals: {
    'Pass exactly two arguments: readings, value.':
      'Passe exatamente dois argumentos: readings, value.',
    'readings must be a list of numbers.': 'readings deve ser uma lista de números.',
    'readings can hold at most 20 numbers.': 'readings pode ter no máximo 20 números.',
    'Each reading must be a whole number from 0 to 1000.':
      'Cada leitura deve ser um número inteiro de 0 a 1000.',
    'readings must be in ascending order.': 'readings deve estar em ordem crescente.',
    'value must be a whole number from 0 to 1000.': 'value deve ser um número inteiro de 0 a 1000.',
  },
} satisfies PuzzleTexts;
