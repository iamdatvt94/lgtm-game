import type { PuzzleTexts } from '../types';

export default {
  title: 'Tìm vị trí chèn bằng cách chia đôi danh sách',
  spec: `Tìm chỗ cho số đo mới của cảm biến trong danh sách luôn được giữ đúng thứ tự.

- readings chứa 0 đến 20 số nguyên từ 0 đến 1000, theo thứ tự tăng dần. Các số đo được phép bằng nhau.
- value là số nguyên từ 0 đến 1000.
- Trả về index của số đo đầu tiên lớn hơn hoặc bằng value. Nếu không có số đo nào như vậy, trả về độ dài của danh sách.
- Vì vậy, chèn value vào index đó thì danh sách vẫn đúng thứ tự, và nếu danh sách đã có những số bằng value thì value được chèn vào trước chúng.
- Hàm không được làm thay đổi readings.`,
  message:
    'Trước đây lần nào cũng dò từ đầu danh sách. Giờ mỗi bước khoảng cần tìm giảm một nửa, nên với hai mươi số đo chỉ cần nhìn nhiều nhất năm lần. hi bắt đầu ngay sau phần tử cuối, và đó là cố ý.',
  explanation:
    'Đáp án luôn nằm từ lo đến hi, tính cả hai đầu, vì thế hi bắt đầu bằng độ dài: đó là đáp án khi mọi số đo đều nhỏ hơn. mid luôn nhỏ hơn hi, nên code không bao giờ đọc quá cuối danh sách. hi = mid giữ lại số đo có thể là đáp án, còn lo = mid + 1 bỏ đi số đo không thể là đáp án, nên khi lo gặp hi, cả hai cùng chỉ vào số đo đầu tiên không nhỏ hơn value.',
  refusals: {
    'Pass exactly two arguments: readings, value.': 'Truyền đúng hai tham số: readings, value.',
    'readings must be a list of numbers.': 'readings phải là danh sách số.',
    'readings can hold at most 20 numbers.': 'readings chứa tối đa 20 số.',
    'Each reading must be a whole number from 0 to 1000.':
      'Mỗi số đo phải là số nguyên từ 0 đến 1000.',
    'readings must be in ascending order.': 'readings phải theo thứ tự tăng dần.',
    'value must be a whole number from 0 to 1000.': 'value phải là số nguyên từ 0 đến 1000.',
  },
} satisfies PuzzleTexts;
