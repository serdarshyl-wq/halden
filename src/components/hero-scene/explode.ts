import { MathUtils, type Object3D, Vector3 } from "three";
import { boxInWatch } from "./bounds";

// The model's clear gap between explode layers (model notes, explode).
const MODEL_GAP = 1.2;

type Part = { node: Object3D; rest: Vector3; dir: Vector3; to: number };
// A group as it lands: centre on the watch's axis and reach off it (watch
// mm), the pack travel it lands at.
export type Layer = { y: number; reach: number; at: number };

// A minimum that rounds off over `w`.
function smin(a: number, b: number, w: number) {
  const h = MathUtils.clamp(0.5 + (0.5 * (b - a)) / w, 0, 1);
  return MathUtils.lerp(b, a, h) - w * h * (1 - h);
}

const vector = (value: number[]) => new Vector3().fromArray(value);

// The movement pulled out of the back along the dial's axis, group by group.
// A group names explode layers (movement) or the back's own parts (watch;
// numbered parts by their stem). Movement layers keep the model's offsets
// with the clear gap widened to `gap` mm; the back's parts follow, `gap`
// apart. The pack moves out by `d` mm and leaves each part where it lands,
// easing it in over `soft` mm. The stem line opens on its own axis as the
// first group lands.
export function createExplode(
  watch: Object3D,
  groups: readonly (readonly string[])[],
  { gap, soft }: { gap: number; soft: number },
) {
  const movement = watch.getObjectByName("movement")!;
  const members = groups.map(() => [] as Object3D[]);
  const line: Part[] = [];
  for (const node of movement.children) {
    const layer = node.userData.explode_layer as string;
    const i = groups.findIndex((group) => group.includes(layer));
    if (i >= 0) members[i].push(node);
    else if (node.userData.explode_dir) {
      line.push({
        node,
        rest: node.position.clone(),
        dir: vector(node.userData.explode_dir),
        to: node.userData.explode_dist,
      });
    }
  }
  for (const node of watch.children) {
    const stem = node.name.replace(/_\d+$/, "");
    const i = groups.findIndex((group) => group.includes(stem));
    if (i >= 0) members[i].push(node);
  }

  // Out of the back is down the watch's y; a part's box moves down by `to`.
  const caseMin = boxInWatch(watch, watch.getObjectByName("case_middle")!).min
    .y;
  const dist = (node: Object3D) => node.userData.explode_dist as number;
  const widen = gap - MODEL_GAP;
  const parts: Part[] = [];
  const layers: Layer[] = [];
  let base = 0;
  let edge = caseMin;
  members.forEach((nodes, i) => {
    const boxes = nodes.map((node) => boxInWatch(watch, node));
    const top = Math.max(...boxes.map((box) => box.max.y));
    const inMovement = nodes[0].parent === movement;
    if (i === 0) {
      base = Math.max(...boxes.map((box, j) => box.max.y - dist(nodes[j])));
      base += gap - caseMin;
    }
    const to = nodes.map((node) =>
      inMovement ? base + dist(node) + widen * i : top - edge + gap,
    );
    nodes.forEach((node, j) =>
      parts.push({
        node,
        rest: node.position.clone(),
        dir: inMovement
          ? vector(node.userData.explode_dir)
          : new Vector3(0, -1, 0),
        to: to[j],
      }),
    );
    edge = Math.min(...boxes.map((box, j) => box.min.y - to[j]));
    const high = Math.max(...boxes.map((box, j) => box.max.y - to[j]));
    layers.push({
      y: (edge + high) / 2,
      reach: Math.max(
        ...boxes.map((box) =>
          Math.max(box.max.x, -box.min.x, box.max.z, -box.min.z),
        ),
      ),
      at: Math.max(...to),
    });
  });
  const last = layers[layers.length - 1];

  let shown = NaN;
  return {
    layers,
    // The case's back face (watch y) and the pack's full travel (mm).
    back: caseMin,
    length: last.at + soft,
    set(d: number) {
      if (d === shown) return;
      shown = d;
      for (const part of parts) {
        part.node.position
          .copy(part.rest)
          .addScaledVector(part.dir, smin(d, part.to, soft));
      }
      const open = MathUtils.clamp(d / layers[0].at, 0, 1);
      for (const part of line) {
        part.node.position
          .copy(part.rest)
          .addScaledVector(part.dir, part.to * open);
      }
    },
    // How far a group has landed at pack travel `d` (0–1).
    landed: (layer: Layer, d: number) =>
      MathUtils.clamp((d - layer.at) / soft, 0, 1),
    // The last group's centre at pack travel `d` (watch y).
    lead: (d: number) => last.y + last.at - smin(d, last.at, soft),
  };
}
