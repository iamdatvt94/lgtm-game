import type { PuzzleTexts } from '../types';

export default {
  title: 'Mesclar as configurações do usuário em uma linha',
  spec: `Retorna as configurações a usar para um usuário: os valores padrão, com as escolhas do próprio usuário por cima.

- Há três configurações: dark, alerts.email e alerts.sms. Cada uma é true ou false. alerts é um grupo que contém duas delas.
- defaults contém as três, assim: { dark: false, alerts: { email: true, sms: false } }.
- user tem a mesma estrutura, mas contém só o que o usuário escolheu. Qualquer configuração pode faltar, e o grupo alerts inteiro também. {} e { alerts: {} } são válidos.
- Uma configuração presente em user substitui o valor padrão só dessa configuração. Todas as outras mantêm o valor padrão.
- O resultado é um objeto novo que contém as três configurações, com a mesma estrutura e a mesma ordem de chaves de defaults. Nenhum dos argumentos é alterado.
- Nenhuma outra chave é permitida, e as chaves devem vir na ordem mostrada: dark antes de alerts, e email antes de sms.`,
  message:
    'O spread de objetos já faz o que os dois loops faziam na mão: a última chave vence. O corpo agora é uma linha só, o que deixa bem pouco código para manter.',
  explanation:
    'O spread copia só um nível. Quando user tem um grupo alerts, esse grupo substitui o grupo padrão inteiro, então uma configuração que o usuário não escolheu se perde em vez de manter o valor padrão. Os loops antigos mesclavam cada grupo configuração por configuração.',
  incident:
    'Clientes que ativaram alertas por SMS param de receber e-mails, inclusive o que explicava o motivo',
  refusals: {
    'Pass exactly two arguments: defaults, user.':
      'Passe exatamente dois argumentos: defaults, user.',
    'defaults must be an object with only the keys dark and alerts, in that order.':
      'defaults deve ser um objeto só com as chaves dark e alerts, nessa ordem.',
    'user must be an object with only the keys dark and alerts, in that order.':
      'user deve ser um objeto só com as chaves dark e alerts, nessa ordem.',
    'defaults.alerts must be an object with only the keys email and sms, in that order.':
      'defaults.alerts deve ser um objeto só com as chaves email e sms, nessa ordem.',
    'user.alerts must be an object with only the keys email and sms, in that order.':
      'user.alerts deve ser um objeto só com as chaves email e sms, nessa ordem.',
    'Every setting in defaults must be true or false.':
      'Toda configuração em defaults deve ser true ou false.',
    'Every setting in user must be true or false.':
      'Toda configuração em user deve ser true ou false.',
    'defaults must hold all three settings: dark, alerts.email and alerts.sms.':
      'defaults deve conter as três configurações: dark, alerts.email e alerts.sms.',
  },
} satisfies PuzzleTexts;
