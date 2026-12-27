import type { PuzzleTexts } from '../types';

export default {
  title: 'Tra bảng trong dayOfYear thay vì lặp',
  spec: `Trả về số thứ tự của ngày trong năm, con số mà nhà máy in lên từng thùng hàng: 1 cho ngày 1 tháng 1, và 365 hoặc 366 cho ngày 31 tháng 12.

- year là số nguyên từ 2000 đến 2199. month là số nguyên từ 1 đến 12.
- day là số nguyên từ 1 đến số ngày của tháng đó.
- Tháng 4, 6, 9 và 11 có 30 ngày. Tháng 2 có 29 ngày trong năm nhuận và 28 ngày trong mọi năm khác. Các tháng còn lại có 31 ngày.
- Năm chia hết cho 4 là năm nhuận. Nhưng năm chia hết cho 100 thì phải chia hết cho cả 400 mới là năm nhuận.`,
  message:
    'Dây chuyền đóng gói gọi hàm này cho từng thùng hàng, và lần nào nó cũng lật lịch từng tháng một. Lịch đâu có hay thay đổi đến thế, nên tôi chép ra một lần cho xong.',
  explanation:
    'Code cũ biết rằng năm chia hết cho 100 chỉ nhuận khi cũng chia hết cho 400. Code mới chỉ hỏi năm có chia hết cho 4 không, nên nó tặng năm 2100 một ngày 29 tháng 2 không hề tồn tại. Mọi ngày từ 1 tháng 3 đến 31 tháng 12 năm 2100 đều bị cộng dư một ngày.',
  incident: 'Nhà máy khăng khăng năm 2100 có 366 ngày, thu hồi sữa chua nhầm ngày',
  refusals: {
    'Pass exactly three arguments: year, month, day.': 'Truyền đúng ba tham số: year, month, day.',
    'year must be a whole number from 2000 to 2199.': 'year phải là số nguyên từ 2000 đến 2199.',
    'month must be a whole number from 1 to 12.': 'month phải là số nguyên từ 1 đến 12.',
    'day must be a whole number from # to # in that month.':
      'Trong tháng đó, day phải là số nguyên từ # đến #.',
  },
} satisfies PuzzleTexts;
