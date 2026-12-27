import type { PuzzleTexts } from '../types';

export default {
  title: 'Quitar los casos especiales de isQuiet',
  spec: `Indica si las notificaciones están silenciadas a una hora dada. Las horas son números enteros de 0 a 23.

- El horario de silencio empieza en start y dura hasta end. La hora start está en silencio, la hora end no.
- Si end es anterior a start, el horario de silencio pasa de la medianoche y termina al día siguiente.
- Si start y end son iguales, no hay horario de silencio.`,
  message:
    'Un día es un círculo, así que lo traté como tal. El caso de la medianoche y el de las horas iguales ya no están, porque nunca fueron especiales.',
  explanation:
    'Los dos lados son distancias recorridas desde start en el sentido de las agujas del reloj, y sumar 24 evita que salgan negativas. Una hora está en silencio justo cuando se llega a ella antes que a end. Si start es igual a end, la duración es 0, y ninguna distancia es menor que 0, así que nada queda en silencio.',
  refusals: {
    'Pass exactly three arguments: hour, start, end.':
      'Pasa exactamente tres argumentos: hour, start, end.',
    'hour, start and end must be whole numbers from 0 to 23.':
      'hour, start y end deben ser números enteros de 0 a 23.',
  },
} satisfies PuzzleTexts;
