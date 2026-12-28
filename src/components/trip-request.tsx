"use client";

import { tellTawk } from "@/lib/tawk";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Check, CircleCheckBig, Loader2, Send } from "lucide-react";
import { WhatsappIcon } from "@/components/icons";
import { looksLikeEmail, suggestEmail } from "@/lib/email-typo";
import { site, whatsappHref } from "@/lib/site";
import { cn } from "@/lib/utils";

export type RequestTrip = { slug: string; title: string; days: number };

const daysText = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;
type Key = "name" | "email" | "message";

/**
 * "Customize your trip": one short form. Opened from a trip page (?trip=slug)
 * it already has that trip's name and length filled in.
 */
export function TripRequest({ trips }: { trips: RequestTrip[] }) {
  const params = useSearchParams();
  const [f, setF] = useState(() => {
    const from = trips.find((t) => t.slug === params.get("trip"));
    return { name: "", email: "", phone: "", duration: from ? daysText(from.days) : "", trip: from?.title ?? "", message: "", website: "" };
  });
  // The length follows the chosen trip until the traveller types their own.
  const ownDuration = useRef(false);
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<Key, string>>>({});
  const [error, setError] = useState("");
  const [ref, setRef] = useState("");

  const set = (k: keyof typeof f, v: string) => {
    setF((s) => ({ ...s, [k]: v }));
    if (k in errors) setErrors((e) => ({ ...e, [k]: undefined }));
  };
  const setTrip = (v: string) => {
    const match = trips.find((t) => t.title.toLowerCase() === v.trim().toLowerCase());
    setF((s) => ({ ...s, trip: v, duration: match && !ownDuration.current ? daysText(match.days) : s.duration }));
  };

  const typo = checked ? suggestEmail(f.email) : null;
  const emailOk = checked && looksLikeEmail(f.email) && !typo && !errors.email;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const found: Partial<Record<Key, string>> = {};
    if (f.name.trim().length < 2) found.name = "Please tell us your name.";
    if (!looksLikeEmail(f.email)) found.email = "Please enter a valid email address.";
    if (f.message.trim().length < 5) found.message = "Please write a few words about the trip you'd like.";
    setErrors(found);
    setError("");
    const first = (["name", "email", "message"] as const).find((k) => found[k]);
    if (first) return document.getElementById(`r-${first}`)?.focus();
    setBusy(true);
    try {
      const match = trips.find((t) => t.title.toLowerCase() === f.trip.trim().toLowerCase());
      const res = await fetch("/api/enquiry/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "trip-request", ...f, tripSlug: match?.slug ?? "" }),
      });
      const json = await res.json().catch(() => ({ ok: false }));
      if (json.field === "email") {
        setErrors({ email: json.error });
        document.getElementById("r-email")?.focus();
        return;
      }
      if (!json.ok) throw new Error(json.error ?? "Something went wrong. Please try again or WhatsApp us.");
      tellTawk("enquiry", { name: f.name, email: f.email, phone: f.phone, reference: json.reference, trip: f.trip });
      setRef(json.reference);
    } catch (err) {
      setError(err instanceof TypeError ? "We couldn't reach the server. Please check your connection and try again." : (err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (ref) {
    return (
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="rounded-2xl border border-line bg-card p-6 text-center sm:p-12">
        <span className="bg-glacier-soft text-pine mx-auto grid size-16 place-items-center rounded-full">
          <CircleCheckBig className="size-8" aria-hidden />
        </span>
        <h3 className="font-display mt-6 text-3xl text-ink sm:text-4xl">
          Namaste, <span className="accent-word">your request is in.</span>
        </h3>
        <p className="mx-auto mt-3 max-w-md text-ink-soft">
          Our Kathmandu team will reply to <strong className="font-semibold break-words text-ink">{f.email.trim()}</strong> with ideas and a price for your trip.
        </p>
        <p className="mx-auto mt-5 inline-block rounded-lg bg-snow-2 px-4 py-2 font-mono text-sm">Reference {ref}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <a href={whatsappHref(`Namaste, I just sent trip request ${ref}.`)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-lg border border-line px-5 py-3 text-sm font-semibold">
            <WhatsappIcon className="size-4 text-[#25D366]" /> Follow up on WhatsApp
          </a>
          <Link href="/trip/" className="bg-pine hover:bg-pine-deep inline-flex items-center gap-2 rounded-lg px-5 py-3 text-sm font-bold text-white">
            Keep exploring trips <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </motion.div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1.35fr_0.65fr] lg:items-start lg:gap-8">
      <form onSubmit={submit} noValidate className="rounded-2xl border border-line bg-card p-5 sm:p-8">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Your name" id="r-name" required error={errors.name}>
            <input id="r-name" autoComplete="name" maxLength={120} value={f.name} onChange={(e) => set("name", e.target.value)} className="input" {...bad("r-name", errors.name)} />
          </Field>

          <Field label="Email" id="r-email" required error={errors.email}>
            <div className="relative">
              <input
                id="r-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={200}
                value={f.email}
                onChange={(e) => { set("email", e.target.value); setChecked(false); }}
                onBlur={() => setChecked(f.email.trim().length > 0)}
                className={cn("input", emailOk && "pr-11")}
                {...bad("r-email", errors.email)}
              />
              {emailOk ? <Check className="text-moss pointer-events-none absolute top-1/2 right-4 size-5 -translate-y-1/2" aria-hidden /> : null}
            </div>
            {typo ? (
              <p className="mt-1.5 text-sm text-ink-soft" role="status">
                Did you mean{" "}
                <button type="button" onClick={() => set("email", typo)} className="text-pine font-bold break-all underline">{typo}</button>?
              </p>
            ) : null}
          </Field>

          <Field label="Phone / WhatsApp" id="r-phone" optional>
            <input id="r-phone" type="tel" autoComplete="tel" maxLength={40} placeholder="+1 555 123 4567" value={f.phone} onChange={(e) => set("phone", e.target.value)} className="input" />
          </Field>

          <Field label="Trip duration" id="r-duration" optional>
            <input id="r-duration" autoComplete="off" maxLength={40} placeholder="e.g. 12 days" value={f.duration} onChange={(e) => { ownDuration.current = e.target.value !== ""; set("duration", e.target.value); }} className="input" />
          </Field>

          <Field label="Trip name" id="r-trip" optional wide>
            <input id="r-trip" list="r-trips" autoComplete="off" maxLength={200} placeholder="Start typing, e.g. Everest Base Camp Trek" value={f.trip} onChange={(e) => setTrip(e.target.value)} className="input" />
            <datalist id="r-trips">
              {trips.map((t) => (
                <option key={t.slug} value={t.title}>{daysText(t.days)}</option>
              ))}
            </datalist>
          </Field>

          <Field label="Your message" id="r-message" required wide error={errors.message}>
            <textarea
              id="r-message"
              rows={6}
              maxLength={5000}
              placeholder="Tell us about the trip you'd like: travel dates, how many people, your budget, and anything else we should know."
              value={f.message}
              onChange={(e) => set("message", e.target.value)}
              className="input py-3"
              {...bad("r-message", errors.message)}
            />
          </Field>
          <input type="text" name="website" tabIndex={-1} autoComplete="off" value={f.website} onChange={(e) => set("website", e.target.value)} className="hidden" aria-hidden />
        </div>

        {error ? (
          <p role="alert" className="bg-crimson/10 text-crimson mt-5 rounded-lg px-4 py-3 text-sm font-medium">{error}</p>
        ) : null}

        <div className="mt-6 flex flex-col gap-4 sm:flex-row-reverse sm:items-center sm:justify-between">
          <button type="submit" disabled={busy} className="bg-pine hover:bg-pine-deep inline-flex shrink-0 items-center justify-center gap-2 rounded-lg px-8 py-4 text-sm font-bold text-white transition-colors disabled:opacity-60">
            {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Send className="size-4" aria-hidden />} {busy ? "Sending…" : "Submit"}
          </button>
          <p className="text-xs leading-relaxed text-muted">
            We only use your details to plan this trip. See our <Link href="/privacy-policy/" className="text-pine underline">privacy policy</Link>.
          </p>
        </div>
      </form>

      <aside className="rounded-2xl border border-line bg-snow-2 p-5 sm:p-6 lg:sticky lg:top-28" aria-label="What happens next">
        <p className="eyebrow text-pine">What you get</p>
        <ul className="mt-4 space-y-2.5 text-sm text-ink-soft">
          {["Free, with no obligation", "Planned by our Kathmandu team", "Every detail can change"].map((t) => (
            <li key={t} className="flex items-center gap-2">
              <Check className="text-pine size-4 shrink-0" aria-hidden /> {t}
            </li>
          ))}
        </ul>
        <a href={whatsappHref("Namaste, I'd like help planning a trip.")} target="_blank" rel="noopener noreferrer" className="mt-6 flex items-center gap-3 rounded-xl bg-card p-3.5 text-sm hover:ring-1 hover:ring-pine/30">
          <WhatsappIcon className="size-6 shrink-0 text-[#25D366]" />
          <span>
            <span className="block font-bold">Rather talk it through?</span>
            <span className="text-muted">WhatsApp {site.mobile}, available 24/7</span>
          </span>
        </a>
      </aside>
    </div>
  );
}

/** Marks a field as wrong for screen readers and in red. */
const bad = (id: string, error?: string) => (error ? { "aria-invalid": true, "aria-describedby": `${id}-error`, style: { borderColor: "var(--crimson)" } } : {});

function Field({ label, id, required, optional, wide, error, children }: { label: string; id: string; required?: boolean; optional?: boolean; wide?: boolean; error?: string; children: React.ReactNode }) {
  return (
    <div className={cn("min-w-0", wide && "sm:col-span-2")}>
      <label htmlFor={id} className="mb-2 block text-sm font-semibold">
        {label}
        {required ? <span className="text-crimson" aria-hidden> *</span> : null}
        {optional ? <span className="font-normal text-muted"> (optional)</span> : null}
      </label>
      {children}
      {error ? <p id={`${id}-error`} role="alert" className="text-crimson mt-1.5 text-sm font-medium">{error}</p> : null}
    </div>
  );
}
