"use client";

import { ask as askDialog, askText } from "@/components/dialog";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Card, inputClass, Label } from "@/components/admin/ui";
import { creditNote, emailReceipt, voidReceipt } from "../actions";
import { useStepUp } from "@/components/admin/step-up";
import { SenderSelect, type SenderRole } from "@/components/admin/sender-select";

export function ReceiptActions({ id, hasEmail, voided, refundable, currency, linked, paidVia, kindName }: { id: string; hasEmail: boolean; voided: boolean; refundable: number; currency: string; linked: boolean; paidVia: string; kindName: string }) {
  const router = useRouter();
  const [msg, setMsg] = useState("");
  const [from, setFrom] = useState<SenderRole | "">("");
  const [pending, start] = useTransition();
  const stepUp = useStepUp();
  const [cn, setCn] = useState({ amount: refundable ? String(refundable) : "", reason: "", method: paidVia, recordRefund: linked, email: hasEmail });
  const btn = "w-full rounded-full border border-line px-4 py-2.5 text-sm font-semibold hover:border-pine disabled:opacity-50";
  return (
    <div className="space-y-4">
      {msg ? <p role="status" className="rounded-xl bg-pine/8 px-4 py-2.5 text-sm text-pine">{msg}</p> : null}
      <Card title="Actions">
        <div className="grid gap-2">
          <a href={`/api/receipts/${id}/`} target="_blank" rel="noopener" className="w-full rounded-full bg-pine px-4 py-2.5 text-center text-sm font-semibold text-white">Open PDF</a>
          {hasEmail && !voided ? <SenderSelect value={from} onChange={setFrom} usual="payments@" id="receipt-send-from" /> : null}
          <button className={btn} disabled={pending || !hasEmail || voided} onClick={() => start(async () => { if (await askDialog({ title: "Email the PDF to the customer?", confirm: "Send email" })) setMsg((await emailReceipt(id, from || undefined)).message); })}>Email to the customer</button>
          {!voided ? <button className={`${btn} text-red-700`} disabled={pending} onClick={async () => { const reason = await askText({ title: `Cancel this ${kindName.toLowerCase()}?`, body: "It stays in the records, marked as cancelled, and its QR check shows Cancelled.", label: "Reason (kept in the records)", placeholder: "e.g. Issued twice by mistake", confirm: "Continue", danger: true }); if (reason) start(async () => { if (!(await stepUp({ purpose: "money", title: `Cancel this ${kindName.toLowerCase()}`, detail: <>Reason: “{reason}”. Cannot be undone.</>, action: `Cancel ${kindName.toLowerCase()}`, danger: true }))) return; setMsg((await voidReceipt(id, reason)).message); router.refresh(); }); }}>Cancel this {kindName.toLowerCase()}</button> : null}
        </div>
      </Card>
      {refundable > 0 ? (
        <Card title="Refund (credit note)" info="When money goes back to the traveller (a cancellation or a change), make a credit note instead of cancelling the receipt: the receipt stays in the books and the credit note, with its own number and QR check, shows the refund. Up to the amount not yet refunded on this receipt.">
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); start(async () => { if (!(await stepUp({ purpose: "money", title: `Make a credit note for ${currency} ${cn.amount}`, detail: "Recorded as a refund with its own number.", action: "Make credit note" }))) return; const r = await creditNote(id, { ...cn, amount: Number(cn.amount) }); setMsg(r.message); if (r.ok && r.id) router.push(`/receipts/${r.id}`); }); }}>
            <div><Label htmlFor="cn-a" info={`At most ${currency} ${refundable.toFixed(2)}.`}>Amount refunded ({currency})</Label><input id="cn-a" inputMode="decimal" required value={cn.amount} onChange={(e) => setCn({ ...cn, amount: e.target.value.replace(/[^0-9.]/g, "") })} className={inputClass} /></div>
            <div><Label htmlFor="cn-r">Reason (printed)</Label><input id="cn-r" required maxLength={200} value={cn.reason} onChange={(e) => setCn({ ...cn, reason: e.target.value })} className={inputClass} placeholder="e.g. Cancellation 45 days before departure" /></div>
            <div><Label htmlFor="cn-m">Refunded via</Label><input id="cn-m" maxLength={60} value={cn.method} onChange={(e) => setCn({ ...cn, method: e.target.value })} className={inputClass} placeholder="e.g. Card via WeTravel" /></div>
            {linked ? <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={cn.recordRefund} onChange={(e) => setCn({ ...cn, recordRefund: e.target.checked })} className="mt-0.5 size-4 accent-[var(--pine)]" />Take it off the booking&apos;s &quot;paid so far&quot;</label> : null}
            {hasEmail ? <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={cn.email} onChange={(e) => setCn({ ...cn, email: e.target.checked })} className="mt-0.5 size-4 accent-[var(--pine)]" />Email the credit note to the customer</label> : null}
            <button disabled={pending} className="w-full rounded-full bg-crimson px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{pending ? "Working…" : "Make credit note"}</button>
          </form>
        </Card>
      ) : null}
    </div>
  );
}
