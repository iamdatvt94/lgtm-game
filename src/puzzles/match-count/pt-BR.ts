import type { PuzzleTexts } from '../types';

export default {
  title: 'Contar as ocorrências da busca com uma expressão regular',
  spec: `Conta quantas vezes um termo de busca aparece em uma linha de texto. O número é exibido ao lado de cada resultado da busca.

- text tem de 0 a 80 caracteres e term tem de 1 a 6 caracteres. Ambos contêm apenas caracteres ASCII imprimíveis (códigos 32 a 126, do espaço ao ~).
- Só contam cópias exatas de term. Letras maiúsculas e minúsculas são diferentes.
- As ocorrências são procuradas da esquerda para a direita e não se sobrepõem: depois de uma ocorrência, a busca continua logo após o fim dela. Assim, "aa" é encontrado 2 vezes em "aaaaa".`,
  message:
    'O loop de busca escrito à mão sumiu. Agora quem varre o texto é o motor de expressões regulares, a flag g faz com que ele ache todas as ocorrências, e, quando não há ocorrência, o resultado continua sendo 0.',
  explanation:
    'new RegExp(term) lê o termo como um padrão, não como texto puro. Em "C++", o segundo + não tem o que repetir, então montar o padrão lança um erro. Outros termos falham em silêncio: "1.5" também conta "125", porque um ponto casa com qualquer caractere.',
  incident:
    'Busca da página de vagas cai com "C++", candidatos acham que é a primeira pergunta da entrevista',
  refusals: {
    'Pass exactly two arguments: text, term.': 'Passe exatamente dois argumentos: text, term.',
    'text must be a string of 0 to 80 printable ASCII characters.':
      'text deve ser uma string de 0 a 80 caracteres ASCII imprimíveis.',
    'term must be a string of 1 to 6 printable ASCII characters.':
      'term deve ser uma string de 1 a 6 caracteres ASCII imprimíveis.',
  },
} satisfies PuzzleTexts;
