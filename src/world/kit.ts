import {
  BufferGeometry,
  Color,
  Euler,
  Float32BufferAttribute,
  Matrix4,
  Quaternion,
  Uint16BufferAttribute,
  Vector3,
} from 'three';
import { circuitIndex, type Circuit } from './circuits';

/** A colour, or a colour that also glows: `[colour, strength, circuit]`. */
export type Paint = number | readonly [colour: number, glow: number, circuit: Circuit];

export type Point = readonly [x: number, y: number, z: number];

export interface Placement {
  rx?: number;
  ry?: number;
  rz?: number;
  scale?: number;
}

interface Turned {
  at: Vector3;
  normal: Vector3;
}

const faceNormal = (a: Vector3, b: Vector3, c: Vector3) =>
  b.clone().sub(a).cross(c.clone().sub(a)).normalize();

const mixed = new Map<number, Color>();

/** The paint box holds a few dozen colours; converting each vertex anew took most of a rebuild. */
function linear(colour: number): Color {
  const known = mixed.get(colour) ?? new Color(colour);
  mixed.set(colour, known);
  return known;
}

const SIGNS = [-1, 1] as const;

/**
 * Builds one mesh out of small painted shapes. Everything drawn into a kit shares a draw call.
 * `y` is always the underside of a shape and `x`, `z` its centre.
 */
export class Kit {
  /** Vertices drawn from now on follow this bone. */
  bone = 0;

  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colours: number[] = [];
  private readonly glows: number[] = [];
  private readonly bones: number[] = [];
  private readonly halos: { positions: number[]; corners: number[]; colours: number[] } = {
    positions: [],
    corners: [],
    colours: [],
  };
  private matrix = new Matrix4();

  /**
   * `seenFrom` lists the directions the camera can look from. Surfaces that face away from all of
   * them are left out, which halves anything that neither moves nor throws a shadow.
   */
  constructor(private readonly seenFrom: readonly Vector3[] = []) {}

  /** Draws with a moved, turned or scaled origin. */
  at(x: number, y: number, z: number, draw: () => void, place: Placement = {}): void {
    const outer = this.matrix;
    const { rx = 0, ry = 0, rz = 0, scale = 1 } = place;
    this.matrix = outer
      .clone()
      .multiply(
        new Matrix4().compose(
          new Vector3(x, y, z),
          new Quaternion().setFromEuler(new Euler(rx, ry, rz)),
          new Vector3(scale, scale, scale),
        ),
      );
    draw();
    this.matrix = outer;
  }

  /** A flat polygon, counter-clockwise from its front. */
  poly(points: readonly Point[], paint: Paint, shades?: readonly number[]): void {
    const corners = points.map((point) => new Vector3(...point).applyMatrix4(this.matrix));
    const normal = faceNormal(corners[0]!, corners[1]!, corners[2]!);
    if (this.hides(normal)) return;
    for (let index = 1; index < corners.length - 1; index++) {
      for (const corner of [0, index, index + 1]) {
        this.vertex(corners[corner]!, normal, paint, shades?.[corner]);
      }
    }
  }

