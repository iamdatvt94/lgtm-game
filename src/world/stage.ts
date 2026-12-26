import {
  Color,
  Mesh,
  NeutralToneMapping,
  OrthographicCamera,
  PCFShadowMap,
  Scene,
  WebGLRenderer,
  type BufferGeometry,
} from 'three';
import { actFor, type Act, type Set as ActSet } from './acts';
import { Blend } from './blend';
import { roofName } from './build/lettering';
import { drawCondition, drawMark, markPlace } from './build/marks';
import { drawDesk, drawOutside, DESK_Y } from './build/outside';
import { drawRooms } from './build/rooms';
import { drawShell } from './build/shell';
import { buildCast, groundCast, rest } from './cast';
import { frame, VIEWS, viewFor } from './framing';
import { Kit } from './kit';
import { createLights } from './lights';
import { createMaterials } from './materials';
import { ease, span } from './motion';
import { createContacts, createCotton, createRain, createSheets } from './particles';
import { PAGE } from './palette';
import {
  mixLook,
  planHistory,
  planLayout,
  planLook,
  type History,
  type Look,
  type Mark,
} from './plan';
import { Rig } from './rig';
import { after, clean, same } from './state';
import type { WorldEvent, WorldState } from './types';
import { drawConfetti, drawCotton } from './weather';

const MAX_PIXEL_RATIO = 1.5;
/** Seconds an act takes to pick up from whatever it interrupts. */
const PICK_UP = 0.15;

export type Stage = ReturnType<typeof createStage>;

/** The scene without a clock: it draws the moment it is asked for. `createWorld` supplies time. */
export function createStage(
  canvas: HTMLCanvasElement,
  initial: WorldState,
  reducedMotion: boolean,
) {
  const renderer = new WebGLRenderer({ canvas, antialias: true });
  try {
    return direct(renderer, canvas, initial, reducedMotion);
  } catch (error) {
    // The renderer listens to the canvas, which outlives it.
    renderer.dispose();
    throw error;
  }
}

