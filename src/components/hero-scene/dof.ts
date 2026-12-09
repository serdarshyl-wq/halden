import type { PerspectiveCamera, Scene, WebGLRenderer } from "three";
import { BokehPass } from "three/addons/postprocessing/BokehPass.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { MOVEMENT } from "@/config/movement";

// Depth of field for the macro shots: the scene drawn into a target, blurred
// by its depth around `focus`, then tone-mapped to the canvas (OutputPass
// takes the renderer's tone curve). Made on first use.
export function createDof(
  gl: WebGLRenderer,
  scene: Scene,
  camera: PerspectiveCamera,
) {
  const composer = new EffectComposer(gl);
  const bokeh = new BokehPass(scene, camera, {
    focus: 1,
    aperture: 0,
    maxblur: MOVEMENT.dof.max,
  });
  // Keeps the canvas transparent where nothing is drawn: the page shows.
  bokeh.materialBokeh.fragmentShader =
    bokeh.materialBokeh.fragmentShader.replace("gl_FragColor.a = 1.0;", "");
  const uniforms = bokeh.uniforms as Record<string, { value: number }>;
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(bokeh);
  composer.addPass(new OutputPass());

  return {
    render(focus: number, aperture: number) {
      uniforms.focus.value = focus;
      uniforms.aperture.value = aperture;
      composer.render();
    },
    setSize(width: number, height: number, dpr: number) {
      composer.setPixelRatio(dpr);
      composer.setSize(width, height);
    },
    dispose() {
      bokeh.dispose();
      composer.dispose();
    },
  };
}
