import type { PuzzleTexts } from '../types';

export default {
  title: 'Encontrar la peor caída del saldo en una sola pasada',
  spec: `Devuelve la mayor caída del saldo de una cuenta: el valor más grande de (saldo de un día - saldo de un día posterior) entre todos los pares de días. Los dos días no tienen que ser seguidos.

- balances contiene un número entero por día, del más antiguo al más reciente, cada uno de -1000000 a 1000000.
- Si el saldo nunca baja, o hay menos de dos días, el resultado es 0.
- La lista tiene de 0 a 50 días.`,
  message:
    'De dos bucles anidados queda uno. Lee el historial al revés, que es también como lo lee el equipo de finanzas.',
  explanation:
    'Yendo hacia atrás, lowest es el saldo más bajo desde el día actual en adelante, que es la mejor pareja para ese día. Incluir el propio día solo añade una diferencia de 0, que nunca supera el valor inicial de worst.',
  refusals: {
    'Pass exactly one argument: balances.': 'Pasa exactamente un argumento: balances.',
    'balances must be a list of numbers.': 'balances debe ser una lista de números.',
    'balances can hold at most 50 numbers.': 'balances puede tener 50 números como máximo.',
    'Each balance must be a whole number from -1000000 to 1000000.':
      'Cada saldo debe ser un número entero de -1000000 a 1000000.',
  },
} satisfies PuzzleTexts;
