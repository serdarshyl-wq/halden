import {
  Group,
  type Mesh,
  type MeshPhysicalMaterial,
  type Object3D,
  type PerspectiveCamera,
  Plane,
  type Scene,
  Vector3,
  type WebGLRenderer,
} from "three";

type Point = [number, number];

const a = new Vector3();
const b = new Vector3();
const side = new Vector3();

// The plane through the camera and the canvas line from `from` to `to`
// (px), kept on the side of `keep`: whatever turns, it stays that line on
// screen.
function through(
  plane: Plane,
  camera: PerspectiveCamera,
  [from, to, keep]: [Point, Point, Point],
  width: number,
  height: number,
) {
  const unproject = ([x, y]: Point, v: Vector3) =>
    v.set((x / width) * 2 - 1, 1 - (y / height) * 2, 0.5).unproject(camera);
  plane.setFromCoplanarPoints(
    camera.position,
    unproject(from, a),
    unproject(to, b),
  );
  if (plane.distanceToPoint(unproject(keep, side)) < 0) plane.negate();
}

// The watch in three finishes at once, side by side in vertical strips
// (left to right, `finishes` as the finish's t): copies of its parts
// sharing their geometry and textures, each with its finish's materials,
// copied (`light` lights each as its finish), clipped by planes through
// the camera. Above the lines' tip the
// strips; under it the last strip's finish, whole.
export function createStrips(
  watch: Object3D,
  parts: Object3D[],
  finish: { set(t: number): void },
  finishes: readonly number[],
  shown: number,
  light: (copy: MeshPhysicalMaterial, t: number) => void,
  gl: WebGLRenderer,
  camera: PerspectiveCamera,
  scene: Scene,
) {
  const left = new Plane();
  const right = new Plane();
  const between = [new Plane(), new Plane()];
  const above = new Plane();
  const below = new Plane();
  // Each strip's planes; the last keeps their union.
  const cuts: [Plane[], boolean][] = [
    [[left, above], false],
    [[...between, above], false],
    [[right, below], true],
  ];

  const copies = finishes.map((t, i) => {
    finish.set(t);
    const [planes, union] = cuts[i];
    const root = new Group();
    root.visible = false;
    for (const part of parts) root.add(part.clone());
    const from: Object3D[] = [];
    const to: Object3D[] = [];
    for (const part of parts) part.traverse((node) => from.push(node));
    for (const part of root.children) part.traverse((node) => to.push(node));
    const own = new Map<MeshPhysicalMaterial, MeshPhysicalMaterial>();
    for (const node of to) {
      const mesh = node as Mesh;
      if (!mesh.isMesh) continue;
      const material = mesh.material as MeshPhysicalMaterial;
      let copy = own.get(material);
      if (!copy) {
        copy = material.clone();
        light(copy, t);
        copy.clippingPlanes = planes;
        copy.clipIntersection = union;
        own.set(material, copy);
      }
      mesh.material = copy;
    }
    watch.parent!.add(root);
    return { root, nodes: from.map((node, k) => [node, to[k]]), own };
  });
  finish.set(shown);

  gl.localClippingEnabled = true;
  for (const { root } of copies) gl.compileAsync(root, camera, scene);

  let on = false;
  return {
    // The copies in the watch's place, or the watch.
    show(strips: boolean) {
      if (strips === on) return;
      on = strips;
      watch.visible = !on;
      for (const { root } of copies) root.visible = on;
    },
    // The strips' edges at x (canvas px) and the lines' tip at y, with the
    // camera as it stands; the copies posed and lit as the watch, their
    // coats as its.
    cut(
      camera: PerspectiveCamera,
      [x1, x2]: readonly [number, number],
      y: number,
      width: number,
      height: number,
    ) {
      const size = [width, height] as const;
      through(
        left,
        camera,
        [
          [x1, 0],
          [x1, height],
          [x1 - 1, height / 2],
        ],
        ...size,
      );
      through(
        right,
        camera,
        [
          [x2, 0],
          [x2, height],
          [x2 + 1, height / 2],
        ],
        ...size,
      );
      through(
        above,
        camera,
        [
          [0, y],
          [width, y],
          [width / 2, y - 1],
        ],
        ...size,
      );
      between[0].copy(left).negate();
      between[1].copy(right).negate();
      below.copy(above).negate();
      for (const { root, nodes, own } of copies) {
        root.position.copy(watch.position);
        root.quaternion.copy(watch.quaternion);
        root.scale.copy(watch.scale);
        for (const [node, copy] of nodes) {
          copy.position.copy(node.position);
          copy.quaternion.copy(node.quaternion);
          copy.scale.copy(node.scale);
          copy.visible = node.visible;
        }
        for (const [material, copy] of own) {
          copy.envMapIntensity = material.envMapIntensity;
          copy.envMapRotation.copy(material.envMapRotation);
          if (material.clearcoatNormalMap) {
            copy.clearcoatNormalScale.copy(material.clearcoatNormalScale);
          }
        }
      }
    },
    dispose() {
      this.show(false);
      for (const { root, own } of copies) {
        root.removeFromParent();
        for (const copy of own.values()) copy.dispose();
      }
    },
  };
}