  /** A box. The bevel catches the light, which is what makes it look made rather than drawn. */
  box(x: number, y: number, z: number, size: Point, paint: Paint, bevel = 0): void {
    const [w, h, d] = [size[0] / 2, size[1] / 2, size[2] / 2];
    const cut = Math.min(bevel, w * 0.9, h * 0.9, d * 0.9);
    const middle: Point = [x, y + h, z];
    /** The corner's vertex on the face across `axis`. */
    const corner = (signs: Point, axis: number): Point => {
      const inset = (index: number) => (index === axis ? 0 : cut);
      return [
        middle[0] + signs[0] * (w - inset(0)),
        middle[1] + signs[1] * (h - inset(1)),
        middle[2] + signs[2] * (d - inset(2)),
      ];
    };
    const outward = (points: Point[]) => {
      const [a, b, c] = points as [Point, Point, Point];
      const u = b.map((value, index) => value - a[index]!) as unknown as Point;
      const v = c.map((value, index) => value - a[index]!) as unknown as Point;
      const out = points.reduce<number[]>(
        (sum, point) => sum.map((value, index) => value + point[index]! - middle[index]!),
        [0, 0, 0],
      );
      const facing =
        (u[1] * v[2] - u[2] * v[1]) * out[0]! +
        (u[2] * v[0] - u[0] * v[2]) * out[1]! +
        (u[0] * v[1] - u[1] * v[0]) * out[2]!;
      this.poly(facing < 0 ? points.reverse() : points, paint);
    };

    for (let axis = 0; axis < 3; axis++) {
      const [next, last] = [(axis + 1) % 3, (axis + 2) % 3];
      const signs = (first: number, second: number, third: number) => {
        const result = [0, 0, 0];
        result[axis] = first;
        result[next] = second;
        result[last] = third;
        return result as unknown as Point;
      };
      for (const side of SIGNS) {
        outward([
          corner(signs(side, -1, -1), axis),
          corner(signs(side, 1, -1), axis),
          corner(signs(side, 1, 1), axis),
          corner(signs(side, -1, 1), axis),
        ]);
      }
      if (cut === 0) continue;
      for (const second of SIGNS) {
        for (const third of SIGNS) {
          outward([
            corner(signs(-1, second, third), next),
            corner(signs(1, second, third), next),
            corner(signs(1, second, third), last),
            corner(signs(-1, second, third), last),
          ]);
        }
      }
    }
    if (cut === 0) return;
    for (const sx of SIGNS) {
      for (const sy of SIGNS) {
        for (const sz of SIGNS) {
          const signs: Point = [sx, sy, sz];
          outward([corner(signs, 0), corner(signs, 1), corner(signs, 2)]);
        }
      }
    }
  }

  /** A shape turned on a lathe, from a profile of `[radius, height]` that runs upwards. */
  lathe(
    x: number,
    y: number,
    z: number,
    profile: readonly (readonly [radius: number, height: number])[],
    paint: Paint,
    sides = 10,
    smooth = false,
  ): void {
    const slopes = profile.slice(1).map(([radius, height], index) => {
      const [before, from] = profile[index]!;
      const length = Math.hypot(radius - before, height - from) || 1;
      return [(height - from) / length, (before - radius) / length] as const;
    });
    const normalMatrix = new Matrix4().extractRotation(this.matrix);
    const point = (ring: number, side: number, slope: readonly [number, number]) => {
      const angle = (side / sides) * Math.PI * 2;
      const [radius, height] = profile[ring]!;
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      return {
        at: new Vector3(x + cos * radius, y + height, z + sin * radius).applyMatrix4(this.matrix),
        normal: new Vector3(cos * slope[0], slope[1], sin * slope[0])
          .normalize()
          .applyMatrix4(normalMatrix),
      };
    };
    const triangle = (...points: [Turned, Turned, Turned]) => {
      const [a, b, c] = points;
      if (this.hides(faceNormal(a.at, b.at, c.at))) return;
      for (const { at, normal } of points) this.vertex(at, normal, paint);
    };
    slopes.forEach((slope, ring) => {
      const blend = (other: readonly [number, number] | undefined) =>
        smooth && other ? ([slope[0] + other[0], slope[1] + other[1]] as const) : slope;
      const [low, high] = [blend(slopes[ring - 1]), blend(slopes[ring + 1])];
      for (let side = 0; side < sides; side++) {
        if (profile[ring + 1]![0] > 0) {
          triangle(
            point(ring, side, low),
            point(ring + 1, side, high),
            point(ring + 1, side + 1, high),
          );
        }
        if (profile[ring]![0] > 0) {
          triangle(
            point(ring, side, low),
            point(ring + 1, side + 1, high),
            point(ring, side + 1, low),
          );
        }
      }
    });
  }

  cylinder(
    x: number,
    y: number,
    z: number,
    radius: number,
    height: number,
    paint: Paint,
    sides = 10,
  ): void {
    this.lathe(x, y, z, [[radius, 0], [radius, height], [0, height]], paint, sides); // prettier-ignore
  }

