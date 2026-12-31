"use client";

import { useId } from "react";
import { inputClass, Label } from "@/components/admin/ui";
import type { Ctx } from "@/components/admin/form/fields";
import { ImagePathField } from "@/components/admin/form/media-field";
import { DESCRIPTION_MAX, fullTitle, googleDescription, sharingImage, tripLead } from "@/lib/seo-text";
import type { Trip } from "@/lib/types";
import { cn } from "@/lib/utils";

type Seo = { title?: string | null; description?: string | null; ogImage?: string | null; noindex?: boolean };

const strip = (s: unknown) => String(s ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

/** The automatic line in front of a trip's summary, as the website writes it. */
function leadOf(d: Record<string, unknown>) {
  try {
    return tripLead(d as unknown as Trip);
  } catch {
    return null; // a half-filled new trip
  }
}

/**
 * Title, description and sharing image, with length guidance and a live
 * preview. The preview uses the website's own rules (src/lib/seo-text.ts), so
 * it shows exactly what is published.
 */
export function SeoField({ value, onChange, ctx }: { value: Seo; onChange: (v: Seo) => void; ctx: Ctx }) {
  const id = useId();
  const set = (k: keyof Seo, v: unknown) => onChange({ ...value, [k]: v });
  const d = ctx.data;
  const name = String(d.title ?? d.name ?? "") + (ctx.urlPattern?.startsWith("/destinations/") ? " Trips & Treks" : "");
  const isTrip = Boolean(ctx.urlPattern?.startsWith("/trip/"));
  const fallbackTitle = fullTitle(null, name);
  const fallbackDesc = googleDescription({ lead: isTrip ? leadOf(d) : null, fallback: strip(d.summary || d.excerpt || d.description || d.html || d.overview) });
  const title = fullTitle(value.title, name);
  const desc = value.description?.trim() ? googleDescription({ typed: value.description, fallback: "" }) : fallbackDesc;
  const typedLength = (value.description ?? "").replace(/\s+/g, " ").trim().length;
  const skipped = Boolean(value.ogImage?.trim()) && !sharingImage(value.ogImage);
  const slug = String(d.slug ?? "");
  const url = ctx.urlPattern ? `${ctx.siteUrl.replace(/^https?:\/\//, "")}${ctx.urlPattern.replace("{slug}", slug)}` : ctx.siteUrl.replace(/^https?:\/\//, "");

  const meter = (n: number, good: [number, number], max: number) => (
    <span className={cn("text-xs font-semibold", n === 0 ? "text-muted" : n < good[0] ? "text-amber-600" : n <= good[1] ? "text-emerald-600" : n <= max ? "text-amber-600" : "text-red-600")}>
      {n} characters {n === 0 ? "" : n < good[0] ? "· a bit short" : n <= good[1] ? "· good" : n <= max ? "· may be cut off" : "· too long"}
    </span>
  );

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
      <div className="space-y-5">
        <div>
          <Label htmlFor={`${id}t`} hint={meter((value.title ?? "").length, [35, 60], 65)} info={<>Put the main search phrase first, e.g. "Everest Base Camp Trek 14 Days: Cost & Itinerary". The company name is added when the whole title still fits in 60 characters; the preview shows the result.</>}>Title in Google</Label>
          <input id={`${id}t`} value={value.title ?? ""} onChange={(e) => set("title", e.target.value)} placeholder={fallbackTitle} className={inputClass} />
        </div>
        <div>
          <Label htmlFor={`${id}d`} hint={meter(typedLength, [120, 155], DESCRIPTION_MAX)} info={<>A sentence or two that makes people want to click. Mention what's unique. It is published exactly as you type it.</>}>Description in Google</Label>
          <textarea id={`${id}d`} value={value.description ?? ""} onChange={(e) => set("description", e.target.value)} placeholder={fallbackDesc} rows={3} className={inputClass} />
          {typedLength > DESCRIPTION_MAX ? <p className="mt-1.5 text-xs font-semibold text-red-600">Too long: only the first {DESCRIPTION_MAX} characters are published, as in the preview. Shorten it to keep your ending.</p> : null}
          {!typedLength ? <p className="mt-1.5 text-xs text-muted">Empty: the website writes it for you, shown in grey.</p> : null}
        </div>
        <div>
          <Label htmlFor={`${id}o`} info={<>The photo shown when this page is shared on WhatsApp or Facebook. Empty uses the main photo.</>}>Sharing image (optional)</Label>
          <ImagePathField id={`${id}o`} value={value.ogImage ?? ""} onChange={(v) => set("ogImage", v)} folder="sharing" noPreview={skipped} />
          {skipped ? <p className="mt-1.5 text-xs text-muted">This address is from the old website or another site, so the page&apos;s main photo is used. Choose a photo to change it.</p> : null}
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={Boolean(value.noindex)} onChange={(e) => set("noindex", e.target.checked)} className="size-4 accent-[var(--pine)]" />
          Hide this page from Google (noindex)
        </label>
      </div>
      <div>
        <p className="mb-2 text-xs font-semibold tracking-wide text-muted uppercase">Google preview</p>
        <div className="rounded-2xl border border-line bg-white p-4 text-left font-[arial,sans-serif] dark:bg-[#202124]">
          <p className="truncate text-xs text-[#4d5156] dark:text-[#bdc1c6]">{url}</p>
          <p className="mt-1 line-clamp-2 text-lg leading-snug text-[#1a0dab] dark:text-[#8ab4f8]">{title}</p>
          <p className="mt-1 text-sm leading-snug text-[#4d5156] dark:text-[#bdc1c6]">{desc || "Add a description so Google doesn't pick a random sentence."}</p>
        </div>
        {value.noindex ? <p className="mt-2 text-xs font-semibold text-red-600">Hidden from search engines.</p> : null}
      </div>
    </div>
  );
}
