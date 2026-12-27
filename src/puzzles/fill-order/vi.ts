import type { PuzzleTexts } from '../types';

export default {
  title: 'Xuất kho cho đơn hàng chỉ trong một lượt',
  spec: `Trừ một đơn hàng khỏi tồn kho: hoặc xuất đủ cả đơn, hoặc không xuất gì. Trả về tồn kho sau đơn hàng đó.

- stock ánh xạ mỗi tên sản phẩm tới số lượng còn trên kệ: 0 đến 6 sản phẩm, mỗi sản phẩm một số nguyên từ 0 đến 100. Tên gồm 1 đến 8 chữ cái thường, a đến z.
- lines chứa 0 đến 6 dòng đơn hàng. Mỗi dòng là một cặp [product, quantity], và mỗi quantity là số nguyên từ 1 đến 100.
- Một sản phẩm có thể xuất hiện ở nhiều dòng. Số lượng ở các dòng đó được cộng lại.
- Đơn được đáp ứng khi, với mọi sản phẩm trong đơn, tổng số lượng đặt không vượt quá số lượng trong kho. Đặt đúng bằng số đang có thì vẫn được. Sản phẩm không có trong kho thì coi như có 0, nên không thể đáp ứng dòng đặt nó.
- Nếu đơn được đáp ứng, kết quả là tồn kho đã trừ đi mọi số lượng đặt. Sản phẩm giảm về 0 vẫn còn trong kết quả.
- Nếu không đáp ứng được thì không gửi gì đi, và kết quả là tồn kho y như cũ.
- Kết quả là một object mới có đúng các sản phẩm của stock, theo cùng thứ tự. stock và lines không được bị thay đổi.`,
  message:
    'Bản cũ đi qua đơn hàng ba lần và dựng thêm một object nữa chỉ để cộng. Giờ mỗi dòng được kiểm tra và lấy khỏi kệ ngay trong một lượt. Nó vẫn làm trên bản sao, nên tồn kho truyền vào không hề bị đụng đến.',
  explanation:
    'Code mới đi đến dòng nào là trừ luôn dòng đó vào bản sao. Khi một dòng phía sau không đáp ứng được, nó trả về chính bản sao ấy, nên các dòng trước vẫn bị trừ dù chẳng có gì được gửi đi. Code cũ kiểm tra cả đơn xong mới trừ.',
  incident: 'Kho hàng báo mất 300 cái lều, rồi tìm thấy đủ cả trên kệ',
  refusals: {
    'Pass exactly two arguments: stock, lines.': 'Truyền đúng hai tham số: stock, lines.',
    'stock must be an object such as { tent: 4, stove: 2 }.':
      'stock phải là một object như { tent: 4, stove: 2 }.',
    'stock can hold at most 6 products.': 'stock chứa tối đa 6 sản phẩm.',
    'Each product name must be 1 to 8 lowercase letters, a to z.':
      'Mỗi tên sản phẩm phải gồm 1 đến 8 chữ cái thường, a đến z.',
    'Each stock count must be a whole number from 0 to 100.':
      'Mỗi số lượng trong stock phải là số nguyên từ 0 đến 100.',
    'lines must be a list of [product, quantity] pairs.':
      'lines phải là danh sách các cặp [product, quantity].',
    'lines can hold at most 6 order lines.': 'lines chứa tối đa 6 dòng đơn hàng.',
    'Each order line must be a [product, quantity] pair.':
      'Mỗi dòng đơn hàng phải là một cặp [product, quantity].',
    'Each quantity must be a whole number from 1 to 100.':
      'Mỗi quantity phải là số nguyên từ 1 đến 100.',
  },
} satisfies PuzzleTexts;
