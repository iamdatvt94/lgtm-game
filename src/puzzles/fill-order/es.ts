import type { PuzzleTexts } from '../types';

export default {
  title: 'Preparar un pedido en una sola pasada',
  spec: `Descuenta un pedido del stock de un almacén, todo o nada. Devuelve el stock después del pedido.

- stock asocia el nombre de cada producto con las unidades que hay en el estante: de 0 a 6 productos, cada uno con un número entero de 0 a 100. Un nombre tiene de 1 a 8 letras minúsculas, de la a a la z, sin ñ ni acentos.
- lines tiene de 0 a 6 líneas de pedido. Cada línea es un par [product, quantity], y cada cantidad es un número entero de 1 a 100.
- Un producto puede aparecer en varias líneas. Sus líneas se suman.
- El pedido se puede preparar cuando, para cada uno de sus productos, la cantidad total pedida no supera las unidades en stock. Pedir exactamente lo que hay en stock está bien. Un producto que no está en stock no tiene unidades, así que una línea que lo pida no se puede preparar.
- Si el pedido se puede preparar, el resultado es el stock con todas las cantidades pedidas descontadas. Un producto que baja a 0 se queda en el resultado.
- Si no se puede preparar, no se envía nada, y el resultado es el stock exactamente como estaba.
- El resultado es un objeto nuevo con los mismos productos que stock, en el mismo orden. stock y lines no se deben modificar.`,
  message:
    'La versión vieja recorría el pedido tres veces y armaba un segundo objeto solo para sumar. Ahora cada línea se comprueba y se descuenta del estante en una sola pasada. Sigue trabajando sobre una copia, así que el stock que recibe no se toca.',
  explanation:
    'El código nuevo va descontando cada línea de su copia. Cuando una línea posterior no se puede preparar, devuelve esa copia, así que las líneas anteriores quedan descontadas aunque no se envíe nada. El código viejo comprobaba el pedido entero antes de descontar nada.',
  incident:
    'Un almacén denuncia la desaparición de 300 tiendas de campaña y las encuentra todas en el estante',
  refusals: {
    'Pass exactly two arguments: stock, lines.': 'Pasa exactamente dos argumentos: stock, lines.',
    'stock must be an object such as { tent: 4, stove: 2 }.':
      'stock debe ser un objeto como { tent: 4, stove: 2 }.',
    'stock can hold at most 6 products.': 'stock puede tener 6 productos como máximo.',
    'Each product name must be 1 to 8 lowercase letters, a to z.':
      'Cada nombre de producto debe tener de 1 a 8 letras minúsculas, de la a a la z, sin ñ ni acentos.',
    'Each stock count must be a whole number from 0 to 100.':
      'Las unidades de cada producto en stock deben ser un número entero de 0 a 100.',
    'lines must be a list of [product, quantity] pairs.':
      'lines debe ser una lista de pares [product, quantity].',
    'lines can hold at most 6 order lines.': 'lines puede tener 6 líneas de pedido como máximo.',
    'Each order line must be a [product, quantity] pair.':
      'Cada línea de pedido debe ser un par [product, quantity].',
    'Each quantity must be a whole number from 1 to 100.':
      'Cada cantidad debe ser un número entero de 1 a 100.',
  },
} satisfies PuzzleTexts;
