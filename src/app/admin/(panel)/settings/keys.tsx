"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Badge, Card, inputClass, Label } from "@/components/admin/ui";
import { saveKeys, testEmail } from "./keys-actions";
import type { ConfigKey } from "@/lib/admin/config";
import { useStepUp } from "@/components/admin/step-up";

type Status = Record<ConfigKey, { fromAdmin: boolean; set: boolean; value: string | null }>;

const GROUPS: { title: string; info: string; keys: { k: ConfigKey; l: string; secret?: boolean; placeholder?: string; info?: string; multiline?: boolean }[] }[] = [
  {
    title: "WeTravel payments",
    info: "API key: in WeTravel go to Business Settings → Integrations → Partner API Integration → Generate Key (main account only; it's shown once). With it, every booking gets its own WeTravel checkout with the exact price, discount and deposit, so nothing has to be set up per trip. Webhook: Profile → Edit Profile → Webhooks → Manage Webhooks → Add Endpoint, address https://basecampadventure.com/api/webhooks/wetravel/ (slash at the end), events payment.* and transaction.*, then paste its signing secret here. Without the webhook, mark payments as received on the booking yourself.",
    keys: [
      { k: "WETRAVEL_API_KEY", l: "API key", secret: true },
      { k: "WETRAVEL_ENV", l: "Mode", placeholder: "production or sandbox", info: "Empty or production = real payments. sandbox = WeTravel's demo site (needs a demo-site key)." },
      { k: "WETRAVEL_WEBHOOK_SECRET", l: "Webhook signing secret", secret: true, placeholder: "whsec_…" },
    ],
  },
  {
    title: "Himalayan Bank (HBL) card payments",
    info: "The second payment option (cards through Himalayan Bank / 2C2P PACO). The bank gives you the office ID, API key and four keys. Use mode \"sandbox\" with the bank's test keys first, make a test payment, then switch to production. Switch HBL on in Settings → Features → Payments.",
    keys: [
      { k: "HBL_ENV", l: "Mode", placeholder: "sandbox or production" },
      { k: "HBL_OFFICE_ID", l: "Office (merchant) ID" },
      { k: "HBL_API_KEY", l: "API key / access token", secret: true },
      { k: "HBL_ENCRYPTION_KEY_ID", l: "Encryption key ID (if given)" },
      { k: "HBL_SIGNING_KEY_ID", l: "Signing key ID (if given)" },
      { k: "HBL_MERCHANT_SIGNING_KEY", l: "Merchant signing private key", secret: true, multiline: true, placeholder: "-----BEGIN PRIVATE KEY-----" },
      { k: "HBL_MERCHANT_DECRYPTION_KEY", l: "Merchant decryption private key", secret: true, multiline: true, placeholder: "-----BEGIN PRIVATE KEY-----" },
      { k: "HBL_PACO_ENCRYPTION_KEY", l: "PACO encryption public key", multiline: true, placeholder: "-----BEGIN PUBLIC KEY-----" },
      { k: "HBL_PACO_SIGNING_KEY", l: "PACO signing public key", multiline: true, placeholder: "-----BEGIN PUBLIC KEY-----" },
    ],
  },
  {
    title: "Email sending (SMTP)",
    info: "Booking, payment and sign-in emails. Zoho ZeptoMail: server smtp.zeptomail.com, port 587, username emailapikey, and the Send Mail token from ZeptoMail → Mail Agents → SMTP as the password. Each sender address below must be added and verified in ZeptoMail first.",
    keys: [
      { k: "SMTP_HOST", l: "Server", placeholder: "smtp.zeptomail.com" },
      { k: "SMTP_PORT", l: "Port", placeholder: "587" },
      { k: "SMTP_USER", l: "Username", placeholder: "emailapikey" },
      { k: "SMTP_PASS", l: "Password / Send Mail token", secret: true },
      { k: "EMAIL_FROM_BOOKINGS", l: "Bookings sender", placeholder: "Base Camp Adventure <bookings@basecampadventure.com>", info: "Enquiries, booking emails, trip reminders, reviews and vouchers." },
      { k: "EMAIL_FROM_PAYMENTS", l: "Payments sender", placeholder: "Base Camp Adventure <payments@basecampadventure.com>", info: "Payment confirmations and reminders, receipts, bills and credit notes." },
      { k: "EMAIL_FROM_NOREPLY", l: "No-reply sender", placeholder: "Base Camp Adventure <noreply@basecampadventure.com>", info: "Password resets, sign-in alerts and invitation emails." },
      { k: "EMAIL_FROM_SUPPORT", l: "Support sender", placeholder: "Base Camp Adventure <support@basecampadventure.com>", info: "Chat transcripts, trip page welcome and messages from the team." },
      { k: "OFFICE_EMAIL", l: "Office alerts and replies go to", placeholder: "info@basecampadventure.com", info: "New enquiries, bookings and payments are emailed here, and customers' replies to any email come here too." },
    ],
  },
  {
    title: "Live chat transcripts (tawk.to)",
    info: "Emails each visitor a copy of their chat, from the support address. In tawk.to → Administration → Settings → Webhooks, create a webhook for \"Chat transcript created\" with the address https://basecampadventure.com/api/webhooks/tawk/ and paste its secret key here. Visitors who didn't give an email get nothing.",
    keys: [{ k: "TAWK_WEBHOOK_SECRET", l: "Webhook secret key", secret: true }],
  },
  {
    title: "Newsletter sending (separate)",
    info: "Newsletters use their own connection, because ZeptoMail allows booking and payment emails only. Use a service that allows newsletters, e.g. Brevo (free: 300 emails a day; smtp-relay.brevo.com, port 587) or a Google Workspace mailbox (smtp.gmail.com, port 587, app password). Until this is set, newsletters can't be sent while ZeptoMail is the connection above.",
    keys: [
      { k: "NEWSLETTER_SMTP_HOST", l: "Server", placeholder: "smtp-relay.brevo.com" },
      { k: "NEWSLETTER_SMTP_PORT", l: "Port", placeholder: "587" },
      { k: "NEWSLETTER_SMTP_USER", l: "Username" },
      { k: "NEWSLETTER_SMTP_PASS", l: "Password / key", secret: true },
      { k: "NEWSLETTER_FROM", l: "Newsletter sender", placeholder: "Base Camp Adventure <news@basecampadventure.com>" },
    ],
  },
];

