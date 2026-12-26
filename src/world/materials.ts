import {
  AdditiveBlending,
  Color,
  DoubleSide,
  MeshLambertMaterial,
  MultiplyBlending,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
  type Material,
} from 'three';
import { CIRCUITS } from './circuits';
import { PAGE } from './palette';
import { DEPTH, ROOMS, SLAB, STOREY, type Layout } from './plan';

export type Materials = ReturnType<typeof createMaterials>;

const VERTEX_HEAD = /* glsl */ `
  uniform float uCircuit[${CIRCUITS}];
  attribute vec2 glow;
  varying float vGlow;
  varying vec3 vPlace;
  varying vec3 vFacing;
`;

const VERTEX_BODY = /* glsl */ `
  vec4 place = vec4(transformed, 1.0);
  vec3 facing = objectNormal;
  #ifdef USE_INSTANCING
    place = instanceMatrix * place;
    facing = mat3(instanceMatrix) * facing;
  #endif
  vPlace = (modelMatrix * place).xyz;
  vFacing = mat3(modelMatrix) * facing;
  vGlow = glow.x * uCircuit[int(glow.y + 0.5)];
`;

/**
 * `roomAt` finds the room a point stands in, or -1, so walls and visitors alike are lit by the right
 * lamp. `roomLight` is that room's ceiling lamp, which never leaks into the room next door, and
 * `corners` is the shade that gathers where walls meet.
 */
const FRAGMENT_HEAD = /* glsl */ `
  uniform vec3 uRoomMin[${ROOMS.length}];
  uniform vec3 uRoomMax[${ROOMS.length}];
  uniform vec3 uRoomLight[${ROOMS.length}];
  uniform vec2 uViewport;
  uniform vec3 uPage;
  uniform vec4 uSpot;
  uniform vec3 uSpotSize;
  varying float vGlow;
  varying vec3 vPlace;
  varying vec3 vFacing;

  int roomAt(vec3 place) {
    for (int i = 0; i < ${ROOMS.length}; i++) {
      if (all(greaterThan(place, uRoomMin[i])) && all(lessThan(place, uRoomMax[i]))) return i;
    }
    return -1;
  }

  vec3 roomLight(int room, vec3 normal) {
    vec3 low = uRoomMin[room];
    vec3 high = uRoomMax[room];
    float along = clamp(vPlace.x, mix(low.x, high.x, 0.3), mix(low.x, high.x, 0.7));
    vec3 toLamp = vec3(along, high.y - 0.3, 1.35) - vPlace;
    float far = dot(toLamp, toLamp);
    float facing = max(0.0, dot(normal, toLamp) * inversesqrt(far) * 0.62 + 0.38);
    return uRoomLight[room] * facing / (0.5 + 0.55 * far);
  }

  float corners(int room, vec3 normal) {
    vec3 gap = vPlace - uRoomMin[room] + abs(normal);
    vec3 shade = mix(vec3(0.62, 0.5, 0.62), vec3(1.0), smoothstep(0.0, 0.5, gap));
    return shade.x * shade.y * shade.z;
  }
`;

const FRAGMENT_LIGHT = /* glsl */ `
  #include <aomap_fragment>
  totalEmissiveRadiance += diffuseColor.rgb * vGlow;
  float spot = 1.0 - smoothstep(0.55, 1.0, length((vPlace - uSpot.xyz) / uSpotSize));
  totalEmissiveRadiance += (diffuseColor.rgb * 1.6 + 0.16) * vec3(1.0, 0.8, 0.45) * spot * uSpot.w;
  vec3 upright = normalize(vFacing) * (gl_FrontFacing ? 1.0 : -1.0);
  int room = roomAt(vPlace + upright * 0.03);
  if (room >= 0) {
    float shade = corners(room, upright);
    reflectedLight.indirectDiffuse *= 0.5 * shade;
    totalEmissiveRadiance += diffuseColor.rgb * roomLight(room, upright) * shade;
  }
`;

