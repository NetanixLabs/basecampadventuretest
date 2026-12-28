import { distance } from "@/lib/distance";

/**
 * Spots a mistyped email provider ("gmial.com", "gmail.con") and offers the
 * right one. Only ever a suggestion: unusual but real addresses are left alone.
 */
const PROVIDERS = ["gmail", "yahoo", "hotmail", "outlook", "icloud", "protonmail", "googlemail"];
const REAL = new Set([...PROVIDERS, "ymail", "mail", "email", "live", "aol", "gmx", "msn", "me", "web", "fastmail", "rocketmail", "proton"]);
/** Endings that exist nowhere, and ones that are only a slip after a big provider's name. */
const NEVER = new Set(["con", "cmo", "ocm", "vom", "xom", "comm", "coom", "cim"]);
const SLIP = new Set(["co", "cm", "om", "c"]);

export const looksLikeEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@.]{2,}$/.test(email.trim());

/** The address with its provider corrected, or null when it already looks right. */
export function suggestEmail(email: string): string | null {
  const at = email.trim().lastIndexOf("@");
  if (at < 1) return null;
  const user = email.trim().slice(0, at);
  const domain = email.trim().slice(at + 1).toLowerCase();
  const dot = domain.indexOf(".");
  if (dot < 1) return null;
  const name = domain.slice(0, dot);
  const end = domain.slice(dot + 1);
  const fixedName = REAL.has(name) ? name : (PROVIDERS.find((p) => distance(name, p) === 1) ?? name);
  const fixedEnd = NEVER.has(end) || (SLIP.has(end) && PROVIDERS.includes(fixedName)) ? "com" : end;
  const fixed = `${fixedName}.${fixedEnd}`;
  return fixed === domain ? null : `${user}@${fixed}`;
}
