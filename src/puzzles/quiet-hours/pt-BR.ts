import type { PuzzleTexts } from '../types';

export default {
  title: 'Remover os casos especiais de isQuiet',
  spec: `Informa se as notificações estão silenciadas em uma dada hora. As horas são números inteiros de 0 a 23.

- O horário de silêncio começa em start e dura até end. A hora start é silenciosa, a hora end não é.
- Se end for mais cedo que start, o horário de silêncio passa da meia-noite e termina no dia seguinte.
- Se start e end forem iguais, não há horário de silêncio.`,
  message:
    'O dia é um círculo, então foi assim que o tratei. O caso da meia-noite e o caso da igualdade sumiram porque nunca foram especiais.',
  explanation:
    'Os dois lados são distâncias percorridas no sentido horário a partir de start, e somar 24 impede que fiquem negativas. Uma hora é silenciosa exatamente quando é alcançada antes de end. Se start é igual a end, a duração é 0, e nenhuma distância é menor que 0, então nada é silencioso.',
  refusals: {
    'Pass exactly three arguments: hour, start, end.':
      'Passe exatamente três argumentos: hour, start, end.',
    'hour, start and end must be whole numbers from 0 to 23.':
      'hour, start e end devem ser números inteiros de 0 a 23.',
  },
} satisfies PuzzleTexts;
