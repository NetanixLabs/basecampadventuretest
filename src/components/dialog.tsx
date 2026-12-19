"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AlertTriangle, CheckCircle2, HelpCircle, Info } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The site's own dialog boxes, instead of the browser's confirm(), alert()
 * and prompt(). Call from anywhere in a client component:
 *
 *   if (!(await ask({ title: "Delete this photo?", confirm: "Delete", danger: true }))) return;
 *   const reason = await askText({ title: "Why is it cancelled?", placeholder: "…" });
 *   tell("Saved.");
 *
 * <DialogHost /> (in the admin and traveller page layouts) shows them.
 */
type Base = { title: string; body?: React.ReactNode };
type AskOpts = Base & { confirm?: string; cancel?: string; danger?: boolean };
type TextOpts = Base & { confirm?: string; cancel?: string; label?: string; placeholder?: string; initial?: string; required?: boolean; multiline?: boolean; danger?: boolean };
type TellOpts = Base & { tone?: "info" | "success" | "error"; ok?: string };

type Req =
  | ({ kind: "ask"; resolve: (v: boolean) => void } & AskOpts)
  | ({ kind: "text"; resolve: (v: string | null) => void } & TextOpts)
  | ({ kind: "tell"; resolve: () => void } & TellOpts);

let queue: Req[] = [];
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const push = (r: Req) => {
  queue = [...queue, r];
  emit();
};
const shift = () => {
  queue = queue.slice(1);
  emit();
};

