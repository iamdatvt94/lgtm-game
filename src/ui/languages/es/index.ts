import type { PuzzleTexts } from '../../../puzzles/types';
import type { LanguageFile } from '../types';

export { texts } from './texts';

export const refusals: LanguageFile['refusals'] = {
  'That input takes too long to build.': 'Ese input tarda demasiado en construirse.',
  'Keep the input under 2000 characters.': 'El input debe tener menos de 2000 caracteres.',
  'That input is nested too deeply.': 'Ese input tiene demasiados niveles anidados.',
  'The nesting of that input cannot be checked. Use fewer brackets, above all after a / or a template.':
    'No se puede comprobar cuántos niveles anida ese input. Usa menos paréntesis, corchetes y llaves, sobre todo después de una / o de un template.',
  'That input is too large.': 'Ese input es demasiado grande.',
  'That input is not a list of plain values.': 'Ese input no es una lista de valores simples.',
  'That input is too complex to run.': 'Ese input es demasiado complejo para ejecutarlo.',
  'That input does not match the parameters.': 'Ese input no coincide con los parámetros.',
  'That input is outside the spec.': 'Ese input queda fuera de la spec.',
  'The code threw a value that is not an error.': 'El código lanzó un valor que no es un error.',
};

export const puzzles = import.meta.glob<PuzzleTexts>('../../../puzzles/*/es.ts', {
  eager: true,
  import: 'default',
});
