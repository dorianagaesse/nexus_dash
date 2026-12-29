import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { connectorConfig } from "@/lib/mcp/config";
import { getSessionUserIdFromServer } from "@/lib/auth/session-user";
import { isLiveProductionDeployment } from "@/lib/env.server";
import { isEmailVerifiedForUser } from "@/lib/services/email-verification-service";
import { appendQueryToPath } from "@/lib/navigation/return-to";

export async function human(path: string, expected?: string) {
  const c = connectorConfig();
  if (!c) notFound();
  const userId = await getSessionUserIdFromServer();
  if (!userId) redirect(appendQueryToPath("/", { form: "signin", returnTo: path }));
  if (c.pilot && c.pilot !== userId) notFound();
  if (expected && (userId !== expected || (await headers()).get("origin") !== c.origin)) notFound();
  if (isLiveProductionDeployment() && !(await isEmailVerifiedForUser(userId))) {
    redirect(appendQueryToPath("/verify-email", { returnTo: path }));
  }
  return { userId, c };
}
