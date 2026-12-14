import { type Dpr, useFrame, useThree } from "@react-three/fiber";
import gsap from "gsap";
import { useLayoutEffect, useRef } from "react";
import {
  type Fog,
  type Material,
  MathUtils,
  Matrix4,
  type Mesh,
  type MeshPhysicalMaterial,
  type Object3D,
  type PerspectiveCamera,
  Quaternion,
  type Scene,
  Vector3,
  type WebGLRenderer,
} from "three";
import { type GLTF, GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { PHONE, TABLET } from "@/config/layout";
import { BRACELET, type FlyKey } from "@/config/bracelet";
import { FINISHES } from "@/config/finishes";
import { CANVAS_DPR, HERO_ASSETS, LIFT, TOUCH } from "@/config/hero";
import {
  BACK_SHOT,
  MOVEMENT,
  MOVEMENT_TURN,
  type PathKey,
  PHONE_BACK_SHOT,
} from "@/config/movement";
import { SPECS } from "@/config/specs";
import { TIME, watchPoint } from "@/config/time";
import { prepared, reached, useIntro } from "@/lib/intro-store";
import { type CaseBox, type SceneRig, setSceneRig } from "@/lib/scene-rig";
import { nextFrame } from "@/lib/turns";
import { boxInWatch } from "./bounds";
import { blendViews, createBracelet, type View } from "./bracelet";
import { sampleCurve } from "./curve";
import { createFinish, finishAt } from "./finish";
import { createMechanism } from "./mechanism";
import { CAMERA, frame, frameHeight, framing, smallViewport } from "./frame";
import { rollFade } from "./roll";
import { createShadow } from "./shadow";
import { reflectionsOf } from "./reflections";
import { createStrips } from "./strips";
import { useGltf } from "./use-gltf";
import { bracelet, ENV_INTENSITY } from "./watch";

const phone = matchMedia(PHONE);
const tablet = matchMedia(TABLET);

const HOUR = Math.PI / 6;
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);

// Power reserve hand: radians(225 − 270 · hours / 72) (model notes).
const reserveAngle = (hours: number) =>
  MathUtils.degToRad(225 - (270 * hours) / 72);
const reserveHours = (angle: number) =>
  ((225 - MathUtils.radToDeg(angle)) * 72) / 270;

// Points per rim of the case.
const RIM = 32;

function find(root: Object3D, name: string) {
  const object = root.getObjectByName(name);
  if (!object) throw new Error(`Missing ${name}`);
  return object;
}

// The rig's heavy parts, watch-framed, so on touch made while the intro
// still covers the page, each in its own frame: the finishes' own materials
// compiled, the contact shadow drawn in the pose the back shows, the flat
// bracelet measured, its shadow drawn and its words laid.
async function makeParts(
  gltf: GLTF,
  gl: WebGLRenderer,
  scene: Scene,
  camera: PerspectiveCamera,
  invalidate: () => void,
) {
  const watch = find(scene, "watch");
  // Its own parts, before the shadows and words join them.
  const parts = [...watch.children];
  const reflections = reflectionsOf(gltf.scene);
  const finish = await createFinish(gltf, gl, camera, scene, reflections.add);
  if (TOUCH) await nextFrame();
  const pose = bracelet(watch);
  const joints: [Object3D, Quaternion][] = [];
  watch.traverse((object) => joints.push([object, object.quaternion.clone()]));
  const rest = () => {
    for (const [object, quaternion] of joints) {
      object.quaternion.copy(quaternion);
    }
    watch.updateWorldMatrix(false, true);
  };
  pose(1, MOVEMENT.open);
  const shadow = createShadow(gl, scene, watch, {
    ...MOVEMENT.shadow,
    color: "#0e0c0a",
  });
  rest();
  if (TOUCH) await nextFrame();
  pose(1, 1);
  const flat = createBracelet(gl, scene, watch, invalidate);
  rest();
  return { parts, finish, shadow, flat };
}

let made: ReturnType<typeof makeParts> | null = null;

// Started in the touch scene's set-up (hero-scene); none with reduced
// motion, which has no rig.
export async function prepareRig(
  gltf: GLTF,
  gl: WebGLRenderer,
  scene: Scene,
  camera: PerspectiveCamera,
  invalidate: () => void,
) {
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    made ??= makeParts(gltf, gl, scene, camera, invalidate);
    await made;
  }
  prepared("rig");
}

