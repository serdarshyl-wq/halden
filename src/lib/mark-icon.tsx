import { ImageResponse } from "next/og";
import { MARK_BOX, MARK_PATH } from "./mark-path";

const { x, y, width, height } = MARK_BOX;
// Shares of the side: the H's width, and the corner radius.
const FILL = 0.7;
const RADIUS = 0.18;

// The white H on a rounded black square, `side` pixels.
export function markIcon(side: number) {
  const w = side * FILL;
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        width: "100%",
        height: "100%",
        alignItems: "center",
        justifyContent: "center",
        background: "#000000",
        borderRadius: side * RADIUS,
      }}
    >
      <svg
        viewBox={`${x} ${y} ${width} ${height}`}
        width={w}
        height={(w * height) / width}
      >
        <path fill="#FFFFFF" d={MARK_PATH} />
      </svg>
    </div>,
    { width: side, height: side },
  );
}
