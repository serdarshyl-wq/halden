// The phone layout: phones, and tablets held upright (tablets on their side
// take the desktop's). As the `phone` variant in globals.css.
export const PHONE =
  "(width < 48rem), (orientation: portrait) and (width < 80rem)";

// Tablets on their side: the desktop layout, a few things fitted. As the
// `tablet` variant.
export const TABLET = "(orientation: landscape) and (48rem <= width < 80rem)";
