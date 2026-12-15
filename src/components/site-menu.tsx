"use client";

import { useLenis } from "lenis/react";
import {
  type CSSProperties,
  type MouseEventHandler,
  type RefObject,
  useEffect,
  useState,
} from "react";
import { PHONE } from "@/config/layout";
import { DATA_TEXT } from "./data-text";

type Item = { label: string; href: string };

// While the menu is open the page under it is inert and still, and the
// header's parts drop the tones they take from the scene for the panel's.
// Any link in the header (the menu's, the H, Reserve), Escape or a change
// to the desktop layout closes it; the page moves again before a link's
// glide starts.
export function useMenu(header: RefObject<HTMLElement | null>) {
  const [open, setOpen] = useState(false);
  const lenis = useLenis();

  useEffect(() => {
    if (!open) return;
    const root = header.current!;
    const main = document.querySelector("main")!;
    const layout = matchMedia(PHONE);
    const close = () => {
      lenis?.start();
      setOpen(false);
    };
    const onClick = (event: MouseEvent) => {
      if ((event.target as Element).closest("a")) close();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      close();
      root.querySelector<HTMLElement>("[aria-controls=site-menu]")!.focus();
    };
    const tones = [...root.querySelectorAll<HTMLElement>("[data-tone]")].map(
      (el) => [el, el.style.getPropertyValue("--theme")] as const,
    );
    for (const [el] of tones) el.style.removeProperty("--theme");
    main.inert = true;
    lenis?.stop();
    root.addEventListener("click", onClick, true);
    addEventListener("keydown", onKey);
    layout.addEventListener("change", close);
    return () => {
      for (const [el, theme] of tones) {
        if (theme) el.style.setProperty("--theme", theme);
      }
      main.inert = false;
      lenis?.start();
      root.removeEventListener("click", onClick, true);
      removeEventListener("keydown", onKey);
      layout.removeEventListener("change", close);
    };
  }, [open, lenis, header]);

  return [open, setOpen] as const;
}

// "Menu", and "Close" while open, each rising through a one-line window;
// padded out to a 44px target.
const LABEL =
  "[grid-area:1/1] transition-[translate] duration-500 ease-(--header-ease) motion-reduce:transition-none";

export function MenuToggle({
  open,
  onToggle,
  focus,
}: {
  open: boolean;
  onToggle: () => void;
  focus: string;
}) {
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-controls="site-menu"
      onClick={onToggle}
      className={`group/toggle pointer-events-auto -m-3.5 p-3.5 text-fg uppercase opacity-70 transition-opacity duration-300 hover:opacity-100 aria-expanded:opacity-100 ${focus}`}
    >
      <span className="grid overflow-hidden">
        <span
          className={`${LABEL} group-aria-expanded/toggle:-translate-y-full`}
        >
          Menu
        </span>
        <span
          aria-hidden
          data-text="Close"
          className={`${LABEL} translate-y-full group-aria-expanded/toggle:translate-y-0 ${DATA_TEXT}`}
        />
      </span>
    </button>
  );
}

// A device's styles show it and size its words. It fades in while each word
// slides in from the left of its window, one after another, the current
// section's rule drawn with it; closing, it fades and the words go back
// unseen.
const PANEL =
  "site-menu group/menu fixed inset-0 -z-10 hidden flex-col justify-center bg-bg px-(--edge) font-primary leading-none font-medium tracking-[-0.02em] opacity-0 transition-opacity duration-(--menu-fade) ease-(--header-ease) [--menu-fade:0.5s] data-open:pointer-events-auto data-open:opacity-100 motion-reduce:transition-none";
const IN =
  "duration-0 delay-(--menu-fade) ease-(--header-ease) group-data-open/menu:duration-(--header-duration) group-data-open/menu:delay-[calc(var(--i)*var(--header-step))] motion-reduce:transition-none";
const LINK =
  "relative inline-block text-fg opacity-70 transition-opacity duration-300 hover:opacity-100 aria-[current]:opacity-100 after:absolute after:inset-x-0 after:bottom-0 after:h-px after:origin-left after:scale-x-0 after:bg-accent-text after:transition-transform after:duration-0 after:delay-(--menu-fade) after:ease-(--header-ease) group-data-open/menu:aria-[current]:after:scale-x-100 group-data-open/menu:after:duration-(--header-duration) group-data-open/menu:after:delay-[calc(var(--i)*var(--header-step))] motion-reduce:after:transition-none";
const WINDOW =
  "inline-block overflow-hidden py-[0.2em] -my-[0.2em] align-bottom";
const WORD = `inline-block -translate-x-[105%] transition-[translate] group-data-open/menu:translate-x-0 ${IN}`;

export function MenuPanel({
  open,
  items,
  active,
  onGo,
  focus,
}: {
  open: boolean;
  items: Item[];
  active?: string;
  onGo: MouseEventHandler<HTMLAnchorElement>;
  focus: string;
}) {
  return (
    <nav
      id="site-menu"
      aria-label="Menu"
      data-open={open || undefined}
      inert={!open}
      className={PANEL}
    >
      <ul className="site-menu-list flex flex-col items-start">
        {items.map((item, i) => (
          <li key={item.href} style={{ "--i": i } as CSSProperties}>
            <a
              href={item.href}
              aria-current={item.href === `#${active}` || undefined}
              onClick={onGo}
              className={`${LINK} ${focus}`}
            >
              <span className={WINDOW}>
                <span className={WORD}>{item.label}</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
