import Link from "next/link";
import { HaldenMark } from "./halden-mark";

// Above the intro, so the mark stays put while the intro opens.
export function SiteHeader() {
  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center pt-9 max-md:pt-7">
      <Link
        href="/"
        aria-label="Halden"
        className="pointer-events-auto text-white transition-opacity duration-300 hover:opacity-70 focus-visible:outline-1 focus-visible:outline-offset-8 focus-visible:outline-accent"
      >
        <HaldenMark className="h-7 w-auto max-md:h-6" />
      </Link>
    </header>
  );
}
