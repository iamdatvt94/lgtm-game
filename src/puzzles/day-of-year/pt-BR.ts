import type { PuzzleTexts } from '../types';

export default {
  title: 'Trocar o loop de dayOfYear por uma tabela',
  spec: `Retorna o dia do ano que a fábrica imprime em cada caixa: 1 para 1º de janeiro, e 365 ou 366 para 31 de dezembro.

- year é um número inteiro de 2000 a 2199. month é um número inteiro de 1 a 12.
- day é um número inteiro de 1 até o número de dias daquele mês.
- Abril, junho, setembro e novembro têm 30 dias. Fevereiro tem 29 dias em ano bissexto e 28 em qualquer outro ano. Os outros meses têm 31 dias.
- Um ano divisível por 4 é bissexto. Mas um ano divisível por 100 só é bissexto se também for divisível por 400.`,
  message:
    'A linha de embalagem chama isto para cada caixa, e cada chamada percorria o calendário mês a mês. O calendário não muda com tanta frequência, então anotei tudo uma vez só.',
  explanation:
    'O código antigo sabia que um ano divisível por 100 só é bissexto se também for divisível por 400. O código novo só pergunta se o ano é divisível por 4, e dá a 2100 um 29 de fevereiro que não existe. Toda data de 1º de março a 31 de dezembro de 2100 sai com um dia a mais.',
  incident: 'Fábrica insiste que 2100 tem 366 dias e faz recall do iogurte do dia errado',
  refusals: {
    'Pass exactly three arguments: year, month, day.':
      'Passe exatamente três argumentos: year, month, day.',
    'year must be a whole number from 2000 to 2199.':
      'year deve ser um número inteiro de 2000 a 2199.',
    'month must be a whole number from 1 to 12.': 'month deve ser um número inteiro de 1 a 12.',
    'day must be a whole number from # to # in that month.':
      'day deve ser um número inteiro de # a # nesse mês.',
  },
} satisfies PuzzleTexts;
