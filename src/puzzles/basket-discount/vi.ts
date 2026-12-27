import type { PuzzleTexts } from '../types';

export default {
  title: 'Tách hàm discountOn để biên lai dùng lại được',
  spec: `Trả về số tiền khách phải trả cho một giỏ hàng, tính bằng cent nguyên.

- Tiền giảm giá là percentOff phần trăm của tổng tất cả các giá, làm tròn đến cent gần nhất. Đúng nửa cent thì làm tròn lên.
- Kết quả là tổng tất cả các giá trừ đi tiền giảm giá đó.
- prices chứa 0 đến 20 số nguyên tính bằng cent, mỗi số từ 1 đến 100000. percentOff là số nguyên từ 0 đến 100.`,
  message:
    'Đã chuyển phần giảm giá thành hàm riêng, để trang biên lai hiện được nó bên cạnh từng món. Công thức chép nguyên xi, không sai một ký tự.',
  explanation:
    'Spec chỉ làm tròn một lần, trên tổng. Code mới làm tròn từng món một, và sai số cộng dồn lại. Với hai món giá 5 cent và giảm 10%, tiền giảm phải là 1 cent, nhưng món nào cũng làm tròn nửa cent của mình lên, thế là khách được giảm 2 cent.',
  incident: 'Sale nửa giá biến ốc vít 1 cent thành miễn phí, có khách đánh cả xe tải đến',
  refusals: {
    'Pass exactly two arguments: prices, percentOff.':
      'Truyền đúng hai tham số: prices, percentOff.',
    'prices must be a list of numbers.': 'prices phải là danh sách số.',
    'prices can hold at most 20 numbers.': 'prices chứa tối đa 20 số.',
    'Each price must be a whole number from 1 to 100000.':
      'Mỗi giá phải là số nguyên từ 1 đến 100000.',
    'percentOff must be a whole number from 0 to 100.':
      'percentOff phải là số nguyên từ 0 đến 100.',
  },
} satisfies PuzzleTexts;
