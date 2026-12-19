"use client";

import { Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Card, inputClass, Label } from "@/components/admin/ui";
import { cn } from "@/lib/utils";
import { createReceiptAction } from "../actions";

type Item = { description: string; qty: number; unitPrice: number };
type V = { kind: "receipt" | "bill"; bookingId: string | null; customerName: string; customerEmail: string; customerAddress: string; currency: string; paidVia: string; paidAt: string; notes: string; items: Item[] };

const money = (n: number, cur: string) => `${cur} ${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function ReceiptForm({ initial, vat }: { initial: V; vat: { mode: string; rate: number } }) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();
  // In whole cents, like the server, so the preview total matches the PDF.
  const c = (n: number) => Math.round((Number(n) || 0) * 100);
  const lineCents = v.items.map((i) => (Math.round(Number(i.qty) || 0)) * c(i.unitPrice));
  const linesTotal = lineCents.reduce((s, x) => s + x, 0);
  const vatCents = vat.mode === "added" ? Math.round((linesTotal * vat.rate) / 100) : vat.mode === "included" ? Math.round((linesTotal * vat.rate) / (100 + vat.rate)) : 0;
  const totalCents = vat.mode === "added" ? linesTotal + vatCents : linesTotal;
  const subtotalCents = vat.mode === "included" ? linesTotal - vatCents : linesTotal;
  const setItem = (i: number, patch: Partial<Item>) => setV({ ...v, items: v.items.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
  const num = (s: string) => Number(s.replace(/[^0-9.-]/g, "")) || 0;
  const isBill = v.kind === "bill";

  return (
    <form className="space-y-6 pb-24 lg:pb-0" onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await createReceiptAction(v); setMsg(r.message); if (r.ok && r.id) router.push(`/receipts/${r.id}`); }); }}>
      <Card title="What are you making?">
        <div role="group" aria-label="Type" className="grid gap-2 sm:grid-cols-2">
          {(["receipt", "bill"] as const).map((k) => (
            <button key={k} type="button" aria-pressed={v.kind === k} onClick={() => setV({ ...v, kind: k })} className={cn("rounded-xl border px-4 py-3 text-left transition-colors", v.kind === k ? "border-pine bg-pine/8 ring-1 ring-pine" : "border-line hover:border-pine/60")}>
              <span className="block text-sm font-semibold">{k === "receipt" ? "Receipt" : "Bill"}</span>
              <span className="block text-xs text-muted">{k === "receipt" ? "Confirms money you received (cash, bank, card at the office)." : "Asks the customer to pay. Shows your bank details."}</span>
            </button>
          ))}
        </div>
      </Card>

      <Card title={isBill ? "Bill to" : "Received from"}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><Label htmlFor="r-n">Name</Label><input id="r-n" required value={v.customerName} onChange={(e) => setV({ ...v, customerName: e.target.value })} className={inputClass} autoComplete="off" /></div>
          <div><Label htmlFor="r-e" info="Needed to email the PDF.">Email</Label><input id="r-e" type="email" value={v.customerEmail} onChange={(e) => setV({ ...v, customerEmail: e.target.value })} className={inputClass} autoComplete="off" /></div>
          <div className="sm:col-span-2"><Label htmlFor="r-a">Address (optional)</Label><input id="r-a" value={v.customerAddress} onChange={(e) => setV({ ...v, customerAddress: e.target.value })} className={inputClass} /></div>
        </div>
      </Card>

      <Card title="Lines" info={vat.mode === "none" ? "No VAT line is printed (Settings → Receipts)." : vat.mode === "added" ? `VAT ${vat.rate}% is added on top of these prices.` : `These prices include VAT ${vat.rate}%; the PDF shows the VAT part.`}>
        <div className="mb-4 grid gap-4 sm:grid-cols-3">
          <div><Label htmlFor="r-c">Currency</Label><select id="r-c" value={v.currency} onChange={(e) => setV({ ...v, currency: e.target.value })} className={inputClass}>{["USD", "EUR", "GBP", "AUD", "NPR", "INR", "CNY"].map((x) => <option key={x}>{x}</option>)}</select></div>
          {!isBill ? (
            <>
              <div><Label htmlFor="r-v">Paid by</Label><input id="r-v" list="paid-via" value={v.paidVia} onChange={(e) => setV({ ...v, paidVia: e.target.value })} className={inputClass} /><datalist id="paid-via"><option>Bank transfer</option><option>Cash at the office</option><option>Card at the office</option><option>Card via WeTravel</option><option>Wise</option></datalist></div>
              <div><Label htmlFor="r-d">Paid on</Label><input id="r-d" type="date" value={v.paidAt} onChange={(e) => setV({ ...v, paidAt: e.target.value })} className={inputClass} /></div>
            </>
          ) : null}
        </div>

        {/* Column headings on wider screens; on phones each line is its own small card. */}
        <div className="hidden grid-cols-[minmax(0,1fr)_5rem_8rem_8rem_2.5rem] gap-3 border-b border-line pb-2 text-xs font-semibold tracking-wide text-muted uppercase md:grid">
          <span>Description</span><span className="text-right">Qty</span><span className="text-right">Unit price</span><span className="text-right">Amount</span><span />
        </div>
        <ol className="divide-y divide-line">
          {v.items.map((it, i) => (
            <li key={i} className="grid grid-cols-[1fr_1fr] gap-x-3 gap-y-2 py-3 md:grid-cols-[minmax(0,1fr)_5rem_8rem_8rem_2.5rem] md:items-center">
              <div className="col-span-2 md:col-span-1">
                <label htmlFor={`d${i}`} className="mb-1 block text-xs font-semibold text-muted md:sr-only">Description</label>
                <input id={`d${i}`} value={it.description} onChange={(e) => setItem(i, { description: e.target.value })} className={inputClass} placeholder="e.g. Everest Base Camp Trek, balance" />
              </div>
              <div>
                <label htmlFor={`q${i}`} className="mb-1 block text-xs font-semibold text-muted md:sr-only">Qty</label>
                <input id={`q${i}`} inputMode="numeric" value={it.qty} onChange={(e) => setItem(i, { qty: num(e.target.value) })} className={cn(inputClass, "text-right tabular-nums")} />
              </div>
              <div>
                <label htmlFor={`u${i}`} className="mb-1 block text-xs font-semibold text-muted md:sr-only">Unit price ({v.currency})</label>
                <input id={`u${i}`} inputMode="decimal" value={it.unitPrice} onChange={(e) => setItem(i, { unitPrice: num(e.target.value) })} onFocus={(e) => e.target.select()} className={cn(inputClass, "text-right tabular-nums")} />
              </div>
              <p className="self-center text-left text-sm font-semibold tabular-nums md:text-right"><span className="text-xs font-normal text-muted md:hidden">Amount </span>{money(lineCents[i] / 100, v.currency)}</p>
              <button type="button" aria-label={`Remove line ${i + 1}`} disabled={v.items.length < 2} onClick={() => setV({ ...v, items: v.items.filter((_, j) => j !== i) })} className="grid size-10 place-items-center justify-self-end rounded-lg text-muted hover:bg-red-50 hover:text-red-600 disabled:opacity-30 dark:hover:bg-red-500/10"><Trash2 className="size-4" /></button>
            </li>
          ))}
        </ol>
        <button type="button" onClick={() => setV({ ...v, items: [...v.items, { description: "", qty: 1, unitPrice: 0 }] })} className="mt-2 inline-flex items-center gap-1 rounded-full border border-line px-4 py-2 text-sm font-semibold hover:border-pine hover:text-pine"><Plus className="size-4" /> Add a line</button>

        <dl className="mt-5 ml-auto max-w-xs space-y-1.5 rounded-xl bg-snow-2/60 p-4 text-sm tabular-nums">
          {vat.mode !== "none" ? <div className="flex justify-between gap-4"><dt className="text-muted">Subtotal</dt><dd>{money(subtotalCents / 100, v.currency)}</dd></div> : null}
          {vat.mode === "added" ? <div className="flex justify-between gap-4"><dt className="text-muted">VAT {vat.rate}%</dt><dd>{money(vatCents / 100, v.currency)}</dd></div> : null}
          {vat.mode === "included" ? <div className="flex justify-between gap-4"><dt className="text-muted">Includes VAT {vat.rate}%</dt><dd>{money(vatCents / 100, v.currency)}</dd></div> : null}
          <div className="flex justify-between gap-4 border-t border-line pt-2 text-base font-bold"><dt>{isBill ? "Amount due" : "Amount received"}</dt><dd className="text-pine">{money(totalCents / 100, v.currency)}</dd></div>
        </dl>
      </Card>

      <Card title="Note (printed on the PDF)"><textarea rows={2} value={v.notes} onChange={(e) => setV({ ...v, notes: e.target.value })} className={inputClass} aria-label="Note" placeholder="e.g. Booking BCA-XXXX, balance before departure" /></Card>

      <div className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-3 border-t border-line bg-card px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:static lg:border-0 lg:bg-transparent lg:p-0">
        <button disabled={pending || totalCents <= 0} className="rounded-full bg-pine px-6 py-2.5 text-sm font-semibold text-white hover:bg-pine-deep disabled:opacity-50">{pending ? "Creating…" : `Create ${v.kind} · ${money(totalCents / 100, v.currency)}`}</button>
        {msg ? <p role="status" className="text-sm">{msg}</p> : null}
      </div>
    </form>
  );
}
