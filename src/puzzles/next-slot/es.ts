import type { PuzzleTexts } from '../types';

export default {
  title: 'Encontrar la próxima franja de citas sin dividir',
  spec: `Devuelve el inicio de la primera franja de citas que empieza a la hora dada o después. Las horas son minutos desde la medianoche.

- slot es la duración de una franja en minutos. Las franjas empiezan en 0 y en cada múltiplo de slot: 0, slot, 2 * slot, etc.
- Si minute es el inicio de una franja, el resultado es el propio minute.
- minute es un número entero de 0 a 1439. slot es un número entero de 1 a 240.
- Las franjas continúan después del final del día, así que el resultado puede ser 1440 o más.`,
  message:
    'Dividir los minutos solo para volver a multiplicarlos nunca me convenció. Esta versión pregunta cuánto falta para la próxima franja y lo suma. Entran números enteros, salen números enteros.',
  explanation:
    'minute % slot es el tiempo que pasó desde el inicio de la última franja, así que slot menos eso es lo que falta para la próxima. Cuando minute ya es el inicio de una franja, lo que falta sale igual a una franja entera, y el segundo % slot lo convierte en 0. Los dos números son enteros y nunca negativos, así que ningún resto es negativo.',
  refusals: {
    'Pass exactly two arguments: minute, slot.': 'Pasa exactamente dos argumentos: minute, slot.',
    'minute must be a whole number from 0 to 1439.':
      'minute debe ser un número entero de 0 a 1439.',
    'slot must be a whole number from 1 to 240.': 'slot debe ser un número entero de 1 a 240.',
  },
} satisfies PuzzleTexts;
