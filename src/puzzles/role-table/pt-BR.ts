import type { PuzzleTexts } from '../types';

export default {
  title: 'Mover os papéis do workspace para uma tabela',
  spec: `Informa se um membro de um workspace pode fazer algo. Retorna true ou false.

- Um viewer pode: view.
- Um editor pode: view, comment, edit.
- Um owner pode: view, comment, edit, invite, close_workspace.
- Nada além disso é permitido. Um papel ou uma ação que não está na lista acima recebe false.
- role e action são strings de 1 a 20 caracteres. Cada caractere é uma letra minúscula (a-z) ou um underscore.`,
  message:
    'O switch ganhava um case novo toda vez que o time de produto inventava um papel. Agora as regras são uma tabela que se lê como a spec, e o próximo papel é uma mudança de uma linha.',
  explanation:
    'Um objeto comum não é uma tabela vazia: ele herda propriedades como constructor de Object.prototype. Procurar um nome desses encontra o valor herdado, que é truthy, então a checagem retorna true para uma ação que nenhum papel recebeu. O switch só reconhecia os nomes escritos nele.',
  incident:
    'Auditoria descobre que todo membro tem permissão para "constructor"; ninguém sabe o que isso faz',
  refusals: {
    'Pass exactly two arguments: role, action.': 'Passe exatamente dois argumentos: role, action.',
    'role must be 1 to 20 characters, each a to z or an underscore.':
      'role deve ter de 1 a 20 caracteres: só letras minúsculas (a-z) ou underscores.',
    'action must be 1 to 20 characters, each a to z or an underscore.':
      'action deve ter de 1 a 20 caracteres: só letras minúsculas (a-z) ou underscores.',
  },
} satisfies PuzzleTexts;
