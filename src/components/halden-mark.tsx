import { MARK_BOX, MARK_PATH } from "@/lib/mark-path";

const { x, y, width, height } = MARK_BOX;

// Through the intro the pen draws the outline on a canvas above it, then this
// fills in; otherwise it shows filled.
export function HaldenMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox={`${x} ${y} ${width} ${height}`}
      aria-hidden
      className={className}
    >
      <path
        data-mark-fill
        fill="currentColor"
        className="intro:[fill-opacity:0]"
        d={MARK_PATH}
      />
    </svg>
  );
}
