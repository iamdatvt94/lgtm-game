import type { PuzzleTexts } from '../types';

export default {
  title: 'Chia hóa đơn không cần biến giữ số dư',
  spec: `Chia hóa đơn cho những người ngồi cùng bàn. Trả về danh sách số tiền mỗi người trả, tính bằng cent nguyên, theo thứ tự chỗ ngồi.

- Mỗi người trả total chia cho people, làm tròn xuống.
- Những cent còn dư được chia mỗi người một cent, bắt đầu từ người đầu tiên.
- total là một số nguyên cent từ 0 đến 100000. people là số nguyên từ 1 đến 20.`,
  message:
    'Giờ phần của mỗi người được tính riêng, nên không còn số dư nào phải canh cho khớp với vòng lặp. Tử số giảm một đơn vị sau mỗi người, và mấy cent lẻ kia cũng chỉ cần ngần ấy sổ sách.',
  explanation:
    'Viết total thành share * people + left, với left nhỏ hơn people. Người thứ i, đếm từ 0, trả share cộng với (left + people - 1 - i) chia cho people, làm tròn xuống. Phần cộng thêm đó là 1 khi i nhỏ hơn left và là 0 nếu ngược lại, nên left người đầu tiên trả thêm một cent, y như trước, và không mất đi cent nào.',
  refusals: {
    'Pass exactly two arguments: total, people.': 'Truyền đúng hai tham số: total, people.',
    'total must be a whole number from 0 to 100000.': 'total phải là số nguyên từ 0 đến 100000.',
    'people must be a whole number from 1 to 20.': 'people phải là số nguyên từ 1 đến 20.',
  },
} satisfies PuzzleTexts;
