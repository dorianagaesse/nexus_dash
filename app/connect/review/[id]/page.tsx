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
const labels: Record<string, string> = {
  title: "Title",
  description: "Description",
  labels: "Labels",
  deadlineDate: "Deadline",
  assignee: "Assignee",
  epicId: "Epic",
  status: "Move to",
  blockedNote: "Blocking note",
  content: "Comment",
  related: "Link tasks",
  addRelated: "Add links",
  removeRelated: "Remove links",
};

export default async function Review({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const path = "/connect/review/" + id;
  const { userId, c } = await human(path);
  const data = await review(userId, id, c).catch(() => null);
  if (data?.status !== "pending")
    return <p>This proposal has expired, changed or is no longer available.</p>;
  const { preview } = data;
  const before = preview.before;
  const fields = Object.entries(preview.requested).filter(([key]) => Object.hasOwn(labels, key));
  function display(key: string, value: unknown) {
    if (value === null || value === "" || (Array.isArray(value) && value.length === 0))
      return "Clear field";
    if (key === "assignee" && typeof value === "object" && value && "id" in value) {
      return preview.assignee + " · " + String(value.id);
    }
    if (key === "epicId") return preview.epic?.name + " · " + value;
    if (Array.isArray(value)) {
      return value
        .map((item) => {
          if (key === "labels") return item;
          const task = preview.related.find((row) => row.referenceNumber === Number(item.slice(3)));
          return item + " · " + task?.title;
        })
        .join("\n");
    }
    return String(value);
  }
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
        Review the exact request. It will be recorded as <strong>{data.actor}</strong> and may
        notify assignees or people mentioned.
      </p>
      {before && "reference" in preview.requested && (
        <div className="space-y-1 rounded-lg border bg-muted/40 p-4">
          <div className="text-sm text-muted-foreground">
            {preview.requested.reference} · {before.status}
          </div>
          <p className="font-medium [overflow-wrap:anywhere]">{before.title}</p>
        </div>
      )}
      <dl className="divide-y rounded-lg border px-4">
        {fields.map(([key, value]) => {
          const old =
            before &&
            Object.entries(before).find(
              ([field]) => field === (key === "deadlineDate" ? "deadline" : key)
            )?.[1];
          return (
            <div key={key} className="py-3">
              <dt className="text-sm font-medium text-muted-foreground">{labels[key]}</dt>
              {old != null && (
                <dd className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground [overflow-wrap:anywhere]">
                  Previously{" "}
                  {old instanceof Date
                    ? old.toISOString().slice(0, 10)
                    : Array.isArray(old)
                      ? old.join(", ")
                      : String(old)}
                </dd>
              )}
              <dd dir="auto" className="mt-1 whitespace-pre-wrap [overflow-wrap:anywhere]">
                {display(key, value)}
              </dd>
            </div>
          );
        })}
      </dl>
      <details className="text-xs text-muted-foreground">
        <summary className="cursor-pointer">Request details</summary>
        <pre className="mt-2 whitespace-pre-wrap break-all">{JSON.stringify(preview, null, 2)}</pre>
      </details>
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
