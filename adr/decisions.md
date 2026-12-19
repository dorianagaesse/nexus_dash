# Architecture Decisions (Working Log)

Use this file for concise architecture-impacting decisions only.
Keep UI-only or task-only notes in `journal.md`.

## Entry Template

```md
## YYYY-MM-DD - <short decision title>
- Status: Accepted | Superseded | Deprecated | Proposed
- Context: <why this decision was needed>
- Decision: <what we chose>
- Consequences: <tradeoffs, constraints, follow-ups>
- Links: <ADR/tasks/PRs if relevant>
```

## Active Decisions

## 2026-12-17 - Media and document attachment types

- Status: Accepted.
- Context: File attachments only accepted PDF, images, plain text formats, CSV,
  and JSON, so audio recordings (for example WAV/MP3), short videos, archives,
  and Office documents could not be uploaded to tasks or context cards.
- Decision: Extend the central `lib/task-attachment.ts` allowlist and
  extension-to-MIME fallback with audio (WAV, MP3, M4A, AAC, OGG, Opus, FLAC,
  WebM), video (MP4, WebM, MOV), ZIP, and DOCX/XLSX/PPTX. Audio and video open
  in inline `<audio>`/`<video>` players through the existing attachment preview
  modal; ZIP and Office documents stay download-only. The 4MB form-upload and
  25MB direct-upload limits are unchanged.
- Consequences: Server validation, client validation, storage MIME resolution,
  file inputs, and previews all read from the single allowlist, so future type
  additions stay one-file changes. Unsupported-type copy now lives in
  `UNSUPPORTED_ATTACHMENT_TYPE_ERROR` and shared UI was updated to match.
- Links: Shared components `components/attachment-preview-modal.tsx`,
  `components/kanban/attachment-file-list.tsx`.

## 2026-11-09 - ND-822: Container identity boundary and retained legacy access

- Status: Proposed; Docker integration is not implemented by this investigation.
- Context: ND-658's desktop launcher assumes an OS vault, shared loopback and a
  foreground child. Docker probes confirmed that these do not establish worker
  access or track detached container lifetime.
- Decision: Recommend an operator-controlled broker outside the agent sandbox,
  retaining authorization while issuing a fresh session per worker execution.
  Preserve explicitly selected legacy credentials as a supported option; never
  silently fall back from failed runtime authentication.
- Consequences: Per-sandbox transport, credential isolation, lifecycle
  reconciliation and expiry recovery need implementation and validation. Runtime
  identities cannot currently be converted to raw-key identities. Legacy actors
  can use both paths, but shared-anchor revocation/expiry disables both.
- Links: [Investigation and reproduction](../docs/reports/nd-822-container-agent-identities.md).

## 2026-11-07 - ND-190: Collaboration use-case ownership

- Status: Proposed for user review in #650; adoption follows the user's merge
- Decision: Preserve the public collaboration service facade and separate owner invitation management, membership operations, and recipient invitation responses under `lib/services/collaboration/`.
- Consequences: Each use case retains its authorization and transaction scope; shared invitation queries use the caller's client and email delivery remains after commit.
- Links: [Collaboration service ownership](./nd-190-collaboration-service-boundaries.md).

## 2026-11-04 - ND-546: Enforce the reviewed Task import seams

- Status: Proposed for user review in #654; adoption follows the user's merge
- Decision: Keep Task delivery on public service facades, require caller-scoped data clients, and enforce pure Task helper and Kanban client import boundaries with narrowly scoped lint rules.
- Consequences: Server components and unrelated DTO imports remain allowed. Meeting Notes contract migration requires validated review of the integrated pilot source; later Task source changes require re-review.
- Links: [Tasks pilot review](../docs/architecture/task-pilot-review.md).


## 2026-10-30 - ND-541: Tasks/Kanban domain boundary and staged modular-monolith seams

- Status: Accepted; defines the architecture contract for the Tasks pilot
  (`ND-542`, `ND-543`, `ND-544`, `ND-545`, `ND-546`) and follow-on contract
  work (`ND-547`).
- Context: Task and Kanban responsibilities span a 4,352-line board controller
  (`components/kanban-board.tsx`), a 2,397-line service
  (`lib/services/project-task-service.ts`), duplicated JSON/multipart/bulk input
  parsing, and misplaced Task read projections inside
  `lib/services/project-service.ts`, while `@/lib/prisma` imports must remain
  inside `lib/services/**` under forced PostgreSQL RLS.
- Decision: Keep the existing top-level directory layout and `@/lib/prisma`
  service boundary (no top-level `domains/` folder migration). Decompose the
  Tasks domain behind four low-ceremony seams:
  1. **Transport Adapter + Canonical Command (`lib/task-contracts.ts`, `ND-542`)**
     for JSON, `multipart/form-data`, and bulk task create/update inputs plus
     agent OpenAPI parity (`lib/agent-onboarding.ts`).
  2. **Cohesive Custom-Hook Controller Composition (`components/kanban/hooks/**`,
     `ND-543`)** grouped by stateful lifecycle (board lanes/reconciliation,
     pointer/keyboard DnD with version-fenced settlement, task selection/URL
     sync, edit draft/live-save/recovery, and modal discussion/attachments).
  3. **Service Facade (`lib/services/project-task-service.ts`, `ND-544`)** over
     cohesive use-case modules under `lib/services/tasks/**`.
  4. **Focused Task Data-Access & Projection Seam (`lib/services/tasks/task-data.ts`,
     `ND-545`)** requiring an explicit caller `db: DbClient` (no global `prisma`
     default, preserving `withActorRlsContext` transaction-local RLS context),
     consolidating `projectKanbanTaskInclude` and `loadTaskMutationPayload`,
     relocating Task queries out of `lib/services/project-service.ts` behind
     compatibility re-exports, and providing the single persistence transform
     seam for encrypted database persistence (`cmu389cd9000104jvk1bbipyf`).
- Consequences: `ND-542`, `ND-543`, and `ND-544` can proceed independently with
  per-stage rollback seams and zero route/schema churn; `ND-545` sequences with
  `ND-544`; `ND-546` codifies `no-restricted-imports` guardrails and gates
  `ND-547`.
- Links: [ND-541 Tasks/Kanban boundary ADR](nd-541-tasks-kanban-domain-boundary.md),
  epic `cmuub2cab000k04l2uxmve21b`, board cards ND-541..ND-547.

## 2026-10-11 - ND-455: RLS-safe actor projections for non-owner project members

- Status: Accepted; records the shipped ND-382 implementation
  (`app.list_project_actors`) and the TASK-356/TASK-342 pattern lineage.
- Context: `ApiCredential` SELECT is owner-only under forced RLS, but every
  current project member needs display-safe agent identity for mention,
  assignment, and steward surfaces; a direct registry read returned zero
  credential rows for non-owner sessions (ND-382 preview gap).
- Decision: Read actor display metadata through read-only SECURITY DEFINER SQL
  projections (`app.list_project_actors`, `app.list_project_meeting_note_actors`)
  that return only display-safe columns. The function must revalidate the
  caller's project membership itself via `app.current_user_id()` (owner or
  membership row; zero rows otherwise), keep a fixed safe `search_path`, and
  never expose secret-bearing fields, hashes included. Base-table RLS stays
  unchanged, and services keep their own principal/role gate inside
  `withActorRlsContext`.
- Consequences: Members see live agent identity and status without credential
  read access. Each projection is per-consumer, covered by the real-PostgreSQL
  isolation matrix, and dropped with its last consumer (ND-447 removed the
  context-card variant). Policy and projection membership predicates must
  change together.
- Links: [ND-455 actor-projection ADR](nd-455-rls-safe-actor-projections.md),
  migration `prisma/migrations/20260909212500_nd382_project_actor_safe_read`,
  board card ND-455.

## 2026-10-10 - ND-187: Shared discussion and explicit subscription contracts

- Status: Proposed; architecture milestone, runtime work remains on the board.
- Context: Task comments already implement discussion and attribution, while the
  other artifacts have no threads; explicit watchers overlap ND-189.
- Decision: Propose one FK-backed thread/message family, actor-specific
  subscriptions, task API compatibility adapters, and a fenced migration. ND-187
  owns discussion watch intents; ND-189 owns preference filtering and broader
  followed artifact changes. Watcher delivery waits for their shared contract.
- Consequences: Migration, RLS, identity, retention, and notification parity must
  be verified before each surface rollout. Final product scope remains a review
  gate; this decision does not claim any runtime feature is implemented.
- Links: [ND-187 discussion ADR](nd-187-shared-discussion.md), board ND-187 and ND-189.

## 2026-10-10 - ND-561: One dot-separated username shape shared by policy, storage, and mention grammar

- Status: Accepted.
- Context: The account username policy accepted any mix of dots, underscores, and alphanumerics (`[a-z0-9._]+`), but the mention grammar only parsed alphanumeric/underscore names. A dotted username could not resolve at all, and a mention could resolve to a different account whose handle was a prefix of it. Separately, accounts provisioned before username onboarding had no tag, so they were silently unmentionable and mention selections were dropped without feedback.
- Decision: One canonical shape everywhere: lowercase alphanumeric/underscore segments joined by single dots, with no leading, trailing, or consecutive dots. The mention grammar parses that shape case-insensitively, consumes a dot only when a segment follows (a trailing sentence dot remains punctuation), and enforces the 20-character cap in code after stripping editor format characters; an overlong name resolves zero times instead of truncating to a prefix. Unresolvable human mention selections fail the submission with `task-comment-mention-invalid` (visible feedback) instead of being dropped. `npm run db:backfill-username-tags` provisions missing tags idempotently and race-safely, deriving handles from username, display name, or email local part and never changing display names.
- Consequences: Dotted usernames are mentionable and resolve exactly once; existing stored handles already satisfy the shape (verified against production: zero violations), so no data rewrite was needed there. Comment creation can now fail on stale selections where it previously posted silently; the UI surfaces a retry message. Environments whose data predates username onboarding must run the documented backfill after deploy.
- Links: Nexus Dash card ND-561; GitHub issue #587.

## 2026-10-04 - ND-535: Edit task comments with author-only authorization and audit timestamp

- Status: Accepted.
- Context: Previously task comments were immutable once posted. Authors could not fix typos, refine instructions, or update agent mentions without posting new comments.
- Decision: Added `updatedAt DateTime? @updatedAt` to `TaskComment` with matching Postgres RLS update policy. Exposed authenticated `PATCH /api/projects/{projectId}/tasks/{taskId}/comments/{commentId}` endpoint strictly scoped to author identity (matching user ID for humans, active project credential ID for agent tokens). Content undergoes identical rich-text length, non-empty, and agent mention validation as creation while preserving attachments, reactions, and creation order. The UI reveals the edit affordance only to the authenticated author, provides inline editing with save/cancel states, and displays `(edited <timestamp>)`.
- Consequences: Comment editing is non-destructive to relations: comment identity, attachments, reactions, author provenance, and chronological placement are preserved. Realtime remote updates propagate via `task-comment` domain `updated` action.
- Links: Nexus Dash card ND-535.

## 2026-10-04 - ND-185: Epic create/update attribution without a lead or history

- Status: Accepted; the epic-lead and epic-history scope proposed on the open
  PR was withdrawn before merge by the product owner.
- Context: The collaboration audit (task-336 program) proposed an explicit
  epic lead plus initiative-level history. Product review rejected both: epics
  are groups of tasks, and nobody acts on epic ownership, so the metadata added
  no workflow value. Created-by / last-edited-by attribution itself stays
  useful and mirrors the Task model.
- Decision: Every epic durably records who created and last mutated it:
  `createdBy*`/`updatedBy*` user and ApiCredential columns with display-name
  label snapshots (migration `20261004120000_nd185_epic_attribution`), written
  by the create/update/archive service paths through
  `resolveProjectMutationActor`. The panel renders "Created by" / "Last edited
  by" rows inside the epic details disclosure; the compact face is unchanged.
  There is no lead field, no reassignment endpoint, and no epic-scoped history
  endpoint. A full epic history remains a future idea.