function direct(
  renderer: WebGLRenderer,
  canvas: HTMLCanvasElement,
  initial: WorldState,
  reducedMotion: boolean,
) {
  // A world that used this canvas before leaves blending switched on; Three.js assumes it is off.
  renderer.resetState();
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;

  let state = clean(initial);
  let layout = planLayout(state.seed);
  let set = build();
  let size = { width: 0, height: 0 };
  let cut = false;
  let disposed = false;
  let act: { event: Act; start: number; before: Look } | null = null;

  /** Everything the seed decides. Only a different company needs a new one. */
  function build() {
    const scene = new Scene();
    scene.background = new Color(PAGE);
    const camera = new OrthographicCamera();
    const materials = createMaterials(layout);
    const lights = createLights(scene, layout, materials);

    // Only the outside throws shadows from the desk lamp. It never changes, so they are baked once.
    const outer = new Kit();
    drawShell(outer, layout);
    drawOutside(outer, layout);
    drawDesk(outer, layout);
    const outside = new Mesh(outer.geometry(), materials.solid);
    outside.castShadow = true;
    renderer.shadowMap.needsUpdate = true;
    const inner = new Kit(VIEWS);
    drawRooms(inner, layout);
    const inside = new Mesh(inner.geometry(), materials.solid);
    const halos = new Mesh(outer.haloGeometry(inner), materials.halo);

    const desk = new Mesh(deskGeometry(), materials.desk);
    desk.position.set(layout.width / 2, DESK_Y, 0);

    const rig = new Rig();
    const cast = buildCast(rig, layout);
    const actors = rig.build(materials.solid);

    const empty = () => new Mesh(new Kit().geometry(), materials.solid);
    const condition = empty();
    const conditionHalos = new Mesh(new Kit().haloGeometry(), materials.halo);
    const newest = empty();
    const newestHalos = new Mesh(new Kit().haloGeometry(), materials.halo);

    const cotton = createCotton(materials.solid);
    const sheets = createSheets(materials.sheet);
    const contacts = createContacts(materials.contact);
    const rain = createRain(layout, materials.rain);

    for (const mesh of [desk, outside, inside, condition, newest]) mesh.receiveShadow = true;
    // The camera always sees the whole company, so culling would only cost time.
    const meshes = [desk, outside, inside, condition, newest, contacts.mesh, actors, cotton.mesh, sheets.mesh, rain, halos, conditionHalos, newestHalos]; // prettier-ignore
    for (const mesh of meshes) mesh.frustumCulled = false;
    scene.add(...meshes);
    newest.add(newestHalos);

    return {
      scene, camera, materials, lights, cast, condition, conditionHalos, newest, newestHalos, contacts, cotton, sheets, rain,
      blend: new Blend([...rig.bones, newest]),
      drawn: null as Look | null,
      mark: null as Mark | null,
      ...facts(),
      shine: (([x, y, z], size, strength) => {
        materials.uniforms.uSpot.value.set(x, y, z, strength);
        materials.uniforms.uSpotSize.value.set(...size);
      }) satisfies ActSet['shine'],
      dispose() {
        for (const mesh of meshes) mesh.geometry.dispose();
        for (const pieces of [cotton, sheets, contacts]) pieces.mesh.dispose();
        actors.skeleton.dispose();
        lights.dispose();
        materials.dispose();
      },
    }; // prettier-ignore
  }

  function facts(): { history: History; look: Look } {
    return { history: planHistory(state.decisions), look: planLook(state, layout) };
  }

  /** Redraws everything the decisions and the health decide. */
  function furnish(): void {
    Object.assign(set, facts());
    const { history, look } = set;
    const latest = state.decisions.at(-1)?.id;
    set.mark = history.marks.find(({ id, kind }) => id === latest && kind !== 'repair') ?? null;

    const kit = new Kit(VIEWS);
    const name = roofName(state.name ?? layout.name);
    drawCondition(kit, { ...layout, name }, look, history);
    for (const mark of history.marks) {
      if (mark !== set.mark) kit.at(...markPlace(layout, mark), () => drawMark(kit, layout, mark));
    }
    // The newest mark is its own mesh, so an act can make it grow.
    const own = new Kit(VIEWS);
    if (set.mark) {
      drawMark(own, layout, set.mark);
      set.newest.position.set(...markPlace(layout, set.mark));
    }
    replace(set.condition, kit.geometry());
    replace(set.newest, own.geometry());
    replace(set.conditionHalos, kit.haloGeometry());
    replace(set.newestHalos, own.haloGeometry());
    set.newest.visible = set.mark !== null;
  }

  function resize(): void {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (width === 0 || height === 0) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO));
    renderer.setSize(width, height, false);
    renderer.getDrawingBufferSize(set.materials.uniforms.uViewport.value);
    if (width === size.width && height === size.height) return;
    size = { width, height };
    cut = true;
  }

  /**
   * Waits for the first drawing after a change of size, so a decision and the larger canvas that
   * shows it may arrive in either order. The view never changes otherwise, let alone during an act.
   */
  function aim(): void {
    const latest = state.decisions.at(-1)?.outcome;
    frame(set.camera, layout, viewFor(size.width, size.height, latest), size.width / size.height);
    cut = false;
  }

  function show(next: WorldState): void {
    const moved = next.seed !== state.seed;
    state = next;
    act = null;
    if (moved) {
      set.dispose();
      layout = planLayout(state.seed);
      set = build();
      renderer.getDrawingBufferSize(set.materials.uniforms.uViewport.value);
      cut = true;
    }
    furnish();
  }

  furnish();
  resize();

  return {
    renderer,
    resize,

    /** Compiles the shaders without blocking the page, as the first drawing would. */
    async prepare(): Promise<void> {
      // Without this extension there is nothing to wait for, and Three.js would log a warning.
      if (!renderer.getContext().getExtension('KHR_parallel_shader_compile')) return;
      // A new seed throws away the shaders being waited for, and brings its own.
      let compiled;
      while (compiled !== set && !disposed) {
        compiled = set;
        await renderer.compileAsync(compiled.scene, compiled.camera);
      }
    },

    /** Whether anything changed. */
    setState(facts: WorldState): boolean {
      const next = clean(facts);
      if (same(state, next)) return false;
      show(next);
      return true;
    },

    apply(event: WorldEvent, now: number): void {
      const known = actFor(event);
      if (!known) return;
      const before = set.look;
      const mark = set.mark?.id;
      const next = after(state, event);
      if (next !== state) show(next);
      // A mark that was not there yet has nothing to pick up from.
      if (set.mark?.id !== mark) set.newest.scale.setScalar(0);
      if (set.drawn) set.blend.hold(set.drawn);
      set.cotton.hold();
      set.sheets.hold();
      act = reducedMotion ? null : { event: known, start: now, before };
    },

    /** Draws the picture at a moment, in seconds. Says whether an act is still running. */
    draw(now: number): boolean {
      if (cut) aim();
      const time = act ? now - act.start : 0;
      if (act && time >= act.event.length) act = null;

      const { cast, cotton, sheets, newest, mark, history, materials } = set;
      const change = act ? ease(span(time, ...act.event.change)) : 1;
      let look = mixLook(act?.before ?? set.look, set.look, change);
      const picked = act ? ease(span(time, 0, PICK_UP)) : 1;
      const idle = reducedMotion ? 0 : now;
      cotton.clear();
      sheets.clear();
      newest.scale.setScalar(1);
      materials.uniforms.uSpot.value.w = 0;
      rest(cast, layout, look, idle);
      drawCotton(cotton, layout, set.blend.look(look, picked), history, idle);
      cotton.loosen();
      sheets.loosen();
      drawConfetti(sheets, layout, act ? 0 : look.dawn);
      act?.event.play(time, { cast, layout, history, look, cotton, sheets, shine: set.shine, newest: mark && { mark, mesh: newest } }); // prettier-ignore

      if (act) {
        look = set.blend.look(look, picked);
        set.blend.move(picked);
        cotton.fade(1 - picked);
        sheets.fade(1 - picked);
      }
      set.drawn = look;

      groundCast(set.contacts, cast);
      set.lights.set(look);
      materials.uniforms.uTime.value = idle;
      set.rain.visible = look.rain > 0;
      renderer.render(set.scene, set.camera);
      return act !== null;
    },

    dispose(): void {
      disposed = true;
      set.dispose();
      renderer.dispose();
    },
  };
}

function deskGeometry(): BufferGeometry {
  const kit = new Kit();
  // Far enough to leave the frame in every direction, even in a strip forty times as wide as tall.
  kit.poly([[-250, 0, 60], [250, 0, 60], [250, 0, -60], [-250, 0, -60]], 0x2f5349);
  return kit.geometry();
} // prettier-ignore

function replace(mesh: Mesh, geometry: BufferGeometry): void {
  mesh.geometry.dispose();
  mesh.geometry = geometry;
}
