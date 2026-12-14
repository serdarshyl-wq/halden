"use client";

import type Lenis from "lenis";
import Link from "next/link";
import {
  type CSSProperties,
  type MouseEventHandler,
  useEffect,
  useRef,
  useState,
} from "react";
import { INTRO } from "@/config/intro";
import { getComparison, getFinish, useFinish } from "@/lib/finish-store";
import { reached, useIntro } from "@/lib/intro-store";
import { useReserveLink } from "@/lib/reserve";
import { glide, useScrollLink } from "@/lib/scroll-link";
import { MARK_BOX } from "@/lib/mark-path";
import { PEN_PAD } from "@/lib/pen";
import { Button } from "./button";
import { HaldenMark } from "./halden-mark";
import { MarkPen } from "./mark-pen";
import { ReserveLabel } from "./reserve-label";
import { MenuPanel, MenuToggle, useMenu } from "./site-menu";

const { header } = INTRO;

// `order` is each item's place in the drop, counted outward from the H.
const LEFT = [
  { label: "Time", href: "#time" },
  { label: "Movement", href: "#movement" },
  { label: "Bracelet", href: "#bracelet" },
].map((item, i, all) => ({ ...item, order: all.length - 1 - i }));
const RIGHT = [
  { label: "Finishes", href: "#finishes" },
  { label: "Specs", href: "#specs" },
].map((item, i) => ({ ...item, order: i }));
const RESERVE = { label: "Reserve", href: "#reserve", order: RIGHT.length };

// The header row is 2.5rem tall under a 2.25rem pad, so the H's centre sits
// 3.5rem down. Through the intro it is centred in the panel under the line,
// markScale times its 1.75rem (a device's styles may size it otherwise).
const STYLE = {
  "--mark-scale": header.markScale,
  "--mark-drop": "calc((var(--horizon) + 100svh) / 2 - 3.5rem)",
  "--mark-ease": header.markEase,
  "--mark-aspect": MARK_BOX.width / MARK_BOX.height,
  "--pen-pad": `${PEN_PAD}px`,
  "--header-ease": header.ease,
} as CSSProperties;

const FOCUS =
  "focus-visible:outline-1 focus-visible:outline-offset-8 focus-visible:outline-accent";
// The current section's link at full strength, an accent rule drawn under it.
// Hover fades opacity, not colour: the colour follows the scrubbed theme.
const LINK = `relative text-fg opacity-70 transition-opacity duration-300 hover:opacity-100 aria-[current]:opacity-100 after:absolute after:inset-x-0 after:-bottom-2 after:h-px after:origin-left after:scale-x-0 after:bg-accent after:transition-transform after:duration-500 after:ease-(--header-ease) aria-[current]:after:scale-x-100 ${FOCUS}`;

// Hero state by default (and with reduced motion); the intro variant holds
// the H large under the line and the links above the page.
const DROP =
  "transition-[translate] duration-(--header-duration) ease-(--header-ease) delay-[calc(var(--order)*var(--header-step))] motion-reduce:transition-none intro:-translate-y-28";
// Drawn large and shrunk in place, so it is never scaled up: by its header
// height over its drawn one (atan2 divides the lengths). The pen's canvas
// sits on the mark, padded so the stroke is not clipped.
const SIZE =
  "[--mark-h:calc(1.75rem*var(--mark-scale))] [--mark-shrink:tan(atan2(1.75rem,var(--mark-h)))]";
const PLACE =
  "absolute top-1/2 left-1/2 max-w-none -translate-1/2 scale-(--mark-shrink) transition-[translate,scale] duration-(--mark-duration) ease-(--mark-ease) motion-reduce:transition-none intro:translate-y-[calc(-50%+var(--mark-drop))] intro:scale-100";
const MARK = `${PLACE} h-(--mark-h) w-auto`;
const PEN = `${PLACE} h-[calc(var(--mark-h)+2*var(--pen-pad))] w-[calc(var(--mark-h)*var(--mark-aspect)+2*var(--pen-pad))] opacity-0 intro:opacity-100`;

const order = (n: number) => ({ "--order": n }) as CSSProperties;
const layout = (seated: boolean) => (seated ? "hero" : "intro");

