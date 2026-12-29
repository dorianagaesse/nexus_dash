import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { clientName } from "@/lib/mcp/oauth";
import { review } from "@/lib/services/mcp/changes";
import { human } from "../../session";

const actions = {
  propose_edit: "Edit task",
  propose_create: "Create task in Backlog",
  propose_comment: "Post comment",
  propose_move: "Move task",
};
export default async function Review({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const path = "/connect/review/" + id;
  const { userId, c } = await human(path);
  const data = await review(userId, id, c).catch(() => null);
  if (data?.status !== "pending")
    return <p>This proposal has expired, changed or is no longer available.</p>;
  const { preview } = data;
  async function decide(form: FormData) {
    "use server";
    const { c: current } = await human(path, userId);
    const result = await review(
      userId,
      id,
      current,
      form.get("decision") === "apply" ? "apply" : "cancel"
    ).catch(() => null);
    redirect("/connect?result=" + (result?.status ?? "stale"));
  }
  return (
    <>
      <p className="text-sm text-muted-foreground">
        {clientName(data.client)} · {preview.project}
      </p>
      <h1 className="text-2xl font-semibold">{actions[preview.action]}</h1>
      <p className="text-sm">
        Review the exact request. It will be recorded under your name and may notify assignees or
        people mentioned.
      </p>
      {preview.before && (
        <>
          <h2 className="font-medium">Current task</h2>
          <pre className="whitespace-pre-wrap break-all rounded-lg bg-muted p-3 text-sm">
            {JSON.stringify(preview.before, null, 2)}
          </pre>
        </>
      )}
      <h2 className="font-medium">Proposed change</h2>
      <pre className="whitespace-pre-wrap break-all rounded-lg bg-muted p-3 text-sm">
        {JSON.stringify(
          {
            ...preview.requested,
            assigneeName: preview.assignee,
            epicName: preview.epic?.name,
            linkedTasks: preview.related,
          },
          null,
          2
        )}
      </pre>
      <form action={decide} className="flex justify-end gap-3">
        <Button type="submit" name="decision" value="cancel" variant="outline">
          Cancel
        </Button>
        <Button type="submit" name="decision" value="apply">
          Approve and apply
        </Button>
      </form>
    </>
  );
}
