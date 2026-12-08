import { Box3, type Mesh, type Object3D } from "three";

// An object's meshes as a box in the watch frame (mm, y along the dial's
// normal), as they stand now.
export function boxInWatch(watch: Object3D, object: Object3D) {
  watch.updateWorldMatrix(true, true);
  const toWatch = watch.matrixWorld.clone().invert();
  const box = new Box3();
  object.traverse((child) => {
    const mesh = child as Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry.computeBoundingBox();
    box.union(
      mesh.geometry
        .boundingBox!.clone()
        .applyMatrix4(toWatch.clone().multiply(mesh.matrixWorld)),
    );
  });
  return box;
}