// The section under the top of the viewport, by its id (the later one
// where pinned sections overlap), and its own theme: a light section sets
// one when the page does not scrub it, a part's screen over its still
// (data-still) has its own (its --theme, 1 light). Read again when a
// finish is chosen: it turns the theme where it is chosen (Specs).
function useActiveSection() {
  const [active, setActive] = useState<{ id: string; theme?: string }>();
  const finish = useFinish();
  const read = useRef(() => {});

  useEffect(() => {
    const sections = [...LEFT, ...RIGHT]
      .map(({ href }) => document.getElementById(href.slice(1)))
      .filter((section) => section !== null);
    const stills = [...document.querySelectorAll<HTMLElement>("[data-still]")];
    const inView = new Set<Element>();
    read.current = () => {
      const section = sections.findLast((s) => inView.has(s));
      const still = stills.find((s) => inView.has(s));
      const theme = still
        ? getComputedStyle(still).getPropertyValue("--theme").trim() === "1"
          ? "light"
          : undefined
        : section?.dataset.theme;
      setActive(section && { id: section.id, theme });
    };
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) inView.add(entry.target);
          else inView.delete(entry.target);
        }
        read.current();
      },
      { rootMargin: "0px 0px -99% 0px" },
    );
    for (const part of [...sections, ...stills]) observer.observe(part);
    return () => observer.disconnect();
  }, []);

  useEffect(() => read.current(), [finish]);

  return active;
}

// Up or down to a link's section (the top for the H), the scenes between
// playing through; with reduced motion, there at once. Specs, before a
// finish is chosen, to where it is chosen.
function toSection(lenis: Lenis | undefined, link: HTMLAnchorElement) {
  const to = () => {
    const choose =
      link.hash === "#specs" && !getFinish() ? getComparison() : undefined;
    const section = link.hash && document.querySelector(link.hash);
    return (
      choose ?? (section ? section.getBoundingClientRect().top + scrollY : 0)
    );
  };
  if (lenis) glide(lenis, to);
  else scrollTo(0, to());
}

function Links({
  items,
  active,
  onClick,
}: {
  items: typeof LEFT;
  active?: string;
  onClick: MouseEventHandler<HTMLAnchorElement>;
}) {
  return items.map((item) => (
    <li
      key={item.href}
      className={`header-link ${DROP}`}
      style={order(item.order)}
    >
      <a
        href={item.href}
        aria-current={item.href === `#${active}` || undefined}
        onClick={onClick}
        className={LINK}
      >
        {item.label}
      </a>
    </li>
  ));
}

// Above the intro, so the H shows over its panels. Each link group sits at
// the centre of its half of the page; the H at the middle. A device's styles
// may move the links into the menu (hidden here) and show its toggle.
export function SiteHeader() {
  const bar = useRef<HTMLElement>(null);
  const [open, setOpen] = useMenu(bar);
  const risen = useIntro((s) => reached(s.stage, "open"));
  const seated = useIntro((s) => reached(s.stage, "revealed"));
  const pace = useIntro((s) => s.pace);
  const active = useActiveSection();
  const toReserve = useReserveLink();
  const go = useScrollLink(toSection);
  const style = {
    ...STYLE,
    "--mark-duration": `${INTRO.titleMove.rest * pace}s`,
    "--header-duration": `${header.duration * pace}s`,
    "--header-step": `${header.step * pace}s`,
  } as CSSProperties;

  return (
    <header
      ref={bar}
      style={style}
      data-theme={active?.theme}
      data-tone
      className={`site-header pointer-events-none fixed inset-x-0 top-0 z-50 pt-9 font-mono text-[0.8125rem] font-[450] tracking-[0.2em] uppercase ${SIZE}`}
    >
      <nav
        aria-label="Primary"
        className="relative grid h-10 grid-cols-2 items-center [&_a]:pointer-events-auto"
      >
        <ul
          data-layout={layout(seated)}
          data-tone="left"
          inert={!seated}
          className="header-left flex items-center justify-center gap-12"
        >
          <li
            className={`header-menu hidden ${DROP}`}
            style={order(LEFT.length)}
          >
            <MenuToggle
              open={open}
              onToggle={() => setOpen(!open)}
              focus={FOCUS}
            />
          </li>
          <Links items={LEFT} active={active?.id} onClick={go} />
        </ul>
        <Link
          href="/"
          aria-label="Halden"
          onClick={go}
          data-layout={layout(risen)}
          data-tone="mark"
          className={`absolute top-1/2 left-1/2 aspect-[603/568] h-7 -translate-1/2 text-fg transition-opacity duration-300 hover:opacity-70 ${FOCUS}`}
        >
          <HaldenMark className={MARK} />
          <MarkPen className={PEN} />
        </Link>
        <ul
          data-layout={layout(seated)}
          data-tone="right"
          inert={!seated}
          className="header-right flex items-center justify-center gap-12"
        >
          <Links items={RIGHT} active={active?.id} onClick={go} />
          <li className={DROP} style={order(RESERVE.order)}>
            <Button
              href={RESERVE.href}
              onClick={toReserve}
              className="header-reserve"
            >
              <ReserveLabel own={RESERVE.label} />
            </Button>
          </li>
        </ul>
      </nav>
      <MenuPanel
        open={open}
        items={[...LEFT, ...RIGHT]}
        active={active?.id}
        onGo={go}
        focus={FOCUS}
      />
    </header>
  );
}
