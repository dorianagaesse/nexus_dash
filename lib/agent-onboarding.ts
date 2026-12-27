import { AGENT_SCOPE_DEFINITIONS, type AgentScope } from "@/lib/agent-access";
import {
  AGENT_ATTENTION_ASSIGNMENT_STATES,
  AGENT_ATTENTION_DEFAULT_LIMIT,
  AGENT_ATTENTION_EVENT_TYPES,
  AGENT_ATTENTION_MAX_LIMIT,
  AGENT_ATTENTION_ORDERS,
} from "@/lib/agent-attention";
import { MAX_AGENT_DESCRIPTIVE_LABELS, MAX_AGENT_DESCRIPTIVE_LABEL_LENGTH } from "@/lib/agent-credential-labels";
import { CONTEXT_CARD_COLORS } from "@/lib/context-card-colors";
import { EPIC_STATUSES } from "@/lib/epic";
import { ROADMAP_STATUSES } from "@/lib/roadmap-milestone";
import { MAX_BULK_TASK_OPERATIONS } from "@/lib/task-bulk";
import {
  buildProjectActorReferenceInputOpenApiSchema,
  buildTaskBulkOpenApiSchemas,
  buildTaskCreateRequestOpenApiSchema,
  buildTaskReorderRequestOpenApiSchema,
  buildTaskStatusTransitionRequestOpenApiSchema,
  buildTaskUpdateRequestOpenApiSchema,
} from "@/lib/task-contracts";
import { TASK_STATUSES, type TaskStatus } from "@/lib/task-status";

export const AGENT_API_VERSION = "v1";
export const AGENT_DOCS_PATH = `/docs/agent/${AGENT_API_VERSION}`;
export const AGENT_OPENAPI_PATH = `/api/docs/agent/${AGENT_API_VERSION}/openapi.json`;
export const AGENT_BASE_URL_PLACEHOLDER = "https://your-nexusdash-url";
export const AGENT_PROJECT_ID_PLACEHOLDER = "project_123";
export const AGENT_API_KEY_PLACEHOLDER = "nda_public.secret";
export const AGENT_BEARER_TOKEN_ENV_NAME = "NEXUSDASH_AGENT_BEARER_TOKEN";
export const AGENT_ATTACHMENT_MAX_FILE_SIZE_LABEL = "25MB";

type AgentApiTag =
  | "Auth"
  | "Projects"
  | "Epics"
  | "Roadmap"
  | "Tasks"
  | "Meetings"
  | "Context"
  | "Attention";
type AgentHttpMethod = "GET" | "POST" | "PATCH" | "DELETE";
type AgentRequestContentType = "application/json" | "multipart/form-data";

const [
  AGENT_TASK_STATUS_BACKLOG,
  AGENT_TASK_STATUS_IN_PROGRESS,
  AGENT_TASK_STATUS_BLOCKED,
  AGENT_TASK_STATUS_DONE,
] = TASK_STATUSES;

export interface AgentApiEndpointDefinition {
  tag: AgentApiTag;
  method: AgentHttpMethod;
  path: string;
  title: string;
  description: string;
  requiredScopes: AgentScope[];
  scopeMatch?: "all" | "any";
  requestContentType?: AgentRequestContentType;
  notes?: readonly string[];
}

export const AGENT_API_ENDPOINTS: ReadonlyArray<AgentApiEndpointDefinition> = [
  {
    tag: "Auth", method: "POST", path: "/api/auth/agent/runtime",
    title: "Pair a device or manage a bound runtime session",
    description: "Launcher-only proof exchange for an explicitly selected identity and project.",
    requiredScopes: [], requestContentType: "application/json",
    notes: ["Pairing codes are single-use and expire in ten minutes.", "Start, renew and end require the authorized device proof. Renew and end also require the exact session ID.", "Tokens expire within five minutes; live authorization is rechecked on every request."],
  },
  {
    tag: "Auth",
    method: "POST",
    path: "/api/auth/agent/token",
    title: "Exchange API key for bearer token",
    description:
      "Exchange a project-scoped agent API key for a short-lived bearer token.",
    requiredScopes: [],
    requestContentType: "application/json",
    notes: [
      "Canonical pattern: send the API key in Authorization: ApiKey <key>.",
      "JSON body and x-agent-api-key remain supported as compatibility alternatives.",
      "Returned bearer tokens are short-lived and project-scoped.",
    ],
  },
  {
    tag: "Projects",
    method: "GET",
    path: "/api/projects/{projectId}",
    title: "Read project summary",
    description: "Read project metadata and dashboard summary metrics.",
    requiredScopes: ["project:read"],
  },
  {
    tag: "Meetings",
    method: "GET",
    path: "/api/projects/{projectId}/meeting-notes",
    title: "List meeting notes and todos",
    description:
      "List project meeting notes with todo creator, assignee, assigner, completion actor, and access state.",
    requiredScopes: ["meeting:read"],
    notes: ["External meeting participants are attendance context and cannot be assignees."],
  },
  {
    tag: "Meetings", method: "POST", path: "/api/projects/{projectId}/meeting-notes",
    title: "Create meeting note", description: "Create a team-visible meeting note.",
    requiredScopes: ["meeting:write"], requestContentType: "application/json",
    notes: ["Agents cannot create private notes; visibility defaults to team."],
  },
  {
    tag: "Meetings", method: "GET", path: "/api/projects/{projectId}/meeting-notes/{noteId}",
    title: "Read meeting note", description: "Read one team-visible meeting note.", requiredScopes: ["meeting:read"],
    notes: ["Private notes remain inaccessible to agents, including credentials belonging to their creator."],
  },
  {
    tag: "Meetings", method: "PATCH", path: "/api/projects/{projectId}/meeting-notes/{noteId}",
    title: "Update meeting note", description: "Update a team-visible meeting note.", requiredScopes: ["meeting:write"], requestContentType: "application/json",
    notes: ["Agents cannot change a note to private. Conditional If-Match revisions are supported."],
  },
  {
    tag: "Meetings", method: "DELETE", path: "/api/projects/{projectId}/meeting-notes/{noteId}",
    title: "Delete meeting note", description: "Delete a team-visible meeting note.", requiredScopes: ["meeting:delete"],
  },
  {
    tag: "Meetings",
    method: "PATCH",
    path: "/api/projects/{projectId}/meeting-notes/{noteId}/actions/{actionId}",
    title: "Update meeting todo accountability",
    description:
      "Complete, reopen, assign, or unassign one meeting todo without replacing sibling todos.",
    requiredScopes: ["meeting:write"],
    requestContentType: "application/json",
    notes: [
      "Send exactly one of completed or assignee.",
      "Agent completion is attributed to the active credential, not its human owner.",
      "Assignments accept an active project member or agent credential and record the acting credential or member as the assigner with a timestamp.",
      "Revoked or expired agent credentials are rejected with meeting-note-action-assignee-invalid.",
    ],
  },
  {
    tag: "Projects",
    method: "GET",
    path: "/api/projects/{projectId}/activity",
    title: "Read project activity version",
    description:
      "Read the project activity timestamp used to detect newer dashboard content.",
    requiredScopes: ["project:read"],
  },
  {
    tag: "Epics",
    method: "GET",
    path: "/api/projects/{projectId}/epics",
    title: "List epics",
    description: "List project epics with automatic status, progress, and linked task summaries.",
    requiredScopes: ["epic:read"],
    notes: [
      "Archived epics are excluded by default; pass includeArchived=true to include them.",
      "Epic status is derived automatically from linked task states.",
      "Epics are dedicated project entities, not tasks on the kanban board.",
    ],
  },
  {
    tag: "Epics",
    method: "POST",
    path: "/api/projects/{projectId}/epics",
    title: "Create epic",
    description: "Create a new project epic.",
    requiredScopes: ["epic:write"],
    requestContentType: "application/json",
    notes: ["Epic names must stay unique within a project."],
  },
  {
    tag: "Epics",
    method: "PATCH",
    path: "/api/projects/{projectId}/epics/{epicId}",
    title: "Update epic",
    description: "Update an existing project epic.",
    requiredScopes: ["epic:write"],
    requestContentType: "application/json",
    notes: ["Epic names must stay unique within a project."],
  },
  {
    tag: "Epics",
    method: "DELETE",
    path: "/api/projects/{projectId}/epics/{epicId}",
    title: "Delete epic",
    description: "Delete an epic and clear the epic link from its tasks.",
    requiredScopes: ["epic:delete"],
    notes: ["Deleting an epic does not delete its tasks."],
  },
  {
    tag: "Epics",
    method: "POST",
    path: "/api/projects/{projectId}/epics/{epicId}/archive",
    title: "Archive epic",
    description: "Archive an epic so it is hidden from the default epic list.",
    requiredScopes: ["epic:write"],
    notes: [
      "Completed epics are archived automatically after a grace period; this operation archives an epic immediately.",
      "Archiving an epic does not change its linked tasks, and linking new tasks does not unarchive it.",
      "Archiving an already archived epic is a no-op that returns the epic.",
    ],
  },
  {
    tag: "Epics",
    method: "DELETE",
    path: "/api/projects/{projectId}/epics/{epicId}/archive",
    title: "Restore epic",
    description: "Restore an archived epic to the default epic list.",
    requiredScopes: ["epic:write"],
    notes: ["Restoring an epic that is not archived is a no-op that returns the epic."],
  },
  {
    tag: "Roadmap",
    method: "GET",
    path: "/api/projects/{projectId}/roadmap",
    title: "List roadmap phases",
    description: "List project roadmap phases with nested roadmap events.",
    requiredScopes: ["roadmap:read"],
  },
  {
    tag: "Roadmap",
    method: "POST",
    path: "/api/projects/{projectId}/roadmap",
    title: "Create roadmap phase",
    description: "Create a new roadmap phase.",
    requiredScopes: ["roadmap:write"],
    requestContentType: "application/json",
    notes: [`status must be one of: ${ROADMAP_STATUSES.join(", ")}.`],
  },
  {
    tag: "Roadmap",
    method: "PATCH",
    path: "/api/projects/{projectId}/roadmap/phases/{phaseId}",
    title: "Update roadmap phase",
    description: "Update an existing roadmap phase.",
    requiredScopes: ["roadmap:write"],
    requestContentType: "application/json",
    notes: ["Set targetDate to null or an empty string to clear it."],
  },
  {
    tag: "Roadmap",
    method: "DELETE",
    path: "/api/projects/{projectId}/roadmap/phases/{phaseId}",
    title: "Delete roadmap phase",
    description: "Delete a roadmap phase and its nested events.",
    requiredScopes: ["roadmap:delete"],
    notes: ["Delete scope does not imply read or write."],
  },
  {
    tag: "Roadmap",
    method: "POST",
    path: "/api/projects/{projectId}/roadmap/phases/{phaseId}/events",
    title: "Create roadmap event",
    description: "Create a roadmap event inside a phase.",
    requiredScopes: ["roadmap:write"],
    requestContentType: "application/json",
    notes: [`status defaults to the phase status and must be one of: ${ROADMAP_STATUSES.join(", ")}.`],
  },
  {
    tag: "Roadmap",
    method: "PATCH",
    path: "/api/projects/{projectId}/roadmap/events/{eventId}",
    title: "Update roadmap event",
    description: "Update an existing roadmap event.",
    requiredScopes: ["roadmap:write"],
    requestContentType: "application/json",
    notes: ["Set targetDate to null or an empty string to clear it."],
  },
  {
    tag: "Roadmap",
    method: "DELETE",
    path: "/api/projects/{projectId}/roadmap/events/{eventId}",
    title: "Delete roadmap event",
    description: "Delete a roadmap event from the project.",
    requiredScopes: ["roadmap:delete"],
    notes: ["Delete scope does not imply read or write."],
  },
  {
    tag: "Roadmap",
    method: "POST",
    path: "/api/projects/{projectId}/roadmap/phases/reorder",
    title: "Reorder roadmap phases",
    description: "Persist roadmap phase ordering.",
    requiredScopes: ["roadmap:write"],
    requestContentType: "application/json",
  },
  {
    tag: "Roadmap",
    method: "POST",
    path: "/api/projects/{projectId}/roadmap/events/reorder",
    title: "Reorder roadmap events",
    description: "Persist roadmap event ordering inside one phase.",
    requiredScopes: ["roadmap:write"],
    requestContentType: "application/json",
  },
  {
    tag: "Roadmap",
    method: "POST",
    path: "/api/projects/{projectId}/roadmap/events/move",
    title: "Move roadmap event",
    description: "Move a roadmap event to another phase and index.",
    requiredScopes: ["roadmap:write"],
    requestContentType: "application/json",
  },
  {
    tag: "Projects", method: "GET", path: "/api/projects/{projectId}/actors/search",
    title: "Search project actors", description: "Discover project humans and active agent credentials for assignments and mentions.",
    requiredScopes: ["project:read", "task:read", "task:write"], scopeMatch: "any",
    notes: ["Any one of project:read OR task:read OR task:write is sufficient. Viewer project access is also required.", "The optional query is trimmed, one leading @ is removed, and matching is case-insensitive. Empty queries are allowed. Results match display names, username prefixes (ignoring a supplied discriminator for prefix matching), or human email. At most 12 results are ranked by exact/prefix match, then human before agent and display name; there is no pagination.", "Only active assignable actors are returned; revoked/expired credentials are excluded. Agent callers can discover the human owner; human callers omit themselves. Responses contain actor identity/status, projectRole and isOwner, never credential secrets. Responses use Cache-Control: no-store."],
  },
  {
    tag: "Tasks",
    method: "GET",
    path: "/api/projects/{projectId}/tasks",
    title: "List tasks",
    description: "List project tasks visible to the scoped credential.",
    requiredScopes: ["task:read"],
    notes: [
      "Every task includes a canonical labels: string[] field. The legacy label and labelsJson fields remain for compatibility and are deprecated.",
      "Optional epicId and label query parameters filter the list server-side. They compose with AND; an unknown epicId returns an empty list. Label matching is case-insensitive on whole label values.",
      "assignee=self returns tasks assigned to the calling principal (for agent tokens, the credential itself) and assignee=unassigned returns tasks with no assignee; they compose with the other filters with AND.",
      "sort=recent orders by last update, newest first, and defaults limit to 50; limit accepts 1-200 and is clamped. Poll assignee=self&sort=recent as a work-queue shortcut instead of scanning the full project.",
      "Invalid assignee, sort, or limit values return 400 with invalid-assignee, invalid-sort, or invalid-limit.",
      "The response echoes the effective filters in the filters object.",
    ],
  },
  {
    tag: "Tasks",
    method: "GET",
    path: "/api/projects/{projectId}/tasks/search",
    title: "Search tasks",
    description:
      "Search project tasks with the same matching semantics as the workspace search, returning bounded task ids.",
    requiredScopes: ["task:read"],
    notes: [
      "q is required after trimming and accepts 1-200 characters; empty queries return query-required and longer ones query-too-long.",
      "Matching is case-insensitive substring across the fields the workspace search covers: title, description, reference, status, labels, epic name, assignee (including agent credential labels), comments, blocked follow-ups, attachment names, and related task titles.",
      "limit must be a whole number; out-of-range values are clamped to 1-200 and malformed or fractional values return invalid-limit.",
      "Responses are always bounded for agent credentials: without limit you receive at most 50 task ids; pass limit to raise the cap up to 200.",
      "taskIds keep board order (active tasks before archived, then status and position). totalMatches is the full match count before the cap, and truncated=true when taskIds is shorter than totalMatches.",
      "Search spans the full project task set, including archived tasks, and is scoped to the credential's project like the rest of the agent API.",
    ],
  },
  {
    tag: "Tasks",
    method: "GET",
    path: "/api/projects/{projectId}/tasks/{taskId}",
    title: "Read task",
    description: "Read one project task by id.",
    requiredScopes: ["task:read"],
    notes: [
      "Returns the same task shape as the list surface, wrapped in a task object.",
      "A task id from another project or one the credential cannot access resolves to 404 so task existence is not leaked.",
    ],
  },
  {
    tag: "Tasks",
    method: "POST",
    path: "/api/projects/{projectId}/tasks",
    title: "Create task",
    description: "Create a new task inside the project.",
    requiredScopes: ["task:write"],
    requestContentType: "application/json",
    notes: [
      "Canonical agent format is application/json; multipart/form-data remains supported for browser-oriented flows.",
      "deadlineDate uses YYYY-MM-DD when provided.",
      "Provide labels as a string array. Task responses return the canonical labels field.",
      "Use attachmentLinks as an array of { name, url } objects.",
      "Use R2 direct upload (25 MiB) or the task multipart attachment route for local storage (4 MiB).",
      "Invalid relatedTaskIds return related-tasks-invalid with invalidRelatedTask { id, reason } when a task id is known. Reasons are archived, missing, cross-project, or self; project-bound agent tokens and callers without access to a foreign task see missing.",
      "Use assignee as { kind: \"human\" | \"agent\", id } to assign a project member or an active agent credential; the legacy human-only assigneeUserId string remains accepted and assignee wins when both are present.",
      "Assignment persists the credential identity for agents, along with who assigned it and when; revoked or expired credentials are rejected with assignee-invalid but existing assignments stay readable with an inactive status.",
      "201 responses include taskId and the complete created task covering labels, status, ordering position, epic, assignment, timestamps, attachments, and relations, so no follow-up read is needed.",
    ],
  },
  {
    tag: "Tasks",
    method: "PATCH",
    path: "/api/projects/{projectId}/tasks/{taskId}",
    title: "Update task",
    description: "Update task metadata, rich text content, labels, and relations.",
    requiredScopes: ["task:write"],
    requestContentType: "application/json",
    notes: [
      "True partial update: only the fields present in the request body change; omitted fields are preserved.",
      "Set deadlineDate to null to clear the deadline.",
      "Send labels as a string array to replace the full label set; an empty array clears all labels. The legacy singular label field remains accepted for compatibility.",
      "Set epicId or assignee to null to clear the epic link or assignment, and relatedTaskIds to an empty array to remove all relations.",
      "Use addRelatedTaskIds and removeRelatedTaskIds to edit specific undirected relation pairs while preserving every other relation. Additions must refer to active tasks in this project; already-linked archived tasks can be retained. Removing an absent pair is a no-op, including for missing or inaccessible target IDs.",
      "Do not combine relatedTaskIds with either additive field (related-tasks-mode-conflict), or put the same ID in both additive arrays (related-tasks-operation-conflict). Invalid arrays or self-relations return related-tasks-invalid. IDs are trimmed and deduplicated; empty additive arrays change no relations.",
      "For an invalid relation target, the 400 response keeps error=related-tasks-invalid and adds invalidRelatedTask { id, reason: archived | missing | cross-project | self }. Project-bound agent tokens and callers without access to a foreign task see missing; human callers can see cross-project only for tasks they can already read.",
      "After a relation edit, GET both task endpoints and check relatedTasks: the relation is bidirectional and unrelated edges must remain present. Repeating an add or remove is safe.",
      "assignee accepts { kind: \"human\" | \"agent\", id } and assigns against project members or active agent credentials. The legacy human-only assigneeUserId string remains accepted; when both are present, assignee wins.",
      "Unknown, non-member, or revoked/expired actors are rejected with assignee-invalid.",
    ],
  },
  {
    tag: "Tasks",
    method: "GET",
    path: "/api/projects/{projectId}/tasks/{taskId}/comments",
    title: "List task comments",
    description: "List the chronological comment thread for one task.",
    requiredScopes: ["task:read"],
    notes: [
      "Agent-authored comments resolve the current name in author.displayName and current labels in author.agentCredentialDescriptiveLabels from a retained public author identity. Name and label edits apply to existing comments; API key removal retains the final public identity.",
    ],
  },
  {
    tag: "Tasks",
    method: "POST",
    path: "/api/projects/{projectId}/tasks/{taskId}/comments",
    title: "Create task comment",
    description: "Append a new plain-text comment to a task discussion thread.",
    requiredScopes: ["task:write"],
    requestContentType: "application/json",
    notes: [
      "Task comments preserve line breaks and can subsequently be edited via PATCH.",
      "Prefer reactions to existing comments for acknowledgments, agreement, thanks, or confirmation whenever they convey the full message, keeping comment counts low. Use text for new information, questions, blockers, decisions, or required pickup/completion evidence. Read reactions first: POST toggles the same emoji off or replaces your previous emoji.",
      "A comment may include up to 10 previously uploaded file attachment ids (PDF, images, audio, video, text, Markdown, CSV, JSON, ZIP, or Office documents); content may be empty when at least one file is attached.",
      "Agent-authored comments display the current author name and descriptive labels across all linked comments. No agent suffix is appended; author.kind identifies agent authors. Rotation, revocation and key deletion retain the public identity. Previously orphaned comments use saved attribution.",
      "A bare `@username` resolves when that account username is unique in the project, even if the account has no discriminator. For tagged accounts you can use the full `@username#1234` or submit mentionSelections with the visible username.",
      "Check notifiedUserIds in the 201 response for the intended human user ID to confirm an in-app notification. Email delivery and recipient reads are separate.",
      "Tag project agents by inserting the exact `@{Credential Label}` token in content and listing the credentialId in agentMentionSelections; mismatched, revoked, expired, or out-of-project selections fail the whole request with task-comment-agent-mention-invalid.",
    ],
  },
  {
    tag: "Tasks",
    method: "PATCH",
    path: "/api/projects/{projectId}/tasks/{taskId}/comments/{commentId}",
    title: "Edit task comment",
    description: "Update the content and agent mentions of an existing comment authored by the caller.",
    requiredScopes: ["task:write"],
    requestContentType: "application/json",
    notes: [
      "Only the original author can edit the comment; for agent comments, the active credential ID must match.",
      "Supports updating plain-text content (up to 4000 characters) and agent mentions.",
      "Preserves attachments, reactions, author identity, and creation timestamp while setting updatedAt.",
      "PATCH replaces agentMentionSelections: omission clears them. Before an unrelated edit, revalidate every read agentMentions entry against actor discovery; read labels are stored snapshots. Only active credentials with unchanged labels can be copied as { credentialId } selections while retaining their existing visible tokens. Human mention notifications are not emitted on edit.",
      "Reselect renamed agents and update visible @{Credential Label} tokens to their current labels. Revoked, expired, or stale-label selections return 400 task-comment-agent-mention-invalid. Refresh actor discovery and require explicit reselection or removal before retrying; pause if any selection cannot be revalidated. Never silently filter invalid IDs and retry: a successful PATCH removes omitted stored mentions. A bounded search response alone does not prove an unreturned credential is inactive.",
    ],
  },
  {
    tag: "Tasks",
    method: "POST",
    path: "/api/projects/{projectId}/tasks/reorder",
    title: "Reorder tasks",
    description: "Persist task ordering across board columns and status lanes. Moving tasks into Done requires the owner to enable the calling credential’s Allow moves to Done capability; otherwise the entire reorder returns 403 agent-done-move-disabled.",
    requiredScopes: ["task:write"],
    requestContentType: "application/json",
    notes: [
      `Use this route to move a task between ${TASK_STATUSES.join(", ")}.`,
      "For a single task, prefer POST /api/projects/{projectId}/tasks/{taskId}/status instead of rewriting the whole board.",
    ],
  },
  {
    tag: "Tasks", method: "GET", path: "/api/projects/{projectId}/tasks/{taskId}/comments/{commentId}/reactions",
    title: "List comment reactions", description: "Reactions belong to a human or a specific credential; credentials sharing an owner have separate state.",
    requiredScopes: ["task:read"],
    notes: ["POST toggles the same emoji off or replaces this actor's previous emoji. DELETE affects only this actor's reaction. Each response groups counts and sets reacted for the caller; actor carries durable provenance and user is null for agents. Deleted credentials retain kind and displayName with a null actor id. Invalid emoji returns 400, insufficient access 403, and missing or mismatched project/task/comment/reaction parents 404 without mutation."],
  },
  {
    tag: "Tasks", method: "POST", path: "/api/projects/{projectId}/tasks/{taskId}/comments/{commentId}/reactions",
    title: "Toggle comment reaction", description: "Reactions belong to a human or a specific credential; credentials sharing an owner have separate state.",
    requiredScopes: ["task:write"],
    notes: ["POST toggles the same emoji off or replaces this actor's previous emoji. DELETE affects only this actor's reaction. Each response groups counts and sets reacted for the caller; actor carries durable provenance and user is null for agents. Deleted credentials retain kind and displayName with a null actor id. Invalid emoji returns 400, insufficient access 403, and missing or mismatched project/task/comment/reaction parents 404 without mutation."],
  },
  {
    tag: "Tasks", method: "DELETE", path: "/api/projects/{projectId}/tasks/{taskId}/comments/{commentId}/reactions/{reactionId}",
    title: "Remove own comment reaction", description: "Reactions belong to a human or a specific credential; credentials sharing an owner have separate state.",
    requiredScopes: ["task:write"],
    notes: ["POST toggles the same emoji off or replaces this actor's previous emoji. DELETE affects only this actor's reaction. Each response groups counts and sets reacted for the caller; actor carries durable provenance and user is null for agents. Deleted credentials retain kind and displayName with a null actor id. Invalid emoji returns 400, insufficient access 403, and missing or mismatched project/task/comment/reaction parents 404 without mutation."],
  },
  {
    tag: "Tasks",
    method: "POST",
    path: "/api/projects/{projectId}/tasks/{taskId}/status",
    title: "Transition task status",
    description: "Move one task to another status column without rewriting the whole board. Moving into Done is disabled for agents by default; the owner can enable it for this credential in Sharing > Agent access. A denied move returns 403 agent-done-move-disabled without changing tasks.",
    requiredScopes: ["task:write"],
    requestContentType: "application/json",
    notes: [
      `status accepts ${TASK_STATUSES.join(", ")}.`,
      "position is a 0-based index inside the destination column. Omit it to append at the end of the destination column, or to keep the current position when the status is unchanged.",
      "An explicit position is clamped to the column bounds; existing tasks at or after the requested position shift to make room.",
      "Moving into Done sets completedAt; moving within Done preserves the existing completedAt; moving out of Done clears it.",
      "Moving a task clears its archivedAt.",
      "Requests that would not change the task return the current task without writing.",
    ],
  },
  {
    tag: "Tasks",
    method: "POST",
    path: "/api/projects/{projectId}/tasks/bulk",
    title: "Bulk task operations",
    description: "Run bounded create, update, and status operations on tasks in one request.",
    requiredScopes: ["task:write"],
    requestContentType: "application/json",
    notes: [
      `Each request accepts at most ${MAX_BULK_TASK_OPERATIONS} operations.`,
      "Operations run sequentially and each one is validated and authorized independently. Failures are reported per operation and do not roll back earlier operations.",
      "Failed create/update relation operations include invalidRelatedTask { id, reason } in their result when a target id is known, as on the single-task routes.",
      "Supported operation types are create, update (partial PATCH semantics), and status. Bulk v1 does not include delete.",
      "Create operations are not idempotent; update and status operations are.",
    ],
  },
  {
    tag: "Tasks",
    method: "POST",
    path: "/api/projects/{projectId}/tasks/{taskId}/archive",
    title: "Archive task",
    description: "Archive a completed task.",
    requiredScopes: ["task:write"],
    notes: [
      `Move the task to ${AGENT_TASK_STATUS_DONE} with reorder first.`,
      `Only tasks in the ${AGENT_TASK_STATUS_DONE} column can be archived.`,
    ],
  },
  {
    tag: "Tasks",
    method: "DELETE",
    path: "/api/projects/{projectId}/tasks/{taskId}/archive",
    title: "Unarchive task",
    description: "Restore an archived completed task.",
    requiredScopes: ["task:write"],
    notes: ["Only tasks in the Done column can be unarchived."],
  },
  {
    tag: "Tasks",
    method: "DELETE",
    path: "/api/projects/{projectId}/tasks/{taskId}",
    title: "Delete task",
    description: "Delete a task from the project.",
    requiredScopes: ["task:delete"],
    notes: [
      "Delete scope does not imply read or write.",
      "Owner-level project role is still required at runtime.",
    ],
  },
  {
    tag: "Tasks", method: "POST", path: "/api/projects/{projectId}/tasks/{taskId}/attachments",
    title: "Upload a task file with multipart form data",
    description: "Bearer-authenticated file or link attachment using local or R2 storage.",
    requiredScopes: ["task:write"], requestContentType: "multipart/form-data",
    notes: ["Create the task with JSON first, then upload here. Agent multipart task creation still rejects attachmentFiles. Files are limited to 4 MiB; use R2 direct upload for up to 25 MiB. Local storage does not issue signed upload targets. Set kind=file and provide file; isCommentDraft=true keeps the file private to this exact actor until comment binding. Human form uploads remain supported. Invalid MIME, empty or oversized files return 400; missing write scope returns 403; no human session fallback is used."],
  },
  {
    tag: "Tasks",
    method: "POST",
    path: "/api/projects/{projectId}/tasks/{taskId}/attachments/upload-url",
    title: "Create task attachment upload target",
    description: "Create a signed upload target for a task file attachment.",
    requiredScopes: ["task:write"],
    requestContentType: "application/json",
    notes: [
      `Binary uploads are limited to ${AGENT_ATTACHMENT_MAX_FILE_SIZE_LABEL} per file.`,
      "After uploading bytes to storage, finalize the upload on the direct route.",
    ],
  },
  {
    tag: "Tasks",
    method: "POST",
    path: "/api/projects/{projectId}/tasks/{taskId}/attachments/direct",
    title: "Finalize task attachment upload",
    description: "Attach a previously uploaded file to the task.",
    notes: ["Set isCommentDraft=true for an unposted comment file. Drafts stay out of task reads, search, and activity until comment creation binds them; only the same human or credential can download or bind them before posting. Credentials sharing a human owner remain distinct. Human project owners may remove drafts for moderation, but cannot read or bind another actor's draft."],
    requiredScopes: ["task:write"],
    requestContentType: "application/json",
  },
  {
    tag: "Tasks",
    method: "POST",
    path: "/api/projects/{projectId}/tasks/{taskId}/attachments/direct/cleanup",
    title: "Cleanup unfinished task upload",
    description: "Delete an uploaded file when the direct-upload flow is abandoned before finalize.",
    requiredScopes: ["task:write"],
    requestContentType: "application/json",
  },
  {
    tag: "Tasks",
    method: "DELETE",
    path: "/api/projects/{projectId}/tasks/{taskId}/attachments/{attachmentId}",
    title: "Delete task attachment",
    description: "Remove an existing task attachment.",
    requiredScopes: ["task:write"],
  },
  {
    tag: "Tasks",
    method: "GET",
    path: "/api/projects/{projectId}/tasks/{taskId}/attachments/{attachmentId}/download",
    title: "Download task attachment",
    description: "Download a file attachment or follow a temporary signed redirect.",
    requiredScopes: ["task:read"],
    notes: ["Use the downloadUrl returned in task attachment metadata."],
  },
  {
    tag: "Context",
    method: "GET",
    path: "/api/projects/{projectId}/context-cards",
    title: "List context cards",
    description: "List project context cards.",
    requiredScopes: ["context:read"],
  },
  {
    tag: "Context",
    method: "POST",
    path: "/api/projects/{projectId}/context-cards",
    title: "Create context card",
    description: "Create a context card with rich content and links.",
    requiredScopes: ["context:write"],
    requestContentType: "application/json",
    notes: [
      "Canonical agent format is application/json; multipart/form-data remains supported for browser-oriented flows.",
      "Use attachmentLinks as an array of { name, url } objects.",
      "Use the direct-upload attachment routes for binary files and images.",
      `Color must be one of: ${CONTEXT_CARD_COLORS.join(", ")}.`,
    ],
  },
  {
    tag: "Context",
    method: "GET",
    path: "/api/projects/{projectId}/context-cards/{cardId}",
    title: "Read context card",
    description: "Read one context card and its content revision ETag.",
    requiredScopes: ["context:read"],
  },
  {
    tag: "Context",
    method: "PATCH",
    path: "/api/projects/{projectId}/context-cards/{cardId}",
    title: "Update context card",
    description: "Update an existing context card.",
    requiredScopes: ["context:write"],
    requestContentType: "application/json",
    notes: [`Color must be one of: ${CONTEXT_CARD_COLORS.join(", ")}.`],
  },
  {
    tag: "Context",
    method: "DELETE",
    path: "/api/projects/{projectId}/context-cards/{cardId}",
    title: "Delete context card",
    description: "Delete a context card from the project.",
    requiredScopes: ["context:delete"],
    notes: [
      "Delete scope does not imply read or write.",
      "Owner-level project role is still required at runtime.",
    ],
  },
  {
    tag: "Context",
    method: "POST",
    path: "/api/projects/{projectId}/context-cards/{cardId}/attachments/upload-url",
    title: "Create context attachment upload target",
    description: "Create a signed upload target for a context-card file attachment.",
    requiredScopes: ["context:write"],
    requestContentType: "application/json",
    notes: [
      "Requires signed direct uploads. Uploaders are attributed to their agent credential, not its human owner.",
      `Binary uploads are limited to ${AGENT_ATTACHMENT_MAX_FILE_SIZE_LABEL} per file.`,
      "After uploading bytes to storage, finalize the upload on the direct route.",
    ],
  },
  {
    tag: "Context",
    method: "POST",
    path: "/api/projects/{projectId}/context-cards/{cardId}/attachments/direct",
    title: "Finalize context attachment upload",
    description: "Attach a previously uploaded file to the context card.",
    requiredScopes: ["context:write"],
    requestContentType: "application/json",
  },
  {
    tag: "Context",
    method: "POST",
    path: "/api/projects/{projectId}/context-cards/{cardId}/attachments/direct/cleanup",
    title: "Cleanup unfinished context upload",
    description:
      "Delete an uploaded file when the context direct-upload flow is abandoned before finalize.",
    requiredScopes: ["context:write"],
    requestContentType: "application/json",
  },
  {
    tag: "Context",
    method: "DELETE",
    path: "/api/projects/{projectId}/context-cards/{cardId}/attachments/{attachmentId}",
    title: "Delete context attachment",
    description: "Remove an existing context-card attachment.",
    requiredScopes: ["context:write"],
  },
  {
    tag: "Context",
    method: "GET",
    path: "/api/projects/{projectId}/context-cards/{cardId}/attachments/{attachmentId}/download",
    title: "Download context attachment",
    description: "Download a file attachment or follow a temporary signed redirect.",
    requiredScopes: ["context:read"],
    notes: ["Use the downloadUrl returned in context-card attachment metadata."],
  },
  {
    tag: "Attention",
    method: "GET",
    path: "/api/projects/{projectId}/agent-attention/mentions",
    title: "List your agent mention events",
    description:
      "List task-comment mentions of the calling agent credential, newest first by default.",
    requiredScopes: ["attention:read"],
    notes: [
      "Only the calling credential's own mentions are ever returned; no credential parameter is accepted.",
      "Each item id (mention:<rowId>) is stable for dedup across pages and repeated since windows.",
      `Filters: artifactType=task_comment (only), since/until on occurrence time, limit 1-${AGENT_ATTENTION_MAX_LIMIT} (default ${AGENT_ATTENTION_DEFAULT_LIMIT}), order asc|desc, and an opaque cursor.`,
      "Cursors must be re-submitted with the same order value; invalid or mismatched cursors return agent-attention-invalid-cursor.",
      "Mentions always carry occurredAt; currentState mirrors the source task's live status and archivedAt.",
      "Following a source reference is a separate read: task and task-comment routes require task:read, so an attention:read-only credential gets 403 on them.",
      "Invalid filter values return agent-attention-invalid-filter.",
    ],
  },
  {
    tag: "Attention",
    method: "GET",
    path: "/api/projects/{projectId}/agent-attention/assignments",
    title: "List your agent assignments",
    description:
      "List tasks and meeting to-dos assigned to the calling agent credential, newest first by default.",
    requiredScopes: ["attention:read"],
    notes: [
      "Only the calling credential's own assignments are ever returned; no credential parameter is accepted.",
      "Stable item ids: assignment:task:<taskId> and assignment:meeting_todo:<actionId>.",
      "state=active|completed filters by artifact completion (Done task / completed to-do); invalid values are rejected.",
      "occurredAt is the assignment time; assignments stored before provenance tracking report null and sort as oldest.",
      "Following a source reference is a separate read: task routes require task:read and meeting-note routes require meeting:read, so an attention:read-only credential gets 403 on them.",
      `Filters: artifactType=task|meeting_todo, since/until, limit 1-${AGENT_ATTENTION_MAX_LIMIT} (default ${AGENT_ATTENTION_DEFAULT_LIMIT}), order asc|desc, and an opaque cursor.`,
      "Invalid filter values return agent-attention-invalid-filter; invalid or mismatched cursors return agent-attention-invalid-cursor.",
    ],
  },
  {
    tag: "Auth",
    method: "POST",
    path: "/api/projects/{projectId}/agent-identities/delegate",
    title: "Delegate a short-lived worker identity",
    description:
      "Mint a short-lived, scope-capped worker identity and pre-authorized CLI device grant from an owner-enabled orchestrator identity.",
    requiredScopes: ["project:read"],
    notes: [
      "Requires a live runtime-session bearer (not a legacy API-key bearer) from an active non-delegated runtime identity with owner-enabled canDelegateIdentities (max depth 1).",
      "scopes is required and must be a strict subset of the orchestrator's live grants; Done permission requires orchestrator Done permission + task:write, and TTL is capped at 24h (default 8h).",
      "The client generates a 256-bit installation secret locally and sends only its SHA-256 hex digest (installSecretHash); revoking, expiring, or disabling the parent orchestrator immediately invalidates delegated workers.",
    ],
  },
] as const;