export function KeysForm({ status }: { status: Status }) {
  const router = useRouter();
  const [v, setV] = useState<Partial<Record<ConfigKey, string>>>(() => Object.fromEntries(Object.entries(status).filter(([, s]) => s.value !== null).map(([k, s]) => [k, s.value ?? ""])));
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();
  const stepUp = useStepUp();
  return (
    <Card title="Keys & email" info="Keys are encrypted before they're saved and are never shown again; type a new value to replace one. Anything left empty uses the server's own settings file. Only main admins can see this.">
      <form className="space-y-6" onSubmit={(e) => { e.preventDefault(); start(async () => { if (!(await stepUp({ purpose: "keys", title: "Save payment and email keys", detail: "A wrong key stops payments or emails immediately.", action: "Save keys" }))) return; const r = await saveKeys(v); setMsg(r.message); if (r.ok) { setV((o) => Object.fromEntries(Object.entries(o).filter(([k]) => !GROUPS.flatMap((g) => g.keys).find((x) => x.k === k)?.secret))); router.refresh(); } }); }}>
        {GROUPS.map((g) => (
          <fieldset key={g.title} className="rounded-xl border border-line p-4">
            <legend className="px-1 text-sm font-semibold">{g.title}</legend>
            <p className="mb-3 -mt-1 text-xs text-muted">{g.info}</p>
            <div className="grid gap-4 sm:grid-cols-2">
              {g.keys.map((f) => {
                const s = status[f.k];
                return (
                  <div key={f.k}>
                    <Label htmlFor={`k-${f.k}`} info={f.info} hint={s.set ? <Badge tone="green">{s.fromAdmin ? "Set here" : "Set on server"}</Badge> : <Badge tone="amber">Not set</Badge>}>{f.l}</Label>
                    <div className="flex gap-2">
                      {f.multiline ? (
                        <textarea
                          id={`k-${f.k}`}
                          rows={3}
                          spellCheck={false}
                          autoComplete="off"
                          value={v[f.k] ?? ""}
                          onChange={(e) => setV({ ...v, [f.k]: e.target.value })}
                          placeholder={f.secret && s.set ? "•••••••• saved (paste to replace)" : f.placeholder}
                          className={`${inputClass} font-mono text-[11px] ${f.secret ? "[-webkit-text-security:disc]" : ""}`}
                        />
                      ) : (
                        <input
                          id={`k-${f.k}`}
                          type={f.secret ? "password" : "text"}
                          autoComplete="off"
                          value={v[f.k] ?? ""}
                          onChange={(e) => setV({ ...v, [f.k]: e.target.value })}
                          placeholder={f.secret && s.set ? "•••••••• saved (type to replace)" : f.placeholder}
                          className={`${inputClass} font-mono text-[13px]`}
                        />
                      )}
                      {s.fromAdmin ? (
                        <button type="button" title="Remove and use the server's setting" disabled={pending} onClick={() => start(async () => { if (!(await stepUp({ purpose: "keys", title: `Remove ${f.l}`, detail: "Falls back to the server setting, if any.", action: "Remove key", danger: true }))) return; const r = await saveKeys({ [f.k]: null }); setMsg(r.message); router.refresh(); })} className="shrink-0 rounded-full border border-line px-3 text-xs font-semibold hover:border-red-300 hover:text-red-700">Remove</button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </fieldset>
        ))}
        <div className="flex flex-wrap items-center gap-2">
          <button type="submit" disabled={pending} className="rounded-full bg-pine px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{pending ? "Saving…" : "Save keys"}</button>
          <button type="button" disabled={pending} onClick={() => start(async () => setMsg((await testEmail()).message))} className="rounded-full border border-line px-5 py-2.5 text-sm font-semibold hover:border-pine">Send a test email</button>
          {msg ? <p role="status" className="text-sm">{msg}</p> : null}
        </div>
      </form>
    </Card>
  );
}
