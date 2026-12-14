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

// A part's last frame in the scene, taken from it, under the part's text
// where the scene leaves it (reduced motion, no WebGL). Its ground is the
// page's, so only the watch shows; where the frame cut it, it fades into
// the page.
export function PartStill({
  name,
  alt,
  fit = "right",
}: {
  name: string;
  alt: string;
  fit?: keyof typeof FIT;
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
    <picture className="absolute inset-0 -z-10">
      <source media={PHONE} srcSet={tallSet} />
      <img
        {...props}
        alt={alt}
        className={`size-full ${FIT[fit]} [mask-image:linear-gradient(to_bottom,transparent,black_18%,black_82%,transparent)] phone:object-cover phone:object-center`}
      />
    </picture>
  );
}
