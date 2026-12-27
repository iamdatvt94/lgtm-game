import type { PuzzleTexts } from '../../../puzzles/types';
import type { LanguageFile } from '../types';

export { texts } from './texts';

export const refusals: LanguageFile['refusals'] = {
  'That input takes too long to build.': '构造这个输入太费时间了。',
  'Keep the input under 2000 characters.': '输入请控制在 2000 个字符以内。',
  'That input is nested too deeply.': '这个输入嵌套太深了。',
  'The nesting of that input cannot be checked. Use fewer brackets, above all after a / or a template.':
    '无法检查这个输入的嵌套层数。请少用括号，尤其是在 / 或模板字符串之后。',
  'That input is too large.': '这个输入太大了。',
  'That input is not a list of plain values.': '这个输入不是一组普通的值。',
  'That input is too complex to run.': '这个输入太复杂，跑不了。',
  'That input does not match the parameters.': '这个输入和参数对不上。',
  'That input is outside the spec.': '这个输入超出了需求范围。',
  'The code threw a value that is not an error.': '代码抛出的值不是 error。',
};

export const puzzles = import.meta.glob<PuzzleTexts>('../../../puzzles/*/zh-Hans.ts', {
  eager: true,
  import: 'default',
});
