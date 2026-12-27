import type { PuzzleTexts } from '../types';

export default {
  title: 'Juntar janelas de manutenção contando as que estão abertas',
  spec: `Junta janelas de manutenção na lista mais curta que cobre o mesmo tempo.

- Cada janela é um par [start, end] em minutos inteiros de 0 a 1440, com start antes de end.
- Janelas que se sobrepõem, ou que se encostam porque uma termina no minuto em que outra começa, viram uma só.
- O resultado fica em ordem de start. O input contém de 0 a 20 janelas em qualquer ordem, pode ter duplicatas e não pode ser modificado.`,
  message:
    'Percorre o dia e conta quantas janelas estão abertas. Quando a contagem chega a zero, uma janela do resultado está pronta. A página de status vai querer essa contagem em seguida, então isso nos poupa uma segunda reescrita.',
  explanation:
    'O momento arriscado é quando uma janela termina no instante em que outra começa. A ordenação põe os inícios (+1) antes dos fins (-1) no mesmo minuto, então a contagem nunca chega a zero ali e as janelas continuam unidas. Janelas aninhadas ou duplicadas só aumentam a contagem.',
  refusals: {
    'Pass exactly one argument: windows.': 'Passe exatamente um argumento: windows.',
    'windows must be a list of [start, end] pairs.':
      'windows deve ser uma lista de pares [start, end].',
    'windows can hold at most 20 pairs.': 'windows pode ter no máximo 20 pares.',
    'Each window must be a [start, end] pair.': 'Cada janela deve ser um par [start, end].',
    'start and end must be whole numbers from 0 to 1440.':
      'start e end devem ser números inteiros de 0 a 1440.',
    'Each window must start before it ends.': 'Cada janela deve começar antes de terminar.',
  },
} satisfies PuzzleTexts;
