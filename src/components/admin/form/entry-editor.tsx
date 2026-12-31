"use client";

import { ask as askDialog } from "@/components/dialog";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { ExternalLink, History, MoreHorizontal, Trash2, EyeOff, Check, Eye } from "lucide-react";
import type { CollectionDef, Option, OptionSource } from "@/lib/admin/collections";
import { Fields } from "@/components/admin/form/fields";
import { Badge, Button } from "@/components/admin/ui";
import { useStepUp } from "@/components/admin/step-up";
import { deleteAction, previewAction, revisionAction, saveAction, unpublishAction } from "@/app/admin/(panel)/c/actions";
import { RESERVED_PAGES } from "@/lib/reserved-pages";
import { cn } from "@/lib/utils";

type Data = Record<string, unknown>;
type Revision = { id: string; note: string | null; at: string; by: string | null };

const slugify = (s: string) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 90);

export function EntryEditor({
  def, id, initial, status: initialStatus, dirty: initialDirty, options, siteUrl, canPublish, revisions,
}: {
  def: CollectionDef; id: string | null; initial: Data; status: string; dirty: boolean;
  options: Partial<Record<OptionSource, Option[]>>; siteUrl: string; canPublish: boolean; revisions: Revision[];
}) {
  const router = useRouter();
  const [data, setData] = useState<Data>(initial);
  const [saved, setSaved] = useState(() => JSON.stringify(initial));
  const [status, setStatus] = useState(initialStatus);
  const [liveBehind, setLiveBehind] = useState(initialDirty);
  const [message, setMessage] = useState<{ tone: "green" | "red"; text: string } | null>(null);
  const [pending, start] = useTransition();
  const stepUp = useStepUp();
  const [menu, setMenu] = useState(false);
  const [history, setHistory] = useState(false);
  const [slugTouched, setSlugTouched] = useState(Boolean(id));
  const [section, setSection] = useState(0);
  const sectionRefs = useRef<(HTMLElement | null)[]>([]);
  // The sticky top bar's real height (titles can wrap): text toolbars stick right below it.
  const rootRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const head = headRef.current;
    const root = rootRef.current;
    if (!head || !root) return;
    const measure = () => {
      const top = parseFloat(getComputedStyle(head).top) || 0;
      root.style.setProperty("--editor-sticky", `${Math.round(top + head.offsetHeight)}px`);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(head);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  const slugField = def.slugField ?? "slug";
  const titleField = def.titleField ?? "title";
  const unsaved = JSON.stringify(data) !== saved;
  const title = String(data[titleField] ?? "") || `New ${def.singular}`;
  const slug = String(data[slugField] ?? "");
  const designed = def.key === "pages" && RESERVED_PAGES.has(slug);
  const publicUrl = def.url && slug ? `${siteUrl}${def.url.replace("{slug}", slug)}` : null;

  const change = useCallback(
    (next: Data) => {
      // New items get their web address from the title until it is edited by hand.
      if (!slugTouched && slugField === "slug" && next[titleField] !== data[titleField]) next = { ...next, slug: slugify(String(next[titleField] ?? "")) };
      if (next[slugField] !== data[slugField] && next[titleField] === data[titleField]) setSlugTouched(true);
      setData(next);
    },
    [data, slugTouched, slugField, titleField],
  );

  const save = useCallback(
    (publish: boolean) =>
      start(async () => {
        setMessage(null);
        const r = await saveAction(def.key, id, data, publish);
        if (!r.ok) {
          setMessage({ tone: "red", text: r.error });
          return;
        }
        setSaved(JSON.stringify(data));
        setStatus(r.value.status);
        setLiveBehind(!publish && r.value.status === "published");
        setMessage({ tone: "green", text: publish ? "Published. The website is updated." : r.value.status === "published" ? "Saved. Press Publish to put these changes live." : "Draft saved." });
        if (!id) router.replace(`/c/${def.key}/${r.value.id}`);
        else router.refresh();
      }),
    [data, def.key, id, router],
  );

  // Trips, blog posts, pages and team profiles have their own page to preview.
  const canPreview = Boolean(def.url) && ["trips", "posts", "pages", "team"].includes(def.key);
  const preview = useCallback(() => {
    // The tab is opened straight away (so the browser doesn't block it), then sent to the link.
    const tab = window.open("about:blank", "_blank");
    start(async () => {
      const r = await previewAction(def.key, id, data);
      if (!r.ok) {
        tab?.close();
        setMessage({ tone: "red", text: r.error });
        return;
      }
      if (tab) tab.location.href = r.value.url;
      else window.open(r.value.url, "_blank");
      setMessage({ tone: "green", text: `Preview opened in a new tab. The link works for ${r.value.hours} hours and shows your changes exactly as they are now; nothing is live until you publish.` });
    });
  }, [data, def.key, id]);

  // Ctrl/Cmd+S saves; leaving with unsaved changes asks first.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (!pending) save(false);
      }
    };
    const leave = (e: BeforeUnloadEvent) => {
      if (unsaved) e.preventDefault();
    };
    window.addEventListener("keydown", key);
    window.addEventListener("beforeunload", leave);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("beforeunload", leave);
    };
  }, [save, unsaved, pending]);

  useEffect(() => {
    const els = sectionRefs.current.filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver((entries) => {
      const top = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (top) setSection(Number((top.target as HTMLElement).dataset.index));
    }, { rootMargin: "-120px 0px -60% 0px" });
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  const ctx = useMemo(() => ({ options, data, siteUrl, urlPattern: def.url }), [options, data, siteUrl, def.url]);

  const badge =
    status === "published" ? (unsaved ? <Badge tone="amber">Live · unsaved edits</Badge> : liveBehind ? <Badge tone="amber">Live · changes not published</Badge> : <Badge tone="green"><Check className="size-3" /> Live</Badge>)
    : status === "archived" ? <Badge>Archived</Badge> : <Badge>{unsaved ? "Draft · unsaved" : "Draft"}</Badge>;

  return (
    <div ref={rootRef} className="pb-24 lg:pb-0">
      <div className="mb-2">
        <Link href={`/c/${def.key}`} className="text-sm font-semibold text-pine hover:underline">← {def.label}</Link>
      </div>

      <div ref={headRef} className="sticky top-[65px] z-30 -mx-4 mb-6 border-b border-line bg-card px-4 py-3 sm:-mx-6 sm:px-6 lg:top-0 lg:-mx-10 lg:bg-card/95 lg:px-10 lg:backdrop-blur">
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="font-display line-clamp-2 text-xl font-bold tracking-tight sm:text-2xl lg:truncate">{title}</h1>
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted">
              {badge}
              {publicUrl && status === "published" ? (
                <a href={publicUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-pine hover:underline">
                  View on website <ExternalLink className="size-3" />
                </a>
              ) : null}
            </div>
          </div>
          {/* On phones the actions sit in a bar at the bottom of the screen, within thumb reach. */}
          <div className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-2 border-t border-line bg-card/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur lg:static lg:z-auto lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none [&>button]:flex-1 lg:[&>button]:flex-none">
            <Button variant="secondary" disabled={pending || (!unsaved && Boolean(id))} onClick={() => save(false)} title="Ctrl+S">
              {pending ? "Saving…" : status === "published" ? "Save" : "Save draft"}
            </Button>
            {canPreview ? (
              <Button variant="secondary" disabled={pending} onClick={preview} title="See the page with these changes before publishing">
                <Eye className="size-4" aria-hidden /> Preview
              </Button>
            ) : null}
            {canPublish ? (
              <Button disabled={pending || (!unsaved && !liveBehind && status === "published")} onClick={() => save(true)}>
                {status === "published" ? "Publish changes" : "Publish"}
              </Button>
            ) : null}
            {id ? (
              <div className="relative">
                <button type="button" onClick={() => setMenu((m) => !m)} className="grid size-10 place-items-center rounded-full border border-line hover:border-pine" aria-label="More actions" aria-expanded={menu}>
                  <MoreHorizontal className="size-4" />
                </button>
                {menu ? (
                  <div className="absolute right-0 bottom-full z-40 mb-2 w-56 rounded-2xl border border-line bg-card p-1.5 shadow-xl lg:top-full lg:bottom-auto lg:mt-2 lg:mb-0" onMouseLeave={() => setMenu(false)}>
                    <MenuItem icon={<History className="size-4" />} onClick={() => { setHistory(true); setMenu(false); }}>Version history</MenuItem>
                    {canPublish && status === "published" ? (
                      <MenuItem icon={<EyeOff className="size-4" />} onClick={() => start(async () => {
                        if (!(await askDialog({ title: `Hide this ${def.singular} from the website?`, body: "It stays here as a draft and you can show it again any time.", confirm: "Hide" }))) return;
                        const r = await unpublishAction(def.key, id);
                        if (r.ok) { setStatus("draft"); setMessage({ tone: "green", text: "Hidden from the website. Press Publish to show it again." }); router.refresh(); } else setMessage({ tone: "red", text: r.error });
                        setMenu(false);
                      })}>Hide from website</MenuItem>
                    ) : null}
                    {canPublish ? (
                      <MenuItem danger icon={<Trash2 className="size-4" />} onClick={() => start(async () => {
                        setMenu(false);
                        if (!(await stepUp({ purpose: "delete", title: `Delete “${title}” for good`, detail: status === "published" ? "Permanent. Removed from the website. Use Hide to keep it offline instead." : "Permanent.", action: "Delete for good", danger: true }))) return;
                        const r = await deleteAction(def.key, id);
                        if (r.ok) router.push(`/c/${def.key}`); else setMessage({ tone: "red", text: r.error });
                      })}>Delete for good</MenuItem>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
        {message ? (
          <p role="status" className={cn("mt-2 rounded-lg px-3 py-2 text-sm", message.tone === "green" ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200" : "bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-200")}>
            {message.text}
          </p>
        ) : null}
      </div>

      <div className="grid gap-8 xl:grid-cols-[11rem_1fr]">
        <nav className="hidden xl:block" aria-label="Sections">
          <ul className="sticky top-28 space-y-0.5 text-sm">
            {def.sections.map((s, i) => (
              <li key={s.title}>
                <button type="button" onClick={() => sectionRefs.current[i]?.scrollIntoView({ behavior: "smooth", block: "start" })} className={cn("w-full rounded-lg px-3 py-1.5 text-left font-medium", section === i ? "bg-pine/10 text-pine" : "text-ink-soft hover:text-pine")}>
                  {s.title}
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <div className="min-w-0 space-y-6">
          {designed ? (
            <p className="rounded-2xl border border-amber-300 bg-amber-50 px-5 py-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100">
              <strong>This page has its own design.</strong> The title, photo and text below are kept from the old website and don&apos;t show on it. You can change how it looks in Google: a new title, description or sharing image typed under &quot;Search engines &amp; sharing&quot; is used. Until then the page keeps its own, newer Google texts.
            </p>
          ) : null}
          {def.sections.map((s, i) => (
            <section key={s.title} ref={(el) => { sectionRefs.current[i] = el; }} data-index={i} className="scroll-mt-32 rounded-2xl border border-line bg-card p-5 sm:p-6">
              <h2 className="text-base font-bold">{s.title}</h2>
              {s.description ? <p className="mt-0.5 text-sm text-muted">{s.description}</p> : null}
              <div className="mt-5">
                <Fields fields={s.fields} value={data} onChange={change} ctx={ctx} />
              </div>
            </section>
          ))}
        </div>
      </div>

      {history ? (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40" role="dialog" aria-modal="true" aria-label="Version history" onClick={() => setHistory(false)}>
          <div className="h-full w-full max-w-sm overflow-y-auto bg-card p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Version history</h2>
              <button type="button" onClick={() => setHistory(false)} className="text-sm font-semibold text-pine">Close</button>
            </div>
            <p className="mt-1 text-sm text-muted">Open an older version to look at it or bring it back. Nothing changes until you save.</p>
            <ul className="mt-4 space-y-2">
              {revisions.length ? revisions.map((r) => (
                <li key={r.id} className="rounded-xl border border-line p-3">
                  <p className="text-sm font-semibold">{r.note ?? "Saved"}</p>
                  <p className="text-xs text-muted">{new Date(r.at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}{r.by ? ` · ${r.by}` : ""}</p>
                  <button type="button" disabled={pending} className="mt-2 text-xs font-semibold text-pine hover:underline" onClick={() => start(async () => {
                    const res = await revisionAction(r.id);
                    if (res.ok) { setData(res.value); setHistory(false); setMessage({ tone: "green", text: "Older version loaded. Save or publish to keep it." }); } else setMessage({ tone: "red", text: res.error });
                  })}>Open this version</button>
                </li>
              )) : <li className="text-sm text-muted">No earlier versions yet. Imported content starts its history with the first save.</li>}
            </ul>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function MenuItem({ children, icon, onClick, danger }: { children: React.ReactNode; icon: React.ReactNode; onClick: () => void; danger?: boolean }) {
  return (
    <button type="button" onClick={onClick} className={cn("flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium", danger ? "text-red-700 hover:bg-red-50 dark:text-red-300 dark:hover:bg-red-950/40" : "hover:bg-pine/8")}>
      {icon}
      {children}
    </button>
  );
}
