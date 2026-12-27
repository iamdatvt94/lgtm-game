import type { PuzzleTexts } from '../types';

export default {
  title: 'Kiểm tra mọi quyền bằng một phép so sánh',
  spec: `Cho biết một người dùng có được thực hiện một thao tác không. Trả về true hoặc false.

- Có tám quyền. Giá trị của chúng là 1, 2, 4, 8, 16, 32, 64 và 128.
- Một tập quyền được lưu bằng tổng các giá trị của nó, mỗi giá trị tính nhiều nhất một lần. Vì vậy 0 là tập rỗng, 5 là quyền 1 và quyền 4, còn 255 là cả tám quyền.
- have là tập quyền mà người dùng có, còn need là tập quyền mà thao tác đòi hỏi. Cả hai là số nguyên từ 0 đến 255.
- Kết quả là true khi người dùng có mọi quyền trong need. Các quyền khác của người dùng không ảnh hưởng gì.
- Nếu need là 0 thì không đòi hỏi quyền nào và kết quả là true.`,
  message:
    'Tám lần kiểm tra giờ là một phép so sánh. Vòng lặp không còn, và lệnh return sớm cho những thao tác không cần quyền gì cũng đi theo.',
  explanation:
    'have & need giữ lại đúng những quyền được đòi hỏi mà người dùng cũng có, và bỏ mọi thứ khác trong have. Nó chỉ bằng need khi không thiếu quyền nào được đòi hỏi. Khi need là 0 thì cả hai vế đều là 0, nên kết quả là true, đúng như spec.',
  refusals: {
    'Pass exactly two arguments: have, need.': 'Truyền đúng hai tham số: have, need.',
    'have and need must be whole numbers from 0 to 255.':
      'have và need phải là số nguyên từ 0 đến 255.',
  },
} satisfies PuzzleTexts;