  ball(x: number, y: number, z: number, radius: number, paint: Paint, squash = 1, sides = 7): void {
    const rings = Math.ceil(sides / 2);
    const profile = Array.from({ length: rings + 1 }, (_, ring) => {
      const angle = (ring / rings) * Math.PI;
      return [
        ring % rings === 0 ? 0 : Math.sin(angle) * radius,
        (1 - Math.cos(angle)) * radius * squash,
      ] as const;
    });
    this.lathe(x, y, z, profile, paint, sides, true);
  }

  /** A flat rectangle facing the viewer, for details painted on a front. */
  tile(x: number, y: number, z: number, width: number, height: number, paint: Paint): void {
    const [w, top] = [width / 2, y + height];
    this.poly([[x - w, y, z], [x + w, y, z], [x + w, top, z], [x - w, top, z]], paint); // prettier-ignore
  }

  /** A square rod between two points. */
  bar(from: Point, to: Point, thickness: number, paint: Paint): void {
    const start = new Vector3(...from);
    const along = new Vector3(...to).sub(start);
    const outer = this.matrix;
    this.matrix = outer
      .clone()
      .multiply(
        new Matrix4().compose(
          start,
          new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), along.clone().normalize()),
          new Vector3(1, 1, 1),
        ),
      );
    this.box(0, 0, 0, [thickness, along.length(), thickness], paint);
    this.matrix = outer;
  }

  /** A soft glow that always faces the camera. */
  halo(x: number, y: number, z: number, size: number, colour: number, circuit: Circuit): void {
    const centre = new Vector3(x, y, z).applyMatrix4(this.matrix);
    const { r, g, b } = linear(colour);
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]] as const) {
      this.halos.positions.push(centre.x, centre.y, centre.z);
      this.halos.corners.push(u, v, size, circuitIndex(circuit));
      this.halos.colours.push(r, g, b);
    }
  } // prettier-ignore

  geometry(): BufferGeometry {
    const count = this.positions.length / 3;
    const skinIndex = new Uint16Array(count * 4);
    const skinWeight = new Float32Array(count * 4);
    this.bones.forEach((bone, index) => {
      skinIndex[index * 4] = bone;
      skinWeight[index * 4] = 1;
    });
    return new BufferGeometry()
      .setAttribute('position', new Float32BufferAttribute(this.positions, 3))
      .setAttribute('normal', new Float32BufferAttribute(this.normals, 3))
      .setAttribute('color', new Float32BufferAttribute(this.colours, 3))
      .setAttribute('glow', new Float32BufferAttribute(this.glows, 2))
      .setAttribute('skinIndex', new Uint16BufferAttribute(skinIndex, 4))
      .setAttribute('skinWeight', new Float32BufferAttribute(skinWeight, 4));
  }

  /** The glows of this kit, and of another one if they are to share a draw call. */
  haloGeometry(other?: Kit): BufferGeometry {
    const all = (key: keyof Kit['halos']) => [...this.halos[key], ...(other?.halos[key] ?? [])];
    return new BufferGeometry()
      .setAttribute('position', new Float32BufferAttribute(all('positions'), 3))
      .setAttribute('corner', new Float32BufferAttribute(all('corners'), 4))
      .setAttribute('color', new Float32BufferAttribute(all('colours'), 3));
  }

  private hides(normal: Vector3): boolean {
    return this.seenFrom.length > 0 && this.seenFrom.every((view) => normal.dot(view) < 0);
  }

  private vertex(position: Vector3, normal: Vector3, paint: Paint, shade = 1): void {
    const [colour, glow, circuit] =
      typeof paint === 'number' ? [paint, 0, 'always' as const] : paint;
    const { r, g, b } = linear(colour);
    this.positions.push(position.x, position.y, position.z);
    this.normals.push(normal.x, normal.y, normal.z);
    this.colours.push(r * shade, g * shade, b * shade);
    this.glows.push(glow, circuitIndex(circuit));
    this.bones.push(this.bone);
  }
}
