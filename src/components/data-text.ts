// An animation's copy of a text, drawn by CSS from its data-text: outside
// the page's text (as tools that skip ARIA read it), so each phrase is read
// once, from its real copy. Always with aria-hidden.
export const DATA_TEXT = "before:content-[attr(data-text)]";
