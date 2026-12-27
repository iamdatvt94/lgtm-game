import type { PuzzleTexts } from '../types';

export default {
  title: 'Bỏ các trường hợp đặc biệt khỏi isQuiet',
  spec: `Cho biết thông báo có bị tắt tiếng vào một giờ cho trước không. Giờ là số nguyên từ 0 đến 23.

- Giờ yên lặng bắt đầu ở start và kéo dài đến end. Giờ start là giờ yên lặng, giờ end thì không.
- Nếu end sớm hơn start, giờ yên lặng kéo qua nửa đêm và kết thúc vào hôm sau.
- Nếu start và end bằng nhau thì không có giờ yên lặng nào.`,
  message:
    'Một ngày là một vòng tròn, nên tôi đối xử với nó như một vòng tròn. Trường hợp qua nửa đêm và trường hợp bằng nhau biến mất, vì chúng chưa bao giờ đặc biệt cả.',
  explanation:
    'Cả hai vế đều là quãng đường đi theo chiều kim đồng hồ từ start, và cộng 24 giữ cho chúng không bị âm. Một giờ là yên lặng khi và chỉ khi ta gặp nó trước end. Nếu start bằng end thì duration là 0, mà không quãng đường nào nhỏ hơn 0, nên không giờ nào yên lặng.',
  refusals: {
    'Pass exactly three arguments: hour, start, end.': 'Truyền đúng ba tham số: hour, start, end.',
    'hour, start and end must be whole numbers from 0 to 23.':
      'hour, start và end phải là số nguyên từ 0 đến 23.',
  },
} satisfies PuzzleTexts;
