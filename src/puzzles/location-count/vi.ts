import type { PuzzleTexts } from '../types';

export default {
  title: 'Đếm vị trí kho hàng trong thời gian tuyến tính',
  spec: `Trả về số vị trí khác nhau trong kho hàng xuất hiện trong một danh sách lượt quét.

- Mỗi lượt quét là một cặp [aisle, shelf], tức là dãy và kệ. Dãy được đánh số từ 1 đến 40. Dãy nào cũng có các kệ đánh số từ 1 đến 120.
- Hai lượt quét chỉ là cùng một vị trí nếu cả dãy lẫn kệ đều bằng nhau.
- Danh sách chứa 0 đến 50 lượt quét, theo thứ tự bất kỳ. Cùng một vị trí có thể được quét nhiều lần.`,
  message:
    'Code cũ đem mỗi lượt quét so với mọi lượt quét khác, và tôi coi đó là xúc phạm cá nhân. Dùng Set thì một lượt là xong.',
  explanation:
    'Nhân dãy với 100 chỉ chừa chỗ cho các kệ đến 100, trong khi kệ lên đến 120. Dãy 1 kệ 101 và dãy 2 kệ 1 đều thành 201 nên chỉ được đếm một lần.',
  incident:
    'Kho hàng thất lạc 800 kệ, một mực giải thích rằng chúng "logically adjacent", tức là kề nhau về mặt logic',
  refusals: {
    'Pass exactly one argument: scans.': 'Truyền đúng một tham số: scans.',
    'scans must be a list of [aisle, shelf] pairs.':
      'scans phải là danh sách các cặp [aisle, shelf].',
    'scans can hold at most 50 pairs.': 'scans chứa tối đa 50 cặp.',
    'Each scan must be an [aisle, shelf] pair.': 'Mỗi lượt quét phải là một cặp [aisle, shelf].',
    'Each aisle must be a whole number from 1 to 40.': 'Mỗi aisle phải là số nguyên từ 1 đến 40.',
    'Each shelf must be a whole number from 1 to 120.': 'Mỗi shelf phải là số nguyên từ 1 đến 120.',
  },
} satisfies PuzzleTexts;
