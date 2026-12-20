import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { cfg } from "@/lib/admin/config";
import { db } from "@/lib/admin/db";
import { adminConfigured } from "@/lib/admin/env";
import { sendTemplate, officeEmail } from "@/lib/admin/email/send";
import type { EmailBlock } from "@/lib/admin/email/layout";
import { nepalTime } from "@/lib/admin/email/login-alert";
import { site } from "@/lib/site";

/**
 * tawk.to webhook: https://basecampadventure.com/api/webhooks/tawk/
 * Set up in tawk.to → Administration → Settings → Webhooks with the event
 * "Chat transcript created". Emails the visitor a copy of their chat from the
 * support address. Only messages signed with the webhook's secret are accepted.
 */
const Payload = z.object({
  event: z.string(),
  chat: z
    .object({
      id: z.string().optional(),
      visitor: z.object({ name: z.string().optional(), email: z.string().optional() }).partial().optional(),
      messages: z
        .array(z.object({ sender: z.object({ t: z.string().optional(), n: z.string().optional() }).partial().optional(), msg: z.string().optional(), time: z.string().optional() }))
        .optional(),
    })
    .optional(),
});

function signed(secret: string, body: string, sig: string | null) {
  if (!sig) return false;
  const want = Buffer.from(createHmac("sha1", secret).update(body).digest("hex"));
  const got = Buffer.from(sig.trim().toLowerCase());
  return want.length === got.length && timingSafeEqual(want, got);
}

const clock = (iso?: string) => {
  const d = iso ? new Date(iso) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toLocaleTimeString("en-GB", { timeZone: "Asia/Kathmandu", hour: "2-digit", minute: "2-digit" }) : "";
};

export async function POST(req: Request) {
  const secret = await cfg("TAWK_WEBHOOK_SECRET");
  const body = await req.text();
  if (!secret || !signed(secret, body, req.headers.get("x-tawk-signature"))) {
    return NextResponse.json({ error: "invalid signature" }, { status: 401 });
  }
  if (!adminConfigured()) return NextResponse.json({ error: "not ready" }, { status: 503 });
  let parsed: z.infer<typeof Payload>;
  try {
    parsed = Payload.parse(JSON.parse(body));
  } catch {
    return NextResponse.json({ error: "bad json" }, { status: 400 });
  }
  if (parsed.event !== "chat:transcript_created") return NextResponse.json({ ok: true, ignored: parsed.event });

  const chat = parsed.chat;
  const email = chat?.visitor?.email?.trim().toLowerCase() ?? "";
  if (!z.email().safeParse(email).success) return NextResponse.json({ ok: true, skipped: "no visitor email" });

  // tawk.to retries for up to 12 hours with the same event id; send once.
  const eventId = (req.headers.get("x-hook-event-id") ?? chat?.id ?? "").slice(0, 200);
  if (!eventId) return NextResponse.json({ error: "no event id" }, { status: 400 });
  const seen = await db.webhookEvent.findUnique({ where: { provider_eventId: { provider: "tawk", eventId } } });
  if (seen?.processedAt) return NextResponse.json({ ok: true, duplicate: true });
  // Only who sent what is kept here, not the visitor's email.
  if (!seen) await db.webhookEvent.create({ data: { provider: "tawk", eventId, type: parsed.event, payload: { chatId: chat?.id ?? null, messages: chat?.messages?.length ?? 0 } } }).catch(() => undefined);

  const lines = (chat?.messages ?? [])
    .filter((m) => m.sender?.t !== "s" && m.msg?.trim())
    .slice(0, 300)
    .map((m) => ({
      who: m.sender?.t === "v" ? "You" : (m.sender?.n?.trim() || "Base Camp Adventure").slice(0, 60),
      time: clock(m.time),
      text: m.msg!.trim().slice(0, 4000),
      team: m.sender?.t !== "v",
    }));
  if (!lines.length) {
    await db.webhookEvent.update({ where: { provider_eventId: { provider: "tawk", eventId } }, data: { processedAt: new Date(), error: "empty chat" } }).catch(() => undefined);
    return NextResponse.json({ ok: true, skipped: "empty chat" });
  }

  const rawName = chat?.visitor?.name?.trim() ?? "";
  const name = !rawName || /^V\d+/.test(rawName) ? "there" : rawName.split(/\s+/)[0].slice(0, 40);
  const first = chat?.messages?.find((m) => m.time)?.time;
  const blocks: EmailBlock[] = [{ kind: "chat", lines }];
  const r = await sendTemplate("chat-transcript", email, { name, date: nepalTime(first ? new Date(first) : new Date()) }, { blocks, buttonHref: `${site.url}/destinations/`, replyTo: await officeEmail() });

  await db.webhookEvent
    .update({ where: { provider_eventId: { provider: "tawk", eventId } }, data: r.ok ? { processedAt: new Date(), error: null } : { error: r.error?.slice(0, 500) ?? "send failed" } })
    .catch(() => undefined);
  // A 500 makes tawk.to try again later.
  return r.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "send failed" }, { status: 500 });
}
