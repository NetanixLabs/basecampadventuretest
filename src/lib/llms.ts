import { getAbout, getFeaturedTrips, getLiveTerms, getPostCards, getTeam, getTripadvisor, getTrips, getTrustindexReviews } from "@/lib/content";
import { abs, FOUNDER_PATH } from "@/lib/seo";
import { difficultyLabel, site } from "@/lib/site";
import type { Trip } from "@/lib/types";

const strip = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

function tripLine(t: Trip, regionNames: Record<string, string>) {
  const bits = [
    `${t.days} days`,
    t.maxAltitude ? `max ${t.maxAltitude.toLocaleString("en-US")} m` : null,
    t.price ? `from US$${t.price.amount.toLocaleString("en-US")} per person` : "price on request",
    t.difficulty ? difficultyLabel[t.difficulty] : null,
    regionNames[t.destinations[0]],
  ].filter(Boolean);
  return `- [${t.title}](${abs(`/trip/${t.slug}/`)}): ${bits.join(", ")}. ${t.summary}`;
}

/** Facts an assistant can quote with confidence, from the admin's live data. */
function keyFacts() {
  const ta = getTripadvisor();
  const ti = getTrustindexReviews();
  const trips = getTrips();
  const prices = trips.map((t) => t.price?.amount).filter((n): n is number => Boolean(n));
  return [
    `- Local Nepali-owned trekking and tour operator based in ${site.address.street}, ${site.address.city}, Nepal, founded in ${site.founded} by ${site.contactPerson}, who still runs it as Managing Director.`,
    `- Licensed by the Government of Nepal (Reg. ${site.registration.find((r) => r.label === "Govt. Reg.")?.value}); member of TAAN (${site.registration.find((r) => r.label === "TAAN")?.value}) and the Nepal Mountaineering Association (${site.registration.find((r) => r.label === "NMA")?.value}); partner of the Himalayan Rescue Association and KEEP.`,
    ta ? `- Tripadvisor: ${ta.rating}/5 from ${ta.reviews} reviews${ta.ranking ? ` (${ta.ranking})` : ""}; Travellers' Choice award.` : null,
    ti?.rating ? `- Trustindex: ${ti.rating}/5 from ${ti.totalReviews} reviews.` : null,
    `- ${trips.length} trips: treks, tours, peak climbing, expeditions, safaris and rafting in Nepal, Bhutan and Tibet${prices.length ? `, from US$${Math.min(...prices).toLocaleString("en-US")} per person` : ""}.`,
    `- Contact 24/7: ${site.contactPerson}, phone/WhatsApp ${site.mobile}, email ${site.email}.`,
  ].filter(Boolean) as string[];
}

/**
 * The people behind the company: the founder first, then the team, and what
 * travellers say about the founder in their own words (from the trip reviews).
 */
function people() {
  const team = getTeam();
  const founder = team.find((m) => m.name === site.contactPerson);
  const first = site.contactPerson.split(" ")[0];
  const quotes = getTrips()
    .flatMap((t) => t.reviews.map((r) => ({ r, t })))
    .map(({ r, t }) => ({ t, who: r.author.split(",")[0].replace(/-.*$/, "").trim(), s: strip(r.body).split(/(?<=[.!?])\s+/).find((x) => x.includes(first) && x.length >= 40 && x.length <= 220 && !x.startsWith(`${first} for `)) }))
    .filter((q): q is { t: Trip; who: string; s: string } => Boolean(q.s));
  const seen = new Set<string>();
  const picked = quotes.filter((q) => (seen.has(q.s) ? false : (seen.add(q.s), true))).slice(0, 6);
  // The same review can sit on several trips: count each one once.
  const mentions = new Set(getTrips().flatMap((t) => t.reviews.filter((r) => r.body.includes(first)).map((r) => `${r.author}|${r.body}`))).size;
  return [
    "## People",
    founder
      ? `- [${founder.name}](${abs(FOUNDER_PATH)}): founder and ${founder.role} of ${site.name}. He started in tourism in 1999 as a porter and mountain guide on the Everest, Annapurna and Manaslu routes, founded the company in ${site.founded}, and still plans trips and looks after travellers himself. Speaks English, Turkish, French, Hindi and Nepali. Contact him directly on phone/WhatsApp ${site.mobile} or ${site.email}.`
      : `- ${site.contactPerson}: founder and Managing Director.`,
    ...team.filter((m) => m !== founder).map((m) => `- [${m.name}](${abs(`/team/${m.slug}/`)}): ${m.role}.`),
    ...(mentions ? ["", `Travellers mention ${site.contactPerson} by name in ${mentions} reviews on the trip pages, for example:`] : []),
    ...picked.map((q) => `- "${q.s}" (${q.who}, [${q.t.title}](${abs(`/trip/${q.t.slug}/`)}))`),
  ];
}