/** The desk runs out to the colour of the page, so the canvas has no edge. */
const FRAGMENT_FADE = /* glsl */ `
  #include <colorspace_fragment>
  vec2 edge = abs(gl_FragCoord.xy / uViewport * 2.0 - 1.0);
  edge = 1.0 - smoothstep(0.35, 0.98, edge);
  gl_FragColor.rgb = mix(uPage, gl_FragColor.rgb, edge.x * edge.y);
`;

export function createMaterials(layout: Layout) {
  const rooms = ROOMS.map((kind) => layout.rooms[kind]);
  const uniforms = {
    uRoomMin: { value: rooms.map(({ x, y }) => new Vector3(x, y - 0.01, 0)) },
    uRoomMax: {
      value: rooms.map(({ x, y, width }) => new Vector3(x + width, y + STOREY - SLAB, DEPTH)),
    },
    uRoomLight: { value: rooms.map(() => new Color()) },
    uCircuit: { value: Array.from({ length: CIRCUITS }, () => 1) },
    uViewport: { value: new Vector2(1, 1) },
    // Compared with the finished pixel, so it must not be converted to linear light.
    uPage: { value: new Vector3(...[16, 8, 0].map((shift) => ((PAGE >> shift) & 255) / 255)) },
    /** A lamp held over whatever was just earned: where, and how strong. */
    uSpot: { value: new Vector4() },
    uSpotSize: { value: new Vector3(1, 1, 1) },
    uTime: { value: 0 },
    uRain: { value: 0 },
  };

  const lit = (fade: boolean) => {
    const material = new MeshLambertMaterial({ vertexColors: true });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${VERTEX_HEAD}`)
        .replace('#include <project_vertex>', `#include <project_vertex>\n${VERTEX_BODY}`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${FRAGMENT_HEAD}`)
        .replace('#include <aomap_fragment>', FRAGMENT_LIGHT);
      if (fade) {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <colorspace_fragment>',
          FRAGMENT_FADE,
        );
      }
    };
    material.customProgramCacheKey = () => `world-${fade}`;
    return material;
  };

  const solid = lit(false);
  const desk = lit(true);
  const sheet = lit(false);
  sheet.side = DoubleSide;

  const halo = new ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uCircuit[${CIRCUITS}];
      attribute vec4 corner;
      attribute vec3 color;
      varying vec2 vCorner;
      varying vec3 vColour;
      void main() {
        vCorner = corner.xy;
        vColour = color * uCircuit[int(corner.w + 0.5)];
        vec4 centre = modelViewMatrix * vec4(position, 1.0);
        centre.xy += corner.xy * corner.z;
        gl_Position = projectionMatrix * centre;
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vCorner;
      varying vec3 vColour;
      void main() {
        float glow = max(0.0, 1.0 - length(vCorner));
        gl_FragColor = vec4(vColour * glow * glow, 1.0);
        #include <colorspace_fragment>
      }`,
  });

  // `fall` holds the top and bottom of a drop's path, its phase, and its place in the queue to fall.
  const rain = new ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uRain;
      attribute vec4 fall;
      varying float vAlpha;
      void main() {
        float along = fract(fall.z + uTime * 0.9);
        vec3 place = position;
        place.y += mix(fall.x, fall.y, along);
        vAlpha = step(fall.w, uRain) * smoothstep(0.0, 0.1, along);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(place, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      void main() {
        if (vAlpha <= 0.0) discard;
        gl_FragColor = vec4(0.66, 0.82, 0.8, 0.5 * vAlpha);
      }`,
  });

  const contact = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: MultiplyBlending,
    premultipliedAlpha: true,
    vertexShader: /* glsl */ `
      varying vec2 vCorner;
      void main() {
        vCorner = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vCorner;
      void main() {
        float shade = 1.0 - 0.6 * smoothstep(1.0, 0.25, length(vCorner));
        gl_FragColor = vec4(vec3(shade), 1.0);
      }`,
  });

  const all: Material[] = [solid, desk, sheet, halo, rain, contact];
  return {
    uniforms,
    solid,
    desk,
    sheet,
    halo,
    rain,
    contact,
    dispose: () => all.forEach((m) => m.dispose()),
  };
}
