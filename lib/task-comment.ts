export const MAX_TASK_COMMENT_LENGTH = 4000;
export const TASK_COMMENT_LIMIT_HINT_THRESHOLD = 3800;
export const MAX_TASK_COMMENT_ATTACHMENTS = 10;

export function parseAgentMentionSelections(value: unknown): Array<{ credentialId: string }> {
  if (!Array.isArray(value)) return [];

  const selections: Array<{ credentialId: string }> = [];
  for (const entry of value.slice(0, 50)) {
    if (!entry || typeof entry !== "object") continue;
    const { credentialId } = entry as Record<string, unknown>;
    if (typeof credentialId !== "string") continue;

    const id = credentialId.trim();
    if (id) selections.push({ credentialId: id });
  }
  return selections;
}
