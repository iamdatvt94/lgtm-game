import type { PuzzleTexts } from '../types';

export default {
  title: 'Rate limiter: dejar de guardar todas las peticiones',
  spec: `Decide qué peticiones de un cliente se permiten. Devuelve una lista con true (permitida) o false (rechazada) para cada petición, en orden.

- times contiene el segundo en que llegó cada petición, en orden ascendente: de 0 a 30 peticiones, cada segundo un número entero de 0 a 3600. Puede haber segundos iguales, y se tratan en el orden de la lista.
- Una petición en el segundo t se rechaza si limit o más peticiones anteriores se permitieron en un segundo mayor que t - 60. En caso contrario, se permite.
- Las peticiones rechazadas no cuentan para el límite.
- limit es un número entero de 1 a 10.`,
  message:
    'Guardábamos una lista de todas las peticiones permitidas solo para contarlas. Ahora hay un contador y un timestamp, y el uso de memoria ya no depende de lo populares que seamos.',
  explanation:
    'La spec mira 60 segundos hacia atrás desde cada petición. El código nuevo reinicia su contador 60 segundos después de abrir una ventana y olvida las peticiones que llegaron al final de esa ventana. Con un límite de 2, las peticiones en 0, 50, 60 y 70 pasan todas, aunque las de 50, 60 y 70 caben en solo 20 segundos.',
  incident: 'Un cliente con sentido del ritmo derrota al rate limiter',
  refusals: {
    'Pass exactly two arguments: times, limit.': 'Pasa exactamente dos argumentos: times, limit.',
    'times must be a list of numbers.': 'times debe ser una lista de números.',
    'times can hold at most 30 numbers.': 'times puede tener 30 números como máximo.',
    'Each time must be a whole number from 0 to 3600.':
      'Cada segundo de times debe ser un número entero de 0 a 3600.',
    'times must be in ascending order.': 'times debe estar en orden ascendente.',
    'limit must be a whole number from 1 to 10.': 'limit debe ser un número entero de 1 a 10.',
  },
  words: { allowed: 'permitida', refused: 'rechazada', request: 'petición' },
} satisfies PuzzleTexts;
