import { ShaderChunk } from "three";

// Fog fades a surface out, colour and alpha alike (the canvas is
// premultiplied), so the page itself shows through: no fog colour to match
// through the tone curve. Must run before the first shader compiles.
ShaderChunk.fog_fragment = ShaderChunk.fog_fragment.replace(
  "gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );",
  "gl_FragColor *= 1.0 - fogFactor;",
);
