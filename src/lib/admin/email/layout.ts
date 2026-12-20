import { ensureCompany } from "@/lib/company";
import { site } from "@/lib/site";

/**
 * The one look every email shares: logo, a white card, the office's details
 * at the bottom. Table-based and inline-styled so it renders the same in
 * Gmail, Outlook and Apple Mail, in light and dark mode.
 */
export type EmailBlock =
  | { kind: "text"; text: string }
  | { kind: "button"; label: string; href: string }
  | { kind: "details"; rows: [string, string][] }
  | { kind: "note"; text: string }
  | { kind: "code"; text: string }
  /** A conversation, e.g. a live chat transcript. `team` lines are shaded. */
  | { kind: "chat"; lines: { who: string; time: string; text: string; team: boolean }[] };

export type EmailContent = {
  preview: string;
  heading: string;
  blocks: EmailBlock[];
  unsubscribeUrl?: string;
  /** Written by a person (Emails → Write an email): no "sent automatically" line. */
  manual?: boolean;
  /** The name under "Warm regards"; empty = the team. */
  signedBy?: string;
};

const PINE = "#00788a";
const INK = "#242a2c";
const MUTED = "#626b70";
const LINE = "#d8e3e6";
const DEEP = "#0b3b44";
const SKY = "#00b2d0";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Office-written text: blank lines make paragraphs, "- " makes a list, **bold** works. */
function richText(text: string) {
  return text
    .trim()
    .split(/\n\s*\n/)
    .map((para) => {
      const lines = para.split("\n");
      const inline = (s: string) => esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
      if (lines.every((l) => /^\s*[-•]\s+/.test(l))) {
        // A table, not <ul>, so the ticks and the text line up the same in every email app.
        return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 18px">${lines
          .map(
            (l) =>
              `<tr><td width="30" valign="top" style="width:30px;padding:2px 0 10px"><div style="width:20px;height:20px;line-height:20px;border-radius:50%;background:${PINE};color:#ffffff;font-size:12px;font-weight:700;text-align:center">&#10003;</div></td><td valign="top" style="padding:0 0 10px;color:${INK};font-size:15px;line-height:1.6">${inline(l.replace(/^\s*[-•]\s+/, ""))}</td></tr>`,
          )
          .join("")}</table>`;
      }
      return `<p style="margin:0 0 16px;color:${INK}">${lines.map(inline).join("<br>")}</p>`;
    })
    .join("");
}

function block(b: EmailBlock): string {
  switch (b.kind) {
    case "text":
      return richText(b.text);
    case "button":
      return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 24px"><tr><td style="border-radius:999px;background:${PINE}"><a href="${esc(b.href)}" style="display:inline-block;padding:14px 28px;font-weight:700;font-size:15px;color:#ffffff;text-decoration:none;border-radius:999px">${esc(b.label)}</a></td></tr></table>`;
    case "details":
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;border:1px solid ${LINE};border-radius:12px;border-collapse:separate;overflow:hidden">${b.rows
        .map(
          ([k, v], i) =>
            `<tr><td style="padding:10px 14px;font-size:13px;color:${MUTED};width:40%;${i ? `border-top:1px solid ${LINE};` : ""}">${esc(k)}</td><td style="padding:10px 14px;font-size:14px;font-weight:600;color:${INK};${i ? `border-top:1px solid ${LINE};` : ""}">${esc(v)}</td></tr>`,
        )
        .join("")}</table>`;
    case "note":
      return `<p style="margin:0 0 16px;padding:12px 14px;background:#eef6f7;border-radius:10px;font-size:13px;color:${MUTED}">${esc(b.text)}</p>`;
    case "chat":
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px">${b.lines
        .map(
          (l) =>
            `<tr><td style="padding:0 0 8px"><div style="padding:10px 14px;border-radius:12px;${l.team ? `background:#eef6f7;margin-right:24px` : `border:1px solid ${LINE};margin-left:24px`}"><div style="font-size:12px;color:${MUTED};margin:0 0 4px"><strong style="color:${l.team ? PINE : INK}">${esc(l.who)}</strong> · ${esc(l.time)}</div><div style="font-size:14px;line-height:1.5;color:${INK};white-space:pre-wrap;word-break:break-word">${esc(l.text)}</div></div></td></tr>`,
        )
        .join("")}</table>`;
    case "code":
      return `<p style="margin:0 0 20px;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:22px;letter-spacing:3px;font-weight:700;color:${INK}">${esc(b.text)}</p>`;
  }
}

