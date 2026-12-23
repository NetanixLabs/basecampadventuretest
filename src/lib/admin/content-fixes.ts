/**
 * Content corrections, applied once per server by `npm run admin:fixes`
 * (deploy/deploy.sh) and to the starting files in src/content. Text is only
 * replaced where the old, wrong wording is still there, so later edits made in
 * the admin are never overwritten.
 */
type Day = { day: number; title: string; html?: string; altitude?: number | null } & Record<string, unknown>;
export type TripData = { slug?: string; title?: string; summary?: string; overview?: string; maxAltitude?: number | null; itinerary?: Day[]; seo?: Record<string, unknown>; cover?: { alt?: string } | null; gallery?: { alt?: string }[]; faqs?: { q: string; a: string }[] } & Record<string, unknown>;

export type Fix = {
  id: string;
  /** Trip slugs, or "*" for every trip. */
  slugs: string[] | "*";
  /** Exact text swaps, applied anywhere in the trip (including its translations). */
  replace?: [string, string][];
  /** Pattern swaps (JavaScript regular expressions, global). */
  regex?: [RegExp, string | ((match: string, ...groups: string[]) => string)][];
  /** Changes to fields and itinerary days. */
  transform?: (t: TripData) => TripData;
};

const days = (t: TripData, fn: (d: Day) => Day): TripData => (Array.isArray(t.itinerary) ? { ...t, itinerary: t.itinerary.map((d) => fn({ ...d })) } : t);

const KP_NUM = /5([.,   ]?)545(?= ?(?:m\b|meters|metres|m\)|m<|m\.|m,))/g;

/** Sets the Google title only if it still has the old wording (a title changed later in the admin is kept). */
const seoTitle = (t: TripData, old: string, next: string): TripData => (t.seo && t.seo.title === old ? { ...t, seo: { ...t.seo, title: next } } : t);

/**
 * Package titles for every trip (23 Dec 2026): the trip name, "Package", the
 * length when it is certain, and "Cost & Itinerary", the words people type
 * when they compare prices. Each is set only while the old title is still there.
 */
