import { OrthographicCamera, Vector3 } from 'three';
import { mix, span } from './motion';
import { DEPTH, STOREY, type Layout } from './plan';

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

/** Fits the whole company in view, looking flatter and more along the street as the canvas widens. */
export function frame(camera: OrthographicCamera, layout: Layout, aspect: number): void {
  const { turn, towards } = viewpoint(span(aspect, PANEL, STRIP));
  const right = new Vector3(Math.cos(turn), 0, -Math.sin(turn));
  const up = towards.clone().cross(right);

  const { width, storeys } = layout;
  const tower = storeys[2]!;
  const top = 3 * STOREY + { gable: 1.1, sawtooth: 0.7, tank: 1.5 }[layout.towerRoof];
  const corners = [
    [-0.4, 0, DEPTH],
    [-0.3, STOREY, 0],
    [width + 0.3, 0, DEPTH + 1],
    [width + 1, -0.2, DEPTH + 1.6],
    [width + 3, 0, 1.4],
    [width + 3, 1.2, 0.5],
    [tower.x, top, 1.5],
    [tower.x + tower.width, top, 1.5],
  ].map(([x, y, z]) => new Vector3(x, y, z));
  const across = corners.map((corner) => corner.dot(right));
  const height = corners.map((corner) => corner.dot(up));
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
