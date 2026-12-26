import { Color, DirectionalLight, HemisphereLight, type Scene } from 'three';
import { circuitIndex } from './circuits';
import type { Materials } from './materials';
import { mix } from './motion';
import { ROOMS, type Layout, type Look } from './plan';

const ROOM_COLOURS = {
  server: new Color(0x9fe8d2),
  archive: new Color(0xffdcb0),
  shipping: new Color(0xffe0b8),
  agents: new Color(0xffdfb4),
  lab: new Color(0xfff0d2),
  office: new Color(0xffc680),
} as const;
const ALARM = new Color(0xff2a30);

const NIGHT = { key: new Color(0xfff0dc), sky: new Color(0xa3c4c8), ground: new Color(0x3f5a54) };
const DAWN = { key: new Color(0xffd0a8), sky: new Color(0xf2c3cf), ground: new Color(0x8a6f78) };

/** The reviewer's own desk lamp, the night around it, and every switch in the building. */
export function createLights(scene: Scene, layout: Layout, { uniforms }: Materials) {
  const night = new HemisphereLight();
  const key = new DirectionalLight();
  const rim = new DirectionalLight(0x8fc3d6, 0.5);
  const middle = layout.width / 2;
  key.position.set(middle - 7, 14, 11);
  key.target.position.set(middle, 0, 0);
  rim.position.set(middle + 10, 6, -8);
  rim.target.position.set(middle, 0, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 1024);
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.03;
  key.shadow.radius = 2.5;
  Object.assign(key.shadow.camera, { left: -19, right: 19, top: 10, bottom: -9, near: 1, far: 45 });
  scene.add(night, key, key.target, rim, rim.target);

  return {
    set(look: Look): void {
      const { dawn } = look;
      key.color.lerpColors(NIGHT.key, DAWN.key, dawn);
      night.color.lerpColors(NIGHT.sky, DAWN.sky, dawn);
      night.groundColor.lerpColors(NIGHT.ground, DAWN.ground, dawn);
      key.intensity = mix(3, 3.6, dawn) * (0.65 + 0.35 * look.eyes);
      night.intensity = mix(1.35, 1.9, dawn);

      ROOMS.forEach((kind, index) => {
        const alarm = look.alarm[kind];
        uniforms.uRoomLight.value[index]!.lerpColors(
          ROOM_COLOURS[kind],
          ALARM,
          Math.min(1, alarm * 2),
        ).multiplyScalar(Math.max(look.power[kind] * 1.9, alarm * 1.7));
        uniforms.uCircuit.value[circuitIndex(kind)] = Math.max(look.power[kind], alarm * 0.4);
      });
      // Lit letters burn at full strength; the sign's amount says how many of them there are.
      uniforms.uCircuit.value[circuitIndex('sign')] = Math.min(1, look.sign * 3);
      uniforms.uCircuit.value[circuitIndex('eyes')] = look.eyes;
      uniforms.uCircuit.value[circuitIndex('beacon')] = 0.12 + look.beacon * 1.5;
      uniforms.uCircuit.value[circuitIndex('city')] = mix(1, 0.6, dawn);
      uniforms.uRain.value = look.rain;
    },
    dispose: () => key.dispose(),
  };
}
