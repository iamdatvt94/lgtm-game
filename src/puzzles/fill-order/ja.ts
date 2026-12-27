import type { PuzzleTexts } from '../types';

export default {
  title: '注文の引き当てを 1 回の走査で済ませる',
  spec: `1 件の注文の分を倉庫の在庫から引く。全部引くか、まったく引かないかのどちらか。注文を処理した後の在庫を返す。

- stock は、商品名ごとに棚にある個数を持つ。商品は 0〜6 種類で、個数はそれぞれ 0 以上 100 以下の整数。商品名は a〜z の小文字で 1〜8 文字。
- lines は 0〜6 行の注文明細。各行は [product, quantity] のペアで、quantity は 1 以上 100 以下の整数。
- 同じ商品が複数の行に出てくることもある。その場合、行の数量を合計する。
- 注文に出てくるすべての商品で、注文された数量の合計が在庫の個数以下なら、その注文に応じられる。在庫とちょうど同じ数量でもよい。在庫にない商品は 0 個なので、その商品の行がある注文には応じられない。
- 注文に応じられる場合、結果は、注文された数量をすべて引いた在庫。残りが 0 になった商品も結果に残す。
- 応じられない場合は何も出荷せず、結果は元の在庫のまま。
- 結果は新しいオブジェクトで、商品もその順番も stock と同じ。stock と lines を変更してはならない。`,
  message:
    '旧版は注文を 3 回もたどり、足し算のためだけにオブジェクトをもう 1 つ作っていました。今は 1 回の走査で、行ごとに確認して棚から引いていきます。作業するのはこれまでどおりコピーなので、渡された在庫には触れません。',
  explanation:
    '新コードは、行を順に処理しながらコピーから数量を引いていく。後の行に応じられないとそのコピーを返すので、何も出荷しないのに、前の行の分は引かれたままになる。旧コードは、注文全体を確認してから引いていた。',
  incident: '倉庫がテント 300 張の紛失を報告、すべて棚の上で発見',
  refusals: {
    'Pass exactly two arguments: stock, lines.': '引数は stock、lines の 2 個だけにすること。',
    'stock must be an object such as { tent: 4, stove: 2 }.':
      'stock は { tent: 4, stove: 2 } のようなオブジェクトにすること。',
    'stock can hold at most 6 products.': 'stock に入れられる商品は 6 種類まで。',
    'Each product name must be 1 to 8 lowercase letters, a to z.':
      '商品名はどれも、a〜z の小文字 1〜8 文字にすること。',
    'Each stock count must be a whole number from 0 to 100.':
      '在庫の個数はどれも 0 以上 100 以下の整数にすること。',
    'lines must be a list of [product, quantity] pairs.':
      'lines は [product, quantity] のペアのリストにすること。',
    'lines can hold at most 6 order lines.': 'lines に入れられる明細は 6 行まで。',
    'Each order line must be a [product, quantity] pair.':
      '明細の行はどれも [product, quantity] のペアにすること。',
    'Each quantity must be a whole number from 1 to 100.':
      '数量はどれも 1 以上 100 以下の整数にすること。',
  },
} satisfies PuzzleTexts;
