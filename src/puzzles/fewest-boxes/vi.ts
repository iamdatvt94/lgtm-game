import type { PuzzleTexts } from '../types';

export default {
  title: 'Xếp hộp không cần bảng tra',
  spec: `Trả về số hộp ít nhất để chứa đúng số món đã cho.

- Hộp nào cũng phải đầy hoàn toàn. Mỗi cỡ hộp dùng bao nhiêu lần cũng được.
- Nếu không có cách kết hợp các hộp đầy nào chứa đúng bấy nhiêu món, kết quả là -1.
- items là số nguyên từ 1 đến 60. sizes chứa 1 đến 5 số nguyên khác nhau từ 1 đến 60, theo thứ tự bất kỳ, và không được bị thay đổi.`,
  message:
    'Bản cũ điền cả một bảng cho mọi đơn hàng nhỏ hơn, kể cả những đơn chẳng ai đặt. Bản này xếp hộp to nhất trước, và lùi lại khi số món không vừa.',
  explanation:
    'Nó trả về cách xếp vừa đầu tiên, không phải cách ít hộp nhất. Với 6 món, nó mở đầu bằng hộp 4 rồi kết thúc bằng hai hộp 1, tổng cộng 3 hộp. Trong khi hai hộp 3 là đủ.',
  incident:
    'Đơn hàng vừa 2 hộp được giao trong 30 hộp, trong đó 29 hộp, mỗi hộp vỏn vẹn một chiếc tất',
  refusals: {
    'Pass exactly two arguments: items, sizes.': 'Truyền đúng hai tham số: items, sizes.',
    'items must be a whole number from 1 to 60.': 'items phải là số nguyên từ 1 đến 60.',
    'sizes must be a list of 1 to 5 numbers.': 'sizes phải là danh sách gồm 1 đến 5 số.',
    'Each size must be a whole number from 1 to 60.': 'Mỗi cỡ hộp phải là số nguyên từ 1 đến 60.',
    'sizes must all be different.': 'Các cỡ trong sizes phải khác nhau.',
  },
  words: {
    item: 'món',
    items: 'món',
    'box sizes': 'cỡ hộp',
    '# box': '# hộp',
    '# boxes': '# hộp',
    'No exact fit (-1)': 'Không xếp vừa khít (-1)',
  },
} satisfies PuzzleTexts;
