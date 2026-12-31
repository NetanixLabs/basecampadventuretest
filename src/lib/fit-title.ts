import { Children, isValidElement, type CSSProperties, type ReactNode } from "react";

/** The widest title on the site needs 0.515 em per letter in the headline font (measured on all trips and guides). */
const EM_PER_LETTER = 0.52;
/** Up to this many letters a title fits on one line of a phone at `SMALL`. */
const PHONE_LINE = 34;
const SMALL = "1.35rem";

/** The plain words of a heading made of text and <Accent> parts. */
export function textOf(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return Children.toArray(node).map(textOf).join("");
  return isValidElement<{ children?: ReactNode }>(node) ? textOf(node.props.children) : "";
}

/**
 * Keeps a title on one line: the usual size, or as much smaller as the title
 * needs to fit `width`. Only titles too long for a phone still take two lines
 * there. `width` is the room for the title: 100cqw inside a size container, or
 * an expression in vw.
 */
export function fitTitle(text: string, usual: string, { width = "100cqw" }: { width?: string } = {}): CSSProperties {
  const letters = Math.max(text.trim().length, 1);
  // Two lines on a phone: a normal headline, or a smaller one for very long titles.
  const least = letters <= PHONE_LINE ? SMALL : letters <= 50 ? "1.75rem" : "1.5rem";
  return { fontSize: `max(${least}, min(${usual}, calc(${width} / ${(letters * EM_PER_LETTER).toFixed(2)})))` };
}

/**
 * Notes the length of each <h2> of a written text, so globals.css can fit the
 * long ones on one line (`--letters`). Needs an @container around the text.
 */
export function fitHeadings(html: string) {
  return html.replace(/<h2\b([^>]*)>([\s\S]*?)<\/h2>/gi, (all, attrs: string, inner: string) => {
    if (/\bstyle=/i.test(attrs) || /<(?:br|img)\b/i.test(inner)) return all;
    const letters = inner.replace(/<[^>]+>/g, "").replace(/&#?\w+;/g, "x").replace(/\s+/g, " ").trim().length;
    return letters ? `<h2${attrs} style="--letters:${letters}">${inner}</h2>` : all;
  });
}
