import type { PuzzleTexts } from '../types';

export default {
  title: 'Đơn giản hóa isPaidInFull',
  spec: `Cho biết một hóa đơn đã được trả đủ chưa. Trả về true khi tổng các khoản trả lớn hơn hoặc bằng amountDue, ngược lại trả về false.

- Mọi khoản tiền đều là một số nguyên cent, viết theo đô la với tối đa hai chữ số thập phân, ví dụ 12.5 hoặc 30.25.
- payments chứa 0 đến 10 khoản, mỗi khoản từ 1 đến 500 đô la.
- amountDue từ 1 đến 5000 đô la.
- Không có khoản trả nào thì hóa đơn chưa được trả đủ.`,
  message:
    'Thay vòng lặp bằng reduce. Hai vế của phép so sánh đều nhân với 100, nên tôi gạch bỏ cả hai, như rút gọn phân số.',
  explanation:
    'Phần lớn số tiền có phần thập phân không biểu diễn chính xác được ở dạng nhị phân, nên cộng thẳng sẽ để lại một sai số tí xíu. 1.2 + 2.4 ra 3.5999999999999996, nhỏ hơn 3.6, nên hóa đơn đã trả đủ đến từng cent vẫn bị coi là chưa trả. Code cũ làm tròn từng khoản về cent nguyên trước, mà cộng số nguyên thì luôn chính xác.',
  incident: 'Khách trả đủ tiền vẫn bị đòi nợ vì thiếu $0.0000000000000004',
  refusals: {
    'Pass exactly two arguments: payments, amountDue.':
      'Truyền đúng hai tham số: payments, amountDue.',
    'payments must be a list of numbers.': 'payments phải là danh sách số.',
    'payments can hold at most 10 amounts.': 'payments chứa tối đa 10 khoản.',
    'Each payment must be from 1 to 500 dollars, with at most two decimals.':
      'Mỗi khoản trả phải từ 1 đến 500 đô la, với tối đa hai chữ số thập phân.',
    'amountDue must be from 1 to 5000 dollars, with at most two decimals.':
      'amountDue phải từ 1 đến 5000 đô la, với tối đa hai chữ số thập phân.',
  },
} satisfies PuzzleTexts;
