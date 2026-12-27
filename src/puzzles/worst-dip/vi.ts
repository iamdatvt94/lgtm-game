import type { PuzzleTexts } from '../types';

export default {
  title: 'Tìm cú tụt sâu nhất trong một lượt',
  spec: `Trả về cú tụt lớn nhất của số dư tài khoản: giá trị lớn nhất của (số dư ngày trước - số dư ngày sau) trên mọi cặp ngày. Hai ngày không nhất thiết phải liền nhau.

- balances chứa mỗi ngày một số nguyên, ngày cũ nhất đứng đầu, mỗi số từ -1000000 đến 1000000.
- Nếu số dư không bao giờ giảm, hoặc có ít hơn hai ngày, kết quả là 0.
- Danh sách chứa 0 đến 50 ngày.`,
  message:
    'Hai vòng lặp lồng nhau còn một. Nó đọc lịch sử từ cuối ngược về đầu, mà team tài chính cũng đọc y như thế.',
  explanation:
    'Khi đi từ cuối về đầu, lowest là số dư nhỏ nhất từ ngày đang xét trở về sau, tức là ngày ghép cặp tốt nhất cho ngày đó. Tính cả chính ngày đó cũng chỉ thêm một hiệu bằng 0, không bao giờ vượt được giá trị ban đầu của worst.',
  refusals: {
    'Pass exactly one argument: balances.': 'Truyền đúng một tham số: balances.',
    'balances must be a list of numbers.': 'balances phải là danh sách số.',
    'balances can hold at most 50 numbers.': 'balances chứa tối đa 50 số.',
    'Each balance must be a whole number from -1000000 to 1000000.':
      'Mỗi số dư phải là số nguyên từ -1000000 đến 1000000.',
  },
} satisfies PuzzleTexts;
