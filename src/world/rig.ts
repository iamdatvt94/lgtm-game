import { Bone, Matrix4, Skeleton, SkinnedMesh, type Material, type Object3D } from 'three';
import { Kit } from './kit';

/**
 * Everything that moves, as one skinned mesh: each moving part is a bone, posed like any other
 * Object3D, and the whole cast costs one draw call.
 */
export class Rig {
  private readonly kit = new Kit();
  private readonly bones: Bone[] = [];

  /** Draws a moving part around its own pivot. */
  part(parent: Object3D | null, draw: (kit: Kit) => void): Bone {
    const bone = new Bone();
    parent?.add(bone);
    this.kit.bone = this.bones.push(bone) - 1;
    draw(this.kit);
    return bone;
  }

  build(material: Material): SkinnedMesh {
    const mesh = new SkinnedMesh(this.kit.geometry(), material);
    for (const bone of this.bones) if (!bone.parent) mesh.add(bone);
    // Parts are drawn around their pivots, so there is no bind pose to undo.
    mesh.bind(new Skeleton(this.bones, this.bones.map(() => new Matrix4())), new Matrix4()); // prettier-ignore
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    return mesh;
  }
}
