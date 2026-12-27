import type { PuzzleTexts } from '../types';

export default {
  title: 'すべての権限を 1 回の比較で確かめる',
  spec: `ユーザーがある操作を実行してよいかどうかを、true か false で返す。

- 権限は 8 つある。値は 1、2、4、8、16、32、64、128。
- 権限の集合は、値の合計として保存する。どの値も足すのは 1 回まで。したがって、0 は空の集合、5 は権限 1 と 4、255 は 8 つすべてを表す。
- have はユーザーが持つ権限の集合、need はその操作に必要な権限の集合。どちらも 0 以上 255 以下の整数。
- need に含まれる権限をユーザーがすべて持っていれば、結果は true。ほかの権限を持っていても、結果は変わらない。
- need が 0 なら、必要な権限はなく、結果は true。`,
  message:
    '8 回のチェックが 1 回の比較になりました。ループをなくしたら、権限の要らない操作のための早期 return も一緒に消えました。',
  explanation:
    'have & need に残るのは、必要な権限のうちユーザーも持っているものだけ。have にあるほかの権限はすべて落ちる。これが need と等しくなるのは、必要な権限が 1 つも欠けていないときだけだ。need が 0 なら両辺とも 0 になり、仕様どおり結果は true になる。',
  refusals: {
    'Pass exactly two arguments: have, need.': '引数は have、need の 2 個だけにすること。',
    'have and need must be whole numbers from 0 to 255.':
      'have と need は 0 以上 255 以下の整数にすること。',
  },
} satisfies PuzzleTexts;
