import type { Object3D } from 'three';
import { beaconPlace, VAN } from './build/outside';
import {
  buildBug,
  buildReviewer,
  buildRobot,
  type Bug,
  type Reviewer,
  type Robot,
} from './build/people';
import { OFFICE_DESK_Z } from './build/rooms';
import * as props from './build/props';
import type { Pieces } from './particles';
import { DEPTH, STOREY, type Layout, type Look } from './plan';
import type { Rig } from './rig';

/** Everything that can move. Acts pose these; `rest` puts them all back. */
export interface Cast {
  robots: readonly Robot[];
  reviewer: Reviewer;
  bug: Bug;
  /** Comes down over a bug. */
  jar: Object3D;
  parcel: Object3D;
  van: Object3D;
  pet: Object3D;
  beacon: Object3D;
  sun: Object3D;
  moon: Object3D;
  /** Planted out front when the money runs out. */
  notice: Object3D;
}

export function buildCast(rig: Rig, layout: Layout): Cast {
  return {
    robots: layout.robots.map((plan) => buildRobot(rig, plan)),
    reviewer: buildReviewer(rig, layout),
    bug: buildBug(rig),
    jar: rig.part(null, props.drawBigJar),
    parcel: rig.part(null, props.drawParcel),
    van: rig.part(null, props.drawVan),
    pet: rig.part(null, (kit) => props.drawPet(kit, layout.pet)),
    beacon: rig.part(null, props.drawBeacon),
    sun: rig.part(null, props.drawSun),
    moon: rig.part(null, props.drawMoon),
    notice: rig.part(null, props.drawNotice),
  };
}

export function show(part: Object3D, visible = true): void {
  part.scale.setScalar(visible ? 1 : 0);
}

/** Where a robot stands when nothing is happening. */
export function robotHome(layout: Layout, { room, x, z }: Robot['plan']) {
  return [layout.rooms[room].x + x, layout.rooms[room].y, z] as const;
}

export const towerIsLeft = ({ storeys }: Layout) => storeys[2]!.x === storeys[1]!.x;

export const wave = (time: number, period: number, offset = 0) =>
  Math.sin((time / period + offset) * Math.PI * 2);

/** Mostly 0, with a slow gesture to 1 and back once per period. */
function occasionally(time: number, period: number, offset: number): number {
  const phase = (time / period + offset) % 1;
  return phase > 0.8 ? Math.sin(((phase - 0.8) / 0.2) * Math.PI) : 0;
}

/** The resting picture plus idle life. Time 0 is the still that reduced motion shows. */
export function rest(cast: Cast, layout: Layout, look: Look, time: number): void {
  const { rooms, width } = layout;
  const asleep = look.eyes === 0;

  cast.robots.forEach(({ plan, root, head, left, right }, index) => {
    const offset = index * 0.37;
    root.position.set(...robotHome(layout, plan));
    root.rotation.set(0, plan.turn, 0);
    head.position.y = 0.57 + (asleep ? 0 : 0.008 * wave(time, 2.6, offset));
    head.rotation.set(
      asleep ? 0.45 : 0,
      asleep ? 0 : 0.5 * occasionally(time, 9 + index, offset),
      0,
    );
    const typing = plan.desk && !asleep ? 1 - look.dawn : 0;
    const busy = typing === 1 && occasionally(time, 4.1 + index * 0.4, offset) > 0;
    const tap = busy ? 0.12 * wave(time, 0.4) : 0;
    const reach = -0.12 - 0.93 * typing;
    // At dawn everyone clocks off with their arms in the air.
    const cheer = 0.12 + look.dawn * (2.4 - 0.12 * wave(time, 1.6, offset));
    left.rotation.set(reach + tap, 0, -cheer);
    right.rotation.set(reach - tap, 0, cheer);
  });

  const { body, head, arm } = cast.reviewer;
  body.position.set(
    rooms.office.x + rooms.office.width / 2 - 0.78,
    rooms.office.y,
    OFFICE_DESK_Z + 0.05,
  );
  body.rotation.set(0, -0.32, 0);
  head.rotation.set(0, -0.25 + 0.2 * occasionally(time, 11, 0.4), asleep ? -0.5 : -0.16);
  arm.rotation.set(0, 0, 0.05 * occasionally(time, 4.3, 0.1) - 0.1);

  for (const prop of [cast.bug.root, cast.jar, cast.parcel]) {
    show(prop, false);
    prop.rotation.set(0, 0, 0);
  }
  show(cast.van);
  cast.van.position.set(width + VAN.x, 0, VAN.z);
  cast.van.rotation.set(0, 0, 0);

  // The cat sleeps in the archive; the vacuum patrols the agents' rug.
  if (layout.pet === 'cat') {
    cast.pet.position.set(rooms.archive.x + rooms.archive.width - 0.45, rooms.archive.y, 0.95);
    cast.pet.rotation.set(0, 0.6 + 0.15 * occasionally(time, 13, 0.2), 0);
  } else {
    const path = asleep ? 0 : time * 0.12;
    cast.pet.position.set(rooms.agents.x + 3.2 + 0.9 * Math.sin(path), rooms.agents.y + 0.03, 2.1);
    cast.pet.rotation.set(0, (Math.PI / 2) * Math.max(-1, Math.min(1, Math.cos(path) * 6)), 0);
  }

  cast.beacon.position.set(...beaconPlace(layout));

  const sky = towerIsLeft(layout) ? width + 1.3 : 0.4;
  cast.moon.position.set(sky, 5.6 - 9 * look.dawn, -1.02);
  cast.sun.position.set(sky, 5.7 - 9.6 * (1 - look.dawn), -0.98);

  show(cast.notice, asleep);
  cast.notice.position.set(width + 2, 0, DEPTH + 0.95);
  cast.notice.rotation.set(0, 0.15, -0.06);
}

/** Puts a contact shadow under everybody, at the floor they are on however high they jump. */
export function groundCast(contacts: Pieces, { robots, van, pet, bug }: Cast): void {
  contacts.clear();
  const under = ({ position, scale }: Object3D, size: number) => {
    const floor = Math.max(0, Math.floor((position.y + 0.05) / STOREY)) * STOREY;
    contacts.add(position.x, floor + 0.022, position.z, size * scale.x);
  };
  for (const { root } of robots) under(root, 0.42);
  under(pet, 0.32);
  under(bug.root, 0.45);
  under(van, 1.5);
}
