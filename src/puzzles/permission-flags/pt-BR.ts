import type { PuzzleTexts } from '../types';

export default {
  title: 'Checar todas as permissões em uma única comparação',
  spec: `Informa se um usuário pode executar uma operação. Retorna true ou false.

- Existem oito permissões. Seus valores são 1, 2, 4, 8, 16, 32, 64 e 128.
- Um conjunto de permissões é guardado como a soma dos valores delas, cada um contado no máximo uma vez. Assim, 0 é o conjunto vazio, 5 são as permissões 1 e 4, e 255 são todas as oito.
- have é o conjunto que o usuário tem, e need é o conjunto que a operação exige. Ambos são números inteiros de 0 a 255.
- O resultado é true quando o usuário tem todas as permissões de need. Outras permissões que ele tenha não fazem diferença.
- Se need for 0, nada é exigido e o resultado é true.`,
  message:
    'Oito checagens viraram uma comparação. O loop sumiu, e o return antecipado para operações que não exigem nada foi junto.',
  explanation:
    'have & need mantém exatamente as permissões exigidas que o usuário também tem, e descarta todo o resto de have. Isso só é igual a need quando não falta nenhuma permissão exigida. Quando need é 0, os dois lados são 0, então o resultado é true, como diz a spec.',
  refusals: {
    'Pass exactly two arguments: have, need.': 'Passe exatamente dois argumentos: have, need.',
    'have and need must be whole numbers from 0 to 255.':
      'have e need devem ser números inteiros de 0 a 255.',
  },
} satisfies PuzzleTexts;