export const AGENT_LIMITATIONS: readonly string[] = [
  "Use application/json for agent write requests unless you are intentionally following a browser-oriented multipart flow.",
  "Task files use R2 direct uploads or the bearer multipart attachment route for local storage. Context files still require R2 direct upload. Non-file writes normally use JSON.",
  "attachmentLinks must be arrays of { name, url } objects. Plain string URL arrays are not the canonical v1 format.",
  "Epic status and progress are automatic. Agents should not try to set them directly.",
  "Roadmap delete scope is separate from roadmap read/write. Grant it only when the agent should remove phases or events.",
  "Attention reads always resolve to the calling credential. There is no parameter for reading another agent credential's mentions or assignments.",
  "Change one task's status through POST /api/projects/{projectId}/tasks/{taskId}/status. Use POST /api/projects/{projectId}/tasks/reorder only for full-board ordering, and PATCH /api/projects/{projectId}/tasks/{taskId} never changes status.",
  `Bulk task operations are capped at ${MAX_BULK_TASK_OPERATIONS} per request. Failures are reported per operation and do not roll back earlier operations. Bulk v1 does not include delete.`,
  "Task search responses are capped for agent credentials (50 task ids by default, 200 with an explicit limit). When truncated=true, refine q instead of expecting pagination; totalMatches reports the full match count.",
  "Rich HTML is sanitized. Inline <img> content should not be treated as a supported image-delivery path; use attachments instead.",
  "Preview deployments may still be protected by Vercel. If a preview returns Vercel's auth wall, make the preview reachable or use an approved bypass before testing the agent flow.",
];

function normalizeOrigin(value: string | null | undefined): string {
  if (!value) {
    return AGENT_BASE_URL_PLACEHOLDER;
  }

  try {
    return new URL(value).origin;
  } catch {
    return AGENT_BASE_URL_PLACEHOLDER;
  }
}

export function buildAgentAbsoluteUrl(
  appOrigin: string | null | undefined,
  path: string
): string {
  return new URL(path, normalizeOrigin(appOrigin)).toString();
}

export function buildAgentDocumentationUrls(appOrigin?: string | null) {
  return {
    docsUrl: buildAgentAbsoluteUrl(appOrigin, AGENT_DOCS_PATH),
    openApiUrl: buildAgentAbsoluteUrl(appOrigin, AGENT_OPENAPI_PATH),
  };
}

export function buildAgentProjectEnvBlock(input: {
  appOrigin?: string | null;
  projectId?: string | null;
  apiKey?: string | null;
}): string {
  const projectId =
    typeof input.projectId === "string" && input.projectId.trim().length > 0
      ? input.projectId.trim()
      : AGENT_PROJECT_ID_PLACEHOLDER;
  const apiKey =
    typeof input.apiKey === "string" && input.apiKey.trim().length > 0
      ? input.apiKey.trim()
      : "<paste-the-one-time-api-key>";
  const baseUrl = normalizeOrigin(input.appOrigin);
  const { docsUrl, openApiUrl } = buildAgentDocumentationUrls(baseUrl);

  return [
    `NEXUSDASH_BASE_URL=${baseUrl}`,
    `NEXUSDASH_PROJECT_ID=${projectId}`,
    `NEXUSDASH_API_KEY=${apiKey}`,
    "NEXUSDASH_AGENT_TOKEN_PATH=/api/auth/agent/token",
    `${AGENT_BEARER_TOKEN_ENV_NAME}=<exchange-at-runtime>`,
    `NEXUSDASH_AGENT_DOCS_URL=${docsUrl}`,
    `NEXUSDASH_AGENT_OPENAPI_URL=${openApiUrl}`,
  ].join("\n");
}

