import type { PuzzleTexts } from '../types';

export default {
  title: 'Tìm hai chuyến sát nhau nhất mà không so từng cặp',
  spec: `Trả về khoảng cách nhỏ nhất, tính bằng phút, giữa hai chuyến bất kỳ khởi hành từ một trạm xe buýt.

- departures chứa 2 đến 20 số nguyên từ 0 đến 1439: phút trong ngày mà mỗi xe khởi hành. Các số nằm theo thứ tự bất kỳ.
- Khoảng cách giữa hai chuyến là phút muộn hơn trừ đi phút sớm hơn, nên không bao giờ âm. Hai xe khởi hành cùng một phút có khoảng cách bằng 0.
- Hàm không được làm thay đổi departures.`,
  message:
    'Đem mỗi xe so với tất cả các xe còn lại thì bảo sao lịch chạy cứ trễ. Khi các chuyến đã theo thứ tự, hai chuyến sát nhau nhất luôn đứng cạnh nhau, nên chỉ cần đi một lượt qua các cặp hàng xóm.',
  explanation:
    'Không có hàm so sánh thì sort() xếp số như xếp chữ, nên 10 đứng trước 9 và danh sách không theo thứ tự số. Các cặp cạnh nhau vì thế bị trừ ngược, và khoảng cách nhỏ nhất ra số âm. Đáng lẽ phải là sort((a, b) => a - b).',
  incident:
    'Lịch xe buýt ghi hai chuyến cách nhau -1 phút, hành khách được khuyên lên xe trước khi ra trạm',
  refusals: {
    'Pass exactly one argument: departures.': 'Truyền đúng một tham số: departures.',
    'departures must be a list of numbers.': 'departures phải là danh sách số.',
    'departures must hold 2 to 20 numbers.': 'departures phải chứa 2 đến 20 số.',
    'Each departure must be a whole number from 0 to 1439.':
      'Mỗi chuyến phải là số nguyên từ 0 đến 1439.',
  },
} satisfies PuzzleTexts;
