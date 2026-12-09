import {
  Box3,
  Color,
  DoubleSide,
  type Mesh,
  MeshBasicMaterial,
  Mesh as ThreeMesh,
  type Object3D,
  OrthographicCamera,
  PlaneGeometry,
  Quaternion,
  type Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  type WebGLRenderer,
  WebGLRenderTarget,
} from "three";

// The layer the outline is drawn from; the page camera never sees it.
const LAYER = 1;
// Gaussian, 9 taps (σ ≈ 2 texels), one direction per pass.
const BLUR = /* glsl */ `
uniform sampler2D map; uniform vec2 step; varying vec2 vUv;
void main() {
  float w[5] = float[5](0.2270, 0.1946, 0.1216, 0.0541, 0.0162);
  vec4 sum = texture2D(map, vUv) * w[0];
  for (int i = 1; i < 5; i++) {
    sum += texture2D(map, vUv + step * float(i)) * w[i];
    sum += texture2D(map, vUv - step * float(i)) * w[i];
  }
  gl_FragColor = sum;
}`;

type Options = {
  // Long side of the outline texture (px), blur passes, padding round the
  // watch (mm), distance past the crystal and towards six (mm); or, with
  // `at`, the plane's height (watch y, mm) instead.
  size: number;
  blur: number;
  pad: number;
  gap: number;
  offset: number;
  color: string;
  at?: number;
};

// A soft contact shadow under the watch as it lies on its dial: its outline
// along the dial's axis (y in the watch frame), drawn once small, blurred,
// and laid on a plane past the crystal (or at `at`, under the back). The
// watch keeps the pose it has now.
export function createShadow(
  gl: WebGLRenderer,
  scene: Scene,
  watch: Object3D,
  options: Options,
) {
  watch.updateWorldMatrix(true, true);
  const toWatch = watch.matrixWorld.clone().invert();
  const box = new Box3();
  const meshes: Mesh[] = [];
  watch.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    meshes.push(mesh);
    mesh.geometry.computeBoundingBox();
    box.union(
      mesh.geometry
        .boundingBox!.clone()
        .applyMatrix4(toWatch.clone().multiply(mesh.matrixWorld)),
    );
  });
  box.min.x -= options.pad;
  box.max.x += options.pad;
  box.min.z -= options.pad;
  box.max.z += options.pad;
  const width = box.max.x - box.min.x;
  const depth = box.max.z - box.min.z;

  // Looking down the dial's axis from past the crystal: right is +x (three
  // o'clock), up is −z (twelve).
  const scale = watch.matrixWorld.getMaxScaleOnAxis();
  const camera = new OrthographicCamera(
    box.min.x * scale,
    box.max.x * scale,
    -box.min.z * scale,
    -box.max.z * scale,
    0,
    (box.max.y - box.min.y + 2) * scale,
  );
  const quaternion = new Quaternion();
  watch.matrixWorld.decompose(new Vector3(), quaternion, new Vector3());
  camera.position.copy(watch.localToWorld(new Vector3(0, box.max.y + 1, 0)));
  camera.quaternion
    .copy(quaternion)
    .multiply(
      new Quaternion().setFromUnitVectors(
        new Vector3(0, 0, 1),
        new Vector3(0, 1, 0),
      ),
    );
  camera.updateMatrixWorld();
  camera.layers.set(LAYER);

  const size = new Vector2(
    Math.round((options.size * width) / Math.max(width, depth)),
    Math.round((options.size * depth) / Math.max(width, depth)),
  );
  const targets = [0, 1].map(
    () => new WebGLRenderTarget(size.x, size.y, { depthBuffer: false }),
  );

  // The outline, white on black.
  for (const mesh of meshes) mesh.layers.enable(LAYER);
  const white = new MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const clear = new Color();
  const alpha = gl.getClearAlpha();
  gl.getClearColor(clear);
  scene.overrideMaterial = white;
  gl.setRenderTarget(targets[0]);
  gl.setClearColor(0x000000, 1);
  gl.clear();
  gl.render(scene, camera);
  scene.overrideMaterial = null;
  for (const mesh of meshes) mesh.layers.disable(LAYER);
  white.dispose();

  // Blurred back and forth between the two targets.
  const blur = new ShaderMaterial({
    uniforms: { map: { value: null }, step: { value: new Vector2() } },
    vertexShader:
      "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: BLUR,
    depthTest: false,
    depthWrite: false,
  });
  const quad = new ThreeMesh(new PlaneGeometry(2, 2), blur);
  const screen = new OrthographicCamera();
  for (let i = 0; i < options.blur * 2; i++) {
    const [from, to] = i % 2 ? [targets[1], targets[0]] : targets;
    blur.uniforms.map.value = from.texture;
    blur.uniforms.step.value.set(
      i % 2 ? 0 : 1 / size.x,
      i % 2 ? 1 / size.y : 0,
    );
    gl.setRenderTarget(to);
    gl.render(quad, screen);
  }
  gl.setRenderTarget(null);
  gl.setClearColor(clear, alpha);
  targets[1].dispose();
  blur.dispose();
  quad.geometry.dispose();

  // On the plane past the crystal; v runs towards twelve, as in the outline.
  const material = new MeshBasicMaterial({
    color: options.color,
    alphaMap: targets[0].texture,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    toneMapped: false,
    side: DoubleSide,
  });
  const plane = new ThreeMesh(new PlaneGeometry(width, depth), material);
  plane.rotation.x = -Math.PI / 2;
  plane.position.set(
    (box.min.x + box.max.x) / 2,
    options.at ?? box.max.y + options.gap,
    (box.min.z + box.max.z) / 2 + options.offset,
  );
  plane.visible = false;
  watch.add(plane);

  return {
    set(opacity: number) {
      material.opacity = opacity;
      plane.visible = opacity > 0;
    },
    dispose() {
      watch.remove(plane);
      plane.geometry.dispose();
      material.dispose();
      targets[0].dispose();
    },
  };
}
