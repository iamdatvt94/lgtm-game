import type { PuzzleTexts } from '../types';

export default {
  title: 'Rút gọn phép đổi giờ 12 tiếng cho các job hẹn giờ',
  spec: `Đổi giờ bắt đầu của một job hẹn giờ từ đồng hồ 12 tiếng sang số phút tính từ nửa đêm, từ 0 đến 1439.

- hour là số nguyên từ 1 đến 12. minute là số nguyên từ 0 đến 59. period là "AM" hoặc "PM", viết hoa.
- Nửa ngày AM bắt đầu lúc nửa đêm, viết là 12:00 AM. Nó kéo dài từ 12:00 AM đến 12:59 AM, rồi từ 1:00 AM đến 11:59 AM.
- Nửa ngày PM bắt đầu lúc giữa trưa, viết là 12:00 PM. Nó kéo dài từ 12:00 PM đến 12:59 PM, rồi từ 1:00 PM đến 11:59 PM.`,
  message:
    'Bốn nhánh chỉ để đọc hai chữ cái. Có mỗi buổi chiều là cần cộng thêm 12 tiếng, nên code bây giờ chỉ hỏi đúng chuyện đó.',
  explanation:
    'Code mới để nguyên 12 PM, thế là đúng, nhưng nó cũng để nguyên 12 AM. Tiếng đầu tiên sau nửa đêm được viết bằng số 12 và phải đổi thành giờ 0, nên job hẹn lúc 12:30 AM lại chạy lúc 12:30 trưa.',
  incident: 'Backup ban đêm chạy giữa trưa, kéo sập luôn giờ cao điểm đặt cơm',
  refusals: {
    'Pass exactly three arguments: hour, minute, period.':
      'Truyền đúng ba tham số: hour, minute, period.',
    'hour must be a whole number from 1 to 12.': 'hour phải là số nguyên từ 1 đến 12.',
    'minute must be a whole number from 0 to 59.': 'minute phải là số nguyên từ 0 đến 59.',
    'period must be "AM" or "PM", in capital letters.': 'period phải là "AM" hoặc "PM", viết hoa.',
  },
} satisfies PuzzleTexts;