export function buildAgentTokenExchangeExample(appOrigin?: string | null): string {
  const baseUrl = normalizeOrigin(appOrigin);
  return [
    "# Canonical token exchange: send the API key in the Authorization header",
    'curl -X POST "$NEXUSDASH_BASE_URL/api/auth/agent/token" \\',
    '  -H "Authorization: ApiKey $NEXUSDASH_API_KEY"',
    "",
    "# response",
    "{",
    '  "accessToken": "<short-lived-bearer-token>",',
    '  "tokenType": "Bearer",',
    '  "expiresAt": "2026-04-01T08:10:00.000Z",',
    '  "expiresInSeconds": 600,',
    `  "projectId": "${AGENT_PROJECT_ID_PLACEHOLDER}",`,
    '  "scopes": ["project:read", "task:write"]',
    "}",
    "",
    `# Base URL example: ${baseUrl}`,
  ].join("\n");
}

export function buildAgentProjectReadExample(): string {
  return [
    'curl "$NEXUSDASH_BASE_URL/api/projects/$NEXUSDASH_PROJECT_ID" \\',
    `  -H "Authorization: Bearer $${AGENT_BEARER_TOKEN_ENV_NAME}"`,
  ].join("\n");
}

export function buildAgentTaskSearchExample(): string {
  return [
    "# Search before creating to catch duplicate cards (task:read)",
    'curl "$NEXUSDASH_BASE_URL/api/projects/$NEXUSDASH_PROJECT_ID/tasks/search?q=release%20notes&limit=20" \\',
    `  -H "Authorization: Bearer $${AGENT_BEARER_TOKEN_ENV_NAME}"`,
  ].join("\n");
}

export function buildAgentTaskCreateExample(): string {
  return [
    'curl -X POST "$NEXUSDASH_BASE_URL/api/projects/$NEXUSDASH_PROJECT_ID/tasks" \\',
    `  -H "Authorization: Bearer $${AGENT_BEARER_TOKEN_ENV_NAME}" \\`,
    '  -H "Content-Type: application/json" \\',
    "  -d '{\"title\":\"Draft release notes\",\"description\":\"<p>Summarize this week''s changes.</p>\",\"deadlineDate\":\"2026-04-24\",\"epicId\":\"epic_456\",\"assignee\":{\"kind\":\"human\",\"id\":\"user_456\"},\"labels\":[\"release\",\"docs\"],\"attachmentLinks\":[{\"name\":\"Spec\",\"url\":\"https://example.com/spec\"}]}'",
  ].join("\n");
}

export function buildAgentRoadmapCreateExample(): string {
  return [
    '# Create a roadmap phase with roadmap:write',
    'curl -X POST "$NEXUSDASH_BASE_URL/api/projects/$NEXUSDASH_PROJECT_ID/roadmap" \\',
    `  -H "Authorization: Bearer $${AGENT_BEARER_TOKEN_ENV_NAME}" \\`,
    '  -H "Content-Type: application/json" \\',
    '  -d \'{"title":"Public beta","description":"Coordinate beta readiness.","targetDate":"2026-05-15","status":"planned"}\'',
    "",
    '# Create an event inside that phase with roadmap:write',
    'curl -X POST "$NEXUSDASH_BASE_URL/api/projects/$NEXUSDASH_PROJECT_ID/roadmap/phases/$PHASE_ID/events" \\',
    `  -H "Authorization: Bearer $${AGENT_BEARER_TOKEN_ENV_NAME}" \\`,
    '  -H "Content-Type: application/json" \\',
    '  -d \'{"title":"Invite first cohort","description":"Ship invite flow and monitor feedback.","status":"active"}\'',
  ].join("\n");
}

export function buildAgentContextCreateExample(): string {
  return [
    'curl -X POST "$NEXUSDASH_BASE_URL/api/projects/$NEXUSDASH_PROJECT_ID/context-cards" \\',
    `  -H "Authorization: Bearer $${AGENT_BEARER_TOKEN_ENV_NAME}" \\`,
    '  -H "Content-Type: application/json" \\',
    `  -d '{"title":"Operating assumptions","content":"<p>Preview deploys happen from the feature branch.</p>","color":"${CONTEXT_CARD_COLORS[0]}"}'`,
  ].join("\n");
}

export function buildAgentTaskUpdateExample(): string {
  return [
    'curl -X PATCH "$NEXUSDASH_BASE_URL/api/projects/$NEXUSDASH_PROJECT_ID/tasks/$TASK_ID" \\',
    `  -H "Authorization: Bearer $${AGENT_BEARER_TOKEN_ENV_NAME}" \\`,
    '  -H "Content-Type: application/json" \\',
    '  -d \'{"title":"Draft release notes","description":"<p>Add release highlights.</p>","deadlineDate":"2026-04-25","epicId":"epic_456","assignee":{"kind":"agent","id":"credential_456"},"labels":["release","ready"],"relatedTaskIds":["task_456"]}\'',
    "",
    "# Append a link attachment; existing attachments are preserved",
    'curl -X PATCH "$NEXUSDASH_BASE_URL/api/projects/$NEXUSDASH_PROJECT_ID/tasks/$TASK_ID" \\',
    `  -H "Authorization: Bearer $${AGENT_BEARER_TOKEN_ENV_NAME}" \\`,
    '  -H "Content-Type: application/json" \\',
    '  -d \'{"attachmentLinks":[{"name":"NexusDash board","url":"https://nexus-dash.app"}]}\'',
  ].join("\n");
}

export function buildAgentTaskCommentExample(): string {
  return [
    "# Discover IDs and current labels/tags before constructing visible mention tokens",
    'curl "$NEXUSDASH_BASE_URL/api/projects/$NEXUSDASH_PROJECT_ID/actors/search?query=alice" -H "Authorization: Bearer $NEXUSDASH_AGENT_BEARER_TOKEN"',
    "# Replace example IDs/tags below with actor search results",
    'curl -X POST "$NEXUSDASH_BASE_URL/api/projects/$NEXUSDASH_PROJECT_ID/tasks/$TASK_ID/comments" \\',
    `  -H "Authorization: Bearer $${AGENT_BEARER_TOKEN_ENV_NAME}" \\`,
    '  -H "Content-Type: application/json" \\',
    '  -d \'{"content":"<p>Please review @alice#1234 and @{Release bot}.</p>","mentionSelections":[{"userId":"user_123","username":"alice","discriminator":"1234"}],"agentMentionSelections":[{"credentialId":"credential_123"}]}\'',
    "",
    "# For a known, unique project username without a discriminator, use @username in content.",
    "# Check the recipient's ID in notifiedUserIds from the POST response to verify the in-app notification.",
    "",
    "# Read the full task thread; agentMentions contains { credentialId, label }",
    'curl "$NEXUSDASH_BASE_URL/api/projects/$NEXUSDASH_PROJECT_ID/tasks/$TASK_ID/comments" \\',
    `  -H "Authorization: Bearer $${AGENT_BEARER_TOKEN_ENV_NAME}"`,
    "",
    "# Before PATCH, revalidate EVERY stored credentialId and label against actor discovery; read labels are snapshots.",
    'curl "$NEXUSDASH_BASE_URL/api/projects/$NEXUSDASH_PROJECT_ID/actors/search?query=Release%20bot" -H "Authorization: Bearer $NEXUSDASH_AGENT_BEARER_TOKEN"',
    "# Only when every selected credential is active and its label unchanged, preserve the visible @{Label} tokens",
    "# and send agentMentionSelections: agentMentions.map(({ credentialId }) => ({ credentialId })).",
    "# Reselect renamed agents and update their visible tokens to the current labels.",
    "# Revoked/expired credentials or stale tokens cause 400 task-comment-agent-mention-invalid; refresh discovery",
    "# and pause for explicit reselection/removal if any selection cannot be revalidated. Search is bounded:",
    "# absence from one response does not prove inactivity. Never silently filter IDs and retry; omitted mentions are removed.",
    "# Omission clears selections; edits do not notify human mentions.",
    "# The 4000-character limit applies to sanitized visible text, not HTML markup.",
  ].join("\n");
}

function buildTaskReorderPayload(
  columns: ReadonlyArray<{
    status: TaskStatus;
    taskIds: readonly string[];
  }>
): string {
  return JSON.stringify({
    columns: columns.map((column) => ({
      status: column.status,
      taskIds: [...column.taskIds],
    })),
  });
}

export function buildAgentTaskReorderExample(): string {
  const payload = buildTaskReorderPayload([
    { status: AGENT_TASK_STATUS_BACKLOG, taskIds: [] },
    { status: AGENT_TASK_STATUS_IN_PROGRESS, taskIds: ["$TASK_ID"] },
    { status: AGENT_TASK_STATUS_BLOCKED, taskIds: [] },
    { status: AGENT_TASK_STATUS_DONE, taskIds: [] },
  ]);

  return [
    `# Valid statuses: ${TASK_STATUSES.join(", ")}`,
    'curl -X POST "$NEXUSDASH_BASE_URL/api/projects/$NEXUSDASH_PROJECT_ID/tasks/reorder" \\',
    `  -H "Authorization: Bearer $${AGENT_BEARER_TOKEN_ENV_NAME}" \\`,
    '  -H "Content-Type: application/json" \\',
    `  -d '${payload}'`,
  ].join("\n");
}

export function buildAgentTaskArchiveExample(): string {
  const payload = buildTaskReorderPayload([
    { status: AGENT_TASK_STATUS_BACKLOG, taskIds: [] },
    { status: AGENT_TASK_STATUS_IN_PROGRESS, taskIds: [] },
    { status: AGENT_TASK_STATUS_BLOCKED, taskIds: [] },
    { status: AGENT_TASK_STATUS_DONE, taskIds: ["$TASK_ID"] },
  ]);

  return [
    `# Archive only after the task is in ${AGENT_TASK_STATUS_DONE}`,
    `# First move the task into ${AGENT_TASK_STATUS_DONE}`,
    'curl -X POST "$NEXUSDASH_BASE_URL/api/projects/$NEXUSDASH_PROJECT_ID/tasks/reorder" \\',
    `  -H "Authorization: Bearer $${AGENT_BEARER_TOKEN_ENV_NAME}" \\`,
    '  -H "Content-Type: application/json" \\',
    `  -d '${payload}'`,
    "",
    "# Then archive it",
    'curl -X POST "$NEXUSDASH_BASE_URL/api/projects/$NEXUSDASH_PROJECT_ID/tasks/$TASK_ID/archive" \\',
    `  -H "Authorization: Bearer $${AGENT_BEARER_TOKEN_ENV_NAME}"`,
  ].join("\n");
}

export function buildAgentContextUpdateExample(): string {
  return [
    'curl -X PATCH "$NEXUSDASH_BASE_URL/api/projects/$NEXUSDASH_PROJECT_ID/context-cards/$CARD_ID" \\',
    `  -H "Authorization: Bearer $${AGENT_BEARER_TOKEN_ENV_NAME}" \\`,
    '  -H "Content-Type: application/json" \\',
    `  -d '{"title":"Operating assumptions","content":"<p>Release previews deploy from the feature branch.</p>","color":"${CONTEXT_CARD_COLORS[1]}"}'`,
  ].join("\n");
}

export function buildAgentAttachmentUploadExample(): string {
  return [
    "# R2 storage: request a signed upload target (up to 25 MiB)",
    'curl -X POST "$NEXUSDASH_BASE_URL/api/projects/$NEXUSDASH_PROJECT_ID/tasks/$TASK_ID/attachments/upload-url" \\',
    `  -H "Authorization: Bearer $${AGENT_BEARER_TOKEN_ENV_NAME}" \\`,
    '  -H "Content-Type: application/json" \\',
    '  -d \'{"name":"architecture.png","mimeType":"image/png","sizeBytes":204800}\'',
    "",
    "# 2. Upload the raw bytes to the returned uploadUrl using the returned headers",
    'curl -X PUT "$UPLOAD_URL" \\',
    '  -H "Content-Type: image/png" \\',
    '  --data-binary "@./architecture.png"',
    "",
    "# 3. Finalize the upload inside NexusDash",
    'curl -X POST "$NEXUSDASH_BASE_URL/api/projects/$NEXUSDASH_PROJECT_ID/tasks/$TASK_ID/attachments/direct" \\',
    `  -H "Authorization: Bearer $${AGENT_BEARER_TOKEN_ENV_NAME}" \\`,
    '  -H "Content-Type: application/json" \\',
    '  -d \'{"storageKey":"<upload.storageKey>","name":"architecture.png","mimeType":"image/png","sizeBytes":204800}\'',
    "",
    "# Local storage alternative: create a task with JSON first, then upload (4 MiB)",
    'curl -X POST "$NEXUSDASH_BASE_URL/api/projects/$NEXUSDASH_PROJECT_ID/tasks/$TASK_ID/attachments" --header "Authorization: Bearer $NEXUSDASH_AGENT_BEARER_TOKEN" --form "kind=file" --form "file=@./notes.txt;type=text/plain"',
    "# Add --form isCommentDraft=true for a comment draft, then POST its attachmentIds to /comments.",
    "# Agent multipart task creation with attachmentFiles remains unsupported.",
  ].join("\n");
}

export function buildAgentContextAttachmentUploadExample(): string {
  return [
    "# 1. Request a signed upload target",
    'curl -X POST "$NEXUSDASH_BASE_URL/api/projects/$NEXUSDASH_PROJECT_ID/context-cards/$CARD_ID/attachments/upload-url" \\',
    `  -H "Authorization: Bearer $${AGENT_BEARER_TOKEN_ENV_NAME}" \\`,
    '  -H "Content-Type: application/json" \\',
    '  -d \'{"name":"reference-diagram.png","mimeType":"image/png","sizeBytes":204800}\'',
    "",
    "# 2. Upload the raw bytes to the returned uploadUrl using the returned headers",
    'curl -X PUT "$UPLOAD_URL" \\',
    '  -H "Content-Type: image/png" \\',
    '  --data-binary "@./reference-diagram.png"',
    "",
    "# 3. Finalize the upload inside NexusDash",
    'curl -X POST "$NEXUSDASH_BASE_URL/api/projects/$NEXUSDASH_PROJECT_ID/context-cards/$CARD_ID/attachments/direct" \\',
    `  -H "Authorization: Bearer $${AGENT_BEARER_TOKEN_ENV_NAME}" \\`,
    '  -H "Content-Type: application/json" \\',
    '  -d \'{"storageKey":"<upload.storageKey>","name":"reference-diagram.png","mimeType":"image/png","sizeBytes":204800}\'',
  ].join("\n");
}

export function buildAgentSmokeTestExample(): string {
  const moveToDonePayload = buildTaskReorderPayload([
    { status: AGENT_TASK_STATUS_BACKLOG, taskIds: [] },
    { status: AGENT_TASK_STATUS_IN_PROGRESS, taskIds: [] },
    { status: AGENT_TASK_STATUS_BLOCKED, taskIds: [] },
    { status: AGENT_TASK_STATUS_DONE, taskIds: ["$TASK_ID"] },
  ]);

  return [
    "# Exchange the API key",
    'curl -X POST "$NEXUSDASH_BASE_URL/api/auth/agent/token" \\',
    '  -H "Authorization: ApiKey $NEXUSDASH_API_KEY"',
    "",
    "# Read the project",
    'curl "$NEXUSDASH_BASE_URL/api/projects/$NEXUSDASH_PROJECT_ID" \\',
    `  -H "Authorization: Bearer $${AGENT_BEARER_TOKEN_ENV_NAME}"`,
    "",
    "# Create a task",
    'curl -X POST "$NEXUSDASH_BASE_URL/api/projects/$NEXUSDASH_PROJECT_ID/tasks" \\',
    `  -H "Authorization: Bearer $${AGENT_BEARER_TOKEN_ENV_NAME}" \\`,
    '  -H "Content-Type: application/json" \\',
    '  -d \'{"title":"External smoke task","description":"<p>Created by smoke test.</p>","deadlineDate":"2026-04-24"}\'',
    "",
    "# Update the task",
    'curl -X PATCH "$NEXUSDASH_BASE_URL/api/projects/$NEXUSDASH_PROJECT_ID/tasks/$TASK_ID" \\',
    `  -H "Authorization: Bearer $${AGENT_BEARER_TOKEN_ENV_NAME}" \\`,
    '  -H "Content-Type: application/json" \\',
    '  -d \'{"title":"External smoke task","description":"<p>Updated by smoke test.</p>","deadlineDate":"2026-04-25","labels":["smoke"]}\'',
    "",
    "# Request a signed upload target for a binary attachment",
    'curl -X POST "$NEXUSDASH_BASE_URL/api/projects/$NEXUSDASH_PROJECT_ID/tasks/$TASK_ID/attachments/upload-url" \\',
    `  -H "Authorization: Bearer $${AGENT_BEARER_TOKEN_ENV_NAME}" \\`,
    '  -H "Content-Type: application/json" \\',
    '  -d \'{"name":"smoke-image.png","mimeType":"image/png","sizeBytes":204800}\'',
    "",
    "# Upload the file bytes to the returned uploadUrl",
    'curl -X PUT "$UPLOAD_URL" \\',
    '  -H "Content-Type: image/png" \\',
    '  --data-binary "@./smoke-image.png"',
    "",
    "# Finalize the uploaded attachment",
    'curl -X POST "$NEXUSDASH_BASE_URL/api/projects/$NEXUSDASH_PROJECT_ID/tasks/$TASK_ID/attachments/direct" \\',
    `  -H "Authorization: Bearer $${AGENT_BEARER_TOKEN_ENV_NAME}" \\`,
    '  -H "Content-Type: application/json" \\',
    '  -d \'{"storageKey":"<upload.storageKey>","name":"smoke-image.png","mimeType":"image/png","sizeBytes":204800}\'',
    "",
    `# Move the task to ${AGENT_TASK_STATUS_DONE} before archiving it`,
    'curl -X POST "$NEXUSDASH_BASE_URL/api/projects/$NEXUSDASH_PROJECT_ID/tasks/reorder" \\',
    `  -H "Authorization: Bearer $${AGENT_BEARER_TOKEN_ENV_NAME}" \\`,
    '  -H "Content-Type: application/json" \\',
    `  -d '${moveToDonePayload}'`,
    "",
    "# Archive the completed task",
    'curl -X POST "$NEXUSDASH_BASE_URL/api/projects/$NEXUSDASH_PROJECT_ID/tasks/$TASK_ID/archive" \\',
    `  -H "Authorization: Bearer $${AGENT_BEARER_TOKEN_ENV_NAME}"`,
    "",
    "# Read tasks again and capture the attachment downloadUrl for the uploaded file",
    'curl "$NEXUSDASH_BASE_URL/api/projects/$NEXUSDASH_PROJECT_ID/tasks" \\',
    `  -H "Authorization: Bearer $${AGENT_BEARER_TOKEN_ENV_NAME}"`,
    "",
    "# Verify the uploaded file downloads successfully",
    'curl -L "$NEXUSDASH_BASE_URL$DOWNLOAD_URL" \\',
    `  -H "Authorization: Bearer $${AGENT_BEARER_TOKEN_ENV_NAME}" \\`,
    '  --output "./downloaded-smoke-image.png"',
    "",
    "# The completed task stays archived. Use the recommended read + write",
    "# credential preset (no delete scope) for non-destructive missions;",
    "# deleting tasks requires the separate task:delete scope and the owner role.",
  ].join("\n");
}

