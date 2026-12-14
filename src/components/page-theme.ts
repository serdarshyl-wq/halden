// The page's theme, dark (0) to light (1). On the root it restyles every
// element, so mid-turn it goes to what is on screen alone: the header, the
// ground (the --bg mix) and the given parts, each a [data-tone] with its own
// text colour, marked turning (their own colour transitions wait). The
// root holds dark meanwhile.
export function setTheme(theme: number, parts: readonly HTMLElement[] = []) {
  const turning = theme > 0 && theme < 1;
  const { body, documentElement: root } = document;
  root.style.setProperty("--theme", turning ? "0" : String(theme));
  for (const el of [document.querySelector("header")!, ...parts]) {
    if (turning) el.style.setProperty("--theme", String(theme));
    else el.style.removeProperty("--theme");
    el.toggleAttribute("data-turning", turning);
  }
  if (turning) {
    body.style.backgroundColor = `color-mix(in oklab, var(--color-ink), var(--color-paper) ${theme * 100}%)`;
  } else {
    body.style.removeProperty("background-color");
  }
}

// Back to the stylesheet's theme.
export function clearTheme() {
  setTheme(0);
  document.documentElement.style.removeProperty("--theme");
}
