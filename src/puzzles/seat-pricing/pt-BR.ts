import type { PuzzleTexts } from '../types';

export default {
  title: 'Mover os preços das licenças para uma tabela',
  spec: `Retorna a cobrança mensal de uma equipe, em centavos inteiros. O preço de uma licença depende da posição dela na equipe:

- as licenças 1 a 10 custam 1200 cada,
- as licenças 11 a 50 custam 1000 cada,
- as licenças a partir da 51 custam 800 cada.

A cobrança é a soma dos preços de todas as licenças da equipe. seats é o número de licenças, um número inteiro de 0 a 500.`,
  message:
    'As três faixas de preço estavam escondidas em quatro linhas de Math.min e Math.max. Agora são uma tabela que o time de vendas consegue ler, e uma quarta faixa é uma mudança de uma linha.',
  explanation:
    'A spec dá preço a cada licença pela posição dela, então as 10 primeiras custam 1200 cada em uma equipe de qualquer tamanho. O código novo escolhe um único preço pelo tamanho da equipe e cobra esse preço por todas as licenças. Uma equipe de 11 deveria pagar 13000 e paga 11000, menos do que paga uma equipe de 10.',
  incident: 'Clientes descobrem que a 11ª licença barateia a conta e saem contratando',
  refusals: {
    'Pass exactly one argument: seats.': 'Passe exatamente um argumento: seats.',
    'seats must be a whole number from 0 to 500.': 'seats deve ser um número inteiro de 0 a 500.',
  },
} satisfies PuzzleTexts;
