import "server-only";
import { Resolver } from "node:dns/promises";
import { domainToASCII } from "node:url";

/**
 * Whether the part after the @ can receive mail at all, asked from DNS, so a
 * mistyped address is caught while the traveller is still on the page. Only a
 * clear "no such place" counts as wrong: if DNS is slow or down, the address
 * is accepted.
 */
export async function canReceiveMail(email: string): Promise<boolean> {
  const domain = domainToASCII(email.slice(email.lastIndexOf("@") + 1).toLowerCase());
  if (!domain) return false;
  const dns = new Resolver({ timeout: 2_000, tries: 1 });
  const missing = (e: unknown) => ["ENOTFOUND", "ENODATA"].includes((e as NodeJS.ErrnoException).code ?? "");
  try {
    // A single empty record is a domain saying "we take no mail" (RFC 7505).
    return (await dns.resolveMx(domain)).some((r) => r.exchange && r.exchange !== ".");
  } catch (e) {
    if (!missing(e)) return true;
    if ((e as NodeJS.ErrnoException).code === "ENOTFOUND") return false;
  }
  // No mail record: mail then goes to the domain's own address, if it has one.
  const found = await Promise.all([dns.resolve4(domain), dns.resolve6(domain)].map((p) => p.then((a) => a.length > 0, (e) => !missing(e))));
  return found.some(Boolean);
}
