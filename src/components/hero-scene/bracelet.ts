import {
  Group,
  MathUtils,
  MeshBasicMaterial,
  type Object3D,
  Quaternion,
  type Scene,
  Vector3,
  type WebGLRenderer,
} from "three";
import type { Text } from "troika-three-text";
import { BRACELET } from "@/config/bracelet";
import content from "@/content/bracelet.json";
import { boxInWatch } from "./bounds";
import { createShadow } from "./shadow";

const FONT = new URL("../../fonts/Chillax-Medium.woff", import.meta.url).href;
const WORDS = content.title.join(" ").toUpperCase().split(" ");
const { camera: eye, arrive } = BRACELET;

// The twelve side, case to clasp.
const CHAIN = [
  "bracelet_12_end",
  ...Array.from(
    { length: 27 },
    (_, i) => `bracelet_12_link_${String(i).padStart(2, "0")}`,
  ),
  "clasp_cover_a",
  "clasp_cover_b",
];

function find(root: Object3D, name: string) {
  const object = root.getObjectByName(name);
  if (!object) throw new Error(`Missing ${name}`);
  return object;
}

// A camera as the path keys hold it (watch frame): aim, direction from it,
// distance (mm), up, canvas offset, vertical field of view.
export type View = number[];
const AIM = 0;
const FROM = 3;
const DISTANCE = 6;
const UP = 7;
const FOV = 12;

// The bracelet laid flat, as the camera travels it: built in the flat pose
// (the caller's), measured from the model. Its contact shadow on the ground
// under it and the title's words on that ground.
export function createBracelet(
  gl: WebGLRenderer,
  scene: Scene,
  watch: Object3D,
  invalidate: () => void,
) {
  // Each part's own box along the chain: where it is, its top and width.
  const parts = CHAIN.map((name) => {
    const box = boxInWatch(watch, find(watch, `${name}_mesh`));
    return {
      z: (box.min.z + box.max.z) / 2,
      top: box.max.y,
      bottom: box.min.y,
      width: box.max.x - box.min.x,
    };
  }).sort((a, b) => b.z - a.z);
  const links = parts.slice(1, 28);
  const ground = Math.min(...links.map((link) => link.bottom)) - 0.02;
  const emblem = boxInWatch(watch, find(watch, "clasp_emblem_mesh"));
  const target = new Vector3(
    0,
    emblem.max.y,
    (emblem.min.z + emblem.max.z) / 2,
  );

  // A part's value at z, linear between the parts' centres.
  const along = (z: number, key: "top" | "width") => {
    let i = 0;
    while (i < parts.length - 2 && z < parts[i + 1].z) i++;
    const [a, b] = [parts[i], parts[i + 1]];
    const t = MathUtils.clamp((z - a.z) / (b.z - a.z), 0, 1);
    return a[key] + (b[key] - a[key]) * t;
  };
  // The top under the eye, smoothed over a link.
  const topAt = (z: number) =>
    [-2, -1, 0, 1, 2].reduce((sum, k) => sum + along(z + k, "top"), 0) / 5;

  const shadow = createShadow(gl, scene, watch, {
    ...BRACELET.shadow,
    gap: 0,
    offset: 0,
    color: "#0e0c0a",
    at: ground + 0.01,
  });

  // The words, once their font is read (troika, loaded with them).
  const words = new Group();
  words.visible = false;
  watch.add(words);
  const { size, stretch, at, lift, color } = BRACELET.words;
  import("troika-three-text").then(({ Text }) => {
    WORDS.forEach((word, i) => {
      const text = new Text();
      text.text = word;
      text.font = FONT;
      text.fontSize = size;
      text.letterSpacing = -0.02;
      text.anchorX = "center";
      text.anchorY = "middle";
      text.color = color;
      text.material = new MeshBasicMaterial({ toneMapped: false });
      // Flat on the ground, read from the camera: tops towards the clasp.
      text.rotation.x = -Math.PI / 2;
      text.scale.set(1, stretch, 1);
      text.position.set(0, ground + lift, at[i]);
      words.add(text);
      text.sync(invalidate);
    });
  });

  const roll = new Quaternion();
  const forward = new Vector3();
  const up = new Vector3();
  const point = new Vector3();

  // The camera on the bracelet `travel` (0–1) of the way, as a view.
  const onBracelet = (travel: number, out: View) => {
    const z = MathUtils.lerp(eye.from, eye.to, travel);
    const wave = Math.PI * 2 * eye.waves * travel;
    const pitch = MathUtils.degToRad(eye.pitch);
    forward.set(0, -Math.sin(pitch), -Math.cos(pitch));
    up.set(0, Math.cos(pitch), -Math.sin(pitch));
    roll.setFromAxisAngle(
      forward,
      MathUtils.degToRad(eye.roll) * Math.sin(wave + 1),
    );
    up.applyQuaternion(roll);
    point
      .set(eye.sway * Math.sin(wave), topAt(z) + eye.height, z)
      .addScaledVector(forward, eye.ahead);
    out.length = 13;
    point.toArray(out, AIM);
    forward.negate().toArray(out, FROM);
    out[DISTANCE] = eye.ahead;
    up.toArray(out, UP);
    out[10] = out[11] = 0;
    out[FOV] = eye.fov;
    return out;
  };

  // Over the clasp, looking down on the emblem.
  const pitch = MathUtils.degToRad(arrive.pitch);
  const atClasp: View = [
    ...target.toArray(),
    0,
    Math.sin(pitch),
    Math.cos(pitch),
    arrive.distance,
    ...new Vector3(0, Math.cos(pitch), -Math.sin(pitch)).toArray(),
    0,
    0,
    arrive.fov,
  ];
  const travelled: View = [];

  return {
    ground,
    onBracelet,
    // On the bracelet at the travel's end, then over the clasp by `t`.
    arriving(t: number, out: View) {
      onBracelet(1, travelled);
      for (let i = 0; i < 13; i++) {
        out[i] = MathUtils.lerp(travelled[i], atClasp[i], t);
      }
      return out;
    },
    // The bracelet's width (mm) at z.
    widthAt: (z: number) => along(z, "width"),
    shadow,
    words,
    dispose() {
      shadow.dispose();
      watch.remove(words);
      for (const text of words.children) (text as Text).dispose();
    },
  };
}
