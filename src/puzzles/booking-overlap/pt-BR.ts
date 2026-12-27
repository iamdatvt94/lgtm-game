import type { PuzzleTexts } from '../types';

export default {
  title: 'Encurtar a checagem de reservas em conflito',
  spec: `Informa se duas reservas da mesma vaga de camping se sobrepõem. Retorna true ou false.

- Uma reserva é um par [arrival, departure] com os números dos dias de chegada e de partida. Os dias são números inteiros de 1 a 365, e a chegada vem antes da partida.
- Uma reserva ocupa a vaga do dia da chegada até o dia da partida, sem incluir o dia da partida.
- Duas reservas se sobrepõem quando pelo menos um dia é ocupado pelas duas.
- Reservas que só se encostam não se sobrepõem: um hóspede pode chegar no dia em que o outro parte.`,
  message:
    'Duas reservas entram em conflito quando cada uma chega antes de a outra partir. A regra é só essa, então dá para jogar fora a lista de casos.',
  explanation:
    'Duas reservas têm um dia em comum exatamente quando cada uma chega antes de a outra partir. Uma reserva contida em outra passa nas duas comparações. Reservas que só se encostam falham em uma delas, porque < é estrito. Toda reserva chega antes de partir, então não existe outro caso.',
  refusals: {
    'Pass exactly two arguments: a, b.': 'Passe exatamente dois argumentos: a, b.',
    'Each booking must be an [arrival, departure] pair.':
      'Cada reserva deve ser um par [arrival, departure].',
    'arrival and departure must be whole numbers from 1 to 365.':
      'arrival e departure devem ser números inteiros de 1 a 365.',
    'Each booking must arrive before it departs.':
      'Em cada reserva, a chegada deve vir antes da partida.',
  },
} satisfies PuzzleTexts;
