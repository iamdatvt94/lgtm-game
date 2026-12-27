import type { PuzzleTexts } from '../types';

export default {
  title: 'Encontrar las salidas más próximas entre sí sin comparar todos los pares',
  spec: `Devuelve el menor intervalo, en minutos, entre dos salidas cualesquiera de una misma parada de autobús.

- departures tiene de 2 a 20 salidas, cada una un número entero de 0 a 1439: el minuto del día en que sale un autobús. Vienen en cualquier orden.
- El intervalo entre dos salidas es el minuto de la más tardía menos el de la más temprana, así que nunca es negativo. Dos autobuses que salen en el mismo minuto tienen un intervalo de 0.
- La función no debe modificar departures.`,
  message:
    'Comparar cada autobús con todos los demás: así es como un horario acaba llegando tarde. Con las salidas en orden, las dos más próximas siempre están una al lado de la otra, así que basta una pasada por las vecinas.',
  explanation:
    'Sin una función de comparación, sort() ordena los números como texto: 10 va antes que 9 y la lista no queda en orden numérico. Entonces las vecinas se restan al revés y el menor intervalo sale negativo. Hacía falta sort((a, b) => a - b).',
  incident:
    'El horario de autobuses anuncia un intervalo de -1 minutos; se recomienda a los pasajeros subir antes de llegar',
  refusals: {
    'Pass exactly one argument: departures.': 'Pasa exactamente un argumento: departures.',
    'departures must be a list of numbers.': 'departures debe ser una lista de números.',
    'departures must hold 2 to 20 numbers.': 'departures debe tener de 2 a 20 números.',
    'Each departure must be a whole number from 0 to 1439.':
      'Cada salida debe ser un número entero de 0 a 1439.',
  },
} satisfies PuzzleTexts;
