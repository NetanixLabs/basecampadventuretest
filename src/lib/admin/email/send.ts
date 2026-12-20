import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { db } from "@/lib/admin/db";
import { cfg } from "@/lib/admin/config";
import { env } from "@/lib/admin/env";
import { renderHtml, renderText, type EmailBlock, type EmailContent } from "@/lib/admin/email/layout";
import { fill, templateDef } from "@/lib/admin/email/templates";

/**
 * Outgoing email through any SMTP service (Zoho ZeptoMail, Google Workspace,
 * Amazon SES, Brevo…). Without SMTP settings, emails are written to the server
 * log, so development works with no account. Every send is logged in the
 * admin (Emails → Sent).
 *
 * Automatic emails go out from one of four addresses (bookings@, payments@,
 * noreply@, support@), chosen by the kind of email; staff can pick another
 * when they send one by hand. The office mailbox (info@) is never used to send
 * automatically: replies go to it through Reply-To.
 *
 * Newsletters have their own connection: transactional services such as
 * ZeptoMail forbid marketing email, and breaking that rule would stop the
 * booking and payment emails too.
 */
/** One open connection per kind (main, newsletter); replaced when its settings change. */
const transports = new Map<string, { sig: string; t: Transporter }>();
async function connect(keys: readonly ["SMTP_HOST" | "NEWSLETTER_SMTP_HOST", "SMTP_PORT" | "NEWSLETTER_SMTP_PORT", "SMTP_USER" | "NEWSLETTER_SMTP_USER", "SMTP_PASS" | "NEWSLETTER_SMTP_PASS"]) {
  const [host, port, user, pass] = await Promise.all(keys.map((k) => cfg(k)));
  if (!host) return null;
  const sig = `${host}|${port}|${user}|${pass}`;
  const open = transports.get(keys[0]);
  let t = open?.sig === sig ? open.t : undefined;
  if (!t) {
    open?.t.close();
    const p = Number(port) || 587;
    // A few kept-open connections make each send quick; the connection is
    // always encrypted (TLS 1.2 or newer), never plain text.
    const local = /^(localhost|127\.|::1)/.test(host);
    t = nodemailer.createTransport({
      host,
      port: p,
      secure: p === 465,
      requireTLS: p !== 465 && !local,
      tls: { minVersion: "TLSv1.2", servername: host },
      pool: true,
      maxConnections: 3,
      maxMessages: 200,
      connectionTimeout: 15_000,
      greetingTimeout: 10_000,
      socketTimeout: 30_000,
      auth: user ? { user, pass } : undefined,
    });
    transports.set(keys[0], { sig, t });
  }
  return t;
}
const mailer = () => connect(["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS"]);

export const SENDERS = [
  { role: "bookings", label: "Bookings", key: "EMAIL_FROM_BOOKINGS", fallback: "Base Camp Adventure <bookings@basecampadventure.com>" },
  { role: "payments", label: "Payments", key: "EMAIL_FROM_PAYMENTS", fallback: "Base Camp Adventure <payments@basecampadventure.com>" },
  { role: "noreply", label: "No-reply", key: "EMAIL_FROM_NOREPLY", fallback: "Base Camp Adventure <noreply@basecampadventure.com>" },
  { role: "support", label: "Support", key: "EMAIL_FROM_SUPPORT", fallback: "Base Camp Adventure <support@basecampadventure.com>" },
] as const;
export type SenderRole = (typeof SENDERS)[number]["role"];
export const isSenderRole = (v: unknown): v is SenderRole => SENDERS.some((s) => s.role === v);

const PAYMENT_EMAILS = new Set(["payment-received", "payment-office", "payment-reminder", "payment-reminder-2", "balance-reminder", "receipt-email", "bill-email", "credit-note-email"]);
const SYSTEM_EMAILS = new Set(["password-reset", "password-changed", "user-invite", "login-alert", "portal-reset", "portal-invite", "portal-group-invite", "portal-login-alert"]);
const SUPPORT_EMAILS = new Set(["chat-transcript", "portal-message-traveller", "portal-welcome"]);
/** Which address an email goes out from unless someone chooses another. */
export function defaultSender(template: string): SenderRole {
  const key = template.replace(/^test:/, "");
  return PAYMENT_EMAILS.has(key) ? "payments" : SYSTEM_EMAILS.has(key) ? "noreply" : SUPPORT_EMAILS.has(key) ? "support" : "bookings";
}
export async function senderAddress(role: SenderRole) {
  const s = SENDERS.find((x) => x.role === role) ?? SENDERS[0];
  return (await cfg(s.key)) || s.fallback;
}
/** The sender addresses with their labels, for the "Send from" choices. */
export const senderOptions = () => Promise.all(SENDERS.map(async (s) => ({ role: s.role as SenderRole, label: s.label, address: await senderAddress(s.role) })));

/** Why newsletters can't be sent right now, or null when they can. */
export async function newsletterBlocked() {
  const r = await newsletterRoute();
  return "blocked" in r ? r.blocked : null;
}

