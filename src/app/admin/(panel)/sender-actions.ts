"use server";

import { assertUser } from "@/lib/admin/guards";
import { senderOptions } from "@/lib/admin/email/send";

/** The three sending addresses, for the "Send from" choice on manual emails. */
export async function listSenders() {
  await assertUser();
  return senderOptions();
}
