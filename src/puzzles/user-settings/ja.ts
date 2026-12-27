import type { PuzzleTexts } from '../types';

export default {
  title: 'ユーザー設定を 1 行でマージする',
  spec: `1 人のユーザーに使う設定を返す。デフォルトの設定に、ユーザーが自分で選んだ設定を重ねたもの。

- 設定は dark、alerts.email、alerts.sms の 3 つで、それぞれ true か false。alerts は、そのうちの 2 つを持つグループ。
- defaults は 3 つすべてを持つ。たとえば { dark: false, alerts: { email: true, sms: false } } のようになる。
- user は同じ構造だが、ユーザーが選んだ設定だけを持つ。どの設定も、なくてもよい。alerts が丸ごとなくてもよい。{} も { alerts: {} } も使える。
- user にある設定は、その設定のデフォルトだけを置き換える。ほかの設定は、すべてデフォルトのまま。
- 結果は、3 つの設定をすべて持つ新しいオブジェクトで、構造もキーの順番も defaults と同じ。どちらの引数も変更してはならない。
- ほかのキーは使えない。キーは上に示した順番にする。dark は alerts より前、email は sms より前。`,
  message:
    '2 つのループが手作業でしていたことは、オブジェクトのスプレッドが最初からやってくれます。後から来たキーの勝ちです。関数の本体は 1 行になり、保守するものはほとんど残っていません。',
  explanation:
    'スプレッドがコピーするのは 1 階層だけ。user に alerts グループがあると、デフォルトのグループを丸ごと置き換える。そのため、ユーザーが選んでいない設定は、デフォルトのままにならずに消える。旧コードのループは、グループの中も設定を 1 つずつマージしていた。',
  incident: 'SMS 通知をオンにした顧客にメールが届かなくなる、その理由を説明するメールも',
  refusals: {
    'Pass exactly two arguments: defaults, user.': '引数は defaults、user の 2 個だけにすること。',
    'defaults must be an object with only the keys dark and alerts, in that order.':
      'defaults は、dark と alerts 以外のキーがないオブジェクトにすること。キーはこの順番にする。',
    'user must be an object with only the keys dark and alerts, in that order.':
      'user は、dark と alerts 以外のキーがないオブジェクトにすること。キーはこの順番にする。',
    'defaults.alerts must be an object with only the keys email and sms, in that order.':
      'defaults.alerts は、email と sms 以外のキーがないオブジェクトにすること。キーはこの順番にする。',
    'user.alerts must be an object with only the keys email and sms, in that order.':
      'user.alerts は、email と sms 以外のキーがないオブジェクトにすること。キーはこの順番にする。',
    'Every setting in defaults must be true or false.':
      'defaults の設定はどれも true か false にすること。',
    'Every setting in user must be true or false.':
      'user の設定はどれも true か false にすること。',
    'defaults must hold all three settings: dark, alerts.email and alerts.sms.':
      'defaults には dark、alerts.email、alerts.sms の 3 つの設定がすべて必要。',
  },
} satisfies PuzzleTexts;