const PACKAGE_TITLES: [slug: string, old: string, next: string][] = [
  ["3-days-everest-base-camp-trek", "3 Days Everest Base Camp Heli Trek | Cost & Itinerary", "3 Days Everest Base Camp Heli Trek Package: Cost & Itinerary"],
  ["3-days-ghorepani-poon-hill-trek", "3 Days Ghorepani Poon Hill Trek", "3 Days Ghorepani Poon Hill Trek Package: Cost & Itinerary"],
  ["advanced-base-camp-with-lhasa-tour", "Advanced Base Camp with Lhasa Tour", "Advanced Base Camp with Lhasa Tour Package: Cost & Itinerary"],
  ["amphu-lapcha-pass-with-mera-peak-climb", "Amphu Lapcha Pass Trek with Mera Peak Climb -19 Days", "Amphu Lapcha Pass with Mera Peak Climb: Cost & Itinerary"],
  ["annapurna-base-camp-trek", "Annapurna Base Camp Trek: 12 Day Itinerary, Map & Cost", "Annapurna Base Camp Trek Package: 12 Days, Cost & Itinerary"],
  ["annapurna-base-camp-trek-via-poon-hill", "Annapurna Base Camp Trek via Poon Hill Cost and Itinerary", "Annapurna Base Camp Trek via Poon Hill: Cost & Itinerary"],
  ["annapurna-base-camp-trek-with-helicopter-return", "Annapurna Base Camp Trek with Helicopter Return - 7 Days", "Annapurna Base Camp Trek with Helicopter Return | 7 Days"],
  ["annapurba-base-camp-and-mardi-himal-trek", "Annapurna Base Camp and Mardi Himal Trek - Base Camp Adventure", "Annapurna Base Camp and Mardi Himal Trek: Cost & Itinerary"],
  ["annapurna-circuit-trek", "Annapurna Circuit Trek | Itinerary | Cost | Route Map", "Annapurna Circuit Trek Package: 18 Days, Cost & Itinerary"],
  ["annapurna-panorama-trek", "Annapurna Panorama Trek | Route, Cost & Reviews", "Annapurna Panorama Trek Package: 10 Days, Cost & Itinerary"],
  ["arun-valley-trekking", "Arun Valley Trekking | Itinerary, Guide, Cost and Map", "Arun Valley Trekking Package: 15 Days, Cost & Itinerary"],
  ["bardia-national-park", "Bardia National Park | Mid-Far Western Terai Nepal", "Bardia National Park Package: Cost & Itinerary"],
  ["bhotekoshi-river-rafting", "Bhotekoshi River Rafting | Steepest River in Nepal", "Bhotekoshi River Rafting Package: Cost & Itinerary"],
  ["bhutan-cultural-tours", "Bhutan Cultural Tours – 04 Days / 03 Nights", "Bhutan Cultural Tours Package: 4 Days, Cost & Itinerary"],
  ["bhutan-heritage-tour", "Bhutan Heritage Tours | 1 Week Bhutan Cultural Tours Package", "Bhutan Heritage Tour Package: 7 Days, Cost & Itinerary"],
  ["bhutan-highlight-tour", "Bhutan Cultural Tours - 05 Days | Base Camp Adventure", "Bhutan Highlight Tour Package: 5 Days, Cost & Itinerary"],
  ["buddhist-tour-in-nepal", "Buddhist Tour in Nepal | Buddhist Heritage Tour Booking", "Buddhist Tour in Nepal Package: 7 Days, Cost & Itinerary"],
  ["chisapani-nagarkot-trek", "Chisapani Nagarkot Trek | Kathmandu Valley Trek", "Chisapani Nagarkot Trek Package: 3 Days, Cost & Itinerary"],
  ["chitwan-national-park", "Chitwan National Park | First National Park of Nepal", "Chitwan National Park Package: 3 Days, Cost & Itinerary"],
  ["chomolhari-trekking", "Chomolhari Trekking | 12 Days Itinerary Jumolhari Trek", "Chomolhari Trekking Package: 12 Days, Cost & Itinerary"],
  ["chulu-west-peak-climbing", "Chulu West Peak Climbing | 27 Days Trek to Chulu West Peak", "Chulu West Peak Climbing Package: Cost & Itinerary"],
  ["damodar-kund-trek", "Damodar Kund Trek | Damodar Kund lake Trekking", "Damodar Kund Trek Package: 19 Days, Cost & Itinerary"],
  ["dhaulagiri-round-trek", "Dhaulagiri Round Trek | Guide, Cost, Itinerary, Route Map", "Dhaulagiri Round Trek Package: 17 Days, Cost & Itinerary"],
  ["dolpo-trek", "Dolpo Trek", "Dolpo Trek Package: 23 Days, Cost & Itinerary"],
  ["druk-path-trekking", "Druk Path Trekking | 9 Days Druk Path Trek in Bhutan", "Druk Path Trekking Package: 9 Days, Cost & Itinerary"],
  ["everest-base-camp-helicopter-tour", "Everest Base Camp Helicopter Tour | One Day Heli Tour", "Everest Base Camp Helicopter Tour: 1 Day, Cost & Route"],
  ["everest-base-camp-helicopter-tour-with-landing", "Everest Base Camp Helicopter Tour With Landing", "Everest Base Camp Heli Tour with Landing: Cost & Route"],
  ["everest-base-camp-luxury-lodge-trek", "Everest Base Camp Luxury Lodge Trek | Itinerary | Cost | Map", "Everest Base Camp Luxury Lodge Trek: Cost & Itinerary"],
  ["everest-base-camp-tour", "Everest Base Camp Tour | 14 Days Everest Base Camp Trek", "Everest Base Camp Tour Package: 14 Days, Cost & Itinerary"],
  ["everest-base-camp-tour-from-lhasa", "Everest Base Camp Tour From Lhasa", "Everest Base Camp Tour From Lhasa Package: Cost & Itinerary"],
  ["everest-base-camp-trek", "14 Days Everest Base Camp Budget Trek | 2026 & 2027", "Budget Everest Base Camp Trek: 14 Days, Cost & Itinerary"],
  ["everest-base-camp-trek-fixed-departures", "Everest Base Camp Trek Fixed Departures Dates", "Everest Base Camp Trek Fixed Departure: Cost & Itinerary"],
  ["everest-base-camp-trek-with-helicopter-return-from-pheriche", "Everest Base Camp Trek with Helicopter Return from Pheriche", "EBC Trek with Heli Return from Pheriche: Cost & Itinerary"],
  ["everest-base-camp-trek-with-island-peak-climbing", "Everest Base Camp Trek with Island Peak Climbing", "Everest Base Camp Trek with Island Peak Climbing | 17 Days"],
  ["everest-base-camp-and-gokyo-trek", "Everest Base Camp and Gokyo Trek | Itinerary | Map | Cost", "Everest Base Camp and Gokyo Trek: 16 Days, Cost & Itinerary"],
  ["everest-gokyo-ri-trek-itinerary", "Everest Gokyo Ri Trek - Itinerary & Cost | Departure Dates", "Everest Gokyo Ri Trek Package: 13 Days, Cost & Itinerary"],
  ["everest-gokyo-trek", "Everest Gokyo Trek | 12 Day Gokyo Trek Itinerary | Base Camp Adventure", "Everest Gokyo Trek Package: 12 Days, Cost & Itinerary"],
  ["everest-gokyo-trek-with-helicopter-return", "Everest Gokyo Trek With Helicopter Return", "Everest Gokyo Trek With Helicopter Return: Cost & Itinerary"],
  ["everest-three-passes-trek", "Everest Three Passes Trek: Itinerary, Cost & Route Map", "Everest Three Passes Trek Package: 17 Days, Cost & Itinerary"],
  ["everest-view-trek", "Everest View Trek | Short Everest View Trekking Route", "Everest View Trek Package: 9 Days, Cost & Itinerary"],
  ["ganesh-himal-trekking", "Ganesh Himal Trekking | Cost | Itinerary | Reviews | Base Camp Adventure", "Ganesh Himal Trekking Package: 9 Days, Cost & Itinerary"],
  ["ganjala-pass-trek", "Ganjala Pass Trek, Langtang | Itinerary, Cost & Map", "Ganjala Pass Trek Package: 19 Days, Cost & Itinerary"],
  ["ghalegaun-home-stay-trek", "Ghalegaun Home Stay Trek | Cultural Program and Home Stay", "Ghalegaun Home Stay Trek Package: Cost & Itinerary"],
  ["ghorepani-poon-hill-trek", "Ghorepani Poon Hill Trek | Cost | Itinerary | reviews", "Ghorepani Poon Hill Trek Package: 8 Days, Cost & Itinerary"],
  ["gokyo-cho-la-pass-everest-base-camp-trek-and-helicopter-return", "Gokyo, Cho La & Everest Base Camp Trek with Heli Return", "Gokyo Cho La EBC Trek with Heli Return: Cost & Itinerary"],
  ["gokyo-valley-trek", "13-Day Gokyo Valley Trek 2026 | Gokyo Lakes & Gokyo Ri", "Gokyo Valley Trek Package: 13 Days, Cost & Itinerary"],
  ["gokyo-valley-with-renjo-la-pass-trek", "Gokyo Valley with Renjo La Pass Trek | Itinerary & Cost", "Gokyo Valley with Renjo La Pass Trek: Cost & Itinerary"],
  ["gosainkunda-helambu-trek", "Gosainkunda Helambu Trek | Cost | Itinerary | Map | Reviews", "Gosainkunda Helambu Trek Package: 9 Days, Cost & Itinerary"],
  ["helicopter-tour", "Helicopter Tour in Nepal | Best Himalaya by Helicopter", "Nepal Helicopter Tour Package: 1 Day, Cost & Route"],
  ["island-peak-climbing", "Island Peak Climbing | Imja Tse Peak Climbing in Nepal", "Island Peak Climbing Package: 17 Days, Cost & Itinerary"],
  ["jiri-everest-base-camp-trek", "Jiri to Everest Base Camp Trek | Itinerary, Map & Cost", "Jiri to Everest Base Camp Trek: 20 Days, Cost & Itinerary"],
  ["jomsom-muktinath-trek", "Jomsom Muktinath Trek | cost | Itinerary | Reviews | Base Camp Adventure", "Jomsom Muktinath Trek Package: 12 Days, Cost & Itinerary"],
  ["jumla-rara-lake-trek", "Jumla Rara Lake Trek | Route Map, Cost and Guide", "Jumla Rara Lake Trek Package: 14 Days, Cost & Itinerary"],
  ["kailash-tour-and-simikot-trek", "Kailash Tour and Simikot Trek | 25 Days Simkot Kailash Tour", "Kailash Tour and Simikot Trek: 25 Days, Cost & Itinerary"],
  ["kali-gandaki-river-rafting", "Kali Gandaki River Rafting | Rafting in Kali Gandaki", "Kali Gandaki River Rafting Package: Cost & Itinerary"],
  ["kanchenjunga-base-camp-trek", "Kanchenjunga Base Camp Trek | Cost | Itnerary | Base Camp Adventure", "Kanchenjunga Base Camp Trek Package: Cost & Itinerary"],
  ["karnali-river-rafting", "Karnali River Rafting | 10 Days Raft in Karnali River Nepal", "Karnali River Rafting Package: Cost & Itinerary"],
  ["kathmandu-city-day-tour", "Kathmandu City Day Tour", "Kathmandu City Day Tour Package: 1 Day, Cost & Itinerary"],
  ["kathmandu-city-tour", "Kathmandu City Tour | Sightseeing Package & Cost", "Kathmandu City Tour Package: 4 Days, Cost & Itinerary"],
  ["kathmandu-and-nagarkot-tour", "Kathmandu and Nagarkot Tour - Base Camp Adventure", "Kathmandu and Nagarkot Tour: 4 Days, Cost & Itinerary"],
  ["kathmandu-lhasa-everest-base-camp-tour", "Kathmandu Lhasa Everest Base Camp Tour", "Kathmandu Lhasa Everest Base Camp Tour: Cost & Itinerary"],
  ["kathmandu-chitwan-pokhara-tours", "Kathmandu Chitwan Pokhara Tours | Base Camp Adventure", "Kathmandu Chitwan Pokhara Tour: 7 Days, Cost & Itinerary"],
  ["kathmandu-lhasa-overland-tour", "Kathmandu-Lhasa Overland Tour", "Kathmandu Lhasa Overland Tour Package: Cost & Itinerary"],
  ["langtang-circuit-trek", "Langtang Circuit Trek: Gosainkund & Helambu Itinerary", "Langtang Circuit Trek Package: 15 Days, Cost & Itinerary"],
  ["langtang-gosainkunda-helambu-trek", "Langtang Gosainkunda Helambu Trek | Guide, Map and Cost", "Langtang Gosainkunda Helambu Trek: 17 Days, Cost & Itinerary"],
  ["langtang-gosainkunda-trek", "Langtang Gosainkunda Trek | Gosaikunda Lake Trek in Nepal", "Langtang Gosainkunda Trek Package: 14 Days, Cost & Itinerary"],
  ["langtang-helicopter-tour", "Langtang Helicopter Tour | Cost, Route Map & Itinerary", "Langtang Helicopter Tour Package: 1 Day, Cost & Route"],
  ["langtang-valley-trek", "Langtang Valley Trek: 10 Days Itinerary, Cost & Map", "Langtang Valley Trek Package: 10 Days, Cost & Itinerary"],
  ["lhasa-nam-tso-lake-tour", "Lhasa Nam Tso Lake Tour | 8 Days tour to Nam Tso Lake", "Lhasa Nam Tso Lake Tour Package: 8 Days, Cost & Itinerary"],
  ["lobuche-peak-climbing", "Lobuche Peak Climbing | 20 Days Lobuche Peak Trek", "Lobuche Peak Climbing Package: Cost & Itinerary"],
  ["luxury-lodge-trek-to-everest-base-camp-with-helicopter-return", "Luxury Lodge Everest Base Camp Trek with Heli Return", "Luxury EBC Lodge Trek with Heli Return: Cost & Itinerary"],
  ["makalu-base-camp-trek", "Makalu Base Camp Trek | Guide | Itinerary | Cost | Map", "Makalu Base Camp Trek Package: 16 Days, Cost & Itinerary"],
  ["manang-trek", "Manang Trek | Cost, Itinerary & Map 2026-27", "Manang Trek Package: 9 Days, Cost & Itinerary"],
  ["manaslu-circuit-trek", "Manaslu Circuit Trek | Cost & Itinerary, Group or Private", "Manaslu Circuit Trek Package: 13 Days, Cost & Itinerary"],
  ["mardi-himal-base-camp-helicopter-tour", "Mardi Himal Base Camp Helicopter Tour | Cost & Route", "Mardi Himal Base Camp Helicopter Tour: 1 Day, Cost & Route"],
  ["mardi-himal-trek", "Mardi Himal Trek: Itinerary, Cost, Map & Booking", "Mardi Himal Trek Package: 9 Days, Cost & Itinerary"],
  ["marshyangdi-river-rafting", "Marshyangdi River Rafting", "Marshyangdi River Rafting Package: Cost & Itinerary"],
  ["mera-peak-climbing", "Mera Peak Climbing | Cost | Itinerary | Route Map | Base Camp Adventure", "Mera Peak Climbing Package: 16 Days, Cost & Itinerary"],
  ["mohare-hill-trek", "Mohare Hill Trek (Mohare Danda) | Cost, Itinerary & Map", "Mohare Hill Trek Package: 10 Days, Cost & Itinerary"],
  ["mount-kailash-tour", "Mt. Kailash Tour | Holy Lake Mansarovar Tour", "Mount Kailash Tour Package: 13 Days, Cost & Itinerary"],
  ["mt-everest-expedition", "Mt Everest Expedition - Base Camp Adventure", "Mount Everest Expedition Package: Cost & Itinerary"],
  ["mt-ama-dablam-expedition", "Mt Ama Dablam Expedition | 32 Days Trek to Ama Dablam", "Ama Dablam Expedition Package: Cost & Itinerary"],
  ["mustang-tiji-festival-trek", "Mustang Tiji Festival Trek: Itinerary, Cost & Map", "Mustang Tiji Festival Trek: 15 Days, Cost & Itinerary"],
  ["nagarkot-hiking-day-tour", "Nagarkot Hiking Day Tour", "Nagarkot Hiking Day Tour Package: 1 Day, Cost & Itinerary"],
  ["nar-phu-valley-and-thorang-la-pass-trek", "Nar Phu Valley & Thorang La Pass Trek: Itinerary & Cost", "Nar Phu & Thorang La Pass Trek: 17 Days, Cost & Itinerary"],
  ["nepal-classic-tour", "Nepal Classic Tour | Nepal Tour and Trek Package | Base Camp Adventure", "Nepal Classic Tour Package: 9 Days, Cost & Itinerary"],
  ["nepal-cultural-tour", "Nepal Cultural Tour Package | Best Tour Agency in Nepal", "Nepal Cultural Tour Package: 9 Days, Cost & Itinerary"],
  ["nepal-family-tour-package", "Nepal Family Tour Package | Cost | Itinerary", "Nepal Family Tour Package: 9 Days, Cost & Itinerary"],
  ["nepal-heritage-tour", "Nepal Heritage Tour: Kathmandu, Lumbini, Chitwan, Pokhara", "Nepal Heritage Tour Package: 9 Days, Cost & Itinerary"],
  ["nepal-historical-tours", "Nepal Historical Tours | Cultural Heritage Tours in Nepal", "Nepal Historical Tours Package: 8 Days, Cost & Itinerary"],
  ["nepal-jungle-safari-tours", "Nepal Jungle Safari Tours | Chitwan & Bardia Cost", "Nepal Jungle Safari Tours Package: Cost & Itinerary"],
  ["nepal-luxury-tour-package", "Nepal Luxury Tour Package - Base Camp Adventure Tours", "Nepal Luxury Tour Package: 9 Days, Cost & Itinerary"],
  ["paldor-peak-climbing", "Paldor Peak Climbing | 17 Days Paldor Peak Itinerary", "Paldor Peak Climbing Package: 17 Days, Cost & Itinerary"],
  ["panchase-trek", "Panchase Trek | Short and easy trek itinerary from Pokhara", "Panchase Trekking Package: 4 Days, Cost & Itinerary"],
  ["pikey-peak-trek", "Pikey Peak Trek | 7 Days Itinerary, Guide, Cost and Map", "Pikey Peak Trek Package: 7 Days, Cost & Itinerary"],
  ["pisang-peak-climbing", "Pisang Peak Climbing, Cost, Itinerary, Map - Base Camp Adventure", "Pisang Peak Climbing Package: 22 Days, Cost & Itinerary"],
  ["punakha-domoche-trekking", "Punakha Domoche Trekking | Unique Punakha Festival Tour", "Punakha Domoche Trekking Package: Cost & Itinerary"],
  ["rolwaling-trek", "Rolwaling Trek | Cost, Route & Map", "Rolwaling Trek Package: 17 Days, Cost & Itinerary"],
  ["seti-river-rafting", "Seti River Rafting in Nepal | 9 Days Raft in Seti River", "Seti River Rafting Package: Cost & Itinerary"],
  ["short-annapurna-base-camp-trek-5-days", "Short 5 Days Annapurna Base Camp Trek | Cost & Itinerary", "Short Annapurna Base Camp Trek: 5 Days, Cost & Itinerary"],
  ["short-everest-base-camp-trek", "Short Everest Base Camp Trek | 10 Days Itinerary & Cost", "Short Everest Base Camp Trek: 10 Days, Cost & Itinerary"],
  ["short-manaslu-circuit-trek", "Short Manaslu Circuit Trek: 10 Days Itinerary & Cost", "Short Manaslu Circuit Trek: 10 Days, Cost & Itinerary"],
  ["simikot-kailash-zhangmu-tour", "Simikot-Kailash-Kerung Tour", "Simikot Kailash Kerung Tour: 19 Days, Cost & Itinerary"],
  ["singu-chuli-peak-climbing", "Singu Chuli Peak Climbing | 23 Days Trek to Singu Chuli Peak", "Singu Chuli Peak Climbing Package: Cost & Itinerary"],
  ["sun-koshi-river-rafting", "Sun Koshi River Rafting in Nepal | 9 Days", "Sun Koshi River Rafting Package: 9 Days, Cost & Itinerary"],
  ["tamang-heritage-trek", "Tamang Heritage Trek | Cost, Map, Itinerary, Guide & Reviews", "Tamang Heritage Trek Package: 10 Days, Cost & Itinerary"],
  ["tengboche-monastery-trek", "Tengboche Monastery Trek | Route Map| Cost | Guide | Reviews", "Tengboche Monastery Trek Package: 7 Days, Cost & Itinerary"],
  ["tent-peak-climbing", "Tent Peak (Tharpu Chuli) Climbing | Itinerary & Cost", "Tent Peak (Tharpu Chuli) Climbing: 13 Days, Cost & Itinerary"],
  ["tilicho-lake-trekking", "Tilicho Lake Trekking | Route Map, Cost & Reviews", "Tilicho Lake Trekking Package: 17 Days, Cost & Itinerary"],
  ["trishuli-river-rafting-day-tour", "Trishuli River Rafting Day Tour", "Trishuli River Rafting Day Tour: 1 Day, Cost & Itinerary"],
  ["tsum-valley-and-manaslu-trek", "Tsum Valley and Manaslu Trek | Cost, Map & Itinerary", "Tsum Valley and Manaslu Trek: 18 Days, Cost & Itinerary"],
  ["upper-dolpo-trek", "Upper Dolpo Trek | Itinerary, Cost and Guide service", "Upper Dolpo Trekking Package: 24 Days, Cost & Itinerary"],
  ["upper-dolpo-to-mustang-trek", "Upper Dolpo to Mustang Trek | 27 Days Remote Trek", "Upper Dolpo to Mustang Trek: 27 Days, Cost & Itinerary"],
  ["mustang-trek", "Upper Mustang Trek | Cost | Itinerary | Route Map", "Upper Mustang Trek Package: 14 Days, Cost & Itinerary"],
  ["weekend-hiking-tour", "Weekend Hiking Tour in Nepal: 6 Days Around Kathmandu", "Weekend Hiking Tour Package: 6 Days, Cost & Itinerary"],
  ["yala-peak-climbing", "Yala Peak Climbing, cost, itinerary, reviews - Base Camp Adventure", "Yala Peak Climbing Package: 12 Days, Cost & Itinerary"],
];

