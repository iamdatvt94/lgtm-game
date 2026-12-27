import type { PuzzleTexts } from '../types';

export default {
  title: 'Rút gọn phép kiểm tra đặt trùng',
  spec: `Cho biết hai lượt đặt của cùng một chỗ cắm trại có chồng lên nhau không. Trả về true hoặc false.

- Một lượt đặt là một cặp số thứ tự ngày [arrival, departure]. Ngày là số nguyên từ 1 đến 365, và arrival đứng trước departure.
- Một lượt đặt chiếm chỗ từ ngày arrival cho tới ngày departure, nhưng không tính ngày departure.
- Hai lượt đặt chồng nhau khi có ít nhất một ngày bị cả hai chiếm.
- Hai lượt đặt chỉ chạm nhau thì không chồng nhau: khách này được phép đến đúng ngày khách kia đi.`,
  message:
    'Hai lượt đặt đụng nhau khi lượt nào cũng đến trước lúc lượt kia đi. Quy tắc chỉ có thế, nên bản liệt kê các trường hợp có thể nghỉ.',
  explanation:
    'Hai lượt đặt có chung ít nhất một ngày khi và chỉ khi lượt nào cũng đến trước lúc lượt kia đi. Lượt đặt nằm gọn trong lượt khác thỏa cả hai phép so sánh. Hai lượt chỉ chạm nhau thì có một phép không thỏa, vì < không tính trường hợp bằng nhau. Lượt nào cũng đến trước khi đi, nên không còn trường hợp nào khác.',
  refusals: {
    'Pass exactly two arguments: a, b.': 'Truyền đúng hai tham số: a, b.',
    'Each booking must be an [arrival, departure] pair.':
      'Mỗi lượt đặt phải là một cặp [arrival, departure].',
    'arrival and departure must be whole numbers from 1 to 365.':
      'arrival và departure phải là số nguyên từ 1 đến 365.',
    'Each booking must arrive before it departs.': 'Lượt đặt nào cũng phải đến trước khi đi.',
  },
} satisfies PuzzleTexts;