// Builds what the sections' timelines drive: backdrop, watch pose, hands,
// camera, finish, contact shadow, the balance; update() returns the case's
// box on screen.
async function createRig(
  gltf: GLTF,
  gl: WebGLRenderer,
  scene: Scene,
  camera: PerspectiveCamera,
  size: { current: { width: number; height: number } },
  invalidate: () => void,
) {
  // The parts made ahead go to the first rig; one built again makes its own.
  const ahead = made;
  made = null;
  const { parts, finish, shadow, flat } = await (ahead ??
    makeParts(gltf, gl, scene, camera, invalidate));
  const lift = find(scene, "watch_lift");
  const settle = find(scene, "time_settle");
  const spin = find(scene, "time_spin");
  const watch = find(scene, "watch");
  const hand = find(scene, "hand_main");
  const reserveHand = find(scene, "hand_reserve");
  const roll = find(scene, "halden_roll");
  const rollShadow = find(scene, "roll_shadow");

  // The backdrop's drop: a share of the camera frame's height at the roll.
  const stage = roll.parent!.parent!;
  stage.updateWorldMatrix(true, false);
  const unit = stage.matrixWorld.getMaxScaleOnAxis();
  const halfHeight =
    CAMERA.position[2] * Math.tan(MathUtils.degToRad(CAMERA.fov / 2));
  const drop = (TIME.backdrop.drop * 2 * halfHeight) / unit;

  // Settled: the case centre on the hero camera's axis, the dial square to it.
  const eye = new Vector3().fromArray(CAMERA.position);
  const look = new Quaternion().fromArray(CAMERA.quaternion);
  const forward = new Vector3(0, 0, -1).applyQuaternion(look);
  lift.parent!.updateWorldMatrix(true, false);
  const liftParent = lift.parent!.matrixWorld;
  const scale = liftParent.getMaxScaleOnAxis() * LIFT.scale * TIME.settle.scale;
  const caseZ = (watchPoint("case")[1] / 1000) * scale;
  const center = eye.clone().addScaledVector(forward, TIME.settle.distance);
  const settled = new Matrix4().compose(
    center.clone().sub(new Vector3(0, 0, caseZ).applyQuaternion(look)),
    look,
    new Vector3().setScalar(scale),
  );
  const lifted = liftParent
    .clone()
    .multiply(
      new Matrix4().compose(
        new Vector3(0, LIFT.rise, LIFT.forward),
        new Quaternion().setFromAxisAngle(Y, MathUtils.degToRad(LIFT.turn)),
        new Vector3().setScalar(LIFT.scale),
      ),
    );
  const to = {
    position: new Vector3(),
    quaternion: new Quaternion(),
    scale: new Vector3(),
  };
  lifted
    .clone()
    .invert()
    .multiply(settled)
    .decompose(to.position, to.quaternion, to.scale);

  // The watch node at rest once settled: aim points come from here.
  spin.rotation.y = 0;
  settle.updateWorldMatrix(true, true);
  const atRest = settled
    .clone()
    .multiply(settle.matrixWorld.clone().invert().multiply(watch.matrixWorld));

  const axes = {
    normal: new Vector3(0, 0, 1).applyQuaternion(look),
    twelve: new Vector3(0, 1, 0).applyQuaternion(look),
    three: new Vector3(1, 0, 0).applyQuaternion(look),
  };

  const fileReading =
    (-(hand.userData.angle_in_file_rad as number) / HOUR + 12) % 12;
  // Lit materials, the section's light turning them; the crystal keeps
  // the hero's dawn, fading on the bracelet's way down.
  const materials: [MeshPhysicalMaterial, number][] = [];
  let glass: MeshPhysicalMaterial | undefined;
  scene.traverse((object) => {
    const material = (object as Mesh).material as MeshPhysicalMaterial;
    if (!(object as Mesh).isMesh || !material.envMap) return;
    if (material.name === "sapphire") glass = material;
    else materials.push([material, material.userData.env_gain ?? 1]);
  });

  const identity = new Quaternion();
  const one = new Vector3(1, 1, 1);
  const aim = new Vector3();
  const dir = new Vector3();
  const offset = new Vector3();
  const point = new Vector3();
  const seen = new Matrix4();
  const marked = new Matrix4();
  const up = new Vector3();
  const toWatch = new Matrix4();
  let turn = NaN;
  let theme = NaN;
  let open = 0;

  // The case in the watch frame (mm, y along the dial's normal): a cylinder
  // from bezel to back, and the crown's box.
  const bounds = (name: string) => boxInWatch(watch, find(watch, name));
  const body = bounds("bezel")
    .union(bounds("case_middle"))
    .union(bounds("case_back"));
  const radius = Math.max(body.max.x, -body.min.x, body.max.z, -body.min.z);
  const crown = bounds("crown");
  const ring = (r: number) =>
    [body.min.y, body.max.y].flatMap((y) =>
      Array.from({ length: RIM }, (_, i) => {
        const a = (i / RIM) * Math.PI * 2;
        return new Vector3(r * Math.sin(a), y, r * Math.cos(a));
      }),
    );
  const shape = [
    ...ring(radius),
    ...[0, 1, 2, 3, 4, 5, 6, 7].map(
      (i) =>
        new Vector3(
          i & 1 ? crown.max.x : crown.min.x,
          i & 2 ? crown.max.y : crown.min.y,
          i & 4 ? crown.max.z : crown.min.z,
        ),
    ),
  ];
  // Finishes: the case alone (no lugs, no crown), whose width the strips
  // share; the dial, whose size sets the comparison's.
  const flank = -body.min.x;
  const round = ring(flank);
  const dial = bounds("dial_mesh").max.x;
  // A change of finish in the row turns the watch once about its
  // twelve–six axis through the case's middle, under the light; the
  // camera and the page's words keep to it unturned.
  const pivot = new Vector3(0, (body.min.y + body.max.y) / 2, 0);
  const unturned = new Matrix4();
  let turned = 0;

  // Movement: the Graphite finish, the bracelet's poses, the balance's loop.
  const reflections = reflectionsOf(gltf.scene);
  for (const material of finish.swapped) {
    materials.push([material, material.userData.env_gain ?? 1]);
  }
  // A finish's share of the dawn's warmth, by its t (blended between).
  const warmth: number[] = [];
  for (const name of FINISHES.strips.order) {
    warmth[finishAt(name)] = FINISHES.light.warm[name];
  }
  const warmAt = (t: number) =>
    mix(warmth[Math.floor(t)], warmth[Math.ceil(t)], t % 1);
  // The dial enamel's coat and its ripple: facing the camera in Finishes,
  // the ripple breaks the light's reflection into patches, so it goes flat.
  const coats = materials
    .filter(([material]) => material.clearcoatNormalMap)
    .map(
      ([material]) =>
        [material, material.clearcoatNormalScale.clone()] as const,
    );
  let ripple = 1;
  // The polished bracelet parts' own light at the closing's front: the
  // centre links (their maps' only users) and the ends. Each once: a
  // material shared by meshes is in `materials` for each.
  const { centre, ends } = BRACELET.close.light;
  const frontLight = new Map<
    MeshPhysicalMaterial,
    typeof centre | typeof ends
  >();
  for (const [material] of materials) {
    const light = ["env_mirror", "env_full"].includes(material.userData.env)
      ? centre
      : material.name === "metal_bracelet_front"
        ? ends
        : null;
    if (light) frontLight.set(material, light);
  }
  const centreLinks = [...frontLight]
    .filter(([, light]) => light === centre)
    .map(([material]) => material);
  // The watch's own materials by name, as loaded (Steel), for the long
  // bracelet.
  const own = new Map<string, Material>();
  for (const part of parts) {
    part.traverse((object) => {
      const mesh = object as Mesh;
      if (mesh.isMesh)
        own.set((mesh.material as Material).name, mesh.material as Material);
    });
  }
  const pose = bracelet(watch);
  // The bracelet's parts' corners in the watch frame, measured again as it
  // opens.
  const strap: Vector3[] = [];
  let strapOpen = NaN;

  // The lid, off the back.
  const { lid, path } = MOVEMENT;
  const lidEase = gsap.parseEase(lid.ease);
  const lidParts = watch.children.filter((child) =>
    lid.parts.some((part) => child.name.startsWith(part)),
  );
  const lidRest = lidParts.map((part) => part.position.clone());
  let lidAt = 0;

  // The path's keys as values (aim, from, distance, up, x, y); the back
  // shot, first and last, is filled in as the camera stands. Phones frame
  // and tone the keys their own way and mix the distance in proportion (its log):
  // out to their back shot, far off, a straight mix would dip the camera
  // into the balance.
  const times = [0, ...path.keys.map((key) => key.at), path.length];
  const same = (distance: number) => distance;
  const keyValues = (
    view: (key: PathKey) => Pick<PathKey, "x" | "y" | "tone">,
    scale: (distance: number) => number,
  ) => [
    [] as number[],
    ...path.keys.map((key) => [
      ...key.aim,
      ...new Vector3(...key.from).normalize().toArray(),
      scale(key.distance),
      ...(key.up ?? [0, 0, -1]),
      view(key).x,
      view(key).y,
      ...view(key).tone,
    ]),
    [] as number[],
  ];
  const deskPath = {
    values: keyValues((key) => key, same),
    scale: same,
    unscale: same,
  };
  const phonePath = {
    values: keyValues(() => MOVEMENT.phone.path, Math.log),
    scale: Math.log,
    unscale: Math.exp,
  };
  const shot: number[] = [];

  const mechanism = createMechanism(watch);
  const frames = new Set<() => void>();
  const tone: SceneRig["tone"] = [1, 1, 1, 1, 1];

  // Phones take their own back shot, read as the frame is drawn.
  const [bx, by, bz] = watchPoint(BACK_SHOT.at);
  const mix = (from: number, to: number, t: number) => from + (to - from) * t;
  const clamp = (t: number) => Math.min(Math.max(t, 0), 1);

  // The way down: Movement's back shot first (filled in as it stands), the
  // camera on the bracelet last.
  const fly = BRACELET.keys;
  const flyTimes = [0, ...fly.map((key) => key.at), 1];
  const toView = (key: Omit<FlyKey, "at">, y = 0) => [
    ...key.aim,
    ...new Vector3(...key.from).normalize().toArray(),
    key.distance,
    ...key.up,
    0,
    y,
    key.fov,
  ];
  const flyValues: View[] = [
    [],
    ...fly.map((key) => toView(key)),
    flat.onBracelet(0, []),
  ];
  // The closing: on the clasp, at its side (aimed where it is), then to
  // the watch's front.
  const { close } = BRACELET;
  const side = toView({ ...close.side, aim: [0, 0, 0] });
  const front = toView(close.front);
  const phoneFront = toView(
    { ...close.front, distance: BRACELET.phone.front.distance },
    BRACELET.phone.front.y,
  );
  const turnEase = gsap.parseEase("sine.inOut");
  const view: View = [];
  const fog = scene.fog as Fog;
  // Finishes: the strips (made as the bracelet's closing begins), the
  // watch's sway under them, on its own clock.
  let strips: ReturnType<typeof createStrips> | null = null;
  let swayTime = 0;
  const sway = new Quaternion();
  const axis = new Vector3();
  let envKey = "";
  let road: Promise<void> | null = null;
  let live = true;

  const rig: SceneRig = {
    reserve: reserveHours(reserveHand.userData.angle_in_file_rad),
    time: null,
    movement: {
      back: 0,
      view: 0,
      open: 0,
      finish: 0,
      theme: 0,
      shadow: 0,
      lid: 0,
      path: 0,
    },
    bracelet: {
      fly: 0,
      gold: 0,
      flat: 0,
      back: 0,
      shadow: 0,
      land: 0,
      travel: 0,
      arrive: 0,
      close: 0,
      wrap: 0,
    },
    finishes: {
      frame: 0,
      split: 0,
      shares: { left: 1 / 3, middle: 1 / 3, right: 1 / 3 },
      room: [0, 0],
      pick: -1,
      spread: 0,
      from: -1,
      change: 0,
      turn: 0,
      close: 0,
    },
    specs: {
      ortho: 0,
      sheet: 0,
      lay: 0,
      room: [0, 0],
      turn: 0,
      reserve: 0,
      points: [],
      marks: [],
    },
    edges: [0, 0],
    rim: [0, 0],
    front: 0,
    eye: { z: 0, width: 0 },
    tone,
    strapTop() {
      if (open !== strapOpen) {
        strapOpen = open;
        strap.length = 0;
        for (const end of ["bracelet_12_end", "bracelet_06_end"])
          find(watch, end).traverse((object) => {
            if (!(object as Mesh).isMesh) return;
            const { min, max } = boxInWatch(watch, object);
            for (let k = 0; k < 8; k++)
              strap.push(
                new Vector3(
                  k & 1 ? max.x : min.x,
                  k & 2 ? max.y : min.y,
                  k & 4 ? max.z : min.z,
                ),
              );
          });
      }
      let top = Infinity;
      for (const local of strap) {
        point.copy(local).applyMatrix4(seen).project(camera);
        top = Math.min(top, ((1 - point.y) / 2) * size.current.height);
      }
      return top;
    },
    sweep(at, strength) {
      const unit = seen.getMaxScaleOnAxis();
      const { width, facing } = BRACELET.close.sweep;
      reflections.sweep(at * unit, width * unit, facing * unit, strength);
      invalidate();
    },
    road() {
      road ??= new GLTFLoader()
        .setMeshoptDecoder(MeshoptDecoder)
        .loadAsync(HERO_ASSETS.road)
        .then((loaded) => {
          if (!live) return;
          flat.useRoad(find(loaded.scene, "halden_bracelet_road"), (mesh) => {
            const material = own.get((mesh.material as Material).name);
            if (!material) return;
            (mesh.material as Material).dispose();
            mesh.material = material;
            finish.follow(mesh);
          });
          envKey = "";
          rig.update();
        })
        .catch(() => {});
    },
    balance: mechanism,
    active: mechanism.active,
    onFrame(listener) {
      frames.add(listener);
      return () => frames.delete(listener);
    },
    slow(held) {
      gsap.to(mechanism, {
        timeScale: held ? MOVEMENT.slow.scale : 1,
        duration: MOVEMENT.slow.ease,
        ease: "power2.inOut",
        overwrite: true,
      });
      invalidate();
    },
    update(): CaseBox {
      const s = rig.time;
      const m = rig.movement;
      const b = rig.bracelet;
      const sp = rig.specs;
      if (!s) return [0, 0, 0, 0];
      roll.position.y = rollShadow.position.y = -s.sink * drop;
      roll.visible = rollShadow.visible = s.fade < 1;
      rollFade.value = 1 - s.fade;

      settle.position.copy(to.position).multiplyScalar(s.settle);
      settle.quaternion.slerpQuaternions(identity, to.quaternion, s.settle);
      settle.scale.lerpVectors(one, to.scale, s.settle);
      const total = s.turn + m.back * MOVEMENT_TURN;
      const share = ([from, to]: readonly [number, number]) =>
        turnEase(clamp((b.close - from) / (to - from)));
      const facing = share(close.open);
      const key = `${total} ${m.theme} ${b.fly} ${b.travel} ${facing} ${sp.ortho}`;
      if (key !== envKey) {
        envKey = key;
        turn = total;
        theme = m.theme;
        spin.rotation.y = MathUtils.degToRad(turn);
        // Movement's light on paper, then the bracelet's as the camera
        // comes down, turning as it travels.
        const { env } = MOVEMENT;
        const lit = BRACELET.env;
        const k = mix(
          mix(
            mix(ENV_INTENSITY.front, ENV_INTENSITY.back, turn / 180),
            env.intensity,
            theme,
          ),
          lit.intensity,
          b.fly,
        );
        const tilt =
          Math.PI / 2 +
          MathUtils.degToRad(mix(env.tilt * theme, lit.tilt, b.fly));
        const yaw = MathUtils.degToRad(
          mix(env.turn * theme, lit.turn + lit.flow * b.travel, b.fly),
        );
        if (glass) {
          glass.envMapIntensity =
            ENV_INTENSITY.front * (1 - clamp(b.fly / BRACELET.fly.glass));
        }
        // The polished centre links reflect the floor card on the road,
        // not the dark between the panels.
        const mirror = MathUtils.degToRad(lit.mirror) * b.fly;
        for (const [material, gain] of materials) {
          material.envMapIntensity = k * gain;
          material.envMapRotation.set(
            tilt + (material.userData.env === "env_mirror" ? mirror : 0),
            yaw,
            0,
          );
        }
        // At the front, their own, and the ends'.
        if (facing) {
          for (const [material, light] of frontLight) {
            const { x, y } = material.envMapRotation;
            material.envMapIntensity *= mix(1, light.gain, facing);
            material.envMapRotation.set(
              mix(x, Math.PI / 2 + MathUtils.degToRad(light.tilt), facing),
              mix(y, MathUtils.degToRad(light.turn), facing),
              0,
            );
          }
        }
        // On the Specs sheet, the centre links' own.
        if (sp.ortho) {
          const { tilt, turn } = SPECS.light;
          for (const material of centreLinks) {
            const { x, y } = material.envMapRotation;
            material.envMapRotation.set(
              mix(x, Math.PI / 2 + MathUtils.degToRad(tilt), sp.ortho),
              mix(y, MathUtils.degToRad(turn), sp.ortho),
              0,
            );
          }
        }
      }
      // Left alone until the section opens it, so the hero's lift keeps
      // its own pose; flat on the bracelet's way down, and again as the
      // Specs camera goes orthographic (on phones, where the title sits over
      // and under the watch, once it has left).
      const opened = mix(
        mix(mix(m.open * MOVEMENT.open, 1, b.flat), 0, b.wrap),
        1,
        phone.matches ? Math.min(sp.ortho, sp.lay) : sp.ortho,
      );
      if (opened !== open) {
        open = opened;
        pose(1, open);
      }
      if (m.lid !== lidAt) {
        lidAt = m.lid;
        const up = lidEase(Math.min(m.lid / 0.4, 1));
        const away = lidEase(Math.max((m.lid - 0.25) / 0.75, 0));
        lidParts.forEach((part, i) => {
          part.position.copy(lidRest[i]);
          part.position.y -= lid.lift * up;
          part.position.x -= lid.slide * away;
          part.visible = part.name === lid.glass ? !m.lid : m.lid < 1;
        });
      }
      // The long bracelet, once in, from where the real one's tail is out of
      // the frame on the way down to the closing (over the clasp, the same
      // on both); by the scroll's place alone, so a jump, a reload or the
      // way back finds it as the way down left it.
      flat.show(b.flat >= 1 && b.fly >= BRACELET.fly.swap && !b.close);
      // Compared and picked, the pick's finish: in from the Bracelet's with
      // the lines' way down, or from the last one with a change.
      const f = rig.finishes;
      if (1 - f.frame !== ripple) {
        ripple = 1 - f.frame;
        for (const [material, scale] of coats) {
          material.clearcoatNormalScale.copy(scale).multiplyScalar(ripple);
        }
      }
      const base = m.finish + b.gold;
      if (f.pick >= 0 && f.split > 0) {
        const { order } = FINISHES.strips;
        const to = finishAt(order[f.pick]);
        const from = f.from >= 0 ? finishAt(order[f.from]) : Math.round(base);
        const k = f.from >= 0 ? f.change : f.split;
        finish.blend(from, to, k);
        reflections.neutral(f.frame, mix(warmAt(from), warmAt(to), k));
      } else {
        finish.set(base);
        reflections.neutral(f.frame, warmAt(base));
      }
      if (!strips && f.spread < 1 && (b.close > 0 || f.frame > 0)) {
        strips = createStrips(
          watch,
          parts,
          finish,
          FINISHES.strips.order.map(finishAt),
          base,
          (copy, t) => reflections.copy(copy, warmAt(t)),
          gl,
          camera,
          scene,
        );
      }
      shadow.set(m.shadow * MOVEMENT.shadow.opacity * (1 - b.back));
      mechanism.set(m, b.fly < BRACELET.fly.still);

      // The hand only ever moves forward to the visitor's time.
      const ahead = (((s.local - fileReading) % 12) + 12) % 12;
      const reading = fileReading + ahead * s.toLocal + s.advance;
      hand.quaternion.setFromAxisAngle(Y, -reading * HOUR);
      reserveHand.quaternion.setFromAxisAngle(Y, reserveAngle(s.reserve));

      // The watch as the section sees it, lifted out of the box: the hero's
      // own scroll may not have lifted it yet.
      if (f.turn + sp.turn !== turned) {
        turned = f.turn + sp.turn;
        watch.quaternion.setFromAxisAngle(Z, MathUtils.degToRad(turned));
        watch.position
          .copy(pivot)
          .sub(point.copy(pivot).applyQuaternion(watch.quaternion));
      }
      settle.updateWorldMatrix(true, true);
      seen
        .copy(lift.matrixWorld)
        .invert()
        .premultiply(lifted)
        .multiply(watch.matrixWorld);
      if (turned) seen.multiply(unturned.copy(watch.matrix).invert());

      // Camera: Time's shot, then towards the back shot. Polar off the
      // dial's normal, towards the hour `azimuth`.
      const v = m.view;
      const back = phone.matches ? PHONE_BACK_SHOT : BACK_SHOT;
      const polar = MathUtils.degToRad(mix(s.polar, back.polar, v));
      const azimuth = mix(s.azimuth, back.azimuth, v) * HOUR;
      aim
        .set(mix(s.px, bx, v), mix(s.py, by, v), mix(s.pz, bz, v))
        .applyMatrix4(atRest);
      dir
        .copy(axes.three)
        .multiplyScalar(Math.sin(azimuth))
        .addScaledVector(axes.twelve, Math.cos(azimuth));
      offset
        .copy(dir)
        .multiplyScalar(Math.sin(polar))
        .addScaledVector(axes.normal, Math.cos(polar));
      let distance = mix(s.distance, back.distance, v);
      framing.center = s.center;
      framing.x = mix(s.x, back.x, v);
      framing.y = mix(s.y, back.y, v);
      up.copy(axes.twelve)
        .multiplyScalar(Math.cos(polar))
        .addScaledVector(axes.normal, Math.sin(polar));
      // Then along the path, from the back shot and back to it; keys in
      // the watch frame.
      if (m.path > 0 && m.path < path.length) {
        const unit = seen.getMaxScaleOnAxis();
        toWatch.copy(seen).invert();
        point.copy(aim).applyMatrix4(toWatch);
        dir.copy(offset).transformDirection(toWatch);
        const { values, scale, unscale } = phone.matches ? phonePath : deskPath;
        values[0] = values[times.length - 1] = [
          ...point.toArray(),
          ...dir.toArray(),
          scale(distance / unit),
          ...dir.copy(up).transformDirection(toWatch).toArray(),
          framing.x,
          framing.y,
          ...path.backTone,
        ];
        sampleCurve(times, values, m.path, shot);
        aim.fromArray(shot).applyMatrix4(seen);
        offset.fromArray(shot, 3).transformDirection(seen);
        distance = unscale(shot[6]) * unit;
        up.fromArray(shot, 7).transformDirection(seen);
        framing.x = shot[10];
        framing.y = shot[11];
        for (let i = 0; i < tone.length; i++) tone[i] = clamp(shot[12 + i]);
      } else tone.fill(1);

      // The Bracelet section: from here down on to the bracelet and along
      // it, in the watch frame; closer, wider, the far end fogged.
      camera.fov = CAMERA.fov;
      camera.near = CAMERA.near;
      camera.far = CAMERA.far;
      fog.near = 1e6;
      fog.far = 2e6;
      if (b.fly > 0) {
        const unit = seen.getMaxScaleOnAxis();
        toWatch.copy(seen).invert();
        if (b.close > 0) {
          // Held to the clasp, turning to its side as the bracelet closes;
          // then to the front.
          flat.onClasp(share(close.wrap), side, view);
          if (facing > 0)
            blendViews(view, phone.matches ? phoneFront : front, facing, view);
        } else if (b.arrive > 0) flat.arriving(b.arrive, b.travel, view);
        else if (b.fly >= 1) flat.onBracelet(b.travel, view);
        else {
          flat.onBracelet(0, flyValues[flyValues.length - 1]);
          flyValues[0] = [
            ...point.copy(aim).applyMatrix4(toWatch).toArray(),
            ...dir.copy(offset).transformDirection(toWatch).toArray(),
            distance / unit,
            ...dir.copy(up).transformDirection(toWatch).toArray(),
            framing.x,
            framing.y,
            CAMERA.fov,
          ];
          sampleCurve(flyTimes, flyValues, b.fly, view);
        }
        aim.fromArray(view).applyMatrix4(seen);
        offset.fromArray(view, 3).transformDirection(seen);
        distance = view[6] * unit;
        up.fromArray(view, 7).transformDirection(seen);
        framing.x = view[10];
        framing.y = view[11];
        camera.fov = view[12];
        const { camera: eye, fog: far } = BRACELET;
        camera.near = eye.near * unit;
        // From further off than the back shot (a phone's), the far plane
        // moves out in step, past the whole watch.
        camera.far =
          eye.far * unit * Math.max(1, distance / BACK_SHOT.distance);
        // Finishes: back from the front for the title, then in as the
        // strips form, the dial `dial` of the canvas high, unless the case
        // (lugs and all) would overflow its room; chosen, back out. Phones
        // keep the title's whole watch, the pick over it, the names under.
        if (f.frame > 0) {
          const { distance: back, near } = FINISHES.camera;
          distance = mix(distance, back * unit, f.frame);
          if (f.split > 0 && !phone.matches) {
            const h = smallViewport.height;
            const [top, bottom] = f.room;
            const { dial: tall, wide } = FINISHES.compare;
            const share = tablet.matches
              ? tall * Math.min(1, size.current.width / wide / h)
              : tall;
            const tan =
              (Math.tan(MathUtils.degToRad(camera.fov) / 2) * h) /
              frameHeight();
            const close =
              (Math.max(
                dial / share,
                (FINISHES.compare.front * radius * h) / (bottom - top),
              ) *
                unit) /
              tan;
            distance = mix(distance, close, f.split);
          }
          if (f.close > 0) distance = mix(distance, back * unit, f.close);
          camera.near = mix(camera.near, near * distance, f.frame);
          camera.far = Math.max(camera.far, 2 * distance);
        }
        // Specs: the field narrows as the camera pulls back, the frame at
        // the aim as tall; then as tall as puts the case's diameter `size`
        // of the canvas high (the reservation's, to the left). Near and far
        // close in around the watch.
        if (sp.ortho > 0 || sp.sheet > 0) {
          const h = smallViewport.height;
          const { fov, depth } = SPECS.ortho;
          const from = Math.tan(MathUtils.degToRad(camera.fov) / 2);
          const tan =
            from * (Math.tan(MathUtils.degToRad(fov) / 2) / from) ** sp.ortho;
          const full = frameHeight();
          const { reserve, sheet: drawn } = SPECS;
          const across = phone.matches
            ? Math.min(
                (drawn.phone.size * size.current.width) / h,
                drawn.phone.tall,
              )
            : drawn.size;
          const share = mix(
            across,
            phone.matches
              ? (sp.room[1] - sp.room[0]) / reserve.phone.reach / h
              : reserve.size,
            sp.reserve,
          );
          const sheet = ((flank * full) / (share * h)) * unit;
          const half = mix(distance * from, sheet, sp.sheet);
          camera.fov = MathUtils.radToDeg(2 * Math.atan(tan));
          distance = half / tan;
          camera.near = distance - depth * unit;
          camera.far = distance + depth * unit;
          framing.y = mix(
            framing.y,
            phone.matches ? drawn.phone.y : drawn.y,
            sp.sheet,
          );
          framing.x = mix(framing.x, phone.matches ? 0 : reserve.x, sp.reserve);
        }
        if (b.land > 0) {
          fog.near = (far.near * unit) / b.land;
          fog.far = (far.far * unit) / b.land;
        }
        // Over the bracelet: the eye's z, and the width there.
        const z = point
          .copy(aim)
          .addScaledVector(offset, distance)
          .applyMatrix4(toWatch).z;
        rig.eye.z = z;
        rig.eye.width = flat.widthAt(z);
        flat.cull(b.fly < 1 || b.close > 0 ? null : z);
      }
      const { width, height } = size.current;
      camera.position.copy(aim).addScaledVector(offset, distance);
      camera.up.copy(up);
      camera.lookAt(aim);
      frame(camera, width, height);
      camera.updateMatrixWorld();

      flat.shadow.set(b.shadow * BRACELET.shadow.opacity);
      // Phones read the title on screen instead.
      flat.reveal(rig.eye.z, b.fly > 0 && !phone.matches ? b.land : 0);

      invalidate();

      const box: CaseBox = [Infinity, Infinity, -Infinity, -Infinity];
      for (const local of shape) {
        point.copy(local).applyMatrix4(seen).project(camera);
        box[0] = Math.min(box[0], ((point.x + 1) / 2) * width);
        box[1] = Math.min(box[1], ((1 - point.y) / 2) * height);
        box[2] = Math.max(box[2], ((point.x + 1) / 2) * width);
        box[3] = Math.max(box[3], ((1 - point.y) / 2) * height);
      }

      // Compared, the case down out of the header (or up off the names)
      // into its room.
      // Phones: the reservation's case into the middle of its room.
      if (phone.matches && sp.reserve > 0) {
        const [top, bottom] = sp.room;
        const shift = ((top + bottom) / 2 - (box[1] + box[3]) / 2) * sp.reserve;
        framing.y += shift / smallViewport.height;
        frame(camera, width, height);
        camera.updateMatrixWorld();
        box[1] += shift;
        box[3] += shift;
      }
      if (f.split > 0) {
        const [top, bottom] = f.room;
        const shift =
          box[1] < top ? top - box[1] : box[3] > bottom ? bottom - box[3] : 0;
        if (shift) {
          framing.y += shift / smallViewport.height;
          frame(camera, width, height);
          camera.updateMatrixWorld();
          box[1] += shift;
          box[3] += shift;
        }
      }

      // The strips' edges share the case's width, at rest; a pick's run
      // out to the page's edges, the ones left of it to the left. Under
      // them the watch sways about its twelve–six axis, picked or not.
      rig.rim[0] = Infinity;
      rig.rim[1] = -Infinity;
      for (const local of round) {
        point.copy(local).applyMatrix4(seen).project(camera);
        const x = ((point.x + 1) / 2) * width;
        rig.rim[0] = Math.min(rig.rim[0], x);
        rig.rim[1] = Math.max(rig.rim[1], x);
      }
      const across = rig.rim[1] - rig.rim[0];
      const { left, middle } = f.shares;
      rig.edges[0] = rig.rim[0] + left * across;
      rig.edges[1] = rig.rim[0] + (left + middle) * across;
      if (f.spread > 0) {
        rig.edges.forEach((x, i) => {
          rig.edges[i] = mix(x, i < f.pick ? -1 : width + 1, f.spread);
        });
      }
      // The strips' front, down the whole canvas (under a hidden address
      // bar too).
      rig.front = f.split * height;
      const cut = f.split > 0 && f.spread < 1;
      strips?.show(cut);
      if (f.split > 0) {
        const { angle, period } = FINISHES.sway;
        const turn =
          angle *
          f.split *
          (1 - f.close) *
          Math.sin((2 * Math.PI * swayTime) / period);
        sway.setFromAxisAngle(
          axis.set(0, 0, 1).transformDirection(seen),
          MathUtils.degToRad(turn),
        );
        camera.position.sub(aim).applyQuaternion(sway).add(aim);
        camera.up.applyQuaternion(sway);
        camera.lookAt(aim);
        camera.updateMatrixWorld();
        if (cut) strips?.cut(camera, rig.edges, rig.front, width, height);
      }
      // Specs: its points on the watch as turned, on the canvas.
      if (sp.points.length) {
        marked.multiplyMatrices(seen, watch.matrix);
        sp.points.forEach(([x, y, z], i) => {
          point.set(x, y, z).applyMatrix4(marked).project(camera);
          sp.marks[2 * i] = ((point.x + 1) / 2) * width;
          sp.marks[2 * i + 1] = ((1 - point.y) / 2) * height;
        });
      }
      return box;
    },
  };

  return {
    rig,
    // The calibre runs in real time, slowed when held; the watch sways
    // from the strips to the closing.
    tick(delta: number) {
      const step = Math.min(delta, 1 / 20);
      const moving = mechanism.tick(step);
      if (rig.finishes.split > 0 && rig.finishes.close < 1) {
        swayTime += step;
        rig.update();
      }
      frames.forEach((listener) => listener());
      if (moving) invalidate();
    },
    dispose() {
      live = false;
      gsap.killTweensOf(mechanism);
      shadow.dispose();
      flat.dispose();
      strips?.dispose();
    },
  };
}

