import { distance } from "@/lib/distance";

/**
 * One trip search for the filter page and the header search. Runs in the
 * browser in a millisecond or two, and understands what people really type:
 *
 *   everest                 the words, small typos forgiven ("anapurna")
 *   1249 · $1,249 · 1.2k    trips around that price, closest first
 *   under 1000 · 800-1200   a price limit or range
 *   12 days · 2 weeks       the length
 *   everest under 1500 14 days   all of it together
 */
type Range = { min: number; max: number };
export type TripQuery = {
  words: string[];
  /** One amount: closest first. */
  near: number | null;
  price: Range | null;
  days: (Range & { exact: number | null }) | null;
  /** A short number on its own ("12"): days, or the start of a price still being typed. */
  short: string | null;
};
export type Searchable = { title: string; days: number; price: number | null; /** Region, activities, summary. */ text: string };

export const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

const FILLER = new Set("a an the of in for to and with per person pax trip trips package packages price prices priced cost costs budget around about approx approximately near usd me my show find best i want is at on from between".split(" "));
const SHORT_NAMES: [RegExp, string][] = [[/\bebc\b/g, "everest base camp"], [/\babc\b/g, "annapurna base camp"]];
const LESS = "under|below|less than|cheaper than|not more than|no more than|up ?to|max(?:imum)?|within|budget(?: of)?|<=?";
const MORE = "over|above|more than|at least|min(?:imum)?|starting (?:at|from)|from|>=?";
const DASH = "\\s*(?:-|–|—|to|and)\\s*";

export function parseTripQuery(input: string): TripQuery {
  const q: TripQuery = { words: [], near: null, price: null, days: null, short: null };
  let s = ` ${norm(input)} `
    .replace(/(\d),(?=\d{3}\b)/g, "$1")
    .replace(/(\d+(?:\.\d+)?)\s*k\b/g, (_, n: string) => String(Math.round(Number(n) * 1000)))
    .replace(/us\s*\$|\busd\b|\bdollars?\b/g, "$");
  for (const [re, full] of SHORT_NAMES) s = s.replace(re, full);
  /** Finds a pattern once, takes it out of the text, and hands over its numbers. */
  const take = (re: string, found: (n: number[]) => void) => {
    const m = new RegExp(re).exec(s);
    if (!m) return false;
    s = `${s.slice(0, m.index)} ${s.slice(m.index + m[0].length)}`;
    found(m.slice(1).map(Number));
    return true;
  };

  const DAY = "\\s*-?\\s*days?\\b";
  const span = (min: number, max: number, exact: number | null = null) => (q.days = { min, max, exact });
  void (
    take(`\\b(\\d{1,2})${DASH}(\\d{1,2})${DAY}`, ([a, b]) => span(Math.min(a, b), Math.max(a, b))) ||
    take(`(?:${LESS})\\s*(\\d{1,2})${DAY}`, ([a]) => span(0, a)) ||
    take(`(?:${MORE})\\s*(\\d{1,2})${DAY}`, ([a]) => span(a, 999)) ||
    take(`\\b(\\d{1,2})${DAY}`, ([a]) => span(a - 1, a + 1, a)) ||
    take(`\\b(\\d)\\s*-?\\s*weeks?\\b`, ([a]) => span(a * 7 - 2, a * 7 + 1, a * 7))
  );

  const N = "\\$?\\s*(\\d{2,5})\\s*\\$?(?![\\w])";
  void (
    take(`${N}${DASH}${N}`, ([a, b]) => (q.price = { min: Math.min(a, b), max: Math.max(a, b) })) ||
    take(`(?:${LESS})\\s*${N}`, ([a]) => (q.price = { min: 0, max: a })) ||
    take(`(?:${MORE})\\s*${N}`, ([a]) => (q.price = { min: a, max: Infinity })) ||
    take("\\$\\s*(\\d{1,5})\\b", ([a]) => (q.near = a)) ||
    take("\\b(\\d{1,5})\\s*\\$", ([a]) => (q.near = a)) ||
    take("(?<![\\w-])(\\d{3,5})(?![\\w-])", ([a]) => (q.near = a))
  );

  const rest = s.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  q.short = rest.find((w) => /^\d{1,2}$/.test(w)) ?? null;
  q.words = rest.filter((w) => w !== q.short && !FILLER.has(w));
  return q;
}

