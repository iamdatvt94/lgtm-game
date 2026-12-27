import type { PuzzleTexts } from '../types';

export default {
  title: 'Simplificar isPaidInFull',
  spec: `Indica si una factura está pagada. Devuelve true cuando los pagos suman amountDue o más, y false en caso contrario.

- Cada importe es un número entero de centavos, escrito en dólares con dos decimales como máximo, por ejemplo 12.5 o 30.25.
- payments tiene de 0 a 10 importes, cada uno de 1 a 500 dólares.
- amountDue es un importe de 1 a 5000 dólares.
- Sin pagos, la factura no está pagada.`,
  message:
    'Cambié el bucle por un reduce. Los dos lados de la comparación estaban multiplicados por 100, así que lo simplifiqué, como se hace en una fracción.',
  explanation:
    'La mayoría de los importes con decimales no tienen una forma binaria exacta, así que sumarlos directamente deja un error diminuto. 1.2 + 2.4 da 3.5999999999999996, que es menos que 3.6, y una factura pagada hasta el último centavo cuenta como no pagada. El código viejo primero redondeaba cada importe a centavos enteros, y los números enteros se suman sin error.',
  incident:
    'Clientes que pagaron hasta el último centavo reciben la visita del cobrador por $0.0000000000000004',
  refusals: {
    'Pass exactly two arguments: payments, amountDue.':
      'Pasa exactamente dos argumentos: payments, amountDue.',
    'payments must be a list of numbers.': 'payments debe ser una lista de números.',
    'payments can hold at most 10 amounts.': 'payments puede tener 10 importes como máximo.',
    'Each payment must be from 1 to 500 dollars, with at most two decimals.':
      'Cada pago debe ser de 1 a 500 dólares, con dos decimales como máximo.',
    'amountDue must be from 1 to 5000 dollars, with at most two decimals.':
      'amountDue debe ser de 1 a 5000 dólares, con dos decimales como máximo.',
  },
} satisfies PuzzleTexts;