/** The newsletter's own connection; never a transactional-only service. */
async function newsletterRoute(): Promise<{ t: Transporter | null; from: string } | { blocked: string }> {
  const own = await connect(["NEWSLETTER_SMTP_HOST", "NEWSLETTER_SMTP_PORT", "NEWSLETTER_SMTP_USER", "NEWSLETTER_SMTP_PASS"]);
  if (own) return { t: own, from: (await cfg("NEWSLETTER_FROM")) || (await cfg("NEWSLETTER_SMTP_USER")) };
  if (/zeptomail|transmail/i.test(await cfg("SMTP_HOST"))) {
    return { blocked: "Newsletters can't be sent through Zoho ZeptoMail (it allows booking and payment emails only, and breaking that rule would stop those too). Add a newsletter connection in Settings → Keys & email." };
  }
  return { t: await mailer(), from: await senderAddress("bookings") };
}

/**
 * A short network problem or a "try again later" answer (4xx) gets two more
 * tries, 1 and 4 seconds apart. A permanent refusal (5xx, e.g. a bad address)
 * fails straight away.
 */
async function withRetry<T>(send: () => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await send();
    } catch (e) {
      const err = e as { code?: string; responseCode?: number };
      const temporary = (err.responseCode !== undefined && err.responseCode >= 400 && err.responseCode < 500) || ["ECONNECTION", "ETIMEDOUT", "ESOCKET", "EDNS", "ECONNRESET"].includes(err.code ?? "");
      if (!temporary || attempt >= 2) throw e;
      await new Promise((r) => setTimeout(r, attempt ? 4000 : 1000));
    }
  }
}

export type Attachment = { filename: string; content: Buffer; contentType: string };

export async function sendRaw(to: string, subject: string, content: EmailContent, template = "custom", replyTo?: string, attachments?: Attachment[], from?: SenderRole) {
  return sendHtml(to, subject, renderHtml(content), renderText(content), template, { replyTo, unsubscribeUrl: content.unsubscribeUrl, attachments, from });
}

/**
 * Sends finished HTML and logs it. `from` picks one of the senders
 * (default: by the kind of email); `newsletter` uses the newsletter connection.
 */
export async function sendHtml(to: string, subject: string, html: string, text: string, template: string, opts: { replyTo?: string; unsubscribeUrl?: string; attachments?: Attachment[]; from?: SenderRole; newsletter?: boolean } = {}) {
  let status = "sent";
  let error: string | null = null;
  let providerId: string | null = null;
  let m: Transporter | null;
  let from: string;
  if (opts.newsletter) {
    const route = await newsletterRoute();
    if ("blocked" in route) {
      await db.emailLog.create({ data: { to, template, subject, status: "failed", error: route.blocked, providerId: null } }).catch(() => undefined);
      return { ok: false, error: route.blocked };
    }
    m = route.t;
    from = route.from;
  } else {
    m = await mailer();
    from = await senderAddress(opts.from && isSenderRole(opts.from) ? opts.from : defaultSender(template));
  }
  try {
    if (!m) {
      status = "logged";
      console.info(`\n[email] from ${from} to ${to}\nSubject: ${subject}\n${text}\n${opts.attachments?.length ? `Attachments: ${opts.attachments.map((a) => `${a.filename} (${a.content.length} bytes)`).join(", ")}\n` : ""}`);
    } else {
      const mail = m;
      const info = await withRetry(() => mail.sendMail({
        from,
        to,
        subject,
        html,
        text,
        replyTo: opts.replyTo,
        attachments: opts.attachments,
        headers: opts.unsubscribeUrl ? { "List-Unsubscribe": `<${opts.unsubscribeUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } : undefined,
      }));
      providerId = info.messageId ?? null;
    }
  } catch (cause) {
    status = "failed";
    error = cause instanceof Error ? cause.message : String(cause);
    console.error("[email] failed", to, subject, error);
  }
  await db.emailLog.create({ data: { to, template, subject, status, error, providerId } }).catch(() => undefined);
  return { ok: status !== "failed", error };
}

/**
 * Sends one of the automatic emails, using the office's wording if it has
 * been edited, plus any extra blocks (booking summary, button link).
 */
export async function sendTemplate(
  key: string,
  to: string,
  vars: Record<string, string | number | null | undefined>,
  extra: { details?: [string, string][]; blocks?: EmailBlock[]; buttonHref?: string; note?: string; replyTo?: string; unsubscribeUrl?: string; attachments?: Attachment[]; from?: SenderRole } = {},
) {
  const def = templateDef(key);
  if (!def) throw new Error(`Unknown email template ${key}`);
  const saved = await db.emailTemplate.findUnique({ where: { key } }).catch(() => null);
  if (saved ? !saved.enabled : def.off) return { ok: true, error: null, skipped: true };
  const t = { subject: saved?.subject ?? def.subject, heading: saved?.heading ?? def.heading, body: saved?.body ?? def.body, button: saved?.button ?? def.button };
  const blocks: EmailBlock[] = [{ kind: "text", text: fill(t.body, vars) }];
  if (extra.blocks?.length) blocks.push(...extra.blocks);
  if (extra.details?.length) blocks.push({ kind: "details", rows: extra.details });
  if (t.button && extra.buttonHref) blocks.push({ kind: "button", label: fill(t.button, vars), href: extra.buttonHref });
  if (extra.note) blocks.push({ kind: "note", text: extra.note });
  const subject = fill(t.subject, vars);
  return sendRaw(to, subject, { preview: subject, heading: fill(t.heading, vars), blocks, unsubscribeUrl: extra.unsubscribeUrl }, key, extra.replyTo, extra.attachments, extra.from);
}

export const officeEmail = async () => (await cfg("OFFICE_EMAIL")) || env().OFFICE_EMAIL;
