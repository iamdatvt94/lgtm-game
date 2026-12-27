import type { PuzzleTexts } from '../types';

export default {
  title: 'Ponerles nombre a los números mágicos de shippingFee',
  spec: `Devuelve la tarifa de envío de un pedido. Todos los importes son centavos enteros.

- override es la tarifa que fijó el equipo de soporte, de 0 a 10000, o null si no fijó ninguna. Si la fijó, esa es la tarifa, sea cual sea el subtotal.
- En caso contrario, el envío es gratis a partir de un subtotal de 5000, inclusive, y cuesta 599 por debajo de eso.

subtotal va de 0 a 1000000.`,
  message:
    'Les puse nombre a los números mágicos y quité dos if. Entraron tres ramas, salió una línea.',
  explanation:
    'Un override de 0 significa "envíalo gratis", pero || trata el 0 como si nadie hubiera fijado un override, así que a los pedidos pequeños se les cobra la tarifa normal. El código viejo solo ignoraba null, que es justo lo que hace ??.',
  incident: 'Clientes con envío gratis prometido pagan $5.99 por las disculpas',
  refusals: {
    'Pass exactly two arguments: subtotal, override.':
      'Pasa exactamente dos argumentos: subtotal, override.',
    'subtotal must be a whole number from 0 to 1000000.':
      'subtotal debe ser un número entero de 0 a 1000000.',
    'override must be null or a whole number from 0 to 10000.':
      'override debe ser null o un número entero de 0 a 10000.',
  },
} satisfies PuzzleTexts;
