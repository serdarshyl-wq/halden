import Link from "next/link";
import { HaldenMark } from "./halden-mark";

const LEFT = [
  { label: "Time", href: "#time" },
  { label: "Movement", href: "#movement" },
  { label: "Bracelet", href: "#bracelet" },
];
const RIGHT = [
  { label: "Finishes", href: "#finishes" },
  { label: "Specs", href: "#specs" },
];
const RESERVE = { label: "Reserve", href: "#reserve" };

const FOCUS =
  "focus-visible:outline-1 focus-visible:outline-offset-8 focus-visible:outline-accent";
const LINK = `text-white/70 transition-colors duration-300 hover:text-white ${FOCUS}`;

function Links({ items }: { items: typeof LEFT }) {
  return items.map((item) => (
    <li key={item.href}>
      <a href={item.href} className={LINK}>
        {item.label}
      </a>
    </li>
  ));
}

// Above the intro, so the mark stays put while the intro opens. Each link
// group sits at the centre of its half of the page; the mark at the middle.
export function SiteHeader() {
  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-50 pt-9 font-mono text-[0.8125rem] font-[450] tracking-[0.2em] uppercase max-md:pt-7">
      <nav
        aria-label="Primary"
        className="relative grid grid-cols-2 items-center [&_a]:pointer-events-auto"
      >
        <ul className="flex items-center justify-center gap-12">
          <Links items={LEFT} />
        </ul>
        <Link
          href="/"
          aria-label="Halden"
          className={`absolute top-1/2 left-1/2 -translate-1/2 text-white transition-opacity duration-300 hover:opacity-70 ${FOCUS}`}
        >
          <HaldenMark className="h-7 w-auto max-md:h-6" />
        </Link>
        <ul className="flex items-center justify-center gap-12">
          <Links items={RIGHT} />
          <li>
            <a
              href={RESERVE.href}
              className={`block border border-accent py-[0.95em] pr-[1.4em] pl-[1.6em] leading-none text-white transition-colors duration-300 hover:bg-accent hover:text-ink ${FOCUS}`}
            >
              {RESERVE.label}
            </a>
          </li>
        </ul>
      </nav>
    </header>
  );
}
