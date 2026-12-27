import type { PuzzleTexts } from '../types';

export default {
  title: 'Tab 補完：名前を並べ替えて 2 つだけ比べる',
  spec: `コマンドラインで Tab キーが補う文字列を返す。リストのすべての名前に共通する、最も長い先頭部分のこと。

- names は 0〜10 個の文字列。それぞれ 0 文字以上 20 文字以下で、印字可能な ASCII 文字（コード 32〜126、スペースから ~ まで）だけを含む。
- 大文字と小文字は区別する。
- リストの名前が 1 つだけなら、結果はその名前。すべての名前の最初の文字がそろっていない場合と、リストが空の場合は、結果は空文字列。
- names を変更してはならない。`,
  message:
    '名前を全部たどるループをなくしました。並べ替えれば、最も違う 2 つの名前が両端に来るので、比べるのは最初と最後だけです。間にいる名前には、もう必要ないと伝えてあります。',
  explanation:
    '並べ替えたリストでは、どの名前も最初と最後の間にある。先頭部分が共通の 2 つの文字列の間にある名前は、必ず同じ先頭部分で始まる。だから、答えは両端だけで決まる。並べ替えるのはコピーなので、names は変わらない。比較は文字コードで行うので、どのマシンでも同じ結果になる。',
  refusals: {
    'Pass exactly one argument: names.': '引数は names の 1 個だけにすること。',
    'names must be a list of strings.': 'names は文字列のリストにすること。',
    'names can hold at most 10 strings.': 'names に入れられる文字列は 10 個まで。',
    'Each name must be 0 to 20 printable ASCII characters long.':
      '名前はどれも、印字可能な ASCII 文字 0〜20 文字にすること。',
  },
} satisfies PuzzleTexts;
