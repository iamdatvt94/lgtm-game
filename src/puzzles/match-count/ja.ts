import type { PuzzleTexts } from '../types';

export default {
  title: '検索の一致件数を正規表現で数える',
  spec: `1 行のテキストに検索語が何回出てくるかを数える。この数は、各検索結果の横に表示される。

- text は 0 文字以上 80 文字以下、term は 1 文字以上 6 文字以下。どちらも、印字可能な ASCII 文字（コード 32〜126、スペースから ~ まで）だけを含む。
- term とまったく同じ文字の並びだけを数える。大文字と小文字は区別する。
- 左から右へ探し、一致どうしは重ならない。一致が見つかったら、そのすぐ後ろから続きを探す。したがって、"aa" は "aaaaa" の中に 2 回見つかる。`,
  message:
    '手書きの検索ループをなくしました。走査は正規表現エンジンに任せ、g フラグで一致をすべて見つけます。1 件も一致しなければ、これまでどおり 0 です。',
  explanation:
    'new RegExp(term) は、検索語をただの文字列ではなくパターンとして読む。"C++" では、2 つ目の + に繰り返す対象がないので、パターンを作る時点でエラーになる。黙って間違える検索語もある。ドットは任意の 1 文字に一致するので、"1.5" は "125" まで数えてしまう。',
  incident: '採用ページの検索が "C++" でクラッシュ、応募者は最初の面接問題だと解釈',
  refusals: {
    'Pass exactly two arguments: text, term.': '引数は text、term の 2 個だけにすること。',
    'text must be a string of 0 to 80 printable ASCII characters.':
      'text は、印字可能な ASCII 文字 0〜80 文字の文字列にすること。',
    'term must be a string of 1 to 6 printable ASCII characters.':
      'term は、印字可能な ASCII 文字 1〜6 文字の文字列にすること。',
  },
} satisfies PuzzleTexts;
