import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setPreviewOverlay } from "@/lib/content";
import { readPreview } from "@/lib/server/preview";
import TripPage, { generateMetadata as tripMetadata } from "../../trip/[slug]/page";
import SlugPage, { generateMetadata as slugMetadata } from "../../[slug]/page";
import MemberPage, { generateMetadata as memberMetadata } from "../../team/[slug]/page";

export const dynamic = "force-dynamic";

const PRIVATE = { index: false, follow: false, nocache: true };

/** The link's content, with its unpublished changes switched on for this request. */
const open = cache(async (token: string) => {
  const p = await readPreview(token);
  if (p) setPreviewOverlay({ key: p.key, slug: p.slug, item: p.item });
  return p;
});

/** The title and description as they will be published, so SEO tools can check them here. Never indexed. */
export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const p = await open((await params).token);
  if (!p) return { title: "Preview", robots: PRIVATE };
  const props = { params: Promise.resolve({ slug: p.slug }) };
  const m = await (p.key === "trips" ? tripMetadata(props) : p.key === "team" ? memberMetadata(props) : slugMetadata(props));
  return { ...m, alternates: {}, robots: PRIVATE };
}

/**
 * A private preview link from the admin: the real page, with the item's
 * unpublished changes, for this request only. Nothing here is live.
 */
export default async function PreviewPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const p = await open(token);
  if (!p) notFound();
  const props = { params: Promise.resolve({ slug: p.slug }) };
  const admin = (process.env.ADMIN_URL ?? "https://admin.basecampadventure.com").replace(/\/$/, "");
  const back = p.entryId ? `${admin}/c/${p.key}/${p.entryId}` : `${admin}/c/${p.key}`;
  const until = new Date(p.expiresAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kathmandu" });
  return (
    <>
      {p.key === "trips" ? <TripPage {...props} /> : p.key === "team" ? <MemberPage {...props} /> : <SlugPage {...props} />}
      <div role="status" className="fixed inset-x-3 bottom-3 z-[95] mx-auto flex max-w-xl flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-2xl bg-ink px-4 py-3 text-sm text-snow shadow-2xl sm:inset-x-6">
        <p className="min-w-0"><strong className="font-semibold">Preview, not live yet.</strong> <span className="opacity-80">Only people with this link see it, until {until} (Nepal time). Publish in the admin to put it live.</span></p>
        <a href={back} className="shrink-0 rounded-full bg-snow px-4 py-1.5 font-semibold text-ink hover:opacity-90">Back to editing</a>
      </div>
    </>
  );
}