- Consequences: Pre-existing epics backfill attribution from the project
  owner. Epic mutation paths now require a resolvable acting actor (the same
  actor resolution the Task model uses); agent-credential writes persist the
  credential id and label snapshot.
- Links: Nexus Dash card ND-185, migration
  `20261004120000_nd185_epic_attribution`, `lib/services/project-epic-service.ts`.


## 2026-09-17 - ND-399: Comment attachments accept every supported file type

- Status: Accepted; extends the ND-144 comment-attachment model without a
  schema change.
- Context: ND-144 bound only previewable image attachments to comments. Review
  discussion routinely cites PDFs, plain text, Markdown, CSV, and JSON files,
  which previously had to live as loose task-level attachments with no link to
  the comment that referenced them.
- Decision: Comment creation binds any attachment whose `kind` is `file` and
  whose MIME type passes the existing `isAllowedAttachmentMimeType` allowlist;
  link attachments stay task-level only, and the ten-attachment cap plus the
  existing `task-comment-attachment-invalid` error contract are unchanged.
  The task modal renders attachments through two shared presentational
  components: `ImageAttachmentGrid` for image tiles and `AttachmentFileList`
  for file rows (name, size, preview or download, optional remove), used by
  the comment composer draft, posted comments, and the task-level panels.
- Consequences: Uploading, authorization, and binding still flow through the
  task attachment routes and the same transaction as ND-144, so no migration
  or RLS change was needed. Non-previewable files render as authorized
  download links rather than inline previews, and the composer file picker
  accepts the full MIME allowlist instead of `image/*`.
- Links: `adr/decisions.md` (ND-144 entry), Nexus Dash card ND-399.

## 2026-09-17 - ND-432: Separate recovery drafts from revision-guarded live save

- Status: Accepted.
- Context: Long-form task, meeting-note, and comment drafts currently disappear
  on close/navigation/reload, but existing edit routes are last-write-wins and
  meeting-note updates replace a whole participant/todo aggregate. Sending
  every keystroke to those routes would risk silent collaborator overwrites and
  add unmeasured database/activity load ahead of ND-428/ND-429.
- Decision: Autosave has two independent layers. Browser-local recovery drafts
  are the baseline and never mutate domain records. Live save is limited to
  existing NexusDash records, sends dirty fields after a 2-second quiet period
  (30-second maximum wait), and requires an atomic monotonic content revision
  exposed through ETag/If-Match. Stale writes return
  `412 Precondition Failed` with `edit-conflict` and preserve both versions;
  disjoint fields may rebase once, while overlapping scalar, collection, or
  rich-text edits require review. Create forms, comments,
  workflow/destructive commands, and Google Calendar writes remain explicit.
  Every covered surface keeps its explicit action as an immediate flush or
  publication boundary. Eligible background writes carry a documented
  `NexusDash-Mutation-Intent: autosave` signal; the service keeps normal audit
  semantics, coalesces remote invalidation to at most one event per entity per
  5 seconds, and emits one human-facing update summary after 30 seconds of
  quiet instead of per-keystroke activity/email work.
- Consequences: Local recovery can ship without database traffic; live save is
  per-surface feature-flagged until the save-latency audit and remediation prove
  the agreed p95 and load budget. Agent v1 remains compatible during an
  announced migration window; agent v2 tokens negotiate the revision contract,
  missing required preconditions return 428, stale ones return 412, and Live
  stays disabled for agent-writable aggregates until v1 is retired. Shared
  drafts are user/project/entity scoped, expire after 30 days, preserve
  inaccessible/deleted drafts read-only for copy-out until expiry or explicit
  discard, clear on logout/success, preserve newer in-flight edits, and exclude
  credentials and file blobs. Task, meeting-note, and context-card live save
  require revision-aware partial service mutations and draft-aware remote
  activity handling.
- Links: `adr/task-432-autosave-contract.md`, Nexus Dash cards ND-428,
  ND-429, ND-432, ND-433, and ND-434.

## 2026-09-17 - ND-396: External meeting participants are name-keyed meeting-note stewards

- Status: Accepted; extends TASK-356 stewardship with the ND-376
  external-participant actor contract.
- Context: ND-396 asked for guest (external) meeting participants to be
  selectable and clearable as meeting-note stewards. Guests have no `User`
  row, and meeting-note participants are rewritten wholesale on every note
  save, so a foreign key from the steward to a participant row cannot survive
  unrelated note edits. The alternatives were a durable guest identity model
  (new tables, new RLS surface) or extending the name-keyed external
  participant contract that ND-376 already uses for meeting-todo assignees.
- Decision: Reuse the name-keyed contract. `MeetingTodoActorKind` already
  allowed `participant` and the TASK-356 `ProjectMeetingNote_steward_actor_check`
  constraint already permitted `stewardKind='participant'` with
  `stewardUserId` and `stewardCredentialId` null, so no migration or RLS
  change was needed. `setProjectMeetingNoteSteward` resolves a participant
  reference against the note's own stored external participants
  case/whitespace-insensitively (`getMeetingTodoParticipantNameKey`) and
  stores the canonical display name in `stewardDisplayNameSnapshot`. The
  projector (`mapStoredMeetingTodoActor` with
  `noteExternalParticipantNameKeys`) keeps the steward active/assignable only
  while a matching external participant is listed on the note; otherwise it
  renders inactive with the existing "Needs reassignment" affordance. New
  bridge helpers in `lib/meeting-todo-actor.ts`
  (`getMeetingParticipantActorReference`, `isMeetingParticipantActor`) let the
  prepare-dialog picker, detail chips, steward filter, and Backspace removal
  share one identity vocabulary for members and guests.
- Consequences: Renaming or removing the selected guest leaves the snapshot
  visible and flagged for reassignment instead of silently orphaning the
  steward, and reassigning steward to a differently cased or spaced name
  snapshots the canonical stored name. Guest stewardship writes no user or
  credential link, so it grants no project membership, read access,
  notifications, or todo-assignment rights, and the steward filter counts a
  guest-stewarded note as stewarded but never as "Stewarded by me". Because a
  freshly typed guest has no durable key until the note is saved, the prepare
  dialog restricts guest steward toggles to already-saved participants.
- Links: board card ND-396, `lib/meeting-todo-actor.ts`,
  `lib/services/project-meeting-note-service.ts`,
  `prisma/migrations/20260809120000_task356_meeting_note_stewardship`.

## 2026-09-14 - ND-447: Remove context-card stewardship

- Status: Accepted; removes the context-card portions of the TASK-342
  stewardship model. Meeting-note stewardship keeps its active UI and stays.
- Context: Context-card stewardship shipped backend-first (ND-184, TASK-342)
  and was never surfaced in any context-card UI. It left a dead PATCH route,
  steward/review fields on the context-card projection, an `assignableActors`
  list, four `Resource.steward*` columns with constraints and indexes, and a
  PUBLIC-granted SECURITY DEFINER SQL projection
  (`app.list_project_context_card_actors`) whose only consumer was the
  stewardship-era assignable-actor list. TASK-337 had already reduced the
  duplicated actor modules to shims, so the remaining surface was
  maintenance cost with no product value.
- Decision: Remove context-card stewardship end to end in one migration and
  one PR. The migration redefines `app.resolve_project_actor_responsibilities`
  without the `Resource` steward writes, drops
  `app.list_project_context_card_actors`, and drops the `Resource` steward
  columns, their indexes, the `Resource_steward_actor_check` constraint, and
  both foreign keys. The PATCH stewardship route is deleted, the collection
  response stops returning `assignableActors`, card serialization stops
  mapping `projection.review`, and the stewardship service is replaced by
  `context-card-projection-service` covering creator/last-editor/attachment
  projection only. Offboarding review counts task assignments, meeting-note
  stewardships, and open meeting todos. The `ContextCardActorKind` enum stays
  because `Resource.creatorKind`, `Resource.lastEditorKind`, and
  context-card attachment `uploadedByKind` still use it.
- Consequences: No API accepts or returns context-card steward or review
  state (a breaking removal under pre-1.0 versioning; no known consumers).
  Context cards keep durable creator and last-editor provenance, including
  "former member" display snapshots after offboarding. Offboarding totals no
  longer include context-card stewardships. The canonical project-actor
  contract (`lib/project-actor.ts`, `app.list_project_actors`) remains the
  single actor vocabulary for tasks, comments, meeting todos, and
  meeting-note stewards.
- Links: `tasks/task-342-context-knowledge-stewardship.md`, migration
  `prisma/migrations/20260914120000_nd447_remove_context_card_stewardship`,
  changelog v0.74.0.

## 2026-09-13 - ND-385: Attention reads are credential-scoped, cursor-paginated, and least-privilege
- Status: Accepted.
- Context: ND-383 stored durable mention events and ND-384 stored agent
  assignment identity, but an agent credential had no way to answer "what
  mentions and assignments need my attention" without broad read scopes, and
  the raw rows lack a client-facing contract (summaries, artifact links,
  current state, pagination, dedup).
- Decision: Add a dedicated `attention:read` scope and two read endpoints
  (`agent-attention/mentions`, `agent-attention/assignments`) that are
  implicitly scoped to the authenticated credential — no credential id is
  accepted as input, and the credential identity comes from the bearer token
  only, re-validated per request. Items expose a stable per-artifact dedup
  key (`mention:<id>`, `assignment:task:<id>`,
  `assignment:meeting_todo:<id>`), event/artifact/state/time filters, and
  opaque base64url cursors `{order, occurredAt, id}` that embed the sort
  direction; null occurrence times (pre-provenance assignments) sort as
  oldest. Mentions paginate in SQL; assignments apply per-source keyset
  predicates with an ordered overfetch bounded to `limit + 1` per source,
  then merge the two bounded pages in memory under the same sort/cursor
  contract (cursor ids are raw row ids so they line up with the predicates).
  Current state
  (task status, todo completion) is derived live from the artifact while
  occurrence time and actor provenance stay durable snapshots, and stored
  actors resolve registry-first with the shared `(agent)` display
  convention. Contract publication (OpenAPI, endpoint catalog, hosted guide,
  presets) stays with ND-386.
- Consequences: Credential revocation or expiry immediately blocks reads
  while historical mention and assignment rows stay intact for project
  governance views; agents get attention reads with no board or write
  capability. Cursors are opaque by design — clients dedup by item id, never
  by cursor — so cursor encoding can evolve behind the versioned payload.
- Links: board card ND-385, epic "Agent mentions, assignment, and attention
  API"; predecessor decisions ND-383 and ND-384.

## 2026-09-12 - ND-384: Persist agent assignment as actor identity with append-only assignment history
- Status: Accepted.
- Context: The canonical project-actor contract (TASK-337/ND-178) and the
  ND-382 pickers made agent identities selectable, but tasks still persisted
  only a human `assigneeUserId` and meeting todos lacked assigned-by/at
  provenance. Assigning work to an agent had to record the credential identity
  (never its human owner) and survive credential rename or revocation without
  rewriting history.
- Decision: Model task assignment on the meeting-todo actor CHECK pattern —
  mutually exclusive `assigneeUserId` vs. `assigneeCredentialId` columns plus
  `assigneeKind` and a durable `assigneeDisplayNameSnapshot`, with parallel
  `assignedBy*`/`assignedAt` provenance on both `Task` and
  `ProjectMeetingNoteAction`. Every assign/reassign/unassign appends one row to
  an append-only project-scoped child table (`TaskAssigneeChange`,
  `ProjectMeetingNoteActionAssigneeChange`) capturing the previous actor, the
  next actor, and the changing actor. Create/update validates new assignees
  against the live actor registry and rejects non-assignable credentials with
  the existing `assignee-invalid` errors; stored revoked assignees keep their
  snapshot, render the needs-reassignment state, and stay resolvable for
  reassignment. Transport accepts `assignee: { kind, id } | null` while keeping
  `assigneeUserId` as the human shorthand. Offboarding integration: ND-179's
  `app.resolve_project_actor_responsibilities` is re-declared with the same
  signature so it maintains the new task actor columns for human departures and
  resolves agent-assigned tasks by credential, and the offboarding service
  writes the same assigned-by provenance and append-only history rows as the
  interactive flows (the acting owner is the changing actor).
