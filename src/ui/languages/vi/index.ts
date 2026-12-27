import type { PuzzleTexts } from '../../../puzzles/types';
import type { LanguageFile } from '../types';

export { texts } from './texts';

export const refusals: LanguageFile['refusals'] = {
  'That input takes too long to build.': 'Dựng input này mất quá nhiều thời gian.',
  'Keep the input under 2000 characters.': 'Input chỉ được dài tối đa 2000 ký tự.',
  'That input is nested too deeply.': 'Input này lồng quá sâu.',
  'The nesting of that input cannot be checked. Use fewer brackets, above all after a / or a template.':
    'Không kiểm tra được độ lồng của input này. Hãy bớt dấu ngoặc, nhất là sau dấu / hoặc sau template.',
  'That input is too large.': 'Input này quá lớn.',
  'That input is not a list of plain values.':
    'Input này không phải là danh sách các giá trị thông thường.',
  'That input is too complex to run.': 'Input này quá phức tạp, không chạy được.',
  'That input does not match the parameters.': 'Input này không khớp với các tham số.',
  'That input is outside the spec.': 'Input này nằm ngoài spec.',
  'The code threw a value that is not an error.': 'Code ném ra một giá trị không phải là error.',
};

export const puzzles = import.meta.glob<PuzzleTexts>('../../../puzzles/*/vi.ts', {
  eager: true,
  import: 'default',
});
