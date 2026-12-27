import type { PuzzleTexts } from '../types';

export default {
  title: 'Extraer discountOn para reutilizarla en los recibos',
  spec: `Devuelve lo que paga el cliente por un carrito, en centavos enteros.

- El descuento es el percentOff por ciento de la suma de todos los precios, redondeado al centavo más cercano. Medio centavo exacto se redondea hacia arriba.
- El resultado es la suma de todos los precios menos ese descuento.
- prices tiene de 0 a 20 precios, cada uno un número entero de centavos de 1 a 100000. percentOff es un número entero de 0 a 100.`,
  message:
    'El descuento ahora tiene su propia función, para que la página del recibo pueda mostrarlo junto a cada artículo. La fórmula está copiada carácter por carácter.',
  explanation:
    'La spec redondea una sola vez, sobre la suma. El código nuevo redondea una vez por artículo, y los errores de redondeo se acumulan. Con dos artículos de 5 centavos y un 10% de descuento, el descuento debería ser de 1 centavo, pero cada artículo redondea su medio centavo hacia arriba y el cliente se lleva 2.',
  incident:
    'Las rebajas a mitad de precio dejan gratis los tornillos de 1 centavo; un cliente llega con un camión',
  refusals: {
    'Pass exactly two arguments: prices, percentOff.':
      'Pasa exactamente dos argumentos: prices, percentOff.',
    'prices must be a list of numbers.': 'prices debe ser una lista de números.',
    'prices can hold at most 20 numbers.': 'prices puede tener 20 números como máximo.',
    'Each price must be a whole number from 1 to 100000.':
      'Cada precio debe ser un número entero de 1 a 100000.',
    'percentOff must be a whole number from 0 to 100.':
      'percentOff debe ser un número entero de 0 a 100.',
  },
} satisfies PuzzleTexts;
