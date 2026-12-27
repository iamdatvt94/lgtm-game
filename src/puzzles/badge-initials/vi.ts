import type { PuzzleTexts } from '../types';

export default {
  title: 'Tạo chữ viết tắt trên thẻ bằng method chain',
  spec: `Trả về chữ viết tắt in trên thẻ hội nghị: chữ cái đầu của mỗi từ trong tên, viết hoa, theo thứ tự các từ, viết liền không có gì ở giữa.

- name dài từ 0 đến 40 ký tự và chỉ gồm các chữ cái a đến z, A đến Z và dấu cách.
- Một từ là một dãy chữ cái liền nhau. Các từ cách nhau bằng một hoặc nhiều dấu cách, và name cũng có thể bắt đầu hoặc kết thúc bằng dấu cách.
- Nếu name không có từ nào, kết quả là chuỗi rỗng.`,
  message:
    'Vòng lặp và cái cờ của nó không còn nữa. Tên được trim rồi tách thành các từ, mỗi từ nộp ra chữ cái đầu của mình. Tên không có gì bên trong vẫn nhận một tấm thẻ trống.',
  explanation:
    'split(" ") cắt ở từng dấu cách một, nên hai dấu cách liền nhau để lại một từ rỗng ở giữa. Từ rỗng không có chữ cái đầu, nên word[0] là undefined, và gọi toUpperCase trên đó thì ném lỗi. Với vòng lặp cũ, một dãy dấu cách dài bao nhiêu cũng chỉ là một chỗ ngắt.',
  incident:
    'Quầy check-in hội nghị đứng hình vì một vị khách có hai dấu cách trong tên, người xếp hàng ra tận bãi xe',
  refusals: {
    'Pass exactly one argument: name.': 'Truyền đúng một tham số: name.',
    'name must be a string.': 'name phải là một chuỗi.',
    'name can be at most 40 characters long.': 'name dài tối đa 40 ký tự.',
    'name can hold only the letters a to z and A to Z, and spaces.':
      'name chỉ được chứa các chữ cái a đến z, A đến Z và dấu cách.',
  },
} satisfies PuzzleTexts;
