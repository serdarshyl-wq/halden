import { useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useRef } from "react";
import {
  AnimationClip,
  AnimationMixer,
  LoopRepeat,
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
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";
import { HERO_ASSETS, LIFT } from "@/config/hero";
import { BACK_SHOT, MOVEMENT, MOVEMENT_TURN } from "@/config/movement";
import { TIME, watchPoint } from "@/config/time";
import { reached, useIntro } from "@/lib/intro-store";
import { type CaseBox, type SceneRig, setSceneRig } from "@/lib/scene-rig";
import { boxInWatch } from "./bounds";
import { createExplode } from "./explode";
import { createFinish } from "./finish";
import { CAMERA, frame, framing, IMAGE } from "./frame";
import { rollFade } from "./roll";
import { createShadow } from "./shadow";
import { useGltf } from "./use-gltf";
import { bracelet, ENV_INTENSITY } from "./watch";

const HOUR = Math.PI / 6;
const Y = new Vector3(0, 1, 0);

// Power reserve hand: radians(225 − 270 · hours / 72) (model notes).
const reserveAngle = (hours: number) =>
  MathUtils.degToRad(225 - (270 * hours) / 72);
const reserveHours = (angle: number) =>
  ((225 - MathUtils.radToDeg(angle)) * 72) / 270;

// Points per rim of the case.
const RIM = 32;

// The camera frame's half width, as a tangent: the canvas spans it.
const HALF_WIDTH =
  (Math.tan(MathUtils.degToRad(CAMERA.fov / 2)) * IMAGE.width) / IMAGE.height;

function find(root: Object3D, name: string) {
  const object = root.getObjectByName(name);
  if (!object) throw new Error(`Missing ${name}`);
  return object;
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
  const materials: [MeshPhysicalMaterial, number][] = [];
  scene.traverse((object) => {
    const material = (object as Mesh).material as MeshPhysicalMaterial;
    if ((object as Mesh).isMesh && material.envMap) {
      materials.push([material, material.userData.env_gain ?? 1]);
    }
  });

  const identity = new Quaternion();
  const one = new Vector3(1, 1, 1);
  const aim = new Vector3();
  const dir = new Vector3();
  const offset = new Vector3();
  const point = new Vector3();
  const seen = new Matrix4();
  const onAxis = new Vector3();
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
  const shape = [
    ...[body.min.y, body.max.y].flatMap((y) =>
      Array.from({ length: RIM }, (_, i) => {
        const a = (i / RIM) * Math.PI * 2;
        return new Vector3(radius * Math.sin(a), y, radius * Math.cos(a));
      }),
    ),
    ...[0, 1, 2, 3, 4, 5, 6, 7].map(
      (i) =>
        new Vector3(
          i & 1 ? crown.max.x : crown.min.x,
          i & 2 ? crown.max.y : crown.min.y,
          i & 4 ? crown.max.z : crown.min.z,
        ),
    ),
  ];

  // Movement: the Graphite finish, the bracelet's poses, the contact shadow
  // drawn once in the pose the back shows, the balance's loop.
  const finish = await createFinish(gltf, gl, camera, scene);
  for (const material of finish.swapped) {
    materials.push([material, material.userData.env_gain ?? 1]);
  }
  const pose = bracelet(watch);
  const joints: [Object3D, Quaternion][] = [];
  watch.traverse((object) => joints.push([object, object.quaternion.clone()]));
  pose(1, MOVEMENT.open);
  const shadow = createShadow(gl, scene, watch, {
    ...MOVEMENT.shadow,
    color: "#0e0c0a",
  });
  for (const [object, quaternion] of joints) object.quaternion.copy(quaternion);
  watch.updateWorldMatrix(false, true);
  const explode = createExplode(
    watch,
    MOVEMENT.explode.groups,
    MOVEMENT.explode,
  );

  const mixer = new AnimationMixer(gltf.scene);
  const swing = mixer.clipAction(
    AnimationClip.findByName(gltf.animations, "balance_loop")!,
  );
  swing.setLoop(LoopRepeat, Infinity);
  let swinging = false;

  const back = BACK_SHOT;
  const { line } = MOVEMENT;
  const lineAngle = MathUtils.degToRad(line.angle);
  // Off side on towards the back, which faces the canvas's left.
  const lineView = axes.normal
    .clone()
    .multiplyScalar(Math.cos(lineAngle))
    .addScaledVector(axes.three, -Math.sin(lineAngle));
  const [bx, by, bz] = watchPoint(back.at);
  const mix = (from: number, to: number, t: number) => from + (to - from) * t;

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
      side: 0,
      pack: 0,
    },
    marks: {
      axis: [0, 0, 0],
      layers: explode.layers.map(() => [0, 0, 0]),
    },
    update(): CaseBox {
      const s = rig.time;
      const m = rig.movement;
      if (!s) return [0, 0, 0, 0];
      roll.position.y = rollShadow.position.y = -s.sink * drop;
      roll.visible = rollShadow.visible = s.fade < 1;
      rollFade.value = 1 - s.fade;

      settle.position.copy(to.position).multiplyScalar(s.settle);
      settle.quaternion.slerpQuaternions(identity, to.quaternion, s.settle);
      settle.scale.lerpVectors(one, to.scale, s.settle);
      // On to the back, then a quarter back to side on.
      const total = s.turn + m.back * MOVEMENT_TURN - m.side * 90;
      if (total !== turn || m.theme !== theme) {
        turn = total;
        theme = m.theme;
        spin.rotation.y = MathUtils.degToRad(turn);
        const { env } = MOVEMENT;
        const k = mix(
          mix(ENV_INTENSITY.front, ENV_INTENSITY.back, turn / 180),
          env.intensity,
          theme,
        );
        const tilt = Math.PI / 2 + MathUtils.degToRad(env.tilt) * theme;
        const yaw = MathUtils.degToRad(env.turn) * theme;
        for (const [material, gain] of materials) {
          material.envMapIntensity = k * gain;
          material.envMapRotation.set(tilt, yaw, 0);
        }
      }
      // Left alone until the section opens it, so the hero's lift keeps
      // its own pose.
      if (m.open !== open) {
        open = m.open;
        pose(1, open * MOVEMENT.open);
      }
      finish.set(m.finish);
      const travel = m.pack * explode.length;
      explode.set(travel);
      shadow.set(m.shadow * MOVEMENT.shadow.opacity);
      const on = m.back >= MOVEMENT.balanceFrom;
      if (on !== swinging) {
        swinging = on;
        if (on) swing.reset().play();
        else swing.stop();
      }

      // The hand only ever moves forward to the visitor's time.
      const ahead = (((s.local - fileReading) % 12) + 12) % 12;
      const reading = fileReading + ahead * s.toLocal + s.advance;
      hand.quaternion.setFromAxisAngle(Y, -reading * HOUR);
      reserveHand.quaternion.setFromAxisAngle(Y, reserveAngle(s.reserve));

      // The watch as the section sees it, lifted out of the box: the hero's
      // own scroll may not have lifted it yet.
      settle.updateWorldMatrix(true, true);
      seen
        .copy(lift.matrixWorld)
        .invert()
        .premultiply(lifted)
        .multiply(watch.matrixWorld);

      // Camera: Time's shot, then towards the back shot. Polar off the
      // dial's normal, towards the hour `azimuth`.
      const v = m.view;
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
      framing.x = mix(s.x, back.x, v);
      // Then to the line, aimed on the axis: it follows the pack's lead
      // once the lead is far enough out.
      const k = m.side;
      if (k > 0) {
        const span =
          (2 * HALF_WIDTH * line.distance) /
          (seen.getMaxScaleOnAxis() * Math.cos(lineAngle));
        const out = Math.max(0, by - explode.lead(travel) - line.follow * span);
        aim.lerp(point.set(0, by - out, 0).applyMatrix4(seen), k);
        offset.lerp(lineView, k).normalize();
        distance = mix(distance, line.distance, k);
        framing.x = mix(framing.x, line.x, k);
      }
      camera.position.copy(aim).addScaledVector(offset, distance);
      camera.up
        .copy(axes.twelve)
        .multiplyScalar(Math.cos(polar))
        .addScaledVector(axes.normal, Math.sin(polar));
      camera.lookAt(aim);
      framing.center = s.center;
      framing.y = mix(s.y, back.y, v);
      frame(camera, size.current.width, size.current.height);
      camera.updateMatrixWorld();

      invalidate();

      const { width, height } = size.current;
      const canvas = (local: Vector3) => {
        point.copy(local).applyMatrix4(seen).project(camera);
        point.x = ((point.x + 1) / 2) * width;
        point.y = ((1 - point.y) / 2) * height;
        return point;
      };
      if (travel > 0) {
        const { axis, layers } = rig.marks;
        axis[0] = canvas(onAxis.set(0, explode.lead(travel), 0)).x;
        axis[1] = canvas(onAxis.set(0, explode.back, 0)).x;
        axis[2] = point.y;
        explode.layers.forEach((layer, i) => {
          const mark = layers[i];
          mark[0] = canvas(onAxis.set(0, layer.y, 0)).x;
          mark[1] = canvas(onAxis.set(0, layer.y, layer.reach)).y;
          mark[2] = explode.landed(layer, travel);
        });
      }
      const box: CaseBox = [Infinity, Infinity, -Infinity, -Infinity];
      for (const local of shape) {
        canvas(local);
        box[0] = Math.min(box[0], point.x);
        box[1] = Math.min(box[1], point.y);
        box[2] = Math.max(box[2], point.x);
        box[3] = Math.max(box[3], point.y);
      }
      return box;
    },
  };

  return {
    rig,
    // The balance swings in real time while the back is shown.
    tick(delta: number) {
      if (!swinging) return;
      mixer.update(Math.min(delta, 1 / 20));
      invalidate();
    },
    dispose() {
      mixer.stopAllAction();
      shadow.dispose();
    },
  };
}

// Inside the canvas: offers the rig to the sections once the roll is open,
// and runs the balance's loop.
export function Rig() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera as PerspectiveCamera);
  const invalidate = useThree((s) => s.invalidate);
  const canvas = useThree((s) => s.size);
  const gltf = useGltf(HERO_ASSETS.watch);
  const size = useRef(canvas);
  const ticker = useRef<((delta: number) => void) | null>(null);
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
      setSceneRig(rig.rig);
    });
    return () => {
      live = false;
      ticker.current = null;
      built?.dispose();
      setSceneRig(null);
    };
  }, [opened, gltf, gl, scene, camera, invalidate]);

  useFrame((_, delta) => ticker.current?.(delta));

  return null;
}
