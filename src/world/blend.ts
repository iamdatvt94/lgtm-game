import { Quaternion, Vector3, type Object3D } from 'three';
import { mixLook, type Look } from './plan';

/** What was last on screen, so an act that interrupts another can start from there. */
export class Blend {
  private readonly held: { place: Vector3; turn: Quaternion; size: number }[];
  private from: Look | null = null;

  constructor(private readonly parts: readonly Object3D[]) {
    this.held = parts.map(() => ({ place: new Vector3(), turn: new Quaternion(), size: 0 }));
  }

  hold(look: Look): void {
    this.from = look;
    this.parts.forEach(({ position, quaternion, scale }, index) => {
      const held = this.held[index]!;
      held.place.copy(position);
      held.turn.copy(quaternion);
      held.size = scale.x;
    });
  }

  /** The light and weather between what was held and what comes. */
  look(next: Look, amount: number): Look {
    return this.from && amount < 1 ? mixLook(this.from, next, amount) : next;
  }

  /** Moves every part from where it was held towards its new pose. */
  move(amount: number): void {
    if (!this.from || amount >= 1) return;
    this.parts.forEach(({ position, quaternion, scale }, index) => {
      const { place, turn, size } = this.held[index]!;
      const leaving = scale.x === 0;
      // What was hidden appears in its new place; what is going shrinks where it was.
      if (leaving) position.copy(place);
      else if (size > 0) position.lerpVectors(place, position, amount);
      if (size > 0) quaternion.slerpQuaternions(turn, quaternion.clone(), amount);
      scale.setScalar(size + (scale.x - size) * amount);
    });
  }
}
