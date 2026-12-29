import { taskReference } from "./operations.mjs";
export async function resolveTaskIdentifier(identifier, requestFn) {
  const trimmed = String(identifier ?? "").trim();
  if (!trimmed) {
    throw new Error("Task reference (for example ND-950) or task ID is required");
  }
  const upperRef = taskReference(trimmed);
  if (!upperRef) {
    return trimmed;
  }


  const searched = await requestFn({
    method: "GET",
    path: `tasks/search?q=${encodeURIComponent(upperRef)}&limit=25`,
  });
  const candidateIds = Array.isArray(searched.data?.taskIds)
    ? searched.data.taskIds
    : [];

  for (const candidateId of candidateIds) {
    const detail = await requestFn({ method: "GET", path: `tasks/${candidateId}` });
    const task = detail.data?.task;
    if (task && String(task.reference ?? "").toUpperCase() === upperRef) {
      return task.id;
    }
  }

  throw new Error(`Task "${upperRef}" was not found in the bound project`);
}
