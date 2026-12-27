import type { PuzzleTexts } from '../types';

export default {
  title: 'Achar o próximo bloco da agenda sem dividir',
  spec: `Retorna o início do primeiro bloco da agenda que começa em um dado horário ou depois dele. Os horários são minutos desde a meia-noite.

- slot é a duração de um bloco em minutos. Os blocos começam em 0 e em cada múltiplo de slot: 0, slot, 2 * slot e assim por diante.
- Se minute for o início de um bloco, o resultado é o próprio minute.
- minute é um número inteiro de 0 a 1439. slot é um número inteiro de 1 a 240.
- Os blocos continuam depois do fim do dia, então o resultado pode ser 1440 ou mais.`,
  message:
    'Dividir os minutos só para multiplicar tudo de volta nunca me desceu bem. Esta versão pergunta quanto falta para o próximo bloco e soma isso. Entram números inteiros, saem números inteiros.',
  explanation:
    'minute % slot é o tempo desde o início do último bloco, então slot menos isso é a espera até o próximo. Quando minute já é o início de um bloco, a espera dá um bloco inteiro, e o segundo % slot a transforma em 0. Os dois números são inteiros e nunca negativos, então nenhum resto é negativo.',
  refusals: {
    'Pass exactly two arguments: minute, slot.': 'Passe exatamente dois argumentos: minute, slot.',
    'minute must be a whole number from 0 to 1439.':
      'minute deve ser um número inteiro de 0 a 1439.',
    'slot must be a whole number from 1 to 240.': 'slot deve ser um número inteiro de 1 a 240.',
  },
} satisfies PuzzleTexts;
