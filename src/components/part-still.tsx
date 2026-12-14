import { getImageProps } from "next/image";
import { PHONE } from "@/config/layout";

// Each still twice in /images/parts: the wide frame, and the phone
// layout's upright one (`-phone`).
const WIDE = { width: 3840, height: 2160 };
const TALL = { width: 1170, height: 2532 };
// How the wide frame fills the screen: from its right (the watch right of
// the text), from its middle, or whole across its width (the text placed
// by the frame's measure).
const FIT = {
  right: "object-cover object-right",
  center: "object-cover",
  whole: "object-contain",
};
type Fit = keyof typeof FIT;

function Frame({
  name,
  alt,
  fit,
  hidden,
}: {
  name: string;
  alt: string;
  fit: Fit;
  hidden: boolean;
}) {
  const at = `/images/parts/${name}`;
  const { srcSet: tallSet } = getImageProps({
    src: `${at}-phone.webp`,
    ...TALL,
    alt,
    sizes: "100vw",
  }).props;
  const { props } = getImageProps({
    src: `${at}.webp`,
    ...WIDE,
    alt,
    sizes: "100vw",
  });
  return (
    <picture className={`absolute inset-0 -z-10 ${hidden ? "opacity-0" : ""}`}>
      <source media={PHONE} srcSet={tallSet} />
      <img
        {...props}
        alt={alt}
        className={`size-full ${FIT[fit]} [mask-image:linear-gradient(to_bottom,transparent,black_18%,black_82%,transparent)] phone:object-cover phone:object-center`}
      />
    </picture>
  );
}

// A part's last frame in the scene, taken from it, under the part's text
// where the scene leaves it (reduced motion, no WebGL). Its ground is the
// page's, so only the watch shows; where the frame cut it, it fades into
// the page. Of a `set` (its finishes) the rest load unseen under it, so a
// finish chosen turns it at once, with the page's theme.
export function PartStill({
  name,
  set = [name],
  alt,
  fit = "right",
}: {
  name: string;
  set?: string[];
  alt: string;
  fit?: Fit;
}) {
  return set.map((each) => (
    <Frame
      key={each}
      name={each}
      alt={each === name ? alt : ""}
      fit={fit}
      hidden={each !== name}
    />
  ));
}
