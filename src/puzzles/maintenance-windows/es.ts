import type { PuzzleTexts } from '../types';

export default {
  title: 'Fusionar ventanas de mantenimiento contando las abiertas',
  spec: `Combina ventanas de mantenimiento en la lista más corta que cubre el mismo tiempo.

- Cada ventana es un par [start, end] en minutos enteros de 0 a 1440, con start anterior a end.
- Las ventanas que se solapan, o que se tocan porque una termina en el minuto en que empieza otra, se convierten en una sola ventana.
- El resultado va ordenado por start. El input tiene de 0 a 20 ventanas en cualquier orden, puede incluir duplicados y no se debe modificar.`,
  message:
    'Recorre el día y cuenta cuántas ventanas hay abiertas. Cuando la cuenta llega a cero, queda lista una ventana fusionada. La página de estado también va a querer esa cuenta, así que nos ahorramos otra reescritura.',
  explanation:
    'El momento delicado es cuando una ventana termina justo cuando empieza otra. El sort pone los inicios (+1) antes que los finales (-1) del mismo minuto, así que ahí la cuenta nunca llega a cero y las ventanas siguen unidas. Las ventanas anidadas o duplicadas solo hacen subir más la cuenta.',
  refusals: {
    'Pass exactly one argument: windows.': 'Pasa exactamente un argumento: windows.',
    'windows must be a list of [start, end] pairs.':
      'windows debe ser una lista de pares [start, end].',
    'windows can hold at most 20 pairs.': 'windows puede tener 20 pares como máximo.',
    'Each window must be a [start, end] pair.': 'Cada ventana debe ser un par [start, end].',
    'start and end must be whole numbers from 0 to 1440.':
      'start y end deben ser números enteros de 0 a 1440.',
    'Each window must start before it ends.': 'Cada ventana debe empezar antes de terminar.',
  },
} satisfies PuzzleTexts;
