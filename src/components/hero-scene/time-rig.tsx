import { useThree } from "@react-three/fiber";
import { useLayoutEffect, useRef } from "react";
import {
  Box3,
  MathUtils,
  Matrix4,
  type Mesh,
  type MeshPhysicalMaterial,
  type Object3D,
  type PerspectiveCamera,
  Quaternion,
  Vector3,
} from "three";
import { LIFT } from "@/config/hero";
import { HAND_TIP, TIME, watchPoint } from "@/config/time";
import { reached, useIntro } from "@/lib/intro-store";
import { type Callouts, setTimeRig, type TimeState } from "@/lib/time-rig";
import { CAMERA, frame, framing } from "./frame";
import { rollFade } from "./roll";
import { ENV_INTENSITY } from "./watch";

const HOUR = Math.PI / 6;
const Y = new Vector3(0, 1, 0);

// Power reserve hand: radians(225 − 270 · hours / 72) (model notes).
const reserveAngle = (hours: number) =>
  MathUtils.degToRad(225 - (270 * hours) / 72);
const reserveHours = (angle: number) =>
  ((225 - MathUtils.radToDeg(angle)) * 72) / 270;

// Points per rim of the case outline.
const OUTLINE = 32;

// Convex hull of screen points, in order (monotone chain).
function hull(points: [number, number][]) {
  points.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: number[], a: number[], b: number[]) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list: [number, number][]) => {
    const out: [number, number][] = [];
    for (const p of list) {
      while (out.length > 1 && cross(out.at(-2)!, out.at(-1)!, p) <= 0)
        out.pop();
      out.push(p);
    }
    out.pop();
    return out;
  };
  return [...half(points), ...half([...points].reverse())];
}

function find(root: Object3D, name: string) {
  const object = root.getObjectByName(name);
  if (!object) throw new Error(`Missing ${name}`);
  return object;
}

// Builds what the Time section's timeline drives: backdrop, watch pose,
// hands, camera; update() returns where the callouts point on screen.
function createRig(
  scene: Object3D,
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
  const shadow = find(scene, "roll_shadow");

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
  const tip = new Vector3(0, 0, -HAND_TIP);
  const index = new Vector3(...watchPoint("index"));
  const reservePoint = new Vector3(...watchPoint("reserve"));
  let turn = NaN;

  // The case as a cylinder in the watch frame (mm): bezel and middle.
  watch.updateWorldMatrix(true, true);
  const toWatch = watch.matrixWorld.clone().invert();
  const bounds = (name: string) => {
    const box = new Box3();
    find(watch, name).traverse((object) => {
      const mesh = object as Mesh;
      if (!mesh.isMesh) return;
      mesh.geometry.computeBoundingBox();
      box.union(
        mesh.geometry
          .boundingBox!.clone()
          .applyMatrix4(toWatch.clone().multiply(mesh.matrixWorld)),
      );
    });
    return box;
  };
  const bezel = bounds("bezel");
  const middle = bounds("case_middle");
  const radius = Math.max(
    bezel.max.x,
    -bezel.min.x,
    middle.max.x,
    -middle.min.x,
  );
  const rim = [middle.min.y, bezel.max.y].flatMap((y) =>
    Array.from({ length: OUTLINE }, (_, i) => {
      const a = (i / OUTLINE) * Math.PI * 2;
      return new Vector3(radius * Math.sin(a), y, radius * Math.cos(a));
    }),
  );

  const project = (local: Vector3, object: Object3D): [number, number] => {
    point.copy(local);
    object.localToWorld(point).project(camera);
    const { width, height } = size.current;
    return [((point.x + 1) / 2) * width, ((1 - point.y) / 2) * height];
  };

  return {
    reserve: reserveHours(reserveHand.userData.angle_in_file_rad),
    update(s: TimeState): Callouts {
      roll.position.y = shadow.position.y = -s.sink * drop;
      roll.visible = shadow.visible = s.fade < 1;
      rollFade.value = 1 - s.fade;

      settle.position.copy(to.position).multiplyScalar(s.settle);
      settle.quaternion.slerpQuaternions(identity, to.quaternion, s.settle);
      settle.scale.lerpVectors(one, to.scale, s.settle);
      if (s.turn !== turn) {
        turn = s.turn;
        spin.rotation.y = MathUtils.degToRad(turn);
        const k = MathUtils.lerp(
          ENV_INTENSITY.front,
          ENV_INTENSITY.back,
          turn / 180,
        );
        for (const [material, gain] of materials)
          material.envMapIntensity = k * gain;
      }

      // The hand only ever moves forward to the visitor's time.
      const ahead = (((s.local - fileReading) % 12) + 12) % 12;
      const reading = fileReading + ahead * s.toLocal + s.advance;
      hand.quaternion.setFromAxisAngle(Y, -reading * HOUR);
      reserveHand.quaternion.setFromAxisAngle(Y, reserveAngle(s.reserve));

      // Camera: polar off the dial's normal, towards the hour `azimuth`.
      const polar = MathUtils.degToRad(s.polar);
      const azimuth = s.azimuth * HOUR;
      aim.set(s.px, s.py, s.pz).applyMatrix4(atRest);
      dir
        .copy(axes.three)
        .multiplyScalar(Math.sin(azimuth))
        .addScaledVector(axes.twelve, Math.cos(azimuth));
      offset
        .copy(dir)
        .multiplyScalar(Math.sin(polar))
        .addScaledVector(axes.normal, Math.cos(polar));
      camera.position.copy(aim).addScaledVector(offset, s.distance);
      camera.up
        .copy(axes.twelve)
        .multiplyScalar(Math.cos(polar))
        .addScaledVector(axes.normal, Math.sin(polar));
      camera.lookAt(aim);
      framing.center = s.center;
      framing.x = s.x;
      framing.y = s.y;
      frame(camera, size.current.width, size.current.height);
      camera.updateMatrixWorld();

      settle.updateWorldMatrix(true, true);
      invalidate();
      return {
        targets: [
          project(tip, hand),
          project(index, watch),
          project(reservePoint, watch),
        ],
        outline: hull(rim.map((p) => project(p, watch))),
      };
    },
  };
}

// Inside the canvas: offers the rig to the Time section once the roll is open.
export function TimeRig() {
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera as PerspectiveCamera);
  const invalidate = useThree((s) => s.invalidate);
  const canvas = useThree((s) => s.size);
  const size = useRef(canvas);
  const opened = useIntro((s) => reached(s.stage, "opened"));

  useLayoutEffect(() => {
    size.current = canvas;
  }, [canvas]);

  useLayoutEffect(() => {
    if (!opened || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    setTimeRig(createRig(scene, camera, size, invalidate));
    return () => setTimeRig(null);
  }, [opened, scene, camera, invalidate]);

  return null;
}
