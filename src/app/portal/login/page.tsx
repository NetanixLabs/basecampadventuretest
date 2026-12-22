import { redirect } from "next/navigation";
import { getTraveller } from "@/lib/server/portal";
import { safeNext } from "@/lib/next-path";
import { PortalAuthShell } from "../shell";
import { PortalLogin } from "../forms";

export const metadata = { title: "Sign in" };

export default async function PortalLoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  if (await getTraveller()) redirect(next || "/");
  return (
    <PortalAuthShell title="Sign in to your trip page" subtitle="For travellers with a confirmed Base Camp Adventure booking.">
      <PortalLogin next={next} />
      <p className="mt-6 border-t border-line pt-5 text-center"><a href="https://basecampadventure.com/" className="text-sm font-semibold text-pine hover:underline">← Back to the website</a></p>
    </PortalAuthShell>
  );
}
