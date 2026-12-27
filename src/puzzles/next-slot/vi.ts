import type { PuzzleTexts } from '../types';

export default {
  title: 'Tìm khung hẹn tiếp theo mà không cần chia',
  spec: `Trả về giờ bắt đầu của khung hẹn đầu tiên tính từ một thời điểm cho trước, kể cả khung bắt đầu đúng vào thời điểm đó. Thời gian là số phút tính từ nửa đêm.

- slot là độ dài của một khung, tính bằng phút. Các khung bắt đầu ở 0 và ở mọi bội số của slot: 0, slot, 2 * slot, v.v.
- Nếu minute là lúc bắt đầu của một khung, kết quả là chính minute.
- minute là số nguyên từ 0 đến 1439. slot là số nguyên từ 1 đến 240.
- Các khung vẫn tiếp tục sau khi hết ngày, nên kết quả có thể là 1440 hoặc lớn hơn.`,
  message:
    'Chia số phút ra chỉ để nhân lại như cũ, tôi chưa bao giờ thấy yên lòng. Bản này hỏi xem còn bao lâu nữa đến khung tiếp theo rồi cộng vào. Số nguyên vào, số nguyên ra.',
  explanation:
    'minute % slot là thời gian đã trôi qua từ lúc khung gần nhất bắt đầu, nên slot trừ đi số đó là thời gian chờ khung tiếp theo. Khi minute đã đúng là lúc bắt đầu của một khung, thời gian chờ ra trọn một khung, và % slot thứ hai biến nó thành 0. Cả hai số đều nguyên và không bao giờ âm, nên không có số dư nào âm.',
  refusals: {
    'Pass exactly two arguments: minute, slot.': 'Truyền đúng hai tham số: minute, slot.',
    'minute must be a whole number from 0 to 1439.': 'minute phải là số nguyên từ 0 đến 1439.',
    'slot must be a whole number from 1 to 240.': 'slot phải là số nguyên từ 1 đến 240.',
  },
} satisfies PuzzleTexts;
