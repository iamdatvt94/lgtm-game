import type { PuzzleTexts } from '../../../puzzles/types';
import type { LanguageFile } from '../types';

export { texts } from './texts';

export const refusals: LanguageFile['refusals'] = {
  'That input takes too long to build.': 'Esse input demora demais para ser montado.',
  'Keep the input under 2000 characters.': 'O input precisa ter menos de 2000 caracteres.',
  'That input is nested too deeply.': 'Esse input está aninhado demais.',
  'The nesting of that input cannot be checked. Use fewer brackets, above all after a / or a template.':
    'Não dá para checar o aninhamento desse input. Use menos parênteses, colchetes e chaves, principalmente depois de uma / ou de um template.',
  'That input is too large.': 'Esse input é grande demais.',
  'That input is not a list of plain values.': 'Esse input não é uma lista de valores simples.',
  'That input is too complex to run.': 'Esse input é complexo demais para rodar.',
  'That input does not match the parameters.': 'Esse input não corresponde aos parâmetros.',
  'That input is outside the spec.': 'Esse input está fora da spec.',
  'The code threw a value that is not an error.': 'O código lançou um valor que não é um erro.',
};

export const puzzles = import.meta.glob<PuzzleTexts>('../../../puzzles/*/pt-BR.ts', {
  eager: true,
  import: 'default',
});
