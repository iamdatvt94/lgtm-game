import type { PuzzleTexts } from '../types';

export default {
  title: 'ワークスペースのロールを表にまとめる',
  spec: `ワークスペースのメンバーがある操作をしてよいかどうかを、true か false で返す。

- viewer ができる操作：view。
- editor ができる操作：view、comment、edit。
- owner ができる操作：view、comment、edit、invite、close_workspace。
- それ以外は一切許可しない。上に書かれていないロールや操作なら、結果は false。
- role と action は、1 文字以上 20 文字以下の文字列。使う文字は、a〜z の小文字とアンダースコアだけ。`,
  message:
    'プロダクトチームが新しいロールを思いつくたびに、switch の case が増えていました。今はルールが 1 つの表になり、仕様書のように読めます。次のロールは 1 行の変更で済みます。',
  explanation:
    'ただのオブジェクトは、空の表ではない。Object.prototype から constructor などのプロパティを継承している。そういう名前で引くと、継承した値が見つかる。その値は truthy なので、どのロールにも与えていない操作に true が返る。switch が一致したのは、そこに書かれた名前だけだった。',
  incident: '監査で全メンバーに "constructor" の許可が発覚、何ができるのかは誰も説明できず',
  refusals: {
    'Pass exactly two arguments: role, action.': '引数は role、action の 2 個だけにすること。',
    'role must be 1 to 20 characters, each a to z or an underscore.':
      'role は 1〜20 文字で、a〜z の小文字とアンダースコアだけにすること。',
    'action must be 1 to 20 characters, each a to z or an underscore.':
      'action は 1〜20 文字で、a〜z の小文字とアンダースコアだけにすること。',
  },
} satisfies PuzzleTexts;
