import type { PuzzleTexts } from '../types';

export default {
  title: 'Rate limiter: thôi lưu lại mọi request',
  spec: `Quyết định request nào của một client được cho qua. Trả về một danh sách gồm true (cho qua) hoặc false (từ chối) cho từng request, theo thứ tự.

- times chứa giây mà mỗi request đến: 0 đến 30 số nguyên từ 0 đến 3600, theo thứ tự tăng dần. Các giá trị bằng nhau vẫn hợp lệ và được xử lý theo thứ tự trong danh sách.
- Request ở giây t bị từ chối nếu trước nó đã có limit request trở lên được cho qua ở giây lớn hơn t - 60. Nếu không thì nó được cho qua.
- Request bị từ chối không tính vào giới hạn.
- limit là số nguyên từ 1 đến 10.`,
  message:
    'Trước giờ ta giữ nguyên một danh sách mọi request đã cho qua chỉ để đếm. Giờ chỉ còn một bộ đếm và một mốc thời gian, và bộ nhớ không còn phụ thuộc vào chuyện ta nổi tiếng cỡ nào.',
  explanation:
    'Spec nhìn lại 60 giây tính từ từng request. Code mới đặt lại bộ đếm khi cửa sổ mở được 60 giây, và quên luôn những request đến muộn trong cửa sổ đó. Với limit là 2, các request ở giây 0, 50, 60 và 70 đều được cho qua, dù 50, 60 và 70 nằm gọn trong vòng 20 giây.',
  incident: 'Rate limiter chịu thua một client biết canh giờ',
  refusals: {
    'Pass exactly two arguments: times, limit.': 'Truyền đúng hai tham số: times, limit.',
    'times must be a list of numbers.': 'times phải là danh sách số.',
    'times can hold at most 30 numbers.': 'times chứa tối đa 30 số.',
    'Each time must be a whole number from 0 to 3600.':
      'Mỗi thời điểm phải là số nguyên từ 0 đến 3600.',
    'times must be in ascending order.': 'times phải theo thứ tự tăng dần.',
    'limit must be a whole number from 1 to 10.': 'limit phải là số nguyên từ 1 đến 10.',
  },
  words: { allowed: 'cho qua', refused: 'từ chối', request: 'request' },
} satisfies PuzzleTexts;