- Consequences: Agent attribution is durable and auditable across credential
  rename and revocation; assignment grants no additional permissions and emits
  no agent notifications. New child tables are covered by ENABLE/FORCE RLS,
  the inventory, and the real-PostgreSQL isolation matrix; a dedicated
  history-timeline UI is deferred.
- Concurrency and retention (review follow-ups): the offboarding service
  snapshots task and meeting-todo rows with `FOR UPDATE` locks so the recorded
  history matches the rows the resolution function actually updates under
  READ COMMITTED; interactive save flows keep their existing last-write-wins
  contract (write + history are atomic in the enclosing RLS transaction), with
  cross-cutting optimistic concurrency out of scope. The append-only history
  tables cascade on a hard parent delete (removing a task intentionally drops
  its history) while actor references `SET NULL` and denormalized display
  snapshots keep surviving rows attributable. Stored provenance renders
  registry-first so members without ApiCredential read access still see live
  agent status, and the kanban save path omits the assignee field unless the
  draft actor key actually changed so revoked assignees are never re-submitted.
- Links: board card ND-384, PR #505.

## 2026-09-12 - ND-383: Tagged-agent comment mentions are server-validated immutable events
- Status: Accepted; consumes the TASK-337 actor contract and the ND-382
  actor discovery/registry.