export function buildAgentAttentionExample(): string {
  return [
    "# Exchange the API key for a bearer token (reuse it for every call below)",
    'curl -X POST "$NEXUSDASH_BASE_URL/api/auth/agent/token" \\',
    '  -H "Authorization: ApiKey $NEXUSDASH_API_KEY"',
    "",
    "# 1. Baseline: list your own mention events, oldest first",
    'curl "$NEXUSDASH_BASE_URL/api/projects/$NEXUSDASH_PROJECT_ID/agent-attention/mentions?order=asc&limit=100" \\',
    `  -H "Authorization: Bearer $${AGENT_BEARER_TOKEN_ENV_NAME}"`,
    "",
    "# 2. Poll incrementally: pass the newest occurredAt you have already seen",
    "#    as since=..., keep order=asc, and keep paging with nextCursor until",
    "#    it is null. Replay a cursor with the order it was issued for -",
    "#    changing order answers agent-attention-invalid-cursor.",
    'curl "$NEXUSDASH_BASE_URL/api/projects/$NEXUSDASH_PROJECT_ID/agent-attention/mentions?since=$LAST_SEEN_OCCURRED_AT&order=asc&limit=100" \\',
    `  -H "Authorization: Bearer $${AGENT_BEARER_TOKEN_ENV_NAME}"`,
    'curl "$NEXUSDASH_BASE_URL/api/projects/$NEXUSDASH_PROJECT_ID/agent-attention/mentions?since=$LAST_SEEN_OCCURRED_AT&order=asc&limit=100&cursor=$NEXT_CURSOR" \\',
    `  -H "Authorization: Bearer $${AGENT_BEARER_TOKEN_ENV_NAME}"`,
    "",
    "# 3. Deduplicate by item id across pages and overlapping since windows",
    "#    (mention:<rowId>, assignment:task:<taskId>, assignment:meeting_todo:<id>).",
    "",
    "# 4. Read your current assignments, optionally only the active ones",
    'curl "$NEXUSDASH_BASE_URL/api/projects/$NEXUSDASH_PROJECT_ID/agent-attention/assignments?state=active&order=asc" \\',
    `  -H "Authorization: Bearer $${AGENT_BEARER_TOKEN_ENV_NAME}"`,
    "",
    "# 5. Follow the source reference before acting on an item. These source",
    "#    reads need task:read or meeting:read on top of attention:read; an attention-only",
    "#    credential gets 403 and should work from the item summary instead:",
    "#    - artifact.type=task_comment -> GET .../tasks/$ARTIFACT_TASK_ID/comments",
    "#    - artifact.type=task         -> GET .../tasks/$ARTIFACT_TASK_ID",
    "#    - artifact.type=meeting_todo -> GET .../meeting-notes and match $ARTIFACT_ID",
    "#    Check currentState first (status, archivedAt, assignmentState): an old",
    "#    mention can point at an archived task, and a completed assignment",
    "#    no longer needs work.",
    "",
    "# 6. On 401, exchange the API key again and retry once. If the exchange",
    "#    itself fails, the credential was revoked, expired, or rotated away:",
    "#    stop polling and ask the project owner for a new key.",
  ].join("\n");
}

function buildEndpointDescription(endpoint: AgentApiEndpointDefinition): string {
  if (!endpoint.notes || endpoint.notes.length === 0) {
    return endpoint.description;
  }

  return `${endpoint.description}\n\n${endpoint.notes.map((note) => `- ${note}`).join("\n")}`;
}

function buildSecurityScopesDescription(scopes: readonly AgentScope[], match: "all" | "any" = "all"): string {
  if (scopes.length === 0) {
    return "No route-specific scope is required before token issuance.";
  }

  return match === "any" ? `Any one scope is sufficient: ${scopes.join(" OR ")}.` : `Required scopes: ${scopes.join(", ")}.`;
}

function getAgentEndpointDefinition(
  method: AgentHttpMethod,
  path: string
): AgentApiEndpointDefinition {
  const endpoint = AGENT_API_ENDPOINTS.find(
    (candidate) => candidate.method === method && candidate.path === path
  );
  if (!endpoint) {
    throw new Error(`Missing agent endpoint definition for ${method} ${path}`);
  }

  return endpoint;
}

function buildOperationMetadata(method: AgentHttpMethod, path: string) {
  const endpoint = getAgentEndpointDefinition(method, path);

  return {
    "x-required-scopes": endpoint.requiredScopes,
    "x-scope-match": endpoint.scopeMatch ?? "all",
    tags: [endpoint.tag],
    summary: endpoint.title,
    description: `${buildEndpointDescription(endpoint)}\n\n${buildSecurityScopesDescription(
      endpoint.requiredScopes, endpoint.scopeMatch
    )}`,
  } as const;
}

function buildCommonErrorResponses() {
  return {
    400: {
      description: "Bad request",
      content: {
        "application/json": {
          schema: {
            $ref: "#/components/schemas/ErrorResponse",
          },
        },
      },
    },
    401: {
      description: "Unauthorized",
      content: {
        "application/json": {
          schema: {
            $ref: "#/components/schemas/ErrorResponse",
          },
        },
      },
    },
    403: {
      description: "Forbidden",
      content: {
        "application/json": {
          schema: {
            $ref: "#/components/schemas/ErrorResponse",
          },
        },
      },
    },
    404: {
      description: "Not found",
      content: {
        "application/json": {
          schema: {
            $ref: "#/components/schemas/ErrorResponse",
          },
        },
      },
    },
    500: {
      description: "Internal server error",
      content: {
        "application/json": {
          schema: {
            $ref: "#/components/schemas/ErrorResponse",
          },
        },
      },
    },
  };
}

