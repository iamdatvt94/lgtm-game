import type { PuzzleTexts } from '../types';

export default {
  title: 'Fusionar los ajustes del usuario en una línea',
  spec: `Devuelve los ajustes que se aplican a un usuario: los predeterminados, con lo que eligió el usuario por encima.

- Hay tres ajustes: dark, alerts.email y alerts.sms. Cada uno es true o false. alerts es un grupo que contiene dos de ellos.
- defaults contiene los tres, así: { dark: false, alerts: { email: true, sms: false } }.
- user tiene la misma estructura, pero contiene solo lo que eligió el usuario. Puede faltar cualquier ajuste, y también alerts entero. {} y { alerts: {} } son válidos.
- Un ajuste que está en user reemplaza el valor predeterminado de ese ajuste y de ningún otro. Todos los demás conservan su valor predeterminado.
- El resultado es un objeto nuevo que contiene los tres ajustes, con la misma estructura y el mismo orden de claves que defaults. No se modifica ninguno de los dos argumentos.
- No se permiten otras claves, y las claves deben venir en el orden mostrado: dark antes que alerts, y email antes que sms.`,
  message:
    'El spread de objetos ya hace lo que los dos bucles hacían a mano: ganan las claves que vienen después. El cuerpo es ahora una sola línea, así que queda muy poco que mantener.',
  explanation:
    'El spread copia un solo nivel. Cuando user contiene un grupo alerts, ese grupo reemplaza entero al grupo predeterminado, así que un ajuste que el usuario no eligió se pierde en vez de conservar su valor predeterminado. Los bucles viejos fusionaban cada grupo ajuste por ajuste.',
  incident:
    'Los clientes que activaron las alertas por SMS dejan de recibir correos, incluido el que explica por qué',
  refusals: {
    'Pass exactly two arguments: defaults, user.':
      'Pasa exactamente dos argumentos: defaults, user.',
    'defaults must be an object with only the keys dark and alerts, in that order.':
      'defaults debe ser un objeto que solo tenga las claves dark y alerts, en ese orden.',
    'user must be an object with only the keys dark and alerts, in that order.':
      'user debe ser un objeto que solo tenga las claves dark y alerts, en ese orden.',
    'defaults.alerts must be an object with only the keys email and sms, in that order.':
      'defaults.alerts debe ser un objeto que solo tenga las claves email y sms, en ese orden.',
    'user.alerts must be an object with only the keys email and sms, in that order.':
      'user.alerts debe ser un objeto que solo tenga las claves email y sms, en ese orden.',
    'Every setting in defaults must be true or false.':
      'Todos los ajustes de defaults deben ser true o false.',
    'Every setting in user must be true or false.':
      'Todos los ajustes de user deben ser true o false.',
    'defaults must hold all three settings: dark, alerts.email and alerts.sms.':
      'defaults debe contener los tres ajustes: dark, alerts.email y alerts.sms.',
  },
} satisfies PuzzleTexts;
