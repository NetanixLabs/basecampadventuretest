import { redirect } from "next/navigation";
import { getAuth } from "@/lib/admin/session";
import { AuthShell } from "../../shell";
import Link from "next/link";
import { BackToSignIn, SetupForm } from "../../forms";

export const metadata = { title: "Set up two-step sign-in" };

export default async function SetupPage() {
  const auth = await getAuth();
  if (!auth) redirect("/login");
  if (auth.user.totpEnabled && !auth.mfaDone) redirect("/login/verify");
  return (
    <AuthShell title="Protect your account" subtitle="Every admin account uses two-step sign-in: your password plus a code from your phone. It takes one minute.">
      <SetupForm alreadyOn={auth.user.totpEnabled} />
      {auth.mfaDone ? (
        <p className="mt-6 border-t border-line pt-5 text-center"><Link href="/account" className="text-sm font-semibold text-pine hover:underline">← Back to my account</Link></p>
      ) : (
        <BackToSignIn label="← Not now? Back to sign in" />
      )}
    </AuthShell>
  );
}
