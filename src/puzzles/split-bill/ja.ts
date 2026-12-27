import type { PuzzleTexts } from '../types';

export default {
  title: '余りの変数を使わずに割り勘を計算する',
  spec: `テーブルの全員で勘定を分ける。それぞれが払う額をセント単位の整数で、席の順に並べたリストを返す。

- 全員が、total を people で割って、小数点以下を切り捨てた額を払う。
- 余ったセントは、最初の人から順に、1 人に 1 セントずつ割り当てる。
- total は 0 以上 100000 以下の整数で、単位はセント。people は 1 以上 20 以下の整数。`,
  message:
    'それぞれの支払額を独立に計算するので、余りをループと合わせておく必要がなくなりました。分子は 1 人ごとに 1 ずつ減ります。余ったセントの帳尻合わせに必要だったのは、最初からこれだけです。',
  explanation:
    'total を share * people + left と書く。left は people より小さい。0 から数えて i 番目の人が払うのは、share に、left + people - 1 - i を people で割って切り捨てた値を足した額。足す値は、i が left より小さければ 1、そうでなければ 0 になる。だから、最初の left 人が 1 セント多く払う。以前とまったく同じで、1 セントも消えない。',
  refusals: {
    'Pass exactly two arguments: total, people.': '引数は total、people の 2 個だけにすること。',
    'total must be a whole number from 0 to 100000.':
      'total は 0 以上 100000 以下の整数にすること。',
    'people must be a whole number from 1 to 20.': 'people は 1 以上 20 以下の整数にすること。',
  },
} satisfies PuzzleTexts;
