import type { PuzzleTexts } from '../types';

export default {
  title: 'Achar as partidas mais próximas sem comparar todos os pares',
  spec: `Retorna o menor intervalo, em minutos, entre duas partidas quaisquer de um mesmo ponto de ônibus.

- departures contém de 2 a 20 números inteiros de 0 a 1439: o minuto do dia em que cada ônibus parte. Eles vêm em qualquer ordem.
- O intervalo entre duas partidas é o minuto da que sai mais tarde menos o minuto da que sai mais cedo, então nunca é negativo. Dois ônibus que partem no mesmo minuto têm um intervalo de 0.
- A função não pode alterar departures.`,
  message:
    'Comparar cada ônibus com todos os outros é o jeito certo de atrasar uma tabela de horários. Com as partidas em ordem, as duas mais próximas são sempre vizinhas, então basta uma passada pelos vizinhos.',
  explanation:
    'Sem uma função de comparação, sort() ordena números como texto: 10 vem antes de 9, e a lista não fica em ordem numérica. Aí os vizinhos são subtraídos na ordem trocada e o menor intervalo sai negativo. Faltou sort((a, b) => a - b).',
  incident:
    'Tabela de ônibus mostra intervalo de -1 minuto, passageiros são orientados a embarcar antes de chegar',
  refusals: {
    'Pass exactly one argument: departures.': 'Passe exatamente um argumento: departures.',
    'departures must be a list of numbers.': 'departures deve ser uma lista de números.',
    'departures must hold 2 to 20 numbers.': 'departures deve ter de 2 a 20 números.',
    'Each departure must be a whole number from 0 to 1439.':
      'Cada partida deve ser um número inteiro de 0 a 1439.',
  },
} satisfies PuzzleTexts;
