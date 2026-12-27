import type { PuzzleTexts } from '../types';

export default {
  title: 'Páginas do ranking: um slice no lugar de um loop',
  spec: `Retorna uma página de um ranking. O ranking mostra as pontuações da maior para a menor, divididas em páginas.

- scores contém de 0 a 30 números inteiros de 0 a 9999, em qualquer ordem. Pontuações iguais são permitidas, e cada uma ocupa sua própria linha.
- pageSize é o número de linhas em uma página, de 1 a 10. page é o número da página, de 1 a 10. A página 1 começa com a maior pontuação.
- A última página pode ter menos linhas que pageSize. Uma página depois da última é uma lista vazia.
- O resultado é uma lista nova. A função não pode alterar scores.`,
  message:
    'O loop que copiava uma linha por vez agora é um único slice. O slice não liga se a página passa do fim, então o Math.min foi embora também. Nove linhas viraram duas, e já estou de olho na segunda.',
  explanation:
    'A página retornada está sempre certa, mas sort() ordena a própria lista: ele muda a ordem do scores que a função recebeu, e a spec diz que scores não pode mudar. O código antigo ordenava uma cópia. O slice só copia a página, quando a lista original já foi reordenada.',
  incident:
    'Ranking ordena as pontuações, mas não os nomes; quem se cadastrou primeiro agora lidera',
  refusals: {
    'Pass exactly three arguments: scores, page, pageSize.':
      'Passe exatamente três argumentos: scores, page, pageSize.',
    'scores must be a list of numbers.': 'scores deve ser uma lista de números.',
    'scores can hold at most 30 numbers.': 'scores pode ter no máximo 30 números.',
    'Each score must be a whole number from 0 to 9999.':
      'Cada pontuação deve ser um número inteiro de 0 a 9999.',
    'page must be a whole number from 1 to 10.': 'page deve ser um número inteiro de 1 a 10.',
    'pageSize must be a whole number from 1 to 10.':
      'pageSize deve ser um número inteiro de 1 a 10.',
  },
} satisfies PuzzleTexts;
