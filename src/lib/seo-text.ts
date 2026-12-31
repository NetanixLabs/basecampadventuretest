import { site } from "@/lib/site";
import type { Trip } from "@/lib/types";

/**
 * The words Google gets, worked out in one place for the website and for the
 * admin's Google preview, so what the office sees is what is published.
 * Plain functions, safe in the browser.
 */

/** Longest description that is sent as it is; Google shows about this much. */
export const DESCRIPTION_MAX = 160;
/** Automatic descriptions stay a little shorter, so nothing is cut off. */
const AUTO_MAX = 155;

/** The page's own title, without the company name (Yoast's " - Base Camp Adventure") or WordPress's automatic " Archives". */
export function bareTitle(title: string | null | undefined) {
  return (title ?? "")
    .replace(/\s*[-|–]\s*Base Camp Adventure\s*$/i, "")
    .replace(/\s+Archives$/i, "")
    .trim();
}

/** The exact <title> a page gets: the company name is added when it fits. */
export function fullTitle(seoTitle: string | null | undefined, title: string) {
  const t = bareTitle(seoTitle) || title;
  const branded = `${t} | ${site.name}`;
  // Google shows about 60 characters; add the brand only when the whole title still fits.
  return branded.length <= 60 ? branded : t;
}

/** Cuts long text at a word, with an ellipsis. */
function clip(text: string, max: number) {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max - 30)).replace(/[\s,;:.–-]+$/, "")}…`;
}

/**
 * The description for Google. What the office typed is used exactly as typed
 * (only text over 160 characters is cut). The automatic line with days, price
 * and stars is for pages where nothing was typed.
 */
export function googleDescription({ typed, lead, fallback }: { typed?: string | null; lead?: string | null; fallback: string }) {
  if (typed?.trim()) return clip(typed, DESCRIPTION_MAX);
  return clip(lead ? `${lead} ${fallback}` : fallback, AUTO_MAX);
}

/**
 * The photo chosen for sharing, when it is one of our own. Addresses imported
 * from the old website (/wp-content/…) and from other sites are skipped: the
 * page's main photo is used instead.
 */
export function sharingImage(address: string | null | undefined) {
  const path = (address ?? "").trim().replace(/^https?:\/\/(?:www\.)?basecampadventure\.com(?=\/)/i, "");
  return /^\/(?:uploads|media|photos)\//.test(path) ? path : null;
}

/**
 * "14 days from US$1,249 · 5.0★ (6 reviews) · Affordable local operator." —
 * leads a trip's automatic search description. Built from the live price, so
 * it is never out of date; the value line answers the "cheap / budget / cost"
 * searches.
 */
export function tripLead(trip: Pick<Trip, "days" | "price" | "rating"> & { facts?: Trip["facts"] }) {
  const price = trip.price ? `from US$${trip.price.amount.toLocaleString("en-US")}` : "";
  const parts = [daysCertain(trip) ? `${trip.days} ${trip.days === 1 ? "day" : "days"}${price ? ` ${price}` : ""}` : price ? price.replace(/^f/, "F") : ""].filter(Boolean);
  if (trip.rating?.count) parts.push(`${trip.rating.value.toFixed(1)}★ (${trip.rating.count} ${trip.rating.count === 1 ? "review" : "reviews"})`);
  parts.push(trip.price ? "Affordable local operator" : "Affordable price from a local operator");
  return `${parts.join(" · ")}.`;
}

/** The day count, unless the trip's own Duration fact says something else (e.g. "3-4 Days"). */
export function daysCertain(trip: { days: number; facts?: Trip["facts"] }) {
  const dur = trip.facts?.find((f) => f.label === "Duration")?.value;
  return !dur || /^\d+ Days?$/i.test(dur.trim());
}