// Inside the canvas: offers the rig to the sections once the roll is open,
// and runs the balance's loop.
export function Rig({ onDpr }: { onDpr: (dpr: Dpr) => void }) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera as PerspectiveCamera);
  const invalidate = useThree((s) => s.invalidate);
  const canvas = useThree((s) => s.size);
  const gltf = useGltf(HERO_ASSETS.watch);
  const size = useRef(canvas);
  const ticker = useRef<((delta: number) => void) | null>(null);
  const state = useRef<SceneRig | null>(null);
  const sharp = useRef(false);
  const opened = useIntro((s) => reached(s.stage, "opened"));

  useLayoutEffect(() => {
    size.current = canvas;
  }, [canvas]);

  useLayoutEffect(() => {
    if (!opened || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    let live = true;
    let built: Awaited<ReturnType<typeof createRig>> | null = null;
    createRig(gltf, gl, scene, camera, size, invalidate).then((rig) => {
      built = rig;
      if (!live) return rig.dispose();
      ticker.current = rig.tick;
      state.current = rig.rig;
      setSceneRig(rig.rig);
    });
    return () => {
      live = false;
      ticker.current = null;
      state.current = null;
      built?.dispose();
      setSceneRig(null);
    };
  }, [opened, gltf, gl, scene, camera, invalidate]);

  useFrame((_, delta) => {
    ticker.current?.(delta);
    // Phones: the reservation's small watch drawn sharper.
    const now = TOUCH && phone.matches && !!state.current?.specs.reserve;
    if (now === sharp.current) return;
    sharp.current = now;
    onDpr(now ? [CANVAS_DPR, SPECS.reserve.phone.dpr] : CANVAS_DPR);
  });

  return null;
}
