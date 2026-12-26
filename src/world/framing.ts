import { OrthographicCamera, Vector3 } from 'three';
import { mix, span } from './motion';
import { DEPTH, STOREY, type Layout } from './plan';
import type { Outcome } from './types';

/** Below the first the canvas is a panel, above the second a strip. */
const PANEL = 1.7;
const STRIP = 3.2;
const FAR = 40;

/** Where the camera stands: `wide` runs from the panel, 0, to the strip, 1. */
function viewpoint(wide: number) {
  const turn = mix(0.42, 0.33, wide);
  const lift = mix(0.3, 0.23, wide);
  const towards = new Vector3(
    Math.sin(turn) * Math.cos(lift),
    Math.sin(lift),
    Math.cos(turn) * Math.cos(lift),
  );
  return { turn, towards };
}

/** The camera only moves between these, so what neither can see is never seen. */
export const VIEWS = [viewpoint(0).towards, viewpoint(1).towards] as const;

/** Lower than this, and at least this wide, a canvas has no room for the whole building. */
const LOW = 160;
const LONG = 4;
/** While a request is on the desk the strip is lower still, and stays with the agents. */
const REVIEWING = 115;

export type View = 'company' | 'ground' | 'middle';

/** What a canvas of this size, in CSS pixels, shows: in a low strip, the floor where it happened. */
export function viewFor(width: number, height: number, latest?: Outcome): View {
  if (height >= LOW || width / height <= LONG) return 'company';
  const downstairs = latest === 'shipped-clean' || latest === 'blocked';
  return downstairs && height >= REVIEWING ? 'ground' : 'middle';
}

/** Points that must be in the picture. */
function corners({ width, storeys, towerRoof }: Layout, view: View): Vector3[] {
  if (view !== 'company') {
    const [low, high] = view === 'ground' ? [-0.1, 2.1] : [1.95, 5.45];
    const far = 1.3 * width;
    return [
      new Vector3(0, low, DEPTH),
      new Vector3(far, low, DEPTH),
      new Vector3(0, high, 1.35),
      new Vector3(far, high, 1.35),
    ];
  }
  const tower = storeys[2]!;
  // Counts what the company may still put up there: a flag, solar tiles, a fire.
  const top = 3 * STOREY + { gable: 2, sawtooth: 1.6, tank: 2.4 }[towerRoof];
  return [
    new Vector3(-0.4, 0, DEPTH),
    new Vector3(-0.3, STOREY, 0),
    new Vector3(width + 0.3, 0, DEPTH + 1),
    new Vector3(width + 1, -0.2, DEPTH + 1.6),
    new Vector3(width + 3, 0, 1.4),
    new Vector3(width + 3, 1.2, 0.5),
    new Vector3(tower.x, top, 1.5),
    new Vector3(tower.x + tower.width, top, 1.5),
  ];
}

/** Fits a view in the canvas, looking flatter and more along the street as the canvas widens. */
export function frame(
  camera: OrthographicCamera,
  layout: Layout,
  view: View,
  aspect: number,
): void {
  const { turn, towards } = viewpoint(span(aspect, PANEL, STRIP));
  const right = new Vector3(Math.cos(turn), 0, -Math.sin(turn));
  const up = towards.clone().cross(right);

  const points = corners(layout, view);
  const across = points.map((corner) => corner.dot(right));
  const height = points.map((corner) => corner.dot(up));
  const [west, east] = [Math.min(...across), Math.max(...across)];
  const [south, north] = [Math.min(...height), Math.max(...height)];

  const margin = 1.04;
  const halfHeight = (Math.max(north - south, (east - west) / aspect) / 2) * margin;
  camera.left = -halfHeight * aspect;
  camera.right = halfHeight * aspect;
  camera.top = halfHeight;
  camera.bottom = -halfHeight;
  camera.near = 1;
  camera.far = FAR * 2;
  camera.position
    .copy(right)
    .multiplyScalar((west + east) / 2)
    .addScaledVector(up, (south + north) / 2)
    .addScaledVector(towards, FAR);
  camera.up.copy(up);
  camera.lookAt(camera.position.clone().sub(towards));
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