/** 0 when the word isn't there; more for a title match and for the start of a word. */
function wordScore(word: string, title: string, text: string, typos: boolean) {
  for (const w of word.length > 3 && word.endsWith("s") ? [word, word.slice(0, -1)] : [word]) {
    const i = title.indexOf(w);
    if (i >= 0) return i === 0 || /[^a-z0-9]/.test(title[i - 1]) ? 6 : 2;
    if (text.includes(w)) return 1;
  }
  if (typos && word.length > 3) {
    const allowed = word.length > 7 ? 2 : 1;
    if (title.split(/[^a-z0-9]+/).some((t) => t.length > 3 && distance(word, t) <= allowed)) return 1.5;
  }
  return 0;
}

function score(t: Searchable, q: TripQuery, typos: boolean, close: number) {
  const title = norm(t.title);
  const text = norm(t.text);
  let total = 1;
  for (const w of q.words) {
    const s = wordScore(w, title, text, typos);
    if (!s) return 0;
    total += s;
  }
  if (q.price) {
    if (t.price === null || t.price < q.price.min || t.price > q.price.max) return 0;
  }
  if (q.days) {
    if (t.days < q.days.min || t.days > q.days.max) return 0;
    if (q.days.exact !== null) total += t.days === q.days.exact ? 20 : 5;
  }
  if (q.near !== null) {
    const typed = String(q.near);
    const off = t.price === null ? Infinity : Math.abs(t.price - q.near) / q.near;
    if (off === 0) total += 200;
    else if (off <= close) total += 100 * (1 - off);
    else if (t.price !== null && String(t.price).startsWith(typed)) total += 40; // 124… on the way to 1249
    else if (title.includes(typed)) total += 10;
    else return 0;
  }
  if (q.short) {
    if (t.days === Number(q.short)) total += 20;
    else if (t.price !== null && String(t.price).startsWith(q.short)) total += 5;
    else if (!title.split(/[^a-z0-9]+/).includes(q.short)) return 0;
  }
  return total;
}

/**
 * The matching trips, best first (equal ones stay in the order given, those
 * with a price ahead), and what the numbers ended up meaning, in words.
 */
export function searchTrips<T>(list: T[], q: TripQuery, view: (t: T) => Searchable): { trips: T[]; meaning: string } {
  const meaning = describeQuery(q);
  if (!q.words.length && q.near === null && !q.price && !q.days && !q.short) return { trips: list, meaning };
  const price = (t: T) => view(t).price ?? 0;
  const run = (query: TripQuery, typos: boolean, close = 0.15) =>
    list
      .map((t) => ({ t, s: score(view(t), query, typos, close) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s || Number(price(b.t) > 0) - Number(price(a.t) > 0))
      .map((x) => x.t);
  let found = run(q, false);
  // Only one or two trips at that price: a little further each way too.
  if (q.near !== null && found.length < 4) found = run(q, false, 0.3);
  if (found.length) return { trips: found, meaning };
  const forgiving = q.words.length ? run(q, true) : [];
  if (forgiving.length || q.near === null) return { trips: forgiving, meaning };
  // Nothing near that amount: everything it would pay for, dearest first.
  const within = { ...q, near: null, price: { min: 0, max: q.near } };
  return { trips: run(within, true).sort((a, b) => price(b) - price(a)), meaning: describeQuery(within) };
}

const usd = (n: number) => `US$${n.toLocaleString("en-US")}`;
/** What the numbers were understood as: "around US$1,000 · about 12 days". */
function describeQuery(q: TripQuery) {
  const p = q.price;
  return [
    q.near !== null ? `around ${usd(q.near)}` : null,
    p ? (p.min && p.max !== Infinity ? `${usd(p.min)} to ${usd(p.max)}` : p.min ? `from ${usd(p.min)}` : `up to ${usd(p.max)}`) : null,
    q.days ? (q.days.exact !== null ? `about ${q.days.exact} days` : q.days.min && q.days.max < 999 ? `${q.days.min} to ${q.days.max} days` : q.days.min ? `${q.days.min} days or more` : `up to ${q.days.max} days`) : null,
  ].filter(Boolean).join(" · ");
}
