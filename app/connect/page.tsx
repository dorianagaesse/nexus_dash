import { redirect } from "next/navigation";
import { connections, disconnect, projectOptions } from "@/lib/services/mcp/access";
import { clientName } from "@/lib/mcp/oauth";
import { Button } from "@/components/ui/button";
import { human } from "./session";

const messages: Record<string, string> = {
  denied: "No access granted. Check the project and requested permissions.",
  applied: "Change applied.",
  cancelled: "Change cancelled.",
  stale: "This change is no longer available. Ask for a new proposal.",
  disconnected: "Connection removed.",
};
export default async function Connections({
  searchParams,
}: {
  searchParams: Promise<{ result?: string }>;
}) {
  const { userId, c } = await human("/connect");
  const [projects, grants] = await Promise.all([
    projectOptions(userId),
    connections(userId, c.resource),
  ]);
  const { result } = await searchParams;
  async function remove(form: FormData) {
    "use server";
    await human("/connect", userId);
    await disconnect(userId, String(form.get("id")));
    redirect("/connect?result=disconnected");
  }
  return (
    <>
      <h1 className="text-2xl font-semibold">Connected apps</h1>
      {result && Object.hasOwn(messages, result) && <p role="status">{messages[result]}</p>}
      <p className="text-sm text-muted-foreground">
        Disconnecting stops access and cancels pending requests for that connection.
      </p>
      {!grants.length && <p>No active connections.</p>}
      {grants.map((g) => (
        <form action={remove} key={g.id} className="space-y-2 border-t pt-4">
          <h2 className="font-medium">
            {clientName(g.clientId)} ·{" "}
            {projects.find((p) => p.id === g.projectId)?.name ?? "Unavailable project"}
          </h2>
          <p className="text-sm text-muted-foreground">
            {g.scopes.join(", ")} · expires {g.expiresAt.toISOString().slice(0, 10)}
          </p>
          <Button type="submit" name="id" value={g.id} variant="outline">
            Disconnect
          </Button>
        </form>
      ))}
    </>
  );
}
