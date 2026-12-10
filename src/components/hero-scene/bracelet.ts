import {
  type Camera,
  Group,
  MathUtils,
  Matrix4,
  type Mesh,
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
import { linkAt, type Stop } from "@/lib/bracelet-plan";
import settings from "../../../public/models/road_settings.json";
import { boxInWatch } from "./bounds";
import { createShadow } from "./shadow";

const FONT = new URL("../../fonts/Chillax-Medium.woff", import.meta.url).href;
const WORDS = content.title.join(" ").toUpperCase().split(" ");
const { camera: eye, arrive, words: lay } = BRACELET;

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

const X_AXIS = new Vector3(1, 0, 0);
const basis = new Matrix4();
const side = new Vector3();
const turns = [new Quaternion(), new Quaternion()];
const axis = new Vector3();
const up = new Vector3();

// Between two views by `t`: the camera's turn the short way round, its
// distance by ratio, the rest linear.
export function blendViews(a: View, b: View, t: number, out: View) {
  [a, b].forEach((view, i) => {
    axis.fromArray(view, FROM).normalize();
    up.fromArray(view, UP);
    side.crossVectors(up, axis).normalize();
    up.crossVectors(axis, side);
    turns[i].setFromRotationMatrix(basis.makeBasis(side, up, axis));
  });
  const distance = a[DISTANCE] * (b[DISTANCE] / a[DISTANCE]) ** t;
  for (let i = 0; i < 13; i++) out[i] = MathUtils.lerp(a[i], b[i], t);
  turns[0].slerp(turns[1], t);
  axis.set(0, 0, 1).applyQuaternion(turns[0]).toArray(out, FROM);
  up.set(0, 1, 0).applyQuaternion(turns[0]).toArray(out, UP);
  out[DISTANCE] = distance;
  return out;
}

// Along a bracelet, case to clasp: its parts (centre z, top, width), its
// links' z by number, the emblem's top.
type Part = { z: number; top: number; width: number };
type Track = { parts: Part[]; links: number[]; emblem: Vector3 };

// The long bracelet, as its settings give it (export notes 20).
const LONG: Track = {
  parts: [
    {
      z: settings.start[2],
      top: settings.start[1],
      width: settings.width.start_mm,
    },
    ...settings.links.map((link) => ({
      z: link.center[2],
      top: link.top_y_mm,
      width: link.width_mm,
    })),
    {
      z: settings.clasp.center[2],
      top: settings.clasp.top_y_mm,
      width: settings.width.end_mm,
    },
  ],
  links: settings.links.map((link) => link.center[2]),
  emblem: new Vector3(
    0,
    settings.clasp.emblem.top_y_mm,
    settings.clasp.emblem.center[2],
  ),
};

// The bracelet laid flat, as the camera travels it: built in the flat pose
// (the caller's), measured from the model. Its twelve side gives way to the
// long bracelet, once that is in (useRoad) and while it lies flat. Each
// has its contact shadow on the ground under it; the title's words lie on
// that ground.
export function createBracelet(
  gl: WebGLRenderer,
  scene: Scene,
  watch: Object3D,
  invalidate: () => void,
) {
  // Each part's own box along the chain.
  const boxes = CHAIN.map((name) =>
    boxInWatch(watch, find(watch, `${name}_mesh`)),
  ).sort((a, b) => b.max.z + b.min.z - (a.max.z + a.min.z));
  // Widths: the bracelet's, the centre links' neighbours giving theirs.
  const sizes = boxes.map((box) => box.max.x - box.min.x);
  const parts = boxes.map((box, i) => ({
    z: (box.min.z + box.max.z) / 2,
    top: box.max.y,
    width: Math.max(...sizes.slice(Math.max(i - 1, 0), i + 2)),
  }));
  const ground = Math.min(...boxes.slice(1, 28).map((b) => b.min.y)) - 0.02;
  const emblem = boxInWatch(watch, find(watch, "clasp_emblem_mesh"));
  const real: Track = {
    parts,
    links: parts.slice(1, 28).map((part) => part.z),
    emblem: new Vector3(0, emblem.max.y, (emblem.min.z + emblem.max.z) / 2),
  };
  // Where the real bracelet differs from the long one (it tapers faster):
  // its top corners past `swap` (z).
  const tail = boxes
    .filter((box) => box.max.z < BRACELET.fly.swap)
    .flatMap((box) =>
      [box.min.x, box.max.x].flatMap((x) =>
        [box.min.z, box.max.z].map((z) => new Vector3(x, box.max.y, z)),
      ),
    );
  const twelve = find(watch, "bracelet_12_end");
  let track = real;
  // The real clasp as it lies flat, in the watch frame: the camera keeps on
  // it as the bracelet closes.
  const claspNode = find(watch, "clasp_emblem_mesh");
  const claspAt = (out: Matrix4) => {
    claspNode.updateWorldMatrix(true, false);
    return out.copy(watch.matrixWorld).invert().multiply(claspNode.matrixWorld);
  };
  const claspRest = claspAt(new Matrix4()).invert();
  const claspMoved = new Matrix4();
  const held: View = [];
  const spin = new Quaternion();

  const shadowAt = () =>
    createShadow(gl, scene, watch, {
      ...BRACELET.shadow,
      gap: 0,
      offset: 0,
      color: "#0e0c0a",
      at: ground + 0.01,
    });
  const shadows = {
    real: shadowAt(),
    road: null as ReturnType<typeof shadowAt> | null,
  };
  const shadow = () => (track === LONG ? shadows.road! : shadows.real);

  // The z of link `n` (fractional) on the long bracelet; on the real one,
  // as far along. Past either end, at the first links' pitch.
  const linkZ = (n: number) => {
    const { links } = track;
    const i = ((n - 1) * (links.length - 1)) / (LONG.links.length - 1);
    const at = MathUtils.clamp(Math.floor(i), 0, links.length - 2);
    return links[at] + (links[at + 1] - links[at]) * (i - at);
  };

  // The words, once their font is read (troika, loaded with them).
  const words = new Group();
  words.visible = false;
  watch.add(words);
  // Left, right, left, right: each from the bracelet's edge outwards, the
  // edge as the camera on it sees it (its sight past the top's edge meets
  // the ground further out).
  const sideOf = (i: number) => (i % 2 ? 1 : -1);
  const place = () =>
    words.children.forEach((text, i) => {
      const z = linkZ(lay.links[i]);
      const top = along(z, "top");
      const seen = (eye.height + top - ground) / eye.height;
      const x = (along(z, "width") / 2) * seen + lay.gap;
      text.position.set(sideOf(i) * x, ground + lay.lift, z);
    });
  import("troika-three-text").then(({ Text }) => {
    for (const [i, word] of WORDS.entries()) {
      const text = new Text();
      text.text = word;
      text.font = FONT;
      text.fontSize = lay.size;
      text.letterSpacing = -0.02;
      text.anchorX = sideOf(i) > 0 ? "left" : "right";
      text.anchorY = "middle";
      text.color = lay.color;
      // Unfogged: read on the paper while the far bracelet melts into it.
      text.material = new MeshBasicMaterial({ toneMapped: false, fog: false });
      // Flat on the ground, read from the camera: tops towards the clasp.
      text.rotation.x = -Math.PI / 2;
      text.scale.set(1, lay.stretch, 1);
      words.add(text);
      text.sync(invalidate);
    }
    place();
  });

  // The long bracelet, in the watch frame; its links by z, to leave out
  // those behind the camera and past the fog.
  let road: { root: Object3D; links: [Object3D, number][] } | null = null;

  // A part's value at z, linear between the parts' centres.
  const along = (z: number, key: "top" | "width") => {
    const { parts } = track;
    let i = 0;
    while (i < parts.length - 2 && z < parts[i + 1].z) i++;
    const [a, b] = [parts[i], parts[i + 1]];
    const t = MathUtils.clamp((z - a.z) / (b.z - a.z), 0, 1);
    return a[key] + (b[key] - a[key]) * t;
  };
  // The top under the eye, smoothed over a link.
  const topAt = (z: number) =>
    [-2, -1, 0, 1, 2].reduce((sum, k) => sum + along(z + k, "top"), 0) / 5;

  const roll = new Quaternion();
  const forward = new Vector3();
  const up = new Vector3();
  const point = new Vector3();

  // The camera on the bracelet `travel` (0–1) of the way, as a view.
  const onBracelet = (travel: number, out: View) => {
    const z = linkZ(linkAt(travel));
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
    0,
    0,
    0,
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
    onBracelet,
    // From where the camera is on the bracelet (`travel`) over the clasp,
    // by `t`.
    arriving(t: number, travel: number, out: View) {
      onBracelet(travel, travelled);
      track.emblem.toArray(atClasp, AIM);
      for (let i = 0; i < 13; i++) {
        out[i] = MathUtils.lerp(travelled[i], atClasp[i], t);
      }
      return out;
    },
    // On the real clasp, aimed where the bracelet's pose has moved it: the
    // view the camera arrived with, turned `t` of the way to `side`, and
    // with the clasp, less as it does. The clasp turns about x (its joints'
    // axis), face down by the end; the turn is kept as an angle, so the
    // camera never goes the short way round past half a turn.
    onClasp(t: number, side: View, out: View) {
      real.emblem.toArray(atClasp, AIM);
      held.splice(0, 13, ...atClasp);
      claspAt(claspMoved).multiply(claspRest);
      point.fromArray(atClasp, AIM).applyMatrix4(claspMoved).toArray(held, AIM);
      held.slice(0, 3).forEach((value, i) => (side[i] = value));
      blendViews(held, side, t, out);
      const face = point.set(0, 1, 0).transformDirection(claspMoved).y;
      spin.setFromAxisAngle(
        X_AXIS,
        -Math.acos(MathUtils.clamp(face, -1, 1)) * (1 - t),
      );
      for (const at of [FROM, UP]) {
        point.fromArray(out, at).applyQuaternion(spin).toArray(out, at);
      }
      return out;
    },
    // The long bracelet, loaded: its materials made the watch's (`adopt`).
    useRoad(root: Object3D, adopt: (mesh: Mesh) => void) {
      root.scale.setScalar(1);
      root.visible = false;
      root.traverse((object) => {
        if ((object as Mesh).isMesh) adopt(object as Mesh);
      });
      watch.add(root);
      road = {
        root,
        links: settings.links.map((link) => [
          find(root, link.name),
          link.center[2],
        ]),
      };
    },
    // What stop's caption points at (watch frame), `lead` mm ahead of the
    // eye over its link: a centre link's top, the outer edge, an outer
    // link's pin at the side, the clasp's cover beside the emblem.
    anchor(stop: Stop, out: Vector3) {
      const { links, emblem } = track;
      const z = linkZ(stop.link) - BRACELET.stops.lead;
      // The nearest link of a kind (on the long bracelet, outer links are
      // odd, centre ones even).
      const nearest = (odd: boolean) => {
        let best = links[odd ? 0 : 1];
        links.forEach((at, i) => {
          if ((i % 2 === 0) === odd && Math.abs(at - z) < Math.abs(best - z)) {
            best = at;
          }
        });
        return best;
      };
      if (stop.anchor === "clasp") {
        return out.set(stop.side * 4, emblem.y - 0.08, emblem.z);
      }
      if (stop.anchor === "centre") {
        const at = nearest(false);
        return out.set(0, along(at, "top"), at);
      }
      const at =
        stop.anchor === "pin"
          ? nearest(true) + Math.abs(links[1] - links[0]) / 2
          : z;
      return out.set(
        (stop.side * along(at, "width")) / 2,
        along(at, "top") - (stop.anchor === "pin" ? 1.75 : 0.15),
        at,
      );
    },
    // Whether any of the real bracelet's tail is in the frame (`seen`, the
    // watch frame to the world).
    tailSeen(seen: Matrix4, camera: Camera) {
      return tail.some((corner) => {
        point.copy(corner).applyMatrix4(seen).project(camera);
        return (
          Math.abs(point.x) <= 1 &&
          Math.abs(point.y) <= 1 &&
          Math.abs(point.z) <= 1
        );
      });
    },
    // The words, each coming in as the eye (z) nears it, by `gate`.
    reveal(z: number, gate: number) {
      const { near, fade } = lay.reveal;
      words.visible = gate > 0;
      for (const word of words.children) {
        const ahead = z - word.position.z;
        const shown =
          gate * MathUtils.clamp((near + fade - ahead) / fade, 0, 1);
        (word as Text).fillOpacity = shown;
        word.visible = shown > 0;
      }
    },
    // The long bracelet in place of the twelve side, or not; its shadow
    // drawn the first time, as it lies.
    show(onRoad: boolean) {
      const next = road && onRoad ? LONG : real;
      if (next === track) return;
      shadow().set(0);
      track = next;
      twelve.visible = track === real;
      road!.root.visible = track === LONG;
      if (track === LONG && !shadows.road) {
        const shown = words.visible;
        words.visible = false;
        shadows.road = shadowAt();
        words.visible = shown;
      }
      place();
    },
    get shadow() {
      return shadow();
    },
    // On the long bracelet, its links from just behind the eye (z) to past
    // the fog; all of them once the camera is off it.
    cull(z: number | null) {
      if (!road) return;
      const { behind, beyond } = BRACELET.cull;
      for (const [link, at] of road.links) {
        link.visible = z === null || (at < z + behind && at > z - beyond);
      }
    },
    // The bracelet's width (mm) at z.
    widthAt: (z: number) => along(z, "width"),
    dispose() {
      shadows.real.dispose();
      shadows.road?.dispose();
      if (road) {
        watch.remove(road.root);
        road.root.traverse((object) => (object as Mesh).geometry?.dispose());
      }
      twelve.visible = true;
      watch.remove(words);
      for (const text of words.children) (text as Text).dispose();
    },
  };
}
