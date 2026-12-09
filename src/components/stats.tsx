const LABEL =
  "font-mono text-[0.8125rem] font-[450] tracking-[0.2em] text-fg/50 uppercase";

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
          className="flex flex-col-reverse items-start gap-3"
        >
          <dt className={LABEL}>{stat.label}</dt>
          <dd className="flex items-baseline gap-2 text-[3.5rem] leading-none font-[500] tracking-[-0.02em]">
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
              <span className="text-[1.25rem] font-[450] tracking-normal">
                {stat.unit}
              </span>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}
