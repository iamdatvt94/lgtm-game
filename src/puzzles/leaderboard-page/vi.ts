import type { PuzzleTexts } from '../types';

export default {
  title: 'Trang bảng xếp hạng: một slice thay cho vòng lặp',
  spec: `Trả về một trang của bảng xếp hạng. Bảng xếp hạng hiện điểm từ cao xuống thấp, chia thành các trang.

- scores chứa 0 đến 30 số nguyên từ 0 đến 9999, theo thứ tự bất kỳ. Điểm được phép bằng nhau, và mỗi điểm chiếm một dòng riêng.
- pageSize là số dòng của một trang, từ 1 đến 10. page là số thứ tự của trang, từ 1 đến 10. Trang 1 bắt đầu bằng điểm cao nhất.
- Trang cuối có thể ngắn hơn pageSize. Trang nằm sau trang cuối là danh sách rỗng.
- Kết quả là một danh sách mới. Hàm không được làm thay đổi scores.`,
  message:
    'Vòng lặp chép từng dòng một giờ chỉ còn là một slice. slice không phiền lòng khi trang chạy quá cuối danh sách, nên Math.min cũng đi theo. Chín dòng còn hai, và tôi đang xử nốt dòng thứ hai.',
  explanation:
    'Trang trả về lúc nào cũng đúng, nhưng sort() sắp xếp tại chỗ: nó đổi thứ tự ngay trên danh sách scores mà bên gọi truyền vào, trong khi spec nói scores không được thay đổi. Code cũ sắp xếp trên bản sao. slice chỉ chép ra trang đó, khi bản gốc đã bị đổi thứ tự rồi.',
  incident:
    'Bảng xếp hạng sắp lại điểm mà quên sắp tên, người đăng ký đầu tiên nghiễm nhiên thành quán quân',
  refusals: {
    'Pass exactly three arguments: scores, page, pageSize.':
      'Truyền đúng ba tham số: scores, page, pageSize.',
    'scores must be a list of numbers.': 'scores phải là danh sách số.',
    'scores can hold at most 30 numbers.': 'scores chứa tối đa 30 số.',
    'Each score must be a whole number from 0 to 9999.':
      'Mỗi điểm phải là số nguyên từ 0 đến 9999.',
    'page must be a whole number from 1 to 10.': 'page phải là số nguyên từ 1 đến 10.',
    'pageSize must be a whole number from 1 to 10.': 'pageSize phải là số nguyên từ 1 đến 10.',
  },
} satisfies PuzzleTexts;
