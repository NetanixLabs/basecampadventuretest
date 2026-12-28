/** Bhutan and Tibet have their own pages, so the all-trips page leaves their trips out. */
export const hasOwnPage = (trip: { destinations: string[] }) => trip.destinations.some((d) => d === "bhutan" || d === "tibet");
