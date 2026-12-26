import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  Object3D,
  Vector3,
  type Material,
} from 'three';
import { Kit } from './kit';
import { DEPTH, STOREY, type Layout } from './plan';
import { random } from './random';

/** A fixed supply of identical pieces. Each frame starts empty and adds the ones it wants. */
export class Pieces {
  readonly mesh: InstancedMesh;
  private readonly pose = new Object3D();
  private readonly tint = new Color();
  /** Pieces from this one on belong to the act; those before it are always there. */
  private loose = 0;
  private held: { matrix: Matrix4; colour: Color }[] = [];

  constructor(geometry: BufferGeometry, material: Material, supply: number) {
    this.mesh = new InstancedMesh(geometry, material, supply);
    this.mesh.frustumCulled = false;
    for (let index = 0; index < supply; index++) this.mesh.setColorAt(index, this.tint);
    this.clear();
  }

  clear(): void {
    this.mesh.count = 0;
  }

  add(
    x: number,
    y: number,
    z: number,
    scale: number,
    colour = 0xffffff,
    turn: readonly [number, number, number] = [0, 0, 0],
  ): void {
    if (scale <= 0) return;
    this.pose.position.set(x, y, z);
    this.pose.rotation.set(...turn);
    this.pose.scale.setScalar(scale);
    this.pose.updateMatrix();
    this.put(this.pose.matrix, this.tint.setHex(colour));
  }

  /** What is added from here on is loose, until the next frame. */
  loosen(): void {
    this.loose = this.mesh.count;
  }

  /** Remembers the loose pieces on screen. */
  hold(): void {
    this.held = Array.from({ length: this.mesh.count - this.loose }, (_, index) => {
      const piece = { matrix: new Matrix4(), colour: new Color() };
      this.mesh.getMatrixAt(this.loose + index, piece.matrix);
      this.mesh.getColorAt(this.loose + index, piece.colour);
      return piece;
    });
  }

  /** Adds the remembered pieces where they were, at a share of their size. */
  fade(share: number): void {
    if (share <= 0) return;
    const size = new Vector3().setScalar(share);
    for (const { matrix, colour } of this.held) this.put(matrix.clone().scale(size), colour);
  }

  private put(matrix: Matrix4, colour: Color): void {
    if (this.mesh.count >= this.mesh.instanceMatrix.count) return;
    this.mesh.setMatrixAt(this.mesh.count, matrix);
    this.mesh.setColorAt(this.mesh.count, colour);
    this.mesh.count++;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
  }
}

/** Balls of cotton wool: clouds, smoke and steam. */
export function createCotton(material: Material): Pieces {
  const kit = new Kit();
  kit.ball(0, -0.5, 0, 0.5, 0xffffff, 1, 9);
  return new Pieces(kit.geometry(), material, 72);
}

/** Loose sheets of paper, slightly curled: enough for an act and what it interrupts. */
export function createSheets(material: Material): Pieces {
  const kit = new Kit();
  kit.poly([[-0.13, 0, 0.1], [0, 0.03, 0.1], [0, 0.03, -0.1], [-0.13, 0, -0.1]], 0xffffff); // prettier-ignore
  kit.poly([[0, 0.03, 0.1], [0.13, 0, 0.1], [0.13, 0, -0.1], [0, 0.03, -0.1]], 0xffffff); // prettier-ignore
  return new Pieces(kit.geometry(), material, 100);
}

/** Soft dark spots under whatever moves; the baked shadow map only knows what stands still. */
export function createContacts(material: Material): Pieces {
  const kit = new Kit();
  kit.poly([[-1, 0, 1], [1, 0, 1], [1, 0, -1], [-1, 0, -1]], 0xffffff); // prettier-ignore
  return new Pieces(kit.geometry(), material, 16);
}

const DROPS = 220;

export function createRain(layout: Layout, material: Material): Mesh {
  const drop = random(layout.seed, 'rain');
  const position: number[] = [];
  const fall: number[] = [];
  for (let index = 0; index < DROPS; index++) {
    const x = drop.between(-0.8, layout.width + 2.4);
    const z = drop.between(-0.9, DEPTH + 1.6);
    const under = layout.storeys.findLastIndex((storey) => x > storey.x && x < storey.x + storey.width);
    const ground = z > -0.15 && z < DEPTH + 0.1 ? (under + 1) * STOREY : 0;
    const line = [STOREY * 3 + 1.3, ground, drop(), (index + 0.5) / DROPS];
    for (const [dx, dy] of [[0, 0], [0.026, 0], [0.026, 0.4], [0, 0], [0.026, 0.4], [0, 0.4]] as const) {
      position.push(x + dx, dy, z);
      fall.push(...line);
    }
  } // prettier-ignore
  const geometry = new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(position, 3))
    .setAttribute('fall', new Float32BufferAttribute(fall, 4));
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  return mesh;
}
