import {
  MathUtils,
  type Mesh,
  type Object3D,
  Quaternion,
  Vector3,
} from "three";
import { MOVEMENT, woundAt } from "@/config/movement";
import type { MovementState } from "@/lib/scene-rig";

const TURN = Math.PI * 2;
const Y = new Vector3(0, 1, 0);
const { wind, train, balance: BALANCE } = MOVEMENT;
const clamp = (t: number) => Math.min(Math.max(t, 0), 1);
const smooth = (t: number) => {
  const k = clamp(t);
  return k * k * (3 - 2 * k);
};

function find(root: Object3D, name: string) {
  const object = root.getObjectByName(name);
  if (!object) throw new Error(`Missing ${name}`);
  return object;
}

// A part turned about its spin axis (local y for every movement part, and
// the crown), from where it rests.
function spinner(root: Object3D, name: string) {
  const node = find(root, name);
  const rest = node.quaternion.clone();
  const turn = new Quaternion();
  return (angle: number) => {
    turn.setFromAxisAngle(Y, angle);
    node.quaternion.copy(rest).multiply(turn);
  };
}

// Parts lifted along the movement's own axis, out of the back.
function lifter(movement: Object3D, names: readonly string[]) {
  const parts = movement.children.filter((child) =>
    names.some((name) => child.name.startsWith(name)),
  );
  const rest = parts.map((part) => part.position.y);
  return (mm: number) =>
    parts.forEach((part, i) => (part.position.y = rest[i] + mm));
}

