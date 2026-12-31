import type { Trip } from "@/lib/types";

/**
 * "Trip information": the ten fields the company asked for, in their order.
 * Each one shows only when there is a real value for it: what the office typed
 * in the trip editor (`trip.info`), else the trip's own data, its itinerary or
 * its text. src/content/trip-info.json can still override a field or, with
 * `hidden`, switch it off.
 */

export type InfoKey = "duration" | "start" | "end" | "altitude" | "group" | "distance" | "difficulty" | "destination" | "type" | "season";
export type InfoOverrides = Partial<Record<InfoKey, string>> & { hidden?: InfoKey[] };
export type InfoItem = { key: InfoKey; label: string; value: string };

const LABELS: Record<InfoKey, string> = {
  duration: "Duration",
  start: "Start point",
  end: "End point",
  altitude: "Maximum altitude",
  group: "Group size",
  distance: "Total distance",
  difficulty: "Difficulty level",
  destination: "Destination",
  type: "Trip type",
  season: "Best season",
};

const DIFFICULTY: Record<string, string> = { easy: "Easy", medium: "Moderate", moderate: "Moderate", hard: "Challenging", extreme: "Strenuous" };
const plain = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");
const fact = (trip: Trip, label: RegExp) => (trip.facts ?? []).find((f) => label.test(f.label))?.value?.trim() || null;

/** Towns a trip can start or end in, as they are written in the itineraries. */
const PLACES: [RegExp, string][] = [
  [/\bK\w{0,2}thmandu\b|\bTribhu[vw]an\b/i, "Kathmandu"],
  [/\bPokhara\b/i, "Pokhara"],
  [/\bLhasa\b/i, "Lhasa"],
  [/\bParo\b/i, "Paro"],
  [/\bThimphu\b/i, "Thimphu"],
  [/\bLukla\b/i, "Lukla"],
  [/\bNepalgunj\b/i, "Nepalgunj"],
  [/\bBhairahawa\b/i, "Bhairahawa"],
];
const placeIn = (text: string) => PLACES.find(([re]) => re.test(text))?.[1] ?? null;

/** Day 1 "Arrival in Kathmandu…" → Kathmandu. Only when the day says so plainly. */
function startPoint(trip: Trip) {
  const t = trip.itinerary[0]?.title ?? "";
  return /arriv/i.test(t) ? placeIn(t) : null;
}

/** Last day "Departure from Kathmandu…" / "Fly back to Kathmandu" → Kathmandu. */
function endPoint(trip: Trip) {
  const t = trip.itinerary.at(-1)?.title ?? "";
  return /depart|back to|return|drive to|fly to|transfer to/i.test(t) ? placeIn(t) : null;
}

/** "Spring and Autumn are the best time…" in the trip's own text. */
function bestSeason(trip: Trip) {
  const text = plain(`${trip.overview} ${trip.sections.map((s) => s.html).join(" ")}`);
  const S = "(spring|autumn|winter|summer|monsoon)";
  const m =
    text.match(new RegExp(`${S}\\s*(?:\\([^)]*\\))?\\s*(?:and|&)\\s*${S}\\s*(?:\\([^)]*\\))?\\s*(?:seasons?\\s*)?(?:are|is)\\s*(?:the\\s*)?best`, "i")) ??
    text.match(new RegExp(`best\\s+(?:time|season)s?[^.]{0,60}?\\b(?:are|is)\\s+(?:during\\s+|in\\s+)?(?:the\\s+)?${S}(?:\\s*(?:and|&)\\s*${S})?`, "i"));
  if (!m) return null;
  const seasons = m.slice(1).filter(Boolean).map((s) => s[0].toUpperCase() + s.slice(1).toLowerCase());
  return [...new Set(seasons)].join(" and ");
}

/** The Duration fact ("3-4 Days", "1 Hour"); a plain "17 Days" follows the trip's Days number. */
function duration(trip: Trip) {
  const said = fact(trip, /duration/i);
  return said && !/^\d+\s*days?$/i.test(said) ? said : `${trip.days} ${trip.days === 1 ? "Day" : "Days"}`;
}

/** Group size: the typed numbers when they say more than the "Min. 1 Pax" fact. */
function group(trip: Trip) {
  const { min, max } = trip.groupSize ?? { min: 1, max: null };
  if (max) return min && min < max ? `${min}–${max} Pax` : `Max. ${max} Pax`;
  const said = fact(trip, /group/i);
  const saidMin = said?.match(/^min\D*(\d+)\s*pa[xc]$/i)?.[1];
  if (said && !(saidMin && min > Number(saidMin))) return said;
  return min ? `Min. ${min} Pax` : null;
}

export function tripInfo(trip: Trip, ctx: { region?: string | null; activity?: string | null; overrides?: InfoOverrides }): InfoItem[] {
  const o = ctx.overrides ?? {};
  const derived: Record<InfoKey, string | null> = {
    duration: duration(trip),
    start: startPoint(trip),
    end: endPoint(trip),
    altitude: trip.maxAltitude ? `${trip.maxAltitude.toLocaleString("en-US")} m / ${Math.round(trip.maxAltitude * 3.28084).toLocaleString("en-US")} ft` : null,
    group: group(trip),
    distance: null,
    difficulty: trip.difficulty ? (DIFFICULTY[trip.difficulty] ?? trip.difficulty) : null,
    destination: fact(trip, /destination/i) ?? ctx.region ?? null,
    type: fact(trip, /^\s*(trip|tour)\s*type\s*$/i) ?? ctx.activity ?? null,
    season: bestSeason(trip),
  };
  const typed: Partial<Record<InfoKey, string>> = trip.info ?? {};
  return (Object.keys(LABELS) as InfoKey[])
    .filter((k) => typed[k]?.trim() || !o.hidden?.includes(k))
    .map((k) => ({ key: k, label: LABELS[k], value: (typed[k]?.trim() || o[k] || derived[k] || "").trim() }))
    .filter((x) => x.value);
}