/** Round icon links to the company's pages (PNG, because email apps don't show SVG). */
function socialRow(base: string) {
  const links: [string, string, string][] = [
    ["facebook", "Facebook", site.social.facebook],
    ["instagram", "Instagram", site.social.instagram],
    ["x", "X (Twitter)", site.social.x],
    ["whatsapp", "WhatsApp", `https://wa.me/${site.whatsapp}`],
    ["tripadvisor", "Tripadvisor", site.social.tripadvisor],
  ];
  return `<table role="presentation" cellpadding="0" cellspacing="0"><tr>${links
    .filter(([, , href]) => href)
    .map(([k, label, href]) => `<td style="padding:0 5px"><a href="${esc(href)}" title="${label}"><img src="${base}/brand/email/${k}.png" width="32" height="32" alt="${label}" style="display:block;border:0;width:32px;height:32px"></a></td>`)
    .join("")}</tr></table>`;
}

export function renderHtml(c: EmailContent, { base = site.url }: { base?: string } = {}): string {
  ensureCompany();
  const logo = `${base}/brand/email/logo-white.png`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><title>${esc(c.heading)}</title></head>
<body style="margin:0;padding:0;background:#f3f7f8;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6">
<span style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(c.preview)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f7f8"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px">
<tr><td align="center" bgcolor="${DEEP}" style="background:${DEEP};border-radius:18px 18px 0 0;padding:30px 24px 24px">
<a href="${site.url}/"><img src="${logo}" width="190" height="109" alt="${esc(site.name)}" style="display:block;border:0;width:190px;height:auto;max-width:100%"></a>
<p style="margin:14px 0 0;font-size:11px;letter-spacing:2.5px;text-transform:uppercase;color:#9fd6df">Treks · Tours · Expeditions in Nepal</p>
</td></tr>
<tr><td style="height:4px;line-height:4px;font-size:0;background:${SKY}">&nbsp;</td></tr>
<tr><td style="background:#ffffff;border-radius:0 0 18px 18px;padding:36px 36px 32px;border:1px solid ${LINE};border-top:0">
<h1 style="margin:0 0 20px;font-size:25px;line-height:1.25;font-weight:800;color:${INK}">${esc(c.heading)}</h1>
${c.blocks.map(block).join("\n")}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:28px 0 0;border-top:1px solid ${LINE}"><tr><td style="padding:20px 0 0;color:${INK}">
Warm regards,<br><strong style="font-size:16px">${esc(c.signedBy || `The ${site.name} team`)}</strong>${c.signedBy ? `<br><span style="font-size:13px;color:${MUTED}">${esc(site.name)}, Kathmandu</span>` : ""}
</td></tr></table>
</td></tr>
<tr><td align="center" style="padding:24px 8px 0">${socialRow(base)}</td></tr>
<tr><td align="center" style="padding:16px 8px 24px;font-size:12px;line-height:1.6;color:${MUTED}">
${c.manual || c.signedBy ? `Questions? Write to us at <a href="mailto:${site.email}" style="color:${PINE};font-weight:600">${site.email}</a> or WhatsApp us on ${esc(site.mobile)}.` : `This email was sent automatically, please don't reply to it. For any questions, write to us at <a href="mailto:${site.email}" style="color:${PINE};font-weight:600">${site.email}</a>.`}<br><br>
<strong style="color:${INK}">${esc(site.name)}</strong> · Treks, tours and expeditions in Nepal since ${site.founded}<br>
${esc(site.legalName)} · ${esc(site.address.street)}, ${esc(site.address.city)}, Nepal<br>
<a href="tel:${esc(site.phone)}" style="color:${MUTED}">${esc(site.phone)}</a> · <a href="https://wa.me/${site.whatsapp}" style="color:${MUTED}">WhatsApp ${esc(site.mobile)}</a> · <a href="mailto:${site.email}" style="color:${MUTED}">${site.email}</a><br>
Licensed by Nepal Tourism Board · TAAN ${esc(site.registration.find((r) => r.label === "TAAN")?.value ?? "")}
${c.unsubscribeUrl ? `<br><br><a href="${esc(c.unsubscribeUrl)}" style="color:${MUTED}">Unsubscribe</a>` : ""}
</td></tr></table></td></tr></table></body></html>`;
}

export function renderText(c: EmailContent): string {
  const lines = [c.heading, ""];
  for (const b of c.blocks) {
    if (b.kind === "text" || b.kind === "note" || b.kind === "code") lines.push(b.text.replace(/\*\*/g, ""), "");
    if (b.kind === "button") lines.push(`${b.label}: ${b.href}`, "");
    if (b.kind === "details") lines.push(...b.rows.map(([k, v]) => `${k}: ${v}`), "");
    if (b.kind === "chat") lines.push(...b.lines.map((l) => `[${l.time}] ${l.who}: ${l.text}`), "");
  }
  lines.push(`Warm regards,`, c.signedBy || `The ${site.name} team`, `${site.phone} · ${site.email}`, "", c.manual || c.signedBy ? `Questions? Write to us at ${site.email}.` : `This email was sent automatically, please don't reply to it. For any questions, write to us at ${site.email}.`);
  if (c.unsubscribeUrl) lines.push("", `Unsubscribe: ${c.unsubscribeUrl}`);
  return lines.join("\n");
}
