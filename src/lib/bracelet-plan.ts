import { BRACELET } from "@/config/bracelet";
import content from "@/content/bracelet.json";

const { camera, stops } = BRACELET;

// The features' stops in the road's order: the feature, the link the
// camera stops over, what its caption points at, its side (right first,
// then left), and its dwell as shares of the travel.
export type Stop = {
  feature: number;
  link: number;
  anchor: (typeof stops.list)[number]["anchor"];
  side: 1 | -1;
  dwell: [number, number];
};

const order = content.features
  .map((_, feature) => ({ feature, ...stops.list[feature] }))
  .sort((a, b) => a.link - b.link);

// The camera's way, as segments of the travel's share and road links:
// the words' stretch, then each stop's slow drift and the move on to the
// next (shared as the distance goes), the last stop ending the way.
type Segment = { at: number; to: number; from: number; link: number };
const segments: Segment[] = [];
const half = stops.drift / 2;
const moves = order
  .slice(1)
  .map((stop, i) => stop.link - order[i].link - stops.drift);
const moving = 1 - stops.title - order.length * stops.dwell;

let share = 0;
const push = (length: number, from: number, link: number) => {
  segments.push({ at: share, to: share + length, from, link });
  share += length;
};

export const STOPS: Stop[] = order.map((stop, i) => {
  const start = i ? order[i - 1].link + half : camera.from;
  const into = stop.link - half;
  const length = i
    ? (moving * moves[i - 1]) / moves.reduce((sum, move) => sum + move, 0)
    : stops.title;
  push(length, start, into);
  const dwell: [number, number] = [share, share + stops.dwell];
  push(stops.dwell, into, i < order.length - 1 ? stop.link + half : camera.to);
  return { ...stop, side: i % 2 ? -1 : 1, dwell };
});

const ease = (t: number) => (1 - Math.cos(Math.PI * t)) / 2;

// The road link under the eye `travel` (0–1) of the way: eased in and out
// of each move, steady through each stop.
export function linkAt(travel: number) {
  const segment =
    segments.find((s) => travel <= s.to) ?? segments[segments.length - 1];
  const t = Math.min(
    Math.max((travel - segment.at) / (segment.to - segment.at), 0),
    1,
  );
  const dwelling = STOPS.some((stop) => stop.dwell[0] === segment.at);
  return (
    segment.from + (segment.link - segment.from) * (dwelling ? t : ease(t))
  );
}
