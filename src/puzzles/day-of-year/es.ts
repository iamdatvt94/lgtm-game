import type { PuzzleTexts } from '../types';

export default {
  title: 'Consultar dayOfYear en una tabla en vez de usar un bucle',
  spec: `Devuelve el día del año que la fábrica imprime en cada caja: 1 para el 1 de enero, y 365 o 366 para el 31 de diciembre.

- year es un número entero de 2000 a 2199. month es un número entero de 1 a 12.
- day es un número entero desde 1 hasta el número de días de ese mes.
- Abril, junio, septiembre y noviembre tienen 30 días. Febrero tiene 29 días en un año bisiesto y 28 en cualquier otro año. Los demás meses tienen 31 días.
- Un año divisible entre 4 es bisiesto. Pero un año divisible entre 100 solo es bisiesto si también es divisible entre 400.`,
  message:
    'La línea de empaquetado llama a esta función por cada caja, y cada llamada recorría el calendario mes a mes. El calendario no cambia tan a menudo, así que lo anoté una sola vez.',
  explanation:
    'El código viejo sabía que un año divisible entre 100 solo es bisiesto si también es divisible entre 400. El nuevo solo pregunta si el año es divisible entre 4, así que le regala a 2100 un 29 de febrero que no existe. Todas las fechas del 1 de marzo al 31 de diciembre de 2100 salen con un día de más.',
  incident:
    'Una fábrica insiste en que 2100 tiene 366 días y retira del mercado el yogur del día equivocado',
  refusals: {
    'Pass exactly three arguments: year, month, day.':
      'Pasa exactamente tres argumentos: year, month, day.',
    'year must be a whole number from 2000 to 2199.':
      'year debe ser un número entero de 2000 a 2199.',
    'month must be a whole number from 1 to 12.': 'month debe ser un número entero de 1 a 12.',
    'day must be a whole number from # to # in that month.':
      'day debe ser un número entero de # a # en ese mes.',
  },
} satisfies PuzzleTexts;
