import type { PuzzleTexts } from '../types';

export default {
  title: 'Dividir la cuenta sin una variable para el resto',
  spec: `Divide una cuenta entre las personas de una mesa. Devuelve una lista con lo que paga cada una, en centavos enteros, en el orden en que están sentadas.

- Cada persona paga total dividido entre people, redondeado hacia abajo.
- Los centavos que faltan por pagar se reparten a razón de uno por persona, empezando por la primera.
- total es un número entero de centavos de 0 a 100000. people es un número entero de 1 a 20.`,
  message:
    'Ahora cada parte se calcula por separado, así que no hay un resto que mantener sincronizado con el bucle. El numerador baja en uno por persona, y esa es toda la contabilidad que necesitaban los centavos sueltos.',
  explanation:
    'Escribe total como share * people + left, donde left es menor que people. La persona i, contando desde 0, paga share más (left + people - 1 - i) dividido entre people, redondeado hacia abajo. Esa parte extra es 1 cuando i es menor que left y 0 en los demás casos, así que las primeras left personas pagan un centavo más, exactamente como antes, y no se pierde ningún centavo.',
  refusals: {
    'Pass exactly two arguments: total, people.': 'Pasa exactamente dos argumentos: total, people.',
    'total must be a whole number from 0 to 100000.':
      'total debe ser un número entero de 0 a 100000.',
    'people must be a whole number from 1 to 20.': 'people debe ser un número entero de 1 a 20.',
  },
} satisfies PuzzleTexts;
