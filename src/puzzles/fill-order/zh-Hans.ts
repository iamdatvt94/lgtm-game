import type { PuzzleTexts } from '../types';

export default {
  title: '一趟配完一张订单',
  spec: `从仓库库存中扣除一张订单，要么全部扣除，要么完全不扣。返回处理订单之后的库存。

- stock 把每个商品名对应到货架上的件数：0 到 6 种商品，每种的件数是 0 到 100 的整数。商品名由 1 到 8 个小写字母 a 到 z 组成。
- lines 含 0 到 6 行订单。每行是二元组 [product, quantity]，quantity 是 1 到 100 的整数。
- 同一种商品可以出现在多行里，这些行的数量要加起来。
- 如果订单中每种商品的订购总量都不超过库存件数，订单就能配齐。正好订光库存也可以。库存里没有的商品件数为 0，所以订购它的行无法配齐。
- 如果订单能配齐，结果是扣掉全部订购数量之后的库存。扣到 0 的商品仍保留在结果里。
- 如果不能配齐，就什么也不发货，结果与原来的库存完全相同。
- 结果是一个新对象，商品与 stock 相同，顺序也相同。不得修改 stock 和 lines。`,
  message:
    '旧版本把订单走了三遍，还专门建了第二个对象来做加法。现在只走一趟，每一行边检查边从货架上扣。它操作的仍是副本，所以传进来的库存一点没碰。',
  explanation:
    '新代码一边走，一边把每一行从副本里扣掉。后面某一行配不齐时，它返回的就是这个副本，于是前面几行已经扣了，货却一件没发。旧代码先检查完整张订单，才开始扣。',
  incident: '仓库报告丢失 300 顶帐篷，后来在货架上全部找到',
  refusals: {
    'Pass exactly two arguments: stock, lines.': '必须正好传 2 个参数：stock、lines。',
    'stock must be an object such as { tent: 4, stove: 2 }.':
      'stock 必须是对象，例如 { tent: 4, stove: 2 }。',
    'stock can hold at most 6 products.': 'stock 最多包含 6 种商品。',
    'Each product name must be 1 to 8 lowercase letters, a to z.':
      '每个商品名必须由 1 到 8 个小写字母 a 到 z 组成。',
    'Each stock count must be a whole number from 0 to 100.':
      '每种商品的库存件数必须是 0 到 100 的整数。',
    'lines must be a list of [product, quantity] pairs.':
      'lines 必须是由二元组 [product, quantity] 组成的数组。',
    'lines can hold at most 6 order lines.': 'lines 最多包含 6 行订单。',
    'Each order line must be a [product, quantity] pair.':
      '每行订单必须是二元组 [product, quantity]。',
    'Each quantity must be a whole number from 1 to 100.': '每个 quantity 必须是 1 到 100 的整数。',
  },
} satisfies PuzzleTexts;
