import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { Button } from "@/components/ui/button";
import { authorization, clientName } from "@/lib/mcp/oauth";
import { quota, consent, projectOptions, ConnectorError } from "@/lib/services/mcp/access";
import { readClientIpAddressFromHeaders } from "@/lib/http/request-metadata";
import { connectorConfig } from "@/lib/mcp/config";
import { human } from "../session";

const labels: Record<string, string> = {
  "project:read": "See the project name and permitted totals",
  "task:read": "Read tasks, discussions and assignable people",
  "epic:read": "Read epics and permitted progress",
  "context:read": "Read context cards",
  "roadmap:read": "Read roadmap phases and milestones",
  "meeting:read": "Read open actions from team meetings",
  "task:execute":
    "Create tasks and change task status directly as me. ChatGPT controls prompts. NexusDash will not ask again.",
  "task:write": "Propose task changes for my approval in NexusDash",
  offline_access: "Stay connected for up to 30 days",
};
export default async function Authorize({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const config = connectorConfig();
  const params = new URLSearchParams();
  if (!config) return <p>Connections are disabled.</p>;
  const values = await searchParams;
  if (Object.values(values).some(Array.isArray)) return <p>Invalid connection request.</p>;
  for (const [k, v] of Object.entries(values)) if (typeof v === "string") params.append(k, v);
  const request = config && authorization(params, config);
  if (!request) return <p>Invalid connection request. Start again from the plugin.</p>;
  try {
    await quota("authorize:" + (readClientIpAddressFromHeaders(await headers()) ?? "local"), 40);
  } catch {
    return <p>Connection unavailable. Try again later.</p>;
  }
  const query = params.toString();
  const path = "/connect/authorize?" + query;
  const { userId } = await human(path);
  const projects = await projectOptions(userId);
  async function decide(form: FormData) {
    "use server";
    const { c } = await human(path, userId);
    let next;
    try {
      next = await consent(
        userId,
        String(form.get("project")),
        new URLSearchParams(query),
        form.get("decision") === "allow" ? form.getAll("scope").map(String) : [],
        c
      );
    } catch (e) {
      if (e instanceof ConnectorError) redirect("/connect?result=denied");
      throw e;
    }
    redirect(next);
  }
  return (
    <>
      <h1 className="text-2xl font-semibold">Connect {clientName(request.clientId)}</h1>
      <p className="text-sm text-muted-foreground">
        Only continue if you started this connection. The app can receive data from one project
        under your name. Your current permissions always apply.
      </p>
      <form action={decide} className="space-y-5">
        <label className="block font-medium">
          Project
          <select
            name="project"
            required
            defaultValue=""
            className="mt-2 block w-full rounded-md border bg-background p-3 text-sm"
          >
            <option value="" disabled>
              Choose a project
            </option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} · {p.id.slice(-6)}
              </option>
            ))}
          </select>
        </label>
        <fieldset className="space-y-3">
          <legend className="mb-3 font-medium">Requested access</legend>
          {request.scopes.map((s) => (
            <label key={s} className="flex items-start gap-3 text-sm">
              <input
                className="mt-1"
                type="checkbox"
                name="scope"
                value={s}
                defaultChecked={s.endsWith(":read") && s !== "meeting:read"}
              />
              {labels[s]}
            </label>
          ))}
        </fieldset>
        <p className="text-sm text-muted-foreground">
          Choose at least one read permission. Without extended access, the connection expires in
          five minutes. Disconnect any time in NexusDash.
        </p>
        <div className="flex justify-end gap-3">
          <Button type="submit" variant="outline" name="decision" value="deny" formNoValidate>
            Cancel
          </Button>
          <Button type="submit" name="decision" value="allow">
            Allow access
          </Button>
        </div>
      </form>
    </>
  );
}
