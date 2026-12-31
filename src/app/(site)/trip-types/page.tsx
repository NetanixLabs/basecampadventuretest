import { ActivitiesIndex } from "@/components/activities-index";
import { pageSeo } from "@/lib/content";
import { meta } from "@/lib/seo";

/** WordPress had this listing at its own URL; it stays live with its own canonical. */
export const generateMetadata = () => meta({
  seo: pageSeo("trip-types"),
  path: "/trip-types/",
  title: "Trip Types",
  description: "Trekking, peak climbing, cultural tours, rafting, day tours, Bhutan and Tibet: every kind of trip Base Camp Adventure runs.",
});

export default function TripTypes() {
  return <ActivitiesIndex path="/trip-types/" />;
}
