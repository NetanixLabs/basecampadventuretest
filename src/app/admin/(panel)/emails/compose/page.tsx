import { PageHeader } from "@/components/admin/ui";
import { senderOptions } from "@/lib/admin/email/send";
import { requireUser } from "@/lib/admin/guards";
import { Composer } from "./composer";

export const metadata = { title: "Write an email" };

export default async function ComposePage({ searchParams }: { searchParams: Promise<{ to?: string }> }) {
  const { user } = await requireUser("email");
  const [senders, sp] = await Promise.all([senderOptions(), searchParams]);
  return (
    <>
      <PageHeader
        title="Write an email"
        back={{ href: "/emails", label: "Emails" }}
        description="Send a branded email to anyone, from the address you choose."
        info="Each person gets their own copy, so nobody sees the other addresses. Replies go to the office inbox. The email has the same design as the automatic ones, and is listed in Emails → Recently sent."
      />
      <Composer senders={senders} name={user.name} to={typeof sp.to === "string" ? sp.to.slice(0, 2000) : ""} />
    </>
  );
}