export function buildAgentOpenApiDocument(appOrigin?: string | null) {
  const serverUrl = normalizeOrigin(appOrigin);
  const commonErrorResponses = buildCommonErrorResponses();
  const meetingBody = {
    type: "object",
    properties: {
      title: { type: "string" },
      scheduledAt: { type: ["string", "null"], format: "date-time" },
      visibility: { type: "string", enum: ["team"], description: "Agents can only access team notes; omitted visibility defaults to team on creation." },
      inputNotes: { type: "string" }, outputNotes: { type: "string" }, decisions: { type: "string" },
      labels: { type: "array", items: { type: "string" } },
      status: { type: ["string", "null"] },
      participants: { type: "array", items: { oneOf: [{ type: "string" }, { type: "object", properties: { userId: { type: ["string", "null"] }, displayName: { type: "string" } } }] } },
      actions: { type: "array", items: { type: "object", required: ["content"], properties: {
        id: { type: ["string", "null"] }, content: { type: "string" },
        completedAt: { type: ["string", "null"], format: "date-time" },
        assignee: { type: ["object", "null"], properties: { kind: { type: "string", enum: ["human", "agent"] }, id: { type: "string" } } },
      } } },
    },
  };
  const meetingResponse = { description: "Team meeting note returned", content: { "application/json": { schema: {
    type: "object", required: ["note"], properties: { note: { type: "object", additionalProperties: true, required: ["id", "projectId", "title", "visibility"], properties: {
      ...meetingBody.properties, id: { type: "string" }, projectId: { type: "string" },
    } } },
  } } } };

  const contentEtagHeaders = {
    ETag: { description: "Strong entity/content revision validator for conditional PATCH.", schema: { type: "string" } },
  };
  const editConflictResponse = {
    description: "Stale content precondition; no mutation applied. The authorized latest entity is returned for reconciliation.",
    headers: contentEtagHeaders,
    content: { "application/json": { schema: { type: "object", required: ["error", "contentRevision", "current"], properties: {
      error: { type: "string", const: "edit-conflict" },
      contentRevision: { type: "integer", minimum: 0 },
      current: { type: "object", additionalProperties: true },
    } } } },
  };

  return {
    openapi: "3.1.0",
    info: {
      title: "NexusDash Agent API",
      version: AGENT_API_VERSION,
      summary: "Stable project-scoped API surface for external agents.",
      description:
        "This contract documents the stable v1 routes intended for non-human agent callers. All routes remain project-scoped and require either an exchanged bearer token or an API key exchange step.",
    },
    servers: [
      {
        url: serverUrl,
        description: "Current NexusDash deployment",
      },
    ],
    tags: [
      {
        name: "Auth",
        description: "Exchange project-scoped API keys for short-lived bearer tokens.",
      },
      {
        name: "Projects",
        description: "Read project metadata and summary metrics.",
      },
      {
        name: "Epics",
        description:
          "Create, read, update, archive, restore, and delete project epics with automatic status and progress.",
      },
      {
        name: "Roadmap",
        description:
          "Create, read, update, reorder, move, and delete project roadmap phases and events.",
      },
      {
        name: "Tasks",
        description:
          "Create, read, update, reorder, archive, delete, and attach files to project tasks.",
      },
      {
        name: "Context",
        description:
          "Create, read, update, delete, and attach files to project context cards.",
      },
      {
        name: "Attention",
        description:
          "Read the calling agent credential's own mention events and current assignments.",
      },
    ],
    components: {
      securitySchemes: {
        BearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
          description: "Short-lived bearer token returned by POST /api/auth/agent/token.",
        },
        ApiKeyAuthorization: {
          type: "apiKey",
          in: "header",
          name: "Authorization",
          description:
            "Project API key used for token exchange. Send as `Authorization: ApiKey <api_key>`.",
        },
        AgentApiKeyHeader: {
          type: "apiKey",
          in: "header",
          name: "x-agent-api-key",
          description:
            "Alternate project API key header for token exchange when the Authorization header is unavailable.",
        },
      },
      schemas: {
        InvalidRelatedTaskDiagnostic: {
          type: "object",
          description: "An invalid relation target. Project-bound agent tokens and callers without access to a foreign task see missing.",
          required: ["id", "reason"],
          properties: {
            id: { type: "string" },
            reason: { type: "string", enum: ["archived", "missing", "cross-project", "self"] },
          },
        },
        ErrorResponse: {
          type: "object",
          required: ["error"],
          properties: {
            error: {
              type: "string",
            },
            invalidRelatedTask: {
              $ref: "#/components/schemas/InvalidRelatedTaskDiagnostic",
            },
          },
        },
        TokenExchangeRequest: {
          type: "object",
          required: ["apiKey"],
          properties: {
            apiKey: {
              type: "string",
              example: AGENT_API_KEY_PLACEHOLDER,
            },
          },
        },
        TokenExchangeResponse: {
          type: "object",
          required: [
            "accessToken",
            "tokenType",
            "expiresAt",
            "expiresInSeconds",
            "projectId",
            "scopes",
          ],
          properties: {
            accessToken: {
              type: "string",
            },
            tokenType: {
              type: "string",
              enum: ["Bearer"],
            },
            expiresAt: {
              type: "string",
              format: "date-time",
            },
            expiresInSeconds: {
              type: "integer",
              example: 600,
            },
            projectId: {
              type: "string",
              example: AGENT_PROJECT_ID_PLACEHOLDER,
            },
            scopes: {
              type: "array",
              items: {
                type: "string",
                enum: AGENT_SCOPE_DEFINITIONS.map((definition) => definition.scope),
              },
            },
          },
        },
        ProjectSummary: {
          type: "object",
          required: ["id", "name", "description", "stats"],
          properties: {
            id: {
              type: "string",
            },
            name: {
              type: "string",
            },
            description: {
              type: ["string", "null"],
            },
            stats: {
              type: "object",
              required: ["trackedTasks", "openTasks", "completedTasks", "contextCards"],
              properties: {
                trackedTasks: {
                  type: "integer",
                },
                openTasks: {
                  type: "integer",
                },
                completedTasks: {
                  type: "integer",
                },
                contextCards: {
                  type: "integer",
                },
              },
            },
          },
        },
        ProjectSummaryResponse: {
          type: "object",
          required: ["project"],
          properties: {
            project: {
              $ref: "#/components/schemas/ProjectSummary",
            },
          },
        },
        AttachmentLinkInput: {
          type: "object",
          required: ["url"],
          properties: {
            name: {
              type: "string",
            },
            url: {
              type: "string",
              format: "uri",
            },
          },
        },
        TaskAttachmentFormRequest: {
          type: "object", required: ["kind"],
          oneOf: [{ properties: { kind: { const: "file" } }, required: ["file"] }, { properties: { kind: { const: "link" } }, required: ["url"] }],
          properties: {
            kind: { type: "string", enum: ["file", "link"] },
            file: { type: "string", format: "binary", description: "Nonempty PDF, image, text/Markdown, CSV or JSON file; maximum 4,194,304 bytes." },
            name: { type: "string", description: "Optional display name; defaults to the original filename or link host." },
            url: { type: "string", format: "uri", description: "Required for kind=link." },
            isCommentDraft: { type: "string", enum: ["true", "false"], default: "false", description: "Only valid with kind=file when true; private to the exact uploading actor until binding." },
          },
        },
        AttachmentRecord: {
          type: "object",
          required: [
            "id",
            "kind",
            "name",
            "url",
            "mimeType",
            "sizeBytes",
            "downloadUrl",
          ],
          properties: {
            uploadedBy: {
              type: "object", required: ["kind", "id", "displayName"],
              description: "Task attachment uploader snapshot, distinct from the human storage owner. Deleted credentials retain kind and displayName with a null id.",
              properties: {
                kind: { type: "string", enum: ["human", "agent"] },
                id: { type: ["string", "null"] },
                displayName: { type: "string" },
              },
            },
            id: { type: "string" },
            commentId: {
              type: ["string", "null"],
              description:
                "The task comment that owns this attachment, or null for a task-level attachment.",
            },
            kind: { type: "string", enum: ["file", "link"] },
            name: { type: "string" },
            url: { type: ["string", "null"], format: "uri" },
            mimeType: { type: ["string", "null"] },
            sizeBytes: { type: ["integer", "null"] },
            downloadUrl: { type: ["string", "null"] },
          },
        },
        RelatedTaskSummary: {
          type: "object",
          required: ["id", "title", "status", "archivedAt"],
          properties: {
            id: { type: "string" },
            title: { type: "string" },
            status: {
              type: "string",
              enum: TASK_STATUSES,
            },
            archivedAt: {
              type: ["string", "null"],
              format: "date-time",
            },
          },
        },
        TaskEpicSummary: {
          type: "object",
          required: ["id", "name"],
          properties: {
            id: { type: "string" },
            name: { type: "string" },
          },
        },
        EpicLinkedTaskSummary: {
          type: "object",
          required: ["id", "referenceNumber", "title", "status", "archivedAt"],
          properties: {
            id: { type: "string" },
            referenceNumber: {
              type: "integer",
              minimum: 1,
              description:
                "Global task reference number. Render as ND-<referenceNumber>.",
            },
            title: { type: "string" },
            status: {
              type: "string",
              enum: TASK_STATUSES,
            },
            archivedAt: {
              type: ["string", "null"],
              format: "date-time",
            },
          },
        },
        ProjectEpicRecord: {
          type: "object",
          required: [
            "id",
            "name",
            "description",
            "status",
            "progressPercent",
            "taskCount",
            "completedTaskCount",
            "linkedTasks",
            "archivedAt",
            "createdAt",
            "updatedAt",
          ],
          properties: {
            id: { type: "string" },
            name: { type: "string" },
            description: { type: "string" },
            archivedAt: { type: ["string", "null"], format: "date-time" },
            status: {
              type: "string",
              enum: EPIC_STATUSES,
            },
            progressPercent: {
              type: "integer",
              minimum: 0,
              maximum: 100,
            },
            taskCount: {
              type: "integer",
              minimum: 0,
            },
            completedTaskCount: {
              type: "integer",
              minimum: 0,
            },
            linkedTasks: {
              type: "array",
              items: {
                $ref: "#/components/schemas/EpicLinkedTaskSummary",
              },
            },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
          },
        },
        ProjectEpicListResponse: {
          type: "object",
          required: ["epics"],
          properties: {
            epics: {
              type: "array",
              items: {
                $ref: "#/components/schemas/ProjectEpicRecord",
              },
            },
          },
        },
        ProjectEpicCreateRequest: {
          type: "object",
          required: ["name", "description"],
          properties: {
            name: { type: "string" },
            description: { type: "string" },
          },
        },
        ProjectEpicCreateResponse: {
          type: "object",
          required: ["epic"],
          properties: {
            epic: {
              $ref: "#/components/schemas/ProjectEpicRecord",
            },
          },
        },
        ProjectEpicUpdateRequest: {
          type: "object",
          required: ["name", "description"],
          properties: {
            name: { type: "string" },
            description: { type: "string" },
          },
        },
        ProjectEpicUpdateResponse: {
          type: "object",
          required: ["epic"],
          properties: {
            epic: {
              $ref: "#/components/schemas/ProjectEpicRecord",
            },
          },
        },
        ProjectEpicArchiveResponse: {
          type: "object",
          required: ["epic"],
          properties: {
            epic: {
              $ref: "#/components/schemas/ProjectEpicRecord",
            },
          },
        },
        RoadmapEventRecord: {
          type: "object",
          required: [
            "id",
            "phaseId",
            "title",
            "description",
            "targetDate",
            "status",
            "position",
            "createdAt",
            "updatedAt",
          ],
          properties: {
            id: { type: "string" },
            phaseId: { type: "string" },
            title: { type: "string" },
            description: { type: ["string", "null"] },
            targetDate: { type: ["string", "null"], format: "date" },
            status: {
              type: "string",
              enum: ROADMAP_STATUSES,
            },
            position: { type: "integer" },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
          },
        },
        RoadmapPhaseRecord: {
          type: "object",
          required: [
            "id",
            "title",
            "description",
            "targetDate",
            "status",
            "position",
            "createdAt",
            "updatedAt",
            "events",
          ],
          properties: {
            id: { type: "string" },
            title: { type: "string" },
            description: { type: ["string", "null"] },
            targetDate: { type: ["string", "null"], format: "date" },
            status: {
              type: "string",
              enum: ROADMAP_STATUSES,
            },
            position: { type: "integer" },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
            events: {
              type: "array",
              items: {
                $ref: "#/components/schemas/RoadmapEventRecord",
              },
            },
          },
        },
        RoadmapPhaseListResponse: {
          type: "object",
          required: ["phases"],
          properties: {
            phases: {
              type: "array",
              items: {
                $ref: "#/components/schemas/RoadmapPhaseRecord",
              },
            },
          },
        },
        RoadmapPhaseCreateRequest: {
          type: "object",
          required: ["title"],
          properties: {
            title: { type: "string" },
            description: { type: ["string", "null"] },
            targetDate: { type: ["string", "null"], format: "date" },
            status: {
              type: ["string", "null"],
              enum: [...ROADMAP_STATUSES, null],
            },
          },
        },
        RoadmapPhaseCreateResponse: {
          type: "object",
          required: ["phase"],
          properties: {
            phase: {
              $ref: "#/components/schemas/RoadmapPhaseRecord",
            },
          },
        },
        RoadmapPhaseUpdateRequest: {
          type: "object",
          properties: {
            title: { type: "string" },
            description: { type: ["string", "null"] },
            targetDate: { type: ["string", "null"], format: "date" },
            status: {
              type: ["string", "null"],
              enum: [...ROADMAP_STATUSES, null],
            },
          },
        },
        RoadmapPhaseUpdateResponse: {
          type: "object",
          required: ["phase"],
          properties: {
            phase: {
              $ref: "#/components/schemas/RoadmapPhaseRecord",
            },
          },
        },
        RoadmapEventCreateRequest: {
          type: "object",
          required: ["title"],
          properties: {
            title: { type: "string" },
            description: { type: ["string", "null"] },
            targetDate: { type: ["string", "null"], format: "date" },
            status: {
              type: ["string", "null"],
              enum: [...ROADMAP_STATUSES, null],
            },
          },
        },
        RoadmapEventMutationResponse: {
          type: "object",
          required: ["event", "phase"],
          properties: {
            event: {
              $ref: "#/components/schemas/RoadmapEventRecord",
            },
            phase: {
              $ref: "#/components/schemas/RoadmapPhaseRecord",
            },
          },
        },
        RoadmapEventUpdateRequest: {
          type: "object",
          properties: {
            title: { type: "string" },
            description: { type: ["string", "null"] },
            targetDate: { type: ["string", "null"], format: "date" },
            status: {
              type: ["string", "null"],
              enum: [...ROADMAP_STATUSES, null],
            },
          },
        },
        RoadmapEventDeleteResponse: {
          type: "object",
          required: ["ok", "phaseId"],
          properties: {
            ok: {
              type: "boolean",
              enum: [true],
            },
            phaseId: { type: "string" },
          },
        },
        RoadmapPhaseReorderRequest: {
          type: "object",
          required: ["phaseIds"],
          properties: {
            phaseIds: {
              type: "array",
              items: { type: "string" },
            },
          },
        },
        RoadmapEventReorderRequest: {
          type: "object",
          required: ["phaseId", "eventIds"],
          properties: {
            phaseId: { type: "string" },
            eventIds: {
              type: "array",
              items: { type: "string" },
            },
          },
        },
        RoadmapEventMoveRequest: {
          type: "object",
          required: ["eventId", "targetPhaseId", "targetIndex"],
          properties: {
            eventId: { type: "string" },
            targetPhaseId: { type: "string" },
            targetIndex: {
              type: "integer",
              minimum: 0,
            },
          },
        },
        TaskBlockedFollowUp: {
          type: "object",
          required: ["id", "content", "createdAt"],
          properties: {
            id: { type: "string" },
            content: { type: "string" },
            createdAt: {
              type: "string",
              format: "date-time",
            },
          },
        },
        ProjectActorReferenceInput:
          buildProjectActorReferenceInputOpenApiSchema(),
        ProjectActorSummary: {
          type: "object",
          required: [
            "kind",
            "id",
            "displayName",
            "usernameTag",
            "avatarSeed",
            "status",
            "isAssignable",
          ],
          properties: {
            kind: { type: "string", enum: ["human", "agent"] },
            id: { type: "string" },
            displayName: {
              type: "string",
              description:
                "Member display name, agent credential label, or the durable snapshot for actors that left the project.",
            },
            usernameTag: { type: ["string", "null"] },
            avatarSeed: { type: ["string", "null"] },
            status: {
              type: "string",
              enum: ["active", "inactive", "revoked", "expired"],
              description:
                "Live actor status. Revoked or expired agent credentials keep their historical assignment and surface here.",
            },
            isAssignable: {
              type: "boolean",
              description:
                "True when the actor can receive new assignments. Inactive, revoked, and expired actors are false.",
            },
          },
        },
        ProjectActorSearchResponse: {
          type: "object", required: ["actors"], properties: {
            actors: { type: "array", maxItems: 12, items: { allOf: [
              { $ref: "#/components/schemas/ProjectActorSummary" },
              { type: "object", required: ["projectRole", "isOwner"], properties: {
                status: { const: "active" }, isAssignable: { const: true },
                projectRole: { type: ["string", "null"], enum: ["owner", "editor", "viewer", null] },
                isOwner: { type: "boolean" },
              } },
            ] } },
          },
        },
        TaskRecord: {
          type: "object",
          required: [
            "id",
            "reference",
            "contentRevision",
            "title",
            "description",
            "blockedNote",
            "deadlineDate",
            "commentCount",
            "completedAt",
            "archivedAt",
            "status",
            "position",
            "label",
            "labelsJson",
            "labels",
            "createdAt",
            "updatedAt",
            "epic",
            "assignee",
            "assignedBy",
            "assignedAt",
            "createdBy",
            "updatedBy",
            "attachments",
            "relatedTasks",
            "blockedFollowUps",
          ],
          properties: {
            id: { type: "string" },
            contentRevision: { type: "integer", minimum: 0, description: "Monotonic content revision; comments and activity-only changes do not advance it." },
            reference: {
              type: "string",
              pattern: "^ND-[1-9][0-9]*$",
            },
            title: { type: "string" },
            description: { type: ["string", "null"] },
            blockedNote: { type: ["string", "null"] },
            deadlineDate: { type: ["string", "null"], format: "date" },
            commentCount: { type: "integer" },
            completedAt: { type: ["string", "null"], format: "date-time" },
            archivedAt: { type: ["string", "null"], format: "date-time" },
            status: {
              type: "string",
              enum: TASK_STATUSES,
            },
            position: { type: "integer" },
            label: {
              type: ["string", "null"],
              deprecated: true,
              description:
                "Legacy first-label value kept for compatibility. Use labels instead.",
            },
            labelsJson: {
              type: ["string", "null"],
              deprecated: true,
              description:
                "Legacy JSON-encoded label array kept for compatibility. Use labels instead.",
            },
            labels: {
              type: "array",
              items: { type: "string" },
              description:
                "Canonical label list derived from labelsJson with the legacy label fallback. Empty when the task has no labels.",
            },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
            epic: {
              anyOf: [
                { $ref: "#/components/schemas/TaskEpicSummary" },
                { type: "null" },
              ],
            },
            assignee: {
              anyOf: [
                { $ref: "#/components/schemas/ProjectActorSummary" },
                { type: "null" },
              ],
              description:
                "Current assignee as a project actor: a member or an agent credential identified by credential id, not by its human owner. Null when unassigned.",
            },
            assignedBy: {
              anyOf: [
                { $ref: "#/components/schemas/ProjectActorSummary" },
                { type: "null" },
              ],
              description:
                "Who performed the most recent assignment change, including an unassignment, with the change time in assignedAt. Null until an assignment change has been recorded.",
            },
            assignedAt: {
              type: ["string", "null"],
              format: "date-time",
            },
            createdBy: {
              $ref: "#/components/schemas/TaskCommentAuthor",
            },
            updatedBy: {
              $ref: "#/components/schemas/TaskCommentAuthor",
            },
            attachments: {
              type: "array",
              items: {
                $ref: "#/components/schemas/AttachmentRecord",
              },
            },
            relatedTasks: {
              type: "array",
              items: {
                $ref: "#/components/schemas/RelatedTaskSummary",
              },
            },
            blockedFollowUps: {
              type: "array",
              items: {
                $ref: "#/components/schemas/TaskBlockedFollowUp",
              },
            },
          },
        },
        TaskListResponse: {
          type: "object",
          required: ["tasks", "filters"],
          properties: {
            tasks: {
              type: "array",
              items: {
                $ref: "#/components/schemas/TaskRecord",
              },
            },
            filters: {
              type: "object",
              required: ["epicId", "label", "assignee", "sort", "limit"],
              properties: {
                epicId: {
                  type: ["string", "null"],
                  description:
                    "The effective epic filter applied to this response, or null when absent.",
                },
                label: {
                  type: ["string", "null"],
                  description:
                    "The effective label filter applied to this response, or null when absent.",
                },
                assignee: {
                  type: ["string", "null"],
                  enum: ["self", "unassigned", null],
                  description:
                    "The raw assignee filter applied to this response, or null when absent.",
                },
                sort: {
                  type: ["string", "null"],
                  enum: ["recent", null],
                  description:
                    "The raw sort applied to this response, or null when absent.",
                },
                limit: {
                  type: ["integer", "null"],
                  minimum: 1,
                  maximum: 200,
                  description:
                    "The effective limit applied to this response, or null when absent.",
                },
              },
            },
          },
        },
        TaskSearchResponse: {
          type: "object",
          required: ["taskIds", "totalMatches", "truncated"],
          properties: {
            taskIds: {
              type: "array",
              items: { type: "string" },
              description:
                "Task ids of the matching tasks in board order (active tasks before archived, then status and position). For agent credentials the array is capped by the effective limit.",
            },
            totalMatches: {
              type: "integer",
              description:
                "Total number of tasks matching the query before the limit is applied.",
            },
            truncated: {
              type: "boolean",
              description:
                "True when taskIds is shorter than totalMatches because the limit was reached.",
            },
          },
        },
        TaskCreateRequest: buildTaskCreateRequestOpenApiSchema(),
        TaskCreateResponse: {
          type: "object",
          required: ["taskId", "task"],
          properties: {
            taskId: { type: "string" },
            task: {
              $ref: "#/components/schemas/TaskRecord",
              description:
                "The complete created task including canonical labels, status, ordering position, epic, assignment, timestamps, attachments, and relations, so generated clients do not need a follow-up read.",
            },
          },
        },
        TaskUpdateRequest: buildTaskUpdateRequestOpenApiSchema(),
        TaskUpdateResponse: {
          type: "object",
          required: ["task"],
          properties: {
            task: {
              $ref: "#/components/schemas/TaskRecord",
            },
          },
        },
        TaskReadResponse: {
          type: "object",
          required: ["task"],
          properties: {
            task: {
              $ref: "#/components/schemas/TaskRecord",
            },
          },
        },
        TaskCommentAuthor: {
          type: "object",
          required: ["id", "displayName", "usernameTag", "avatarSeed"],
          properties: {
            id: { type: "string" },
            displayName: { type: "string" },
            usernameTag: { type: ["string", "null"] },
            avatarSeed: { type: "string" },
            kind: { type: "string", enum: ["user", "agent"] },
            agentCredentialId: { type: ["string", "null"] },
            agentCredentialLabel: { type: ["string", "null"] },
            agentCredentialDescriptiveLabels: {
              type: "array", maxItems: MAX_AGENT_DESCRIPTIVE_LABELS,
              items: { type: "string", maxLength: MAX_AGENT_DESCRIPTIVE_LABEL_LENGTH },
              description: "Current agent author labels, including on older comments. Public identity survives API key deletion; previously orphaned comments use their saved labels. Empty for human authors or an agent with no labels.",
            },
            owner: {
              anyOf: [
                {
                  type: "object",
                  required: ["id", "displayName", "usernameTag", "avatarSeed"],
                  properties: {
                    id: { type: "string" },
                    displayName: { type: "string" },
                    usernameTag: { type: ["string", "null"] },
                    avatarSeed: { type: "string" },
                  },
                },
                { type: "null" },
              ],
            },
          },
        },
        TaskReactionResponse: {
          type: "object", required: ["reactions"], properties: {
            reactions: { type: "array", items: {
              type: "object", required: ["emoji", "count", "reacted", "reactions"], properties: {
                emoji: { type: "string" }, count: { type: "integer" }, reacted: { type: "boolean" },
                reactions: { type: "array", items: {
                  type: "object", required: ["id", "emoji", "actor", "user", "createdAt"], properties: {
                    id: { type: "string" }, emoji: { type: "string" }, createdAt: { type: "string", format: "date-time" },
                    actor: { type: "object", required: ["kind", "id", "displayName"], properties: {
                      kind: { type: "string", enum: ["human", "agent"] },
                      id: { type: ["string", "null"], description: "Null after credential deletion; never substitutes the human owner." },
                      displayName: { type: "string" },
                    } },
                    user: { description: "Human compatibility summary; null for an agent.", anyOf: [{ $ref: "#/components/schemas/TaskCommentAuthor" }, { type: "null" }] },
                  },
                } },
              },
            } },
          },
        },
        TaskCommentRecord: {
          type: "object",
          required: ["id", "content", "createdAt", "author"],
          properties: {
            id: { type: "string" },
            content: { type: "string" },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: {
              oneOf: [{ type: "string", format: "date-time" }, { type: "null" }],
            },
            author: {
              $ref: "#/components/schemas/TaskCommentAuthor",
            },
            agentMentions: {
              type: "array", description: "Present when agent mentions exist. Labels are stored snapshots. Before preserving these credentialIds as agentMentionSelections on edit, revalidate each against current actor discovery; credentials may have been renamed, revoked, or expired. See TaskCommentUpdateRequest for reselection and error handling.",
              items: { type: "object", required: ["credentialId", "label"], properties: { credentialId: { type: "string" }, label: { type: "string" } } },
            },
            attachments: {
              type: "array",
              items: { $ref: "#/components/schemas/AttachmentRecord" },
              description: "File attachments owned by this comment.",
            },
          },
        },
        TaskCommentListResponse: {
          type: "object",
          required: ["comments"],
          properties: {
            comments: {
              type: "array",
              items: {
                $ref: "#/components/schemas/TaskCommentRecord",
              },
            },
          },
        },
        TaskCommentCreateRequest: {
          type: "object",
          anyOf: [{ required: ["content"] }, { required: ["attachmentIds"] }],
          properties: {
            content: { type: "string", description: "Plain text or sanitized rich-text HTML. At most 4000 UTF-16 code units of the normalized plain-text projection after sanitization (whitespace collapsed; encoded entities and list markers can contribute to the count); HTML markup does not count. Empty content requires an attachment." },
            mentionSelections: {
              type: "array", maxItems: 50, description: "Selected human identities for visible @username or @username#1234 tokens. IDs alone do not create a mention; usernames/tags must match the selected current project member. Only the first 50 entries are processed.",
              items: { type: "object", required: ["userId", "username", "discriminator"], properties: {
                userId: { type: "string", minLength: 1 }, username: { type: "string", minLength: 1 },
                discriminator: { type: "string", pattern: "^[0-9]{4}$", description: "Current four-digit discriminator from usernameTag, without #. Selected human mentions require it." },
              } },
            },
            attachmentIds: {
              type: "array",
              minItems: 1,
              maxItems: 10,
              uniqueItems: true,
              items: { type: "string" },
              description:
                "Task file attachment ids uploaded by the caller and not already assigned to a comment.",
            },
            agentMentionSelections: {
              type: "array",
              maxItems: 50,
              description:
                "Active project agents tagged by this comment. Each entry requires the exact `@{Credential Label}` token of the credential in `content`; the server re-derives the label and rejects out-of-project, revoked, expired, or drifted selections with 400 task-comment-agent-mention-invalid.",
              items: {
                type: "object",
                required: ["credentialId"],
                properties: {
                  credentialId: {
                    type: "string",
                    description:
                      "Active ApiCredential id from the project actor registry.",
                  },
                },
              },
            },
          },
        },
        TaskCommentCreateResponse: {
          type: "object",
          required: ["comment", "notifiedUserIds"],
          properties: {
            comment: {
              $ref: "#/components/schemas/TaskCommentRecord",
            },
            notifiedUserIds: {
              type: "array",
              items: { type: "string" },
              uniqueItems: true,
              description: "Human project user IDs with a confirmed in-app mention notification for this comment. Empty when no in-app notifications were confirmed. Email delivery and recipient reads are separate.",
            },
          },
        },
        TaskCommentUpdateRequest: {
          type: "object",
          required: ["content"],
          properties: {
            content: {
              type: "string",
              description: "Plain text or sanitized rich-text HTML, limited to 4000 UTF-16 code units of the normalized plain-text projection after sanitization (whitespace collapsed; encoded entities and list markers can contribute to the count), not raw HTML length. Editing does not emit new human mention notifications.",
            },
            agentMentionSelections: {
              type: "array",
              maxItems: 50,
              description:
                "Replaces all agent mention selections. Omission or [] clears them. Before an unrelated edit, revalidate every read agentMentions entry against current actor discovery: read labels are stored snapshots. Only active credentials with unchanged labels can be mapped to { credentialId } while retaining their exact visible @{Credential Label} tokens. Reselect renamed agents and update visible tokens to their current labels. Revoked, expired, or stale-label selections return 400 task-comment-agent-mention-invalid; refresh discovery and pause for explicit reselection or removal if any selection cannot be revalidated. Never silently filter invalid IDs and retry: a successful PATCH removes omitted stored mentions. A bounded search response alone does not prove an unreturned credential is inactive. Selected IDs alone are insufficient.",
              items: {
                type: "object",
                required: ["credentialId"],
                properties: {
                  credentialId: {
                    type: "string",
                    description:
                      "Active ApiCredential id from the project actor registry.",
                  },
                },
              },
            },
          },
        },
        TaskCommentUpdateResponse: {
          type: "object",
          required: ["comment"],
          properties: {
            comment: {
              $ref: "#/components/schemas/TaskCommentRecord",
            },
          },
        },
        TaskReorderRequest: buildTaskReorderRequestOpenApiSchema(),
        TaskStatusTransitionRequest:
          buildTaskStatusTransitionRequestOpenApiSchema(),
        TaskStatusTransitionResponse: {
          type: "object",
          required: ["task"],
          properties: {
            task: {
              $ref: "#/components/schemas/TaskRecord",
            },
          },
        },
        ...buildTaskBulkOpenApiSchemas(),
        TaskBulkResult: {
          type: "object",
          required: ["index", "ok", "status"],
          properties: {
            index: {
              type: "integer",
              description: "The 0-based position of the operation in the request.",
            },
            ok: { type: "boolean" },
            status: {
              type: "integer",
              description:
                "Per-operation HTTP-equivalent status: 201 for created tasks, 200 for updates and status moves, or the error status for failed operations.",
            },
            taskId: {
              type: "string",
              description: "The task id when the operation succeeded.",
            },
            task: {
              $ref: "#/components/schemas/TaskRecord",
              description: "The complete task when the operation succeeded.",
            },
            error: {
              type: "string",
              description: "The machine-readable error code when the operation failed.",
            },
            invalidRelatedTask: {
              $ref: "#/components/schemas/InvalidRelatedTaskDiagnostic",
            },
          },
        },
        TaskBulkResponse: {
          type: "object",
          required: ["results"],
          properties: {
            results: {
              type: "array",
              items: {
                $ref: "#/components/schemas/TaskBulkResult",
              },
            },
          },
        },
        OkResponse: {
          type: "object",
          required: ["ok"],
          properties: {
            ok: {
              type: "boolean",
              enum: [true],
            },
          },
        },
        ArchiveTaskResponse: {
          type: "object",
          required: ["ok", "archivedAt"],
          properties: {
            ok: {
              type: "boolean",
              enum: [true],
            },
            archivedAt: {
              type: "string",
              format: "date-time",
            },
          },
        },
        ContextCardListItem: {
          type: "object",
          required: ["id", "title", "content", "color", "createdAt", "attachments"],
          properties: {
            id: { type: "string" },
            contentRevision: { type: "integer", minimum: 0 },
            title: { type: "string" },
            content: { type: "string" },
            color: {
              type: "string",
              enum: CONTEXT_CARD_COLORS,
            },
            createdAt: { type: "string", format: "date-time" },
            attachments: {
              type: "array",
              items: {
                $ref: "#/components/schemas/AttachmentRecord",
              },
            },
          },
        },
        ContextAttachment: {
          type: "object",
          required: ["id", "kind", "name", "url", "mimeType", "sizeBytes"],
          properties: {
            id: { type: "string" },
            kind: { type: "string" },
            name: { type: "string" },
            url: { type: ["string", "null"] },
            mimeType: { type: ["string", "null"] },
            sizeBytes: { type: ["integer", "null"] },
          },
        },
        ContextCardDetail: {
          type: "object",
          required: ["id", "title", "content", "color", "attachments"],
          properties: {
            id: { type: "string" },
            contentRevision: { type: "integer", minimum: 0 },
            title: { type: "string" },
            content: { type: "string" },
            color: {
              type: "string",
              enum: CONTEXT_CARD_COLORS,
            },
            attachments: {
              type: "array",
              items: {
                $ref: "#/components/schemas/AttachmentRecord",
              },
            },
          },
        },
        ContextCardListResponse: {
          type: "object",
          required: ["cards"],
          properties: {
            cards: {
              type: "array",
              items: {
                $ref: "#/components/schemas/ContextCardListItem",
              },
            },
          },
        },
        ContextCardCreateRequest: {
          type: "object",
          required: ["title", "content", "color"],
          properties: {
            title: { type: "string" },
            content: { type: "string" },
            color: {
              type: "string",
              enum: CONTEXT_CARD_COLORS,
            },
            attachmentLinks: {
              type: "array",
              items: {
                $ref: "#/components/schemas/AttachmentLinkInput",
              },
            },
          },
        },
        ContextCardCreateResponse: {
          type: "object",
          required: ["cardId", "card"],
          properties: {
            cardId: { type: "string" },
            card: {
              $ref: "#/components/schemas/ContextCardDetail",
            },
          },
        },
        ContextCardUpdateRequest: {
          type: "object",
          description: "Partial content update: omitted fields are preserved. Optional X-Content-If-Match protects against stale writes during the additive v1 release.",
          properties: {
            title: { type: "string" },
            content: { type: "string" },
            color: {
              type: "string",
              enum: CONTEXT_CARD_COLORS,
            },
          },
        },
        AttachmentUploadTargetRequest: {
          type: "object",
          required: ["name", "mimeType", "sizeBytes"],
          properties: {
            name: { type: "string" },
            mimeType: { type: "string" },
            sizeBytes: { type: "integer" },
          },
        },
        AttachmentUploadTargetResponse: {
          type: "object",
          required: ["upload"],
          properties: {
            upload: {
              type: "object",
              required: [
                "storageKey",
                "uploadUrl",
                "method",
                "headers",
                "expiresInSeconds",
                "maxFileSizeBytes",
                "maxFileSizeLabel",
              ],
              properties: {
                storageKey: { type: "string" },
                uploadUrl: { type: "string" },
                method: { type: "string", enum: ["PUT"] },
                headers: {
                  type: "object",
                  additionalProperties: { type: "string" },
                },
                expiresInSeconds: { type: "integer" },
                maxFileSizeBytes: { type: "integer" },
                maxFileSizeLabel: { type: "string" },
              },
            },
          },
        },
        AttachmentDirectFinalizeRequest: {
          type: "object",
          required: ["storageKey", "name", "mimeType", "sizeBytes"],
          properties: {
            storageKey: { type: "string" },
            name: { type: "string" },
            mimeType: { type: "string" },
            sizeBytes: { type: "integer" },
          },
        },
        AttachmentDirectFinalizeResponse: {
          type: "object",
          required: ["attachment"],
          properties: {
            attachment: {
              $ref: "#/components/schemas/AttachmentRecord",
            },
          },
        },
        AttachmentDirectCleanupRequest: {
          type: "object",
          required: ["storageKey"],
          properties: {
            storageKey: { type: "string" },
          },
        },
        AgentAttentionActor: {
          type: "object",
          required: ["kind", "id", "displayName", "usernameTag"],
          properties: {
            kind: { type: "string", enum: ["human", "agent"] },
            id: { type: "string" },
            displayName: {
              type: "string",
              description:
                "Human display name, or the credential name without an appended agent suffix. Use kind to distinguish agent authors.",
            },
            usernameTag: {
              type: ["string", "null"],
              description: "Discriminated username for humans; null for agents.",
            },
          },
        },
        AgentAttentionMentionArtifact: {
          type: "object",
          required: ["type", "id", "taskId", "taskTitle"],
          properties: {
            type: { type: "string", enum: ["task_comment"] },
            id: { type: "string", description: "Source task comment id." },
            taskId: { type: "string" },
            taskTitle: { type: "string" },
          },
        },
        AgentAttentionTaskArtifact: {
          type: "object",
          required: ["type", "id", "title"],
          properties: {
            type: { type: "string", enum: ["task"] },
            id: { type: "string" },
            title: { type: "string" },
          },
        },
        AgentAttentionMeetingTodoArtifact: {
          type: "object",
          required: ["type", "id", "content", "meetingNoteId", "meetingNoteTitle"],
          properties: {
            type: { type: "string", enum: ["meeting_todo"] },
            id: { type: "string", description: "Meeting note action (to-do) id." },
            content: { type: "string" },
            meetingNoteId: { type: "string" },
            meetingNoteTitle: { type: "string" },
          },
        },
        AgentAttentionMentionCurrentState: {
          type: "object",
          required: ["status", "archivedAt"],
          properties: {
            status: {
              type: "string",
              enum: TASK_STATUSES,
              description: "Live status of the source task.",
            },
            archivedAt: {
              type: ["string", "null"],
              format: "date-time",
              description:
                "Set when the source task is archived; archived mentions no longer need attention.",
            },
          },
        },
        AgentAttentionAssignmentCurrentState: {
          type: "object",
          required: ["assignmentState", "status", "archivedAt"],
          properties: {
            assignmentState: {
              type: "string",
              enum: AGENT_ATTENTION_ASSIGNMENT_STATES,
              description:
                "completed for Done tasks and completed to-dos; active otherwise.",
            },
            status: {
              type: "string",
              enum: [...TASK_STATUSES, "open", "completed"],
              description:
                "Live task status, or open/completed for meeting to-dos.",
            },
            archivedAt: {
              type: ["string", "null"],
              format: "date-time",
              description:
                "Set when the source task is archived; always null for meeting to-dos.",
            },
          },
        },
        AgentAttentionFilterEnvelope: {
          type: "object",
          required: [
            "eventType",
            "artifactType",
            "state",
            "since",
            "until",
            "limit",
            "order",
            "cursor",
          ],
          properties: {
            eventType: {
              oneOf: [
                { type: "string", enum: AGENT_ATTENTION_EVENT_TYPES },
                { type: "null" },
              ],
              description: "Echo of the applied event-type filter.",
            },
            artifactType: {
              oneOf: [
                {
                  type: "string",
                  enum: ["task_comment", "task", "meeting_todo"],
                },
                { type: "null" },
              ],
              description: "Echo of the applied artifact-type filter.",
            },
            state: {
              oneOf: [
                { type: "string", enum: AGENT_ATTENTION_ASSIGNMENT_STATES },
                { type: "null" },
              ],
              description:
                "Echo of the applied assignment-state filter; always null on the mentions endpoint.",
            },
            since: {
              type: ["string", "null"],
              format: "date-time",
              description: "Echo of the applied lower occurrence-time bound.",
            },
            until: {
              type: ["string", "null"],
              format: "date-time",
              description: "Echo of the applied upper occurrence-time bound.",
            },
            limit: {
              type: "integer",
              minimum: 1,
              maximum: AGENT_ATTENTION_MAX_LIMIT,
            },
            order: { type: "string", enum: AGENT_ATTENTION_ORDERS },
            cursor: {
              type: ["string", "null"],
              description: "Echo of the submitted cursor.",
            },
          },
        },
        AgentAttentionMentionItem: {
          type: "object",
          required: [
            "id",
            "eventType",
            "projectId",
            "occurredAt",
            "artifact",
            "summary",
            "actor",
            "currentState",
          ],
          properties: {
            id: {
              type: "string",
              description: "Stable dedup key: mention:<rowId>.",
            },
            eventType: { type: "string", enum: ["mention"] },
            projectId: { type: "string" },
            occurredAt: {
              type: "string",
              format: "date-time",
              description: "Comment creation time of the mention.",
            },
            artifact: { $ref: "#/components/schemas/AgentAttentionMentionArtifact" },
            summary: { type: "string" },
            actor: { $ref: "#/components/schemas/AgentAttentionActor" },
            currentState: {
              $ref: "#/components/schemas/AgentAttentionMentionCurrentState",
            },
          },
        },
        AgentAttentionAssignmentItem: {
          type: "object",
          required: [
            "id",
            "eventType",
            "projectId",
            "occurredAt",
            "artifact",
            "summary",
            "actor",
            "currentState",
          ],
          properties: {
            id: {
              type: "string",
              description:
                "Stable dedup key: assignment:task:<taskId> or assignment:meeting_todo:<actionId>.",
            },
            eventType: { type: "string", enum: ["assignment"] },
            projectId: { type: "string" },
            occurredAt: {
              type: ["string", "null"],
              format: "date-time",
              description:
                "Assignment time; null for assignments stored before provenance tracking, which sort as oldest.",
            },
            artifact: {
              oneOf: [
                { $ref: "#/components/schemas/AgentAttentionTaskArtifact" },
                {
                  $ref: "#/components/schemas/AgentAttentionMeetingTodoArtifact",
                },
              ],
            },
            summary: { type: "string" },
            actor: {
              oneOf: [
                { $ref: "#/components/schemas/AgentAttentionActor" },
                { type: "null" },
              ],
              description: "Acting assigner; null when provenance is unknown.",
            },
            currentState: {
              $ref: "#/components/schemas/AgentAttentionAssignmentCurrentState",
            },
          },
        },
        AgentAttentionMentionListResponse: {
          type: "object",
          required: ["projectId", "filters", "items", "nextCursor"],
          properties: {
            projectId: { type: "string" },
            filters: {
              $ref: "#/components/schemas/AgentAttentionFilterEnvelope",
            },
            items: {
              type: "array",
              items: {
                $ref: "#/components/schemas/AgentAttentionMentionItem",
              },
            },
            nextCursor: {
              type: ["string", "null"],
              description:
                "Opaque cursor for the next page; null on the last page. Re-submit with the same order value.",
            },
          },
        },
        AgentAttentionAssignmentListResponse: {
          type: "object",
          required: ["projectId", "filters", "items", "nextCursor"],
          properties: {
            projectId: { type: "string" },
            filters: {
              $ref: "#/components/schemas/AgentAttentionFilterEnvelope",
            },
            items: {
              type: "array",
              items: {
                $ref: "#/components/schemas/AgentAttentionAssignmentItem",
              },
            },
            nextCursor: {
              type: ["string", "null"],
              description:
                "Opaque cursor for the next page; null on the last page. Re-submit with the same order value.",
            },
          },
        },
      },
      parameters: {
        ContentIfMatch: {
          name: "X-Content-If-Match", in: "header", required: false,
          description: "One exact strong ETag from the entity read. Weak tags, wildcard and lists return 400 edit-precondition-invalid; stale tags return 412 edit-conflict. Missing headers remain compatible in v1; standard If-Match returns 400 edit-precondition-transport to prevent CDN response rewriting. Live remains gated.",
          schema: { type: "string" },
        },
        ProjectId: {
          name: "projectId",
          in: "path",
          required: true,
          schema: {
            type: "string",
          },
        },
        EpicId: {
          name: "epicId",
          in: "path",
          required: true,
          schema: {
            type: "string",
          },
        },
        PhaseId: {
          name: "phaseId",
          in: "path",
          required: true,
          schema: {
            type: "string",
          },
        },
        EventId: {
          name: "eventId",
          in: "path",
          required: true,
          schema: {
            type: "string",
          },
        },
        TaskId: {
          name: "taskId",
          in: "path",
          required: true,
          schema: {
            type: "string",
          },
        },
        CommentId: {
          name: "commentId",
          in: "path",
          required: true,
          schema: {
            type: "string",
          },
        },
        CardId: {
          name: "cardId",
          in: "path",
          required: true,
          schema: {
            type: "string",
          },
        },
        AttachmentId: {
          name: "attachmentId",
          in: "path",
          required: true,
          schema: {
            type: "string",
          },
        },
        AgentTokenAuthorizationHeader: {
          name: "Authorization",
          in: "header",
          required: false,
          schema: {
            type: "string",
          },
          description:
            "Project API key header for token exchange. Example: `Authorization: ApiKey nda_public.secret`.",
        },
        AgentTokenApiKeyHeader: {
          name: "x-agent-api-key",
          in: "header",
          required: false,
          schema: {
            type: "string",
          },
          description: "Alternate project API key header for token exchange.",
        },
      },
    },
    paths: {
      "/api/auth/agent/runtime": {
        post: {
          ...buildOperationMetadata("POST", "/api/auth/agent/runtime"),
          security: [],
          requestBody: { required: true, content: { "application/json": { schema: {
            type: "object", required: ["operation", "projectId", "identityId", "proof"],
            properties: {
              operation: { type: "string", enum: ["pair", "start", "renew", "end"] },
              projectId: { type: "string" }, identityId: { type: "string" },
              proof: { type: "string", writeOnly: true, description: "Single-use pairing code for pair; otherwise the OS-vault-held device credential. Never expose to an AI client." },
              client: { type: "string", maxLength: 80, description: "Required for start; descriptive only." },
              sessionId: { type: "string", description: "Required for renew/end. Must belong to the exact device and identity." },
            },
          } } } },
          responses: {
            200: { description: "Paired device credential, bound session token, or session-ended acknowledgement. Cache-Control: no-store.", content: { "application/json": { schema: {
              type: "object", properties: {
                runtimeCredential: { type: "string", description: "Pair only: persist directly in OS vault." },
                accessToken: { type: "string", description: "Start/renew only: keep in trusted broker/launcher memory." },
                expiresInSeconds: { type: "integer", maximum: 300 }, sessionId: { type: "string" },
                deviceId: { type: "string" }, identityId: { type: "string" }, projectId: { type: "string" },
                scopes: { type: "array", items: { type: "string" } }, ended: { type: "boolean" },
                identityName: { type: "string", description: "Start/renew: current descriptive name, never an authentication proof." },
                descriptiveLabels: { type: "array", items: { type: "string" } },
                canMoveTasksToDone: { type: "boolean", description: "Current identity/device/session intersection, also requiring task:write." },
                sessionExpiresAt: { type: "string", format: "date-time" },
                deviceExpiresAt: { type: "string", format: "date-time" },
              },
            } } } },
            ...commonErrorResponses,
            429: { description: "Too many failed runtime authentication attempts." },
          },
        },
      },
      "/api/auth/agent/token": {
        post: {
          ...buildOperationMetadata("POST", "/api/auth/agent/token"),
          security: [{ ApiKeyAuthorization: [] }, { AgentApiKeyHeader: [] }],
          parameters: [
            { $ref: "#/components/parameters/AgentTokenAuthorizationHeader" },
            { $ref: "#/components/parameters/AgentTokenApiKeyHeader" },
          ],
          requestBody: {
            required: false,
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/TokenExchangeRequest",
                },
              },
            },
          },
          responses: {
            200: {
              description: "Bearer token issued",
              content: {
                "application/json": {
                  schema: {
                    $ref: "#/components/schemas/TokenExchangeResponse",
                  },
                },
              },
            },
            400: commonErrorResponses[400],
            401: commonErrorResponses[401],
          },
        },
      },
      "/api/projects/{projectId}": {
        get: {
          ...buildOperationMetadata("GET", "/api/projects/{projectId}"),
          security: [{ BearerAuth: [] }],
          parameters: [{ $ref: "#/components/parameters/ProjectId" }],
          responses: {
            200: {
              description: "Project summary returned",
              content: {
                "application/json": {
                  schema: {
                    $ref: "#/components/schemas/ProjectSummaryResponse",
                  },
                },
              },
            },
            ...commonErrorResponses,
          },
        },
      },
      "/api/projects/{projectId}/actors/search": {
        get: {
          ...buildOperationMetadata("GET", "/api/projects/{projectId}/actors/search"),
          security: [{ BearerAuth: [] }],
          parameters: [{ $ref: "#/components/parameters/ProjectId" }, { name: "query", in: "query", required: false, schema: { type: "string", default: "" }, description: "Trimmed case-insensitive query; one leading @ is removed. Empty returns ranked actors, at most 12." }],
          responses: { 200: { description: "Active actors; Cache-Control: no-store", content: { "application/json": { schema: { $ref: "#/components/schemas/ProjectActorSearchResponse" } } } }, ...commonErrorResponses },
        },
      },
      "/api/projects/{projectId}/tasks": {
        get: {
          ...buildOperationMetadata("GET", "/api/projects/{projectId}/tasks"),
          security: [{ BearerAuth: [] }],
          parameters: [
            { $ref: "#/components/parameters/ProjectId" },
            {
              name: "epicId",
              in: "query",
              required: false,
              schema: { type: "string" },
              description:
                "Return only tasks linked to this epic. An unknown epicId yields an empty list.",
            },
            {
              name: "label",
              in: "query",
              required: false,
              schema: { type: "string" },
              description:
                "Return only tasks carrying this label. Matching is case-insensitive on whole label values, never substrings. When both filters are present, they compose with AND.",
            },
            {
              name: "assignee",
              in: "query",
              required: false,
              schema: { type: "string", enum: ["self", "unassigned"] },
              description:
                "self returns tasks assigned to the calling principal (for agent tokens, the credential itself); unassigned returns tasks with no assignee. Composes with the other filters with AND.",
            },
            {
              name: "sort",
              in: "query",
              required: false,
              schema: { type: "string", enum: ["recent"] },
              description:
                "recent orders tasks by last update, newest first, and defaults limit to 50.",
            },
            {
              name: "limit",
              in: "query",
              required: false,
              schema: { type: "integer", minimum: 1, maximum: 200 },
              description:
                "Maximum number of tasks to return. Values are clamped to 1-200; non-numeric values return invalid-limit.",
            },
          ],
          responses: {
            200: {
              description: "Task list returned",
              content: {
                "application/json": {
                  schema: {
                    $ref: "#/components/schemas/TaskListResponse",
                  },
                },
              },
            },
            ...commonErrorResponses,
          },
        },
        post: {
          ...buildOperationMetadata("POST", "/api/projects/{projectId}/tasks"),
          security: [{ BearerAuth: [] }],
          parameters: [{ $ref: "#/components/parameters/ProjectId" }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/TaskCreateRequest",
                },
              },
            },
          },
          responses: {
            201: {
              description: "Task created",
              content: {
                "application/json": {
                  schema: {
                    $ref: "#/components/schemas/TaskCreateResponse",
                  },
                },
              },
            },
            ...commonErrorResponses,
          },
        },
      },
      "/api/projects/{projectId}/tasks/search": {
        get: {
          ...buildOperationMetadata("GET", "/api/projects/{projectId}/tasks/search"),
          security: [{ BearerAuth: [] }],
          parameters: [
            { $ref: "#/components/parameters/ProjectId" },
            {
              name: "q",
              in: "query",
              required: true,
              schema: { type: "string", minLength: 1, maxLength: 200 },
              description:
                "Case-insensitive substring to match against task text, mirroring the workspace search fields. Trimmed before matching.",
            },
            {
              name: "limit",
              in: "query",
              required: false,
              schema: { type: "integer", minimum: 1, maximum: 200 },
              description:
                "Maximum number of task ids to return. Values are clamped to 1-200; malformed or fractional values return invalid-limit. Agent credentials default to 50 when omitted.",
            },
          ],
          responses: {
            200: {
              description: "Matching task ids returned",
              content: {
                "application/json": {
                  schema: {
                    $ref: "#/components/schemas/TaskSearchResponse",
                  },
                },
              },
            },
            ...commonErrorResponses,
          },
        },
      },
      "/api/projects/{projectId}/tasks/bulk": {
        post: {
          ...buildOperationMetadata(
            "POST",
            "/api/projects/{projectId}/tasks/bulk"
          ),
          security: [{ BearerAuth: [] }],
          parameters: [{ $ref: "#/components/parameters/ProjectId" }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/TaskBulkRequest",
                },
              },
            },
          },
          responses: {
            200: {
              description: "Bulk operation results",
              content: {
                "application/json": {
                  schema: {
                    $ref: "#/components/schemas/TaskBulkResponse",
                  },
                },
              },
            },
            ...commonErrorResponses,
          },
        },
      },
      "/api/projects/{projectId}/epics": {
        get: {
          ...buildOperationMetadata("GET", "/api/projects/{projectId}/epics"),
          security: [{ BearerAuth: [] }],
          parameters: [
            { $ref: "#/components/parameters/ProjectId" },
            {
              name: "includeArchived",
              in: "query",
              required: false,
              schema: { type: "boolean" },
              description:
                "Include archived epics when true. Defaults to false so the list matches the dashboard's default epic presentation.",
            },
          ],
          responses: {
            200: {
              description: "Epic list returned",
              content: {
                "application/json": {
                  schema: {
                    $ref: "#/components/schemas/ProjectEpicListResponse",
                  },
                },
              },
            },
            ...commonErrorResponses,
          },
        },
        post: {
          ...buildOperationMetadata("POST", "/api/projects/{projectId}/epics"),
          security: [{ BearerAuth: [] }],
          parameters: [{ $ref: "#/components/parameters/ProjectId" }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/ProjectEpicCreateRequest",
                },
              },
            },
          },
          responses: {
            201: {
              description: "Epic created",
              content: {
                "application/json": {
                  schema: {
                    $ref: "#/components/schemas/ProjectEpicCreateResponse",
                  },
                },
              },
            },
            ...commonErrorResponses,
          },
        },
      },
      "/api/projects/{projectId}/epics/{epicId}": {
        patch: {
          ...buildOperationMetadata("PATCH", "/api/projects/{projectId}/epics/{epicId}"),
          security: [{ BearerAuth: [] }],
          parameters: [
            { $ref: "#/components/parameters/ProjectId" },
            { $ref: "#/components/parameters/EpicId" },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/ProjectEpicUpdateRequest",
                },
              },
            },
          },
          responses: {
            200: {
              description: "Epic updated",
              content: {
                "application/json": {
                  schema: {
                    $ref: "#/components/schemas/ProjectEpicUpdateResponse",
                  },
                },
              },
            },
            ...commonErrorResponses,
          },
        },
        delete: {
          ...buildOperationMetadata("DELETE", "/api/projects/{projectId}/epics/{epicId}"),
          security: [{ BearerAuth: [] }],
          parameters: [
            { $ref: "#/components/parameters/ProjectId" },
            { $ref: "#/components/parameters/EpicId" },
          ],
          responses: {
            200: {
              description: "Epic deleted",
              content: {
                "application/json": {
                  schema: {
                    $ref: "#/components/schemas/OkResponse",
                  },
                },
              },
            },
            ...commonErrorResponses,
          },
        },
      },
      "/api/projects/{projectId}/epics/{epicId}/archive": {
        post: {
          ...buildOperationMetadata("POST", "/api/projects/{projectId}/epics/{epicId}/archive"),
          security: [{ BearerAuth: [] }],
          parameters: [
            { $ref: "#/components/parameters/ProjectId" },
            { $ref: "#/components/parameters/EpicId" },
          ],
          responses: {
            200: {
              description: "Epic archived",
              content: {
                "application/json": {
                  schema: {
                    $ref: "#/components/schemas/ProjectEpicArchiveResponse",
                  },
                },
              },
            },
            ...commonErrorResponses,
          },
        },
        delete: {
          ...buildOperationMetadata("DELETE", "/api/projects/{projectId}/epics/{epicId}/archive"),
          security: [{ BearerAuth: [] }],
          parameters: [
            { $ref: "#/components/parameters/ProjectId" },
            { $ref: "#/components/parameters/EpicId" },
          ],
          responses: {
            200: {
              description: "Epic restored",
              content: {
                "application/json": {
                  schema: {
                    $ref: "#/components/schemas/ProjectEpicArchiveResponse",
                  },
                },
              },
            },
            ...commonErrorResponses,
          },
        },
      },
      "/api/projects/{projectId}/roadmap": {
        get: {
          ...buildOperationMetadata("GET", "/api/projects/{projectId}/roadmap"),
          security: [{ BearerAuth: [] }],
          parameters: [{ $ref: "#/components/parameters/ProjectId" }],
          responses: {
            200: {
              description: "Roadmap phases returned",
              content: {
                "application/json": {
                  schema: {
                    $ref: "#/components/schemas/RoadmapPhaseListResponse",
                  },
                },
              },
            },
            ...commonErrorResponses,
          },
        },
        post: {
          ...buildOperationMetadata("POST", "/api/projects/{projectId}/roadmap"),
          security: [{ BearerAuth: [] }],
          parameters: [{ $ref: "#/components/parameters/ProjectId" }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/RoadmapPhaseCreateRequest",
                },
              },
            },
          },
          responses: {
            201: {
              description: "Roadmap phase created",
              content: {
                "application/json": {
                  schema: {
                    $ref: "#/components/schemas/RoadmapPhaseCreateResponse",
                  },
                },
              },
            },
            ...commonErrorResponses,
          },
        },
      },
      "/api/projects/{projectId}/roadmap/phases/{phaseId}": {
        patch: {
          ...buildOperationMetadata(
            "PATCH",
            "/api/projects/{projectId}/roadmap/phases/{phaseId}"
          ),
          security: [{ BearerAuth: [] }],
          parameters: [
            { $ref: "#/components/parameters/ProjectId" },
            { $ref: "#/components/parameters/PhaseId" },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/RoadmapPhaseUpdateRequest",
                },
              },
            },
          },
          responses: {
            200: {
              description: "Roadmap phase updated",
              content: {
                "application/json": {
                  schema: {
                    $ref: "#/components/schemas/RoadmapPhaseUpdateResponse",
                  },
                },
              },
            },
            ...commonErrorResponses,
          },
        },
        delete: {
          ...buildOperationMetadata(
            "DELETE",
            "/api/projects/{projectId}/roadmap/phases/{phaseId}"
          ),
          security: [{ BearerAuth: [] }],
          parameters: [
            { $ref: "#/components/parameters/ProjectId" },
            { $ref: "#/components/parameters/PhaseId" },
          ],
          responses: {
            200: {
              description: "Roadmap phase deleted",
              content: {
                "application/json": {
                  schema: {
                    $ref: "#/components/schemas/OkResponse",
                  },
                },
              },
            },
            ...commonErrorResponses,
          },
        },
      },
      "/api/projects/{projectId}/roadmap/phases/{phaseId}/events": {
        post: {
          ...buildOperationMetadata(
            "POST",
            "/api/projects/{projectId}/roadmap/phases/{phaseId}/events"
          ),
          security: [{ BearerAuth: [] }],
          parameters: [
            { $ref: "#/components/parameters/ProjectId" },
            { $ref: "#/components/parameters/PhaseId" },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/RoadmapEventCreateRequest",
                },
              },
            },
          },
          responses: {
            201: {
              description: "Roadmap event created",
              content: {
                "application/json": {
                  schema: {
                    $ref: "#/components/schemas/RoadmapEventMutationResponse",
                  },
                },
              },
            },
            ...commonErrorResponses,
          },
        },
      },
      "/api/projects/{projectId}/roadmap/events/{eventId}": {
        patch: {
          ...buildOperationMetadata(
            "PATCH",
            "/api/projects/{projectId}/roadmap/events/{eventId}"
          ),
          security: [{ BearerAuth: [] }],
          parameters: [
            { $ref: "#/components/parameters/ProjectId" },
            { $ref: "#/components/parameters/EventId" },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/RoadmapEventUpdateRequest",
                },
              },
            },
          },
          responses: {
            200: {
              description: "Roadmap event updated",
              content: {
                "application/json": {
                  schema: {
                    $ref: "#/components/schemas/RoadmapEventMutationResponse",
                  },
                },
              },
            },
            ...commonErrorResponses,
          },
        },
        delete: {
          ...buildOperationMetadata(
            "DELETE",
            "/api/projects/{projectId}/roadmap/events/{eventId}"
          ),
          security: [{ BearerAuth: [] }],
          parameters: [
            { $ref: "#/components/parameters/ProjectId" },
            { $ref: "#/components/parameters/EventId" },
          ],
          responses: {
            200: {
              description: "Roadmap event deleted",
              content: {
                "application/json": {
                  schema: {
                    $ref: "#/components/schemas/RoadmapEventDeleteResponse",
                  },
                },
              },
            },
            ...commonErrorResponses,
          },
        },
      },
      "/api/projects/{projectId}/roadmap/phases/reorder": {
        post: {
          ...buildOperationMetadata(
            "POST",
            "/api/projects/{projectId}/roadmap/phases/reorder"
          ),
          security: [{ BearerAuth: [] }],
          parameters: [{ $ref: "#/components/parameters/ProjectId" }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/RoadmapPhaseReorderRequest",
                },
              },
            },
          },
          responses: {
            200: {
              description: "Roadmap phase ordering persisted",
              content: {
                "application/json": {
                  schema: {
                    $ref: "#/components/schemas/OkResponse",
                  },
                },
              },
            },
            ...commonErrorResponses,
          },
        },
      },
      "/api/projects/{projectId}/roadmap/events/reorder": {
        post: {
          ...buildOperationMetadata(
            "POST",
            "/api/projects/{projectId}/roadmap/events/reorder"
          ),
          security: [{ BearerAuth: [] }],
          parameters: [{ $ref: "#/components/parameters/ProjectId" }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/RoadmapEventReorderRequest",
                },
              },
            },
          },
          responses: {
            200: {
              description: "Roadmap event ordering persisted",
              content: {
                "application/json": {
                  schema: {
                    $ref: "#/components/schemas/OkResponse",
                  },
                },
              },
            },
            ...commonErrorResponses,
          },
        },
      },
      "/api/projects/{projectId}/roadmap/events/move": {
        post: {
          ...buildOperationMetadata("POST", "/api/projects/{projectId}/roadmap/events/move"),
          security: [{ BearerAuth: [] }],
          parameters: [{ $ref: "#/components/parameters/ProjectId" }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/RoadmapEventMoveRequest",
                },
              },
            },
          },
          responses: {
            200: {
              description: "Roadmap event moved",
              content: {
                "application/json": {
                  schema: {
                    $ref: "#/components/schemas/OkResponse",
                  },
                },
              },
            },
            ...commonErrorResponses,
          },
        },
      },
      "/api/projects/{projectId}/meeting-notes": {
        post: {
          ...buildOperationMetadata("POST", "/api/projects/{projectId}/meeting-notes"),
          security: [{ BearerAuth: [] }],
          parameters: [{ $ref: "#/components/parameters/ProjectId" }],
          requestBody: { required: true, content: { "application/json": { schema: { ...meetingBody, required: ["title"] } } } },
          responses: { 201: meetingResponse, ...commonErrorResponses },
        },
        get: {
          ...buildOperationMetadata(
            "GET",
            "/api/projects/{projectId}/meeting-notes"
          ),
          security: [{ BearerAuth: [] }],
          parameters: [
            { $ref: "#/components/parameters/ProjectId" },
            {
              name: "q",
              in: "query",
              required: false,
              schema: { type: "string" },
              description: "Optional text search across meeting content and todos.",
            },
          ],
          responses: {
            200: {
              description: "Meeting notes and accountable todos returned",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    required: ["notes"],
                    properties: {
                      notes: {
                        type: "array",
                        items: {
                          type: "object",
                          additionalProperties: true,
                          required: ["id", "projectId", "title", "actions"],
                          properties: {
                            id: { type: "string" },
                            projectId: { type: "string" },
                            title: { type: "string" },
                            actions: {
                              type: "array",
                              items: {
                                type: "object",
                                additionalProperties: true,
                                required: [
                                  "id",
                                  "content",
                                  "completedAt",
                                  "creator",
                                  "assignee",
                                  "assignedBy",
                                  "assignedAt",
                                  "completedBy",
                                ],
                                properties: {
                                  id: { type: "string" },
                                  content: { type: "string" },
                                  completedAt: { type: ["string", "null"], format: "date-time" },
                                  creator: { type: ["object", "null"], additionalProperties: true },
                                  assignee: { type: ["object", "null"], additionalProperties: true },
                                  assignedBy: { type: ["object", "null"], additionalProperties: true },
                                  assignedAt: { type: ["string", "null"], format: "date-time" },
                                  completedBy: { type: ["object", "null"], additionalProperties: true },
                                },
                              },
                            },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
            ...commonErrorResponses,
          },
        },
      },
      "/api/projects/{projectId}/meeting-notes/{noteId}": {
        get: {
          ...buildOperationMetadata("GET", "/api/projects/{projectId}/meeting-notes/{noteId}"),
          security: [{ BearerAuth: [] }],
          parameters: [{ $ref: "#/components/parameters/ProjectId" }, { name: "noteId", in: "path", required: true, schema: { type: "string" } }],
          responses: { 200: meetingResponse, ...commonErrorResponses },
        },
        patch: {
          ...buildOperationMetadata("PATCH", "/api/projects/{projectId}/meeting-notes/{noteId}"),
          security: [{ BearerAuth: [] }],
          parameters: [{ $ref: "#/components/parameters/ProjectId" }, { name: "noteId", in: "path", required: true, schema: { type: "string" } }],
          requestBody: { required: true, content: { "application/json": { schema: meetingBody } } },
          responses: { 200: meetingResponse, ...commonErrorResponses },
        },
        delete: {
          ...buildOperationMetadata("DELETE", "/api/projects/{projectId}/meeting-notes/{noteId}"),
          security: [{ BearerAuth: [] }],
          parameters: [{ $ref: "#/components/parameters/ProjectId" }, { name: "noteId", in: "path", required: true, schema: { type: "string" } }],
          responses: { 200: { description: "Meeting note deleted", content: { "application/json": { schema: { $ref: "#/components/schemas/OkResponse" } } } }, ...commonErrorResponses },
        },
      },
      "/api/projects/{projectId}/meeting-notes/{noteId}/actions/{actionId}": {
        patch: {
          ...buildOperationMetadata(
            "PATCH",
            "/api/projects/{projectId}/meeting-notes/{noteId}/actions/{actionId}"
          ),
          security: [{ BearerAuth: [] }],
          parameters: [
            { $ref: "#/components/parameters/ProjectId" },
            {
              name: "noteId",
              in: "path",
              required: true,
              schema: { type: "string" },
            },
            {
              name: "actionId",
              in: "path",
              required: true,
              schema: { type: "string" },
            },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  oneOf: [
                    {
                      type: "object",
                      required: ["completed"],
                      additionalProperties: false,
                      properties: { completed: { type: "boolean" } },
                    },
                    {
                      type: "object",
                      required: ["assignee"],
                      additionalProperties: false,
                      properties: {
                        assignee: {
                          description:
                            "Active project member (human) or assignable agent credential; revoked and expired credentials are rejected.",
                          oneOf: [
                            { type: "null" },
                            {
                              type: "object",
                              required: ["kind", "id"],
                              additionalProperties: false,
                              properties: {
                                kind: { type: "string", enum: ["human", "agent"] },
                                id: { type: "string" },
                              },
                            },
                          ],
                        },
                      },
                    },
                  ],
                },
              },
            },
          },
          responses: {
            200: {
              description: "Meeting todo updated with actor attribution",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    required: ["note"],
                    properties: {
                      note: { type: "object", additionalProperties: true },
                    },
                  },
                },
              },
            },
            ...commonErrorResponses,
          },
        },
      },
      "/api/projects/{projectId}/tasks/{taskId}": {
        get: {
          ...buildOperationMetadata("GET", "/api/projects/{projectId}/tasks/{taskId}"),
          security: [{ BearerAuth: [] }],
          parameters: [
            { $ref: "#/components/parameters/ProjectId" },
            { $ref: "#/components/parameters/TaskId" },
          ],
          responses: {
            200: {
              description: "Task read",
              headers: contentEtagHeaders,
              content: {
                "application/json": {
                  schema: {
                    $ref: "#/components/schemas/TaskReadResponse",
                  },
                },
              },
            },
            ...commonErrorResponses,
          },
        },
        patch: {
          ...buildOperationMetadata("PATCH", "/api/projects/{projectId}/tasks/{taskId}"),
          security: [{ BearerAuth: [] }],
          parameters: [
            { $ref: "#/components/parameters/ProjectId" },
            { $ref: "#/components/parameters/TaskId" },
            { $ref: "#/components/parameters/ContentIfMatch" },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/TaskUpdateRequest",
                },
              },
            },
          },
          responses: {
            200: {
              description: "Task updated",
              headers: contentEtagHeaders,
              content: {
                "application/json": {
                  schema: {
                    $ref: "#/components/schemas/TaskUpdateResponse",
                  },
                },
              },
            },
            412: editConflictResponse,
            ...commonErrorResponses,
          },
        },
        delete: {
          ...buildOperationMetadata("DELETE", "/api/projects/{projectId}/tasks/{taskId}"),
          security: [{ BearerAuth: [] }],
          parameters: [
            { $ref: "#/components/parameters/ProjectId" },
            { $ref: "#/components/parameters/TaskId" },
          ],
          responses: {
            200: {
              description: "Task deleted",
              content: {
                "application/json": {
                  schema: {
                    $ref: "#/components/schemas/OkResponse",
                  },
                },
              },
            },
            ...commonErrorResponses,
          },
        },
      },
      "/api/projects/{projectId}/tasks/{taskId}/status": {
        post: {
          ...buildOperationMetadata(
            "POST",
            "/api/projects/{projectId}/tasks/{taskId}/status"
          ),
          security: [{ BearerAuth: [] }],
          parameters: [
            { $ref: "#/components/parameters/ProjectId" },
            { $ref: "#/components/parameters/TaskId" },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/TaskStatusTransitionRequest",
                },
              },
            },
          },
          responses: {
            200: {
              description: "Task status updated",
              content: {
                "application/json": {
                  schema: {
                    $ref: "#/components/schemas/TaskStatusTransitionResponse",
                  },
                },
              },
            },
            ...commonErrorResponses,
          },
        },
      },
      "/api/projects/{projectId}/tasks/{taskId}/comments": {
        get: {
          ...buildOperationMetadata(
            "GET",
            "/api/projects/{projectId}/tasks/{taskId}/comments"
          ),
          security: [{ BearerAuth: [] }],
          parameters: [
            { $ref: "#/components/parameters/ProjectId" },
            { $ref: "#/components/parameters/TaskId" },
          ],
          responses: {
            200: {
              description: "Task comments returned",
              content: {
                "application/json": {
                  schema: {
                    $ref: "#/components/schemas/TaskCommentListResponse",
                  },
                },
              },
            },
            ...commonErrorResponses,
          },
        },
        post: {
          ...buildOperationMetadata(
            "POST",
            "/api/projects/{projectId}/tasks/{taskId}/comments"
          ),
          security: [{ BearerAuth: [] }],
          parameters: [
            { $ref: "#/components/parameters/ProjectId" },
            { $ref: "#/components/parameters/TaskId" },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/TaskCommentCreateRequest",
                },
              },
            },
          },
          responses: {
            201: {
              description: "Task comment created",
              content: {
                "application/json": {
                  schema: {
                    $ref: "#/components/schemas/TaskCommentCreateResponse",
                  },
                },
              },
            },
            ...commonErrorResponses,
          },
        },
      },
      "/api/projects/{projectId}/tasks/{taskId}/comments/{commentId}": {
        patch: {
          ...buildOperationMetadata(
            "PATCH",
            "/api/projects/{projectId}/tasks/{taskId}/comments/{commentId}"
          ),
          security: [{ BearerAuth: [] }],
          parameters: [
            { $ref: "#/components/parameters/ProjectId" },
            { $ref: "#/components/parameters/TaskId" },
            { $ref: "#/components/parameters/CommentId" },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/TaskCommentUpdateRequest",
                },
              },
            },
          },
          responses: {
            200: {
              description: "Task comment updated",
              content: {
                "application/json": {
                  schema: {
                    $ref: "#/components/schemas/TaskCommentUpdateResponse",
                  },
                },
              },
            },
            ...commonErrorResponses,
          },
        },
      },
      "/api/projects/{projectId}/tasks/{taskId}/comments/{commentId}/reactions": {
        get: {
          ...buildOperationMetadata("GET", "/api/projects/{projectId}/tasks/{taskId}/comments/{commentId}/reactions"),
          security: [{ BearerAuth: [] }],
          parameters: [{ $ref: "#/components/parameters/ProjectId" }, { $ref: "#/components/parameters/TaskId" }, { $ref: "#/components/parameters/CommentId" }],
          responses: { 200: { description: "Current grouped reactions", content: { "application/json": { schema: { $ref: "#/components/schemas/TaskReactionResponse" } } } }, ...commonErrorResponses },
        },
        post: {
          ...buildOperationMetadata("POST", "/api/projects/{projectId}/tasks/{taskId}/comments/{commentId}/reactions"),
          security: [{ BearerAuth: [] }],
          parameters: [{ $ref: "#/components/parameters/ProjectId" }, { $ref: "#/components/parameters/TaskId" }, { $ref: "#/components/parameters/CommentId" }],
          requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["emoji"], properties: { emoji: { type: "string", minLength: 1, maxLength: 32, description: "Trimmed nonempty string, at most 32 UTF-16 code units." } } } } } },
          responses: { 200: { description: "Current grouped reactions", content: { "application/json": { schema: { $ref: "#/components/schemas/TaskReactionResponse" } } } }, ...commonErrorResponses },
        },
      },
      "/api/projects/{projectId}/tasks/{taskId}/comments/{commentId}/reactions/{reactionId}": {
        delete: {
          ...buildOperationMetadata("DELETE", "/api/projects/{projectId}/tasks/{taskId}/comments/{commentId}/reactions/{reactionId}"),
          security: [{ BearerAuth: [] }],
          parameters: [{ $ref: "#/components/parameters/ProjectId" }, { $ref: "#/components/parameters/TaskId" }, { $ref: "#/components/parameters/CommentId" }, { name: "reactionId", in: "path", required: true, schema: { type: "string" } }],
          responses: { 200: { description: "Current grouped reactions", content: { "application/json": { schema: { $ref: "#/components/schemas/TaskReactionResponse" } } } }, ...commonErrorResponses },
        },
      },
      "/api/projects/{projectId}/tasks/reorder": {
        post: {
          ...buildOperationMetadata("POST", "/api/projects/{projectId}/tasks/reorder"),
          security: [{ BearerAuth: [] }],
          parameters: [{ $ref: "#/components/parameters/ProjectId" }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/TaskReorderRequest",
                },
              },
            },
          },
          responses: {
            200: {
              description: "Task ordering persisted",
              content: {
                "application/json": {
                  schema: {
                    $ref: "#/components/schemas/OkResponse",
                  },
                },
              },
            },
            ...commonErrorResponses,
          },
        },
      },
      "/api/projects/{projectId}/tasks/{taskId}/archive": {
        post: {
          ...buildOperationMetadata("POST", "/api/projects/{projectId}/tasks/{taskId}/archive"),
          security: [{ BearerAuth: [] }],
          parameters: [
            { $ref: "#/components/parameters/ProjectId" },
            { $ref: "#/components/parameters/TaskId" },
          ],
          responses: {
            200: {
              description: "Task archived",
              content: {
                "application/json": {
                  schema: {
                    $ref: "#/components/schemas/ArchiveTaskResponse",
                  },
                },
              },
            },
            ...commonErrorResponses,
          },
        },
        delete: {
          ...buildOperationMetadata("DELETE", "/api/projects/{projectId}/tasks/{taskId}/archive"),
          security: [{ BearerAuth: [] }],
          parameters: [
            { $ref: "#/components/parameters/ProjectId" },
            { $ref: "#/components/parameters/TaskId" },
          ],
          responses: {
            200: {
              description: "Task unarchived",
              content: {
                "application/json": {
                  schema: {
                    $ref: "#/components/schemas/OkResponse",
                  },
                },
              },
            },
            ...commonErrorResponses,
          },
        },
      },
      "/api/projects/{projectId}/tasks/{taskId}/attachments": {
        post: {
          ...buildOperationMetadata("POST", "/api/projects/{projectId}/tasks/{taskId}/attachments"),
          security: [{ BearerAuth: [] }],
          parameters: [{ $ref: "#/components/parameters/ProjectId" }, { $ref: "#/components/parameters/TaskId" }],
          requestBody: { required: true, content: { "multipart/form-data": { schema: { $ref: "#/components/schemas/TaskAttachmentFormRequest" } } } },
          responses: { 200: { description: "Attributed attachment created", content: { "application/json": { schema: { type: "object", required: ["attachment"], properties: { attachment: { $ref: "#/components/schemas/AttachmentRecord" } } } } } }, ...commonErrorResponses },
        },
      },
      "/api/projects/{projectId}/tasks/{taskId}/attachments/upload-url": {
        post: {
          ...buildOperationMetadata(
            "POST",
            "/api/projects/{projectId}/tasks/{taskId}/attachments/upload-url"
          ),
          security: [{ BearerAuth: [] }],
          parameters: [
            { $ref: "#/components/parameters/ProjectId" },
            { $ref: "#/components/parameters/TaskId" },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/AttachmentUploadTargetRequest",
                },
              },
            },
          },
          responses: {
            200: {
              description: "Signed upload target returned",
              content: {
                "application/json": {
                  schema: {
                    $ref: "#/components/schemas/AttachmentUploadTargetResponse",
                  },
                },
              },
            },
            ...commonErrorResponses,
          },
        },
      },
      "/api/projects/{projectId}/tasks/{taskId}/attachments/direct": {
        post: {
          ...buildOperationMetadata(
            "POST",
            "/api/projects/{projectId}/tasks/{taskId}/attachments/direct"
          ),
          security: [{ BearerAuth: [] }],
          parameters: [
            { $ref: "#/components/parameters/ProjectId" },
            { $ref: "#/components/parameters/TaskId" },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  allOf: [
                    { $ref: "#/components/schemas/AttachmentDirectFinalizeRequest" },
                    { type: "object", properties: { isCommentDraft: { type: "boolean", default: false, description: "Keep the upload private to this human or credential until atomic comment binding. Use the exact storageKey returned to this actor; another actor cannot finalize or clean it up." } } },
                  ],
                },
              },
            },
          },
          responses: {
            200: {
              description: "Attachment attached to task",
              content: {
                "application/json": {
                  schema: {
                    $ref: "#/components/schemas/AttachmentDirectFinalizeResponse",
                  },
                },
              },
            },
            ...commonErrorResponses,
          },
        },
      },
      "/api/projects/{projectId}/tasks/{taskId}/attachments/direct/cleanup": {
        post: {
          ...buildOperationMetadata(
            "POST",
            "/api/projects/{projectId}/tasks/{taskId}/attachments/direct/cleanup"
          ),
          security: [{ BearerAuth: [] }],
          parameters: [
            { $ref: "#/components/parameters/ProjectId" },
            { $ref: "#/components/parameters/TaskId" },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/AttachmentDirectCleanupRequest",
                },
              },
            },
          },
          responses: {
            200: {
              description: "Uploaded object cleaned up",
              content: {
                "application/json": {
                  schema: {
                    $ref: "#/components/schemas/OkResponse",
                  },
                },
              },
            },
            ...commonErrorResponses,
          },
        },
      },
      "/api/projects/{projectId}/tasks/{taskId}/attachments/{attachmentId}": {
        delete: {
          ...buildOperationMetadata(
            "DELETE",
            "/api/projects/{projectId}/tasks/{taskId}/attachments/{attachmentId}"
          ),
          security: [{ BearerAuth: [] }],
          parameters: [
            { $ref: "#/components/parameters/ProjectId" },
            { $ref: "#/components/parameters/TaskId" },
            { $ref: "#/components/parameters/AttachmentId" },
          ],
          responses: {
            200: {
              description: "Task attachment deleted",
              content: {
                "application/json": {
                  schema: {
                    $ref: "#/components/schemas/OkResponse",
                  },
                },
              },
            },
            ...commonErrorResponses,
          },
        },
      },
      "/api/projects/{projectId}/tasks/{taskId}/attachments/{attachmentId}/download": {
        get: {
          ...buildOperationMetadata(
            "GET",
            "/api/projects/{projectId}/tasks/{taskId}/attachments/{attachmentId}/download"
          ),
          security: [{ BearerAuth: [] }],
          parameters: [
            { $ref: "#/components/parameters/ProjectId" },
            { $ref: "#/components/parameters/TaskId" },
            { $ref: "#/components/parameters/AttachmentId" },
          ],
          responses: {
            200: {
              description: "Attachment bytes returned inline or as a proxied response",
              content: {
                "application/octet-stream": {
                  schema: {
                    type: "string",
                    format: "binary",
                  },
                },
              },
            },
            307: {
              description: "Temporary redirect to a signed storage URL",
            },
            ...commonErrorResponses,
          },
        },
      },
      "/api/projects/{projectId}/context-cards": {
        get: {
          ...buildOperationMetadata("GET", "/api/projects/{projectId}/context-cards"),
          security: [{ BearerAuth: [] }],
          parameters: [{ $ref: "#/components/parameters/ProjectId" }],
          responses: {
            200: {
              description: "Context cards returned",
              content: {
                "application/json": {
                  schema: {
                    $ref: "#/components/schemas/ContextCardListResponse",
                  },
                },
              },
            },
            ...commonErrorResponses,
          },
        },
        post: {
          ...buildOperationMetadata("POST", "/api/projects/{projectId}/context-cards"),
          security: [{ BearerAuth: [] }],
          parameters: [{ $ref: "#/components/parameters/ProjectId" }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/ContextCardCreateRequest",
                },
              },
            },
          },
          responses: {
            201: {
              description: "Context card created",
              content: {
                "application/json": {
                  schema: {
                    $ref: "#/components/schemas/ContextCardCreateResponse",
                  },
                },
              },
            },
            ...commonErrorResponses,
          },
        },
      },
      "/api/projects/{projectId}/context-cards/{cardId}": {
        get: {
          ...buildOperationMetadata("GET", "/api/projects/{projectId}/context-cards/{cardId}"),
          security: [{ BearerAuth: [] }],
          parameters: [{ $ref: "#/components/parameters/ProjectId" }, { $ref: "#/components/parameters/CardId" }],
          responses: {
            200: { description: "Context card read", headers: contentEtagHeaders, content: { "application/json": { schema: {
              type: "object", required: ["card"], properties: { card: { $ref: "#/components/schemas/ContextCardDetail" } },
            } } } },
            ...commonErrorResponses,
          },
        },
        patch: {
          ...buildOperationMetadata("PATCH", "/api/projects/{projectId}/context-cards/{cardId}"),
          security: [{ BearerAuth: [] }],
          parameters: [
            { $ref: "#/components/parameters/ProjectId" },
            { $ref: "#/components/parameters/CardId" },
            { $ref: "#/components/parameters/ContentIfMatch" },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/ContextCardUpdateRequest",
                },
              },
            },
          },
          responses: {
            200: {
              description: "Context card updated",
              headers: contentEtagHeaders,
              content: {
                "application/json": {
                  schema: {
                    $ref: "#/components/schemas/OkResponse",
                  },
                },
              },
            },
            412: editConflictResponse,
            ...commonErrorResponses,
          },
        },
        delete: {
          ...buildOperationMetadata("DELETE", "/api/projects/{projectId}/context-cards/{cardId}"),
          security: [{ BearerAuth: [] }],
          parameters: [
            { $ref: "#/components/parameters/ProjectId" },
            { $ref: "#/components/parameters/CardId" },
          ],
          responses: {
            200: {
              description: "Context card deleted",
              content: {
                "application/json": {
                  schema: {
                    $ref: "#/components/schemas/OkResponse",
                  },
                },
              },
            },
            ...commonErrorResponses,
          },
        },
      },
      "/api/projects/{projectId}/context-cards/{cardId}/attachments/upload-url": {
        post: {
          ...buildOperationMetadata(
            "POST",
            "/api/projects/{projectId}/context-cards/{cardId}/attachments/upload-url"
          ),
          security: [{ BearerAuth: [] }],
          parameters: [
            { $ref: "#/components/parameters/ProjectId" },
            { $ref: "#/components/parameters/CardId" },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/AttachmentUploadTargetRequest",
                },
              },
            },
          },
          responses: {
            200: {
              description: "Signed upload target returned",
              content: {
                "application/json": {
                  schema: {
                    $ref: "#/components/schemas/AttachmentUploadTargetResponse",
                  },
                },
              },
            },
            ...commonErrorResponses,
          },
        },
      },
      "/api/projects/{projectId}/context-cards/{cardId}/attachments/direct": {
        post: {
          ...buildOperationMetadata(
            "POST",
            "/api/projects/{projectId}/context-cards/{cardId}/attachments/direct"
          ),
          security: [{ BearerAuth: [] }],
          parameters: [
            { $ref: "#/components/parameters/ProjectId" },
            { $ref: "#/components/parameters/CardId" },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/AttachmentDirectFinalizeRequest",
                },
              },
            },
          },
          responses: {
            200: {
              description: "Attachment attached to context card",
              content: {
                "application/json": {
                  schema: {
                    $ref: "#/components/schemas/AttachmentDirectFinalizeResponse",
                  },
                },
              },
            },
            ...commonErrorResponses,
          },
        },
      },
      "/api/projects/{projectId}/context-cards/{cardId}/attachments/direct/cleanup": {
        post: {
          ...buildOperationMetadata(
            "POST",
            "/api/projects/{projectId}/context-cards/{cardId}/attachments/direct/cleanup"
          ),
          security: [{ BearerAuth: [] }],
          parameters: [
            { $ref: "#/components/parameters/ProjectId" },
            { $ref: "#/components/parameters/CardId" },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/AttachmentDirectCleanupRequest",
                },
              },
            },
          },
          responses: {
            200: {
              description: "Uploaded object cleaned up",
              content: {
                "application/json": {
                  schema: {
                    $ref: "#/components/schemas/OkResponse",
                  },
                },
              },
            },
            ...commonErrorResponses,
          },
        },
      },
      "/api/projects/{projectId}/context-cards/{cardId}/attachments/{attachmentId}": {
        delete: {
          ...buildOperationMetadata(
            "DELETE",
            "/api/projects/{projectId}/context-cards/{cardId}/attachments/{attachmentId}"
          ),
          security: [{ BearerAuth: [] }],
          parameters: [
            { $ref: "#/components/parameters/ProjectId" },
            { $ref: "#/components/parameters/CardId" },
            { $ref: "#/components/parameters/AttachmentId" },
          ],
          responses: {
            200: {
              description: "Context attachment deleted",
              content: {
                "application/json": {
                  schema: {
                    $ref: "#/components/schemas/OkResponse",
                  },
                },
              },
            },
            ...commonErrorResponses,
          },
        },
      },
      "/api/projects/{projectId}/context-cards/{cardId}/attachments/{attachmentId}/download": {
        get: {
          ...buildOperationMetadata(
            "GET",
            "/api/projects/{projectId}/context-cards/{cardId}/attachments/{attachmentId}/download"
          ),
          security: [{ BearerAuth: [] }],
          parameters: [
            { $ref: "#/components/parameters/ProjectId" },
            { $ref: "#/components/parameters/CardId" },
            { $ref: "#/components/parameters/AttachmentId" },
          ],
          responses: {
            200: {
              description: "Attachment bytes returned inline or as a proxied response",
              content: {
                "application/octet-stream": {
                  schema: {
                    type: "string",
                    format: "binary",
                  },
                },
              },
            },
            307: {
              description: "Temporary redirect to a signed storage URL",
            },
            ...commonErrorResponses,
          },
        },
      },
      "/api/projects/{projectId}/agent-attention/mentions": {
        get: {
          ...buildOperationMetadata(
            "GET",
            "/api/projects/{projectId}/agent-attention/mentions"
          ),
          security: [{ BearerAuth: [] }],
          parameters: [
            { $ref: "#/components/parameters/ProjectId" },
            {
              name: "eventType",
              in: "query",
              required: false,
              schema: { type: "string", enum: ["mention"] },
              description:
                "Only mention events are exposed on this endpoint; any other value returns agent-attention-invalid-filter.",
            },
            {
              name: "artifactType",
              in: "query",
              required: false,
              schema: { type: "string", enum: ["task_comment"] },
              description: "Mentions always originate from task comments.",
            },
            {
              name: "since",
              in: "query",
              required: false,
              schema: { type: "string", format: "date-time" },
              description:
                "Only return events whose occurredAt is at or after this timestamp. Use the last processed occurredAt for incremental polling.",
            },
            {
              name: "until",
              in: "query",
              required: false,
              schema: { type: "string", format: "date-time" },
              description: "Only return events whose occurredAt is at or before this timestamp.",
            },
            {
              name: "limit",
              in: "query",
              required: false,
              schema: {
                type: "integer",
                minimum: 1,
                maximum: AGENT_ATTENTION_MAX_LIMIT,
                default: AGENT_ATTENTION_DEFAULT_LIMIT,
              },
              description: "Page size. Values outside the allowed range return agent-attention-invalid-filter.",
            },
            {
              name: "order",
              in: "query",
              required: false,
              schema: {
                type: "string",
                enum: AGENT_ATTENTION_ORDERS,
                default: "desc",
              },
              description: "Newest-first (desc) by default; use asc for incremental polling.",
            },
            {
              name: "cursor",
              in: "query",
              required: false,
              schema: { type: "string" },
              description:
                "Opaque cursor from a previous page's nextCursor. Must be re-submitted with the same order value; invalid or mismatched cursors return agent-attention-invalid-cursor.",
            },
          ],
          responses: {
            200: {
              description: "Mention event page returned",
              content: {
                "application/json": {
                  schema: {
                    $ref: "#/components/schemas/AgentAttentionMentionListResponse",
                  },
                  examples: {
                    commentMention: {
                      summary: "A task comment that tagged the calling credential",
                      value: {
                        projectId: AGENT_PROJECT_ID_PLACEHOLDER,
                        filters: {
                          eventType: null,
                          artifactType: null,
                          state: null,
                          since: null,
                          until: null,
                          limit: AGENT_ATTENTION_DEFAULT_LIMIT,
                          order: "desc",
                          cursor: null,
                        },
                        items: [
                          {
                            id: "mention:cm0mention000001",
                            eventType: "mention",
                            projectId: AGENT_PROJECT_ID_PLACEHOLDER,
                            occurredAt: "2026-09-12T10:00:00.000Z",
                            artifact: {
                              type: "task_comment",
                              id: "cm0comment000001",
                              taskId: "cm0task000001",
                              taskTitle: "Prepare release checklist",
                            },
                            summary:
                              'owner mentioned Release bot in a comment on "Prepare release checklist"',
                            actor: {
                              kind: "human",
                              id: "user_123",
                              displayName: "owner",
                              usernameTag: "owner#0007",
                            },
                            currentState: {
                              status: "In Progress",
                              archivedAt: null,
                            },
                          },
                        ],
                        nextCursor: null,
                      },
                    },
                  },
                },
              },
            },
            ...commonErrorResponses,
          },
        },
      },
      "/api/projects/{projectId}/agent-attention/assignments": {
        get: {
          ...buildOperationMetadata(
            "GET",
            "/api/projects/{projectId}/agent-attention/assignments"
          ),
          security: [{ BearerAuth: [] }],
          parameters: [
            { $ref: "#/components/parameters/ProjectId" },
            {
              name: "eventType",
              in: "query",
              required: false,
              schema: { type: "string", enum: ["assignment"] },
              description:
                "Only assignment events are exposed on this endpoint; any other value returns agent-attention-invalid-filter.",
            },
            {
              name: "artifactType",
              in: "query",
              required: false,
              schema: { type: "string", enum: ["task", "meeting_todo"] },
              description: "Restrict to task assignments or meeting to-do assignments.",
            },
            {
              name: "state",
              in: "query",
              required: false,
              schema: {
                type: "string",
                enum: AGENT_ATTENTION_ASSIGNMENT_STATES,
              },
              description:
                "active for open work (non-Done tasks, open to-dos), completed for Done tasks and completed to-dos.",
            },
            {
              name: "since",
              in: "query",
              required: false,
              schema: { type: "string", format: "date-time" },
              description:
                "Only return assignments whose occurredAt is at or after this timestamp. Assignments with a null occurredAt are only included when no since/until bound is set and sort as oldest.",
            },
            {
              name: "until",
              in: "query",
              required: false,
              schema: { type: "string", format: "date-time" },
              description: "Only return assignments whose occurredAt is at or before this timestamp.",
            },
            {
              name: "limit",
              in: "query",
              required: false,
              schema: {
                type: "integer",
                minimum: 1,
                maximum: AGENT_ATTENTION_MAX_LIMIT,
                default: AGENT_ATTENTION_DEFAULT_LIMIT,
              },
              description: "Per-source page size before the two assignment sources are merged. Values outside the allowed range return agent-attention-invalid-filter.",
            },
            {
              name: "order",
              in: "query",
              required: false,
              schema: {
                type: "string",
                enum: AGENT_ATTENTION_ORDERS,
                default: "desc",
              },
              description: "Newest-first (desc) by default; use asc for incremental polling.",
            },
            {
              name: "cursor",
              in: "query",
              required: false,
              schema: { type: "string" },
              description:
                "Opaque cursor from a previous page's nextCursor. Must be re-submitted with the same order value; invalid or mismatched cursors return agent-attention-invalid-cursor.",
            },
          ],
          responses: {
            200: {
              description: "Assignment page returned",
              content: {
                "application/json": {
                  schema: {
                    $ref: "#/components/schemas/AgentAttentionAssignmentListResponse",
                  },
                  examples: {
                    taskAssignment: {
                      summary: "A task assigned to the calling credential",
                      value: {
                        projectId: AGENT_PROJECT_ID_PLACEHOLDER,
                        filters: {
                          eventType: "assignment",
                          artifactType: "task",
                          state: "active",
                          since: null,
                          until: null,
                          limit: AGENT_ATTENTION_DEFAULT_LIMIT,
                          order: "desc",
                          cursor: null,
                        },
                        items: [
                          {
                            id: "assignment:task:cm0task000002",
                            eventType: "assignment",
                            projectId: AGENT_PROJECT_ID_PLACEHOLDER,
                            occurredAt: "2026-09-12T11:30:00.000Z",
                            artifact: {
                              type: "task",
                              id: "cm0task000002",
                              title: "Draft launch notes",
                            },
                            summary:
                              'owner assigned Release bot to task "Draft launch notes"',
                            actor: {
                              kind: "human",
                              id: "user_123",
                              displayName: "owner",
                              usernameTag: "owner#0007",
                            },
                            currentState: {
                              assignmentState: "active",
                              status: "Backlog",
                              archivedAt: null,
                            },
                          },
                        ],
                        nextCursor: null,
                      },
                    },
                    meetingTodoAssignment: {
                      summary: "A completed meeting to-do assigned to the calling credential",
                      value: {
                        projectId: AGENT_PROJECT_ID_PLACEHOLDER,
                        filters: {
                          eventType: "assignment",
                          artifactType: "meeting_todo",
                          state: "completed",
                          since: null,
                          until: null,
                          limit: AGENT_ATTENTION_DEFAULT_LIMIT,
                          order: "desc",
                          cursor: null,
                        },
                        items: [
                          {
                            id: "assignment:meeting_todo:cm0todo000001",
                            eventType: "assignment",
                            projectId: AGENT_PROJECT_ID_PLACEHOLDER,
                            occurredAt: "2026-09-11T09:15:00.000Z",
                            artifact: {
                              type: "meeting_todo",
                              id: "cm0todo000001",
                              content: "Send the recap to stakeholders",
                              meetingNoteId: "cm0note000001",
                              meetingNoteTitle: "Weekly sync",
                            },
                            summary:
                              'owner assigned Release bot to the meeting to-do "Send the recap to stakeholders" in "Weekly sync"',
                            actor: {
                              kind: "human",
                              id: "user_123",
                              displayName: "owner",
                              usernameTag: "owner#0007",
                            },
                            currentState: {
                              assignmentState: "completed",
                              status: "completed",
                              archivedAt: null,
                            },
                          },
                        ],
                        nextCursor: null,
                      },
                    },
                  },
                },
              },
            },
            ...commonErrorResponses,
          },
        },
      },
      "/api/projects/{projectId}/agent-identities/delegate": {
        post: {
          ...buildOperationMetadata(
            "POST",
            "/api/projects/{projectId}/agent-identities/delegate"
          ),
          security: [{ BearerAuth: [] }],
          parameters: [{ $ref: "#/components/parameters/ProjectId" }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["name", "installSecretHash", "scopes"],
                  properties: {
                    name: { type: "string", minLength: 1, maxLength: 80 },
                    installSecretHash: {
                      type: "string",
                      pattern: "^[a-f0-9]{64}$",
                    },
                    deviceName: { type: "string", maxLength: 80 },
                    descriptiveLabels: {
                      type: "array",
                      items: { type: "string", maxLength: 40 },
                    },
                    scopes: {
                      type: "array",
                      minItems: 1,
                      items: { type: "string" },
                    },
                    canMoveTasksToDone: { type: "boolean", default: false },
                    ttlSeconds: {
                      type: "integer",
                      minimum: 300,
                      maximum: 86400,
                      default: 28800,
                    },
                  },
                },
              },
            },
          },
          responses: {
            201: {
              description: "Delegated worker identity and CLI device grant created",
            },
            ...commonErrorResponses,
          },
        },
      },
    },
  } as const;
}
