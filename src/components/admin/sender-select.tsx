"use client";

import { useEffect, useState } from "react";
import { listSenders } from "@/app/admin/(panel)/sender-actions";
import { inputClass, Label } from "@/components/admin/ui";

export type SenderRole = "bookings" | "payments" | "noreply" | "support";
type Option = { role: SenderRole; label: string; address: string };

/** Where a manual email is sent from. "" means the usual address for that email. */
export function SenderSelect({ value, onChange, usual, id = "send-from" }: { value: SenderRole | ""; onChange: (v: SenderRole | "") => void; usual: string; id?: string }) {
  const [options, setOptions] = useState<Option[]>([]);
  useEffect(() => {
    let live = true;
    void listSenders().then((o) => { if (live) setOptions(o); }).catch(() => undefined);
    return () => { live = false; };
  }, []);
  const plain = (a: string) => a.match(/<([^>]+)>/)?.[1] ?? a;
  return (
    <div>
      <Label htmlFor={id} info="The address the customer sees the email coming from. Their replies always reach the office inbox.">Send from</Label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value as SenderRole | "")} className={inputClass}>
        <option value="">Usual address ({usual})</option>
        {options.map((o) => <option key={o.role} value={o.role}>{o.label}: {plain(o.address)}</option>)}
      </select>
    </div>
  );
}
