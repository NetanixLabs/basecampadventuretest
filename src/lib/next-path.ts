/**
 * Where to go after signing in: only a path on the same site ("/bookings/abc"),
 * never another website ("//evil.com", "https://…", "/\evil.com"), and never
 * back to a sign-in page.
 */
export function safeNext(v: unknown): string {
  if (typeof v !== "string" || v.length > 500) return "";
  if (!v.startsWith("/") || v.startsWith("//") || v.includes("\\") || /[\u0000-\u001f]/.test(v)) return "";
  // Encoded tricks: line breaks, tabs, backslashes, or a slash that would make "//".
  if (/%(0[0-9a-f]|1[0-9a-f]|5c|7f)/i.test(v) || /^\/%2f/i.test(v)) return "";
  if (/^\/(login|forgot|reset|set-password)(\/|\?|$)/.test(v)) return "";
  return v;
}

export const withNext = (path: string, next: string) => (next && next !== "/" ? `${path}${path.includes("?") ? "&" : "?"}next=${encodeURIComponent(next)}` : path);
