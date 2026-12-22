import { redirect } from "next/navigation";
import { getAuth } from "@/lib/admin/session";
import { safeNext, withNext } from "@/lib/next-path";
import { AuthShell } from "../../shell";
import { BackToSignIn, VerifyForm } from "../../forms";

export const metadata = { title: "Two-step sign-in" };

export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  const auth = await getAuth();
  if (!auth) redirect(withNext("/login", next));
  if (auth.mfaDone) redirect(next || "/");
  if (!auth.user.totpEnabled) redirect(withNext("/login/setup-2fa", next));
  return (
    <AuthShell title="Two-step sign-in" subtitle={`Signed in as ${auth.user.email}.`}>
      <VerifyForm next={next} />
      <BackToSignIn />
    </AuthShell>
  );
}
