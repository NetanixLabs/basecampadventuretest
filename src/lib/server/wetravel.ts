import "server-only";
import { cfg } from "@/lib/admin/config";

/**
 * WeTravel Partner API v3: one payment link per booking.
 *
 *   1. POST {base}/auth/tokens/access   Authorization: Bearer <Partner API key>
 *      → { access_token } valid for 1 hour (the key itself is a "refresh token")
 *   2. POST {base}/payment_links        Authorization: Bearer <access_token>
 *      → { uuid, checkout_url }
 *   production https://api.wetravel.com/v3   sandbox https://api.demo.wetravel.to/v3
 *   (developer.wetravel.com/v3/reference/authentication, …/createpaymentlink)
 *
 * The key is set in Admin → Settings → Keys & email (or the server's .env) and
 * never reaches the browser. Without a key the site runs in "request" mode:
 * the booking is recorded and the office sends the link, or the trip's own
 * WeTravel checkout link (if one was added to the trip) is used.
 */

const base = async () => ((await cfg("WETRAVEL_ENV")) === "sandbox" ? "https://api.demo.wetravel.to/v3" : "https://api.wetravel.com/v3");

export const wetravelEnabled = async () => Boolean(await cfg("WETRAVEL_API_KEY"));

/** Checkout addresses we're willing to send travellers to. */
export const isWetravelUrl = (u: string | null | undefined): u is string => Boolean(u && /^https:\/\/([a-z0-9-]+\.)*(wetravel\.com|wetravel\.to)\//.test(u));

/** The short-lived access token, reused until 5 minutes before it runs out. */
let token: { sig: string; value: string; until: number } | null = null;

async function accessToken(key: string, api: string): Promise<string | { error: string }> {
  const sig = `${api}|${key.slice(-12)}`;
  if (token && token.sig === sig && token.until > Date.now()) return token.value;
  try {
    const res = await fetch(`${api}/auth/tokens/access`, {
      method: "POST",
      headers: { Accept: "application/json", Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(15_000),
    });
    const json = (await res.json().catch(() => ({}))) as { access_token?: string; data?: { access_token?: string } };
    const value = json.access_token ?? json.data?.access_token;
    if (!res.ok || !value) return { error: res.status === 401 || res.status === 403 ? "WeTravel refused the API key (check it in Settings → Keys & email, and the mode: production or sandbox)" : `WeTravel sign-in failed (${res.status})` };
    token = { sig, value, until: Date.now() + 55 * 60_000 };
    return value;
  } catch {
    return { error: "WeTravel could not be reached" };
  }
}

const cents = (n: number) => Math.round(n * 100);

export async function createPaymentLink(input: {
  reference: string;
  title: string;
  startDate: string;
  days: number;
  amount: number;
  /** Paid now; the rest is due 30 days before the trip (or as late as possible if it's sooner). */
  deposit?: number;
}): Promise<{ url: string; id: string | null } | { error: string }> {
  const key = await cfg("WETRAVEL_API_KEY");
  if (!key) return { error: "WeTravel is not configured" };
  const api = await base();
  const access = await accessToken(key.trim(), api);
  if (typeof access !== "string") return access;

  const start = new Date(`${input.startDate}T00:00:00Z`);
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + Math.max(0, input.days - 1));
  const price = cents(input.amount);
  const deposit = input.deposit ? Math.min(price, cents(input.deposit)) : 0;
  const daysLeft = Math.floor((start.getTime() - Date.now()) / 86_400_000);
  const plan = deposit > 0 && deposit < price && daysLeft >= 2
    ? { deposit, payment_plan: { allow_partial_payment: true, allow_auto_payment: false, installments: [{ amount: price - deposit, days_before_departure: Math.min(30, daysLeft - 1) }] } }
    : {};

  const body = {
    title: `${input.title} · ${input.reference}`.slice(0, 250),
    // Our booking reference: WeTravel's payment notifications carry it back.
    external_id: input.reference,
    start_date: start.toISOString().slice(0, 10),
    end_date: end.toISOString().slice(0, 10),
    currency: "USD",
    participant_fees: "none",
    package: { price, ...plan },
  };

  try {
    const res = await fetch(`${api}/payment_links`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json", Authorization: `Bearer ${access}` },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (res.status === 401) token = null; // expired early: a fresh one next time
    if (!res.ok) return { error: `WeTravel ${res.status}${typeof json.error === "string" ? `: ${json.error.slice(0, 160)}` : ""}` };
    const data = (json.data ?? json) as Record<string, unknown>;
    const url = (data.checkout_url ?? data.url) as string | undefined;
    const id = (data.uuid ?? null) as string | null;
    return url && isWetravelUrl(url) ? { url, id } : { error: "WeTravel returned no checkout link" };
  } catch {
    return { error: "WeTravel could not be reached" };
  }
}
