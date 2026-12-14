import type { Camera, Mesh, Object3D, Scene, WebGLRenderer } from "three";
import { TOUCH } from "@/config/hero";
import { nextFrame } from "@/lib/turns";

// Compiles `root`'s materials, lit as `scene` lights them. A phone's GPU
// compiles a shader on the thread that also draws the page, once it is
// first used, so together they hold the intro's animations still: on touch
// each new program is compiled and used (checked) in a frame of its own.
// `step` gets the share done.
export async function compileInTurns(
  gl: WebGLRenderer,
  root: Object3D,
  camera: Camera,
  scene: Scene,
  step?: (done: number) => void,
) {
  if (!TOUCH) {
    await gl.compileAsync(root, camera, scene);
    return;
  }
  const objects: Object3D[] = [];
  root.traverse((object) => {
    if ((object as Mesh).material) objects.push(object);
  });
  const programs = gl.info.programs!;
  for (const [i, object] of objects.entries()) {
    const from = programs.length;
    gl.compile(object, camera, scene);
    if (programs.length === from) continue;
    await nextFrame();
    for (const program of programs.slice(from)) program.getUniforms();
    step?.((i + 1) / objects.length);
  }
}
