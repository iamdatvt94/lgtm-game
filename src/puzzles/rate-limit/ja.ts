import type { PuzzleTexts } from '../types';

export default {
  title: 'レートリミッター：全リクエストの保存をやめる',
  spec: `1 つのクライアントからのリクエストのうち、どれを許可するかを決める。各リクエストについて true（許可）か false（拒否）を、順番どおりに並べたリストを返す。

- times は各リクエストが届いた時刻（秒）で、0〜30 個の整数。それぞれ 0 以上 3600 以下で、昇順に並ぶ。同じ時刻があってもよく、リストの順に処理する。
- 時刻 t のリクエストは、リストでそれより前にあるリクエストのうち、t - 60 より大きい時刻に許可されたものが limit 件以上あれば拒否する。そうでなければ許可する。
- 拒否したリクエストは、limit の件数に数えない。
- limit は 1 以上 10 以下の整数。`,
  message:
    '許可したリクエストを、件数を数えるためだけに全部リストに残していました。今はカウンター 1 つとタイムスタンプ 1 つです。メモリの使用量は、もう当社の人気に左右されません。',
  explanation:
    '仕様では、リクエストごとに直前の 60 秒を振り返る。新コードは、ウィンドウが開いてから 60 秒たつとカウンターを戻し、そのウィンドウの終わり近くに来たリクエストを忘れる。limit が 2 なら、0、50、60、70 秒のリクエストがすべて通る。50、60、70 秒は、わずか 20 秒の間に収まっているのに。',
  incident: 'レートリミッター、間の取り方がうまいクライアントに敗れる',
  refusals: {
    'Pass exactly two arguments: times, limit.': '引数は times、limit の 2 個だけにすること。',
    'times must be a list of numbers.': 'times は数のリストにすること。',
    'times can hold at most 30 numbers.': 'times に入れられる数は 30 個まで。',
    'Each time must be a whole number from 0 to 3600.':
      '時刻はどれも 0 以上 3600 以下の整数にすること。',
    'times must be in ascending order.': 'times は昇順に並べること。',
    'limit must be a whole number from 1 to 10.': 'limit は 1 以上 10 以下の整数にすること。',
  },
  words: {
    allowed: '許可',
    refused: '拒否',
    request: 'リクエスト',
  },
} satisfies PuzzleTexts;
