import type { PuzzleTexts } from '../types';

export default {
  title: 'Gộp khung bảo trì bằng cách đếm số khung đang mở',
  spec: `Gộp các khung giờ bảo trì thành danh sách ngắn nhất phủ đúng khoảng thời gian đó.

- Mỗi khung là một cặp [start, end] tính bằng phút nguyên từ 0 đến 1440, với start đứng trước end.
- Các khung chồng lên nhau, hoặc chạm nhau vì khung này kết thúc đúng vào phút khung kia bắt đầu, nhập thành một khung.
- Kết quả xếp theo start. Đầu vào chứa 0 đến 20 khung theo thứ tự bất kỳ, có thể có khung trùng lặp, và không được bị thay đổi.`,
  message:
    'Đi hết một ngày và đếm xem có bao nhiêu khung đang mở. Khi số đếm về 0, một khung gộp đã xong. Sắp tới trang trạng thái cũng cần con số đó, nên làm thế này đỡ phải viết lại lần thứ hai.',
  explanation:
    'Lúc dễ sai nhất là khi một khung kết thúc đúng lúc khung khác bắt đầu. Trong cùng một phút, phép sort xếp điểm bắt đầu (+1) trước điểm kết thúc (-1), nên số đếm không về 0 ở đó và các khung vẫn liền nhau. Khung lồng nhau hay trùng lặp chỉ đẩy số đếm lên cao hơn.',
  refusals: {
    'Pass exactly one argument: windows.': 'Truyền đúng một tham số: windows.',
    'windows must be a list of [start, end] pairs.':
      'windows phải là danh sách các cặp [start, end].',
    'windows can hold at most 20 pairs.': 'windows chứa tối đa 20 cặp.',
    'Each window must be a [start, end] pair.': 'Mỗi khung phải là một cặp [start, end].',
    'start and end must be whole numbers from 0 to 1440.':
      'start và end phải là số nguyên từ 0 đến 1440.',
    'Each window must start before it ends.': 'Khung nào cũng phải bắt đầu trước khi kết thúc.',
  },
} satisfies PuzzleTexts;
