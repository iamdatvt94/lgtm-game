import type { PuzzleTexts } from '../types';

export default {
  title: 'Đặt tên cho các magic number trong shippingFee',
  spec: `Trả về phí vận chuyển của một đơn hàng. Mọi số tiền đều là cent nguyên.

- override là phí do team hỗ trợ đặt, từ 0 đến 10000, hoặc null nếu họ không đặt. Khi đã được đặt thì nó chính là phí, bất kể subtotal là bao nhiêu.
- Nếu không, đơn được miễn phí vận chuyển khi subtotal từ 5000 trở lên, và mất 599 khi thấp hơn mức đó.

subtotal từ 0 đến 1000000.`,
  message: 'Đã đặt tên cho các magic number và bỏ hai câu if. Ba nhánh bước vào, một dòng bước ra.',
  explanation:
    'override bằng 0 là lời dặn "ship it for free", tức là khỏi thu phí, nhưng || coi 0 như thể chưa đặt override, nên đơn nhỏ vẫn bị thu phí tiêu chuẩn. Code cũ chỉ bỏ qua null, đúng việc mà ?? làm.',
  incident: 'Khách được hứa miễn phí vận chuyển phải trả $5.99 cho lời xin lỗi',
  refusals: {
    'Pass exactly two arguments: subtotal, override.':
      'Truyền đúng hai tham số: subtotal, override.',
    'subtotal must be a whole number from 0 to 1000000.':
      'subtotal phải là số nguyên từ 0 đến 1000000.',
    'override must be null or a whole number from 0 to 10000.':
      'override phải là null hoặc số nguyên từ 0 đến 10000.',
  },
} satisfies PuzzleTexts;
