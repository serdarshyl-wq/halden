import content from "@/content/specs.json";

// The page's foot, under the sheet: the concept note.
export function SiteFooter() {
  return (
    <footer className="border-t border-fg/15 px-10 py-8">
      <p className="font-mono text-[0.6875rem] font-[450] tracking-[0.2em] text-fg-muted uppercase">
        {content.footer}
      </p>
    </footer>
  );
}