// The calibre at work, all from the section's state: scroll winds it (the
// ratchet only ever forward, held by the click), wakes the train wheel by
// wheel and starts the balance; time (tick) runs what is running. Rates
// and ratios from the model notes; `timeScale` slows it all.
export function createMechanism(watch: Object3D) {
  const movement = find(watch, "movement");
  const ratchet = spinner(movement, "wheel_ratchet");
  const crownWheel = spinner(movement, "wheel_crown");
  const crownLower = spinner(movement, "wheel_crown_lower");
  const crown = spinner(watch, "crown");
  const click = spinner(movement, "click");
  const lift = lifter(movement, train.bridge.parts);

  // The train from the escape wheel up: turns per escape-wheel turn, each
  // the other way to the wheel driving it.
  let factor = 1;
  let sense: number = wind.direction;
  const wheels = [
    { name: train.escape, factor, sense },
    ...[...train.gears].reverse().map(([name, teeth, pinion]) => {
      factor *= pinion / teeth;
      sense = -sense;
      return { name, factor, sense };
    }),
  ].map((wheel) => ({
    ...wheel,
    turn: spinner(movement, wheel.name),
    wake: train.wake[wheel.name as keyof typeof train.wake],
    level: 0,
    turns: 0,
  }));

  const balance = find(movement, "balance_wheel");
  const swing = spinner(movement, "balance_wheel");
  const pallet = spinner(movement, "pallet_fork");
  // The hairspring's breathing, on each of its primitives.
  const springs: Mesh[] = [];
  find(movement, "hairspring").traverse((object) => {
    if ((object as Mesh).morphTargetDictionary) springs.push(object as Mesh);
  });
  const amplitude = balance.userData.amplitude_rad as number;
  const frequency = balance.userData.frequency_hz as number;
  // Half a tooth a beat, two beats a swing.
  const steps = 2 * train.escapeTeeth;
  const escapeRate = frequency / train.escapeTeeth;

  let wound = 0;
  let ratchetTurns = 0;
  let windingAt = -1;
  let lifted = 0;
  let onBack = false;
  let waking = new Set<string>();
  let stillAt = -1;
  let clock = 0;
  // At rest at the end of a swing, the fork banked.
  let theta = Math.PI / 2;
  let size = 0;
  let frozen = true;
  let beats = 0;

  // The escapement: beats past, as the balance crosses its centre, each
  // eased over the impulse; the fork flips at each.
  const escapement = () => {
    const u = theta / Math.PI;
    const c = Math.round(u);
    const s = smooth((u - c) / BALANCE.impulse + 0.5);
    pallet(BALANCE.pallet * (c % 2 ? -1 : 1) * (2 * s - 1));
    return c - 0.5 + s;
  };

  const mechanism = {
    timeScale: 1,
    // The balance as drawn: its swing (−1 to 1 of the amplitude) and the
    // beats so far.
    swing: 0,
    beat: 0,

    // What moves now, by part, for ?debug=movement.
    active() {
      return [
        ...(clock - windingAt < 0.2
          ? ["crown", "wheel_crown", "wheel_ratchet", "click"]
          : []),
        ...(lifted > 0 ? [`train bridge +${lifted.toFixed(1)} mm`] : []),
        ...wheels.filter((wheel) => wheel.level > 0).map((wheel) => wheel.name),
        ...(frozen ? [] : ["pallet", "balance"]),
      ];
    },

    // From the section's state; scroll-driven parts move here.
    // Off the back (`shown` false) the balance is left at rest.
    set(m: MovementState, shown = true) {
      const { path } = m;
      const w = woundAt(path);
      if (w > wound) ratchetTurns += (w - wound) * wind.turns;
      if (w !== wound) windingAt = clock;
      wound = w;
      const teeth = ratchetTurns * wind.ratchet;
      ratchet(wind.direction * ratchetTurns * TURN);
      const crownTurns = (ratchetTurns * wind.ratchet) / wind.crownWheel;
      crownWheel(-wind.direction * crownTurns * TURN);
      crownLower(-wind.direction * crownTurns * TURN);
      crown(
        w * wind.turns * (wind.ratchet / wind.crownWheel) * wind.crown * TURN,
      );
      click(wind.click * (teeth - Math.floor(teeth)));

      const { at, length, lift: mm } = train.bridge;
      lifted =
        mm *
        Math.min(
          smooth((path - at[0]) / length),
          1 - smooth((path - at[1]) / length),
        );
      lift(lifted);

      // The balance runs on the back before the lid lifts, and from its
      // first beat on (tick); at its stop all stands still first.
      onBack = shown && m.back >= BALANCE.from && !m.lid && !path;
      const atBalance = path >= BALANCE.beat;
      if (!atBalance) stillAt = -1;
      else if (stillAt < 0) {
        stillAt = clock;
        if (frozen) for (const wheel of wheels) wheel.level = 0;
      }
      waking = new Set(
        atBalance
          ? []
          : wheels.filter((wheel) => path >= wheel.wake).map((w) => w.name),
      );
    },

    // Advances what runs by `delta` s of real time; true while anything
    // moves.
    tick(delta: number) {
      clock += delta;
      const running =
        onBack || (stillAt >= 0 && clock - stillAt >= BALANCE.pause);
      const dt = delta * mechanism.timeScale;
      const target = running ? amplitude : 0;
      const rate = target > size ? BALANCE.rise : BALANCE.fall;
      size += (target - size) * (1 - Math.exp(-dt / rate));
      if (running) frozen = false;
      if (!frozen) {
        const before = theta;
        theta += TURN * frequency * dt;
        // Run down: stops at the end of a swing, so the fork is banked.
        if (!running && size < 0.01) {
          const end = (Math.floor(before / Math.PI - 0.5) + 1.5) * Math.PI;
          if (theta >= end) {
            theta = end;
            size = 0;
            frozen = true;
            for (const wheel of wheels) wheel.level = 0;
          }
        }
      }
      const a = size * Math.sin(theta);
      swing(a);
      mechanism.swing = a / amplitude;
      for (const spring of springs) {
        const morph = spring.morphTargetDictionary!;
        const weights = spring.morphTargetInfluences!;
        weights[morph.breathe_open] = clamp(a / amplitude);
        weights[morph.breathe_close] = clamp(-a / amplitude);
      }

      // Beat by beat while the balance swings; otherwise the woken wheels
      // at the train's own rate.
      const now = escapement();
      const beating = !frozen;
      const turned = beating
        ? (now - beats) / steps
        : escapeRate * train.rate * dt;
      beats = now;
      mechanism.beat = now;
      // Frames go on while the stop waits for the first beat.
      let moving = beating || (stillAt >= 0 && !running);
      for (const wheel of wheels) {
        const on = beating ? 1 : waking.has(wheel.name) ? 1 : 0;
        wheel.level = beating
          ? 1
          : MathUtils.damp(wheel.level, on, 4 / train.spinUp, delta);
        if (Math.abs(wheel.level - on) < 0.001) wheel.level = on;
        wheel.turns += turned * wheel.level;
        wheel.turn(wheel.sense * wheel.factor * wheel.turns * TURN);
        moving ||= wheel.level > 0;
      }
      return moving;
    },
  };
  return mechanism;
}
