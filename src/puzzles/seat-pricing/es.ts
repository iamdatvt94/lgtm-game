import type { PuzzleTexts } from '../types';

export default {
  title: 'Pasar los precios por puesto a una tabla',
  spec: `Devuelve el cargo mensual de un equipo, en centavos enteros. El precio de un puesto depende de su posición en el equipo:

- los puestos del 1 al 10 cuestan 1200 cada uno,
- los puestos del 11 al 50 cuestan 1000 cada uno,
- los puestos del 51 en adelante cuestan 800 cada uno.

El cargo es la suma de los precios de todos los puestos del equipo. seats, el número de puestos, es un número entero de 0 a 500.`,
  message:
    'Los tres tramos de precio se escondían en cuatro líneas de Math.min y Math.max. Ahora son una tabla que el equipo de ventas puede leer, y un cuarto tramo es un cambio de una línea.',
  explanation:
    'La spec cobra cada puesto según su propia posición, así que los primeros 10 puestos cuestan 1200 cada uno en un equipo de cualquier tamaño. El código nuevo elige un solo precio según el tamaño del equipo y lo cobra por todos los puestos. Un equipo de 11 debería pagar 13000 y paga 11000, menos de lo que paga un equipo de 10.',
  incident:
    'Los clientes descubren que el puesto número 11 abarata la factura, y contratan en consecuencia',
  refusals: {
    'Pass exactly one argument: seats.': 'Pasa exactamente un argumento: seats.',
    'seats must be a whole number from 0 to 500.': 'seats debe ser un número entero de 0 a 500.',
  },
} satisfies PuzzleTexts;
