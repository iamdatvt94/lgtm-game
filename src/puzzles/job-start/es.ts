import type { PuzzleTexts } from '../types';

export default {
  title: 'Acortar la conversión del reloj de 12 horas para las tareas programadas',
  spec: `Convierte la hora de inicio de una tarea programada, dada en un reloj de 12 horas, a minutos desde la medianoche, de 0 a 1439.

- hour es un número entero de 1 a 12. minute es un número entero de 0 a 59. period es "AM" o "PM", en mayúsculas.
- La mitad AM del día empieza a medianoche, que se escribe 12:00 AM. Va de 12:00 AM a 12:59 AM, y luego de 1:00 AM a 11:59 AM.
- La mitad PM empieza al mediodía, que se escribe 12:00 PM. Va de 12:00 PM a 12:59 PM, y luego de 1:00 PM a 11:59 PM.`,
  message:
    'Cuatro ramas para leer dos letras. Solo la tarde necesita 12 horas extra, así que ahora es lo único por lo que pregunta el código.',
  explanation:
    'El código nuevo no toca las 12 PM, y eso es correcto, pero tampoco toca las 12 AM. La hora que sigue a la medianoche se escribe con un 12 y debe convertirse en la hora 0, así que una tarea programada para las 12:30 AM ahora empieza a las 12:30 de la tarde.',
  incident:
    'La copia de seguridad nocturna arranca al mediodía y se lleva por delante los pedidos del almuerzo',
  refusals: {
    'Pass exactly three arguments: hour, minute, period.':
      'Pasa exactamente tres argumentos: hour, minute, period.',
    'hour must be a whole number from 1 to 12.': 'hour debe ser un número entero de 1 a 12.',
    'minute must be a whole number from 0 to 59.': 'minute debe ser un número entero de 0 a 59.',
    'period must be "AM" or "PM", in capital letters.':
      'period debe ser "AM" o "PM", en mayúsculas.',
  },
} satisfies PuzzleTexts;
