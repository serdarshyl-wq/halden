import content from "@/content/specs.json";

const NOTE =
  "font-mono text-[0.6875rem] font-[450] tracking-[0.2em] text-fg-muted uppercase";

// The page's foot, under the sheet: the concept note, and who made it on
// the right (each on a line of its own where both do not fit).
export function SiteFooter() {
  return (
    <footer className="flex flex-wrap items-baseline justify-between gap-x-10 gap-y-3 border-t border-fg/15 px-10 py-8">
      <p className={NOTE}>{content.footer}</p>
      <a
        href="https://temnyy.dev"
        target="_blank"
        rel="noopener"
        className={`${NOTE} underline decoration-fg/30 underline-offset-4 transition-colors hover:text-fg hover:decoration-fg focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-accent-text motion-reduce:transition-none`}
      >
        Made by Temnyy
      </a>
    </footer>
  );
}
