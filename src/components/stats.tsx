const LABEL =
  "font-mono text-[0.8125rem] font-[450] tracking-[0.2em] text-fg/50 uppercase";

// In a scene the row sits along the foot, spread across the content's
// width; without one, four columns.
export const STATS_PLACE = {
  scene: "absolute inset-x-[8vw] bottom-[8svh] flex justify-between",
  stack: "mt-20 grid grid-cols-4 gap-8",
};

type Stat = { value: number | string; unit: string; label: string };

// A section's figures: each value over its label. Numbers count up
// (data-count, driven by the section's timeline); text shows as it is.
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
          <dt className={`stat-label min-h-lh ${LABEL}`}>{stat.label}</dt>
          <dd className="stat-value flex items-baseline gap-2 text-[3.5rem] leading-none font-[500] tracking-[-0.02em]">
            {typeof stat.value === "number" ? (
              <>
                <span data-count aria-hidden>
                  {stat.value}
                </span>
                <span className="sr-only">{stat.value}</span>
              </>
            ) : (
              <span>{stat.value}</span>
            )}
            {stat.unit && (
              <span className="stat-unit text-[1.25rem] font-[450] tracking-normal">
                {stat.unit}
              </span>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}
