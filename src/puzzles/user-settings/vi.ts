import type { PuzzleTexts } from '../types';

export default {
  title: 'Gộp cài đặt người dùng trong một dòng',
  spec: `Trả về cài đặt sẽ dùng cho một người dùng: các giá trị mặc định, với lựa chọn của chính người đó đè lên trên.

- Có ba cài đặt: dark, alerts.email và alerts.sms. Mỗi cài đặt là true hoặc false. alerts là một nhóm chứa hai cài đặt trong số đó.
- defaults chứa cả ba, như thế này: { dark: false, alerts: { email: true, sms: false } }.
- user có cùng bố cục nhưng chỉ chứa những gì người dùng đã chọn. Cài đặt nào cũng có thể vắng mặt, và cả nhóm alerts cũng vậy. {} và { alerts: {} } đều hợp lệ.
- Cài đặt nào có trong user thì thay giá trị mặc định của riêng cài đặt đó. Mọi cài đặt khác giữ giá trị mặc định.
- Kết quả là một object mới chứa cả ba cài đặt, với cùng bố cục và thứ tự key như defaults. Không tham số nào bị thay đổi.
- Không được có key nào khác, và các key phải theo đúng thứ tự như trên: dark trước alerts, và email trước sms.`,
  message:
    'Object spread vốn làm đúng việc mà hai vòng lặp làm bằng tay: key đến sau thắng. Thân hàm giờ chỉ còn một dòng, chẳng còn mấy thứ để bảo trì.',
  explanation:
    'Spread chỉ sao chép một tầng. Khi user có nhóm alerts, nhóm đó thay luôn cả nhóm mặc định, nên cài đặt mà người dùng không chọn bị mất thay vì giữ giá trị mặc định. Vòng lặp cũ gộp mỗi nhóm theo từng cài đặt một.',
  incident: 'Khách bật thông báo SMS không còn nhận được email, kể cả email giải thích vì sao',
  refusals: {
    'Pass exactly two arguments: defaults, user.': 'Truyền đúng hai tham số: defaults, user.',
    'defaults must be an object with only the keys dark and alerts, in that order.':
      'defaults phải là object chỉ có các key dark và alerts, theo thứ tự đó.',
    'user must be an object with only the keys dark and alerts, in that order.':
      'user phải là object chỉ có các key dark và alerts, theo thứ tự đó.',
    'defaults.alerts must be an object with only the keys email and sms, in that order.':
      'defaults.alerts phải là object chỉ có các key email và sms, theo thứ tự đó.',
    'user.alerts must be an object with only the keys email and sms, in that order.':
      'user.alerts phải là object chỉ có các key email và sms, theo thứ tự đó.',
    'Every setting in defaults must be true or false.':
      'Mọi cài đặt trong defaults phải là true hoặc false.',
    'Every setting in user must be true or false.':
      'Mọi cài đặt trong user phải là true hoặc false.',
    'defaults must hold all three settings: dark, alerts.email and alerts.sms.':
      'defaults phải chứa cả ba cài đặt: dark, alerts.email và alerts.sms.',
  },
} satisfies PuzzleTexts;
