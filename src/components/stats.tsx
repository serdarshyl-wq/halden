import { DATA_TEXT } from "./data-text";

const LABEL =
  "font-mono text-[0.8125rem] font-[450] tracking-[0.2em] text-fg/50 uppercase";

// In a scene the row sits along the foot, spread across the content's
// width; without one, four columns.
export const STATS_PLACE = {
  scene: "absolute inset-x-[8vw] bottom-[8svh] flex justify-between",
  stack: "mt-20 grid grid-cols-4 gap-8",
};

// `spoken`: a label only assistive tech hears, where none shows.
type Stat = {
  value: number | string;
  unit: string;
  label: string;
  spoken?: string;
};

// A section's figures: each value over its label. Numbers count up
// (data-count's data-text, driven by the section's timeline; read whole
// from their sr-only copy); text shows as it is.
export function Stats({
  stats,
  className,
}: {
  stats: readonly Stat[];
  className: string;
}) {
  return (
    <dl data-stats className={className}>
      {stats.map((stat) => (
        <div
          key={stat.label}
          data-stat
          className="stat flex flex-col-reverse items-start gap-3"
        >
          <dt className={`stat-label min-h-lh ${LABEL}`}>
            {stat.label}
            {stat.spoken && <span className="sr-only">{stat.spoken}</span>}
          </dt>
          <dd className="stat-value flex items-baseline gap-2 text-[3.5rem] leading-none font-[500] tracking-[-0.02em]">
            {typeof stat.value === "number" ? (
              <>
                <span
                  data-count
                  aria-hidden
                  data-text={stat.value}
                  className={DATA_TEXT}
                />
                <span className="sr-only">{stat.value}</span>
              </>
            ) : (
              <span>{stat.value}</span>
            )}
            {stat.unit && (
              <>
                {" "}
                <span className="stat-unit text-[1.25rem] font-[450] tracking-normal">
                  {stat.unit}
                </span>
              </>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}
