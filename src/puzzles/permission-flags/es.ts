import type { PuzzleTexts } from '../types';

export default {
  title: 'Comprobar todos los permisos con una sola comparación',
  spec: `Indica si un usuario puede ejecutar una operación. Devuelve true o false.

- Hay ocho permisos. Sus valores son 1, 2, 4, 8, 16, 32, 64 y 128.
- Un conjunto de permisos se guarda como la suma de sus valores, cada uno contado una vez como máximo. Así, 0 es el conjunto vacío, 5 son los permisos 1 y 4, y 255 son los ocho.
- have es el conjunto que tiene el usuario, y need es el conjunto que exige la operación. Ambos son números enteros de 0 a 255.
- El resultado es true cuando el usuario tiene todos los permisos de need. Los demás permisos que tenga dan igual.
- Si need es 0, no se exige nada y el resultado es true.`,
  message:
    'Ocho comprobaciones se convirtieron en una comparación. El bucle desapareció, y con él el return anticipado para las operaciones que no necesitan nada.',
  explanation:
    'have & need conserva exactamente los permisos exigidos que el usuario también tiene, y descarta todo lo demás de have. Eso es igual a need solo cuando no falta ningún permiso exigido. Cuando need es 0, los dos lados son 0, así que el resultado es true, como dice la spec.',
  refusals: {
    'Pass exactly two arguments: have, need.': 'Pasa exactamente dos argumentos: have, need.',
    'have and need must be whole numbers from 0 to 255.':
      'have y need deben ser números enteros de 0 a 255.',
  },
} satisfies PuzzleTexts;
