import type { PuzzleTexts } from '../types';

export default {
  title: 'Đếm kết quả tìm kiếm bằng regex',
  spec: `Đếm xem một từ khóa xuất hiện bao nhiêu lần trong một dòng văn bản. Con số này hiện cạnh mỗi kết quả tìm kiếm.

- text dài 0 đến 80 ký tự và term dài 1 đến 6 ký tự. Cả hai chỉ chứa ký tự ASCII in được (mã 32 đến 126, từ dấu cách đến ~).
- Chỉ những đoạn giống hệt term mới được tính. Chữ hoa và chữ thường là khác nhau.
- Các đoạn khớp được tìm từ trái sang phải và không chồng lên nhau: sau mỗi đoạn khớp, việc tìm kiếm tiếp tục ngay phía sau nó. Vì vậy "aa" được tìm thấy 2 lần trong "aaaaa".`,
  message:
    'Vòng lặp tìm kiếm viết tay đã về hưu. Giờ regex engine lo việc quét, cờ g khiến nó tìm mọi đoạn khớp, và không khớp đoạn nào thì vẫn là 0.',
  explanation:
    'new RegExp(term) đọc từ khóa như một pattern, không phải như văn bản thường. Trong "C++", dấu + thứ hai không có gì để lặp, nên dựng pattern là ném lỗi. Những từ khóa khác thì sai trong im lặng: "1.5" đếm luôn cả "125", vì dấu chấm khớp với ký tự nào cũng được.',
  incident:
    'Ô tìm kiếm trang tuyển dụng sập vì "C++", ứng viên tưởng đó là câu hỏi phỏng vấn đầu tiên',
  refusals: {
    'Pass exactly two arguments: text, term.': 'Truyền đúng hai tham số: text, term.',
    'text must be a string of 0 to 80 printable ASCII characters.':
      'text phải là chuỗi gồm 0 đến 80 ký tự ASCII in được.',
    'term must be a string of 1 to 6 printable ASCII characters.':
      'term phải là chuỗi gồm 1 đến 6 ký tự ASCII in được.',
  },
} satisfies PuzzleTexts;