/** Day counts that disagreed with the trip's own day-by-day plan or its Duration fact. */
const DAY_COUNTS: [slug: string, old: number, next: number][] = [
  ["buddhist-tour-in-nepal", 1, 7],
  ["everest-gokyo-ri-trek-itinerary", 1, 13],
  ["everest-gokyo-trek-with-helicopter-return", 1, 9],
  ["chitwan-national-park", 1, 3],
];

const setDays = (t: TripData, old: number, next: number): TripData => {
  if (t.days !== old) return t;
  const facts = Array.isArray(t.facts) ? (t.facts as { label: string; value: string }[]).map((f) => (f.label === "Duration" && /^1 Day$/i.test(f.value) ? { ...f, value: `${next} Days` } : f)) : t.facts;
  return { ...t, days: next, nights: Math.max(next - 1, 0), facts };
};

export const FIXES: Fix[] = [
  // Google titles that were cut off (over 60 characters) or had mistakes, rewritten with the main search phrase first (19 Dec 2026).
  { id: "2026-12-title-3-days-everest-base-camp-trek", slugs: ["3-days-everest-base-camp-trek"], transform: (t) => seoTitle(t, "3 Days Everest Base Camp Trek | EBC Heli Trek | Cost | Itinerary", "3 Days Everest Base Camp Heli Trek | Cost & Itinerary") },
  { id: "2026-12-title-annapurna-base-camp-trek", slugs: ["annapurna-base-camp-trek"], transform: (t) => seoTitle(t, "Annapurna Base Camp Trek | 12 Day Itinerary | Guide | Map | Cost", "Annapurna Base Camp Trek: 12 Day Itinerary, Map & Cost") },
  { id: "2026-12-title-annapurna-panorama-trek", slugs: ["annapurna-panorama-trek"], transform: (t) => seoTitle(t, "Annapurna Panorama Trek | Route | Cost | Review | 2026 & 2027", "Annapurna Panorama Trek | Route, Cost & Reviews") },
  { id: "2026-12-title-everest-base-camp-group-trek", slugs: ["everest-base-camp-group-trek"], transform: (t) => seoTitle(t, "Budget Everest Base Camp Group Trek | 2026 & 2027 | Cost $1190", "Budget Everest Base Camp Group Trek 2026-27 | From $1,190") },
  { id: "2026-12-title-everest-base-camp-helicopter-tour", slugs: ["everest-base-camp-helicopter-tour"], transform: (t) => seoTitle(t, "Everest Base Camp Helicopter Tour | One Day Everest Heli Tour", "Everest Base Camp Helicopter Tour | One Day Heli Tour") },
  { id: "2026-12-title-everest-base-camp-trek-with-helicopter-return", slugs: ["everest-base-camp-trek-with-helicopter-return"], transform: (t) => seoTitle(t, "Everest Base Camp Trek with Helicopter Return | 9 Days Itinerary", "Everest Base Camp Trek with Helicopter Return | 9 Days") },
  { id: "2026-12-title-ganjala-pass-trek", slugs: ["ganjala-pass-trek"], transform: (t) => seoTitle(t, "Ganjala Pass Trek | Langtang | Cost | Itinerary | Guide | Map", "Ganjala Pass Trek, Langtang | Itinerary, Cost & Map") },
  { id: "2026-12-title-gokyo-cho-la-pass-everest-base-camp-trek-and-helicopter-return", slugs: ["gokyo-cho-la-pass-everest-base-camp-trek-and-helicopter-return"], transform: (t) => seoTitle(t, "Gokyo Cho La Pass Everest Base Camp Trek And Helicopter Return", "Gokyo, Cho La & Everest Base Camp Trek with Heli Return") },
  { id: "2026-12-title-gokyo-valley-with-renjo-la-pass-trek", slugs: ["gokyo-valley-with-renjo-la-pass-trek"], transform: (t) => seoTitle(t, "Gokyo Valley with Renjo La Pass Trek | Itinerary, cost and map", "Gokyo Valley with Renjo La Pass Trek | Itinerary & Cost") },
  { id: "2026-12-title-jiri-everest-base-camp-trek", slugs: ["jiri-everest-base-camp-trek"], transform: (t) => seoTitle(t, "Jiri to Everest Base Camp Trek | Itinerary, Guide, Map and Cost", "Jiri to Everest Base Camp Trek | Itinerary, Map & Cost") },
  { id: "2026-12-title-kathmandu-city-tour", slugs: ["kathmandu-city-tour"], transform: (t) => seoTitle(t, "Kathmandu City Tour | Sightseeing | Package | Cost | Itinerary", "Kathmandu City Tour | Sightseeing Package & Cost") },
  { id: "2026-12-title-langtang-circuit-trek", slugs: ["langtang-circuit-trek"], transform: (t) => seoTitle(t, "Langtang Circuit Trek | Langtang Gosainkund Helambu Itinerary", "Langtang Circuit Trek: Gosainkund & Helambu Itinerary") },
  { id: "2026-12-title-langtang-helicopter-tour", slugs: ["langtang-helicopter-tour"], transform: (t) => seoTitle(t, "Langtang Helicopter Tour, Information, Cost, Route Map, Itinerary", "Langtang Helicopter Tour | Cost, Route Map & Itinerary") },
  { id: "2026-12-title-luxury-lodge-trek-to-everest-base-camp-with-helicopter-return", slugs: ["luxury-lodge-trek-to-everest-base-camp-with-helicopter-return"], transform: (t) => seoTitle(t, "Luxury Lodge Trek To Everest Base Camp With Helicopter Return", "Luxury Lodge Everest Base Camp Trek with Heli Return") },
  { id: "2026-12-title-manang-trek", slugs: ["manang-trek"], transform: (t) => seoTitle(t, "Manang Trek | Cost | Itinerary | Map | Reviews | Book 2026 & 2027", "Manang Trek | Cost, Itinerary & Map 2026-27") },
  { id: "2026-12-title-manaslu-circuit-trek", slugs: ["manaslu-circuit-trek"], transform: (t) => seoTitle(t, "Manaslu Circuit Trek Cost & Itinerary | Group or Private Booking", "Manaslu Circuit Trek | Cost & Itinerary, Group or Private") },
  { id: "2026-12-title-mardi-himal-base-camp-helicopter-tour", slugs: ["mardi-himal-base-camp-helicopter-tour"], transform: (t) => seoTitle(t, "Mardi Himal Base Camp Helicopter Tour, Booking, Cost, Route Map", "Mardi Himal Base Camp Helicopter Tour | Cost & Route") },
  { id: "2026-12-title-mohare-hill-trek", slugs: ["mohare-hill-trek"], transform: (t) => seoTitle(t, "Mohare Hill Trek | Mohare Danda | Cost | Itinerary | Route Map", "Mohare Hill Trek (Mohare Danda) | Cost, Itinerary & Map") },
  { id: "2026-12-title-nepal-heritage-tour", slugs: ["nepal-heritage-tour"], transform: (t) => seoTitle(t, "Nepal Heritage Tour | Kathmandu | Lumbini | Chitwan | Pokhara", "Nepal Heritage Tour: Kathmandu, Lumbini, Chitwan, Pokhara") },
  { id: "2026-12-title-nepal-jungle-safari-tours", slugs: ["nepal-jungle-safari-tours"], transform: (t) => seoTitle(t, "Nepal Jungle Safari Tours | Bardia and Chitwan National Park cost", "Nepal Jungle Safari Tours | Chitwan & Bardia Cost") },
  { id: "2026-12-title-rolwaling-trek", slugs: ["rolwaling-trek"], transform: (t) => seoTitle(t, "Rolwaling Trek | Cost | Route | Map | Base Camp Adventure Treks", "Rolwaling Trek | Cost, Route & Map") },
  { id: "2026-12-title-short-annapurna-base-camp-trek-5-days", slugs: ["short-annapurna-base-camp-trek-5-days"], transform: (t) => seoTitle(t, "Short 5 Days Annapurna Base Camp Trek | Cost | Itineray | Guide", "Short 5 Days Annapurna Base Camp Trek | Cost & Itinerary") },
  { id: "2026-12-title-short-everest-base-camp-trek", slugs: ["short-everest-base-camp-trek"], transform: (t) => seoTitle(t, "Short Everest Base Camp Trek | 10 Days Itinerary, Map and Cost", "Short Everest Base Camp Trek | 10 Days Itinerary & Cost") },
  { id: "2026-12-title-sun-koshi-river-rafting", slugs: ["sun-koshi-river-rafting"], transform: (t) => seoTitle(t, "Sun Koshi River Rafting in Nepal | 9 Days Rafting in Sun Koshi", "Sun Koshi River Rafting in Nepal | 9 Days") },
  { id: "2026-12-title-tent-peak-climbing", slugs: ["tent-peak-climbing"], transform: (t) => seoTitle(t, "Tent Peak Climbing | Tharpu Chuli | Itinerary | Cost | Route Map", "Tent Peak (Tharpu Chuli) Climbing | Itinerary & Cost") },
  { id: "2026-12-title-tilicho-lake-trekking", slugs: ["tilicho-lake-trekking"], transform: (t) => seoTitle(t, "Tilicho Lake Trekking | Route Map | Cost | Review | 2026 & 2027", "Tilicho Lake Trekking | Route Map, Cost & Reviews") },
  { id: "2026-12-title-tsum-valley-and-manaslu-trek", slugs: ["tsum-valley-and-manaslu-trek"], transform: (t) => seoTitle(t, "Tsum Valley and Manaslu Trek | Cost | Map | Itinerary | Review", "Tsum Valley and Manaslu Trek | Cost, Map & Itinerary") },
  { id: "2026-12-title-upper-dolpo-to-mustang-trek", slugs: ["upper-dolpo-to-mustang-trek"], transform: (t) => seoTitle(t, "Upper Dolpo to Mustang Trek 27 Days Itineraries - Remote Trek", "Upper Dolpo to Mustang Trek | 27 Days Remote Trek") },
  // Spelling carried over from the old site (19 Dec 2026). Exact phrases only, so photo file names and links are untouched.
  { id: "2026-12-spelling-manaslu", slugs: ["manaslu-circuit-trek"], replace: [["Learn all bout Manaslu", "Learn all about Manaslu"]] },
  { id: "2026-12-spelling-poonhill3", slugs: ["3-days-ghorepani-poon-hill-trek"], replace: [["Food and Accomodation", "Food and Accommodation"]] },
  { id: "2026-12-spelling-luxury-ebc", slugs: ["luxury-lodge-trek-to-everest-base-camp-with-helicopter-return"], replace: [["Accomodation and Meals", "Accommodation and Meals"], ["The accomodation during this journey", "The accommodation during this journey"], ["minimizing teh risks", "minimizing the risks"]] },
  { id: "2026-12-spelling-ac-insurance", slugs: ["annapurna-circuit-trek"], replace: [["travel insurance wich covers", "travel insurance which covers"]] },
  { id: "2026-12-spelling-seti", slugs: ["seti-river-rafting"], replace: [["most recomended for", "most recommended for"]] },
  // 3 Nov 2026: clear typos
  { id: "2026-11-ebc3-namche", slugs: ["3-days-everest-base-camp-trek"], replace: [["Fly from Namche Bazaar (5,545 m / 18,192 ft) to Kala Patthar", "Fly from Namche Bazaar (3,440 m / 11,286 ft) to Kala Patthar (5,545 m / 18,192 ft)"]] },
  { id: "2026-11-ebcgokyo-altitudes", slugs: ["everest-base-camp-and-gokyo-trek"], replace: [["Namche Bazaar (33,440 m / 11,286 ft)", "Namche Bazaar (3,440 m / 11,286 ft)"], ["Machhermo (4,470 m / 15,715 ft)", "Machhermo (4,470 m / 14,665 ft)"]] },
  { id: "2026-11-gokyo-dole", slugs: ["gokyo-valley-trek"], replace: [["Dole (44,200 m / 13,780 ft)", "Dole (4,200 m / 13,780 ft)"]] },
  { id: "2026-11-renjo-namche", slugs: ["gokyo-valley-with-renjo-la-pass-trek"], replace: [["Namche Bazaar (33,440 m / 11,286 ft)", "Namche Bazaar (3,440 m / 11,286 ft)"]] },
  { id: "2026-11-pikey-walk", slugs: ["pikey-peak-trek"], replace: [["After a scenic 6–7-hour drive, we reach Japrey", "After a scenic 6–7-hour walk, we reach Japrey"]] },
  { id: "2026-11-poonhill-max", slugs: ["ghorepani-poon-hill-trek"], transform: (t) => (t.maxAltitude === 2860 ? { ...t, maxAltitude: 3210 } : t) },

  {
    id: "2026-11-kailash-nyalam",
    slugs: "*",
    // Nyalam is no longer on the overland route (see 2026-11-tibet-kerung).
    replace: [
      ["Hot spring bath is possible (only in Nyalam, and Chu Gomba on direct payment basis)", "Hot spring bath is possible (only at Chu Gomba, on direct payment basis)"],
      ["(nur in Nyalam und Chu Gomba, vor Ort zu zahlen)", "(nur in Chu Gomba, vor Ort zu zahlen)"],
      ["(uniquement à Nyalam et Chu Gomba, à payer sur place)", "(uniquement à Chu Gomba, à payer sur place)"],
      ["(solo en Nyalam y Chu Gomba, se paga allí)", "(solo en Chu Gomba, se paga allí)"],
    ],
    transform: (t) =>
      t.slug !== "mount-kailash-tour"
        ? t
        : days(t, (d) => ([2, 3, 12].includes(d.day) && typeof d.html === "string" ? { ...d, html: d.html.replace(/Nyalam/g, "Kerung (Gyirong)").replace(/data-meters="3750">3,750 m/g, 'data-meters="2700">2,700 m') } : d)),
  },
  { id: "2026-11-tsum-jagat", slugs: ["tsum-valley-and-manaslu-trek"], replace: [["Jagat (,340 m / 4,396 ft)", "Jagat (1,340 m / 4,396 ft)"]], transform: (t) => days(t, (d) => (d.title.includes("Jagat (1,340 m") && d.altitude == null ? { ...d, altitude: 1340 } : d)) },

  // 3 Nov 2026, agreed with the office
  {
    id: "2026-11-kalapatthar-5644",
    slugs: "*",
    regex: [[KP_NUM, "5$1644"], [/data-meters=\\?"5545\\?"/g, (m) => m.replace("5545", "5644")], [/18,192 ?ft/g, "18,517 ft"], [/18,187ft/g, "18,517 ft"]],
    transform: (t) => days(t.maxAltitude === 5545 ? { ...t, maxAltitude: 5644 } : t, (d) => (d.altitude === 5545 ? { ...d, altitude: 5644 } : d)),
  },
  {
    id: "2026-11-chola-5420",
    slugs: "*",
    replace: [["Cho La Pass (5,368 m / 17,612 ft)", "Cho La Pass (5,420 m / 17,782 ft)"]],
    regex: [[/data-meters=\\?"5368\\?">5,368 m/g, (m) => m.replace("5368", "5420").replace("5,368", "5,420")]],
  },
  {
    id: "2026-11-abc-bamboo-v2",
    slugs: ["annapurna-base-camp-trek", "annapurna-base-camp-trek-via-poon-hill", "short-annapurna-base-camp-trek-5-days", "tent-peak-climbing"],
    transform: (t) => {
      const out = days(t, (d) => {
        const toBamboo = /to Bamboo \(|back to Bamboo|Trek to Bamboo/.test(d.title);
        if (toBamboo) {
          d.title = d.title.replace("Bamboo (2,920 m / 9,580 ft)", "Bamboo (2,310 m / 7,579 ft)").replace("Bamboo (2345 meters)", "Bamboo (2,310 meters)").replace("Bamboo (2500m)", "Bamboo (2,310 m)");
          if (d.altitude === 2920 || d.altitude === 2345 || d.altitude === 2500) d.altitude = 2310;
          if (typeof d.html === "string") d.html = d.html.replace(/data-meters="2345">2,345 m/g, 'data-meters="2310">2,310 m');
        }
        // 1,780 m is Jhinu Danda, not Pokhara (822 m).
        if (typeof d.html === "string" && d.html.includes("Afterward, drive to Pokhara (")) d.html = d.html.replace(/Upon reaching Jhinu,/, "Upon reaching Jhinu (1,780 m),").replace(/drive to Pokhara \(<span class="measurement" data-meters="1780">1,780 m<\/span>\)/, 'drive to Pokhara (<span class="measurement" data-meters="822">822 m</span>)');
        if (d.title.includes("drive to Pokhara (2,345 m / 7,694 ft)")) {
          d.title = d.title.replace("Pokhara (2,345 m / 7,694 ft)", "Pokhara (822 m / 2,697 ft)");
          if (d.altitude === 2345) d.altitude = 822;
        }
        return d;
      });
      if (t.slug === "annapurna-base-camp-trek" && out.faqs) out.faqs = out.faqs.map((f) => ({ ...f, a: f.a.replace("part of the 13 days", "part of the 12 days") }));
      return out;
    },
  },
  {
    id: "2026-11-tibet-kerung",
    slugs: ["everest-base-camp-tour", "kathmandu-lhasa-everest-base-camp-tour", "kailash-tour-and-simikot-trek", "advanced-base-camp-with-lhasa-tour", "simikot-kailash-zhangmu-tour", "mount-kailash-tour"],
    // Translated day titles of the Everest Base Camp Tour (Tibet).
    replace: [
      ["Fahrt nach Zhangmu (2.300 m), 181 km", "Fahrt nach Kerung (Gyirong, 2.700 m)"],
      ["Route vers Zhangmu (2 300 m), 181 km", "Route vers Kerung (Gyirong, 2 700 m)"],
      ["Traslado a Zhangmu (2300 m), 181 km", "Traslado a Kerung (Gyirong, 2700 m)"],
      ["Fahrt nach Kathmandu (1.345 m)", "Fahrt über die Grenze bei Rasuwagadhi nach Kathmandu (1.345 m)"],
    ],
    transform: (t) => {
      // The Zhangmu / Kodari border has been closed to tourists since 2015; overland trips now use Kerung (Gyirong) and Rasuwagadhi.
      const set = (day: number, from: string, title: string, altitude?: number | null) => (d: Day) => (d.day === day && d.title.trim() === from ? { ...d, title, ...(altitude !== undefined ? { altitude } : {}) } : d);
      const steps: Record<string, ((d: Day) => Day)[]> = {
        "everest-base-camp-tour": [
          set(11, "Drive to Zhangmu (2300meters) – 181 k.m. Overnight at hotel.", "Drive to Kerung (Gyirong) (2,700 meters). Overnight at hotel.", 2700),
          set(12, "Drive to Kathmandu(1345 meters). Overnight at hotel.", "Drive to Kathmandu (1,345 meters) via the Rasuwagadhi border. Overnight at hotel."),
        ],
        "kathmandu-lhasa-everest-base-camp-tour": [
          set(8, "Tingri to Nyalam or Zhangmu.", "Drive Tingri – Kerung (Gyirong) [2,700m].", 2700),
          set(9, "Drive Nyalam – Kathmandu [1400m] 153km.", "Drive Kerung – Rasuwagadhi border – Kathmandu [1400m]."),
        ],
        "kailash-tour-and-simikot-trek": [
          set(22, "Drive from Saga to Nyalam", "Drive from Saga to Kerung (Gyirong) [2,700 m]", 2700),
          set(23, "Drive from Nyalam to Kathmandu via Zhangmu", "Drive from Kerung to Kathmandu via the Rasuwagadhi border"),
        ],
        "advanced-base-camp-with-lhasa-tour": [
          set(1, "Drive to Zhangmu, Tibet.", "Drive to Kerung (Gyirong), Tibet (2,700m), crossing at Rasuwagadhi.", 2700),
          set(2, "Acclimatize in Zhangmu.", "Acclimatize in Kerung (Gyirong)."),
          set(3, "Drive to Nyalam, Tibet (3,700m).", "Drive to Gyirong County town (Zongga), Tibet.", null),
          set(4, "Acclimatize in Nyalam.", "Acclimatize in Gyirong County town."),
        ],
        "mount-kailash-tour": [
          set(2, "Drive to Nylam (150km), 3750m", "Drive to Kerung (Gyirong), 2,700m, via the Rasuwagadhi border", 2700),
          set(3, "Rest Day at Nylam, 3750m: It is more a day for acclimatization.", "Rest Day at Kerung (Gyirong), 2,700m: It is more a day for acclimatization.", 2700),
          set(12, "Drive to Nylam or Zang Mu: (296km) 6-7 hr.", "Drive to Kerung (Gyirong), 2,700m.", 2700),
          set(13, "Drive back to Kathmandu (150 km) 9-10 hr.", "Drive back to Kathmandu via the Rasuwagadhi border."),
        ],
        "simikot-kailash-zhangmu-tour": [set(19, "Drive Nyalam – Zhangmu – Kathmandu.", "Drive via Kerung (Gyirong) and the Rasuwagadhi border to Kathmandu.")],
      };
      let out = days(t, (d) => (steps[String(t.slug)] ?? []).reduce((x, f) => f(x), d));
      if (t.slug === "simikot-kailash-zhangmu-tour") {
        const k = (s?: string) => (typeof s === "string" ? s.replace(/Zhangmu/g, "Kerung") : s);
        out = {
          ...out,
          title: k(out.title),
          summary: k(out.summary),
          overview: k(out.overview),
          seo: out.seo ? { ...out.seo, title: k(out.seo.title as string), description: k(out.seo.description as string) } : out.seo,
          cover: out.cover ? { ...out.cover, alt: k(out.cover.alt) } : out.cover,
          gallery: out.gallery?.map((g) => ({ ...g, alt: k(g.alt) })),
          facts: Array.isArray(out.facts) ? (out.facts as { label: string; value: string }[]).map((f) => ({ ...f, value: k(f.value) as string })) : out.facts,
        };
      }
      return out;
    },
  },
  // Last, so they see the titles the fixes above produced.
  ...PACKAGE_TITLES.map(([slug, old, next]): Fix => ({ id: `2026-12-23-package-title-${slug}`, slugs: [slug], transform: (t) => seoTitle(t, old, next) })),
  ...DAY_COUNTS.map(([slug, old, next]): Fix => ({ id: `2026-12-23-days-${slug}`, slugs: [slug], transform: (t) => setDays(t, old, next) })),
];

const escapeJson = (s: string) => JSON.stringify(s).slice(1, -1);

/** Applies one fix to a trip (or to any JSON value that belongs to it, such as its translations). */
/** One-time corrections for content other than trips (destinations, blog posts…), same rules as FIXES. */
export const OTHER_FIXES: (Fix & { collection: string })[] = [
  { id: "2026-12-title-activities-nepal-tour", collection: "activities", slugs: ["nepal-tour"], transform: (t) => seoTitle(t, "Nepal Tour Package | Nepal Travel Agency | Base Camp Adventure Travel", "Nepal Tour Packages | Local Nepal Travel Agency") },
  { id: "2026-12-title-posts-luxury-hotels-in-everest-region", collection: "posts", slugs: ["luxury-hotels-in-everest-region"], transform: (t) => seoTitle(t, "Luxury Hotels in Everest Region | Best High-End Stays & Lodges", "Luxury Hotels in the Everest Region | Best Lodges") },
  { id: "2026-12-title-posts-everest-luxury-trek-vs-classic-ebc-trek", collection: "posts", slugs: ["everest-luxury-trek-vs-classic-ebc-trek"], transform: (t) => seoTitle(t, "Everest Luxury Trek vs. Classic EBC Trek | Which is Best for You?", "Everest Luxury Trek vs Classic EBC Trek: Which to Choose?") },
  { id: "2026-12-title-posts-kanchenjunga-trek-in-march", collection: "posts", slugs: ["kanchenjunga-trek-in-march"], transform: (t) => seoTitle(t, "Kanchenjunga Trek in March | Weather, Trail Conditions & Tips", "Kanchenjunga Trek in March | Weather, Trails & Tips") },
  { id: "2026-12-title-posts-when-is-the-best-time-for-kanchenjunga-trek", collection: "posts", slugs: ["when-is-the-best-time-for-kanchenjunga-trek"], transform: (t) => seoTitle(t, "When is the Best Time for Kanchenjunga Trek? | Seasonal Guide", "Best Time for Kanchenjunga Trek | Seasonal Guide") },
  { id: "2026-12-title-posts-manaslu-circuit-trek-in-march", collection: "posts", slugs: ["manaslu-circuit-trek-in-march"], transform: (t) => seoTitle(t, "Manaslu Circuit Trek in March | Scenic Trails & Mountain Views", "Manaslu Circuit Trek in March | Trails & Mountain Views") },
  { id: "2026-12-title-posts-everest-base-camp-trek-in-april", collection: "posts", slugs: ["everest-base-camp-trek-in-april"], transform: (t) => seoTitle(t, "Everest Base Camp Trek in April | Weather & Temperature Details", "Everest Base Camp Trek in April | Weather & Temperature") },
  { id: "2026-12-title-posts-everest-three-pass-trek-difficulty", collection: "posts", slugs: ["everest-three-pass-trek-difficulty"], transform: (t) => seoTitle(t, "Everest Three Pass Trek Difficulty | Tips to Help You Prepare", "Everest Three Passes Trek Difficulty | How to Prepare") },
  { id: "2026-12-title-posts-manaslu-trek-map", collection: "posts", slugs: ["manaslu-trek-map"], transform: (t) => seoTitle(t, "Manaslu Circuit Trek Map - Elevation and route Routes Explained", "Manaslu Circuit Trek Map | Elevation & Route Explained") },
  { id: "2026-12-title-posts-three-passes-trek-vs-everest-base-camp-trek", collection: "posts", slugs: ["three-passes-trek-vs-everest-base-camp-trek"], transform: (t) => seoTitle(t, "Three Passes Trek vs Everest Base Camp Trek - Checkout the Routes", "Three Passes Trek vs Everest Base Camp Trek: Route Guide") },
  { id: "2026-12-title-posts-everest-base-camp-trek-in-february", collection: "posts", slugs: ["everest-base-camp-trek-in-february"], transform: (t) => seoTitle(t, "Everest Base Camp Trek in February - Early Feb is the Best Time", "Everest Base Camp Trek in February | Weather & Tips") },
  { id: "2026-12-title-posts-annapurna-base-camp-trek-in-august", collection: "posts", slugs: ["annapurna-base-camp-trek-in-august"], transform: (t) => seoTitle(t, "Annapurna Base Camp Trek in August | Weather | Difficulties Guide", "Annapurna Base Camp Trek in August | Weather & Difficulty") },
  { id: "2026-12-title-posts-everest-base-camp-trek-8-days", collection: "posts", slugs: ["everest-base-camp-trek-8-days"], transform: (t) => seoTitle(t, "Everest Base Camp Trek 8 Days Itinerary and Other Detail Guide", "Everest Base Camp Trek in 8 Days | Itinerary & Guide") },
  { id: "2026-12-title-posts-trekking-in-nepal-in-october", collection: "posts", slugs: ["trekking-in-nepal-in-october"], transform: (t) => seoTitle(t, "Trekking in Nepal in October | Best Trekking Trails for October", "Trekking in Nepal in October | Best Trails for October") },
  { id: "2026-12-title-posts-namche-bazaar-to-gokyo-trek", collection: "posts", slugs: ["namche-bazaar-to-gokyo-trek"], transform: (t) => seoTitle(t, "Namche Bazaar to Gokyo Trek - Need Help From Namche? Contact Us", "Namche Bazaar to Gokyo Trek | Route & Itinerary Guide") },
  { id: "2026-12-title-posts-annapurna-circuit-trek-10-days", collection: "posts", slugs: ["annapurna-circuit-trek-10-days"], transform: (t) => seoTitle(t, "Annapurna Circuit Trek 10 Days Itineraries - A Complete Guide", "Annapurna Circuit Trek in 10 Days | Complete Itinerary") },
  { id: "2026-12-title-posts-annapurna-base-camp-trek-in-october", collection: "posts", slugs: ["annapurna-base-camp-trek-in-october"], transform: (t) => seoTitle(t, "Annapurna Base Camp Trek in October | Weather / Temperature Guide", "Annapurna Base Camp Trek in October | Weather Guide") },
  { id: "2026-12-title-posts-manaslu-trek-in-september-october-november", collection: "posts", slugs: ["manaslu-trek-in-september-october-november"], transform: (t) => seoTitle(t, "Manaslu Trek in September, October & November - Guide for Autumn", "Manaslu Trek in Autumn: September, October & November") },
  { id: "2026-12-title-posts-mardi-himal-trek-map", collection: "posts", slugs: ["mardi-himal-trek-map"], transform: (t) => seoTitle(t, "Mardi Himal Trek Map, How Many Distance You Have to Walk Daily?", "Mardi Himal Trek Map | Daily Walking Distances") },
  { id: "2026-12-title-posts-everest-base-camp-trek-with-kids", collection: "posts", slugs: ["everest-base-camp-trek-with-kids"], transform: (t) => seoTitle(t, "Everest Base Camp Trek with Kid | Long Distance Trek Difficulties", "Everest Base Camp Trek with Kids | Difficulty & Tips") },
  { id: "2026-12-title-posts-annapurna-base-camp-trek-distance", collection: "posts", slugs: ["annapurna-base-camp-trek-distance"], transform: (t) => seoTitle(t, "Annapurna Base Camp Trek Distance - Day to Day Distance Guide", "Annapurna Base Camp Trek Distance | Day-by-Day Guide") },
  { id: "2026-12-title-posts-annapurna-base-camp-trek-weather-in-autumn", collection: "posts", slugs: ["annapurna-base-camp-trek-weather-in-autumn"], transform: (t) => seoTitle(t, "Annapurna Base Camp Trek Weather in September, October & November", "Annapurna Base Camp Weather in Sept, Oct & Nov") },
  { id: "2026-12-title-posts-what-to-wear-in-nepal", collection: "posts", slugs: ["what-to-wear-in-nepal"], transform: (t) => seoTitle(t, "What to wear in Nepal? Winter Clothes in Nepal -BaseCampAdventure", "What to Wear in Nepal | Winter Clothing Guide") },
  { id: "2026-12-title-posts-bungee-jumping-in-nepal", collection: "posts", slugs: ["bungee-jumping-in-nepal"], transform: (t) => seoTitle(t, "Bungee Jumping in Nepal-The Last Resort Nepal | BaseCampAdventure", "Bungee Jumping in Nepal at The Last Resort | Guide") },
  { id: "2026-12-title-pages-culture-of-nepal", collection: "pages", slugs: ["culture-of-nepal"], transform: (t) => seoTitle(t, "Culture of Nepal - Understanding the DiveArsity of Ethnic Groups", "Culture of Nepal | The Diversity of Its Ethnic Groups") },
  { id: "2026-12-spelling-everest-region", collection: "destinations", slugs: ["everest-region"], replace: [["Everest riegion has several trekking routes from easy to stenarous deficulty lavel.", "Everest region has several trekking routes from easy to strenuous difficulty level."]] },
  { id: "2026-12-spelling-ebc-faqs", collection: "posts", slugs: ["everest-base-camp-trek-faqs"], replace: [["to provide them accomodation, there are", "to provide them accommodation, there are"]] },
  { id: "2026-12-cover-important-lessons-that-trekking-to-nepal", collection: "posts", slugs: ["important-lessons-that-trekking-to-nepal-will-teach-you"], transform: (t) => (t.cover && (t.cover as { src?: string }).src ? t : { ...t, cover: { src: "/media/2019/06/everest-base-camp-trek.webp", w: 1600, h: 1067, alt: "Namche Bazaar at sunrise below the Everest region peaks, Nepal" } }) },
  { id: "2026-12-cover-tour-success-great-secrets-for-delegatin", collection: "posts", slugs: ["tour-success-great-secrets-for-delegating"], transform: (t) => (t.cover && (t.cover as { src?: string }).src ? t : { ...t, cover: { src: "/photos/page-team.webp", w: 2400, h: 1080, alt: "Base Camp Adventure guide and traveller with the company banner at Larke Pass" } }) },
  { id: "2026-12-cover-why-are-people-hiking-more-often", collection: "posts", slugs: ["why-are-people-hiking-more-often"], transform: (t) => (t.cover && (t.cover as { src?: string }).src ? t : { ...t, cover: { src: "/photos/page-about-group.webp", w: 2400, h: 1600, alt: "Smiling hikers in front of Dhaulagiri on a trek in Nepal" } }) },
  { id: "2026-12-hide-video-review-copies", collection: "videoReviews", slugs: ["review-preview-2", "review-preview-3", "review-preview-4", "review-preview-5"], transform: (t) => ({ ...t, hidden: true }) },
  { id: "2026-12-spelling-manaslu-cost", collection: "posts", slugs: ["manaslu-trek-cost"], replace: [["connected with teh world", "connected with the world"]] },
];

export function applyFix<T>(value: T, fix: Fix, slug?: string): T {
  if (value == null) return value;
  let s = JSON.stringify(value);
  for (const [a, b] of fix.replace ?? []) s = s.split(escapeJson(a)).join(escapeJson(b));
  for (const [re, b] of fix.regex ?? []) s = typeof b === "string" ? s.replace(re, b) : s.replace(re, b as (m: string, ...g: string[]) => string);
  let o = JSON.parse(s) as T;
  if (fix.transform && o && typeof o === "object" && !Array.isArray(o) && (slug ?? (o as TripData).slug)) {
    const hadSlug = "slug" in (o as object);
    const t = fix.transform({ ...(o as TripData), slug: (o as TripData).slug ?? slug }) as TripData;
    if (!hadSlug) delete t.slug;
    o = t as T;
  }
  return o;
}

export const appliesTo = (fix: Fix, slug: string) => fix.slugs === "*" || fix.slugs.includes(slug);
