"use server";

import { z } from "zod";
import { audit } from "@/lib/admin/audit";
import { renderHtml, type EmailBlock, type EmailContent } from "@/lib/admin/email/layout";
import { isSenderRole, officeEmail, sendRaw } from "@/lib/admin/email/send";
import { Denied, assertUser } from "@/lib/admin/guards";
import { limit } from "@/lib/admin/rate-limit";

export type Draft = { to: string; from: string; subject: string; heading: string; body: string; button: string; link: string; sign: boolean };

const MAX_TO = 50;

/** Every address in the "To" box: commas, semicolons, spaces or new lines between them. */
function recipients(raw: string) {
  const all = raw.split(/[\s,;]+/).map((s) => s.trim().toLowerCase()).filter(Boolean);
  const good = [...new Set(all.filter((a) => z.email().safeParse(a).success))];
  const bad = all.filter((a) => !z.email().safeParse(a).success);
  return { good, bad };
}

function content(d: Draft, signedBy?: string): EmailContent {
  const blocks: EmailBlock[] = [{ kind: "text", text: d.body.slice(0, 10_000) }];
  const link = d.link.trim();
  if (d.button.trim() && /^https:\/\/[^\s"<>]+$/i.test(link)) blocks.push({ kind: "button", label: d.button.trim().slice(0, 60), href: link });
  const subject = d.subject.trim().slice(0, 200);
  return { preview: subject, heading: (d.heading.trim() || subject).slice(0, 200), blocks, signedBy };
}

export async function previewEmail(d: Draft) {
  const { user } = await assertUser("email");
  return renderHtml(content(d, d.sign ? user.name : undefined), { base: "" });
}

export async function sendEmail(d: Draft, test: boolean): Promise<{ ok: boolean; message: string; failed?: string[] }> {
  try {
    const { user } = await assertUser("email");
    if (!isSenderRole(d.from)) return { ok: false, message: "Choose which address to send from." };
    if (d.subject.trim().length < 2) return { ok: false, message: "Write a subject line." };
    if (d.body.trim().length < 2) return { ok: false, message: "Write the message." };
    if (d.button.trim() && !/^https:\/\/[^\s"<>]+$/i.test(d.link.trim())) return { ok: false, message: "The button needs a link starting with https://" };
    const { good, bad } = test ? { good: [user.email], bad: [] } : recipients(d.to);
    if (bad.length) return { ok: false, message: `These don't look like email addresses: ${bad.slice(0, 5).join(", ")}` };
    if (!good.length) return { ok: false, message: "Type at least one email address." };
    if (good.length > MAX_TO) return { ok: false, message: `Up to ${MAX_TO} people at a time. For more, use the newsletter.` };
    const r = await limit(`compose:${user.id}`, { limit: 300, windowMs: 60 * 60_000, blockMs: 30 * 60_000 });
    if (!r.ok) return { ok: false, message: "That's a lot of emails in one hour. Please wait a little and try again." };

    const c = content(d, d.sign ? user.name : undefined);
    const subject = (test ? "[Test] " : "") + d.subject.trim().slice(0, 200);
    const replyTo = await officeEmail();
    // One email per person, so nobody sees the other addresses.
    const failed: string[] = [];
    for (const to of good) {
      const s = await sendRaw(to, subject, c, test ? "test:manual" : "manual", replyTo, undefined, d.from);
      if (!s.ok) failed.push(to);
    }
    if (!test) await audit(user.id, "email.compose", "email", undefined, `${good.length} from ${d.from}: ${subject}`.slice(0, 300));
    if (failed.length === good.length) return { ok: false, message: "The email couldn't be sent. Check Settings → Keys & email, or see Recently sent for the reason.", failed };
    if (failed.length) return { ok: true, message: `Sent to ${good.length - failed.length}. These failed: ${failed.join(", ")}`, failed };
    return { ok: true, message: test ? `Test sent to ${user.email}.` : good.length === 1 ? `Sent to ${good[0]}.` : `Sent to ${good.length} people, each separately.` };
  } catch (e) {
    return { ok: false, message: e instanceof Denied ? e.message : "Couldn't send." };
  }
}
