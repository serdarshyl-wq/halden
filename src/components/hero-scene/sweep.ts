import type { MeshPhysicalMaterial } from "three";

// A band of light passing over the watch: added to what its metals reflect,
// at a height of the view, the way a strip light passing over it would
// show. A surface facing up catches it a little early; a rough one spreads
// it, as dim. Nothing while its strength is 0.
export function createSweep(materials: MeshPhysicalMaterial[]) {
  const uniforms = {
    sweepAt: { value: 0 },
    sweepWidth: { value: 1 },
    sweepFacing: { value: 0 },
    sweepStrength: { value: 0 },
  };
  for (const material of materials) {
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.fragmentShader =
        "uniform float sweepAt, sweepWidth, sweepFacing, sweepStrength;\n" +
        shader.fragmentShader.replace(
          "#include <lights_fragment_maps>",
          `#include <lights_fragment_maps>
#if defined( RE_IndirectSpecular )
if ( sweepStrength > 0.0 ) {
  float spread = 1.0 + 2.0 * material.roughness;
  float facing = reflect( - geometryViewDir, geometryNormal ).y;
  float d = ( geometryPosition.y + sweepFacing * facing - sweepAt ) / ( sweepWidth * spread );
  radiance += sweepStrength / spread * exp( - d * d );
}
#endif`,
        );
    };
    material.needsUpdate = true;
  }

  return {
    // The band's middle at `at`, `width` high, catching surfaces facing
    // up `facing` early (view units), at `strength`.
    set(at: number, width: number, facing: number, strength: number) {
      uniforms.sweepAt.value = at;
      uniforms.sweepWidth.value = width;
      uniforms.sweepFacing.value = facing;
      uniforms.sweepStrength.value = strength;
    },
  };
}
