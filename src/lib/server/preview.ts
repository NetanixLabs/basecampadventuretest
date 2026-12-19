import "server-only";
import { db } from "@/lib/admin/db";
import { hashToken, randomToken } from "@/lib/admin/crypto";
import { collection } from "@/lib/admin/collections";
import { InputError, normalise } from "@/lib/admin/entries";

/**
 * Private previews: the admin's Preview button stores exactly what is in the
 * editor (saved or not) under a random link that works for a few hours. The
 * link shows the real website page with those changes; nothing goes live
 * until Publish. Only the hash of the link's token is stored.
 */
export const PREVIEWABLE = ["trips", "posts", "pages", "team"] as const;
export type PreviewKey = (typeof PREVIEWABLE)[number];
export type PreviewItem = { key: PreviewKey; slug: string; item: Record<string, unknown>; path: string; entryId: string | null; expiresAt: string };

const HOURS = 2;
const PREFIX = "preview:";

export async function createPreview(key: string, entryId: string | null, input: Record<string, unknown>) {
  const def = collection(key);
  if (!def || !def.url || !(PREVIEWABLE as readonly string[]).includes(key)) throw new InputError("This kind of content has no page to preview.");
  const item = normalise(def, input);
  const slug = String(item[def.slugField ?? "slug"] ?? "").trim();
  const title = String(item[def.titleField ?? "title"] ?? "").trim();
  if (!title) throw new InputError(`Give the ${def.singular} a ${def.titleField === "name" ? "name" : "title"} first.`);
  if (!slug) throw new InputError("Give it a web address first.");
  const token = randomToken();
  const value: PreviewItem = { key: key as PreviewKey, slug, item, path: def.url.replace("{slug}", slug), entryId, expiresAt: new Date(Date.now() + HOURS * 3600_000).toISOString() };
  await db.setting.create({ data: { key: PREFIX + hashToken(token), value: value as object, public: false } });
  // Old previews are removed as new ones are made.
  const old = await db.setting.findMany({ where: { key: { startsWith: PREFIX } }, select: { key: true, value: true } });
  const expired = old.filter((r) => new Date(String((r.value as PreviewItem | null)?.expiresAt ?? 0)).getTime() < Date.now()).map((r) => r.key);
  if (expired.length) await db.setting.deleteMany({ where: { key: { in: expired } } });
  return { token, path: value.path, hours: HOURS };
}

export async function readPreview(token: string): Promise<PreviewItem | null> {
  if (!/^[A-Za-z0-9_-]{30,64}$/.test(token)) return null;
  const row = await db.setting.findUnique({ where: { key: PREFIX + hashToken(token) } });
  const p = row?.value as PreviewItem | undefined;
  if (!p || !(PREVIEWABLE as readonly string[]).includes(p.key) || new Date(p.expiresAt).getTime() < Date.now()) return null;
  return p;
}
