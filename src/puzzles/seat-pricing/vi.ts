import type { PuzzleTexts } from '../types';

export default {
  title: 'Đưa giá mỗi chỗ vào một bảng',
  spec: `Trả về phí hằng tháng của một team, tính bằng cent nguyên. Giá của một chỗ tùy vào thứ tự của nó trong team:

- chỗ 1 đến 10 giá 1200 mỗi chỗ,
- chỗ 11 đến 50 giá 1000 mỗi chỗ,
- chỗ 51 trở đi giá 800 mỗi chỗ.

Phí là tổng giá của tất cả các chỗ trong team. seats là số nguyên từ 0 đến 500.`,
  message:
    'Ba bậc giá trốn trong bốn dòng Math.min và Math.max. Giờ chúng là một cái bảng mà team sales đọc được, và bậc thứ tư chỉ là thêm một dòng.',
  explanation:
    'Spec tính giá từng chỗ theo thứ tự của chính nó, nên 10 chỗ đầu luôn có giá 1200 mỗi chỗ, team to hay nhỏ cũng vậy. Code mới nhìn cỡ của team để chọn một mức giá, rồi áp mức đó cho mọi chỗ. Team 11 chỗ phải trả 13000 mà chỉ trả 11000, ít hơn cả team 10 chỗ.',
  incident: 'Khách phát hiện thêm chỗ thứ 11 thì hóa đơn giảm, bèn tuyển thêm người',
  refusals: {
    'Pass exactly one argument: seats.': 'Truyền đúng một tham số: seats.',
    'seats must be a whole number from 0 to 500.': 'seats phải là số nguyên từ 0 đến 500.',
  },
} satisfies PuzzleTexts;
