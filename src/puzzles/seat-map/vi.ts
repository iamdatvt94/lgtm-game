import type { PuzzleTexts } from '../types';

export default {
  title: 'Dựng sơ đồ ghế không cần vòng lặp lồng nhau',
  spec: `Dựng sơ đồ ghế cho một suất chiếu. Trả về danh sách các hàng. Mỗi hàng là một danh sách với một số cho mỗi ghế: 1 nếu ghế đã có người, 0 nếu còn trống.

- rows là số hàng, một số nguyên từ 1 đến 6. seatsPerRow là số ghế ở mỗi hàng, một số nguyên từ 1 đến 8.
- taken chứa 0 đến 10 cặp [row, seat]. Hàng và ghế đánh số từ 0, nên row từ 0 đến rows - 1 và seat từ 0 đến seatsPerRow - 1.
- Một ghế có thể được liệt kê nhiều lần. Nó vẫn chỉ là ghế đã có người.
- Ghế nào không được liệt kê thì còn trống. taken không được bị thay đổi.`,
  message:
    'Hai vòng lặp lồng nhau, bảy dòng, tất cả chỉ để viết ra một lưới toàn số 0. fill làm việc đó trong một dòng. Phần đánh dấu ghế đã có người vẫn y như trước.',
  explanation:
    'fill đặt cùng một mảng vào mọi vị trí, nên sơ đồ chỉ là một hàng được liệt kê nhiều lần. Đánh dấu một ghế ở một hàng là đánh dấu ghế đó ở mọi hàng. Vòng lặp cũ tạo một mảng mới cho từng hàng.',
  incident: 'Suất công chiếu cháy vé sau 8 vé, chiếu cho đúng 8 người xem',
  refusals: {
    'Pass exactly three arguments: rows, seatsPerRow, taken.':
      'Truyền đúng ba tham số: rows, seatsPerRow, taken.',
    'rows must be a whole number from 1 to 6.': 'rows phải là số nguyên từ 1 đến 6.',
    'seatsPerRow must be a whole number from 1 to 8.': 'seatsPerRow phải là số nguyên từ 1 đến 8.',
    'taken must be a list of [row, seat] pairs.': 'taken phải là danh sách các cặp [row, seat].',
    'taken can hold at most 10 pairs.': 'taken chứa tối đa 10 cặp.',
    'Each taken seat must be a [row, seat] pair.':
      'Mỗi ghế đã có người phải là một cặp [row, seat].',
    'Each row must be a whole number from 0 to rows - 1.':
      'Mỗi row phải là số nguyên từ 0 đến rows - 1.',
    'Each seat must be a whole number from 0 to seatsPerRow - 1.':
      'Mỗi seat phải là số nguyên từ 0 đến seatsPerRow - 1.',
  },
} satisfies PuzzleTexts;