/** A plain sentence becomes a short title (its first sentence) and the rest as explanation. */
function fromText(s: string): Base {
  const m = /^([^]+?[?.!])\s+([^]+)$/.exec(s.trim());
  return m ? { title: m[1], body: m[2] } : { title: s.trim() };
}
const DANGER = /\b(delete|remove|cancel|switch off|disable|suspend|reject|revoke|for good|can't be undone|close and delete)\b/i;
const VERB: [RegExp, string][] = [[/\bdelete\b/i, "Delete"], [/\bremove\b/i, "Remove"], [/\bsend\b/i, "Send"], [/\bemail\b/i, "Send email"], [/\bcancel\b/i, "Yes, cancel it"], [/\breject\b/i, "Reject"], [/\bsuspend\b/i, "Suspend"], [/\bswitch off\b/i, "Switch off"], [/\bhide\b/i, "Hide"], [/\bapprove\b/i, "Approve"]];

export function ask(o: AskOpts | string): Promise<boolean> {
  const opts: AskOpts = typeof o === "string" ? { ...fromText(o), danger: DANGER.test(o), confirm: VERB.find(([re]) => re.test(o))?.[1] } : o;
  return new Promise((resolve) => push({ kind: "ask", resolve, ...opts }));
}
export function askText(o: TextOpts | string): Promise<string | null> {
  const opts: TextOpts = typeof o === "string" ? fromText(o) : o;
  return new Promise((resolve) => push({ kind: "text", resolve, ...opts }));
}
export function tell(o: TellOpts | string): Promise<void> {
  const opts: TellOpts = typeof o === "string" ? fromText(o) : o;
  return new Promise((resolve) => push({ kind: "tell", resolve, ...opts }));
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function DialogHost() {
  const current = useSyncExternalStore(subscribe, () => queue[0] ?? null, () => null);
  return current ? <Dialog key={queue.length + current.title} req={current} /> : null;
}

function Dialog({ req }: { req: Req }) {
  const [value, setValue] = useState(req.kind === "text" ? req.initial ?? "" : "");
  const box = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const confirmBtn = useRef<HTMLButtonElement>(null);
  const cancelBtn = useRef<HTMLButtonElement>(null);
  const opener = useRef<Element | null>(null);

  const close = (result: "ok" | "cancel") => {
    if (req.kind === "ask") req.resolve(result === "ok");
    else if (req.kind === "text") req.resolve(result === "ok" ? value.trim() : null);
    else req.resolve();
    shift();
    // Give focus back to the button that opened the box.
    if (opener.current instanceof HTMLElement) requestAnimationFrame(() => (opener.current as HTMLElement).focus());
  };

  useEffect(() => {
    opener.current = document.activeElement;
    // Dangerous questions start on Cancel, so a stray Enter never deletes anything.
    const first = req.kind === "text" ? field.current : req.kind === "ask" && req.danger ? cancelBtn.current : confirmBtn.current;
    first?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [req]);

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      close("cancel");
    } else if (e.key === "Tab") {
      // Keep keyboard focus inside the box.
      const items = box.current?.querySelectorAll<HTMLElement>("button, input, textarea");
      if (!items?.length) return;
      const list = [...items];
      const i = list.indexOf(document.activeElement as HTMLElement);
      if (e.shiftKey && i <= 0) {
        e.preventDefault();
        list[list.length - 1].focus();
      } else if (!e.shiftKey && i === list.length - 1) {
        e.preventDefault();
        list[0].focus();
      }
    }
  };

  const danger = req.kind !== "tell" && req.danger;
  const tone = req.kind === "tell" ? req.tone ?? "info" : danger ? "danger" : "question";
  const Icon = tone === "danger" || tone === "error" ? AlertTriangle : tone === "success" ? CheckCircle2 : tone === "info" ? Info : HelpCircle;
  const disabled = req.kind === "text" && req.required !== false && !value.trim();
  const okLabel = req.kind === "tell" ? req.ok ?? "OK" : req.confirm ?? (req.kind === "text" ? "Save" : "Continue");

  return (
    <div className="fixed inset-0 z-[200] flex items-end justify-center p-3 sm:items-center sm:p-6" onKeyDown={onKey}>
      <button type="button" aria-label="Close" tabIndex={-1} onClick={() => close("cancel")} className="absolute inset-0 cursor-default bg-ink/45 backdrop-blur-[2px]" />
      <div ref={box} role={danger || tone === "error" ? "alertdialog" : "dialog"} aria-modal="true" aria-labelledby="dlg-title" aria-describedby={req.body ? "dlg-body" : undefined} className="relative w-full max-w-md rounded-2xl border border-line bg-card p-5 shadow-2xl sm:p-6">
        <div className="flex gap-4">
          <span className={cn("grid size-10 shrink-0 place-items-center rounded-full", tone === "danger" || tone === "error" ? "bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-300" : tone === "success" ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300" : "bg-pine/10 text-pine")}>
            <Icon className="size-5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="dlg-title" className="font-display text-lg leading-snug font-bold">{req.title}</h2>
            {req.body ? <div id="dlg-body" className="mt-1.5 text-sm leading-relaxed text-muted">{req.body}</div> : null}
          </div>
        </div>
        {req.kind === "text" ? (
          <form
            className="mt-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (!disabled) close("ok");
            }}
          >
            {req.label ? <label htmlFor="dlg-field" className="mb-1.5 block text-sm font-semibold">{req.label}</label> : null}
            {req.multiline ? (
              <textarea id="dlg-field" ref={field} rows={3} value={value} onChange={(e) => setValue(e.target.value)} placeholder={req.placeholder} aria-label={req.label ? undefined : req.title} className="w-full rounded-xl border border-line bg-card px-3.5 py-2.5 text-sm text-ink outline-none focus:border-pine focus:ring-2 focus:ring-pine/20" />
            ) : (
              <input id="dlg-field" ref={field} value={value} onChange={(e) => setValue(e.target.value)} placeholder={req.placeholder} aria-label={req.label ? undefined : req.title} className="w-full rounded-xl border border-line bg-card px-3.5 py-2.5 text-sm text-ink outline-none focus:border-pine focus:ring-2 focus:ring-pine/20" />
            )}
            <button type="submit" hidden aria-hidden tabIndex={-1} />
          </form>
        ) : null}
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          {req.kind !== "tell" ? (
            <button ref={cancelBtn} type="button" onClick={() => close("cancel")} className="rounded-full border border-line px-5 py-2.5 text-sm font-semibold hover:border-pine hover:text-pine">
              {req.cancel ?? "Cancel"}
            </button>
          ) : null}
          <button
            ref={confirmBtn}
            type="button"
            disabled={disabled}
            onClick={() => close("ok")}
            className={cn("rounded-full px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-40", danger ? "bg-red-600 hover:bg-red-700" : "bg-pine hover:bg-pine-deep")}
          >
            {okLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
