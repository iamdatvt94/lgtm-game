import type { PuzzleTexts } from '../types';

export default {
  title: 'Pasar los roles del espacio de trabajo a una tabla',
  spec: `Indica si un miembro de un espacio de trabajo puede hacer algo. Devuelve true o false.

- Un viewer puede: view.
- Un editor puede: view, comment, edit.
- Un owner puede: view, comment, edit, invite, close_workspace.
- No se permite nada más. Para un rol o una acción que no aparezca arriba, el resultado es false.
- role y action son strings de 1 a 20 caracteres. Cada carácter es una letra minúscula de la a a la z, sin ñ ni acentos, o un guion bajo.`,
  message:
    'El switch ganaba un case nuevo cada vez que el equipo de producto se inventaba un rol. Ahora las reglas son una sola tabla que se lee como la spec, y el próximo rol será un cambio de una línea.',
  explanation:
    'Un objeto normal no es una tabla vacía: hereda de Object.prototype propiedades como constructor. Al buscar un nombre así aparece el valor heredado, que es truthy, y la comprobación devuelve true para una acción que no se le dio a ningún rol. El switch solo coincidía con los nombres escritos en él.',
  incident:
    'Una auditoría descubre que todos los miembros tienen permiso para "constructor"; nadie sabe decir qué hace eso',
  refusals: {
    'Pass exactly two arguments: role, action.': 'Pasa exactamente dos argumentos: role, action.',
    'role must be 1 to 20 characters, each a to z or an underscore.':
      'role debe tener de 1 a 20 caracteres, cada uno una letra de la a a la z, sin ñ ni acentos, o un guion bajo.',
    'action must be 1 to 20 characters, each a to z or an underscore.':
      'action debe tener de 1 a 20 caracteres, cada uno una letra de la a a la z, sin ñ ni acentos, o un guion bajo.',
  },
} satisfies PuzzleTexts;