- Context: Comment mentions were human-only (`@username#discriminator`).
  Tagging an agent needed to become an auditable, durable record ("who asked
  which agent, from which artifact, when") without letting raw comment text
  fabricate events, without losing history when a credential is renamed,
  revoked, or deleted, and without enabling comment edits to double-record.
- Decision: Agent mentions use a braced plain-text token `@{Credential Label}`
  (unambiguous next to `@username`). The chip renders brace-free with the same
  hover card as human mentions, and the transparent textarea mirror preserves
  the raw token's text metrics through invisible brace spans so the caret
  stays exact. The composer sends a side
  channel `agentMentionSelections: [{ credentialId }]`; the server re-derives
  the label through `app.list_project_actors` and requires the exact
  `@{label}` substring, so content alone never creates an event, and
  out-of-project / revoked / expired credentials or label drift fail the
  whole submission (`task-comment-agent-mention-invalid`). Persistence is a
  new `TaskCommentAgentMention` table storing the mention, the target
  credential, and durable label/actor snapshots with `ON DELETE SET NULL`
  credential FKs. Idempotency is a documented invariant — at most one event
  per (comment, credential) enforced by `@@unique([commentId,
  agentCredentialId])` plus `createMany({ skipDuplicates: true })`; the
  replace-style sync removes only live rows outside the desired set and never
  retracts rows whose credential was deleted (null credential id), preserving
  revoked-credential history. Comment/task deletion cascades the events.
  RLS on the new table is forced with member select, editor-or-owner insert
  bound to `createdByUserId = app.current_user_id()`, same-actor editor
  delete, and no UPDATE policy (events are immutable). The insert policy also
  pins `taskId` to the comment's own task so a member cannot pair an
  accessible comment with another project's task history. Policies deliberately
  do not subquery `ApiCredential` (its owner-only select policy would break
  non-owner editor inserts); credential project-scoping stays a service
  concern through the registry.
- Consequences: Tagged-agent history survives credential revocation and
  deletion; raw `@{...}` text typed manually records nothing until the picker
  selection validates against the live registry; future comment editing can
  re-run the deterministic replace-style sync without duplicating events; and
  ND-384/ND-385/ND-386 attention surfaces can read a stable, immutable event
  log. Human mention behavior is unchanged, and the rich-text editor keeps
  agent mentions disabled until it can carry selection identity.
- Links: `prisma/migrations/20260912120000_nd383_task_comment_agent_mentions/`,
  `lib/services/project-task-comment-service.ts`, `lib/mention.ts`,
  `components/ui/mention-autocomplete.tsx`,
  `tests/e2e/nd-383-agent-mentions.spec.ts`.

## 2026-09-09 - ND-179: Resolve active responsibility before atomic ownership and access handoff
- Status: Accepted.
- Context: Access removal could leave active work assigned to a departed actor,
  and project owners had no safe control-transfer and leave path.
- Decision: Inventory and resolve active task, context-card, meeting-note, and
  meeting-todo responsibility inside the access-removal transaction. Rotate
  ownership through a project-row-locking security-definer function that
  validates the current owner and target membership, installs one new owner,
  and demotes or removes the former owner.
- Consequences: Offboarding no longer silently strands active work; historical
  attribution stays durable. Active responsibility changes and concurrent
  transfers use separate narrowly scoped privileged functions, both covered by
  the least-privilege matrix.
- Links: `tasks/current.md` (ND-179),
  `adr/task-338-project-ownership-continuity.md`.

## 2026-09-06 - TASK-337: Canonical project-actor contract and durable agent task attribution
- Status: Accepted; groundwork for the ND-382/383/384/385 consumers and the
  TASK-340 history model; supersedes the duplicated actor vocabularies built
  by TASK-330/TASK-342.
- Context: The collaboration audit (TASK-336) made first-class actor identity
  its P0. Meeting todos and context cards each carried near-identical actor
  kinds/statuses, mapping, registry loading, and resolution logic in separate
  modules, and agent-executed task mutations persisted only the credential
  owner's user id on the task row, losing the acting agent from provenance.
- Decision: Introduced one project-scoped actor contract
  (`lib/project-actor.ts` + `lib/services/project-actor-service.ts`) —
  shared kind/status/reference vocabulary, registry building, resolution, and
  a mutation-actor resolver — and re-based the meeting-todo and context-card
  actor modules onto it as delegating shims that keep their export surface,
  domain-specific registry loaders (Prisma read vs. the
  `list_project_context_card_actors` SQL projection), and error codes
  unchanged. Task rows gained nullable `createdBy/updatedByCredentialId` +
  durable `Label` snapshot columns (FK `ON DELETE SET NULL`); all task
  mutation write sites resolve the acting credential at write time and
  snapshot its label, so later credential renames/revocations never rewrite
  history, and a credential row missing at write time degrades to
  human-only attribution. Author records surfaced through task payloads now
  use the same human/agent vocabulary as task comments (TASK-307).
- Consequences: Consumer modules shrank to delegating shims with zero
  behavioral change (all prior actor tests green unchanged); task author
  records are a superset for UI clients; attribution columns grant no
  permission and RLS authorization still executes under the credential owner
  principal.
- Links: `tasks/current.md` (ND-178 brief), migration
  `prisma/migrations/20260906100000_task337_project_actor_identity`,
  TASK-330/TASK-342 ADR entries and task files, TASK-307 comment identity.

## 2026-09-01 - Replace database-polled SSE and keep Vercel Pro as a bounded safety net
- Status: Accepted; supersedes the transport portions of the 2026-06-03
  project-activity SSE decision and the 2026-06-04 notification SSE decision.
- Context: The Vercel Hobby team reached 4h 15m of Fluid Active CPU against a
  4h limit and 314.2 GB-hours of Fluid Provisioned Memory against a 360
  GB-hour limit. The latest seven days accounted for 2h 3m CPU and 153.6
  GB-hours, with Production and Preview both contributing materially. The
  notification and project-activity streams each live for 280 seconds,
  reconnect automatically, and wake every second to run authenticated Prisma
  and PostgreSQL RLS work even when no application change occurred. Hidden and
  duplicate tabs keep those streams active. The email scheduler, ordinary
  request volume, and builds were not material CPU drivers. The team upgraded
  to Vercel Pro to remove the immediate pause risk; at an assumed 20 monthly
  CPU hours and the observed seven-day memory run rate, expected metered
  infrastructure remains within Pro's monthly usage credit in the dominant
  `iad1` region.
- Decision: Keep Vercel Pro during remediation and treat it as an uptime and
  spend-management safety net, not as the architectural fix. Add a runtime
  transport kill switch, disable persistent DB-polled SSE in Preview by
  default, and replace the one-second server loops with bounded adaptive
  client polling that suspends in hidden tabs and coordinates duplicate tabs.
  Preserve the existing typed activity, notification snapshot, mutation
  acknowledgement, edit-lock, and missed-update reconciliation contracts.
  Instrument CPU, provisioned memory, invocations, transport mode, reconnects,
  fallback behavior, and database-query volume by environment. For true push,
  design and adopt private Supabase Realtime Broadcast channels secured by
  short-lived tokens derived from existing Nexus Dash sessions and
  project/user authorization; keep adaptive polling as the degraded-mode
  fallback. Do not migrate hosting or introduce AWS Lambda for this incident:
  both would move or mask the per-tab database workload without fixing it, and
  Lambda response streaming has an unfavorable full-duration billing model.
- Consequences: The immediate baseline temporarily accepts 10-30 second remote
  freshness in exchange for eliminating continuous idle database and function
  work. Preview behavior becomes intentionally cheaper than Production unless
  realtime is under explicit test. Supabase Realtime adds token issuance,
  private-channel RLS, provider quotas, and reconnect/reconciliation concerns,
  but it changes only the transport rather than replacing Prisma, PostgreSQL,
  application sessions, or service authorization. Vercel remains the hosting
  platform while a clean seven-day window is measured; the program targets
  less than 30 CPU minutes and 40 GB-hours of provisioned memory per
  representative seven days unless documented workload growth explains the
  difference. That review will decide whether to retain Pro, downgrade when
  Hobby policy and pause risk permit, or open a separately justified hosting
  migration.
- Links: Nexus Dash epic `Realtime Efficiency and Vercel Cost Control`;
  `ND-366` through `ND-375`;
  `app/api/account/notifications/stream/route.ts`;
  `app/api/projects/[projectId]/activity/stream/route.ts`;
  `components/notification-live-updates.tsx`;
  `components/project-live-refresh.tsx`

## 2026-08-27 - Keep shared Preview schema forward-only
- Status: Accepted
- Context: Deploying stacked TASK-327 renamed and removed columns from the
  Calendar credential table, which made the still-testable TASK-326 branch fail
  against shared staging. An emergency workflow reset made the database follow
  a branch rather than migration history.
- Decision: Shared Preview applies checked-in migrations forward only and never
  resets or rolls back to a branch. A pre-publication gate verifies that every
  Prisma model has a physical runtime table; incompatible branches fail with an
  expand/contract diagnostic before the stable alias moves.
- Consequences: Preview retains production-like migration semantics and ordinary
  deploys remain routine when migrations are backward-compatible. A single
  shared database still cannot support mutually incompatible destructive
  schemas; those changes must be phased or tested in an isolated database.
- Links: `docs/runbooks/vercel-env-contract-and-secrets.md`,
  `.github/workflows/deploy-vercel.yml`, PRs `#449` and `#450`

## 2026-08-06 - Model Calendar accounts, sources, and preferences separately
- Status: Accepted
- Context: A singular Google credential and free-form target ID cannot safely
  support multiple accounts, discovered calendars, read-only sources, or a
  stable write target.
- Decision: Use directly user-owned `CalendarConnection`, `CalendarSource`, and
  `CalendarPreference` records with composite ownership keys and forced RLS;
  place provider behavior behind an adapter and keep events live rather than
  storing copies.
- Consequences: Google is the sole live provider but the domain is provider-
  ready; partial reads are explicit, mutations are source-bound, and adding or
  removing one account never silently retargets another.
- Links: `adr/task-327-calendar-connections.md`,
  `tasks/task-327-additional-calendar-connections.md`

## 2026-08-06 - Make Google Calendar disconnect fail-closed and user-owned
- Status: Accepted
- Context: The existing Calendar credential is user-scoped, but its revocation
  marker was not enforced and the settings DELETE route only reset the target
  calendar instead of terminating access.
- Decision: Treat revoked credentials as unusable, require encrypted token
  storage whenever Calendar OAuth is configured outside tests, and disconnect
  by marking the signed-in user's row revoked before attempting Google token
  revocation and permanently deleting the local credential.
- Consequences: A failed provider call cannot reactivate local Calendar access;
  users receive a safe Google Account recovery path when upstream revocation is
  unconfirmed. PATCH remains the target-reset contract, while DELETE now means
  disconnect.
- Links: `tasks/task-326-google-calendar-connection-ownership.md`,
  `docs/audits/task-325-google-calendar-integration-audit.md`

## 2026-08-09 - Relabel personal Google Calendar overlay and decouple it from project editor role
- Status: Accepted
- Context: TASK-336's multi-user collaboration audit named the project
  Calendar panel as a P1 collaboration gap. The current integration is
  correctly user-owned (the Google token belongs to the signed-in user and
  events come from their personal calendar), but the panel is presented as
  if it were a shared project module: a viewer cannot create an event in
  their own Google Calendar while looking at a project, the panel header
  just says "Calendar", and editor role controls mutation of the user's
  private calendar in a way that suggests shared ownership.
- Decision: Phase 1 of TASK-348 relabels the project dashboard Calendar
  section, the upcoming-events summary card, the modal, and the empty
  state as "My calendar" so users understand it is a personal overlay. The
  mutation routes (`POST` / `PATCH` / `DELETE`) drop the `minimumRole:
  "editor"` requirement down to `viewer` so the user's own Google write
  scope — not the project editor role — is the only authorization to
  mutate their private calendar. Project access is retained only so the
  dashboard can scope the request to a project the caller can see. Tests
  add a viewer success path and an explicit `insufficient-scope` row. The
  full shared project schedule is deferred behind TASK-337 (project actor
  identity) and TASK-331 (capability model) and is documented in the
  deep-dive ADR below.
- Consequences: A viewer can now manage their own Google Calendar events
  while looking at a project; the UI no longer suggests shared ownership;
  existing view-only, read-only-scope, and disconnected flows keep their
  copy and affordances. The future shared schedule will be a separate
  NexusDash-owned artifact (artifact model, actor contract, capabilities,
  history, optional external sync) and will not regress the personal
  overlay.
- Links: `tasks/task-348-personal-calendar-shared-schedule.md`,
  `tasks/current.md`, `adr/task-348-shared-schedule-contract.md`,
  `lib/services/calendar-service.ts`,
  `components/project-calendar-panel.tsx`,
  `components/project-dashboard/calendar-summary-stat-card.tsx`,
  `components/calendar-panel/calendar-event-modal.tsx`,
  `tests/api/calendar-events.route.test.ts`,
  `tests/api/calendar-event-id.route.test.ts`,
  `tests/e2e/smoke-project-task-calendar.spec.ts`

## 2026-07-30 - Keep meeting todos within current-project navigation
- Status: Accepted; supersedes the cross-project portion of the 2026-07-27
  TASK-332 decision.
- Context: Product review confirmed that meeting follow-ups should remain
  bounded by the project the user intentionally opened. A workspace aggregate
  weakens that context, while mobile still needs a discoverable replacement
  for the obstructive floating panel and room for future project destinations.
- Decision: Route Todos at `/projects/[projectId]/todos`, enforce project
  access and isolation in the service, and remove Todos from workspace-level
  navigation. Desktop places Overview and Todos in the Current project sidebar
  group. Mobile uses one contained horizontal dock with separately labeled
  Workspace and Project groups; only that dock may scroll horizontally, with
  44 px targets, active states, keyboard access, and safe-area clearance.
- Consequences: Users never mix meeting todos from unrelated projects, project
  context is inherent in the URL and navigation hierarchy, and future
  project-specific destinations can extend the Project group without
  overloading workspace navigation.
- Links: `tasks/task-332-mobile-todo-navigation.md`,
  `app/projects/[projectId]/todos/`,
  `lib/services/project-meeting-todo-service.ts`,
  `components/authenticated-app-shell-client.tsx`

## 2026-07-27 - Promote meeting todos to an adaptive workspace destination
- Status: Superseded in part by the 2026-07-30 project-scoped decision.
- Context: The project-scoped floating todo panel covered meeting and project
  context on phone-sized screens, created a nested scroll region, and could not
  accommodate planned project and assignee filtering. A floating action button
  would conventionally suggest creation and add another safe-area collision.
- Decision: Make `/todos` a stable authenticated destination in both the
  desktop sidebar and mobile bottom navigation. Aggregate only projects
  available to the actor under RLS, preserve project and source-meeting
  context, store Open/Completed and project filters in the URL, hide the quick
  panel below the desktop breakpoint, and retain the existing authorized
  mutation endpoint.
- Consequences: Mobile users get an unobstructed, deep-linkable todo workflow
  that can grow with assignees and richer filters. The app shell performs one
  lightweight open-todo summary read for its badge, while desktop users retain
  the project-scoped quick panel.
- Links: `tasks/task-332-mobile-todo-navigation.md`, `app/todos/`,
  `lib/services/workspace-meeting-todo-service.ts`,
  `components/authenticated-app-shell-client.tsx`

## 2026-07-26 - Normalize meeting participants as optional user identities
- Status: Accepted
- Context: TASK-329 needs meeting participants to distinguish current
  NexusDash collaborators from external guests, reuse live user avatar/account
  identity, preserve prior guest names for future suggestions, and retain
  participant order and history if a linked user is later deleted.
- Decision: Replace the meeting note string array with ordered
  `ProjectMeetingNoteParticipant` child rows. Each row stores a display-name
  snapshot and may link to `User`; linked rows resolve current user presentation
  at read time, while null-linked rows remain project-scoped external guests.
  Enforce read/write isolation through parent-meeting RLS and validate linked
  user IDs against current project collaboration membership in the meeting
  note service.
- Consequences: Existing strings require a lossless backfill and API responses
  now carry participant identities instead of bare names. User deletion keeps
  the snapshot as an external identity, membership removal stops future
  suggestion/linking without rewriting historical notes, and future meeting
  ownership features can reference normalized identities.
- Links: `tasks/task-329-meeting-participant-identities.md`,
  `prisma/schema.prisma`,
  `lib/services/project-meeting-note-service.ts`,
  `components/meeting-participants/meeting-participant-picker.tsx`

## 2026-06-08 - Store meeting notes as first-class project records
- Status: Accepted
- Context: TASK-098 needs meeting preparation inputs, after-meeting outputs,
  participants, task-style labels, personal follow-up actions, simple lifecycle
  state, archived done-note browsing, and search. Reusing generic context cards
  would bury meeting-specific fields and make action tracking/search semantics
  ambiguous.
- Decision: Add `ProjectMeetingNote` and `ProjectMeetingNoteAction` as
  project-scoped RLS-protected records, expose session-user project APIs, and
  render a dedicated Meeting Notes dashboard panel. Store meeting labels in the
  same normalized JSON style as task labels, and store a small string state
  (`prepared`, `actions_in_progress`, `done`) where `done` drives the archived
  list. Owner/editor users can mutate notes and actions; viewers can read them
  through the existing project membership boundary. Agent v1 access is not
  expanded because meeting notes are outside the current agent scope contract.
- Consequences: Meeting notes become searchable and structured without
  overloading context cards. Future task linkage can attach to the dedicated
  meeting/action records instead of reverse-engineering note content.
- Links: `tasks/current.md`, `prisma/schema.prisma`,
  `lib/services/project-meeting-note-service.ts`,
  `components/project-meeting-notes-panel.tsx`

## 2026-06-04 - Use account-scoped SSE snapshots for in-app notification freshness
- Status: Accepted
- Context: TASK-263 needs invitation, assignment, mention, and future
  notification rows to appear in active sessions without navigation or manual
  refresh, while email notification delivery must remain grouped and debounced.
- Decision: Keep `Notification` as the source of truth and add an
  authenticated account-scoped realtime snapshot contract containing version,
  unread count, and latest unread title. A single client-side chrome component
  prefers an SSE stream and falls back to adaptive polling; account menu counts,
  account notification links, awareness banners, and the notification center
  subscribe to that browser state. The notification center refetches full rows
  through the existing account notifications API when the snapshot version
  changes.
- Consequences: The app gains live in-app notification freshness without adding
  a second realtime provider or changing email digest behavior. Persistent SSE
  connections mean E2E tests must wait for UI readiness rather than
  `networkidle`. The stream reconciles project invitations on the initial
  snapshot, then uses read-only snapshot polling for steady-state updates.
- Links: `tasks/current.md`, `lib/services/notification-service.ts`,
  `components/notification-live-updates.tsx`,
  `app/api/account/notifications/stream/route.ts`

## 2026-06-04 - Use typed project activity events for targeted dashboard reconciliation
- Status: Accepted
- Context: TASK-310 showed that local mutation APIs were fast while observers
  still waited about 4.5 seconds because the dashboard treated remote project
  activity as a coarse invalidation and reconciled through broad route refresh.
- Decision: Persist typed `ProjectActivityEvent` rows for supported project
  mutations and stream those events through the existing project activity SSE
  route. Dashboard clients first try targeted in-memory reconciliation for safe
  task, task-comment, and context-card events, then fall back to the coarse
  project version refresh path for unknown or unsafe changes.
- Consequences: Remote collaborators see common dashboard updates without
  waiting for a full RSC refresh, while older clients and unsupported events
  remain protected by the durable `Project.updatedAt` marker. The event
  contract is transport-independent so a managed realtime provider can replace
  the current DB-polled SSE source later.
- Links: `tasks/current.md`, `docs/reports/task-310-performance-investigation.md`,
  `prisma/schema.prisma`, `components/project-live-refresh.tsx`,
  `components/kanban-board.tsx`, `components/project-context-panel.tsx`

## 2026-06-03 - Prefer SSE as the first realtime transport for project activity
- Status: Accepted
- Context: TASK-308 made live collaboration safer but still relied on browser
  polling. NexusDash needs state-of-the-art collaboration freshness, but the
  current product requirement is server-to-client invalidation for project
  dashboards rather than bidirectional presence, cursors, or collaborative text
  editing.
- Decision: Add an authenticated server-sent events route for project activity
  updates and make dashboards prefer it when `EventSource` is available. Keep
  the existing activity endpoint and adaptive polling as the fallback for
  unsupported browsers, stream establishment failures, and project-scoped agent
  clients. Defer managed realtime providers until product requirements include
  larger fanout, presence, or stronger provider-backed delivery guarantees.
- Consequences: Open dashboards receive project activity versions through a
  standard HTTP streaming transport while mutation services continue to use the
  same durable `Project.updatedAt` version contract. The stream backend still
  reads from PostgreSQL, so a future Supabase Realtime, Ably, Pusher, or
  Liveblocks integration can replace the stream source without changing
  dashboard mutation acknowledgements.
- Links: `tasks/current.md`, `components/project-live-refresh.tsx`,
  `app/api/projects/[projectId]/activity/stream/route.ts`

## 2026-06-01 - Use client-side activity acknowledgements for live project refresh
- Status: Accepted
- Context: TASK-276 made dashboard mutations local-first, but the existing
  project activity poller still only knew that `Project.updatedAt` changed. That
  meant the active tab could show the bottom-right refresh prompt for a mutation
  it had just saved itself.
- Decision: Keep the lightweight `/api/projects/:projectId/activity` polling
  contract and add a client acknowledgement event backed by an app-owned
  `x-nexusdash-project-version` mutation response header. The live refresh
  controller advances its known version for local writes, auto-refreshes remote
  changes when no edit lock is active, checks visible project dashboards on a
  low-latency active cadence with immediate focus/visibility checks, backs off
  hidden tabs, and keeps the manual prompt only as an interruption-safety
  fallback while forms, dialogs, or contenteditable surfaces are active.
- Consequences: The current polling transport remains simple and compatible
  with agents while reducing routine remote-collaborator wait time. Active
  dashboards perform more lightweight reads than the original fixed poll, so
  future realtime transports can emit the same version snapshots and reuse the
  acknowledgement semantics without redesigning dashboard mutation flows.
- Links: `components/project-live-refresh.tsx`,
  `lib/project-activity-client.ts`, `lib/project-activity-version.ts`

## 2026-05-30 - Use project activity polling for near-term live collaboration refresh
- Status: Accepted
- Context: TASK-118 needs shared project dashboards to pick up task, context,
  epic, and roadmap changes made by another collaborator without manual page
  refresh. Prior TASK-105 architecture work kept PostgreSQL/Prisma as the
  system of record and deferred any platform migration. The current Vercel
  deployment shape does not provide a durable in-process WebSocket runtime, and
  the app does not currently expose a Supabase Realtime client contract.
- Decision: Use `Project.updatedAt` as the durable project activity version,
  touch it after successful project-scoped dashboard mutations through a
  narrow security-definer database function that validates owner/editor
  membership, and let
  authenticated project dashboards poll a membership-authorized activity
  endpoint. Clients call `router.refresh()` when the activity version advances
  and defer refresh behind an updates-available affordance while local edits,
  submissions, or drag interactions are active.
- Consequences: This delivers low-risk live freshness on the existing stack and
  gives TASK-263 a reusable transport pattern for notification freshness, while
  accepting short polling latency and extra lightweight reads instead of true
  push semantics. The security-definer touch function must keep a hardened
  search path and explicit membership checks because it deliberately bypasses
  the owner-only project-row update policy for editor content mutations. If
  NexusDash later needs presence, sub-second collaboration, or server-originated
  fan-out at larger scale, the activity endpoint can be swapped behind the
  client boundary for SSE, Supabase Realtime, or a managed realtime provider
  without rewriting dashboard mutation services.
- Links: `tasks/current.md`, `tasks/backlog.md`, `lib/services/project-service.ts`

## 2026-05-22 - Keep notification email dispatch app-owned while improving scheduler cadence cost-consciously
- Status: Accepted
- Context: TASK-268 intentionally used a no-new-cost GitHub Actions scheduler
  bridge every 3 hours after QStash setup created operational friction and
  Vercel Hobby could not provide the desired high-frequency cron behavior.
  Production smoke for TASK-226/TASK-265 showed the durable email pipeline can
  reconcile and send, but the coarse scheduler cadence makes notification
  emails arrive in predictable batches rather than near each group's intended
  `sendAfterAt`.
- Decision: Keep NexusDash's durable app-owned notification email queue,
  idempotency, protected dispatcher, and Resend delivery foundation. Reduce the
  GitHub Actions production bridge to a 30-minute cadence as the first
  no-new-cost improvement, and treat QStash, Vercel Pro Cron, or a cloud queue
  as future trigger options rather than replacements for the app-owned queue.
- Consequences: Near-term work can improve user-visible latency without
  prematurely buying a platform upgrade or weakening delivery semantics. The
  app now reports scheduler-lag metrics for claimed groups, but GitHub
  scheduled workflows remain best-effort rather than hard real-time. Future
  scheduler/provider changes should alter only when the dispatcher is invoked,
  while the application continues owning grouping, duplicate suppression,
  delivery records, and smoke validation.
- Links: `tasks/task-273-cost-aware-notification-email-scheduling.md`,
  `tasks/task-268-github-actions-notification-email-scheduler.md`,
  `lib/services/project-notification-email-service.ts`,
  `.github/workflows/notification-email-dispatch.yml`

## 2026-05-20 - Use app runtime role for Supabase transaction-pooled app traffic
- Status: Accepted
- Context: Production and preview validation showed that runtime database
  traffic must not use the admin `postgres` role, while Supabase direct
  database hosts may be IPv6-only and therefore unreachable from some GitHub,
  Vercel, or local execution environments.
- Decision: Configure `DATABASE_URL` with the least-privilege
  `app_runtime.<project-ref>` role through the Supabase transaction pooler on
  port `6543`. Keep `DIRECT_URL` and `MIGRATION_DATABASE_URL` admin-capable and
  separate from runtime traffic. Prefer Supabase's direct host for admin and
  migration connections when reachable; use the admin
  `postgres.<project-ref>` session-pooler URL on port `5432` as the operational
  fallback when direct IPv6 connectivity is unavailable.
- Consequences: Runtime traffic preserves forced-RLS defense in depth and avoids
  serverless session-pool exhaustion. Migration/admin flows remain possible in
  IPv4-only environments, but operators must treat admin session-pooler usage as
  a fallback for `DIRECT_URL` / `MIGRATION_DATABASE_URL`, never as a valid
  runtime `DATABASE_URL` shape.
- Links: `docs/runbooks/database-connection-hardening.md`,
  `docs/runbooks/vercel-env-contract-and-secrets.md`, `lib/env.server.ts`

## 2026-05-07 - Centralize outbound email delivery through durable provider records
- Status: Accepted
- Context: TASK-125 needed app-owned transactional email delivery for current
  auth emails and future project-invite/notification sends instead of adding
  provider calls piecemeal.
- Decision: Keep Resend as the outbound provider, resolve provider/sender/live
  delivery mode through `lib/env.server.ts`, route sends through
  `sendOutboundEmail`, and create an `OutboundEmailDelivery` record before
  each provider attempt with sent, skipped, and failed terminal states.
- Consequences: Verification and password-reset sends now share one observable
  foundation and future invite email delivery can attach a template key without
  redefining provider behavior. The task intentionally keeps retries, bounce
  webhooks, suppression lists, and notification preferences out of process
  until a background-job/policy task designs them.
- Links: `tasks/current.md`, `lib/services/outbound-email-service.ts`,
  `prisma/migrations/20260507153000_task125_outbound_email_foundation/migration.sql`

## 2026-04-29 - Centralize in-app activity through durable per-user notifications
- Status: Accepted
- Context: `TASK-123` needed project invitations to move out of invitation-specific popups/account cards while providing a reusable delivery target for future task-comment mentions and other product activity.
- Decision: Added a `Notification` persistence model addressed to one recipient user, with type/source identity, JSON metadata for producer-specific snapshots, unread/read state, resolved lifecycle, recipient-scoped RLS, and service APIs for listing, counting, read-state mutation, and idempotent invitation delivery/resolution.
- Consequences: Invitations now use the notification center as the durable in-app inbox while retaining collaboration-service ownership of invitation authorization and accept/decline semantics; future producers can add notification delivery without creating separate badge/banner systems, but realtime push, preferences, and history/archive filtering remain deferred.
- Links: `tasks/current.md`, `lib/services/notification-service.ts`, `prisma/migrations/20260429110000_task123_notification_center/migration.sql`

## 2026-04-15 - Keep PostgreSQL/Prisma baseline; do not pursue Convex migration now
- Status: Accepted
- Context: `TASK-105` re-evaluated Convex against the current NexusDash architecture after the repo had already adopted Prisma-owned PostgreSQL migrations, production RLS, DB-backed human sessions, project-scoped agent access, and a service-layer authorization model, while future backlog work made realtime collaboration worth reassessing explicitly.
- Decision: Keep `Prisma + PostgreSQL` as the system of record and do not migrate NexusDash to Convex at this stage; revisit only if the product becomes strongly realtime-first and the team is willing to replace Prisma migrations, PostgreSQL RLS, and the current auth/session architecture as part of a broader backend rewrite.
- Consequences: The repo preserves its existing relational and security guarantees while avoiding a broad platform rewrite whose main payoff would currently be limited mostly to future realtime collaboration work; near-term live-update needs should be explored on the current stack before reopening the migration question.
- Links: `adr/task-105-convex-migration-assessment.md`, `tasks/current.md`, `tasks/backlog.md`

## 2026-04-10 - Close TASK-050 security gaps with DB-backed abuse controls, hashed sessions, and request-time agent credential liveness
- Status: Accepted
- Context: `TASK-049` ranked perimeter abuse control, plaintext human sessions at rest, and agent bearer revocation lag as the top remaining security findings, and the repo already operates as a stateless Next.js/PostgreSQL system.
- Decision: Added PostgreSQL-backed auth abuse buckets for public auth/token-entry paths, moved human sessions to hashed token storage with explicit legacy-session invalidation during migration, and made agent bearer-token use contingent on current credential liveness during request usage logging.
- Consequences: Public auth/token exchange now has an authoritative cross-instance abuse-control baseline, legacy human sessions are signed out once during rollout, and credential rotate/revoke now takes effect immediately for already-issued bearer tokens.
- Links: `adr/task-050-security-remediation-adr.md`, `tasks/current.md`, `prisma/migrations/20260410110000_task050_security_remediation/migration.sql`

## 2026-03-31 - Ship agent access v1 as project-scoped API credentials exchanged into short-lived bearer tokens
- Status: Accepted
- Context: TASK-059 needs safe non-human access without reusing browser sessions, while preserving the current human session model, RLS visibility boundary, and project-scoped authorization guarantees.
- Decision: Store owner-managed API credentials per project with explicit scope grants, show the raw key only once, hash secrets at rest, exchange raw keys at a dedicated auth endpoint for short-lived signed bearer tokens, and enforce agent scope/project checks explicitly in project/roadmap/task/context services and routes while resolving DB visibility through the credential owner's RLS subject.
- Consequences: Agent automation now has a safe first-class path with rotation, revocation, and auditability, but v1 intentionally excludes calendar delegation and binary attachment parity until ownership semantics for those assets are designed explicitly.
- Links: `tasks/task-059-agent-access-implementation.md`, `lib/auth/api-guard.ts`, `lib/auth/agent-token-service.ts`, `lib/services/project-agent-access-service.ts`, `prisma/migrations/20260331153000_task059_agent_access_v1/migration.sql`

## 2026-03-24 - Bind collaboration invites to verified email identity and use copyable links as delivery only
- Status: Accepted
- Context: TASK-103 extends project sharing beyond existing verified users, but the v1 verified-account authorization model should remain intact and invite links must not become anonymous claim tokens.
- Decision: Store invitations against normalized recipient email, require acceptance by an authenticated verified account whose verified email matches that invited email, and treat invite links purely as a resumable delivery mechanism that routes the recipient through sign-in, sign-up, verification, or wrong-account correction before acceptance.
- Consequences: Owners can invite collaborators before an account exists and recipients can resume safely after account creation or verification, while invite acceptance stays identity-bound rather than link-bound; invitation RLS/listing must resolve by verified email and auth flows must preserve `returnTo` state.
- Links: `tasks/current.md`, `lib/services/project-collaboration-service.ts`, `lib/navigation/return-to.ts`, `app/invite/project/[invitationId]/page.tsx`, `prisma/migrations/20260324110000_task103_email_bound_project_invites/migration.sql`

## 2026-03-21 - Auto-verify email/password signups on preview deployments only
- Status: Accepted
- Context: TASK-058 collaboration testing on preview requires invite search to work for email/password accounts, but preview intentionally avoids a full email verification workflow to keep manual validation lightweight.
- Decision: Automatically mark email/password signups as verified when `VERCEL_ENV=preview`, while preserving normal verification requirements for production and other non-preview environments.
- Consequences: Preview collaboration testing is faster and less brittle, but preview account semantics differ intentionally from production; future testing/debugging should assume preview-created credential accounts are already verified.
- Links: `lib/env.server.ts`, `lib/services/credential-auth-service.ts`, `tests/lib/credential-auth-service.test.ts`

## 2026-03-20 - Ship project sharing v1 as verified existing-user invites with owner-managed collaboration controls
- Status: Accepted
- Context: TASK-058 needed a practical first release of collaboration that fits the current authenticated app and RLS architecture without overcommitting to email/link-based invitation complexity yet.
- Decision: Implement project sharing v1 around owner-managed invites for existing verified users only, with `editor`/`viewer` invite roles, single-owner projects, recipient-side invitation visibility in the authenticated app, and service-enforced invite acceptance/membership mutation flows.
- Consequences: Collaboration is now usable without introducing tokenized public invites; a later follow-up can add arbitrary email/link invitations and ownership transfer without redefining the core permission model.
- Links: `tasks/current.md`, `lib/services/project-collaboration-service.ts`, `prisma/migrations/20260320110000_task058_project_invitations/migration.sql`

## 2026-03-20 - Gate project calendar mutations by project role while keeping Google Calendar credentials user-scoped
- Status: Accepted
- Context: TASK-058 makes project roles user-visible across the workspace, but the existing Google Calendar integration remains tied to each individual user's credentials rather than a shared project calendar.
- Decision: Keep calendar ownership user-scoped for now, but require project membership and at least `editor` role for create/update/delete operations triggered from a project surface, with `viewer` limited to read-only access.
- Consequences: Project permissions stay coherent across the workspace while shared calendar ownership remains explicitly deferred; a future calendar-sharing task can evolve storage/credential semantics without reopening TASK-058 role expectations.
- Links: `tasks/current.md`, `lib/services/calendar-service.ts`, `app/api/calendar/events/route.ts`, `app/api/calendar/events/[eventId]/route.ts`

## 2026-03-05 - Propagate app principal via transaction-scoped Postgres settings for RLS
- Status: Accepted
- Context: TASK-085 requires DB-level isolation on project/user scoped tables while runtime uses pooled connections, which makes session-level `SET` unsafe.
- Decision: Added `withActorRlsContext()` service helper to run protected operations in a transaction, set `app.user_id` via `set_config(..., true)`, and evaluate RLS policies through `app.current_user_id()` in PostgreSQL.
- Consequences: RLS policy evaluation is actor-aware and pooler-safe; service paths touching protected tables must run through actor-context transactions.
- Links: `tasks/task-085-postgresql-rls-staged-rollout.md`, `prisma/migrations/20260305173000_task085_rls_phase1_enable_policies/migration.sql`, `lib/services/rls-context.ts`

## 2026-03-04 - Narrow username discriminator contract to 4-digit numeric format
- Status: Accepted
- Context: Username identity tags previously used 6-character base36 discriminators, but product direction now requires a shorter numeric-only suffix.
- Decision: Updated generation to `0000-9999`, added discriminator format validation in account identity/profile services, and applied schema/migration hardening (`VARCHAR(4)` + numeric regex check constraint).
- Consequences: New tags are more predictable and easier to communicate; legacy invalid discriminator values are sanitized and regenerated during username updates.
- Links: `tasks/current.md`, `prisma/migrations/20260304221000_task092_username_discriminator_numeric4/migration.sql`

## 2026-02-26 - Introduce username + discriminator identity contract for credentials signup
- Status: Accepted
- Context: Account onboarding needed a user-chosen identity without username-availability prechecks, while preserving `user.id` as the authorization key.
- Decision: Added `User.username` and `User.usernameDiscriminator` fields with composite uniqueness, validated username policy (`3-20`, lowercase alnum + `.` + `_`), enforced confirm-password matching, and generated collision-safe 6-char base36 discriminator suffixes during signup.
- Consequences: Signup identity is now deterministic and human-readable (`username#suffix`) for account-context surfaces; future account profile flows must preserve discriminator uniqueness semantics when introducing username edits.
- Links: `tasks/current.md`, `prisma/migrations/20260226113000_task081_username_identity/migration.sql`

## 2026-02-23 - Enforce principal-scoped boundaries for DB/storage/calendar
- Status: Accepted
- Context: Multi-user readiness required removing remaining singleton and ID-only access paths.
- Decision: Enforced actor-aware service contracts, ownership/membership checks, user-scoped Google credentials, and ownership-safe storage keys (`v1/{userId}/{projectId}/...`).
- Consequences: Cross-user leakage risks are significantly reduced; strict ownership assumptions are now part of all project-scoped service contracts.
- Links: `adr/task-076-supabase-r2-google-calendar-boundaries.md`

## 2026-02-20 - Define modern auth/authz contract before auth rollout
- Status: Accepted
- Context: Upcoming auth tasks needed a locked boundary model to prevent iterative rework.
- Decision: Adopted hybrid contract: DB-backed user sessions + scoped non-human token model, role-based project authorization, service-layer enforcement.
- Consequences: Auth implementation became phased and explicit, with clear sequencing constraints.
- Links: `adr/task-020-modern-auth-authorization-adr.md`

## 2026-02-20 - Execute dedicated boundary transition before route protection
- Status: Accepted
- Context: Schema bootstrap alone was insufficient to guarantee data isolation.
- Decision: Introduced TASK-076 as required implementation step before TASK-046 route/API protection.
- Consequences: Added short-term implementation scope, reduced long-term authorization drift risk.
- Links: `adr/task-020-modern-auth-authorization-adr.md`, `adr/task-076-supabase-r2-google-calendar-boundaries.md`

## 2026-02-18 - Keep hybrid auth/session direction
- Status: Accepted
- Context: Product needs durable user sessions plus future agent/API access.
- Decision: Keep DB-backed user sessions for interactive auth; reserve scoped JWT-style tokens for non-human actors.
- Consequences: Better revocation/control for user auth; agent access remains a separate implementation phase.
- Links: `adr/task-020-modern-auth-authorization-adr.md`

## 2026-02-17 - Use staged Vercel deploy workflow with manual promote/rollback
- Status: Accepted
- Context: Needed low-risk release control with quick rollback path.
- Decision: Added Vercel CLI workflow supporting staged production deploy, preview deploy, promote, and rollback.
- Consequences: Clear operational release path; requires disciplined secret/env management.
- Links: `.github/workflows/deploy-vercel.yml`

## 2026-02-17 - Enforce startup fail-fast runtime config validation
- Status: Accepted
- Context: Production misconfiguration risk was too high without strict env checks.
- Decision: Centralized runtime validation and enforced production `DIRECT_URL` + DB hardening invariants.
- Consequences: Misconfigured environments fail early; CI/deploy environments must provide minimum DB contract.
- Links: `lib/env.server.ts`, `docs/runbooks/database-connection-hardening.md`

## 2026-02-17 - Keep provider-based attachment storage (`local` + `r2`)
- Status: Accepted
- Context: Serverless deployments cannot rely on local filesystem durability.
- Decision: Added `StorageProvider` abstraction with local fallback and Cloudflare R2 implementation.
- Consequences: Flexible storage backend with minimal service churn; direct upload support depends on provider capability.
- Links: `lib/storage/`, `tasks/task-065-storage-provider-r2.md`

## 2026-02-16 - Enforce service-layer ownership for persistence access
- Status: Accepted
- Context: Direct DB access from transport/UI layers created auth and maintenance risk.
- Decision: Restricted Prisma usage to `lib/services/**` and enforced via lint restrictions.
- Consequences: Stronger layering and cleaner authz insertion points; new features must honor service boundaries.
- Links: `tasks/task-060-boundary-enforcement.md`

## 2026-02-16 - CI gates include deploy artifact verification
- Status: Accepted
- Context: Source-only checks were insufficient for deployment safety.
- Decision: Added container image build + metadata artifact gate after quality + E2E checks.
- Consequences: Better deploy confidence at the cost of longer CI runtime.
- Links: `.github/workflows/quality-gates.yml`, `tasks/task-041-ci-pipeline-build-image.md`

## 2026-02-16 - Centralize server env access contract
- Status: Accepted
- Context: Scattered `process.env` usage caused drift and inconsistent validation.
- Decision: Introduced `lib/env.server.ts` as the single env access/validation layer.
- Consequences: Easier testing and policy evolution; all server code should use this module.
- Links: `tasks/task-040-secrets-config-management.md`

## 2026-02-15 - Adopt PostgreSQL baseline, Supabase as default hosted target
- Status: Accepted
- Context: SQLite constraints blocked multi-user and production readiness.
- Decision: Switched canonical runtime to PostgreSQL; use Supabase-hosted Postgres by default, while keeping app/provider contracts Prisma-owned.
- Consequences: Production-ready data path with managed ops tradeoffs.
- Links: `adr/task-056-data-platform-adr.md`

## 2026-02-15 - Reset migrations for PostgreSQL baseline and archive SQLite history
- Status: Accepted
- Context: Existing migration chain was SQLite lineage and not deploy-safe for Postgres baseline.
- Decision: Started new Postgres migration history under `prisma/migrations`; moved old chain to `prisma/migrations-sqlite-legacy`.
- Consequences: Clean Postgres deploy path; old SQLite data migration is explicitly out-of-band.
- Links: `adr/task-057-supabase-environment-strategy.md`

## 2026-02-15 - Targeted medium refactor before full auth/security phases
- Status: Accepted
- Context: Architecture audit found boundary gaps and high change risk.
- Decision: Chose phased medium refactor (service extraction, schema/boundary hardening, UI decomposition) over big-bang rewrite.
- Consequences: Lower rework risk and better delivery continuity.
- Links: `tasks/task-035-architecture-audit.md`

## Historical (Still Useful Context)

## 2026-02-12 - Use `node:18-bullseye` Docker base for Prisma compatibility
- Status: Accepted
- Context: Alpine/Bookworm OpenSSL mismatches broke Prisma runtime/build.
- Decision: Standardized Docker base on Debian Bullseye image.
- Consequences: Stable Prisma behavior with larger image footprint.

## 2026-02-11 - Compose host port is configurable (`APP_PORT`)
- Status: Accepted
- Context: Local port conflicts blocked developer startup.
- Decision: Keep container port `3000`, map host port with `${APP_PORT:-3000}`.
- Consequences: Safer local onboarding in mixed environments.

## 2026-08-09 - TASK-356: Reuse the TASK-330 actor contract for meeting note stewards

- Status: Accepted
- Context: The collaboration refinement audit (TASK-336) flagged meeting
  notes as having "no visible accountable owner" and recommended that
  steward/facilitator identity be added without conflating it with
  individual todo assignees or participants. TASK-330 already shipped a
  reusable human-or-agent actor contract (`MeetingTodoActorReference`,
  `MeetingTodoActorSummary`, `loadMeetingTodoActorRegistry`,
  `resolveAssignableMeetingTodoActorFromRegistry`) that all meeting-todo
  mutations flow through.
- Decision: Adopted the same contract for the new
  `ProjectMeetingNote.steward*` columns and the
  `setProjectMeetingNoteSteward` service. New columns mirror the
  todo-assignee dual-key shape (`stewardUserId` xor `stewardCredentialId`,
  `stewardKind`, `stewardDisplayNameSnapshot`) and the CHECK constraint
  (`steward_actor_check`) so removed human members and revoked/expired
  agents are surfaced through the existing chip vocabulary as "Needs
  reassignment" instead of being silently nulled out. The UI reuses the
  established `MeetingTodoAssigneeChip` / `MeetingTodoAssigneeChipReadonly`
  components and `MeetingTodoActorIdentity` control so the steward, todo
  assignee, and creator chips all share one identity language. Actor status is
  read through `app.list_project_meeting_note_actors`, a SECURITY DEFINER
  projection that returns display-safe identity/status fields to authorized
  project members without exposing credential secrets or relying on
  owner-only membership and credential row visibility.
- Consequences: Steward responsibilities are filtered with the same
  `mine` / `unassigned` / `all` URL-backed semantics already used for
  meeting todos; viewers never see mutation affordances; and the project
  does not grow a parallel actor pipeline before TASK-337's universal
  actor foundation ships. Cross-artifact ownership and a workspace
  stewardship queue are explicitly deferred to TASK-346.
- Links: `tasks/task-356-meeting-note-stewardship.md`,
  `docs/audits/task-336-multi-user-collaboration-audit.md`,
  `tasks/task-330-meeting-todo-assignees.md`.

## 2026-09-13 - Comment screenshots remain task attachments with optional comment ownership (ND-144)

- Status: Accepted.

- Context: NexusDash already enforces storage ownership, project roles, agent
  scopes, MIME/size validation, RLS, and authorized downloads through
  `TaskAttachment`. Creating a second comment-file storage model would duplicate
  those boundaries, while leaving pasted comment images as loose task files
  would discard their discussion context.
- Decision: Added nullable `TaskAttachment.commentId`. Screenshots upload first
  through the existing task attachment routes, then comment creation binds up
  to ten caller-uploaded, unassigned image attachments to the new comment in
  the same database transaction. Task-level attachments retain `commentId =
  null`; comment responses expose their owned screenshots for inline display.
- Consequences: Existing attachment storage keys, authorization, cleanup, and
  download URLs remain canonical. A failed or abandoned comment upload remains
  a normal task attachment rather than losing the file; the UI allows removing
  it before submission. Project editors may delete only their own unbound task
  uploads, enforced identically by the service and RLS policy; owners retain
  the broader delete capability. The nullable relation preserves historical
  task files if a comment is ever removed.
- Browser uploads still prefer signed direct R2 requests. If that request is
  blocked at the transport layer (most commonly because a preview origin is
  absent from R2 CORS), the client cleans the reserved object and retries files
  within the app route's 4 MB limit through the authenticated multipart route.
  Larger files retain the actionable CORS error because proxying them would
  exceed the serverless request-size contract.

## 2026-10-03 - Private Supabase Realtime Broadcast channels (ND-372)

- Status: Accepted.

- Context: The SSE transport polls PostgreSQL every second per open tab and is
  the dominant Vercel Fluid compute cost driver (the remediation epic's
  ND-373..375 targets it). The replacement must not widen the authorization
  surface: today every read goes through membership-scoped RLS, no
  service-role key exists anywhere, and clients must never be able to forge
  activity or notification messages.

- Decision: Design-only contract (implementation is ND-373): browsers join
  two private Broadcast topic families, `project:<projectId>:activity` and
  `user:<userId>:notifications`, authorized by SELECT-only RLS policies on
  `realtime.messages` that mirror the canonical owner-OR-membership
  predicate through strict-shape `app` helpers. All messages are published
  from durable database triggers via `realtime.send()` (no INSERT policies
  exist, so clients cannot publish), with trigger failures swallowed so a
  broadcast can never abort a business transaction. Browsers authenticate
  with short-lived (<=10 min) HS256 Supabase JWTs minted from authenticated
  human sessions (PII-free claims, TTL is the revocation SLA); app runtime
  keeps its GUC-based `app.current_user_id()` with a JWT-claims fallback so
  one predicate serves both contexts. Payload contracts stay schema- and
  value-compatible with the SSE payloads (`ProjectActivityEventPayload`,
  `NotificationRealtimeSnapshot`; parsed values are deeply equal, key order
  may differ) and adaptive polling stays the fallback.

- Consequences: Idle tabs stop generating database queries entirely once
  ND-374 retires SSE; live-socket revocation is bounded by the token TTL; a
  single WebSocket per browser profile (leader tab) keeps connection counts
  near one per user; Postgres Changes and client-published Broadcast were
  both rejected (privilege widening / forgeable messages).

- Links: `adr/task-372-supabase-realtime-authorization.md`,
  `docs/runbooks/vercel-env-contract-and-secrets.md`,
  `docs/runbooks/vercel-usage-and-spend-guardrails.md`.

## 2026-10-06 - Retire legacy SSE realtime routes; Broadcast with bounded polling fallback (ND-374)

- Status: Accepted.

- Context: ND-373 delivered private Supabase Realtime Broadcast behind
  `REALTIME_TRANSPORT`, keeping the legacy SSE routes as an intermediate
  fallback tier. The SSE path is the previous architecture's dominant Fluid
  compute cost driver — one server function per open tab polling PostgreSQL
  every second — and its migration window closes with ND-374.

- Decision: Deleted both SSE route handlers
  (`/api/projects/[projectId]/activity/stream`,
  `/api/account/notifications/stream`) and the stream helpers
  (`lib/realtime/server-sent-events.ts`, `project-activity-stream.ts`,
  `notification-stream.ts`). `REALTIME_TRANSPORT` is now `broadcast |
  polling`; the retired `stream` value fails startup validation. When unset,
  production-like deployments default to `broadcast` and Preview, local, and
  test runtimes default to `polling`. Client precedence collapses to
  broadcast -> bounded adaptive polling, and
  `scripts/verify-preview-realtime.mjs` now proves the token-blocked fallback
  lands on polling. CI quality gates pin `REALTIME_TRANSPORT=polling` because
  production-like builds default to Broadcast and CI does not provision
  Supabase Realtime configuration.

- Consequences: No SSE function deploys; healthy Broadcast tabs stay silent
  while idle; remaining transport cost is token mints per <=60 s Preview /
  <=10 min default TTL plus bounded poll requests in fallback. Rollback is
  `REALTIME_TRANSPORT=polling` plus redeploy/promote; the
  `stream.transportDisabled` kill switch and stream metrics counters are
  removed (`lib/observability/realtime-metrics.ts`). ADR task-372 carries the
  amendment note.

- Links: `adr/task-372-supabase-realtime-authorization.md`,
  `docs/reports/nd-374-realtime-load-test.md`,
  `docs/runbooks/vercel-env-contract-and-secrets.md`.
## 2026-10-11 - ND-565: Database-owned aggregate content revisions

- Status: Accepted.
- Context: ND-432 requires monotonic content revisions, but legacy clients and
  owner offboarding functions also mutate authoring content. Updating revisions
  only in the new PATCH handlers would leave those writers outside the contract.
- Decision: Invoker PostgreSQL triggers advance Task, ProjectMeetingNote, and
  Resource content revisions. Child relation/participant/todo changes advance
  their parent. Metadata-only activity does not. Nested writes advance each
  affected aggregate once per transaction using one transaction-local JSON
  marker. Services authorize and lock before comparing an optional content precondition,
  then mutate inside that same RLS transaction.
- Consequences: Existing clients remain compatible in the additive release;
  guarded writes reject stale content with 412 and return the authorized current
  representation. Live remains disabled until browser/agent enforcement,
  v1 sunset, and measured load gates pass. Trigger behavior is covered by the
  least-privilege PostgreSQL matrix and concurrent HTTP edit probes.
- Transport amendment (2026-10-12): use X-Content-If-Match with the exact entity
  ETag. Vercel evaluates standard If-Match against post-mutation responses and
  can replace an accepted write with a platform 412. Reject the standard header
  before mutation; preserve normal response ETags and the atomic service guard.
- Relation review amendment (2026-10-13): replace relation sets by their pair
  differences, so unchanged endpoints retain their ETags. Guarded task edits
  retry a deadlocked/serialization-aborted actor transaction at most twice,
  repeating authorization and the original revision check on every attempt.
  A competing committed edit therefore becomes a 412, not a stale replay.
- Links: `task-432-autosave-contract.md`,
  `../docs/runbooks/content-revision-preconditions.md`, Nexus Dash ND-565.

## 2026-10-19 - ND-581: Task URLs and authentication return destinations

- Status: Accepted.
- Decision: Keep the existing project `taskId` query parameter as the task
  deep-link contract. Modal navigation adds browser history entries without
  reloading the project; Back/Forward reopen or close the task. Copy link emits
  the canonical project/task URL and continues to require project access.
- Authentication: The request proxy overwrites a private return-path header
  for project routes with the actual pathname and query. Server guards carry
  that normalized internal path through sign-in and email verification, so
  shared task links survive authentication without accepting external redirects.
- Consequences: No new public task endpoint or database schema is needed.
  Unrelated project query parameters and fragments survive modal navigation.
  Newly created tasks become shareable only after saving assigns their permanent
  ID; a selected task's URL follows that identity change.

## 2026-10-24 - ND-539: Private meeting notes and shared todos

- Status: Accepted.
- Decision: Meeting note privacy protects note content, while todos remain project work visible to members and assigned agents. Project editors may complete or reassign these todos without reading the private note.
- Enforcement: Services use a transaction-local todo context for parent joins and status updates. RLS still requires project membership and editor rights for mutations; a trigger rejects private content or visibility edits by non-creators. Shared service responses redact note titles, text, participants, labels and stewardship.
- Consequences: The project Todos route, floating panel, My Work, reminders, agent assignments and offboarding agree on todo visibility. Private notes stay absent from meeting lists and direct reads.


## 2026-10-30 - ND-449: Project agent capability policy

- Status: Superseded by ND-654 for capability storage and administration.
- Decision: Store the default-off `agentCanMoveTasksToDone` capability on Project, separate from credential scopes. Only project owners using a human session may administer it.
- Enforcement: Status-transition and board-reorder services read current project policy after authorization and before task writes. Bulk status operations reuse the same transition service. A credential still needs `task:write`; enabling the capability grants no additional scopes.
- Consequences: Existing tokens observe policy changes without reissue. Human transitions and ordering tasks already in Done remain available. A denied reorder rejects all included changes. Repository workflow instructions may continue to require human review even when a project's capability is enabled.


## 2026-11-02 - ND-610: Distinguish unpublished comment uploads

- Status: Accepted; extends the ND-399 attachment lifecycle.
- Decision: `TaskAttachment.isCommentDraft` defaults to false for existing and
  ordinary task files. Comment uploads set it through multipart upload or direct
  finalization, and comment creation clears it atomically with `commentId` binding.
  Drafts do not emit task activity or appear in task reads/search; downloads are
  service-authorized for the uploader until binding. Existing project RLS stays
  unchanged. Unclassified legacy uploads remain task files rather than guessing
  their original intent.
- Consequences: A migration is required before the updated application runs.
  Comment recovery stores file display metadata locally and rebuilds authorized
  download routes; it does not put unpublished files back into shared task reads.
  Abandoned comment uploads remain unpublished, including across polling and
  page reloads. Existing draft removal and task deletion still clean up files.

## 2026-11-03 - ND-649: Restore agent context attachments with credential provenance

- Status: Accepted; replaces TASK-342's temporary agent attachment restriction.
- Context: Context uploads were disabled for all agents because attachment rows
  could only identify the owning human. The documented agent upload API therefore
  rejected valid `context:write` credentials.
- Decision: Add nullable `ResourceAttachment.uploadedByCredentialId` with
  `ON DELETE SET NULL`, and retain `uploadedByKind` plus the display snapshot.
  Keep `uploadedByUserId` for storage ownership and existing RLS boundaries.
  Resolve active credentials through the shared actor service when accepting
  uploads and through the project actor registry when projecting provenance.
- Consequences: Authorized agents can attach context files and create cards with
  links. Revocation/deletion preserves agent history without human misattribution;
  existing human rows and attachment authorization policies remain compatible.


## 2026-11-05 - ND-654: Per-credential task completion permission

- Status: Accepted; supersedes ND-449's project-wide toggle.
- Decision: Store `ApiCredential.canMoveTasksToDone` separately from scopes and
  expose an owner-session-only PATCH on the individual credential. Keep the
  existing `task:write` and project authorization requirements.
- Enforcement: Single and bulk status transitions and board reorders share the
  credential policy check, which reads the current credential by ID and project
  and rejects missing, revoked, expired, or ungranted credentials before task
  writes. Existing bearer tokens observe permission changes immediately.
- Migration: Drop `Project.agentCanMoveTasksToDone` and initialize every existing
  and future credential to false, even if its old project policy was enabled.
  Owners explicitly grant completion rights to chosen credentials after rollout;
  no permission is inferred from scopes or inherited from the project.
- Consequences: Granting one credential cannot authorize another. Human moves,
  ordering tasks already in Done, and repository review requirements are unchanged.


### ND-654 review follow-up: ownership transfers and audit

- Credential administration follows the current project owner in both RLS
  `USING` and `WITH CHECK`. An immutable-identity trigger preserves `projectId`
  and `createdByUserId`; insert attribution and revoker checks remain enforced.
  The new owner can grant or remove inherited credential permissions without
  assigning historical credentials to themselves.
- Agent identity and usage guards are unchanged: a credential issued by a former
  owner cannot recover access merely through a completion grant. Owners issue
  replacement credentials under their own identity when restoring agent access.
- Every successful capability update and its `credential_capabilities_updated`
  audit event commit together. Events record the actor, credential, new boolean
  value, and request metadata. The owner panel refreshes the audit trail after
  saving. Denied updates create no success event.

### ND-658: portable agent identity and runtime access

Keep stable actor IDs and separate device entitlements, authentication proofs and
sessions. Recheck live grants on each runtime request; keep device proofs in the
OS vault and the launcher parent. See [the focused decision](nd-658-portable-agent-identities.md).

## 2026-11-05 - ND-656: Snapshot descriptive credential labels on comments

- Status: Superseded by the 2026-11-08 current-author decision below.
- Decision: Keep optional descriptive labels on `ApiCredential`, separate from
  its name and scope grants. Copy the labels into `TaskComment` at posting and
  project them with the stored author name; comment edits preserve both.
  Owner-session services alone may administer credential metadata.
- Consequences: Model information remains historically accurate after credential
  rename, relabel, rotation, revocation or deletion. Existing comments keep an
  empty label array rather than inheriting metadata added after posting. The
  additive migration must precede the application deploy; token exchange and
  authorization contracts remain unchanged.

- Audit boundary: descriptive label edits remain display-metadata changes and
  do not add an `AuthAuditEvent` action. The existing authentication audit covers
  credential issuance, rotation, revocation, token exchange and request use.
  Label edits change neither authority nor historical attribution; posting-time
  comment snapshots remain the record of the labels used for each comment.
  A general metadata-change audit can be added separately if required.

## 2026-11-08 - ND-656: current public author identity for comments

- Status: Accepted following Dorian's explicit preference for current names and
  labels on all comments, including comments posted before metadata edits.
- Decision: Add a project-scoped `AgentAuthorIdentity` containing only public
  name and labels. Its stable ID matches the originating credential. A narrow
  credential trigger maintains it atomically and invalidates project activity;
  deleting the secret-bearing credential leaves the public identity intact.
  Comments reference this identity independently of their credential FK and
  resolve it in their existing authorized read, create and edit queries.
- Migration: Backfill current credential metadata and links for existing
  comments. A comment-insert trigger also links writes from older immutable
  deployments. Already-orphaned comments retain snapshots: their original IDs
  were removed by the old `ON DELETE SET NULL` behavior and cannot be recovered
  reliably. New display reads never access credential secrets or require owner
  access; forced RLS limits public identities to current project members.
- Consequences: Adding, removing or changing labels, and renaming an agent,
  changes every linked comment's author display. Empty current labels remain
  empty instead of falling back to posting-time labels. Open threads refresh
  on project metadata activity. Comment contents, creation/edit timestamps,
  permissions and task revisions are unaffected. This is current profile data,
  not evidence of which model generated an old comment; any future execution
  provenance must be modeled separately. Legacy snapshots remain a fallback.
## 2026-11-08 - ND-657: Bind agent bearer tokens to the current key generation

- Status: Proposed for review.
- Context: JWT `iat` uses whole seconds, while credential rotation records
  milliseconds. Timestamp comparison rejects newly exchanged tokens within the
  rotation second. Rounding the rotation time would accept old tokens, and a
  millisecond issuance claim would still be ambiguous for equal timestamps or an
  exchange racing rotation.
- Decision: Sign the credential's existing `publicId` into each token as
  `credentialPublicId`. Rotation already replaces this non-secret identifier
  atomically with the secret hash. The usage update matches it alongside project,
  creator, revocation, and expiry; issuance retains the generation read before
  secret verification. No new database column or migration is needed.
- Compatibility: Tokens without the claim remain usable only when
  `lastRotatedAt` is null. Previously rotated credentials must re-exchange once
  during rollout; accepting their legacy tokens cannot prove which key issued
  them. Malformed claims fail signature/payload validation. JWT expiry remains
  independent of the key generation.
- Consequences: New keys work immediately and old generations fail even across
  repeated rotations at one timestamp, clock skew, or delayed token issuance.
  The existing atomic authorization update and audit transaction remain intact.

## 2026-11-08 - ND-663: complete the Task persistence boundary

- Status: Proposed for user review; broader domain adoption remains a separate decision.
- Decision: Extend the existing Task data modules with named command reads,
  scalar write contracts, search documents and the legacy dashboard aggregate.
  Keep actor authorization, policy, transaction/retry boundaries and effect
  ordering in application services. All data operations require the caller's client.
- Alternatives: A generic repository would expose persistence vocabulary without
  owning projections; a Bridge or interchangeable backend interface has no second
  implementation to justify it. Focused functions behind the existing service
  facade provide the needed seam with less wiring. Single-statement operations
  are useful here because they constrain writable fields and own future content
  transforms, rather than forwarding arbitrary Prisma arguments.
- Consequences: Task application modules cannot directly use Task delegates or raw
  SQL. Data modules cannot import global Prisma or create independent transactions.
  Cross-domain comments, uploads, offboarding, aggregates and operational reminder
  SQL remain explicit exceptions in `docs/architecture/task-services.md`.
  Encryption will need those exceptions as well as the completed Task seam.

## 2026-11-08 ? ND-130: Project module capability restrictions

Use a shared module/action vocabulary for humans and agents. Human grants are
optional restrictions within existing owner/editor/viewer ceilings; null keeps
legacy access, an empty array denies all modules. Only project ownership grants
administrative authority. Membership and invitation grants are stored as nullable
JSON and copied on acceptance. Service checks and restrictive PostgreSQL policies
compose with existing tenant, private-note, author, and owner safeguards.

Split meeting/epic agent scopes from task scopes and migrate existing credentials
to explicit equivalent grants. Reserve shared-schedule scopes without changing
personal Calendar authorization. Shared broadcast messages carry invalidation
metadata only to prevent an already-authorized socket from leaking module
content after permissions change. This trades direct payload application for
capability-filtered refreshes. See the project-capabilities runbook for rollout.


## 2026-11-08 - ND-130: Editable agent scope grants

Owners may replace a credential's scopes in an audited transaction without
rotating its API key. Every authenticated agent request checks that the signed
token's scopes remain a subset of the live grants. Removing a scope therefore
rejects older broader tokens immediately; adding a scope requires a new token
exchange to use it. Scope replacement locks the credential first to serialize
concurrent owner edits. Meeting CRUD routes use the same agent-principal guard
as listing, with module and private-note checks retained in services and RLS.
## 2026-11-08 - ND-191: personal todos in the existing project queue

- Status: Proposed for review in ND-191; revised after product feedback.
- Decision: Store text-only personal todos in `ProjectTodo`, separate from
  Kanban tasks and meeting actions, but show them in the same Todo list.
  Capture assigns the authenticated human creator. Personal todos show
  **Only you**; existing meeting actions show **Project members**, including
  actions attached to private meeting notes. No second checklist or creator
  filter is exposed. Existing assignment and completion behavior is preserved.
- Authorization: Service predicates and forced RLS require the creator and
  current project membership. Project owners cannot access another person's
  items; agents and orphaned rows have no access. Editors/owners may manage
  their own items, and viewers remain read-only. Personal deletion uses
  `task:write`, since it removes only the actor's own item, not project content.
  ND-130's canonical capability function remains the authority through the
  restrictive adapter; neither grants nor the shared guard are duplicated.
- Migration: The new forward-only privacy migration replaces the initial
  shared-checklist policies. Existing rows become private to their recorded
  creator; creator-less rows remain inaccessible. Applied migrations are not
  rewritten and no existing data is deleted.
- Concurrency: Revisions protect edits, completion and deletion. Unknown,
  foreign, other-person, stale and deleted IDs return the same conflict.
  Failed saves and refreshes retain edit text, including when filters hide it.
- Activity: Personal changes do not emit project-wide activity or notifications.
  The client uses the existing local mutation lifecycle to refresh the actor's
  navigation count. Meeting completion and realtime transport are unchanged.
  ND-378 remains canceled; there is no global Todos or cross-project search.


## 2026-11-09 - ND-130 review: notification copies retain module authorization

Notifications and queued email are copies of protected module content. Enforce
recipient read capability at creation, reads, enqueue and dispatch, and add
restrictive notification policies. Definer-owned Realtime snapshots must apply
the same filter explicitly. Advance User.notificationAccessUpdatedAt on relevant
membership/owner changes; use it in snapshot versions so revocation refreshes
existing clients without regressing the cursor or mutating email fingerprints.

## ND-823: Docker runtime broker
Keep paired proofs and renewable tokens in a trusted host broker. Use per-worker TLS capabilities and Docker execution reconciliation; workers never mount a vault or Docker socket. See [the runbook](../docs/runbooks/docker-agent-broker.md).

## 2026-11-13 - ND-658: independent client sessions reuse runtime authorization

An already-running client explicitly opens an origin/project/identity binding
through an authenticated OS-account broker; every command carries a non-secret
session reference. No inherited ND environment, global current identity or MCP
is required. The native adapter, controlled launcher and ND-823 Docker adapter
share the runtime/proxy core. Idle leases and a cleanup journal bound orphaned
conversations without pretending to observe IDE lifecycle. See
[the portable identity decision](nd-658-portable-agent-identities.md#normal-start-client-adapter-2026-11-13).

## 2026-11-16 — ND-860: Meeting screenshots inherit note visibility

Store input/output screenshots in `MeetingNoteScreenshot`, with project-owned,
uploader-private drafts bound atomically when the note is saved. A composite
note/project foreign key and forced RLS enforce tenant ownership; restrictive
meeting capabilities and explicit note visibility prevent todo-only contexts
from exposing private images. Screenshot changes advance the parent content
revision. Proxy downloads through authenticated routes with `private, no-store`
so access and visibility changes apply to every subsequent read. Use the existing
storage providers and shared image previews, with a 4 MB per-image form upload
limit. Removed image objects are cleaned after the database transaction commits.

## 2026-11-27 — ND-950: Browser-approved standalone `nd` CLI and profile-scoped identity selection

Ship a zero-dependency standalone `nd` CLI (`packages/nd-cli`, installable outside any repository checkout via `GET /api/cli/nd.tgz`) paired through `/cli/authorize` and `AgentCliPairingRequest`. The CLI generates its 256-bit installation secret locally and sends only a SHA-256 digest; owner approval creates a standard 90-day `AgentRuntimeDevice` and `AgentRuntimeCredential` bound to an existing project identity, keeping actor continuity, live scope/Done intersection, and per-installation revocation in the existing runtime service and forced-RLS tables. Task commands (`nd tasks search`, `nd task comment`, etc.) cache and renew short-lived bearers inside the OS credential vault so coding clients receive zero pairing codes, broker steps, credentials, or session IDs. Identity selection granularity is per CLI profile (`ND_PROFILE`, default `default`, or `--profile NAME`) with no mutable global switch and an actor-mismatch guard on `nd login`, ensuring concurrent executions cannot change another execution's actor. See [the focused ADR](nd-950-browser-cli-pairing.md).
