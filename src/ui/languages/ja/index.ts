import type { PuzzleTexts } from '../../../puzzles/types';
import type { LanguageFile } from '../types';

export { texts } from './texts';

export const refusals: LanguageFile['refusals'] = {
  'That input takes too long to build.': 'その入力は組み立てに時間がかかりすぎる。',
  'Keep the input under 2000 characters.': '入力は 2000 文字未満にすること。',
  'That input is nested too deeply.': 'その入力は入れ子が深すぎる。',
  'The nesting of that input cannot be checked. Use fewer brackets, above all after a / or a template.':
    'その入力は入れ子の深さを確認できない。括弧を減らすこと。/ やテンプレートリテラルの後は特に。',
  'That input is too large.': 'その入力は大きすぎる。',
  'That input is not a list of plain values.': 'その入力は、普通の値を並べたものではない。',
  'That input is too complex to run.': 'その入力は複雑すぎて実行できない。',
  'That input does not match the parameters.': 'その入力は引数に合っていない。',
  'That input is outside the spec.': 'その入力は仕様の範囲外だ。',
  'The code threw a value that is not an error.': 'コードがエラーではない値を投げた。',
};

export const puzzles = import.meta.glob<PuzzleTexts>('../../../puzzles/*/ja.ts', {
  eager: true,
  import: 'default',
});
