import type { PuzzleTexts } from '../types';

export default {
  title: 'Autocompletar com Tab: ordenar os nomes e comparar dois deles',
  spec: `Retorna o que a tecla Tab completa na linha de comando: o texto mais longo com que todos os nomes da lista começam.

- names contém de 0 a 10 strings. Cada uma tem de 0 a 20 caracteres e contém apenas caracteres ASCII imprimíveis (códigos 32 a 126, do espaço ao ~).
- Letras maiúsculas e minúsculas são diferentes.
- Uma lista com um só nome resulta nesse nome. Se os nomes não começarem todos com o mesmo caractere, ou se a lista estiver vazia, o resultado é uma string vazia.
- names não pode ser alterado.`,
  message:
    'O loop por todos os nomes sumiu. Depois de ordenar, os dois nomes que mais diferem ficam nas duas pontas, então só o primeiro e o último são comparados. Os nomes do meio já foram avisados de que não precisamos mais deles.',
  explanation:
    'Em uma lista ordenada, todo nome fica entre o primeiro e o último. Um nome que fica entre duas strings com um prefixo em comum também começa com esse prefixo, então as duas pontas decidem a resposta. O sort roda em uma cópia, então names não é alterado, e ele compara códigos de caracteres, o que dá na mesma em qualquer máquina.',
  refusals: {
    'Pass exactly one argument: names.': 'Passe exatamente um argumento: names.',
    'names must be a list of strings.': 'names deve ser uma lista de strings.',
    'names can hold at most 10 strings.': 'names pode ter no máximo 10 strings.',
    'Each name must be 0 to 20 printable ASCII characters long.':
      'Cada nome deve ter de 0 a 20 caracteres ASCII imprimíveis.',
  },
} satisfies PuzzleTexts;
