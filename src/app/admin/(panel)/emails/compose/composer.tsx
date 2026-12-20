"use client";

import { useEffect, useState, useTransition } from "react";
import { ask } from "@/components/dialog";
import { Card, inputClass, Label } from "@/components/admin/ui";
import { previewEmail, sendEmail, type Draft } from "./actions";

type Sender = { role: string; label: string; address: string };
const plain = (a: string) => a.match(/<([^>]+)>/)?.[1] ?? a;
const count = (to: string) => new Set(to.split(/[\s,;]+/).map((s) => s.trim().toLowerCase()).filter((s) => s.includes("@"))).size;

export function Composer({ senders, name, to }: { senders: Sender[]; name: string; to: string }) {
  const [d, setD] = useState<Draft>({ to, from: senders[0]?.role ?? "bookings", subject: "", heading: "", body: "", button: "", link: "", sign: "" });
  const [html, setHtml] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  useEffect(() => {
    const t = setTimeout(() => void previewEmail(d).then(setHtml).catch(() => undefined), 350);
    return () => clearTimeout(t);
  }, [d]);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((o) => ({ ...o, [k]: v }));
  const n = count(d.to);
  const sender = senders.find((s) => s.role === d.from);

  const send = (test: boolean) =>
    start(async () => {
      setMsg(null);
      if (!test && !(await ask({ title: `Send to ${n === 1 ? d.to.trim() : `${n} people`}?`, body: `From ${sender ? plain(sender.address) : d.from}: "${d.subject.trim()}"`, confirm: "Send now" }))) return;
      const r = await sendEmail(d, test);
      setMsg({ ok: r.ok, text: r.message });
      if (r.ok && !test && !r.failed?.length) setD((o) => ({ ...o, to: "", subject: "", heading: "", body: "", button: "", link: "" }));
    });

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <Card title="Message">
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); send(false); }}>
          <div>
            <Label htmlFor="to" hint={n > 1 ? `${n} people, each gets their own copy` : undefined} info="One or more addresses, separated by commas or new lines (up to 50).">To</Label>
            <textarea id="to" rows={2} value={d.to} onChange={(e) => set("to", e.target.value)} placeholder="name@example.com" autoComplete="off" spellCheck={false} className={inputClass} required />
          </div>
          <div>
            <Label htmlFor="from" info="The address the customer sees. Their replies always come to the office inbox.">Send from</Label>
            <select id="from" value={d.from} onChange={(e) => set("from", e.target.value)} className={inputClass}>
              {senders.map((s) => <option key={s.role} value={s.role}>{s.label}: {plain(s.address)}</option>)}
            </select>
          </div>
          <div><Label htmlFor="subject">Subject line</Label><input id="subject" value={d.subject} onChange={(e) => set("subject", e.target.value)} maxLength={200} className={inputClass} required /></div>
          <div><Label htmlFor="heading" hint="optional" info="The big title inside the email. Empty = the subject line.">Heading</Label><input id="heading" value={d.heading} onChange={(e) => set("heading", e.target.value)} maxLength={200} placeholder={d.subject || "Namaste!"} className={inputClass} /></div>
          <div>
            <Label htmlFor="body" info={<>Blank line = new paragraph. Lines starting with &quot;- &quot; become a tick list. **text** makes it bold.</>}>Message</Label>
            <textarea id="body" rows={12} value={d.body} onChange={(e) => set("body", e.target.value)} maxLength={10000} placeholder={"Dear Anna,\n\nThank you for your interest in the Everest Base Camp Trek.\n\n- **Dates:** 5 to 18 March\n- **Price:** $1,390 per person"} className={inputClass} required />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><Label htmlFor="button" hint="optional">Button label</Label><input id="button" value={d.button} onChange={(e) => set("button", e.target.value)} maxLength={60} placeholder="See the trip" className={inputClass} /></div>
            <div><Label htmlFor="link" hint={d.button ? undefined : "optional"}>Button link</Label><input id="link" type="url" value={d.link} onChange={(e) => set("link", e.target.value)} placeholder="https://basecampadventure.com/…" className={inputClass} required={!!d.button.trim()} /></div>
          </div>
          <div>
            <Label htmlFor="sign" hint="optional" info="The name under &quot;Warm regards&quot;. Leave it empty to sign as the team.">Signed by</Label>
            <input id="sign" value={d.sign} onChange={(e) => set("sign", e.target.value)} maxLength={80} placeholder="The Base Camp Adventure team" autoComplete="off" className={inputClass} />
            {name && !d.sign ? <button type="button" onClick={() => set("sign", name)} className="mt-1.5 text-xs font-semibold text-pine hover:underline">Use my name ({name})</button> : null}
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={pending} className="rounded-full bg-pine px-6 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{pending ? "Sending…" : "Send"}</button>
            <button type="button" disabled={pending} onClick={() => send(true)} className="rounded-full border border-line px-5 py-2.5 text-sm font-semibold hover:border-pine disabled:opacity-50">Send me a test</button>
          </div>
          {msg ? <p role="status" className={msg.ok ? "text-sm text-green-700" : "text-sm text-red-700"}>{msg.text}</p> : null}
        </form>
      </Card>
      <Card title="Preview" description="Exactly what the customer receives.">
        <iframe title="Email preview" srcDoc={html} sandbox="" className="h-[48rem] w-full rounded-xl border border-line bg-[#f3f7f8]" />
      </Card>
    </div>
  );
}
