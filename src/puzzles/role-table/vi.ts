import type { PuzzleTexts } from '../types';

export default {
  title: 'Đưa các vai trò trong workspace vào một bảng',
  spec: `Cho biết một thành viên của workspace có được làm một việc nào đó không. Trả về true hoặc false.

- viewer được phép: view.
- editor được phép: view, comment, edit.
- owner được phép: view, comment, edit, invite, close_workspace.
- Ngoài ra không gì được phép. Vai trò hoặc hành động không có trong danh sách trên thì nhận false.
- role và action là chuỗi dài 1 đến 20 ký tự. Mỗi ký tự là một chữ cái thường từ a đến z hoặc dấu gạch dưới.`,
  message:
    'Cứ mỗi lần team product nghĩ ra một vai trò, cái switch lại mọc thêm một case. Giờ mọi quy tắc nằm trong một bảng đọc y như spec, và vai trò tiếp theo chỉ là thêm một dòng.',
  explanation:
    'Một object thông thường không phải là bảng trống: nó kế thừa những thuộc tính như constructor từ Object.prototype. Tra một tên như thế sẽ ra giá trị kế thừa, mà giá trị đó là truthy, nên phép kiểm tra trả về true cho một hành động chưa từng cấp cho vai trò nào. switch cũ chỉ khớp với những tên viết sẵn trong nó.',
  incident:
    'Đợt audit phát hiện thành viên nào cũng được phép "constructor"; không ai giải thích được đó là làm gì',
  refusals: {
    'Pass exactly two arguments: role, action.': 'Truyền đúng hai tham số: role, action.',
    'role must be 1 to 20 characters, each a to z or an underscore.':
      'role phải dài 1 đến 20 ký tự, mỗi ký tự là a đến z hoặc dấu gạch dưới.',
    'action must be 1 to 20 characters, each a to z or an underscore.':
      'action phải dài 1 đến 20 ký tự, mỗi ký tự là a đến z hoặc dấu gạch dưới.',
  },
} satisfies PuzzleTexts;
