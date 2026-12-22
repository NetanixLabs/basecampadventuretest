import { redirect } from "next/navigation";
import { getAuth } from "@/lib/admin/session";
import { safeNext } from "@/lib/next-path";
import { AuthShell } from "../shell";
import { LoginForm } from "../forms";

export const metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ reset?: string; next?: string }> }) {
  const auth = await getAuth();
  const { reset, next: rawNext } = await searchParams;
  const next = safeNext(rawNext);
  if (auth?.mfaDone) redirect(next || "/");
  return (
    <AuthShell title="Sign in to the admin" subtitle="For the Base Camp Adventure team.">
      <LoginForm next={next} notice={reset ? "Password changed. Sign in with your new password." : undefined} />
    </AuthShell>
  );
}