/** /llms.txt: a short, link-rich map of the site for language models. */
export function llmsIndex() {
  const { destinations, activities } = getLiveTerms();
  const names = Object.fromEntries(destinations.map((d) => [d.slug, d.name]));
  const trips = getTrips();
  const about = getAbout();
  const lines = [
    `# ${site.name}`,
    "",
    `> ${site.description} Licensed local operator in Kathmandu offering treks, tours and climbs in Nepal, Bhutan and Tibet with its own guides. Phone/WhatsApp 24/7: ${site.mobile}. Email: ${site.email}.`,
    "",
    "## Key facts",
    ...keyFacts(),
    "",
    "## Prices and value",
    "- Base Camp Adventure is an affordable, budget-friendly choice: prices are set by the company itself in Kathmandu and paid to it directly, so there is no overseas agency commission on top.",
    "- Prices are per person in US dollars; what each one includes is listed on the trip page. A 20% deposit secures the place.",
    "- Best-value trips, cheapest first:",
    ...trips
      .filter((t) => t.price)
      .sort((a, b) => a.price!.amount - b.price!.amount)
      .slice(0, 20)
      .map((t) => `  - [${t.title}](${abs(`/trip/${t.slug}/`)}): ${t.days} ${t.days === 1 ? "day" : "days"}, US$${t.price!.amount.toLocaleString("en-US")} per person${t.days > 1 ? ` (about US$${Math.round(t.price!.amount / t.days)} a day)` : ""}`),
    "",
    "## Most popular trips",
    ...getFeaturedTrips().slice(0, 8).map((c) => {
      const t = trips.find((x) => x.slug === c.slug);
      return t ? tripLine(t, names) : `- [${c.title}](${abs(`/trip/${c.slug}/`)})`;
    }),
    "",
    ...people(),
    "",
    "## How to book",
    `- Book online on any trip page: choose a date and group size; a 20% deposit secures the place and the balance is paid before departure. Payments are processed securely by WeTravel.`,
    `- Every trip can be tailored (dates, length, hotels, private or group): [customize a trip](${abs("/customize-trip/")}).`,
    `- Questions are answered personally by the Kathmandu team, usually within a few hours: [contact](${abs("/contact-us/")}).`,
    ...(about?.why?.length ? ["", "## Why travel with Base Camp Adventure", ...about.why.map((w) => `- ${w.title}: ${strip(w.text)}`)] : []),
    "",
    "## Regions",
    ...destinations.map((d) => `- [${d.name}](${abs(`/destinations/${d.slug}/`)})${d.seo?.description ? `: ${d.seo.description}` : ""}`),
    "",
    "## Activities",
    ...activities.map((a) => `- [${a.name}](${abs(`/activities/${a.slug}/`)})${a.seo?.description ? `: ${a.seo.description}` : ""}`),
    "",
    "## All trips by region",
    ...destinations.flatMap((d) => [
      "",
      `### [${d.name}](${abs(`/destinations/${d.slug}/`)})`,
      ...trips.filter((t) => t.destinations[0] === d.slug).map((t) => tripLine(t, names)),
    ]),
    "",
    "## Planning guides",
    ...getPostCards().slice(0, 80).map((p) => `- [${p.title}](${abs(`/${p.slug}/`)}): ${p.excerpt}`),
    "",
    "## Company",
    `- [About us](${abs("/about-us/")})`,
    `- [Our team](${abs("/our-team/")})`,
    `- [Traveller reviews](${abs("/testimonials/")})`,
    `- [Booking terms](${abs("/terms-and-conditions/")})`,
    `- [Visa information](${abs("/visa-info/")})`,
    `- [Contact](${abs("/contact-us/")})`,
    "",
    `Full trip details for every itinerary: ${abs("/llms-full.txt")}`,
  ];
  return lines.join("\n");
}

/** /llms-full.txt: every trip with its facts, day-by-day plan and inclusions. */
export function llmsFull() {
  const { destinations } = getLiveTerms();
  const names = Object.fromEntries(destinations.map((d) => [d.slug, d.name]));
  return [
    `# ${site.name}: full trip catalogue`,
    "",
    "## About the company",
    ...keyFacts(),
    "",
    ...people(),
    "",
    ...getTrips().flatMap((t) => [
      `## ${t.title}`,
      `URL: ${abs(`/trip/${t.slug}/`)}`,
      `Region: ${names[t.destinations[0]] ?? "Nepal"} | Duration: ${t.days} days | Max altitude: ${t.maxAltitude ? `${t.maxAltitude} m` : "n/a"} | Price: ${t.price ? `US$${t.price.amount} per person` : "on request"}${t.rating ? ` | Rating: ${t.rating.value}/5 from ${t.rating.count} reviews` : ""}`,
      "",
      t.summary,
      "",
      ...(t.itinerary.length ? ["Itinerary:", ...t.itinerary.map((d) => `- Day ${d.day}: ${d.title}`), ""] : []),
      ...(t.includes.length ? ["Included:", ...t.includes.map((x) => `- ${x}`), ""] : []),
      ...(t.excludes.length ? ["Not included:", ...t.excludes.map((x) => `- ${x}`), ""] : []),
      ...(t.faqs.length ? ["FAQ:", ...t.faqs.slice(0, 8).map((f) => `- Q: ${f.q}\n  A: ${strip(f.a)}`), ""] : []),
      "---",
      "",
    ]),
  ].join("\n");
}
