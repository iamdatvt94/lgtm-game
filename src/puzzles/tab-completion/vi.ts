import type { PuzzleTexts } from '../types';

export default {
  title: 'Tab completion: sắp xếp các tên rồi so hai tên',
  spec: `Trả về phần mà phím Tab điền vào dòng lệnh: đoạn đầu dài nhất mà mọi tên trong danh sách đều có chung.

- names chứa 0 đến 10 chuỗi. Mỗi chuỗi dài 0 đến 20 ký tự và chỉ chứa ký tự ASCII in được (mã 32 đến 126, từ dấu cách đến ~).
- Chữ hoa và chữ thường là khác nhau.
- Danh sách có một tên thì kết quả là chính tên đó. Nếu các tên không cùng bắt đầu bằng một ký tự, hoặc danh sách rỗng, kết quả là chuỗi rỗng.
- names không được bị thay đổi.`,
  message:
    'Không còn vòng lặp đi qua mọi tên nữa. Sau khi sắp xếp, hai tên khác nhau nhất nằm ở hai đầu, nên chỉ so tên đầu với tên cuối. Các tên ở giữa đã được thông báo là công ty không còn cần đến nữa.',
  explanation:
    'Trong danh sách đã sắp xếp, tên nào cũng nằm giữa tên đầu và tên cuối. Tên nằm giữa hai chuỗi có chung một đoạn đầu thì cũng phải bắt đầu bằng đoạn đó, nên hai đầu danh sách quyết định đáp án. Phép sort chạy trên bản sao nên names không bị thay đổi, và nó so theo mã ký tự, thứ giống nhau trên mọi máy.',
  refusals: {
    'Pass exactly one argument: names.': 'Truyền đúng một tham số: names.',
    'names must be a list of strings.': 'names phải là danh sách chuỗi.',
    'names can hold at most 10 strings.': 'names chứa tối đa 10 chuỗi.',
    'Each name must be 0 to 20 printable ASCII characters long.':
      'Mỗi tên phải dài 0 đến 20 ký tự ASCII in được.',
  },
} satisfies PuzzleTexts;
