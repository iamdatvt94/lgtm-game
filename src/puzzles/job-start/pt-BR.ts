import type { PuzzleTexts } from '../types';

export default {
  title: 'Encurtar a conversão do formato de 12 horas para jobs agendados',
  spec: `Converte o horário de início de um job agendado do formato de 12 horas para minutos desde a meia-noite, de 0 a 1439.

- hour é um número inteiro de 1 a 12. minute é um número inteiro de 0 a 59. period é "AM" ou "PM", em letras maiúsculas.
- A metade AM do dia começa à meia-noite, que se escreve 12:00 AM. Ela vai de 12:00 AM a 12:59 AM, e depois de 1:00 AM a 11:59 AM.
- A metade PM começa ao meio-dia, que se escreve 12:00 PM. Ela vai de 12:00 PM a 12:59 PM, e depois de 1:00 PM a 11:59 PM.`,
  message:
    'Quatro caminhos para ler duas letras. Só a tarde precisa de 12 horas a mais, então agora o código só pergunta isso.',
  explanation:
    'O código novo não mexe em 12 PM, o que está certo, mas também não mexe em 12 AM. A hora depois da meia-noite se escreve com 12 e precisa virar a hora 0, então um job marcado para 12:30 AM agora começa às 12:30 da tarde.',
  incident: 'Backup noturno começa ao meio-dia e derruba o sistema no pico do almoço',
  refusals: {
    'Pass exactly three arguments: hour, minute, period.':
      'Passe exatamente três argumentos: hour, minute, period.',
    'hour must be a whole number from 1 to 12.': 'hour deve ser um número inteiro de 1 a 12.',
    'minute must be a whole number from 0 to 59.': 'minute deve ser um número inteiro de 0 a 59.',
    'period must be "AM" or "PM", in capital letters.':
      'period deve ser "AM" ou "PM", em letras maiúsculas.',
  },
} satisfies PuzzleTexts;
