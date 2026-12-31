# Development Journal

## 2026-12-30 - Task deadline display

- Shared one UTC deadline formatter per synchronous batch of labels. Review
  reproduced a stale default locale after an in-page browser locale change,
  so the formatter now expires at the next microtask. Tests cover grid
  rendering, locale switches, leap day and invalid inputs.
- Ran `node scripts/benchmark-task-deadlines.mjs` on Node 24.15.0 (fr-FR)
  against `e93218f5`. For 50, 500 and 2,500 labels the helper took
  19.386 → 0.589 ms, 180.806 → 2.801 ms and 660.051 → 18.472 ms respectively.
  These are medians of ten runs per version with alternating order after one
  warmup each and a microtask between batches. Outputs matched throughout.
  Host load varied during the run.

## 2026-12-30 - Scope local work and board access

- Updated the repository instructions and bundled NexusDash skill after
  local agent history showed repeated disconnected profiles, missing paths
  and edits against stale context. Clarified owner-controlled PR handoff.
- Checked the skill contract and replayed the instructions in isolated
  Codex threads. No live board, merge or deployment actions were used in
  the replay.

## 2026-12-17 - Media and document attachment types

- Extended the central attachment allowlist with audio (WAV, MP3, M4A, AAC,
  OGG, Opus, FLAC, WebM), video (MP4, WebM, MOV), ZIP, and Office documents
  (DOCX, XLSX, PPTX), plus filename-extension MIME fallbacks for agents and
  browsers that send an empty or generic MIME type.
- Added inline `<audio>` and `<video>` players to `AttachmentPreviewModal`
  using the existing inline download URL; ZIP and Office files render as
  download links through the shared file list.
- Centralized unsupported-type copy in `UNSUPPORTED_ATTACHMENT_TYPE_ERROR`,
  updated every upload surface error message, and added `accept` attributes to
  the task create/edit and context card create/edit file inputs.
- Kept the 4MB form and 25MB direct upload limits unchanged.

## 2026-12-31 - Protect direct uploads after transaction expiry

- Reproduced deletion of a retry's saved file after a delayed metadata read
  outlasted the 30-second Prisma transaction. The local reproduction used
  Prisma's timer and a simulated database adapter and storage provider.
- Task and context cleanup now commit a claim before deleting bytes. Failed
  finalization rolls back both attachment and activity writes. Added checks
  for failed and overlapping deletes, missed responses and draft visibility.
- Simulated a timeout in the installed S3 SDK. A single successful delete
  issued two requests. Claims now last until parent deletion so hidden SDK
  retries cannot race a later finalization.
- All 120 tests in seven focused attachment suites passed. Targeted ESLint
  and the RLS inventory check passed.
- Repeated all six delayed read, failed read and delayed delete cases using
  PostgreSQL 16, an application role without RLS bypass and local files.
  All six lost saved bytes before the fix. With cleanup claims, successful
  retries retained their bytes and pending deletion blocked finalization.
  The isolation matrix and six Chromium attachment scenarios passed.

## 2026-12-30 - Protect finalized context attachments

- Reproduced duplicate cleanup and deletion of a referenced file after a
  lost finalize response. Serialized cleanup and finalize by storage key
  and tested both retry paths. After review, the lock precedes a single
  card and attachment count query so revoked access cannot look like an
  orphan. All 41 focused tests passed. Browser coverage exercises retry,
  cleanup refusal, downloaded bytes and intentional deletion.

## 2026-12-15 - Confirm human task-comment mentions

- Live actor discovery showed the project owner had a username but no
  discriminator. ND-561 recorded the account in a production backfill dry run.
  The mention resolver skipped the account and comment creation only confirmed
  that the comment was saved.
- Bare mentions now resolve unique project usernames even when a member has no
  discriminator. The comment creation response includes `notifiedUserIds` so
  callers can verify that the recipient's in-app notification was saved.

## 2026-12-13 - ND-1038: mobile task modal, comment composer, and board UX

- Switched `RichTextEditor` and task modal/create/filter/related-task inputs
  to `text-base sm:text-sm` (`16px` on `< 640px` viewports) so focusing the
  comment composer or task fields no longer triggers iOS Safari auto-zoom.
- Reworked `TaskDetailModal` with a bottom-docked comment composer and
  always-visible `Add comment` button on both mobile and desktop (keeping the
  details + comments body independently scrollable above the dock), plus a
  full-viewport mobile sheet, visual-viewport keyboard height tracking, and a
  one-tap mobile `Details` / `Comments (N)` section jump bar (decoupled from
  activity metadata; the full-width `Close` footer stays visible at rest and
  yields only while a mobile virtual keyboard shrinks the viewport).
- Converted `TaskOptionsMenu` submenus (`Move to`, `Epic`, `Assignee`) to
  inline accordions on mobile so they stay inside the viewport, and updated
  `MentionAutocomplete` to flip upward when space below the caret is tight.
- Added a one-tap horizontal Kanban lane pill switcher (`xl:hidden`) showing
  all statuses and counts alongside the existing `<` / `>` arrow buttons.
- Added component tests and a `390x844` mobile Chromium E2E spec.

## 2026-12-13 - ND-1037: allow Tab key to autocomplete active @mention

- Added plain-`Tab` autocomplete handling to `MentionAutocomplete`, selecting
  the highlighted (or first selectable) human or agent suggestion once results
  for the active query have loaded and keeping focus in the editor.
- Initialized `activeIndex` to the first selectable actor on search completion
  and tracked `loadedQuery` so stale results during debounce/loading are never
  inserted by `Tab` or `Enter`, while `Shift+Tab`, modified `Tab`, and inert
  lists preserve normal keyboard focus traversal.
- Added component unit tests and a Chromium E2E spec covering `@*` + `Tab`
  autocomplete in task comments.

## 2026-12-10 - ND-1007: reconcile PR #721 with main

- Merged main at `4aa8a88c` and preserved both journal histories.
- Applied the shared loading skeletons from ND-936 to the compact project list.
- The production build and 12 focused Chromium tests passed, including the
  project list, context-card scrolling, and project smoke flows.

## 2026-12-09 - ND-1007: edit project icons directly

- Made the project icon open the emoji picker for owners. The icon sits
  beside the project name in the list and above the name field in the create
  and edit forms and Project settings.
- The list saves icon changes independently of other project settings.
- Verified keyboard selection, the folder reset, and project metadata
  preservation in Chromium against the restricted database role.

## 2026-12-08 - ND-1007: compact project list

- Replaced the Projects card grid with searchable rows based on the epic
  list. Rows show completion and project metadata, link to the dashboard,
  and provide owners with edit and delete actions.
- Counted Done and archived tasks in one grouped read for projects with
  task read access. Verified completion, search, mobile layout, and project
  management in Chromium with both the local and restricted database roles.
- Passed the PostgreSQL tenant-isolation matrix.
- Added optional project emoji icons to creation, list editing, and Project
  settings. Existing projects use the folder icon until an owner chooses an
  emoji. Verified the nullable migration, tenant-isolation matrix, and
  Chromium create, replace, clear, and reload flows on desktop and mobile.
- Switched project icons to the picker's artwork. Twemoji covers the existing
  catalog through Emoji 17.0, with Noto Emoji providing the nine Emoji 18.0
  additions.

## 2026-12-09 - ND-1008: reconcile PR #723 with main

- Merged main at `0c519897` and preserved both histories in the journal.
  Application files merged automatically.

# 2026-12-09 - PR #720: stabilize meeting-note layout check

- The Playwright smoke check sampled the editor and zoom controls separately
  during dialog entry, so the two measurements could come from different frames.
  The meeting-note test now requests reduced motion and retains its layout bounds.
- The mobile check waits for responsive layout after resize and still requires
  the document to fit the viewport.
- The Todos trigger is clicked after it moves to the body portal during hydration.
  The full meeting-note flow passed eight consecutive local Chromium runs.

# 2026-12-08 - PR #720: reconcile skeleton loading with main

- Merged main at `0c3419aa`; only `journal.md` conflicted, so both histories are
  preserved. Application files merged automatically.

## 2026-12-08 - ND-1008: bound the project context card list

- Kept the wider-screen grid and capped its height so long lists scroll inside
  the panel. Phones show a single swipeable row with a preview of the next
  card. A single card fills the available width on phones.
- Made card previews keyboard operable and restored focus to the title after
  dismissal. Added Playwright regression coverage for desktop overflow,
  keyboard focus, mobile overflow, and single-card sizing.
- Checked the rendered panel at 320, 390, 768, and 1440 pixels in Chromium.
  Emulated touch at phone widths verified both horizontal card scrolling and
  vertical dashboard scrolling from the card area.
- Lint, RLS inventory, production build, and coverage passed on Node 24.22.3.
  The unit/API suite passed 2,616 tests with 5 skips. The local Chromium suite
  passed 175 tests with 4 skips, including the existing context preview and
  multi-editor save checks.

# 2026-12-05 - ND-936: skeleton loading

- Added `components/ui/skeleton.tsx` with a shared `Skeleton` primitive and a
  screen-reader `SkeletonStatus` label, and moved every hand-rolled
  `animate-pulse` placeholder onto it.
- Route loading states now cover the home page, My work, project invitations,
  password recovery, email verification, the agent API docs, and the privacy
  page. The existing project, project dashboard, todos, and account skeletons
  keep their shapes.
- Content-loading surfaces show skeletons instead of a spinner or "Loading..."
  text: calendar events, the calendar summary stat, task comments,
  contributors, agent credentials, mention autocomplete, the emoji picker, and
  Kanban task search. Action feedback (Saving, Uploading, Refreshing) is
  unchanged.
- Kanban task search now pulses the lane cards while the query resolves instead
  of spinning inside the search input, and holds the archived Done group until
  the matches arrive.
- Lint, RLS inventory, 2,618 unit tests (4 skipped), coverage thresholds, and
  the production build pass locally. Local Playwright could not run because the
  Docker engine would not start on this machine; the full suite runs in CI.
# 2026-11-29 - ND-963: batch task-comment reaction reads

- Production `/projects/[id]` served Next.js's static 500 page during an agent
  write burst (2026-11-29 00:16-00:19 UTC). Each activity-version bump made
  every open task modal reload its comment thread and fire one reactions GET
  per comment; every request ran in an interactive RLS transaction, so ~20
  comments across several clients queued past Prisma's transaction waits
  (P2028) and the project page's own SSR read timed out.
- Added `GET /api/projects/[projectId]/tasks/[taskId]/comments/reactions`,
  returning every comment's grouped reactions from one RLS read. The task
  modal now issues one request per thread load instead of one per comment.
  The per-comment reaction endpoints remain the agent API and are unchanged.
- Added service, route, and component regression coverage: grouping with
  empty comments, 404 for foreign tasks, capability and scope denials, one
  `taskComment.findMany` per batch, stale-response isolation across task
  switches, and exactly one batched request with zero per-comment GETs for a
  three-comment thread.
- Local gates pass: targeted vitest, lint, RLS inventory, production build
  (the new route resolves ahead of `[commentId]`), and the full suite
  (2,626 passed, 4 skipped).
- Staging (preview `dd47998`, pinned to polling) validated: the three
  targeted reaction/live-thread specs pass, and an 18-comment thread load
  issued one batched GET with zero per-comment GETs, toggled a reaction,
  reloaded live after a new comment with one more batched GET, and stayed
  healthy through six rapid writes with no 5xx. Production was not touched.

# 2026-11-12 - PR #688: reconcile upload and thread merges

- Merged main at `917a642`, preserving both journal histories and both adjacent
  onboarding contract tests. No runtime code required manual resolution.
- All 18 onboarding contract tests and `git diff --check` passed.
- Broader validation results and local build limitations are reported at handoff.

# 2026-11-12 - PR #687: reconcile thread synchronization merge

- Merged main at `00755cf` after PR #696 landed. Preserved both journal
  histories in the only conflict; application files merged automatically.
- `git diff --check` and documentation reference review passed.

## 2026-11-12 - ND-837: synchronize PR #696 with main

- Merged main at `ec9f4afb1fad043130f599cd04533eea42d50339` into
  `fix/nd-837`. Git combined the changes without manual conflict resolution;
  retained the thread reconciliation fixes and current epic/roadmap updates.
- Lint, RLS inventory, production build, 2,526 unit/API tests (3 skipped),
  and coverage thresholds pass on Node 24.22.1. Coverage remains 95.56% lines
  and 89.12% branches. The saved-position test failed under default worker
  load, then passed in isolation and in both full two-worker runs.
- All seven Chromium checks pass: the two-human-session plus agent thread
  regression and the project/task/attachment/context/meeting/roadmap/calendar
  smoke suite. Existing Preview verification remains pending as previously
  recorded; this merge does not claim deployed runtime validation.

# 2026-11-12 - PR #687: refresh merge compatibility

- Merged main at `ec9f4af` into the upload branch. Resolved the journal-only
  conflict by preserving both histories; application files merged automatically.
- Verified the resolved merge with `git diff --check` and reviewed documentation
  references. No application code was changed during conflict resolution.

# 2026-11-12 - ND-832: epic color cues

- Restored the Kanban epic colors as compact flags beside each epic name.
  The same flag appears in the details dialog, with a tinted background
  and a foreground adjusted for each theme.

# 2026-11-11 - ND-832: bounded epic rows and details

- Replaced the card grid and browse toggle with immediate, searchable rows.
  Matched the Kanban height cap and retained row-level edit, archive and delete.
- Moved description, attribution and every linked task into a details dialog.
  Tasks follow Backlog, Blocked, In Progress and Done order. Task links hand
  focus to the board modal and preserve modified-click navigation.
- Moved editing into a dialog so list filtering cannot hide an active draft
  or leave its project refresh lock inaccessible.
- Merged current main and retained both journal histories while resolving
  the journal conflict, including conflict markers already present on main.
- Stabilized the newly merged roadmap touch-insertion test by completing
  a client interaction before measuring its hydrated drag handle.

# 2026-11-11 - ND-832: Search-first Epics section

- Moved epic creation into the shared responsive dialog. Successful saves update
  the local list immediately and select Active when creation starts from Archived.
- Made name and description search the default within each view. Show all
  reveals the selected list, and clearing the search restores the compact view.
- Ran 12 focused Chromium scenarios covering the desktop and mobile creation
  flows, search, archive and restore, attribution, and linked tasks.
# 2026-11-11 - ND-831: mobile review fixes

- Made mobile insertion gaps visible during drag and aligned their touch
  selection with the finger position. Kept desktop and keyboard selection
  on the existing drag library path.
- Wrapped long names in confirmation descriptions and extended the 320px
  browser checks to verify the full event name and a drop inside the gap.
- Merged current main and preserved both journal histories. Validation
  evidence is recorded on PR #695.

# 2026-11-11 - ND-831: mobile roadmap layout

- Reproduced clipped milestone titles and event actions at 320px. Constrained
  the mobile grid to the panel width and let long titles wrap in milestone
  headers, event cards, and event details.
- Enlarged primary touch targets and added Playwright coverage for grouped
  milestones at 320px, 375px, and 430px and horizontal scrolling on desktop.
- Kept the original drag handle mounted on narrow screens and measured the
  drop lanes before lift. Verified touch scrolling and moving an event between
  milestones in Chromium.

# 2026-11-11 - ND-673: reconcile local uploads with main

- Merged current main into PR #687, retaining bearer multipart uploads, exact
  credential attribution, private drafts and main's task capability checks.
- Preserved reaction and attachment schema relations, PostgreSQL lifecycle
  checks, endpoint tests and both documentation histories.
- Combined validation evidence is recorded on the PR before handoff.

# 2026-12-30 - A09a use the task creation service result

- Confirmed the single successful creation path loads the full task. The route now reads the required task directly and retains the public task ID, mapped attachments and project activity version.
- Added assertions for JSON and multipart response versions and the service failure returned when the task cannot be loaded.

# 2026-11-08 - ND-673: agent multipart task uploads

- Enabled bearer principals on the existing task attachment form route and
  propagated credential identity through scope checks, storage paths and actor
  attribution. Reused the existing MIME/4 MiB limits and draft protections.
- Published multipart schemas and the JSON-create then multipart-upload path for
  local storage, retaining R2 direct upload and the multipart-at-create restriction.
- Added local/API checks for regular and comment files, invalid tokens, missing
  scopes, MIME/size rejection, attribution, privacy, binding and download/removal.
- Lint, RLS inventory/matrix, 2,408 unit/API tests (3 skipped), coverage thresholds
  and build passed. Eight local browser scenarios passed initially; the meeting
  smoke bounding-box assertion missed its tolerance by 2.5px and passed an
  unchanged isolated rerun. All three hosted upload/draft lifecycle checks passed.
- Preview workflow 42491849366 verified `164ae18b` at
  `https://nexus-dash-2527p5sp8-dorian-agaesses-projects.vercel.app`, covering the
  multipart path and existing R2 direct upload, actor history and draft ownership.

# 2026-11-11 - ND-674: reconcile actor and mention contracts with main

- Merged current main into PR #688, retaining actor discovery and mention
  contracts alongside reaction documentation, schemas and contract tests.
- Resolved adjacent README, journal and onboarding-test additions by preserving
  both branches. Validation results are recorded on the PR.

# 2026-11-10 - ND-674: mention-preservation review follow-up

- Qualified the guide, OpenAPI descriptions, curl example and README: stored
  mention labels must be checked against current actor discovery before PATCH.
  Renamed agents need current visible tokens; revoked/expired selections require
  explicit reselection or removal after `task-comment-agent-mention-invalid`.
- Explained that silently filtering IDs removes omitted mentions on a successful
  PATCH, and absence from a bounded search response does not prove inactivity.
- Documentation-only validation: `git diff --check`, local link checks and
  reference review against actor discovery and mention-resolution services.

# 2026-11-08 - ND-674: actor discovery and mention contracts

- Published actor search with its three alternative scopes, normalization,
  12-result bound and active-only response shape. The guide labels OR scopes.
- Completed human mention selections and agent mention response schemas, added
  discovery-based rich-text examples, and documented replacement on PATCH.
- Removed the incorrect raw-HTML maxLength from comment edits. Documented the
  normalized plain-text projection limit and required human discriminator.
- Added runtime/contract tests for alternative scopes, response fields, bounds
  and a browser/API example for mention preservation and rich-text limits.
- Lint, RLS inventory, 2,404 unit/API tests (3 skipped), coverage thresholds and
  build passed. The local and hosted discovery/mention/browser contract tests
  passed. Workflow 42492696187 verified `ae82a86bcb16c79dfd33bbab426c2c33ac0f88d6`
  at `https://nexus-dash-k7hq700v1-dorian-agaesses-projects.vercel.app`.

# 2026-11-11 - ND-672: reconcile reaction parent validation with main

- Merged main at `7c7d5978ddaaa62ea8b72cb516cf80d45cf7cbf1` into PR #686.
  Preserved nested parent validation alongside current task capabilities,
  independent reaction actors, attachment attribution and draft ownership.
- Retained both documentation histories, attachment schema relations and
  PostgreSQL lifecycle checks. Validation evidence is recorded on the PR.
- Node 24.22.1 validation passed: lint, RLS inventory, 2,522 unit/API tests
  (3 skipped), coverage thresholds, PostgreSQL isolation matrix and production
  build. Both local Playwright reaction scenarios passed for actor isolation
  and nested parent rejection with human and agent callers.

# 2026-11-08 - ND-672: nested reaction parent validation

- Forwarded task and comment IDs through reaction routes and validated the entire
  project/task/comment/reaction chain before reading or mutating reactions.
- Added route/service mismatch tests and a real API regression with two threads
  and human/agent requests, checking that rejected paths leave both unchanged.
- Lint, RLS inventory/matrix, 2,405 unit/API tests (3 skipped), coverage thresholds
  and production build passed. Both targeted local reaction browser/API scenarios
  passed, including credential lifecycle and mismatched parent non-mutation.

# 2026-11-11 - ND-671: main reconciliation and reaction usage guidance

- Merged current main into PR #685, preserving independent reaction actors,
  attachment attribution and private draft ownership. Kept both PostgreSQL
  lifecycle checks and applied current task capability checks to reactions.
- Added reaction-first acknowledgment guidance to AGENTS.md, the workflow
  runbook and the hosted agent guide, while retaining required work evidence.
- Combined validation and active-branch preview evidence are recorded on the PR.

# 2026-11-08 - ND-671: independent reaction actors

- Reaction rows now store human/agent kind, nullable credential and a durable
  snapshot. Human storage ownership stays separate from reaction identity.
- Extracted the reaction service, shared actor-aware projection, and serialized
  atomic toggle/replacement. Agent responses no longer project the human owner
  as their reactor; tooltips identify agents. Published the three reaction routes.
- Added a three-actor lifecycle browser test and PostgreSQL coverage for agent
  reaction reads, write denial and credential deletion history.
- Lint, RLS inventory/matrix, 2,402 unit/API tests (3 skipped), coverage thresholds,
  build and seven local browser checks passed. Hosted lifecycle and tooltip
  checks passed at `https://nexus-dash-mrrtbkqj3-dorian-agaesses-projects.vercel.app`.
  Workflow 42490841055 verified `230ea34d69a4eb911ed07f87dff49c7dfd53dc86`.

# 2026-11-10 - ND-670: reconciliation after ND-669 merged

- Merged current main at `01dc9763ba8f6813455bbaf2132cdfd82043e015` into
  PR #684 after GitHub retargeted it to main. Preserved the original ND-670
  application delta alongside main's capability and current-author changes.
- Resolved duplicated parent additions in uploader helpers/imports and tests;
  retained exact-actor draft checks, credential-specific keys, atomic binding
  and both README/journal histories. Whitespace checks passed with main's
  existing CRLF handling. Combined CI and Preview evidence are recorded on the PR.

# 2026-11-08 - ND-670: draft attachment ownership

- Bound unpublished task files to the exact human or credential uploader for
  download, comment publication and removal. Human project owners retain an
  explicit removal-only moderation exception.
- Agent direct uploads now use credential-specific object paths. Serialized
  finalization/cleanup rejects already-finalized objects. Human legacy paths
  remain valid only for humans. Published files retain project-reader access.
- Comment binding now always uses a transaction and propagates a failed atomic
  bind through rollback before returning an error, avoiding orphan comments.
- Added a three-actor browser/API regression with cross-actor denials, concurrent
  publication, posted reader access and revoked/expired credential rejection.
- Lint, RLS inventory/matrix, 2,405 unit/API tests (3 skipped), coverage thresholds
  and production build passed. Eight local browser scenarios passed after fixing
  the new fixture creator fields. Preview workflow 42490026682 verified runtime
  `1f07733c2c80fa1eee6e377298da214dc542fc7d`; the hosted three-actor regression
  passed at `https://nexus-dash-bqppck26v-dorian-agaesses-projects.vercel.app`.

# 2026-11-10 - ND-669: current-main reconciliation

- Merged current main at `2e1245779416338c3515eab82b29a1b65a103874` into
  PR #683 without rewriting the stacked branch history. The only conflict was
  the README's adjacent additions; retained task attachment attribution and the
  project-capabilities runbook link. Application code merged automatically.
- Verified the ND-669 application delta against main is preserved. Whitespace
  checks account for main's existing CRLF files; combined validation and preview
  evidence are recorded on the PR before handoff.

# 2026-11-08 - ND-669: task attachment attribution

- Added uploader kind, credential relation and durable display snapshot to task
  attachments, keeping the user as the storage/RLS owner. Existing rows remain
  human-attributed. Reused the project actor resolver and retained nullable
  credential references so deletion preserves history.
- Task create/link append, form/direct uploads, comment attachment projections
  and file/link presentation carry the uploader. Attachment mutation activity
  includes the actor; human writes clear stale agent editor metadata.
- Added service, projection, real PostgreSQL and browser/API lifecycle coverage.
  Validation uses disposable PostgreSQL on port 55669 with the Realtime stub
  installed before migrations. Lint, RLS inventory, production build and the real
  PostgreSQL matrix passed; eight local Playwright checks passed.
- Preview workflow 42488988388 checked out commit
  `21f418e8a29059abc306d106c64117baebc6bff2`; the hosted task upload lifecycle
  test passed at `https://nexus-dash-qfb71g6fi-dorian-agaesses-projects.vercel.app`.
  It verified R2 upload/download, distinct credential labels, deletion history,
  UI display and human deletion. All 2,403 unit/API tests passed (3 skipped).


This file is a concise execution log.
Use it for important implementation milestones, blockers, validation runs, and release evidence.

# 2026-11-08 - ND-656: merge ND-657 and restore label-editor focus reliably

- Integrated main after ND-657 merged, preserving both ADR and journal histories
  and retaining its key-generation token checks alongside scope compatibility.
- Investigated the failed CI focus assertion. Label saves raced a whole-page
  refresh and a one-frame focus callback; wait until the restored Edit labels
  button is mounted and enabled. Project activity already refreshes comment
  readers, so label saves keep the current dialog local. Added a regression
  where the parent remains disabled after the save promise resolves.
- Validation and the refreshed merge handoff are recorded in PR #661.

# 2026-11-08 - ND-656: current names and labels across comment history

- Replaced posting-time display with a retained public agent author identity,
  following Dorian's revised direction. The additive migration backfills linked
  old comments; credential triggers maintain current metadata and preserve it
  after key deletion. Previously orphaned comments retain their fallback.
- Comment reads/create/edit resolve current public metadata in their existing
  queries, including empty label lists. Project activity refreshes open threads
  without rewriting comment content, timestamps or task revisions. Added real
  PostgreSQL backfill, retention, RLS and cross-tab viewer regressions.
- Integrated current main and preserved both journal histories. Superseded the
  original snapshot ADR and updated user/API docs; validation and the refreshed
  Preview handoff are recorded in PR #661.

# 2026-11-08 - ND-656: credential loading across shared Preview migrations

- Identified the deployed owner-list failure as Prisma P2023: `meeting_read`
  was absent from ND-656's generated scope enum after ND-130 added/backfilled
  scopes in the shared Preview database. Token exchange already filtered its
  raw scope strings, so the earlier agent-comment check missed this owner path.
- Reproduced the HTTP 500 with a real PostgreSQL enum extension. Filter scope
  relation reads before Prisma deserialization for listing, create, rotation
  and revoke. Supported scopes remain unchanged; newer stored grants are not
  deleted or rewritten by credential management.
- Added a browser regression for owner loading, label edits, rotation, revoke
  and retention of future scope grants. Updated the Preview rollout runbook;
  validation and deployed owner-flow evidence are recorded in PR #661.

# 2026-11-08 - ND-656: remove the automatic agent-name suffix

- Removed the automatically appended `(agent)` from comment and creator names,
  attention/assignment display text, and meeting-todo identity presentation.
  Agent kind, credential IDs, avatars, descriptive labels and original name
  snapshots remain intact. Explicitly named text is preserved verbatim.
- Updated API documentation and existing attribution regressions. Validation
  and the refreshed Preview handoff are recorded in PR #661.
- Integrated ND-663 after it merged during this change; preserved both ADR
  entries and the completed Task data-access boundary alongside the name fix.

# 2026-11-08 - ND-656: Enter-to-add labels and task-label colors

- Replaced comma-separated credential label fields with one shared chip editor
  for creation and management. Enter explicitly adds a label; blur preserves
  pending text, and save focuses pending text until it is added or cleared.
  Individual remove buttons support label removal without rewriting a string.
- Show the Enter instruction only for a focused, non-empty input. Reuse task
  label color assignment and dark foregrounds for editor chips, directory
  badges and comment attribution. Existing validation and snapshots remain.
- Updated interaction regressions and documentation. Validation, refreshed
  Preview evidence, and the requested ND-1 Preview comment are recorded on
  PR #661; credentials remain in the user-provided ignored env file.

# 2026-11-08 - ND-656: review after ND-655 merged

- Integrated current main after PR #660 merged and resolved the stale stacked
  UI, documentation, schema and test conflicts. Kept the accepted directory,
  shared scrollbar, and protected Copy and close key handoff unchanged.
- Added descriptive labels to the extracted creation form and credential
  details dialog, retaining directory/comment badges and name-or-label search.
  Label errors belong to their credential; saving locks competing credential
  actions. Invalid fields receive focus; save/cancel restore the edit trigger.
- Reviewed owner authorization, validation, additive metadata migration and
  posting-time comment snapshots. Existing review feedback is already resolved.
  Updated browser checks exercise the merged dialogs, failed/pending saves,
  focus, maximum-length labels on mobile, and historical comment attribution.
- Validation and the refreshed Preview handoff are recorded in PR #661.

# 2026-11-08 - ND-657: reconcile review against current main

- Addressed PR #671's integration blocker by merging main at `2f65f739` into
  the existing task branch. Preserved both sides of the ADR and journal
  additions, including ND-663 and ND-191, and retained the single-exchange
  browser assertion instead of main's temporary retry workaround.
- The review found no actionable correctness or security defects in ND-657.
  Application auth code is unchanged; integrated validation and the final
  commit are recorded on PR #671. Its base is now main, so the earlier stacking
  instructions are historical. ND-657 remains In Progress for final review.


# 2026-11-08 - ND-657: immediate agent token use after key rotation

- Started from current main in an isolated worktree, then included ND-655's
  branch as the prerequisite so its temporary browser re-exchange polling can
  be removed in this change. ND-656 is independent and is not included.
- Bound signed bearer tokens to the credential's existing public key ID. The
  atomic usage write checks that generation with the existing project, creator,
  revocation, and expiry filters. No schema change or timestamp tolerance is
  needed. Legacy tokens are accepted only on never-rotated credentials;
  previously rotated credentials must re-exchange their current key at rollout.
- Added signed-claim validation, API-guard propagation, exchange-race coverage,
  and real PostgreSQL service regressions at .000, .001, and .999 with a frozen
  Date clock. Repeated same-millisecond rotations reject every previous key and
  token; delayed old-generation issuance, revocation, and expiry remain denied.
- Initial validation passed: 37 focused unit/API checks, all three deterministic
  PostgreSQL boundary cases, lint, RLS inventory, production build, and the full
  PostgreSQL isolation matrix. Full unit/coverage and browser runs are in progress.
  Initial local setup attempts omitted unit-test DATABASE_URL and the matrix's
  pre-migration Realtime stub; reruns use the documented explicit environment and
  a separate matrix database initialized with that stub.
- Final implementation validation: local lint, RLS inventory, 2,393 unit/API
  tests (three expected skips), production build, and PostgreSQL isolation passed.
  [Quality Gates 42427535277](https://github.com/dorianagaesse/nexus_dash/actions/runs/42427535277)
  passed every job on `be33dc8aa4455e014cfa9b7fa972ec9179b9613d`, including
  coverage (94.34% statements, 88.64% branches, 95.47% lines), all 136 browser
  checks (two expected skips), and the container build.
- The full local browser run passed 135 checks with two expected skips and one
  unrelated meeting-todo dialog-opening timeout. That exact check passed unchanged
  in isolation, and the full CI browser run was green. All four ND-655 UI checks
  and the three deterministic ND-657 database cases passed in the full local run.
- Delivered [PR #671](https://github.com/dorianagaesse/nexus_dash/pull/671),
  stacked on ND-655 until its human merge. The final journal follow-up changes
  documentation only; application code and tests match the validated implementation.
  Automated review was requested; review results and any follow-up remain on the PR.

# 2026-11-08 - ND-191: lightweight project checklist

- Implemented text-only standalone checklist capture on the existing project
  Todos page, with inline editing, completion/reopening, creator filtering,
  owner deletion, and draft recovery after failed or conflicting writes.
  Meeting follow-ups and the personal floating panel retain their contracts.
- Used an isolated worktree from `origin/main` (`9d61fb52`) and opened PR #682.
  Dorian canceled ND-378 during implementation; recorded the cancellation and
  narrowed the epic to ND-191. No global search or navigation was implemented.
- Coordinated `task:read/write/delete` with ND-130 / PR #680. The checklist's
  RLS adapter delegates to the canonical capability function when installed;
  no capability grants, identity framework, or realtime transport were copied.
  Tested both baseline role enforcement and late capability-provider arrival.
  Also applied ND-130's actual schema/enforcement migrations from `ebebbcfc`
  to an isolated database containing ND-191: legacy, denied, task-read,
  task-write, and meeting-only grants behaved correctly, and editors could
  never delete checklist rows.
- PostgreSQL validation used a dedicated container on port 55191. Installed
  the existing Realtime policy stub before migrations for the standard matrix.
  Local checks use Node 24.22.1; full Vitest runs use explicit `NODE_ENV=test`,
  one thread worker and the verbose reporter on Windows.
- Validation: full unit and coverage runs passed (2,425 tests, 3 skipped),
  plus seven focused checklist recovery/filter tests. Coverage: 94.39% statements,
  89.06% branches, 97.05% functions, 95.55% lines. Lint, RLS inventory, real
  PostgreSQL matrix and production build passed. The full local browser run had
  134 passes and 2 skips; its sole failure was a checklist test expecting a
  checkbox to stay mounted after moving into Completed. Corrected that assertion
  and rebuilt: all eight checklist/meeting-todo browser tests passed. Desktop
  (1440px) and mobile (390px) captures are attached to the Playwright report;
  the design detector returned no findings. Copilot review was skipped per
  Dorian's instruction because it is currently unavailable.
- A fresh visual/source review caught an active draft being closed by a
  different item's mutation. Limited editor closure to saving that item's text;
  unrelated completion/deletion and completion of the edited item now preserve
  the draft. Regression tests cover each path.

# 2026-11-08 - ND-425: agent task-edit coverage audit

- Audited the current Kanban UI, shared task contracts, routes, services,
  attachment/comment actor policies, and hosted agent OpenAPI from
  `origin/main` at `9d61fb5243f90931fe238fc359324be24f516548`, using an isolated
  worktree to preserve unrelated root edits.
- Confirmed ND-649's PR #657 is merged. The user-authorized attempt to move
  ND-649 to Done returned 403 `agent-done-move-disabled`; left its credential
  permissions unchanged and reported the required owner action.
- Added `docs/audits/nd-425-agent-task-api-coverage.md` with per-operation
  coverage, source-derived findings, explicit exclusions, and historical
  closure of ND-424 / GitHub #486 and ND-451. Corrected the runbook's stale
  assertion that existing task link attachments can be edited in the UI.
- Searched the live task/epic inventory and created the related epic
  "Agent task API parity and actor-safe collaboration" with ND-669 through
  ND-674: task attachment attribution, unpublished uploader isolation,
  reaction attribution, nested reaction parents, local-storage task uploads,
  and actor/mention contract documentation. Read back each card to verify its
  Backlog lane, labels, criteria, report attachment, epic and relationships.
- Validation: documentation-only diff; `git diff --check` and relative-link
  validation passed. Inspected existing regression tests; no runtime tests,
  schema changes, deployments or production file/reaction probes were needed.

# 2026-11-08 - ND-375: production Broadcast configuration investigation

- Recorded Dorian's decision to retain Vercel Pro and picked up ND-375 for the
  remaining Supabase review. Kept root roadmap edits untouched by using an
  isolated documentation worktree from `origin/main` at `ac7b2fa3`.
- Production revision `0c5bd59` reports Broadcast, issues session tokens, and
  records polling fallbacks. Fresh environment checks reproduce HTTP 401 for
  the preferred Production publishable key, versus HTTP 200 Auth settings and
  HTTP 101 WebSocket upgrade for the valid publishable value under the legacy
  setting. Preview keys validate and sampled Preview transport is polling.
- Added the evidence, limitations, hosting decision, and staged repair plan in
  `docs/reports/nd-375-production-realtime-investigation.md`; documented the
  resolved-key operator preflight in the runtime environment runbook.
- No Production runtime settings, deployments, schema, or test fixtures were
  changed. Database load and authenticated private-channel acceptance remain
  unverified. Follow-up card creation was rejected by automatic approval review
  (`blocked by policy`); its proposed scope is preserved in the report. ND-375
  remains In Progress.
- Documentation validation: `git diff --check` passed; relative report/runbook
  links resolve and the linked Supabase key/report references were reviewed.
- Follow-up at 11:04–11:08 Paris: Dorian corrected the preferred Production
  publishable key. A fresh pull and direct checks now return HTTP 200/101.
  Manual staging run 42469846601 succeeded; checkout logs, deployment metadata,
  and health verify the unchanged live source `0c5bd59`. Staged deployment
  `dpl_2QF7kBTw64Lb2XBT2v45jvR5cjqc` serves root/readiness with HTTP 200 and
  has no aliases. No migration or promotion ran; signed-in acceptance is next.
- Staged acceptance follow-up: Dorian confirmed a task created in the normal
  browser appeared automatically in a separate Incognito session, with both
  windows visible and no refresh or focus change. Recorded this as manual
  cross-session project-delivery evidence, not a complete notification,
  token-renewal, or authorization regression run.
- Resolved the PR #670 journal conflict against `origin/main` at `4448df01`,
  preserving both the ND-375 and ND-655 histories. Production promotion and
  the remaining operational review stay separate from this documentation merge.

# 2026-11-08 - ND-655: copy the issued key before closing

- Applied the user's revised direction: retain the one-time key's outside-click
  and Escape protection, remove the close icon, and replace Hide key with the
  primary Copy and close action. It waits for successful clipboard writing
  before clearing the secret and shows pending feedback during the operation.
- Clipboard failures retain the visible key and offer retry or an explicit
  Close after manual copy recovery action, avoiding a trapped dialog when
  browser clipboard access is unavailable. The regular copy actions remain.
- This supersedes the preceding dismissal change. Updated regression checks,
  validation results, and the final Preview are recorded in PR #660.

# 2026-11-08 - ND-655: restore standard API-key dialog dismissal

- The one-time key guard suppressed backdrop and Escape dismissal, causing the
  reported trapped interaction. Restored both paths and added the standard
  top-right close button. The existing Hide key button and one-time key warning
  remain available.
- Updated the browser regressions to close a newly created key by backdrop,
  a rotated key by Escape, and another key with the close icon. Each path must
  keep project settings open and return keyboard focus to the directory.
- Continued on PR #660's working branch, including current main. Validation
  and the replacement Preview are recorded in the PR.

# 2026-11-08 - ND-655: use the app scrollbar in Agent access

- Replaced the native scrollbar shown in the expanded credential form with the
  existing thin, muted-thumb, transparent-track treatment used by task dialogs,
  board lanes, and the agent guide. Extracted the guide's unchanged class list
  into a shared UI utility and reused it for creation, management, key handoff,
  setup, and the surrounding project settings scroll area.
- Continued on `feature/nd-655-agent-access-list` / PR #660 and merged current
  main. The temporary `chore/nd-655-before-uiux-review` comparison branch is
  unchanged. This is a visual consistency fix; the creation layout and behavior
  retain the earlier implementation and its validation/focus refinements.
- Validation results, desktop/mobile render evidence, and the branch Preview
  are recorded in PR #660.

# 2026-11-06 - ND-655: UI and UX review of PR #660

- Kept the credential directory and focused dialogs after two independent
  Impeccable assessments. The detector found no primary findings or advisories
  across the seven agent-access components. Reviewed baseline desktop/mobile
  screenshots and the creation flow; the browser access host was unavailable,
  so Playwright supplied rendered evidence without a live overlay or server.
- Protected the one-time API key from Escape/backdrop dismissal, retaining the
  explicit Hide key action and explaining its consequence. Custom access now
  includes resource actions; inactive credentials cannot appear to complete work.
- Expanded the completion switch to a 44px-high control including its label,
  corrected its dark-theme thumb, and respected reduced motion. Names wrap at
  word boundaries when possible. The settings close control now shares the
  mobile heading row instead of consuming a separate row.
- Creation validation now associates errors with the relevant name or permission
  choice and moves focus there. Extended the existing browser regressions for
  these recovery paths, key retention, effective access, and narrow layouts.
- Used a dedicated worktree and isolated PostgreSQL container on port 55655.
- Validation passed: lint, RLS inventory, 2,344 unit/API tests (3 skipped),
  coverage gates (95.33% lines), production build, and the three ND-655 browser
  checks (18s). Inspected 1440px desktop and 375px mobile in both themes; browser
  checks also cover 812px landscape and reduced motion. The full local suite
  reproduced the previously documented ND-433 recovery failure. A shrinking
  checkbox locator in the new keyboard check was corrected before its passing
  rerun. Current-head CI is linked from PR #660.
- [Preview workflow 42256963351](https://github.com/dorianagaesse/nexus_dash/actions/runs/42256963351)
  passed. Checkout logs verify branch `feature/nd-655-agent-access-list` at
  implementation revision `f4189e85ad92c2aaa42df0eeb878e93f8f0c575e`.
  The [pinned Preview](https://nexus-dash-32r1jf1mw-dorian-agaesses-projects.vercel.app)
  returned health 200; its stable sign-in alias is unchanged. Deployed flow tests
  could not seed sessions with stale saved Preview database credentials.
  Computer Use ended because it could not verify the browser URL. Local rendered
  checks and CI provide the UI evidence; no live overlay was injected.

# 2026-11-05 - ND-659: enforce release impact decisions

- Created the fix card and linked GitHub issue #662 after checking the board
  for overlap with the completed ND-457 release-boundary work.
- Release CI now requires a unique impact and rationale in the new changelog
  section and validates the exact next patch/minor/major version. The first
  stable baseline additionally records explicit maintainer approval; existing
  changelog sections and ordinary product PRs need no metadata changes.
- Shared version-step arithmetic between the helper and CI, added helper
  reminders, and documented fix-only, mixed, and stable-baseline releases.
- Added regression coverage for declared impacts, invalid/duplicate/missing
  decisions, skipped versions, patch resets, and committed head-ref reads.
- Validation on Node 24.22.1 passed: lint, RLS inventory, release-policy check,
  unit/API tests (2,337 passed; 3 skipped), coverage (94.16% statements,
  88.11% branches, 97.39% functions, 95.33% lines), production build, and
  `git diff --check`. Unit/build checks used the documented local placeholder
  environment; the initial test attempt lacked `DATABASE_URL` and was rerun.
- No UI, auth, or database behavior changed, so E2E and the PostgreSQL matrix
  were not required. Copilot review monitoring is omitted per user instruction.

- Follow-up review: checked Zoukou's PR notes against ND-659 and addressed
  all three. The release helper now rejects skipped explicit versions before
  mutation or decision output; CI field errors explain the unindented,
  case-sensitive format; invalid impacts name the version section and runbook.
- Follow-up validation on Node 24.22.1 passed: 52 targeted tests, all 2,344
  unit/API tests (3 skipped), lint, RLS inventory, coverage, production build,
  release-policy validation, and `git diff --check`. No additional blocking
  issues found against the task's acceptance criteria.

# 2026-11-05 - ND-655: redesign Agent access on the ND-654 baseline

- Rebased PR #660 onto `0c5bd59` (merged ND-654). The old immutable Preview
  reproduced an owner credential-list 500; Vercel logs identify Prisma P2022
  for removed `Project.agentCanMoveTasksToDone`. The rebased service and generated
  client read `ApiCredential.canMoveTasksToDone` instead. Older Preview links
  need retirement after validation of the new deployment.
- Replaced the setup-heavy tab with a credential directory, compact agent/access
  counts, a search and filter toolbar, readable access summaries, and independent
  completion controls. Creation, credential management, one-time keys, and setup
  instructions have focused dialogs; audit history has its own Activity view.
- Completion controls explain when Task Write is missing. Status, lifecycle
  dates, and public IDs remain available in Manage. Moved form, detail, key,
  setup, and presentation responsibilities into focused components.
- Branch rules rejected the rebase force-push. Preserved PR #660 through a
  normal integration merge (`1a52c05`) whose tree exactly matches the locally
  rebased result; ND-654 is an ancestor and no repository rules were changed.
- Final lint, RLS inventory, 2,315 unit/API tests (3 skipped), coverage gates
  (95.33% lines), and production build passed locally. The local full browser
  run suffered an abnormal stall (125 passed, 2 skipped, 5 failures); four
  additional failures passed on a fresh-server rerun, leaving the previously
  reproduced local ND-433 baseline failure.

# 2026-11-06 - ND-655: validate the redesigned tab and repair Preview handoff

- [Quality run 42066431782](https://github.com/dorianagaesse/nexus_dash/actions/runs/42066431782)
  passed every job on `1a52c05b8fbead8cca6c768cfb3ae0ef35673a8e`, including
  2,315 unit/API tests, coverage, build, PostgreSQL tenant isolation, all 130
  browser checks (2 skipped), and the container image.
- [Preview run 42066421990](https://github.com/dorianagaesse/nexus_dash/actions/runs/42066421990)
  passed. Checkout logs and readiness verify branch revision `1a52c05` on the
  [new immutable deployment](https://nexus-dash-jl9iqesy9-dorian-agaesses-projects.vercel.app).
  All five ND-654/ND-655 browser checks passed there (40.9 s). The same signed-in
  credential-load probe that returned 500 on the old Preview now returns 200.
- Refreshed desktop, mobile, and creation-dialog captures. Retired old Preview
  attachments from ND-655 and linked its ND-654 dependency; PR #660 keeps the
  current deployment and final validation evidence for review.
- Main advanced during handoff. Integrated `83eda9c` through merge `c89ca2d`,
  preserving both journal histories and adopting its dependency/release-policy
  updates. Core checks pass with 2,344 unit/API tests (3 skipped).
- Added explicit focus restoration for creation, management, and setup dialogs.
  A keyboard regression caught Escape dismissing the parent settings dialog;
  scoped child-dialog handling now closes only the current agent dialog and
  restores its trigger. All six ND-654/ND-655 browser checks pass locally.
- Final [Quality run 42200169133](https://github.com/dorianagaesse/nexus_dash/actions/runs/42200169133)
  passed every job on `2311a5ae9fc6d3c19b9bbbb96db86efc4eea405c`: 2,344 unit/API
  tests (3 skipped), coverage, build, tenant isolation, 131 browser tests
  (2 skipped), and container image. Local full-suite verification finished
  with 130 passed, 2 skipped, and only the previously reproduced ND-433 failure.
- Final [Preview run 42200161671](https://github.com/dorianagaesse/nexus_dash/actions/runs/42200161671)
  passed and its logs verify checkout of `2311a5a`. All six deployed ND-654/ND-655
  browser checks pass (38.8 s), including Escape/focus restoration. Signed-in
  credential probes return 200 on both the
  [pinned deployment](https://nexus-dash-1m83zrxbk-dorian-agaesses-projects.vercel.app)
  and the verified interactive sign-in alias; both readiness responses report
  Preview revision `2311a5a`. PR #660 and ND-655 now point to these current URLs.


# 2026-11-05 - ND-655: refine the Agent access credential list

- Moved credentials ahead of creation and quickstart setup. Added combined name,
  status, and capability filters, readable scope badges, expandable lifecycle
  metadata, explicit loading/error/empty/no-match feedback, and a retry action.
  Long names and management actions stack on narrow screens. Newly issued keys
  receive keyboard focus and clipboard failures explain manual recovery.
- Added browser coverage for filtering, creation, rotation confirmation,
  revocation, project-wide capabilities, bearer authorization, failure recovery,
  keyboard details, and mobile geometry. Authentication fixtures now follow
  `PORT` so local tests can use an isolated server beside another running app.
- On Node 24.22.1 and isolated native PostgreSQL 16, lint, RLS inventory,
  2,311 unit/API tests (3 skipped), coverage gates (95.33% lines), and production
  build passed. The full Chromium suite finished with 127 passed, 2 skipped,
  and one failure at `nd-433-long-form-recovery.spec.ts:75` waiting for
  “Meeting title is required.” The identical failure reproduced on unchanged
  `main` (`697eab2`) in a fresh detached worktree.
- Preview [run 42033942104](https://github.com/dorianagaesse/nexus_dash/actions/runs/42033942104)
  passed. Its logs show checkout of `feature/nd-655-agent-access-list` at
  `8bb16ff55f0e0aba7e5f7cccd423d2c6be7a16d7`; readiness confirms Preview,
  that revision, and database health. Both ND-655 browser checks passed on the
  [immutable deployment](https://nexus-dash-3mbzfaahp-dorian-agaesses-projects.vercel.app),
  including desktop/mobile geometry and lifecycle authorization. CI core
  checks and tenant isolation also passed on that implementation commit.
- [PR #660](https://github.com/dorianagaesse/nexus_dash/pull/660) is open for
  the user's agent review. Moved execution into a dedicated worktree after
  another session switched the shared checkout; restored local `main` and
  canceled the initial old-head preview dispatch before redeploying.
- Recorded the pre-existing same-second rotation/token timestamp issue as
  ND-657, linked to ND-655. The browser check re-exchanges across that boundary;
  this UI change does not alter token invalidation.

- Review follow-up: separated credential loading failures from create, rotate,
  and capability-save errors. Loading owns the list retry; action errors appear
  next to their controls and retain the existing toast feedback. Browser
  regressions now cover each failure and retry path.
- Result counts update immediately and announce after a 400 ms pause, with a
  timer-cancellation regression test. Added per-instance filter IDs, normalized
  active-filter detection, typed status state, ref-based creation focus, a named
  creation section, and consistent focus rings.
- Review validation on `f261a295ce22ed7c28bcfb399fa4da1554387009`: lint,
  RLS inventory, 2,312 unit/API tests (3 skipped), coverage gates (95.33% lines),
  and production build passed. The full browser suite again finished with
  127 passed, 2 skipped, and the same baseline ND-433 failure at line 75.
- Refreshed [Preview run 42043068568](https://github.com/dorianagaesse/nexus_dash/actions/runs/42043068568)
  passed. Logs verify the branch checkout at `f261a29`, and readiness reports
  that revision and environment `preview`. Both ND-655 browser flows passed
  on the [review deployment](https://nexus-dash-qtylcvqun-dorian-agaesses-projects.vercel.app)
  (17.2 s), including creation, rotation, and capability failure/retry checks.
  CI core checks and tenant isolation passed on the same code commit.
- Replied to and resolved all seven review threads on PR #660. The final
  follow-up commit records evidence in this journal only.

# 2026-12-30 - L56a unused project service results

- Removed three private result types and the unused error helper from the
  project service after confirming they had no callers. Exports are unchanged.

# 2026-10-30 - ND-541: define Tasks/Kanban domain boundary and migration seams

- Authored `adr/nd-541-tasks-kanban-domain-boundary.md` and recorded the summary
  decision in `adr/decisions.md` (with index updates in `adr/README.md` and
  `project.md`) to establish the ownership map, public import seams, software
  design patterns, behavior/security invariants, baseline test matrix, and
  staged extraction plan for `ND-542` through `ND-547`.
- Mapped every Tasks/Kanban module across delivery (`app/api/projects/[projectId]/tasks/**`,
  `app/projects/[projectId]/kanban-board-section.tsx`), UI (`components/kanban-board.tsx`,
  `components/kanban/**`), runtime contracts (`lib/task-contracts.ts` target),
  pure domain policies (`lib/task-*.ts`), application services
  (`lib/services/project-task-service.ts` facade over `lib/services/tasks/**`),
  data-access/projections (`lib/services/tasks/task-data.ts` target +
  `lib/services/project-task-response.ts`), and adjacent/shared boundaries
  (Task Discussion `ND-187`, RLS-safe actor projections `ND-455`, attachments,
  epics, and platform services).
- Defined concrete, rollback-safe extraction targets for `ND-542` (Transport
  Adapter + Command in `lib/task-contracts.ts`), `ND-543` (cohesive Kanban hook
  controllers under `components/kanban/hooks/**`), `ND-544` (Task use-case split
  behind the `project-task-service.ts` Facade), `ND-545` (shared `DbClient`
  data-access/projection layer consolidating `projectKanbanTaskInclude` and
  `loadTaskMutationPayload`, relocating Task queries from `project-service.ts`,
  and establishing the persistence transform seam for encrypted text epic
  `cmu389cd9000104jvk1bbipyf`), and `ND-546` (boundary lint enforcement gating
  `ND-547`).
- Addressed PR #639 review findings (`pullrequestreview-5718028049` and
  `pullrequestreview-5718097984`): aligned optimistic-concurrency baseline with
  `lib/content-revision.ts` and `lib/services/content-revision-service.ts`
  (optional `X-Content-If-Match`, `"matched" | "conflict" | "missing"` result,
  `412` `{ current }` payload, conditional `retryTransaction`, and DB triggers
  advancing `contentRevision`), reconciled create/update/status and description
  invariants (`Backlog`-only create, `sanitizeRichText` normalizing empty or
  meaningless HTML to `null` and clearing `description` to `null` when provided
  on `PATCH`, dedicated `/status` and `/reorder` transitions, update-only
  `blockedFollowUpEntry` ignored when not `Blocked`), verified exact error
  strings/codes across routes and services, and required an explicit
  `db: DbClient` parameter on internal `task-data.ts` helpers so queries never
  escape `withActorRlsContext`.

# 2026-10-30 - ND-645: match task comment edit mode to comment composer without toolbar

- Created ND-645 on the Nexus Dash board and moved it to In Progress after
  observing that inline task comment editing rendered the full rich-text
  formatting toolbar and default tall editor frame instead of matching the
  comment creation composer.
- Updated `TaskReadOnlyContent` in `components/kanban/task-detail-modal.tsx` so
  the inline comment edit `RichTextEditor` passes `hideToolbar`,
  `className="space-y-0"`, and
  `editorClassName="min-h-11 border-0 focus-visible:border-transparent"`,
  matching comment creation while retaining inline auto-bullet (`- ` and `* `)
  conversion.
- Added component regression coverage in
  `tests/components/task-detail-modal-comments.test.tsx` verifying that
  formatting toolbar buttons are hidden in edit mode and that typing `- `
  converts the comment line into a `<ul><li>` bullet list before saving.
- Fixed an E2E CI failure on PR #640 in
  `tests/e2e/nd-144-screenshot-attachments.spec.ts` where optimistic comment
  submission briefly rendered duplicate `Preview image comment-paste.png`
  buttons across the composer draft preview, the optimistic comment, and a
  concurrent `GET /comments` refresh:
  - Filtered already-rendered comment attachment IDs out of the composer draft
    preview and task attachment lists in `TaskReadOnlyContent`
    (`components/kanban/task-detail-modal.tsx`) and kept loaded comments visible
    during background comment refreshes.
  - Updated `mergeFetchedTaskComments` (`components/kanban-board-comments.ts`)
    and the remote comment activity handler (`components/kanban-board.tsx`) to
    drop optimistic comment placeholders once a fetched or streamed server
    comment already represents the same attachment or author/content.
- Validation passed: `npm run lint`, `npm run rls:check`, `npm test`,
  `npm run test:coverage`, `npm run build`, and `npx playwright test`.

# 2026-10-30 - ND-434: make autosave and recovery invisible

- Product clarification supersedes earlier recovery-UI exceptions: no draft or
  restored messages, autosave status strips, technical storage warnings,
  recovery-specific Discard controls, or conflict-choice panels. Shared
  recovery/status/review renderers are silent, including task and meeting
  surfaces, and context/Calendar forms no longer expose those controls.
- Outside click, Escape, close icon, and reload preserve input silently.
  Ordinary Cancel abandons the current context/Calendar/task edit; failed
  explicit saves retain input and use the normal form error. Calendar ETags
  and original context-card revisions still reject stale/unknown revisions.
- Updated the live autosave epic and ND-432/433/434/565/577/180 briefs, then
  verified stored descriptions. The product rule lives in the autosave epic,
  task briefs, and ND-432 ADR. Removed the initially added AGENTS.md section
  after clarification that this is program-specific, not a repository-wide rule.
- Refreshed from main; retained both sides of the journal-only merge conflict.
  New regressions cover invisible restored/conflict/storage-error states,
  normal cancellation, and preserved conditional-write safety.

# 2026-10-29 - ND-434: close legacy Calendar draft precondition bypass

- PR #630 review follow-up requires a strong provider ETag on every Calendar
  edit. Missing preconditions return 428; wildcard, weak, multiple, malformed,
  and oversized preconditions return 400 without a provider write.
- Pre-ETag drafts remain recoverable. Calendar Save and programmatic submit
  are blocked until recovery review; review adopts the current event ETag.
  Missing provider revisions leave Save disabled and the draft intact.
- Added API regression cases, current/legacy Calendar browser recovery cases,
  and a reproducible real-database two-editor context-card traffic/latency
  fixture. See `docs/reports/nd-434-review-validation.md` for methodology and
  the Live release boundary.
- Validation passed: lint, RLS inventory, 2,188 tests (2 skipped), coverage,
  production build, and the PostgreSQL isolation matrix. Preview workflow
  40960231850 succeeded; checkout logs verify
  `1499f830a17f713721dd5b7c4424c0ead4aa96c3`. All five focused hosted browser
  tests passed. Two-editor local/Preview probes observed zero idle/timed
  writes and no notification/email increase; Preview explicit API p50/p95 was
  268.1/477.8 ms. Raw metrics and immutable URL are in the report. Live stays
  disabled pending its separate release gates.

# 2026-10-27 - ND-434: Calendar provider preconditions and guarded context-card edits

- Calendar event edits now send the provider ETag captured with the draft as
  `expectedEtag`. The service forwards it as Google `If-Match`, and a provider
  412 maps to `calendar-edit-conflict` instead of overwriting an event that
  changed after the draft was restored. The modal keeps the local draft and
  refreshes the week so closing and reopening shows the latest event.
- Reopening a stale Calendar draft shows the recovery conflict notice. "I
  reviewed; keep my changes" adopts the reviewed event's ETag before the
  retry, so the save stays conditional on the latest provider revision.
  Source/event identity remains in the recovery key and payload.
- Context-card edits reuse the merged #627 guard: explicit Save sends one
  conditional PATCH with `X-Content-If-Match`, a 412 opens the in-modal
  conflict review, and the retry is written against the reviewed revision.
  Conflict adoption applies the merged top-level document fields instead of
  the nested server snapshot, so "Keep my version" no longer leaves the form
  dirty and loops into a new conflict.
- Creation, comments, roadmap, and Calendar stay explicit. Context cards are
  registered as a Live-eligible surface while `LIVE_SAVE_ENABLED_SURFACES`
  stays empty.
- Committed regression coverage: Google provider conditional-header test,
  Calendar PATCH precondition and 412 route tests, context-panel explicit
  conflict-save tests, and the browser recovery spec including the stale
  Calendar draft flow.
- Validation: Prisma generate, db:migrate, release:check, rls:check, lint,
  unit tests (2180 passed, 2 skipped), coverage 93.59/86.04/96.13/95.02,
  build, RLS setup/stub/isolation matrix, full Chromium E2E (120 passed,
  2 skipped, 6.6 min).
# 2026-10-29 - ND-573: Refresh PR #603 for merge

- Merged current `origin/main`; resolved the journal-only conflict by retaining
  both histories in date order. The deterministic home-entry test is unchanged.
- Fresh quality, Playwright, RLS, and container CI must pass before merge.


# 2026-10-27 - ND-433: Preserve explicit commands through retries and adoption

- Review round on PR #627 (`feature/nd-433-live-save-surfaces`). Commands are
  now diffed against the draft's starting base and a command is only cleared
  once an accepted representation reflects it, so explicit status, visibility,
  assignment, relation, and follow-up changes survive a disjoint 412 rebase,
  a conflict adopted with "Use latest", or a save whose body is otherwise
  empty (`allowEmpty`). Meeting todos compare by content when the local entry
  has no id yet, so a server-assigned id is not read as unsynced work.
- The editor closes, recovery clears, and success toasts fire only after the
  write is fully synced; rejected work keeps the conflict review open. Timed
  autosaves still never carry commands, and `LIVE_SAVE_ENABLED_SURFACES`
  stays empty.
- Same-value both-sides edits no longer surface as conflicts, and a remote
  `setBase` resets the one-shot auto-rebase allowance.
- Fixed both failing browser smoke flows: the task lifecycle/attachment flow
  no longer trips a phantom Epic conflict, and the no-op meeting preparation
  Save now asserts the dialog closes with zero PATCHes instead of a write.
- Merge of main (8cbaaf6) kept remote task events without a `contentRevision`
  instead of dropping them (main's keyboard-reconcile coverage).
- Committed regression coverage: scheduler command lifecycle tests, task
  command helpers, and `tests/components/meeting-command-review.test.tsx`
  (archive after stale revision, adoption without discarding archive, todo
  id adoption).
- Validation: Prisma generate, db:migrate, release:check, rls:check, lint,
  unit tests (2175 passed, 2 skipped), coverage 93.59/86.04/96.13/95.02,
  build, RLS setup/stub/isolation matrix, full Chromium E2E (119 passed,
  2 skipped, 5.0 min).

# 2026-10-26 - ND-431: Per-card DOM reduction for remaining p95 targets

- Focused follow-up on `nd431-p95-followup`, stacked on PR #598. CDP profiles
  showed the remaining interaction costs scaled with mounted card count: the
  grip rendered a lucide `GripVertical` SVG with six `<circle>` nodes per
  editable card, and the card header nested two wrapper elements per card.
- The grip is now one span painted from a CSS mask in `app/globals.css` with
  the same six-dot shape and existing aria/title semantics; the header stacks
  reference/title directly and positions the grip and Blocked badge
  absolutely. Closed-archive fixture DOM fell 5,248 -> 3,128 (-40%); project
  HTML fell 988,598 -> 858,116 bytes.
- Four ND-430 runs (20 post-warm-up samples each) versus the a045626 run:
  navigation p95 426.7 -> 285.9-393.4, modal 147.6 -> 121.1-167.6, lift 94.2
  -> 61.5-85.0, release 233.6 -> 181.2-203.9, dispatch 140.3 -> 96.7-106.1,
  HTTP 54.2 -> 47.8-69.7, remote 16.8 -> 15.5-18.6. Primary run (control nav
  256.3): 305.6 / 121.1 / 73.2 / 187.6 / 96.7 / 62.5 / 18.6.
- Dispatch p50 is now 75-84 ms, at the Playwright round-trip floor; remaining
  lift/dispatch variance is the drag library's re-render wave across the 240
  mounted draggables, owned by ND-543. ND-431 stays In Progress.
- Validation: lint, rls:check, tests (2147 passed, 2 skipped), coverage
  93.64/86.03/95.7/95.01, build, full Chromium E2E (119 passed, 2 skipped,
  5.1 min), diff-check.

# 2026-10-26 - ND-433: Live-save surfaces for task details and meetings

- Integrated task detail edits plus meeting preparation and output with the
  shared `useLiveSave` scheduler from ND-433. Timed autosaves stay off
  (`LIVE_SAVE_ENABLED_SURFACES` is empty); the explicit Save button now runs
  through the same guarded revision path, attaching explicit-only commands
  (assignment, relations, follow-up entries, meeting visibility, status, and
  action lists) only on that save or on an explicit conflict-resolution write.
- Added a transport-only `createContentSaveAdapter` helper for ND-565
  conditional PATCHes: strong ETag in `x-content-if-match`, mutation-intent
  header, project-activity acknowledgement, and mapping for 412/401/403/404/
  400/422/5xx/offline/abort. Comments remain an explicit POST-only surface.
- Recovery baselines are decoupled from the live record: they advance only when
  the draft is clean or an acknowledgement fully synced, and conflict review
  disables Save until resolved. Command payloads are diffed against the draft's
  starting base so untouched fields are never resent over concurrent changes.
  Meeting action commands use a material JSON diff and preserve other actors'
  todo completions in accepted representations.
- Explicit save supports command-only writes through `saveNow({ allowEmpty })`;
  retries continue to use the autosave intent so commands never ride a timer.
- Validation: full lint, rls:check, `npm test` (2140 passed, 2 skipped),
  coverage thresholds, production build with `REALTIME_TRANSPORT=polling`, and
  `release:check` all green locally (CI will re-run on the PR).
- Remaining gates are server-owned: service-validated autosave intent,
  coalesced activity/invalidation, and agent v1/v2 migration. Live flags stay
  empty and ND-433 stays In Progress until those contracts land.

# 2026-12-30 - Validate npm audit counts (audit O19)

- Reproduced a false clean result with empty vulnerability counts and npm exit code 1.
- Required all six counts in production and full reports. Missing or invalid counts and malformed npm exit codes now produce a scanner error with exit code 2.

# 2026-10-24 - ND-618: Dependency Security fail-closed and alerting

- All 14 scheduled runs from 2026-07-27 through 2026-10-19 failed on real
  production findings, not scanner errors; the latest run (39265962690) reported
  7 high/critical production vulnerabilities. ND-616 cleared the production tree.
- Added `scripts/check-npm-audit.mjs`: missing, empty, malformed, or npm
  error-payload JSON exits 2 with a distinct `Scanner error: ... Failing closed`
  message; high/critical production findings exit 1; full-tree findings stay
  informational.
- The workflow opens or updates the `Dependency Security scan failing` issue with
  the failure type and run link, and the next green run comments on and closes it.
  Alert jobs use `issues: write`; audit JSON, status, and stderr diagnostics are
  uploaded on every run.
- Runbook documents the failure classes and alert lifecycle.
- Validation: lint, rls:check, tests (2120 passed, 2 skipped), coverage, build,
  and 8 new script tests green locally.

# 2026-10-24 - ND-617: Clear dev-tooling audit findings (ND-613)

- Current main after ND-616 reported 13 high and 3 moderate findings, all in dev
  tooling: eslint -> minimatch/brace-expansion, eslintrc -> js-yaml,
  jsdom -> undici, vitest -> vite/@vitest/mocker, and react-hooks -> zod.
- Patched within existing ranges: brace-expansion 1.1.21/5.0.12, js-yaml 4.3.2,
  undici 7.30.1, vite 8.3.5, and zod 4.6.7 overrides, plus vitest and
  @vitest/coverage-v8 4.1.12.
- `npm audit` and `npm audit --omit=dev` now report 0 vulnerabilities.
- Major upgrades assessed but not needed for audit hygiene: eslint 10 is accepted
  by the current eslint-config-next and typescript-eslint peer ranges but changes
  config/plugin behavior; vitest 5 is a new major. Both are deferred to separate
  work.
- Validation: lint, rls:check, tests (2112 passed, 2 skipped), coverage, build.

# 2026-10-22 - ND-431: Review round 5 - newer per-task lane authority

- Round-5 P1: the round-4 complete-board restore stamped every payload task
  into its captured committed lane, so a `task/updated` representation applied
  at a version newer than the write (a collaborator moving B to Blocked) was
  pulled back into its captured lane at settlement with no second mutation.
  Applied representations now record status, version, and arrival sequence;
  settle and late acknowledgement preserve the lane of representations applied
  after the intent started whose version is newer than the layout being
  restored, while the committed order still applies to every other task.
  Older representations lose to the write even when they arrive later, and
  full-order deliveries keep their existing authority and prune superseded
  representations.
- Coverage: the reviewer's `kanban-newer-status-review.test.tsx` repro passes
  (fails on `577601d`); the reconcile suite grows to 17 cases with newer
  status on another card, newer status on the locally moved card, a late-ack
  variant, and an older-version event that must lose. The three newer-status
  cases fail on `577601d`; the older-version case guards over-preservation.
- Merged `origin/main` at `1968da5` (ND-581 shareable task URLs #613, ND-375
  production staging pin #614) with no conflicts.
- Validation: lint, rls:check, 2,131 unit passed / 2 skipped (248 files),
  coverage 93.64/86.03/95.7/95.01, production build, full Chromium E2E 116
  passed / 2 skipped with the two known flakes (calendar zoom geometry and
  nd-433 dismissal) passing on isolated rerun, `git diff --check` clean.
  The machine had no running Postgres; started the worktree compose service,
  created `nexusdash_nd431_e2e`, and applied migrations.
- Performance acceptance remains open: the ND-430 p95 targets still need the
  quiet-environment rerun and structural follow-up tracked by ND-543; ND-431
  stays In Progress and this PR merges as partial progress.

# 2026-10-22 - ND-539: Private/team visibility toggle for meeting notes

- Card `cmusy8e0n000w04l0pry2ao7r`: added creator-controlled meeting note
  visibility (`private` by default for new notes, `team` for project-shared
  notes) with SQL migration `20261022010000_nd539_meeting_note_visibility`
  backfilling existing notes to `'team'`.
- Enforced visibility in both service and PostgreSQL RLS layers:
  - Added optional `actorKind?: "human" | "agent"` to `withActorRlsContext`
    (`app.actor_kind` transaction-local config) and `app.is_human_actor()` in
    SQL so owner-attributed agent bearer tokens cannot read or mutate private
    notes owned by the project owner.
  - Updated `ProjectMeetingNote`, `ProjectMeetingNoteParticipant`,
    `ProjectMeetingNoteAction`, and `ProjectMeetingNoteActionAssigneeChange`
    RLS policies plus the `meeting_note_visibility_guard` trigger and
    `app.resolve_project_actor_responsibilities` offboarding function.
  - Restricted private notes and their todos/outputs/history to the human
    creator across `project-meeting-note-service`, `project-meeting-todo-service`,
    `my-work-service`, `project-agent-attention-service`,
    `project-notification-email-service`, `project-offboarding-service`, and
    `project-service` summary counts. Suppressed `ProjectActivityEvent` and
    `touchProjectActivity` on private-only note mutations while emitting when a
    note is `'team'` or transitions between `'private'` and `'team'`.
- Added the lock/unlocked visibility badge and toggle (`private` in grey,
  `public` in blue) to meeting note cards, the Prepare meeting dialog, and the
  Note detail dialog (interactive for the creator, read-only for other members).
- Validated with `npm run lint`, `npm run rls:check`, `npm run test:rls`,
  `npm test`, `npm run test:coverage`, `npm run build`, and Playwright E2E
  (`tests/e2e/nd-539-meeting-note-visibility.spec.ts`).

# 2026-10-23 - ND-615: Move runtime to patched Node 24 (ND-613)

- Node 20 is end-of-life and misses the 21 Oct 2026 security release (Brotli decoder
  RCE CVE-2026-111497, TLS/DNS fixes; patched 24.22.1). Production builds ran on
  Node 20.20.2 in CI; the deployed Vercel runtime was not evidenced.
- `.node-version` 24.22.1, Docker `node:24.22.1-bookworm`, `engines.node` 24.x, and
  Node 24 in the quality-gates, deploy, and dependency-security workflows.
- `/api/health/ready` now reports `runtime.node`; the preview deploy validation fails
  unless the deployed runtime is Node 24.
- Preview run 39868280206 on 86f7754 reported `runtime.node` v24.21.0 (Vercel-managed runtime) and
  the runner resolved Node 24.21.0, both below the patched 24.22.1. Workflows now use
  `check-latest: true`; the Vercel runtime patch level must be re-checked after promotion.
- Production promotion must be verified against `runtime.node` on the live URL.
# 2026-10-22 - ND-616: Patch production dependency advisories (ND-613)

- Live production serves `fa46f3d` (2 Oct); `6ebda43` is staged, not promoted. Both lock
  Next.js 16.2.7. `npm audit --omit=dev` on `main` reported 1 critical, 6 high,
  1 moderate.
- Upgraded `next`/`eslint-config-next` 16.4.2, `prisma`/`@prisma/client`/
  `@prisma/adapter-pg` 7.10.1 (clears `@prisma/config` -> `deepmerge-ts` and `mysql2`),
  `sanitize-html` 2.18.1, and the `next` -> `postcss` override to 8.5.31.
  `npm audit --omit=dev`: 0 vulnerabilities.
- Next 16.4 type-checks all tsconfig includes at build, which surfaced ~190 existing
  test-file type errors. Added `tsconfig.build.json` (excludes tests) via
  `typescript.tsconfigPath`; test typing is left as follow-up work.
- Validation: lint, rls:check, tests (2112 passed), coverage, build, migrations, RLS matrix,
  and Playwright e2e (118 passed, 2 skipped) all green locally.
# 2026-10-20 - ND-375: Unblock production staging builds

- Auto-staged and manual `deploy-production-staged` builds have failed since
  ND-374 merged: the production build defaults to Broadcast and fails the
  environment assertion without `SUPABASE_JWT_SECRET`, which Vercel hides from
  `vercel pull` in CI. Pinned `REALTIME_TRANSPORT=polling` on the two
  production `vercel build` commands only; the deployment runtime is unchanged
  and Production keeps the Broadcast default. Updated the env-contract runbook
  to state that the pin is build-scoped.
- Review round: pinned the preview `vercel build` path as well and added a
  pre-promote smoke of the staged root route (health/ready is DB-only and
  cannot catch missing Broadcast config). The module-scope validation root
  cause is tracked as issue #616 / ND-611.

# 2026-10-20 - ND-573: Refresh main before merge

- Merged `origin/main` at `1051415` (ND-581 shareable task URLs, ND-582 Kanban
  task references, plus the ND-577 and ND-538 merges) into the ND-573 branch to
  clear the PR #603 conflict. The only conflict was this journal; kept both
  entries newest-first.
- Re-validated on the merged tree: ran `npm ci` against the merged lockfile and
  `npx prisma generate`; applied all migrations to a fresh isolated database
  (`nexusdash_nd573`) including `20261012000000_content_revisions`. Lint,
  `rls:check`, release version policy, and the production build (with
  `REALTIME_TRANSPORT=polling` as in CI) passed. Unit suite 2,111 passed /
  2 skipped; one 30s timeout in `tests/scripts/release-version.test.ts` under
  full-suite load passed 8/8 when rerun alone. The home-entry spec passed 3/3
  runs against a local production server.
- PR #603 CI green on `ebf1d2c`; PR MERGEABLE.

# 2026-10-20 - ND-577: Refresh main before merge

- Merged `origin/main` at `133487d` (ND-538 optimistic meeting-todo completion
  plus `@radix-ui/react-slot` 1.5.0, `lucide-react` 1.55.0, and `postcss`
  8.5.30 bumps) into the ND-577 branch. The only conflict was this journal;
  kept both entries newest-first. ND-538's panel changes are confined to todo
  completion state (preparation save/dismissal logic untouched).
- Ran `npm ci` against the merged lockfile. Re-validated on the merged tree:
  `npm run lint` and `npm run rls:check` passed; unit suite 2,046 passed /
  2 skipped; production build passed. The four affected Playwright recovery
  tests passed against a local production server built from the merged tree
  (one cold-start run hit the known nd-433 dismissal flake; clean on rerun).
# 2026-10-20 - ND-431: Review round 4 - cross-lane committed settlement

- Merged `origin/main` (`204bc7b`: ND-433 live-save scheduler, ND-538 meeting-todo completion, and dependency bumps including `@playwright/test` 1.64) into `fix/nd-431-kanban-p95-targets` (`4e79cc9`); the only conflict was `journal.md`, resolved keeping both entries newest-first. Ran `npm ci` against the merged lockfile and `npx playwright install chromium` for the new browser build.
- Review fix (PR #598, P1): the round-3 committed-order reconcile ran per lane with only the tasks that lane currently held, so a keyboard move between lanes was undone - the source lane treated the moved task as an uncommitted extra and kept it while the destination lane could not find it (repro: confirm A from Backlog 0 to In Progress 0; the request persists Backlog B/C and In Progress A, but the acknowledgement and settle left Backlog A/B/C and an empty In Progress lane with one request). The reconcile now runs over the complete board with the complete payload: one task map across all lanes, every payload task placed in its committed lane with its status stamped, partial creations kept at their current index, deleted ids skipped so they are never resurrected, and already-placed ids never duplicated; unchanged lanes keep their array identity. The fix covers acknowledgements that resolve both before and after settlement.
- Regression tests: `tests/components/kanban-board-keyboard-reconcile.test.tsx` extended to 13 cases (new parameterized cross-lane case run for acknowledgement before and after settlement; the eleven earlier cases unchanged). The reviewer's `kanban-lane-order-review.test.tsx` repro passes 2/2, and the earlier `kanban-pending-ack-review.test.tsx` (2/2), `kanban-newer-remote-review.test.tsx` (4/4) and `kanban-review-regressions.test.tsx` (1/1) still pass on this revision (copied in temporarily, removed after verification).
- Validation on `64b0234`: `npm run lint`, `npm run rls:check`, `npm test` 2,114 passed / 2 skipped, `npm run test:coverage` 95.01% lines (93.64% statements / 86.03% branches / 95.7% functions), production build, `git diff --check` clean, and the full Chromium E2E suite 114 passed / 2 skipped (5.5 min). The first E2E attempt failed to launch the browser because the merged Playwright 1.64 bump expects a new Chromium build (`npx playwright install chromium`), and the shared 5432 container had switched to `nexus_dash-postgres-1` with the old `nexusdash_nd431_e2e` database gone - the database was recreated there and `prisma migrate deploy` applied before the clean run.
- Second main refresh while the review was pending: `origin/main` advanced again (ND-577 routine local-draft messages, ND-582 task references in kanban lists) and was merged as `e30b4a6`. `components/kanban/kanban-columns-grid.tsx` conflicted where ND-582 added the card reference to the inline card body - resolved by folding `TaskCardReference` into the memoized card content (reference rendered above the title), and `journal.md` (both entries kept newest-first). Re-validated on the merged tree: `npm run lint`, `npm run rls:check`, `npm test` 2,120 passed / 2 skipped, coverage 95.01% lines, production build, and the full Chromium E2E suite 116 passed / 2 skipped (6.5 min, includes the new ND-582 task-reference spec).
- Card stays In Progress (deferred p95 sign-off unchanged; ND-543 owns the structural remainder).

# 2026-10-20 - ND-538: Refresh main (dependency bumps) before re-review

- Merged main at `458624e` (Dependabot safe-production-utilities `@radix-ui/react-slot` 1.5.0 / `lucide-react` 1.55.0 and safe-dev-dependencies `postcss` 8.5.30 bumps) via a clean merge with no conflicts. Ran `npm ci` against the merged lockfile.
- Re-ran the required validation on the refreshed tree: 108 focused ND-538 tests pass, including the overlap regression cases (stale sibling completion response, sibling overdue recompute, acknowledged-status failure, all-fail baseline fallback); `npx tsc --noEmit` error count unchanged from baseline (192); eslint clean on changed files.

# 2026-10-16 - ND-538: Final review - server-baseline failure fallback and main refresh

- Refreshed main: merged `d065fd3` (ND-565 content revision preconditions). The only conflict was this journal; retained both the ND-538 entries and the ND-565 main-refresh entries. Verified integration: the ND-565 revision preconditions apply to the whole-note PATCH only (expectedRevision/ETag are optional and the action-completion path `setProjectMeetingNoteActionCompletion` is untouched), so optimistic completion payloads and status semantics are unchanged. Ran `npx prisma generate` for the merged content-revisions migration.
- Addressed the fourth review finding (inline `[P2]` at project-meeting-todos.tsx:487, reproduced in a failing test first, "falls back to the server baseline meeting status when all overlapping reopens fail"):
  - Problem: the failure fallback read the todo's click-time meeting status, which may itself be a sibling's unconfirmed optimistic update. Reopen A then B in a done meeting (completed A/B plus open C), then fail both: B's click-time snapshot had picked up A's optimistic actions_in_progress, so B's failure applied actions_in_progress and made C overdue even though no mutation ever committed.
  - Fix (project Todos page): a `serverMeetingStatusRef` baseline map is rebuilt from `initialTodos` on every refresh; the failure path now resolves the meeting status as success-confirmed -> refresh baseline -> click-time status, so failure restores the last server-known status instead of another request's optimistic guess.
  - Regression test: done meeting with completed A/B plus open C; reopen A then B with responses rejected 403 in order; overdue summary must settle at 1/0 (open C not overdue). Pre-fix it read 1/1; the intermediate assertions pin the optimistic states (1/0 -> 3/3 -> 2/0 -> 1/0).
- Validation: 108 focused tests across Todos page, notes panel, quick dialog, route, and service files pass on the merged tree (131 including the ND-565 content-revision and transaction-retry suites); `npx tsc --noEmit` error count unchanged from baseline (192, none in changed files); eslint clean on changed files.

# 2026-10-16 - ND-577: Remove routine local-draft save messages

- Card `cmva686t7000504jvty97redc`: removed "Draft saved locally in this
  browser." and equivalent routine local-draft indicators app-wide, following
  the 2026-10-16 product decision that browser storage is an implementation
  detail and must not add banners, badges, toasts, or status noise while
  users write.
- Inventoried every recovery-enabled surface: task create, task detail edit,
  task comments, meeting preparation, meeting outputs, context-card
  create/edit, calendar event create/edit, and roadmap event/milestone edit.
  Meeting preparation/outputs and roadmap, context-card, and task-create
  surfaces already rendered the notice only for conflicts/errors (gated when
  the ND-433/ND-434 autosave chunks landed, plus ND-534 for roadmap); the
  task detail edit, task comment,
  and calendar event modals still rendered the routine saved-locally message
  via the shared notice. Meeting todos have no local-draft UI.
- `components/recovery-draft-notice.tsx` now returns null for the routine
  locally-stored state (no banner space, no `role="status"` announcement) and
  keeps actionable states: restored draft (copy shortened to `Draft
  restored.`, no storage narration), conflict, storage failure (including
  quota errors), and incompatible-draft copy. Discard/Keep/Confirm actions
  are unchanged. Local draft persistence, recovery, Cancel/Discard
  semantics, and explicit save flows are untouched.
- Updated the shared contract in `adr/task-432-autosave-contract.md`:
  routine persistence must stay silent (no banner, badge, toast, or
  live-region announcement; no empty banner space), and the 4.3 state list
  drops `Draft saved locally` (network-save states
  `Saving changes`/`Saved`/paused/failed/conflict remain).
- Tests: added `tests/components/recovery-draft-notice.test.tsx` covering
  silent routine storage, restored/conflict/failure/incompatible rendering,
  and confirmed discard. Extended `tests/e2e/nd-433-long-form-recovery.spec.ts`
  with silent-while-typing assertions for task comment and task edit, and a
  new mobile-viewport (390x844) test covering silent typing, restored notice
  within the viewport, discard, and the retained quota-failure error. Updated
  `tests/e2e/nd-434-authoring-recovery.spec.ts` for the new restored copy
  and added the silent-storage assertion to the calendar flow.
- Validation: `npm run lint` and `npm run rls:check` passed. Unit suite
  2,038 passed / 2 skipped. Coverage 94.11% lines / 93.71% statements /
  84.98% branches / 95.42% functions. Production build passed. The four
  affected Playwright tests and the full browser suite (113 passed /
  2 skipped) passed against a verified local production server built from
  this worktree.
- Shared-recovery coordination: commented on ND-433 PR #597 that
  `live-save-status.tsx`'s header comment about the recovery notice showing
  local state while dirty will be stale after this change; its
  silent-while-dirty behavior remains correct.
# 2026-10-16 - ND-431: Review round 3 - committed-order settlement

- Merged `origin/main` (`d065fd3`, ND-565) into `fix/nd-431-kanban-p95-targets` (`7d72c80`); the only conflict was `journal.md`, resolved keeping both entries newest-first. The new `content_revisions` migration was deployed to the local E2E database and the Prisma client regenerated; the build now also needs `DIRECT_URL` and a `REALTIME_TRANSPORT=polling` pin (or Supabase realtime secrets) plus `OUTBOUND_EMAIL_DELIVERY_MODE=disabled` during page-data collection.
- Review fix (PR #598, two P1s): (1) partial task events (created/updated/archived/deleted) were treated as full-order authority - they now only bump the failure-revert apply counter while typed reorder events and fresh server-rendered props record the activity version, so an accepted keyboard move survives a later rename or insertion in any lane; (2) an acknowledgement that resolved after the drop settled was discarded because `onDragEnd` cleared the intent - each intent now captures the payload's committed lane orders and is marked settled, and the late acknowledgement restores them unless a newer full-order delivery landed. The settle no longer re-derives the move by index: it restores the committed payload order per lane (the reorder route stores the request's lane task ids verbatim), keeping partial deltas where they currently sit.
- Regression tests: `tests/components/kanban-board-keyboard-reconcile.test.tsx` extended to 11 cases (partial rename after acceptance preserves the move; held request acknowledged after settle converges to the committed order; the insertion test now asserts the committed order). Reviewer repros pass: `kanban-pending-ack-review.test.tsx` 2/2, `kanban-newer-remote-review.test.tsx` 4/4, `kanban-review-regressions.test.tsx` 1/1 (copied in temporarily, removed after verification).
- Validation on `fdacaf4`: `npm run lint`, `npm run rls:check`, `npm test` 2,045 passed / 2 skipped, `npm run test:coverage` (93.71% statements / 84.98% branches / 95.42% functions / 94.11% lines), production build, the full Chromium E2E suite 112 passed / 2 skipped (5.5 min clean run; two earlier full runs each hit one unrelated one-off flake - the project-meeting-todos floating panel and the nd-408 pointer-drag geometry - both passing in isolation), and `git diff --check` clean. Card stays In Progress (partial p95 progress; ND-543 owns the structural remainder).

# 2026-10-15 - ND-538: Reviewer follow-up - fix completion reconciliation races

- Addressed the Codex review on PR #602 (both findings reproduced in new regression tests first):
  - Out-of-order sibling rollback (notes panel): completion responses now merge only what the mutation owns - the mutated action plus note-level fields the mutation can flip (status/updatedAt/updatedBy). The previous whole-note replace could restore an older sibling action when an overlapping response payload had been read before a sibling write committed. The whole-draft replace is additionally gated on no completion overlap (none in flight at click, none started during the request, via a mutation version ref); the targeted draft sync also adopts the done -> actions_in_progress status flip without clobbering other draft status edits.
  - Stale sibling overdue metadata (project Todos page): reopening a todo in a done meeting now propagates the done -> actions_in_progress status flip to every todo of that meeting - optimistic prediction at click, server status on reconcile, and status restore on failure - recomputing each open todo's overdue flag and the overdue summary count.
- Addressed the re-review follow-up (third finding): a failed reopen no longer rolls back a sibling's acknowledged meeting status. Reopening A and B in an old done meeting, letting B commit actions_in_progress, then failing A used to restore the click-time done status across the meeting and drop the overdue summary to 0.
  - Fix (project Todos page): successful mutations record the server-confirmed meeting status per meeting in a `confirmedMeetingStatusRef` map (cleared whenever fresh server todos arrive via the `initialTodos` effect). The failure path restores only the failed todo's completion state and passes the confirmed status when recomputing sibling overdue flags, falling back to the click-time status when no mutation has been confirmed. Confirmed meeting status is now separated from optimistic per-action state.
- Regression tests: "keeps sibling completion state when a stale response arrives last" (notes panel, two gated PATCHes resolved out of order), "recomputes sibling overdue metadata when reopening a done meeting's todo" (Todos page, overdue summary 1/0 -> 2/2), and "does not roll back a sibling's acknowledged meeting status when another reopen fails" (Todos page, deferred reopen A fails after reopen B commits; overdue summary 1/0 before the fix, 1/1 after). All failed on their pre-fix revisions and pass after.
- Validation: focused suites re-run - 107 tests across notes panel, Todos page, quick dialog, route, and service files; `npx tsc --noEmit` error count unchanged from baseline (192, none in changed files); eslint clean on changed files.

# 2026-10-14 - ND-538: Make meeting todo completion immediate in all three views

- Card `cmusc5m80002f04iduk1eqaha` (label "fix", no epic):
  - Made meeting todo completion/reopen optimistic in all three entry points (meeting note actions list, floating Meeting Todos dialog, project Todos page):
    - Project Todos page (`components/meeting-todos/project-meeting-todos.tsx`): per-todo `pendingCompletionIds` flips the checkbox, completed-view membership, and "Completed by" attribution at click time; success reconciles from the PATCH `note.actions` payload; failure restores only the affected todo and surfaces the existing error alert. Removed the post-completion `router.refresh()` - nav counts still update through `useProjectTodoSummary` on mutation-finish events, and collaborator freshness through the activity version ack plus polling, matching the ND-534 roadmap precedent.
    - Meeting notes panel (`components/project-meeting-notes-panel.tsx`): optimistic `localNotes` plus draft update (`applyCompletedAt`) with a per-id pending set; success reconciles from the response (whole-draft replace only when the draft was in sync and no queued mutations, otherwise targeted action sync); failure restores the prior row plus error toast. The quick dialog receives `pendingActionIds` so its buttons disable and expose `data-meeting-todo-pending` while a mutation is in flight.
    - Floating quick dialog (`components/meeting-todos/meeting-todo-quick-dialog.tsx`): "Recently completed" now renders the optimistic entry during the in-flight completion.
    - Inline row toggle buttons carry `id="meeting-todo-<actionId>"` and stable aria labels (Complete/Reopen todo N) for test targeting.
  - Preserved behavior: completion service semantics (RLS transaction, editor role check, `completedAt`/`completedBy*` attribution, note status flip on reopen) untouched; notifications unchanged (same service path, no duplicate events); no meeting-service edits were needed, so no coordination with the autosave Codex owner was required.
  - Automated tests:
    - Service coverage re-verified (completes without replacing siblings, reopen clears attribution, viewer 403, agent attribution).
    - Route tests (`tests/api/project-meeting-notes.route.test.ts`): reopen clears completion attribution; failure path surfaces errors.
    - Component tests (`tests/components/project-meeting-todos.test.tsx`): immediate completion without a broad refresh, failure restore plus alert, optimistic reopen from the completed view (deferred-promise gates).
    - Browser tests (`tests/e2e/project-meeting-todos.spec.ts`): gated-PATCH complete/reopen on the Todos page and floating panel, 403 failure restore, cross-view consistency after release.
  - Preview measurements (20 post-warm-up samples per entry, `.tmp/nd538-harness.mjs`, explicit-branch preview deploys):
    - Visible latency (click to checkbox/section flip) and PATCH duration p50/p95 in ms:
      - note entry: visible 337.6/383.7 -> 6.1/8.8; PATCH 325.8/376.6 -> 322.7/395.5
      - panel entry: visible 352.3/517.7 -> 5.1/7.5; PATCH 334.3/512.1 -> 365.7/558.8
      - todos entry: visible 283.2/332.1 -> 2.9/6.2; PATCH 270.8/326.1 -> 299.3/328.6
    - Targets met: pending feedback p95 <= 8.8 ms (target <= 100 ms); PATCH p95 max 558.8 ms (target <= 1000 ms). Baseline PATCH p95 was already <= 512.1 ms, so no server-side PATCH reduction was needed.
    - Failure scenarios: after revision, all three entries flip optimistically in 5.7-7.8 ms, then revert and show the error within 64-360 ms (baseline never flipped before the failure response).
    - Cross-view: completion in the note appears in Todos with attribution, and reopen from Todos stays consistent back in the note, on both revisions.
  - Validation: `npm run lint` passed; related unit suites (86 tests) passed; new e2e specs passed locally plus the existing meeting-todos regression; production build exit 0 with CI-equivalent env; `tsc` error count unchanged from baseline (no new type errors).
# 2026-10-14 - ND-431: Review round 2 - version-fenced keyboard-drop settlement

- Merged `origin/main` (`75433a9`, ND-534) into `fix/nd-431-kanban-p95-targets` (`1607c5b`); the only conflict was `journal.md`, resolved keeping both entries newest-first.
- Review fix (PR #598, P1): after the early keyboard persist was acknowledged, a newer authoritative reorder (typed event or parent refetch) was still re-derived over - the round-1 identity reconcile re-applied the intent's destination even though the newer layout already contained the committed move, silently displaying an order the database never had (reviewer repro: A/B/C -> early save commits B/A/C -> collaborator commits C/B/A -> settle displayed C/A/B). The settle is now version-fenced: the reorder response's project activity version is captured per intent (`writeVersion`, with `intentStartVersion` as the in-flight baseline); typed reshape events and fresh server-rendered props record the newest applied version via a shared `markRemoteColumnsApplied` (props carry a new `initialActivityVersion`, plumbed from `project.updatedAt` through the project page and board section); a layout newer than the baseline settles verbatim (acknowledged, no re-apply, no re-send) while older or equal layouts keep the identity reconcile; the late-failure revert is guarded by an apply counter so a failed write cannot clobber newer authoritative columns.
- Corrected round-1 note: the board's prop-sync effect does reset mounted columns from fresh `initialTasks`, so parent refetches are a real second delivery path for authoritative columns.
- Regression tests: `tests/components/kanban-board-keyboard-reconcile.test.tsx` extended to 9 cases (newer typed reorder kept verbatim, stale typed reorder settles by identity, remote insertion shifting the submitted index, newer prop refetch respected, stale prop refetch by identity, echoed acknowledgement not double-applied, early and late failure reverts, late failure after a newer remote keeps the authoritative order); the reviewer's `kanban-newer-remote-review.test.tsx` repro passes on this revision.
- Validation on the merged head: `npm run lint` and `npm run rls:check` passed; `npm test` 2,015 passed / 2 skipped; `npm run test:coverage` 94.19% lines meeting thresholds; production build passed; full Chromium E2E suite 110 passed / 2 skipped (6.7 min, includes the ND-431 keyboard rollback spec and every kanban spec); `git diff --check` clean. Card stays In Progress (partial progress on the p95 targets; ND-543 owns the structural remainder).
- Local E2E environment moved: the shared `nexus_dash_nd451-postgres-1` container (host of the `nexusdash_nd431_perf` database) was stopped by another session and `nexus_dash_task122-postgres-1` now owns port 5432, so the E2E runs used a fresh `nexusdash_nd431_e2e` database on the running server (migrated with `prisma migrate deploy`).

# 2026-10-13 - ND-431: Review round - identity-based keyboard-drop reconciliation

- Merged current `origin/main` into `fix/nd-431-kanban-p95-targets` twice this round (`8c5137f` at `ad22b89`, then again at `9d2b03b`: ND-452, ND-455, ND-450); both times the only conflict was `journal.md`, resolved by keeping both entries newest-first.
- Review fix (PR #598, P1): `onDragEnd` could re-apply an acknowledged keyboard move when a typed reorder event or refetch reconciled the columns between the early Space-keypress persist and the drop settling - it recomputed the move from the original source/destination indices and moved whichever card then held the source index. The intent now records `movedTaskId` at submit time and `onDragEnd` reconciles by identity and idempotently: already at the destination slot -> acknowledge and stop (no re-apply, no re-send); otherwise locate the submitted task in the current columns and move it from where it actually sits, keeping every other card's remote position; the card at the original source index is never moved. Early persist failure keeps the stored order; a failure after the drop settled reverts the optimistic apply.
- Regression tests: `tests/components/kanban-board-keyboard-reconcile.test.tsx` (typed-event race, shifted-identity reconcile, early failure, late failure); the two race tests fail on the pre-fix revision.
- Performance framing is explicit partial progress: p95 targets are not fully met on this shared machine (clean-run p95 modal 148.2 vs 130, lift 99.0 vs 70, release 217.6 vs 200, dispatch 120.2 with p50 98.8 vs 100; reorder HTTP 93.7 and typed remote event 30.3 pass). The 12-task control board floors near the targets itself, so absolute sign-off is deferred to a quiet-environment harness rerun; ND-543 owns the structural remainder. Card stays In Progress.
- Validation on the merged head: `npm run lint`, `npm run rls:check`, `npm test` (1,997 passed, 2 skipped), `npm run test:coverage` (94.19% lines), `npm run build`, the full Chromium E2E suite (109 passed, 2 skipped, 5.9 min, includes the ND-431 drag rollback spec), and `git diff --check` all passed. Local e2e environment notes: the shared 5432 Postgres container (`nexus_dash_nd451-postgres-1`) was stopped mid-round and restarted; a manually started production server needs `TRUSTED_ORIGINS=http://127.0.0.1:<port>` plus `OUTBOUND_EMAIL_DELIVERY_MODE=disabled` (setting `NEXTAUTH_URL` alone without `NEXTAUTH_SECRET` 500s every page).

# 2026-10-14 - ND-565: Refresh main integration

- Merged main at `75433a9` after ND-534 landed. The only conflict was this
  journal; retained both the ND-565 review evidence and ND-534 execution log.
- ND-565 service, API, schema and concurrency-test code is unchanged from the
  validated implementation. Main's roadmap changes remain intact.
- Reviewed conflict markers, whitespace and references; fresh PR CI validates
  the integrated branch before handoff. Live remains off.

# 2026-10-14 - ND-573: Stabilize the home-entry node-field link-count assertion

- The home-entry spec asserted `data-link-count > 780` while the node field
  seeds itself from `crypto.getRandomValues` on every load (sampled range
  ~775-855 over 3,000 seeds), so the threshold could fail on roughly 0.13% of
  runs unrelated to any branch change (issue #600, first seen in PR #598 CI).
- The pointer-interaction test now overrides `crypto.getRandomValues` through
  `page.addInitScript` to pin the seed (delegating every other call shape) and
  asserts the exact dataset: seed 424242 yields 813 links. Seed-source
  behavior moved to its own spec that still exercises the real RNG across
  reloads. No production code changed; visuals untouched.
- Validation: 20 consecutive spec runs green (6 passed each); lint, rls:check,
  unit suite (2,004 passed / 2 skipped), coverage (93.9% statements / 85.04%
  branches / 95.42% functions / 94.19% lines), production build, and the full
  Playwright suite (111 passed / 2 skipped) against an isolated server
  (port 3463, database `nexusdash_nd573`).

# 2026-10-13 - ND-565: Address relation revision review

- Merged current main into the ND-565 branch and retained both the ND-452
  invalid-relation diagnostics and ND-565 revision conflict responses.
- Replaced delete/recreate relation snapshots with added/removed pair writes,
  preserving both endpoints' revisions when the requested set is unchanged.
- Added bounded whole-transaction retries for guarded task edits after a
  PostgreSQL deadlock or serialization failure. Every attempt repeats project
  authorization and the original revision check; other failures and unguarded
  operations are not replayed.
- Added API checks for retained relations, revision rechecks and retry limits,
  plus real-database browser regressions for legacy snapshots, reciprocal
  conditional saves and a deliberately forced reciprocal lock schedule.
- Local lint, RLS inventory, 2,026 unit/API tests (2 skipped), coverage
  (93.71% statements / 84.98% branches / 95.42% functions / 94.11% lines),
  production build, the least-privilege PostgreSQL matrix and the full browser
  suite (112 passed / 2 expected skips) passed.
- Implementation `ea9d20d97199d6df51f482b2e983ac37be72cb66` passed every gate in
  [CI run 38463067569](https://github.com/dorianagaesse/nexus_dash/actions/runs/38463067569).
- [Preview run 38463093280](https://github.com/dorianagaesse/nexus_dash/actions/runs/38463093280)
  checked out that implementation SHA. Its first dependency install aborted
  during a network download; rerunning the failed job succeeded. The immutable
  [deployment](https://nexus-dash-dcaej573a-dorian-agaesses-projects.vercel.app)
  passed protected HTTP checks for the original revision contract, identical
  legacy/guarded relation snapshots retaining both ETags, and reciprocal saves
  yielding 200/412 with one committed activity. Temporary fixtures were removed.
- Both review threads have implementation/test replies and are resolved.
  Main conflicts are resolved; Live remains off and merge belongs to the reviewer.

# 2026-10-12 - ND-433: Shared live-save client scheduler and conflict UI

- Picked up the ND-433 live-save work from the board and started `feature/nd-433-live-save-scheduler` from `origin/main` at `24d4496` in a dedicated worktree.
- Added the framework-free `LiveSaveScheduler` (2 s quiet debounce, 30 s max wait, single-flight coalescing of dirty-field writes, offline/hidden/auth/invalid pauses, bounded 5/15/60 s retries, one disjoint auto-rebase, conflict review preserving both versions), the `useLiveSave` React binding on top of the existing recovery drafts, the injected-adapter contract in `lib/live-save/types.ts`, a per-surface Live gate (still disabled), a status strip, and conflict review UI with per-field Use latest/Keep my version.
- The adapter contract is documented in the ND-432 ADR section 4.7. Prisma, service, route, agent-compatibility, and server-side side-effect work remain with Codex.
- Validation: lint, RLS inventory, 2,007 unit tests (2 skipped) against an isolated local database, coverage gate with the live-save files added (92.61% statements / 85.19% branches), and production build. Browser suite not run: no surface mounts the live-save UI while the Live gate is empty, and the CI e2e smoke flow is unaffected.
- Review round 2026-10-12 (reviewed head `7fe1522`): merged `origin/main` (only `journal.md` conflicted; both entries kept newest-first) and fixed five findings. A clean remote update now adopts the new representation into the form instead of silently resubmitting the stale value (P1). Construction is inert and scheduling starts from the committed lifecycle after the real online/visibility state is applied, so a discarded StrictMode render or an unmount before the debounce can no longer leave a timer that writes (P1). An accepted write restarts the max-wait clock for edits that stayed dirty while it was in flight (P1). Conflict review shows full values in bounded, keyboard-scrollable previews instead of truncating at 240 characters (P2). The adapter contract now specifies the ND-565 transport: `X-Content-If-Match` with the exact entity ETag derived purely from the numeric `contentRevision`, never standard `If-Match`, and the precondition error codes map to a non-retryable failure (P2). Also replaced the NUL cache-key separators in `lib/hooks/use-live-save.ts` with `\n` escapes so the file diffs as text.
- Review-round validation (CI-mirroring env, isolated database): lint and `rls:check` clean; 2,047 unit tests passed (2 skipped); coverage gate passed (93.7% statements / 85.96% branches); production build passed. The reviewer's four regressions plus StrictMode, unmount-before-debounce, and inert-construction coverage live in `tests/components/live-save-review-regressions.test.tsx`.
- Re-review round 2026-10-14 (re-reviewed head `3999b3c`): the five findings verified fixed; one new P1 addressed. The accepted branch now adopts the acknowledgement's canonical value for every declared field the user has not edited since the submitted snapshot - internally and through `applyRepresentation` - so server normalization (for example a trimmed title) no longer reads dirty against the new base and re-saves at response speed; values typed in flight win over the acknowledgement. Merged `origin/main` (ND-534; `journal.md` conflicted again, both entries kept newest-first). New coverage in `tests/components/live-save-review-regressions.test.tsx`: the reviewer's normalized-value regression, an accepted rich-text canonicalization case, and an in-flight newer-edit preservation case.
- Re-review validation (CI-mirroring env, isolated database): lint and `rls:check` clean; 2,063 unit tests passed (2 skipped); coverage gate passed (93.76% statements / 86.08% branches); production build passed.
- Merge-forward 2026-10-16 (ND-565, #595): merged `origin/main` at `d065fd3`; `journal.md` conflicted again (both entries kept newest-first) and `adr/task-432-autosave-contract.md` auto-merged with the ND-565 4.4 wording and transport amendment intact alongside section 4.7. Re-validated on a fresh isolated database with the ND-565 `content_revisions` migration applied: lint and `rls:check` clean; 2,091 unit tests passed (2 skipped); coverage gate passed (93.64% statements / 86.03% branches); production build passed.

# 2026-12-30 - B25 roadmap move recovery

- Reproduced lost events on append and insertion when the move committed but the client lost the response. Both paths now reload the roadmap before cleanup and read it again after a cleanup conflict or failure.
- Automatic cleanup locks the project phase and checks for events in the same transaction. Intentional phase deletion retains its cascade.
- The roadmap suites passed. An isolated PGlite check against the roadmap V2 migration compared stored event IDs and rendered order for both drop targets after success, response loss, an intervening insert, failed cleanup and empty cleanup. It used simulated transport and database delegates.

# 2026-10-12 - ND-534: Immediate roadmap moves and event status toggles

- Card `cmur7myd3000m04jpy4br0eyp` under epic "Roadmap interaction refinement":
  - Made roadmap event status transitions and drag moves feel immediate and smooth with zero layout flicker or full-panel refreshes:
    - Added granular per-event pending status tracking (`pendingStatusEventIds`) so individual status changes update the card immediately and reflect pending state locally without blocking unrelated UI interactions.
    - Status cycle failures gracefully reconcile and restore only the affected event's previous status with error toast notification.
    - Drag-and-drop moves (reordering within milestone, moving across milestones, moving to intermediate milestone drop zones, or moving into new milestones at the end) update local roadmap phases optimistically and immediately before server persistence completes.
    - Dropping an event between milestones now creates and inserts a new milestone immediately and optimistically without any modal popup or "draft saved locally" banner. New milestones start with clean default titles ("Milestone X") and placeholders ("No title yet" / "No description yet"), allowing detail edits directly via the milestone edit button.
    - Dropping an event into a new milestone creates an optimistic placeholder milestone phase and renders the event in place instantly while creation and reordering run in the background. If creation or reorder fails, optimistic state is cleanly reverted with error toast feedback.
    - Added `areRoadmapPhasesEquivalent` phase equality check to avoid full-panel re-measurements and re-renders when server responses or realtime activity return identical phase data.
    - Locked live-refresh polling during in-flight status changes and drag moves via `data-project-live-refresh-lock` to protect optimistic UI integrity.
    - Removed routine "Draft saved locally in this browser." notice from roadmap event authoring and milestone editing modals: only display `RecoveryDraftNotice` when actionable draft conflicts or errors occur, matching `create-task-dialog` and context modals.
    - Fixed horizontal auto-scrolling during roadmap event drag-and-drop: added continuous RAF-driven edge auto-scrolling on the desktop roadmap scroll container that smoothly scrolls all the way to `scrollLeft = 0` (and symmetrically to the right edge) even when the user drags their pointer all the way to the screen/card margin where library bounding boxes would otherwise halt scrolling.
  - Automated tests:
    - Added and updated unit tests in `tests/components/project-roadmap-panel.test.tsx` verifying:
      - Immediate event status toggling with card updates while persistence is in flight and refresh lock is engaged.
      - Graceful error reconciliation restoring affected event status upon server failure.
      - Immediate reordering within the same milestone without full-panel reload.
      - Immediate intermediate milestone creation and event movement without modal dialog.
      - Failure rollback when dropping between milestones cleanly reverting optimistic state.
      - Immediate new milestone creation and event movement upon dropping into new milestone drop lane.
      - Reversion of optimistic milestone and error toast on mutation failure.
      - Elimination of routine "Draft saved locally" notice when creating or editing events.
      - Smooth horizontal auto-scrolling all the way to `scrollLeft = 0` (Milestone 1) when dragging an event near or beyond the container's left boundary.
  - Validation:
    - `npm run lint`: passed cleanly.
    - `npm run rls:check`: passed cleanly.
    - Unit tests (`npm test`): 1,983 passed, 2 skipped.
    - Coverage (`npm run test:coverage`): 94.07% lines, meeting all thresholds.
    - Production build (`next build --webpack`): compiled and generated all static and dynamic pages with 0 errors.
    - Playwright browser test (`nd-433-long-form-recovery.spec.ts`): passed cleanly.

# 2026-10-12 - ND-452: Explain invalid relation targets

- Read the live ND-452 card, moved it to In Progress, and started
  `feature/nd-452-related-task-error-details` from current `origin/main` after
  ND-450 merged.
- Kept `related-tasks-invalid` stable while adding a failing task id
  and reason to create/update responses. Archived, missing, cross-project, and
  self targets have distinct diagnostics; project-bound agent tokens cannot
  probe the existence of tasks in other projects.
- Added route/service and agent-token end-to-end checks, plus OpenAPI and
  workflow documentation for the structured response.
- Validation: `rls:check` passed; full unit/API suite 1,997 passed and 2
  skipped; coverage gate passed (93.9% statements, 94.19% lines); real
  PostgreSQL tenant-isolation matrix passed; production build passed; the
  agent-token relation-diagnostics E2E passed. The 104 focused route/service,
  bulk, and OpenAPI checks passed after the bulk response addition. The first
  build hit a local `node_modules` junction restriction in Turbopack; `npm ci`
  inside the worktree fixed the setup and the subsequent build passed.

# 2026-10-12 - ND-455: Resolve main integration

- Merged current `origin/main` (`eec4874`) into
  `docs/nd-455-rls-actor-projection-adr` to clear the PR #592 conflict. The
  only conflict was `journal.md`: ND-450 added its entry at the same insertion
  point, resolved by keeping both entries newest-first.
- Re-verified the ADR's references on the merged tree after ND-561, ND-451,
  and ND-450 landed: `loadProjectActorRegistry` consumers are unchanged (task
  comments, task search, task and context-card actors, meeting todos, agent
  attention) and main did not touch the actor service, RLS context helper,
  agent-access helper, isolation matrix, or RLS runbook.
- Validation: `git diff --check` clean and the relative link/reference review
  re-run clean on the integrated tree.

# 2026-10-11 - ND-431: Kanban keyboard-drop persist on Space and card render memoization

- Picked up the remaining ND-431 work: new branch `fix/nd-431-kanban-p95-targets` in a sibling worktree from `origin/main` (`24d4496`); root checkout untouched.
- Keyboard (SNAP) drops now start the reorder request inside the confirming Space keypress: the grid reports the drop intent from its keydown handler, the board persists immediately, and `onDragEnd` reconciles without re-sending (it also skips the local re-apply when an early persist already failed and rolled the board back). Pointer drags keep the existing `onDragEnd` path.
- Card bodies are referentially memoized (`MemoizedTaskCardContent`) so the drag library's render-prop re-renders reuse card subtrees; grid drag responders use latest-ref indirection so grid re-renders cannot cascade into the mounted draggables.
- ND-430 fixture measurements with 20 post-warm-up samples and a control board per run. The shared machine's load is the dominant variance (contended runs 101-118 s vs clean 38-54 s). Clean-run p95, baseline to after: navigation 544.3 to 475.9, modal 249.7 to 148.2, lift 131.3 to 99.0, drop-to-settled 253.0 to 217.6, drop to reorder request 147.8 to 120.2 (p50 98.8, inside the 100 ms target), reorder HTTP 100.3 to 93.7, typed remote event 21.1 to 30.3. Board-attributable (large minus control) p95 costs fell 65% for modal open, 53% for lift, and 58% for drop-to-settled. Details in `docs/audits/nd-431-kanban-responsiveness-follow-up.md`.
- Validation: `npm run lint`, `npm run rls:check`, `npm test` (1,960 passed, 2 skipped), `npm run test:coverage` (94.07% lines), `npm run build`, the full Chromium E2E suite (108 passed, 2 skipped, 4.8 min), and `git diff --check` all passed.
# 2026-10-11 - ND-455: RLS-safe actor-projection ADR

- Read the ND-455 card, moved it to In Progress with a pickup comment, and
  created `docs/nd-455-rls-actor-projection-adr` in `../nexus_dash_task455`
  from `origin/main` at `13a4951`.
- Documented the shipped ND-382 `app.list_project_actors` SECURITY DEFINER
  projection in `adr/nd-455-rls-safe-actor-projections.md`: when to use
  projections, the membership revalidation requirement, the no-secret-material
  rule, the consumer/maintenance contract, and the drop-with-last-consumer
  lifecycle (TASK-356 meeting-note variant, ND-447 context-card removal).
  Linked from `adr/decisions.md`.
- References verified against the branch tree: migration files, the actor
  service and RLS context helper, the isolation matrix, and the RLS runbook.
- Validation: `git diff --check` clean and relative link/reference review
  passed. Documentation only; no runtime or database changes.
- Review follow-up: the orchestrator review flagged one wrong identifier in the
  boundary section; corrected the activity-touch function name to
  `app.touch_project_activity` and linked the task118 migration. Link check and
  `git diff --check` re-run clean.

# 2026-10-11 - ND-450: Project-scoped agent task search

- The existing workspace search route (`GET /api/projects/{projectId}/tasks/search`)
  now accepts agent bearer tokens: it uses `requireApiPrincipal` plus a
  `task:read` scope and project-binding check instead of the session-only
  guard that returned 401 for every bearer. Matching semantics are unchanged
  because the route still calls `searchProjectTaskIds`; only the principal
  handling and response bounding changed.
- Responses are bounded and self-describing: `{ taskIds, totalMatches,
  truncated }`. Agent credentials default to 50 ids; an explicit `limit`
  (1-200, clamped; non-numeric returns `invalid-limit`) overrides it for any
  principal. Session searches without a limit stay unbounded so the kanban
  filter keeps seeing every matching card.
- Documented in the agent v1 surface: a `TaskSearchResponse` schema, the new
  OpenAPI path with `q`/`limit` parameters, endpoint notes covering semantics
  and bounds, a "capped search" limitation bullet, and a copy-paste search
  example in the hosted guide.
- Validation (CI-mirroring env): lint and `rls:check` clean; `npm test`
  1,927 passed / 2 skipped; coverage 94.2% lines with the search route and
  service at 100% statements/lines; production build passed; full Playwright
  suite 108 passed / 2 skipped against an owned server on PORT 3457
  (`PLAYWRIGHT_BASE_URL` guard, no webServer reuse). Real end-to-end check
  against the local build with a freshly minted `task_read` credential:
  token exchange, bounded search (limit respected, `taskIds` contained the
  expected card), 403 without `task:read`, and 404 for a cross-project id;
  the temporary verification harness and credentials were removed after the
  run. The RLS matrix is not required for this branch: no Prisma model,
  migration, or runtime-role changes.
- Review round 2026-10-11 (reviewed head `a22079b`): the bounded search now
  orders `archivedAt` NULLS FIRST so active matches precede archived ones -
  Postgres sorts ASC with NULLs LAST by default, so without the fix the cap
  could return only archived matches; a unit test pins the ordering
  contract. The route validates `limit` as a whole integer before clamping,
  so `10abc`, `1.5`, and `1e2` now return `invalid-limit` instead of
  silently parsing a numeric prefix; route tests cover all three plus the
  negative-clamp path, and the OpenAPI notes match the stricter contract.
- Review-round validation (CI-mirroring env): lint and `rls:check` clean;
  `npm test` 1,931 passed / 2 skipped; coverage 94.19% lines with the search
  route and service at 100% statements/lines; production build passed; the
  full Chromium suite ran 107 passed / 2 skipped with one failure -
  `nd-408-kanban-search-filter.spec.ts` "pointer drag under a label filter
  keeps hidden tasks in order" (catalogued flake, failed on main 2026-09-13,
  pointer-drag timing). It reproduced on the pre-fix build in this
  environment (1 of 2 repeats failed) and the changed paths are not on that
  spec's request path.

# 2026-10-11 - ND-433: Resolve main integration

- Merged current `origin/main` into the ND-433 branch after ND-434 landed on it. Preserved both autosave and newer roadmap/shared-discussion journal entries.
- Validation on the combined branch: lint, RLS inventory, 1,917 unit tests (2 skipped), coverage (94.07% lines), production build, and the full Chromium suite (108 passed, 2 skipped) passed.

# 2026-10-11 - ND-434: Restored draft controls

- Replaced the routine recovery notice in task creation and context-card create/edit with a Discard button in the existing Cancel position. It appears only after a draft is restored, clears that draft without closing the form, and returns to Cancel. Conflict and recovery errors retain their warning.
- Added browser coverage for button transitions, clearing restored values, and reopening without the discarded draft.
- Validation: lint, RLS inventory, 1,912 unit tests (2 skipped), coverage (94.07% lines), production build, 7 focused browser tests, and the full Chromium suite (108 passed, 2 skipped). An ND-433 outside-click assertion failed once in the first full run, then passed three focused repeats and the full rerun.

# 2026-10-10 - ND-434: Recovery across remaining authoring forms

- Picked up ND-434 from Backlog, moved it to In Progress, and started `feature/nd-434-remaining-autosave` from `origin/main` in a separate worktree. Cherry-picked the ND-433 prerequisite commits while PR #586 remains open.
- Added user/project scoped recovery for task creation, context-card create/edit, roadmap event create/edit and milestone edit, and Google Calendar event create/edit. Closing a form flushes its local draft; confirmed server saves clear the submitted draft. Task/context create requests stay single-flight to avoid duplicate records.
- Browser tests cover reload recovery for task, context, roadmap, and calendar create, context edit recovery, no timed domain writes, and a delayed task create request. Context-card Live stays gated by the ND-432 revision and database-load contract.
- Validation: lint, RLS inventory, 1,912 unit tests (2 skipped), coverage (94.07% lines), production build, and the full Chromium E2E suite (108 passed, 2 skipped) passed.

# 2026-10-10 - ND-433: Long-form local draft recovery

- Picked up ND-433 from Backlog and started `feature/nd-433-long-form-autosave` in a worktree based on `origin/main` at `f1873ac`.
- Added browser-local recovery drafts for task details and comments, meeting preparation, and meeting output/todos. Drafts are scoped to user, project, surface, mode, and record; timed draft writes do not mutate the server.
- Restores drafts after opening, clears after acknowledged submission, warns about concurrent record/tab changes, and clears the user's namespace at logout. Uploaded comment attachments are referenced by ID only.
- User testing found that changed meeting preparation should appear in the list after clicking outside. Dismissal now invokes the existing Save preparation path; an empty form closes, and an invalid form stays open with its error. Meeting preparation/output no longer show local-draft status or discard controls. Output close still retains recovery data for reopening.
- Follow-up validation: lint, RLS inventory, 1,911 unit tests (2 skipped), coverage (94.07% lines), production build, 106 full browser tests (2 skipped), and the focused ND-433 browser test after the final conflict-message adjustment all passed.
- ND-432/ND-428 still gate network live save on revision preconditions and measured request/load limits.
- Validation on the worktree: `npm run lint`, `npm run rls:check`, `npm test` (1,911 passed, 2 skipped), `npm run test:coverage` (94.07% lines), `npm run build`, `npm run release:check`, and the full Chromium E2E suite (106 passed, 2 skipped). The ND-433 browser test verifies recovery across all four covered surfaces and meeting preparation save on dismissal.

# 2026-10-10 - ND-403: Create a milestone by dropping a roadmap event between milestones

- Card `cmtkk0wnu000e04l1macj5qlt` under epic "Roadmap interaction refinement":
  - Enabled milestone creation directly by dropping or moving a roadmap event into the gap between two existing milestones:
    - Added intermediate milestone drop targets (`RoadmapDesktopBetweenMilestonesDropZone` and `RoadmapMobileBetweenMilestonesDropZone`) rendered in the connector gaps between adjacent milestones during event drag operations.
    - Drop zones remain invisible (`opacity-0`) by default when an event is picked up, avoiding visual clutter and premature text popups.
    - Only when the dragged event card hovers directly above the gap (`snapshot.isDraggingOver`) does the smooth insertion drop shadow smoothly fade in (`opacity-100 bg-slate-200/90 shadow-... dark:bg-slate-800/85 dark:shadow-...`), matching the drop shadow behavior of milestone lanes and the end-of-roadmap milestone target.
    - Added sole-event reorder detection in `handleDragEnd`: when dragging an event that is the only event of its milestone into an intermediate milestone gap, directly reorders the milestones via `POST /api/projects/${projectId}/roadmap/phases/reorder` without opening the milestone creation dialog. This seamlessly moves/swaps milestone positions without deleting or creating phases.
    - Added `hasCustomMilestoneTitle` helper to prevent auto-generated default milestone labels (e.g. `"Milestone 2"`) from being treated as user-defined custom titles when milestones change positions on the roadmap.
    - Updated `handleDragEnd` to detect intermediate gap drops, stage the moved event, pre-fill a draft milestone with sensible defaults derived from the dropped event, and present the milestone creation dialog (`mode: "create"`).
    - Milestone dialog allows reviewing and editing details (title, target date, description, status) with full validation (title 2-100 characters, description <= 400 characters) before confirming creation.
    - On confirmation (`submitMilestone`), sequentially creates the new milestone phase via `POST /api/projects/${projectId}/roadmap`, reorders the phases to insert the new milestone at the specified position via `POST /api/projects/${projectId}/roadmap/phases/reorder`, moves the event into the new milestone at position 0 via `persistEventMove`, cleans up any emptied source phase, and updates the roadmap optimistically with toast feedback.
    - Cancellation or validation failure cleanly aborts the operation and preserves all existing milestone and event order intact.
  - Automated tests:
    - Added 5 comprehensive unit tests in `tests/components/project-roadmap-panel.test.tsx`:
      - Intermediate drop dialog cancellation: dialog dismisses without API calls, preserving event and milestone order.
      - Validation failure: invalid/short title displays error message and halts creation without modifying state.
      - Successful creation & linking flow: executes create, reorder, and move APIs in sequence, displays toast notification, and updates roadmap phase ordering.
      - Interaction affordance: verifies intermediate dropzone remains `opacity-0` with no intrusive text while dragging until hovered.
      - Sole-event milestone reorder: verifies dragging the sole event of Milestone 3 between Milestones 1 and 2 reorders the milestones directly without opening the creation dialog and does not display default milestone titles as custom titles.
  - Validation:
    - `npm run lint`: passed (0 errors, 0 warnings).
    - `npm run rls:check`: passed.
    - `npm run test:coverage`: 231 test files passed, 1900 tests passed, met all coverage thresholds.
    - `npx next build --webpack`: compiled successfully and generated 27 static routes.
    - `git diff --check`: clean.

# 2026-10-10 - ND-187: Shared discussion architecture pickup

- Read the card and DeepSeek's scope review/handoff; moved ND-187 to In Progress
  with a Codex pickup comment. Root checkout has unrelated changes and was left
  untouched. Created `feature/nd-187-shared-discussion` in `../nexus_dash_nd187`
  from current `origin/main` at `f1873ac`.
- Verified task comment, reaction, agent mention/attention, authorization, and
  attachment contracts. Proposed the reusable FK-backed thread model, explicit
  actor subscriptions, ND-189 ownership boundary, and migration/rollback gates
  in `adr/nd-187-shared-discussion.md`. No runtime or schema change in this
  architecture milestone; product scope and staged delivery are under review.
- Documentation validation: `git diff --check` passed and all relative ADR
  links resolve. Source references were checked against `f1873ac`; no runtime
  checks or preview are required for this documentation-only PR.
- Opened PR #589 and attached it to ND-187; verified the card remains In
  Progress and comments are attributed to `codex-home (agent)`. Copilot
  returned a quota-limit result instead of reviewing; no inline findings.
  Surface scope and staged-delivery questions remain pending before migration.

# 2026-12-30 - UI51c remove retired text input autocomplete

- Removed the unused text input hook and its hidden caret mirror after checking repository references. The rich text editor still measures its own selection and uses the shared autocomplete state and token helpers.
- Extended token coverage to dotted usernames, retaining the discriminator in saved text and omitting it on display.

# 2026-10-10 - ND-561: Every project member is mentionable (username tag backfill + dotted usernames)

- Card `cmv2c751c001a04jqqg81xbnt` (fix, P1; GitHub issue #587), implemented in
  a worktree on `fix/nd-561-mention-coverage`. Two defects: accounts without a
  username tag (the owner included) could not be mentioned - the autocomplete
  row inserted nothing and API mention selections were dropped silently - and
  the username policy allowed dots that the mention grammar could not parse,
  so a dotted username never resolved and could resolve to a different prefix
  account.
- Aligned the mention grammar with the account username policy on lowercase
  dot-separated segments with no leading, trailing, or consecutive dots:
  `lib/mention.ts` parses dotted usernames as one full match while a trailing
  sentence dot stays punctuation, the length cap is enforced after stripping
  editor format characters (an overlong name resolves zero times, never to a
  truncated prefix), and `lib/services/account-security-policy.ts` tightened
  the stored-name pattern to the same shape.
- Unresolvable human mention selections now fail the comment submission with
  400 `task-comment-mention-invalid` instead of posting without a
  notification, and `components/kanban-board.tsx` maps the code to a friendly
  message. The mention picker keeps members without a tag visible but inert
  with an explicit reason.
- Added `npm run db:backfill-username-tags`
  (`scripts/backfill-username-tags.mjs`): idempotent, race-safe backfill that
  derives handles from the existing username, display name, or email local
  part, preserves display names and existing tags, and supports `--dry-run`.
  Local run updated 18 e2e-seeded accounts; a rerun scanned zero. Production
  dry run (read-only) plans 2 accounts (`corelia`, owner `dorian1`); the live
  production write awaits operator confirmation.
- Tests: dotted-username parse/trigger/validation cases, profile-service
  accept/reject cases, backfill assignment/retry/idempotency, route-level
  dotted-selection resolution plus both 400 paths, and the inert
  tagless-member picker row.
- Rendering regression tests lock the production-reported symptom
  (`@abdel.kiwi#1234` previously styled only the `@abdel` prefix, failing the
  mention): the display renderer, the editor chip with full-token
  serialization, and the textarea mirror all render a dotted username as one
  mention consuming the shared parser.
- Validation:
  - `npm run lint`, `npm run rls:check`: passed.
  - `npm test`: 233 test files passed, 1,944 tests passed (2 skipped files).
  - `npm run test:coverage`: statements 93.77%, branches 84.46%, functions
    95.42%, lines 94.07%.
  - `npm run build`: passed.
  - `npx playwright test` (isolated port 3114, `NODE_ENV=test`): 105 passed,
    2 expected skips, 5.1 minutes.

# 2026-10-06 - ND-404: Enable milestone editing from roadmap edit mode

- Card `cmtkk0ymw000h04l103wo0zjz` under epic "Roadmap interaction refinement":
  - Enabled milestone editing directly from roadmap edit mode (`canEdit: true`):
    - Added edit button (`Pencil` icon, `data-roadmap-edit-milestone={phase.id}`) to `RoadmapMilestoneLane` and `RoadmapLane` milestone headers.
    - Updated milestone lane header to dynamically render milestone `phase.title`, `phase.targetDate`, and `phase.description`.
    - Added milestone editing dialog (`milestoneDialog`, `milestoneDraft`, `milestoneMutationError`) using `RoadmapDialogShell` and `RoadmapEntityForm` (with milestone field ids `idPrefix="roadmap-milestone"`).
    - Preserved existing milestone events and position upon save by mutating phase in place and retaining `phase.events` and `phase.position`.
    - Integrated with `PATCH /api/projects/${projectId}/roadmap/phases/${phaseId}` via `fetchProjectActivityMutation` with version header synchronization, toast notifications, and optimistic UI updates.
    - Added validation enforcing title (2-100 characters) and description (<= 400 characters) before submission.
    - Protected active milestone dialogs from background live refresh resets with `data-project-live-refresh-lock`.
    - Keyboard-accessible dialog behavior with Escape key dismiss and focus trap via Radix UI dialog shell.
  - Refined milestone editing affordances based on UI review:
    - Replaced the prominent top-right edit button with a subtle, inline icon button (`Pencil` icon) aligned directly beside the milestone title.
    - Rendered explicit placeholder texts (`"No title yet"` and `"No description yet"`) when milestone fields are unset in edit mode so users immediately understand which details belong to the milestone and can be customized.
    - Made placeholder texts interactive, directly opening the milestone edit dialog on click.
    - Updated entity form placeholders to match (`"No title yet"` and `"No description yet"`).
  - Automated tests:
    - Added 6 comprehensive unit tests in `tests/components/project-roadmap-panel.test.tsx` verifying:
      - Edit milestone button appears when `canEdit` is true and is absent when `canEdit` is false.
      - Edit button opens dialog prepopulated with milestone values and cancels without altering milestone state.
      - Validation blocks invalid/short milestone titles (<2 characters) without calling API.
      - Successful save calls PATCH endpoint, updates milestone title/description/date/status in place while preserving linked events and position, and displays success toast.
      - Server errors display error alert and leave milestone state intact.
      - Placeholder texts ("No title yet", "No description yet") appear only in edit mode when details are unset, and clicking them opens the milestone edit modal.
    - Verified all 43 tests across roadmap API and UI test suites.
  - Validation:
    - `npm run lint`: passed (0 warnings, 0 errors).
    - `npm run rls:check`: passed.
    - `npm test`: 225 test files passed, 1879 tests passed.
    - `npm run test:coverage`: met all threshold targets (Stmts: 93.77%, Branch: 84.46%, Funcs: 95.42%, Lines: 94.07%).
    - `npx next build --webpack`: successfully compiled and generated all 27 static routes.

# 2026-10-08 - ND-431: Kanban responsiveness

- Continued the save-performance epic from merged ND-430 in a fresh worktree
  and isolated PostgreSQL database. The card was moved to In Progress.
- Kept hover state in the grid, memoized the grid and draggable cards, mounted
  archived cards on demand, and shortened the drag library's drop transition.
  Added a keyboard reorder failure test that confirms optimistic rollback.
- The 20-sample local comparison and remaining p95 gaps are recorded in
  `docs/audits/nd-431-kanban-responsiveness-follow-up.md`. Navigation, remote
  event application, and reorder HTTP met their targets; modal, lift, release,
  and request dispatch remained near but above theirs on this machine.
- Lint, RLS inventory, 1,890 unit/API tests, coverage thresholds, and the
  production build passed. Full Playwright validation passed 104 tests with
  two expected skips, including pointer/keyboard drag, mobile lanes, archive
  filters, and failed-reorder rollback.
- PR #579 opened from `2512ace`. Preview run 37776655780 checked out that
  exact commit, deployed successfully, and passed browser signup, modal,
  keyboard reorder, and mobile lane checks. Copilot could not review because
  the review requester had reached its quota; no inline feedback was posted.

# 2026-10-06 - ND-430: Kanban responsiveness audit

- Reviewed the four open save-performance epic cards against current `main` and
  ND-432's accepted autosave contract. All remain valid; picked ND-430 first.
- Used a dedicated worktree and isolated local PostgreSQL database to measure a
  240-active/60-archived board against a 12-task control. The repeatable
  Playwright probe and findings are in `docs/audits/nd-430-kanban-responsiveness-audit.md`.
- Large-board modal open measured 267 ms p95 versus 91 ms on the control; drag
  lift 111 versus 43 ms. Reorder HTTP measured 61 ms p95, while drag release
  sometimes delayed request dispatch by hundreds of milliseconds. ND-431 has
  a prioritized client/render investigation and comparison targets.
- Lint, RLS inventory, 1,889 unit/API tests, coverage thresholds, production
  build, and the dedicated Chromium audit passed. The first unconfigured unit
  run lacked `DATABASE_URL`; the documented local environment resolved it.

# 2026-10-06 - ND-373: Live Preview browser verification

- Merged current `origin/main` into PR #569 and combined the steward E2E reload
  wait with the new shared interaction helpers. The branch is mergeable.
- Preview run 37384452437 checked out `c5b3e47` and passed private topic joins,
  public and forged-send denial, database-owned delivery, two-browser project
  and notification updates without SSE or polling, and browser degradation to
  SSE and then polling with continued freshness.
- Preview run 37385155369 checked out `bb1642d` with a deployment-only 60-second
  token lifetime. Its browser session re-minted a token after roughly 50 seconds,
  kept Broadcast delivery, and repeated the authorization and fallback checks.
  Both runs removed their temporary users and project.
- `SUPABASE_JWT_SECRET` is now a Secret in Vercel Production. The Production
  transport remains on its existing setting; no Production deployment or
  promotion was performed during PR testing.
- Local lint, RLS inventory, 1,855 unit/API tests, coverage thresholds, and
  build passed. Quality Gates run 37385154300 passed Quality Core, PostgreSQL
  Tenant Isolation, full Playwright E2E, and the container image build.

# 2026-10-04 - ND-373: Supabase Realtime Broadcast implementation

- Implemented the ND-372 private Broadcast contract with database-owned
  publishers, SELECT-only topic policies, short-lived session JWTs, a shared
  leader-tab client, subscribe-time reconciliation, and SSE/polling demotion.
- Added a plain-PostgreSQL Realtime stub before the CI RLS migration replay and
  matrix assertions for topic authorization, forged sends, trigger payloads,
  suppression, coalescing, and failure tolerance. Local Docker Desktop could
  not start, so the PostgreSQL matrix awaits CI evidence.
- Local lint, RLS inventory, and unit/API tests passed. Preview rollout still
  depends on the Supabase and Vercel prerequisites in the env runbook.
- CI PostgreSQL tenant-isolation matrix and Quality Core passed on the
  `c33f74d` branch head in Quality Gates run 37187234216; Playwright E2E was
  still running when this entry was updated. The local coverage run passed
  thresholds with 1,822 tests passing and two skipped; local Docker Desktop
  could not start for a PostgreSQL/E2E run.
- Preview workflow run 37187231577 checked out `c33f74d` and deployed it with
  a deployment-only Broadcast override. Migration, database readiness, revision,
  and stable auth alias checks passed. Its temporary three-user live smoke
  confirmed authenticated topic predicates, member access, non-member and
  cross-user join denial, public-channel refusal, client publish denial with
  server acknowledgement, and typed project activity delivery. The Preview
  signing secret is sensitive in Vercel; the prebuilt workflow applies the
  Broadcast override at runtime so local build does not need that secret.
- Production still lacks `SUPABASE_JWT_SECRET` in Vercel. Keep the existing
  transport until review, Production secret configuration, and the staged
  rollout checks in the env runbook.
- Takeover after Codex hit its usage limit: the open Quality Gates failure
  (run 37187570226, `0d6716d`) was Playwright E2E in
  `tests/e2e/project-meeting-steward.spec.ts`. Attempts 1-2 raced the test's
  explicit `page.reload()` against the by-design live-refresh reload
  (ERR_ABORTED, frame detached). Attempt 3 exposed a real client bug: when an
  RSC refreshed render landed while a local mutation was still in flight, the
  `initialVersion` effect cleared the live-refresh deferral state, the
  mutation's own activity echo was dispatched as a remote change, and the
  meeting-notes panel hard-reloaded over the open modal.
- Fixes on this branch: `ProjectLiveRefresh` keeps deferral state when a
  refreshed render lands mid-mutation (component regression test added, fails
  before the fix), and the steward E2E waits for the live-refresh document
  `load` instead of the first `framenavigated` event — same-document history
  updates from `router.refresh()` also emit `framenavigated` and resolved the
  wait before the reload ever happened. The Broadcast-to-SSE-to-polling
  demotion component test is committed alongside.
- Local E2E reproduction via the Dockerized PostgreSQL harness
  (`nd373-e2e-pg`, `PORT=3100`): with the old wait the steward spec failed 2
  of 6 repeats at the orphaned-steward assertion; with the fixes two
  consecutive 6x repeats passed 24/24.
- Deviation: the ADR section 8 degradation E2E (broadcast -> stream ->
  polling with blocked transports) is deferred to ND-374, which already owns
  the load and interleaving scenarios; unit and component coverage for the
  demotion tiers is in place.
- Validation after the fixes: `npm run lint`, `npm run rls:check`, `npm test`
  (1,855 passed, 2 skipped), `npm run test:coverage` (93.77% statements,
  84.46% branches), and `npm run build` all passed; the steward E2E passed
  twice at 6x repeats locally. A fresh Quality Gates run is pending on the
  pushed head.

# 2026-10-04 - ND-535: Edit task comments in the UI and API

- Card `cmurfq7n8000604l5wl6nhs8u` under epic "Task and Activity Enhancements":
  - Added nullable `updatedAt DateTime? @updatedAt` to `TaskComment` model in `prisma/schema.prisma` and applied migration `20261004100000_nd535_comment_updated_at` with UPDATE RLS policy `task_comment_update_policy`.
  - Implemented `updateTaskCommentForProject` in `lib/services/project-task-comment-service.ts` enforcing author-only authorization (human user matching session or agent credential matching bearer token), rich-text length and content validation, agent mentions synchronization via `syncTaskCommentAgentMentions`, task activity stamping, and project activity event tracking.
  - Added authenticated `PATCH /api/projects/{projectId}/tasks/{taskId}/comments/{commentId}` API endpoint and registered OpenAPI schemas and endpoint docs in `lib/agent-onboarding.ts`.
  - Updated Kanban board UI and `TaskDetailModal` (`components/kanban/task-detail-modal.tsx`, `components/kanban-board.tsx`):
    - Added edit button visible only to the comment's author when `canEdit` is true.
    - Added inline edit form with `RichTextEditor`, Save and Cancel controls, pending state, and error handling.
    - Formatted and displayed `(edited <timestamp>)` when `updatedAt` is present.
    - Handled remote project activity events for updated task comments.
  - Automated tests:
    - Added comprehensive API route tests in `tests/api/task-comment-update.route.test.ts` (13 tests covering auth, agent credentials, project/task scoping, empty content, and validation).
    - Added UI component tests in `tests/components/task-detail-modal-comments.test.tsx` (edit button authorization, inline edit form, error state, cancel, save, and edited timestamp rendering).
    - Verified agent OpenAPI specs in `tests/api/agent-openapi.route.test.ts`.
  - Code review refinement (Copilot review PR #572):
    - Added payload validation in `PATCH /api/projects/{projectId}/tasks/{taskId}/comments/{commentId}` rejecting missing or non-string body content.
    - Preserved existing `agentMentions` in `TaskCommentSummary` and `TaskComment` when editing comment text without altering mention tokens.
    - Explicitly set `updatedAt: null` on new comment creation to prevent premature `@updatedAt` assignment.
    - Blocked human takeover of comments created by deleted agent credentials by checking credential label and returning 403.
    - Hardened modal UI: disabled other comments' Edit buttons while saving, guarded against concurrent draft submission, and disabled editor interactions during save.
    - Updated modal test prop types in `tests/components/task-detail-modal-comments.test.tsx` and added test coverage for payload and deleted credential edge cases.
  - Validation:
    - `npm run lint`: passed (0 warnings, 0 errors).
    - `npm run rls:check`: passed (inventory matched and verified).
    - `npm test`: 225 test files passed, 1861 tests passed.
    - `npm run test:coverage`: met all threshold targets.
    - `npx next build --webpack`: successfully compiled and generated all 27 static routes.

# 2026-10-04 - ND-402: Preserve milestone linkage after dragging onto roadmap

- Task ND-402 (card `cmtkk0uqg000b04l1l4dvtbea`) under epic "Roadmap interaction refinement":
  - Investigated root cause of roadmap task/event unlinking when dropped onto milestones: roadmap mutations were using raw `fetch` instead of `fetchProjectActivityMutation` and routes were missing `withProjectActivityVersionHeader`, while `handleDragEnd` and `confirmDeleteEvent` called racing `router.refresh()`. Background realtime/polling updates from `ProjectLiveRefresh` interpreted the database update as an external change mid-drag or immediately post-drag, firing a `router.refresh()` race before replication settled and wiping optimistic state.
  - Updated `lib/services/project-roadmap-service.ts`: `moveProjectRoadmapEvent`, `reorderProjectRoadmapEvents`, `reorderProjectRoadmapPhases`, `deleteProjectRoadmapEvent`, and `deleteProjectRoadmapPhase` now capture `touchProjectActivity` and return `activityVersion`.
  - Updated roadmap API routes (`/api/projects/[projectId]/roadmap/events/move`, `/api/projects/[projectId]/roadmap/events/reorder`, `/api/projects/[projectId]/roadmap/phases/reorder`, `/api/projects/[projectId]/roadmap/phases/[phaseId]`, and `/api/projects/[projectId]/roadmap/events/[eventId]`) to attach `withProjectActivityVersionHeader(undefined, result.data.activityVersion)` to responses.
  - Updated `components/project-roadmap-panel.tsx` to execute mutations through `fetchProjectActivityMutation`, suppress background sync during drag operations, eliminate racing `router.refresh()` calls, and reliably rollback optimistic state on failure with user toast feedback.
  - Hardened desktop roadmap connector paths: guarded against portaled card measurements during drag operations, re-measured upon drag completion regardless of destination matching, preserved complete card measurements during transient DOM states, and fell back to exact geometric centers in `RoadmapDesktopConnector` if layout measurements ever miss card elements.
  - Enhanced dropzone visibility in dark mode: replaced top-left radial gradient that clipped at 40% with a full-height vertical gradient and crisp perimeter outline so the drop target area and shadow are clearly visible across the entire lane height.
  - Added unit/integration coverage for drag/drop persistence, lane count / status badge updates, error rollback, post-refresh prop reconciliation, and desktop connector branch preservation in `tests/components/project-roadmap-panel.test.tsx`, `tests/lib/project-roadmap-service.test.ts`, and `tests/api/project-roadmap.route.test.ts`.
- Validations:
  - `git diff --check`, `npm run lint`, `npm run rls:check` passed clean.
  - `npm test`: 224 test files / 1842 tests passed (2 skipped).
  - `npm run test:coverage`: met all threshold targets (statements 93.77%, branches 84.46%, funcs 95.42%, lines 94.07%).
  - `npx next build --webpack`: compiled and generated all 27 static routes cleanly.

# 2026-10-03 - ND-141: Epic live refresh on task and epic mutations

- Added `"epic"` domain to `ProjectActivityDomain` and wired `recordProjectActivityEventVersion` into epic creation, update, delete, archive, and restore endpoints, as well as task archive/unarchive routes.
- Updated `ProjectEpicPanel` to execute mutations through `fetchProjectActivityMutation`, listen for `PROJECT_ACTIVITY_REMOTE_EVENT` (`epic` and `task` domains), and reconcile epics without full page reloads while marking `epic` activity handled.
- Updated `KanbanBoard` to trigger epic reconciliation on remote task lifecycle mutations (`created`, `updated`, `deleted`).
- Protected active inline editing in `ProjectEpicPanel`: draft inputs and live refresh locks are preserved across background reconciliations, and cleanly dismissed if the epic is remotely deleted.
- Validation: `git diff --check`, `npm run lint`, `npm run rls:check`, 221 test files / 1818 tests passed, 93.78% statement coverage, and `npx next build --webpack` succeeded.

# 2026-10-03 - ND-143: Roadmap section first-time discoverability affordance

- Task TASK-369 (card `cmth7f3h6003804ju1ytsasqh`) under epic "External UX feedback refinement program":
  - Created reusable `SectionHelpAffordance` component (`components/project-dashboard/section-help-affordance.tsx`) rendering an opt-in question-mark help affordance with accessible trigger and responsive floating popover guide (`createPortal`, `data-overlay-popover="true"`, Escape key and outside pointer down dismissal).
  - Integrated the help affordance into `ProjectRoadmapPanel` header to give users an immediate, opt-in explanation of milestones, phases, and events regardless of whether milestones exist.
  - Redesigned and enriched the Roadmap empty state (`data-roadmap-empty-container="true"`) with dedicated cards explaining:
    - What is a milestone (macro delivery horizon/chapter).
    - How phases and events relate (milestone lanes grouping scheduled events, drag and drop behavior).
    - What good inputs look like (outcome-oriented milestone names, concrete dated events, and status tracking).
  - Added unit test suite in `tests/components/section-help-affordance.test.tsx` (5 tests) and integration tests in `tests/components/project-roadmap-panel.test.tsx` (6 tests).
- Validations:
  - `git diff --check`, `npm run lint`, `npm run rls:check` passed clean.
  - `npm test`: 222 files passed, 1820 tests passed.
  - `npm run test:coverage`: met all threshold targets (statements 93.78%, branch 84.46%, funcs 95.42%, lines 94.08%).
  - `npx next build --webpack`: compiled and generated all 27 static routes cleanly.

# 2026-10-03 - ND-140: Context card link attachment auto-confirm and mobile composer tightening

- Task TASK-366 (card `cmth7exkc002z04ju03hwavi7`) under epic "External UX feedback refinement program":
  - Streamlined context card link attachment flow: supported auto-confirming valid link URLs on Enter, on blur, and on paste in `AttachmentLinkComposer` without requiring a secondary tap or click.
  - Kept the link composer open after staging links in both create and edit modals to allow adding multiple links in succession.
  - Hardened create form submission against unconfirmed link inputs in progress.
  - Fixed mobile dialog layout in `context-modal-frame.tsx`, `context-create-modal.tsx`, `context-edit-modal.tsx`, and `attachment-link-composer.tsx` to eliminate horizontal scrollbar issues on narrow screens by applying proper truncation, responsive padding, and `min-w-0` / `w-full` width constraints.
  - Added unit test suite in `tests/components/attachment-link-composer.test.tsx` and integration test in `tests/components/project-context-panel.test.tsx`.
- Validations:
  - `git diff --check`, `npm run lint`, `npm run rls:check` passed clean.
  - `npm test`: 222 files passed, 1820 tests passed.
  - `npm run test:coverage`: met all threshold targets (statements 93.78%, branch 84.46%, funcs 95.42%, lines 94.08%).
  - `npx next build --webpack`: compiled and generated all 27 static routes cleanly.

# 2026-10-03 - React 19.3 repair PR #551

- Brought the TASK-116 replacement for Dependabot #537 onto current main. Kept React, React DOM, and their type packages aligned at 19.3.0; regenerated the lockfile. The old E2E failure was the meeting-notes geometry assertion fixed in #556. Final CI is pending.

# 2026-10-03 - Dependabot queue cleanup

- Merged Prisma CLI #553 and Playwright #539 after green Quality Gates runs.
- Updated eslint-config-next #556. Fixed two browser-test geometry assertions: the documented meeting-notes editor-shell offset and a 43.99994px button measurement caused by subpixel rounding. Quality Gates passed on commit 6553e89 (run 37082724415); merging newer main for final validation.

# 2026-10-03 - Per-client Nexus Dash credential instructions

- Documented separate Codex, Claude Code/DeepSeek, and Gemini credential files
  in `AGENTS.md` and the agent workflow runbook; Gemini imports the shared
  instructions through `GEMINI.md`.
- The three local credential files are present but empty. Live attribution
  verification remains dependent on creating the named project keys.

# 2026-10-02 - ND-453: Consolidate agent context instructions

- Renamed `agent.md` to `AGENTS.md` as the shared Codex and Claude Code entry
  point, removed duplicated `CLAUDE.md`, and moved detailed task and delivery
  procedures into `docs/runbooks/agent-workflow.md` for on-demand reading.
- Updated the README and project context maps, and removed dated task status
  and pending-gap claims from `project.md`; the Nexus Dash board owns live work.
- Follow-up: made brief pickup and completion comments mandatory in
  `AGENTS.md`; restored detailed workflow rules to the on-demand runbook.
- Documentation-only validation: `git diff --check` and current-reference
  review.

# 2026-09-18 - ND-399: Handoff merge-forward and re-validation

- Merged `origin/main` (ND-396 #528, ND-465 #527) into
  `feature/nd-399-comment-file-attachments`; the only conflict was the ADR
  log, where both sides had added a 2026-09-17 entry — resolved by keeping
  both, ND-399 above ND-396. Merge commit `0994ebe` pushed.
- Re-validated the merged tree: lint, rls:check, release:check (0.73.0 = 0.73.0),
  209 test files / 1710 tests passed (2 skipped), coverage thresholds met
  (93.77% statements, 84.79% branches, 95.42% functions, 94.08% lines),
  production build, and the full Playwright suite 90 passed / 1 skipped /
  0 failed on isolated port 3399, including the ND-465 cancel flows and the
  ND-399 attachment spec. All CI checks green; `mergeStateStatus` CLEAN.
- Second merge-forward the same day: merged `origin/main` (ND-464 #524,
  ND-432 #529). Conflicts were `adr/decisions.md` and `journal.md` — both
  kept-both resolutions, with ND-399 entries first. Merge commit `34fd6fc`.
- Re-validated again on the combined tree: lint, rls:check, release:check
  (0.73.0 = 0.73.0), 209 test files / 1723 tests passed (2 skipped),
  coverage thresholds met (93.78% statements, 84.46% branches, 95.42%
  functions, 94.08% lines), production build, and the full Playwright suite
  91 passed / 1 skipped with the one long-documented local zoom-geometry
  flake in the smoke meeting-notes flow (`inputZoomBottomInset` -4.84px and
  ~3.8px right-edge overshoot signatures; 1 of 3 isolated reruns passed, CI
  is green on main at both merged commits, and the flow renders no links, so
  ND-464's link work cannot reach it). ND-464's titled-link specs and the
  ND-399 attachment spec both pass locally.
- Third merge-forward the same day: merged `origin/main` (ND-131 #531,
  dependabot safe-production-utilities #536 — lucide-react 1.42.0 → 1.46.0,
  tailwind-merge). Conflict was `journal.md` only; merge commit `703acdd`.
- CI on `703acdd` went red once: E2E Smoke failed on the long-documented
  nd-408 pointer-drag flake (`nd-408-kanban-search-filter.spec.ts:285`
  "pointer drag under a label filter keeps hidden tasks in order"), which
  previously failed the same way on PRs #504 and #519 and passed on rerun
  both times. Re-ran the failed job on the identical head: green. Confirmed
  locally with `--repeat-each=3` (3/3 passed) on the merged tree; the only
  changes since the last green E2E run of this PR are the ND-131 auth pages
  and the dependency bumps, none of which touch the kanban drag path.
  `mergeStateStatus` CLEAN afterwards.

# 2026-09-17 - ND-399: Move the comment attachment trigger inside the composer

- Follow-up refinement on the same card, branch, and PR: the paperclip left the
  composer's action row and now lives inside the comment input, appearing only
  while the user is writing in it.
- Placement (owner decision): the paperclip shares the input's top-right corner
  with the existing emoji picker, sitting to its right. The composer keeps its
  compact height because both actions are overlays rather than a row, and the
  editor grows to `pr-20` so text never runs underneath them.
- `components/ui/emoji-field.tsx` now accepts `buttonClassName`, and
  `components/rich-text-editor.tsx` gained an `editorCornerActions` slot
  rendered above the editor; when that slot is used the emoji button moves to
  `right-12`, so the two triggers occupy disjoint boxes with no overlap.
- Visibility is CSS-only and mirrors `EmojiFieldShell`'s existing
  `group-focus-within/emoji` reveal: the composer is `group/composer` and the
  trigger is `opacity-0` + `pointer-events-none` until the input holds focus.
  No React focus state, so no re-render and no blur race with the native file
  dialog. `onMouseDown` on the label prevents default, keeping the caret in the
  editor so the trigger does not flicker out while the OS picker opens.
- Once the composer holds draft or in-flight attachments (owner decision), the
  trigger stays visible without re-focusing, so a second file can be added in
  the same pass.
- The tap target stays 44x44: an invisible 44px box carries the hit area and
  the visible 28px chip inside it matches the emoji field button. ND-144's
  existing `>= 44px` assertion on "Add files to comment" therefore still passes
  unchanged rather than being weakened. The hidden file input stays always
  mounted so both specs keep driving it through `setInputFiles`.
- Coverage: two component tests (corner placement plus focus gating, and the
  draft-attachment bypass) compare exact class tokens, because the shared
  Button base classes contain `disabled:pointer-events-none` and a substring
  check would false-positive. The ND-399 e2e spec now asserts the computed
  `opacity` / `pointer-events` in both states, the 44x44 trigger box, and that
  a draft attachment keeps the trigger reachable while the input is blurred.
  It also proves the moved label still opens the picker (a `filechooser` event
  — both specs otherwise drive the input directly and would miss a broken
  label/input pairing) and that the paperclip and the emoji button stay on one
  row with disjoint boxes; the overlap guard was mutation-checked by shifting
  the emoji button back to `right-0`, which fails it as intended.
- Validation on the final tree: `git diff --check`, `npm run lint`,
  `npm run rls:check`, `npm test` (209 files passed / 2 skipped; 1692 tests
  passed / 2 skipped), coverage thresholds met (93.77% statements, 84.79%
  branches, 95.42% functions, 94.08% lines), production build, and the full
  Playwright suite 82 passed / 1 skipped / 0 failed on port 3100.
- CI on `9d4e44f`: Quality Gates green on all four jobs (Quality Core, E2E
  Smoke, Tenant Isolation RLS, Container Image) via a dispatched run. The
  `pull_request` run again did not queue promptly after the push — the same
  delay seen on ND-466 — so a `workflow_dispatch` run provided the immediate
  signal. The Copilot reviewer returned the quota-limit notice seen on PR
  #519 and #525 instead of a review, so a substitute pass was run over the
  new commit: no correctness, authorization, or accessibility findings.
- Environment note: this worktree has no `.env` (gitignored, so never copied by
  `worktree:create`). Vitest fails 17 files at import time with "Missing
  required environment variable: DATABASE_URL" unless the CI job env is
  exported (`DATABASE_URL`, `DIRECT_URL`, `AGENT_TOKEN_SIGNING_SECRET`,
  `RESEND_API_KEY`) — those failures are environmental, not regressions.
- Known gap, deliberately not widened here: the file input is `display: none`,
  so the picker is pointer-only. That is unchanged from before this commit and
  is flagged as an optional follow-up.

# 2026-09-17 - ND-399: Enable image and file attachments in task comments

- Claimed live Nexus Dash card ND-399 (`cmtkjmdbr000904leef5mheq5`) and built
  it in the dedicated `../nexus_dash_task399` worktree on
  `feature/nd-399-comment-file-attachments` from `origin/main` at 8f7faf1
  (v0.73.0), with an isolated Postgres container on port 55399 and the
  Playwright suite on port 3399.
- ND-144 shipped the image half of the card (comment screenshots bound to
  comments through the nullable `TaskAttachment.commentId`). ND-399
  generalizes the same pipeline to every supported attachment type (PDF,
  images, text, Markdown, CSV, JSON) without a schema change.
- `lib/services/project-task-comment-service.ts`: binding now accepts any
  caller-uploaded, unbound `kind = "file"` attachment whose MIME type passes
  `isAllowedAttachmentMimeType`; link attachments stay task-level only and
  the ten-attachment cap moved to the shared `MAX_TASK_COMMENT_ATTACHMENTS`
  in `lib/task-comment.ts`. The `task-comment-attachment-invalid` and
  `too-many-comment-attachments` error contracts are unchanged.
- `lib/task-attachment.ts` gained `isImageAttachment(kind, mimeType)` as the
  single image/file split used by the modal, the board state, and the
  agent-facing API docs (`lib/agent-onboarding.ts`).
- Client: the comment composer file input accepts the full MIME allowlist and
  multiple files, mirrors the unsupported-type and cap copy, and shows draft
  rows with name, size, and a 44px remove target; posted comments render
  images through the renamed `ImageAttachmentGrid` (was
  `ScreenshotAttachmentGrid`) and everything else through the new shared
  `AttachmentFileList`, which the task detail panel and its edit rows now
  reuse instead of three inline copies of the row markup. Pending uploads
  carry `mimeType` so the draft can split images from files before the
  server responds.
- Coverage: API route tests (bind a PDF, reject unsupported MIME types,
  reject link attachments, reject a foreign/unbound id, reject more than
  ten), a new `attachment-file-list` component suite, the renamed
  `image-attachment-grid` suite, a modal composer regression test over a
  mixed image + PDF draft, an `isImageAttachment` unit test, and a new
  end-to-end spec (`nd-399-comment-file-attachments`) that rejects a zip with
  the visible copy, uploads a text report, posts it, asserts the posted size
  label and a working authorized download, and re-checks after reload. The
  ND-144 spec and the smoke spec follow the new "Add files to comment" /
  "Preview image ..." / "Remove file ..." accessible names.
- Validation on the final tree: `git diff --check`, `npm run lint`,
  `npm run rls:check`, `npm run release:check` (head = base = 0.73.0),
  `npm test` (209 files passed / 2 skipped; 1690 tests passed / 2 skipped),
  coverage thresholds met (93.77% statements, 84.79% branches, 95.42%
  functions, 94.08% lines), production build, and the full Playwright suite
  82 passed / 1 skipped / 0 failed on isolated port 3399.
- No Prisma schema, migration, or RLS change: comment file attachments ride
  the nullable `commentId` column shipped in ND-144, so the PostgreSQL RLS
  isolation matrix was not required; `npm run rls:check` ran clean.
- ADR entry added (`adr/decisions.md`) recording the binding rule, the
  link-attachment exclusion, and the shared rendering components. No version
  metadata touched (release-boundary model, ND-457).

# 2026-09-18 - ND-131 review round: terminal status responses redirect to sign in

- Reviewer inline comment on PR #531 (watcher line 84): every non-2xx response
  was retried forever, so a dead session (401) would keep polling every four
  seconds while the live region still promised an automatic redirect. Asked to
  treat terminal responses (401, likely 404) separately -- redirecting back to
  sign in with the normalized return path or stopping -- while keeping retries
  for transient failures.
- `verification-status-watcher.tsx` now treats 401 (session expired, revoked,
  or signed out in another tab) and 404 (the session user no longer exists) as
  terminal: it stops scheduling further polls, switches the live region to
  "Your session ended. Redirecting to sign in...", and navigates to
  `/?form=signin&returnTo=<encoded returnToPath>` -- the same dead-session
  target the page already redirects to server-side. Network errors, 5xx
  responses, and retryable failures keep the previous retry behavior.
- Tests: the jsdom suite gained three cases (401 redirects to sign-in and
  stops polling; 404 does the same with an encoded return path; 500 keeps
  polling with the watching text), and the ND-131 e2e spec gained a third test
  that deletes the session row while the page waits and expects the sign-in
  redirect with the preserved return path.
- Also merge-forwarded `origin/main` (ND-464, ND-465, ND-396 -- three commits,
  no version metadata and no migrations) per the stale-branch merge rule.
- Validation on the merged tree: `git diff --check`, `npm run lint`,
  `npm run rls:check`, `npm run release:check` (base = head = 0.73.0),
  `npm test` (210 files passed / 2 skipped; 1723 tests passed / 2 skipped),
  coverage thresholds met, production build, and the full Playwright suite
  94 passed / 1 skipped / 0 failed against the rebuilt isolated server.

# 2026-12-30 - TB42a sign-up rejection coverage

- Converted six sign-up rejection tests to table-driven cases. Each keeps its
  original name, inputs, exact error result and check that hashing never runs.

# 2026-09-17 - ND-131: Trim verify-email and reset-password status copy and auto-redirect on verification

- Claimed live Nexus Dash card ND-131 (`cmth7efe9002804juwxx3enjc`) and
  built it in the dedicated `../nexus_dash_task131` worktree on
  `feature/nd-131-verify-reset-status-pages` from `origin/main` at 8f7faf1
  (v0.73.0), with an isolated Postgres container on port 55131 (5432 was
  held by a sibling worktree's container).
- Audit result: the verify-email page restated the same instruction in the
  header copy and the "Next step" card, and the reset-password page carried
  the flow copy three times (page subhead, card title, requirements
  description). AC 1 is met by removing the "Next step" CardHeader and the
  reset-password subhead/CardHeader; the password requirements moved under
  the input as persistent helper text wired with `aria-describedby`, and
  the invalid/expired-link error strings dropped their trailing advice
  because the surrounding panel already offers "Request a new reset link to
  continue."
- Auto-redirect (AC 2) is a new client watcher,
  `app/verify-email/verification-status-watcher.tsx`: it polls the new
  session-scoped endpoint `GET /api/auth/verify-email/status` (4s while
  visible, 15s while hidden, immediate poll on focus/visibilitychange via
  setTimeout scheduling and AbortController cleanup, mirroring
  `notification-live-updates.tsx`). On `isVerified: true` it redirects with
  `window.location.assign(returnToPath)` so the destination renders from a
  fresh server-side session check. The route uses
  `getSessionUserIdFromRequest` instead of `requireAuthenticatedApiUser`:
  the guard denies unverified users in production, which is exactly the
  audience that must poll it. The status line renders in a `role="status"`
  live region reserved from SSR (`min-h-5`) so there is no layout shift,
  and its text appears only after mount so no-JS clients never see a false
  auto-redirect promise.
- AC 3 (manual fallback): the "I verified, continue" and "Resend
  verification email" forms remain server-action forms and now report
  pending state through `AuthSubmitButton`; "Back to home" is unchanged.
  The watcher is an enhancement layered on top, not a replacement.
- Coverage: route suite (5 cases: 401 without session, no-store payload,
  verified payload, service-failure status mapping, 500 + `logServerError`),
  jsdom watcher suite (5 cases: poll then redirect, keep polling while
  unverified, keep polling after a fetch failure, immediate poll on window
  focus, stop after unmount), and two e2e cases in
  `tests/e2e/nd-131-verify-email-auto-redirect.spec.ts` with the
  local-build guard (trimmed copy + fallback controls visible; watcher
  promises continuation, a direct `prisma.user.update` flips verification,
  and the page reaches `/projects` with no clicks).
  `tests/e2e/helpers/auth-helpers.ts` now shares one `signInAsUser` and also
  exports `signInAsUnverifiedUser`.
- A first component-test run failed because prior tests never unmounted
  their roots, so leaked `focus` listeners all fired during the
  focus-refresh case; every test now unmounts explicitly, matching the
  `project-live-refresh.test.tsx` convention.
- Validation on the final tree: `git diff --check`, `npm run lint`,
  `npm run rls:check`, `npm run release:check` (head = base = 0.73.0),
  `npm test` (210 files passed / 2 skipped; 1689 tests passed / 2 skipped),
  coverage thresholds met (93.77% statements, 84.71% branches, 95.39%
  functions, 94.07% lines over the configured fixed include set), and the
  production build. Full Playwright suite 83 passed / 1 skipped / 0 failed
  on isolated port 3421 against the branch build (the skip is
  `preview-auth-isolation.spec.ts`, which only runs against the preview
  alias).

# 2026-09-17 - ND-432: Autosave architecture and conflict contract

- Claimed live Nexus Dash card ND-432 (`cmtr9bfcp000i04ifqsfajd1s`), moved it
  from Backlog to In Progress, and created the dedicated
  `../nexus_dash_task432` worktree on
  `feature/nd-432-autosave-architecture` from `origin/main` at 8f7faf1.
- Audited the current task, meeting-note, comment, context-card, roadmap,
  calendar, epic, and project authoring flows. Long-form state is currently
  ephemeral; task/context/roadmap updates are last-write-wins; meeting-note
  updates replace the full participant/todo aggregate; and no mutation route
  currently implements an edit revision or HTTP precondition.
- Accepted a two-layer contract in `adr/task-432-autosave-contract.md`:
  browser-local recovery drafts provide reload/navigation/offline protection
  without database traffic, while network live save is limited to existing
  NexusDash records with atomic content revisions, partial patches, and 412
  precondition/conflict handling. Create, comment publication,
  destructive/workflow commands, and Google Calendar writes remain explicit.
- The ADR records the complete surface matrix, 300 ms local and 2-second
  network debounce (30-second maximum wait), single-flight coalescing,
  30-day/user-scoped draft retention, reset rules, rich-text conflict policy,
  explicit-save behavior, and the ND-428/ND-429 latency/load gate for enabling
  live save. This task changes documentation only; implementation remains in
  ND-433 and ND-434.
- Linked ND-432 to ND-428, ND-429, ND-433, and ND-434 on the live board so the
  audit, remediation, design, and two rollout stages are represented as actual
  Related Tasks rather than duplicated dependency prose.
- Validation: `git diff --check`, Prettier for the new ADR, full repository
  lint, and `npm run release:check` passed. Opened ready-for-review PR #529;
  branch-name, Quality Core, and PostgreSQL tenant-isolation checks passed.
  Native Copilot returned its initial outcome without reviewing because the
  requesting account had reached its quota.
- Treated the follow-up Codex review submitted through the repository owner's
  account as the required automated review. Addressed all three P1 threads:
  inaccessible/deleted drafts now remain copyable until discard/expiry; the
  shared agent route has an explicit additive v1 to negotiated-v2 precondition
  rollout with 428/412 behavior and a v1 sunset gate; and autosave requests now
  carry a service-validated mutation intent with bounded remote invalidation
  plus quiet-window activity/notification coalescing. Merged current
  `origin/main` at 06d15e5 and preserved the ND-396 decision entry while
  resolving the `adr/decisions.md` conflict.

# 2026-09-16 - ND-377: Limit the floating todo panel to the signed-in user

- Claimed live Nexus Dash card ND-377 (`cmtj9k4qv000704k0vl0ugezw`) and
  built it in the dedicated `../nexus_dash_task377` worktree on
  `feature/nd-377-current-user-todos` from `origin/main` at b3abd42
  (v0.73.0), with an isolated Postgres container on port 55477.
- `lib/meeting-todo.ts` gained `isMeetingTodoAssignedToUser` as the single
  definition of "assigned to me": the assignee must be a human actor whose id
  matches the current project user and whose membership status is active. An
  empty user id never matches, so an unresolved session shows no personal
  todos instead of falling back to everyone's work.
- `MeetingTodoQuickDialog` now takes a required `currentActorUserId` and
  filters both the open and completed lists through that predicate, so the
  trigger badge, the overdue count, the header counters, and the rows all
  derive from the signed-in user's todos. The existing empty-state contract
  is unchanged: when the filter leaves nothing, the component renders no
  trigger and no panel. `project-meeting-notes-panel.tsx` passes the current
  user id through.
- `ProjectMeetingTodos` (the full Todos page) now reuses the shared helper
  for its "Assigned to me" view and counts instead of duplicating the inline
  check. Per-meeting overdue badges in the notes panel intentionally stay
  project-wide: they describe the meeting, not the viewer.
- Coverage: assignment-matching unit suite (active human match, another
  user, inactive/revoked/expired membership, agent/participant/unassigned,
  empty user id), quick-dialog tests over a mixed-assignment fixture (own
  open and completed todos shown; another human's, the participant's, the
  unassigned, and another user's completed todos hidden; no trigger when the
  user has nothing), and two e2e updates. The todos spec gained a
  per-project floating-panel test (owner project lists only the assigned
  todo, viewer project stays hidden until the viewer is assigned, panel
  appears after reload) plus a shared assignment helper; the smoke spec now
  assigns its overdue action to the signed-in user so the panel still lists
  it.
- Validation on the final tree: `git diff --check`, `npm run lint`,
  `npm run rls:check`, `npm run release:check` (head = base = 0.73.0),
  `npm test` (207 files passed / 2 skipped; 1676 tests passed / 2 skipped),
  coverage thresholds met (93.77% statements, 84.71% branches, 95.39%
  functions, 94.07% lines), production build, the PostgreSQL RLS isolation
  matrix, and the full Playwright suite 79 passed / 1 skipped / 0 failed on
  isolated port 3377 with `CI=1`.
- First e2e sweep caught a real bug in the new test: it set the
  provenance-side `assignedAt` without `assignedBy*`, violating
  `ProjectMeetingNoteAction_assignment_provenance_check`; the assignment
  helper now always writes the full provenance block. The same sweep also
  hit the long-standing local zoom-geometry flake in
  `smoke-project-task-calendar.spec.ts` ("meeting notes preparation, output,
  and search flow") at the documented `inputZoomBottomInset` -4.86px and
  1.35px overshoot signatures; the rerun passed 79/79, and the spec's
  meeting-preparation assertions are untouched by this branch.
# 2026-09-16 - ND-465: Fix the non-working Cancel button in Kanban task flows

- Claimed live Nexus Dash card ND-465 (`cmu1fbkhh000804jqgj2ay13w`, GitHub
  issue #523 attached) and moved it to In Progress before coding. Work used
  the dedicated worktree `../nexus_dash_task465` on
  `fix/nd-465-kanban-cancel-button` from `origin/main` at b3abd42.
- Root cause had three parts: (1) the task detail footer always rendered
  "Save changes" and "Cancel", and in view mode Cancel called
  `onToggleEditMode(false)`, which is inert there -- a dead button; (2) in
  edit mode Cancel only left edit mode and dropped the user back into the
  view modal instead of returning to the board; (3) nothing restored focus
  because the modal opens from card clicks rather than a Radix
  `DialogTrigger`, so Radix had no trigger to return focus to.
- Fixes: the footer now branches by mode -- edit mode renders "Save
  changes" plus "Cancel" and both Cancel paths call `onClose`, which
  discards the edit session; view mode renders a single "Close" button. The
  board stores the originating card in a ref and hands focus back as the
  modal closes; the ref holds the element, not the task id, because an
  optimistic card swaps to the persisted id while it stays mounted, and the
  focus call is deferred with `requestAnimationFrame` because the closing
  Radix dialog keeps the rest of the page inert for the remainder of its
  commit.
- Tests: new `tests/e2e/nd-465-kanban-task-cancel.spec.ts` covers create
  Cancel (dialog closes, draft discarded, focus back on the New task
  trigger), edit Cancel (no persistence after reload, focus back on the
  card), keyboard activation in create and edit flows, the view-mode Close
  control, and mobile `hasTouch` sheet taps in both flows.
  `smoke-project-task-calendar.spec.ts` now asserts Cancel closes the task
  UI in its attachment flow (the old assertion encoded the inert-button
  behavior). That smoke edit is two lines inside a CRLF blob; the added
  lines use LF, matching the file's existing mixed-ending regions, which
  keeps `git diff --check` clean.
- Environment: local Postgres for the worktree on port 55465 (`docker
  compose` project `nexus_dash_task465`), migrations applied locally. The
  e2e run needs CI parity: `NODE_ENV=test` (otherwise the local server is
  treated as live production and the password-recovery spec attempts real
  Resend delivery on the placeholder key) and empty Google OAuth variables
  shadowing the workspace `.env` (which enables OAuth without
  `GOOGLE_TOKEN_ENCRYPTION_KEY`, rejected by the build outside tests).
- Validation: `git diff --check`, `npm run lint`, `npm run rls:check`;
  `npm test` (207 files / 1669 tests pass, 2 skipped); coverage thresholds
  met (93.77% statements / 84.71% branches); production build passes; full
  Playwright suite on the owned server 83 passed / 1 skipped / 0 failures,
  with the ND-465 spec green in the full run and again on a rerun after a
  formatting-only tidy (5 passed). The first worktree run surfaced one
  environment-only failure (password-recovery attempting real Resend
  delivery because the server was treated as live production); rerunning
  with `NODE_ENV=test`, matching the CI e2e job, cleared it.
- PR #527 opened ready for review at commit d90c772.
- Follow-up (stakeholder feedback on the open PR): the view-mode "Close"
  control is now a full-bleed bar -- the footer drops its padding when not
  editing (`p-0`) and the Close button renders `w-full rounded-none`, with
  the dialog's `overflow-hidden` rounding clipping the bar's corners; edit
  mode keeps the padded footer with Save changes + Cancel, and the error
  banner keeps its own margins under the padding-free footer. Visual
  evidence (temporary Playwright spec, removed before commit): desktop
  1440x900 and mobile 390x844 geometry both show the Close bar inset by
  exactly the dialog's 1px border on each measurable edge; edit-mode
  footer padding stays 24px. Re-validated after the tweak: lint, RLS
  inventory, `npm test` (207 files / 1669 tests), coverage thresholds
  (93.77% statements / 84.71% branches), production build, and the full
  Playwright suite (83 passed / 1 skipped / 0 failures).
- Merge-forward: `origin/main` (ND-466 task modal controls to the
  top-right, ND-377 floating todo panel) merged into the branch after the
  PR showed a conflict; only `journal.md` conflicted (both branches
  prepended entries), resolved by keeping both. The modal and smoke specs
  auto-merged; the merged tree is re-validated locally before pushing. The
  ND-466 controls spec's desktop flow expected the pre-ND-465 Cancel
  semantics (Cancel dropped back to the view modal, then the header X
  closed it); with Cancel now closing the task UI outright, that flow was
  updated to dismiss from edit mode via the header close control, which is
  what the test actually intends to cover.
- Follow-up (stakeholder feedback on the open PR): the dismissal affordances
  paint an inverted surface instead of the ghost hover fill at mobile widths
  only -- dark in the light theme, light in the dark theme. Two shared cva
  variants carry the treatment so the three affordances cannot drift apart:
  `mobile-inverted` (`max-sm:bg-foreground max-sm:text-background`) for the
  full-bleed view-mode Close bar, and `mobile-inverted-outline` (foreground
  border plus foreground label, filling inverted on hover) for the edit-mode
  Cancel and the create-task dialog's Cancel. Both keep `ghost` as their
  base, so above `sm` they fall back to the pre-follow-up desktop look --
  the bottom sheet reads as a native action row, while the same fill across
  a desktop dialog footer read as too heavy in review. Cancel is
  deliberately the outline rather than a second solid fill so "Save
  changes" / "Create task" stays the only solid button in the row; the
  ND-466 header X controls stay ghost. The first pass applied the inversion
  at every width and was corrected to the `max-sm` scope on feedback; the
  full-bleed Close bar itself is unchanged and stays on desktop. No version
  or changelog metadata, per ND-457's product-branch policy.
- Re-validated after the inversion: `git diff --check`, `npm run lint`,
  `npm run rls:check`, coverage thresholds met (93.77% statements / 84.71%
  branches), production build, the ND-465 spec (7 passed) plus the ND-466
  controls spec (2 passed) and the full `smoke-project-task-calendar.spec.ts`
  (6 passed) on the owned server at PORT=3465. `npm test` reports one
  failure, `tests/components/project-context-panel.test.tsx` "closes the
  preview menu on Escape before closing the card"; it reproduces unchanged
  on `origin/main` at 829b043 in a clean worktree with the same environment
  (9 of that file's 10 tests pass there), so it is pre-existing breakage
  from ND-448 and unrelated to this branch. The coverage run above therefore
  parked that one spec file to read the threshold table (green), then put it
  back untouched.
- The inversion coverage (added to `tests/e2e/nd-465-kanban-task-cancel.spec.ts`)
  asserts settled computed colors rather than class strings: it derives WCAG
  relative luminance from `getComputedStyle` and polls until the
  `transition-colors` animation lands, since sampling right after a theme
  toggle or hover otherwise captures a mid-transition value. Two cases split
  by breakpoint: "dismissals stay ghost on desktop across themes" (1440x900
  -- transparent idle fill, no border, accent hover fill that is never the
  inverted surface, full-bleed Close geometry, and the filled primary action
  still the only solid button) and "dismissals invert with the theme on
  mobile" (390x844 -- filled Close bar and outlined Cancels, idle and hover,
  in both themes). Visual evidence was captured with a temporary Playwright
  screenshot spec (removed before commit) at both widths: desktop view and
  edit mode back to the ghost footer, mobile keeping the inverted bar and
  outlined Cancels with the sheet's stacked footer.
- The spec file was written with CRLF endings in the first pass, which
  `git diff --check` flagged on every added line; it is new on this branch,
  so it was normalized to LF and the check is clean.

# 2026-09-14 - ND-446: Remove the border around the Kanban search and filter bar

- Implemented in the dedicated `../nexus_dash_task446` worktree on
  `feature/nd-446-remove-kanban-filter-bar-border` from `origin/main` at
  414effa (v0.73.0). The filter bar no longer applies
  `PROJECT_SECTION_CHROME_CLASS` (border, rounded card background, shadow)
  and renders as a bare toolbar row that keeps its responsive padding
  (`px-3 py-3 sm:px-4 sm:py-3.5`); the board header and columns are
  unchanged, and `PROJECT_SECTION_CHROME_CLASS` remains in use by
  `kanban-board-header.tsx`.
- Regression test added in `tests/components/kanban-filter-bar.test.tsx`:
  the section renders without border / `rounded-2xl` / `shadow-` /
  `bg-card` classes and keeps its padding.
- Visual evidence (temporary Playwright spec, removed before commit):
  computed styles at 1280px and 390px show 0px border/radius, no shadow,
  transparent background (before: 1px solid / 16px radius / shadow /
  translucent card background); before/after screenshots show no layout
  shift.
- Pre-merge validation: `git diff --check`, `npm run lint`,
  `npm run rls:check`, `npm test` (207 files / 1657 tests pass, 2 skipped),
  coverage thresholds met (94.07% lines / 84.71% branches), production
  build, full Playwright suite 74 passed / 1 skipped on an isolated port
  with `CI=1`.
- Handoff merge-forward: `origin/main` advanced past this branch (ND-457
  #518 moved product versioning to release boundaries; ND-447 #521 removed
  context-card stewardship and dropped the `Resource.steward*` columns via
  migration `20260914120000_nd447_remove_context_card_stewardship`). The
  stale branch still queried those columns, which made the task untestable
  against the migrated staging database; merging current main restores
  schema parity. Resolution takes main's side for `CHANGELOG.md`,
  `package.json`, and `package-lock.json` (no version metadata on product
  branches per the release-boundary model; the earlier 0.73.0 -> 0.74.0
  bump and `v0.74.0` changelog section were removed) and keeps every
  journal entry. `npm run release:check` passes with head = base = 0.73.0.
- Merged-tree re-validation (ND-447's migration applied to the local
  database first): `npm run lint`, `npm run rls:check`, `npm test` (206
  files / 1652 tests pass, 2 skipped), coverage thresholds met (93.77%
  statements / 84.71% branches), production build, and the PostgreSQL RLS
  matrix all pass. The full Playwright suite reruns reached 73 passed /
  1 skipped with one failure in the known local flake
  `smoke-project-task-calendar.spec.ts` ("meeting notes preparation,
  output, and search flow"), which failed in two different modes across
  reruns (geometry overshoot 1.3-2.4px at :441; `net::ERR_ABORTED` on
  `page.reload()` at :351) and passed isolated on the same build. The spec
  and its components are untouched by this branch. A stale `.next` dev
  cache referencing the deleted stewardship route and a stale generated
  Prisma client were environment-only issues, fixed with `rm -rf .next`
  and `npx prisma generate`.
- Second merge-forward (same day, before handoff): `origin/main` advanced
  to 4f9a463 (ND-144 #517 comment screenshot attachments, migration
  `20260913120000_task371_comment_screenshot_attachments`; ND-456 #522
  meeting-todo panel). The only conflict was `journal.md` (both sides
  prepended entries), resolved by keeping both. The new migration was
  applied locally, the Prisma client regenerated, and the validation set
  rerun on the final merged tree: `npm run lint`, `npm run rls:check`,
  `npm test` (207 files / 1664 tests pass, 2 skipped), coverage thresholds
  met (93.77% statements / 84.71% branches), production build,
  `npm run release:check`, and the full Playwright suite (77 tests: 76
  passed, 1 environment-gated skip, 0 failures) all pass.

# 2026-09-14 - ND-456: Meeting todo panel anchoring, drag reach, inline assignee

- Claimed live Nexus Dash card ND-456 (`cmtywry0d000a04l0q6x11y0x`, GitHub
  issue #506 attached) and moved it from Backlog to In Progress before
  coding. Work used the dedicated worktree `../nexus_dash_task456` on
  `fix/nd-456-meeting-todo-panel`.
- Merge-forward: ND-447 (stewardship removal, migration
  `20260914120000_nd447_remove_context_card_stewardship`) and ND-457
  (release-boundary versioning) landed on `main` while this branch was in
  review; the branch was brought up to date with `main` (8fa91b4, via a
  merge commit — the `non_fast_forward` ruleset blocks force-pushes) so it
  carries the ND-447 migration and does not drift against a migrated
  database.
  The earlier per-PR version bump (0.73.1 + changelog section) predates
  ND-457 and was reverted, leaving version metadata untouched on this fix
  branch per the new `release:check` contract.
- Trigger anchoring: the floating "Todos" button measured surrounding
  project content to place itself and could still overlap project
  information. It now rests at the true bottom-right page margin (16px
  inset); verified at 1440x900 with the trigger right gap measuring exactly
  16px.
- Drag reach: the panel clamp was tied to the project-content bounds, so
  the panel could not be dragged clear of project content. The clamp is now
  the viewport edge margin. The panel's layout centering classes apply the
  CSS `translate` property (Tailwind v4) which stacks with the inline drag
  `transform`, leaving a constant offset between the stored position and
  the measured rect — so clamp bounds are computed relative to the current
  position and rect, and stored positions live in that same variable space.
  A corner drag now parks the panel at viewport - 16px on both axes.
- Persistence: the moved position is stored under
  `nexusdash.meeting-todos.panel-position` and restored on reload; the
  restore clamps only after the open animation, when the dialog rect is
  measurable. Verified exact coordinates across a reload.
- Inline assignee: open todo rows render the assignee chip on the same line
  as the todo text and meeting title; todo and meeting titles truncate to
  one line with ellipsis instead of wrapping the row.
- Verification ran against a production build (`next build` + `next start`
  on port 3747) per the Playwright config contract; dev-server runs showed
  hydration and fixed-position geometry artifacts that did not reproduce in
  production.
- Unit clamp coverage was rewritten around the current-position-aware
  signature, and the e2e anchoring test uses poll-based assertions because
  raw `boundingBox()` reads can return transient values during the
  post-hydration re-render.
- A first post-merge e2e run failed broadly with
  `Resource.stewardUserId does not exist` (P2022): `next build` does not
  regenerate the Prisma client, so the clean build had bundled the stale
  client generated before the ND-447 rebase while the local database had
  the ND-447 migration applied. Re-running `npx prisma generate` before
  the rebuild fixed it (CI runs `npm ci` + `npx prisma generate`, so this
  is local-only).
- Validation (merged tree): lint, RLS inventory, release policy (no
  version metadata change on this fix branch), 1,653 unit tests passed
  (2 skipped), coverage thresholds (93.77% statements / 84.71% branches /
  95.39% functions / 94.07% lines), production build, and the full
  Playwright suite against the local production build (76 tests: 75
  passed, 1 environment-gated skip, 0 failures); the meeting-todos spec
  passed 3/3 including the anchoring/drag/reload test.

# 2026-09-14 - ND-447: Remove stewardship from context cards

- Implemented in the dedicated `../nexus_dash_task447` worktree on
  `feature/nd-447-remove-context-card-stewardship` from `origin/main` at
  5c28443 (v0.73.0). Context-card stewardship (ND-184, TASK-342) shipped
  backend-first and never surfaced in the UI; this task removes it end to
  end. Meeting-note stewardship is out of scope and untouched.
- Schema (migration `20260914120000_nd447_remove_context_card_stewardship`):
  drops the four `Resource` steward columns (`stewardUserId`,
  `stewardCredentialId`, `stewardKind`, `stewardDisplayNameSnapshot`) with
  their two indexes, the `Resource_steward_actor_check` constraint, and both
  foreign keys. The migration also redefines
  `app.resolve_project_actor_responsibilities` without the `Resource`
  steward writes (everything else identical, including the retained
  meeting-note and meeting-todo blocks) and drops
  `app.list_project_context_card_actors`, whose only consumer was the
  stewardship-era assignable-actor list; the canonical
  `app.list_project_actors` projection remains. `ContextCardActorKind` and
  all meeting-note steward columns stay.
- API: the `PATCH /api/projects/{projectId}/context-cards/{cardId}/stewardship`
  route is deleted, the collection response no longer returns
  `assignableActors`, and card serialization no longer maps
  `projection.review`.
- Services: `context-card-stewardship-service` is replaced by
  `context-card-projection-service` (creator, last editor, and attachment
  provenance only); `context-card-actor-service` keeps the registry loader
  and mutation resolver; `lib/context-card-actor.ts` shrinks to a type
  re-export over the canonical project-actor contract.
- Offboarding: the responsibility inventory and removal dialog now count
  task assignments, meeting-note stewardships, and open meeting todos only;
  the "Context cards" row is gone.
- UI: the steward chip is removed from the context-card grid and preview
  modal; creator and last-editor chips stay.
- Validation: `npm run lint`, `npm run rls:check` (inventory matches
  committed policy migrations), 1,634 unit tests passed / 2 skipped,
  coverage thresholds met (93.77% statements / 84.71% branches), production
  build passed, and the PostgreSQL RLS matrix passed on an isolated
  container (`POSTGRES_PORT=55440`), including responsibility resolution and
  safe project actor reads. The full Playwright suite passed (74 passed,
  1 environment-gated skip) against a local `next start` on port 30447,
  including the updated ND-179 offboarding flow. Version policy: no version
  move — after merge-forwarding ND-457 (#518) the branch keeps 0.73.0 and
  carries no CHANGELOG section, per the release-boundary model; the temporary
  0.73.0 -> 0.74.0 bump and `v0.74.0` changelog entry from the first handoff
  were removed. The edited migration was also
  applied from scratch on a scratch database, verifying the dropped
  context-card actor projection, the kept `app.list_project_actors` and
  `resolve_project_actor_responsibilities` functions, the removed steward
  columns, and the intact `ContextCardActorKind` enum.
- The local e2e server must export `TRUSTED_ORIGINS=http://127.0.0.1:<port>`
  (or NEXTAUTH_URL) when running in production mode; without it the
  forgot-password action 500s and `password-recovery.spec.ts` fails.
- Known flake (pre-existing, unrelated): `tests/scripts/version-policy.test.ts`
  spawned real git repositories and occasionally crossed the 5s default
  timeout under full coverage runs; ND-457 (#518) rewrote the file with a
  suite-level 30s timeout, so the flake is fixed upstream by the
  merge-forward.
- Handoff merge-forward: `origin/main` advanced to 23b27ea (ND-457, PR #518),
  which moves product versioning to release boundaries. The merge conflicted
  only on `journal.md` (both sessions prepended an entry); `CHANGELOG.md`
  auto-merged with the now-forbidden `v0.74.0` section, removed manually.
  Resolution strips all version metadata from the branch (package.json,
  package-lock.json back to 0.73.0; no changelog section) and keeps both
  journal entries, ND-447 above ND-457. `npm run release:check` passes with
  head = base = 0.73.0.
- Note: `app/api/projects/[projectId]/context-cards/route.ts` is CRLF-ended
  in the repository (since TASK-342); the single `git diff --check` line flag
  on it is that pre-existing EOL convention, and the file is left uniformly
  CRLF rather than mixing endings or rewriting 215 lines out of scope.

# 2026-09-14 - ND-457: Rework product versioning around cohesive production releases

- Implemented in the dedicated `../nexus_dash_task457` worktree on
  `chore/nd-457-cohesive-production-releases` from `origin/main` at 5c28443
  (v0.73.0).
- Workflow change: the product version now moves only at a release boundary.
  Product PRs merge without touching version metadata (CI rejects version
  changes outside release preparation); a cohesive release is prepared by a
  metadata-only `chore/release-vX.Y.Z` PR that selects the version, moves
  package.json + package-lock.json together, and composes the CHANGELOG entry.
  After merge the release is tagged `vX.Y.Z` and the staged deployment built
  from the release merge commit is promoted. The version label stays release
  identity; commit SHA/deployment evidence keeps build identity; the
  user-facing `vX.Y.Z` format is unchanged.
- Tooling: new shared `scripts/version-utils.mjs` (SemVer parse/format/compare
  plus package-file consistency) replaces the duplicated copies in both
  scripts. `scripts/release-version.mjs` reworked: decisions are `minor`,
  `patch`, `major`, or an explicit `x.y.z` (per-PR branch aliases
  feature/fix/refactor/chore are rejected), and it prints the release branch
  and tag names. `scripts/check-version-policy.mjs` reworked:
  release-preparation branches must carry exactly the version named in the
  branch, advance past main, keep a non-empty `## vX.Y.Z` changelog section,
  and stay inside the metadata-only allowlist (package.json,
  package-lock.json, CHANGELOG.md, journal.md, docs/releases/**); every other
  branch must keep the base version. The label-based no-release-impact escape
  hatch is removed; dependabot PRs pass through the no-bump rule.
- Tests: `tests/scripts/version-policy.test.ts` rewritten (15 cases: no-bump
  passes for feature/fix/docs/dependabot, bump rejection on product branches,
  minor and patch release preparation passes, branch-name/version mismatch,
  no version move, main already past the release, missing/empty/mis-headed
  changelog entry, metadata-only violation, package-lock drift) and new
  `tests/scripts/release-version.test.ts` (8 cases: minor resets patch, patch,
  major/1.0.0, explicit version, dry-run, alias rejection, non-forward target,
  package-file drift), sharing `tests/scripts/support/version-test-support.ts`
  fixtures.
- Docs: `docs/runbooks/release-versioning.md` rewritten around the release
  boundary (minor/patch/hold/1.0 decisions, parallel PRs, hotfixes, release
  preparation, metadata-only PRs, CI enforcement, tagging, promotion,
  rollback, evidence, 1.0.0 readiness). README's release-version-metadata
  section and the CHANGELOG header/Unreleased placeholder were updated to the
  same contract; both are normally maintained separately, so the README edit
  is called out in the PR description.
- Representative exercises (2026-09-14, this worktree): `release:version --
  minor --dry-run` prints 0.73.0 -> 0.74.0 with release branch
  `chore/release-v0.74.0` and tag `v0.74.0`; `-- patch --dry-run` prints
  0.73.0 -> 0.73.1 (package files untouched in both). The temp-repo test suite
  exercises the real file moves plus both release types end-to-end, and the
  updated `release:check` passes on this branch (base 0.73.0 = head 0.73.0).
- Validation: `git diff --check` clean; `npm run lint`; `npm run rls:check`;
  `npm test` 208 files / 1673 tests pass (2 skipped); `npm run test:coverage`
  (93.77% statements); `npm run build` (BUILD_ID written). Playwright was not
  rerun locally: no UI, auth, calendar, or upload paths are touched by this
  change (scripts/tests/docs only); CI Quality Gates runs the full E2E Smoke
  suite.

# 2026-09-13 - ND-386: Publish and validate the agent attention API contract

- Implemented in the dedicated `../nexus_dash_task386` worktree on
  `feature/nd-386-attention-api-contract` from `origin/main` at 63c49c4
  (v0.70.0). ND-385 deliberately deferred contract publication to this task;
  this change touches no runtime route code — the published contract now
  covers the already-merged attention endpoints.
- OpenAPI (`lib/agent-onboarding.ts`): new `Attention` tag, two
  `AGENT_API_ENDPOINTS` entries (`attention:read` scope), two path items with
  the full query surface (eventType, artifactType, assignments-only `state`,
  since/until, limit 1-100 default 50, order, cursor with same-order replay
  rule), 11 schemas (`AgentAttentionMentionItem`,
  `AgentAttentionAssignmentItem`, filter envelope, artifact/current-state
  variants with oneOf unions), and named synthetic examples
  (`commentMention`; `taskAssignment`, `meetingTodoAssignment`). Two
  `AGENT_LIMITATIONS` rows document the self-scoped read and cursor replay
  behavior. `limit` bounds in the docs are asserted equal to the runtime
  constants.
- Hosted guide (`components/agent-onboarding/agent-onboarding-guide.tsx`):
  new full-width "Attention discovery" card backed by the new exported
  `buildAgentAttentionExample()` — incremental polling (since + ascending
  order + cursor replayed with the issuing order), dedup by stable item id,
  following `artifact.taskId`/comment/meeting-note references, re-checking
  `currentState` before acting, and revocation handling (401 retries the
  exchange once; a failed exchange means revoked/expired/rotated — stop and
  ask the owner).
- Least privilege (`lib/agent-access.ts` + owner panel): new
  `attention-read` preset granting exactly `attention:read`, so a poll-only
  agent needs no board read or write scope. The panel preset grid becomes
  2x2 to fit the fourth preset; the scope checkbox for `attention:read`
  already existed from ND-385.
- Contract tests: new `tests/api/agent-attention-contract.route.test.ts`
  runs the real routes with the real service response mappers (only the two
  list functions are mocked) and validates responses with a hand-rolled
  JSON-schema subset validator against the built document — runtime 200
  envelopes (mentions, assignments incl. null `occurredAt`/null actor),
  documented 400/403 error bodies, both published examples against their
  schemas, and example hygiene (no `nda_` keys, emails, bearer tokens,
  JWT-shaped strings, or URLs; placeholder project id; stable id prefixes).
  Additional assertions in `tests/lib/agent-onboarding.test.ts`,
  `tests/lib/agent-access.test.ts`,
  `tests/components/agent-onboarding-guide.test.ts`, and
  `tests/api/agent-openapi.route.test.ts`.
- Validation (local env via the `scripts/local-validation.mjs` shape, local
  Postgres on 5432): `git diff --check` clean; `npm run lint`;
  `npm run rls:check`; `npm test` 202 files / 1585 tests pass (2 skipped);
  `npm run test:coverage`; `npm run build` (BUILD_ID written); release
  advanced 0.70.0 -> 0.71.0 (`## v0.71.0 - 2026-09-13` CHANGELOG entry,
  `release:check` passes). Live smoke against the production build on an
  owned server (port 3427, PID verified): `/api/health/ready` 200,
  `/docs/agent/v1` renders the Attention discovery section, and the served
  `openapi.json` contains both paths with the documented parameters,
  examples, and `attention:read` in the token scope enum.
- Playwright: full `npm run test:e2e` suite run locally against the
  production build (own verified server on an isolated port, `CI=1` plus
  `PLAYWRIGHT_BASE_URL` so no foreign server can be reused) — 68 passed,
  1 skipped, including the nd-382/nd-384 specs that drive the agent-access
  panel. One env-only failure on the first pass (`password-recovery` finds
  no reset token without `OUTBOUND_EMAIL_DELIVERY_MODE=disabled` on a local
  production server with the placeholder Resend key) disappeared with the
  documented flag; the full rerun is the recorded result. CI's E2E Smoke
  job runs the same full suite and passed on this PR (run 34757354473,
  head 102e08f).
- Opened PR <https://github.com/dorianagaesse/nexus_dash/pull/516>
  (commits 8e9d5a4 contract, fc55ad1 guide + preset, 239b05c release,
  a6dd74c journal); card stays In Progress for the reviewer.
- Review round (Codex findings + merge-forward): GitHub reported the PR
  CONFLICTING/DIRTY after main advanced to v0.72.1 (ND-398 #514, ND-156
  #515). The merge forward (17ac3c9) conflicted only in the CHANGELOG,
  journal, and both package files; the OpenAPI implementation and tests
  auto-merged. The release entry was re-sectioned to `## v0.73.0 -
  2026-09-13` above v0.72.1 and both package files bumped to 0.73.0;
  `release:check` passes (0.73.0 over 0.72.1).
- Addressed the Codex finding that the attention docs advertised source
  lookups (task, task comments, meeting notes) that an `attention:read`-only
  credential cannot perform — all three source routes require `task:read`,
  so the advertised preset workflow answered 403 (c6d8bfa). The example
  step 5, the guide's Attention discovery item 3, and both attention
  endpoint note lists now state the `task:read` requirement explicitly
  (work from the item summary when the credential is attention-only); the
  "Attention read only" preset deliberately stays `attention:read`-only.
  Focused tests extend the example and guide assertions to the new copy and
  assert both attention endpoint notes carry the scope requirement.
- Review-round validation on the merged tree: `git diff --check` clean,
  lint, `rls:check`, Vitest 207 files / 1656 tests passed (2 skipped),
  coverage unchanged (93.77 / 84.71 / 95.39 / 94.07), production build
  (BUILD_ID written, Prisma client regenerated for the merged schema), and
  the full Playwright suite — 74 passed, 1 skipped
  (preview-auth-isolation skips locally) — against an owned verified server
  (port 3471, listener PID checked against this worktree, RLS-context and
  outbound-email flags set); the merged-in nd-156/nd-398/nd-458 specs all
  pass.

# 2026-09-13 - ND-398: Rich-text authoring and rendering in task comments

- Implemented in the dedicated `../nexus_dash_task398` worktree on
  `feature/nd-398-rich-text-task-comments` from `origin/main` at 9b42fde
  (ND-383 #504), fast-forwarded to a2e5e6c (@radix-ui/react-dialog 1.1.23 and
  @prisma/adapter-pg 7.10.0 bumps). Task comments now use the shared rich-text
  model: the task-modal comment composer is the `RichTextEditor` (headings,
  emphasis, lists, code/token blocks, human + agent `@` mention picker), and
  stored comments render through `RichTextContent` with the same chip model as
  mentions elsewhere.
- Comments go through the same server-side coerce pipeline as task
  descriptions (sanitize-html + canonical block normalization); mention
  parsing and the ND-383 agent-token validation project storage to plain text
  first. Fixed a latent server-runtime bug the tests exposed:
  `wrapRootLevelTextNodes` was DOM-based and silently no-oped in Node (no
  `document`), so bare text typed above or below blocks was stored unwrapped
  for comments, meeting notes, and context cards. Rewrote it as a string
  scanner and added `tests/lib/rich-text-server.test.ts` (node environment) as
  the regression guard.
- Spec adaptations: the ND-383 mention spec and the smoke comment flow now
  assert the editor chip model (`data-editor-mention` / `data-mention-raw`)
  instead of raw token text; the new `tests/e2e/nd-398-rich-text-comments.spec.ts`
  covers the composer round-trip into stored HTML plus legacy/unsafe comment
  rendering.
- Validation: lint, `rls:check`, Vitest 199 files / 1496 tests (1494 passed, 2
  skipped), coverage (93.76 / 84.71 / 95.39 / 94.06), production build, and the
  full Playwright suite against the build on port 3210 — 62 passed, 1 skipped,
  2 environment-level failures investigated and cleared: `authenticated-app-shell.spec.ts:89`
  fails 3/3 on an unmodified main baseline worktree (a2e5e6c) as well, a
  pre-existing race where the `?taskId=` deep link opens the Radix task modal
  during hydration and its `hideOthers` aria-hides the shell, so the aside-nav
  `getByRole` assertion only matches in the window before the modal opens (CI's
  cold runners pass it; warm local runs lose the race), and the smoke roadmap
  drag (:596) failed under full-suite load and passed on isolated retry (same
  drag-geometry flake as previously journaled).
- Local environment notes: plain `npm run build` fails locally during
  page-data collection because Next forces NODE_ENV=production and
  `lib/env.server.ts` requires DATABASE_URL ≠ DIRECT_URL for remote hosts —
  build with `NODE_ENV=test`; Vitest and Playwright runs need `NODE_ENV=test`
  plus a `node --env-file=.env` wrapper locally.
- Copilot review round (six moderate findings). Applied inline: task search now
  projects stored comment HTML through `richTextToPlainText` before matching
  (`project-task-search-service.ts`), and human mention parsing now runs on
  `maskAgentMentionTokens(contentText)` so username-like credential labels
  inside `@{...}` chips cannot produce false human mentions. Body-suppressed
  findings addressed: `coerceRichTextHtml` decodes serialized editor entities
  in the tagless branch before escaping (round-trip fixpoint; fixes stored
  `&amp;` literals and `&`-label agent-token 400s), the composer restored the
  4,000-character cap via a shared `lib/task-comment.ts` constant (counter from
  3,800, submit disabled over the cap), the mention tooltip/active element now
  clears before the unresolved-mention early return, and the modal-prune
  finding's stated `richTextToPlainText` double-escape mechanism was verified
  inaccurate — the shared coercion fix resolves the actual end-to-end failure
  (empirically traced, documented on the PR).
- Review-round tests: entity round-trips in `tests/lib/rich-text.test.ts`,
  `R&D bot` POST route case in `tests/api/task-comments.route.test.ts`,
  ampersand composer round-trip in `tests/e2e/nd-398-rich-text-comments.spec.ts`,
  mask coverage in `tests/lib/mention.test.ts`, search-projection assertion,
  length-cap case in `tests/components/task-detail-modal-comments.test.tsx`,
  tooltip-clear case in `tests/components/rich-text-content.test.ts`.
- Review-round validation: lint, `rls:check`, Vitest 1507 passed / 2 skipped,
  coverage unchanged (93.76 / 84.71 / 95.39 / 94.06), `NODE_ENV=test` build;
  e2e re-run of the nd-398/nd-383/nd-381/nd-397/smoke specs — 13 passed, 1
  pre-existing roadmap drag-geometry flake (:596) passing on isolated retry.
- CI round: PR #514's E2E Smoke job failed on b129833 with a Playwright
  strict-mode violation — `#task-comment-body-<id>` resolved to 2 elements
  (attempt 1 at `nd-398-rich-text-comments.spec.ts:53`, attempt 2 at `:142`).
  Root cause is a pre-existing optimistic-comment race (introduced with the
  optimistic flow in d0aebe2 / #314, surfaced by this PR's added submission
  coverage): submitting a comment appends an optimistic placeholder and bumps
  `commentCount`/`updatedAt`, which re-runs the comment-load effect; when the
  racing refetch resolves after the server commit but before the POST response
  is applied, `mergeFetchedTaskComments` inserts the stored comment X while the
  placeholder is still present, and the old post-submit update
  (`map`-replace of the optimistic id) then left `[X, X]` → two DOM nodes with
  the same id. Diagnosed with a temporary instrumented probe (fetch wrapper +
  MutationObserver, since deleted) that reproduced the timeline locally in
  2/2 runs, then proved deterministically by a route-delay variant forcing the
  merge-before-response interleaving (server copy in the DOM at t=5083 ms,
  POST response delivered at t=6705 ms; old code renders two nodes, fixed code
  one).
- Fix: new pure helper `mergeSubmittedTaskComment`
  (`components/kanban-board-comments.ts`) makes the post-submit state update
  idempotent — it removes the optimistic placeholder and any already-merged
  copy of the submitted comment, then appends it once; wired into
  `handleSubmitTaskComment`. Unit regression tests
  (`tests/components/kanban-board-comments.test.ts`, 5 cases incl.
  `[optimistic, X] → [X]`).
- CI-round validation: lint, `rls:check`, full Vitest 1512 passed / 2 skipped
  (coverage unchanged 93.76 / 84.71 / 95.39 / 94.06), `NODE_ENV=test` build;
  e2e on the rebuilt server — nd-398 3/3, nd-383 1/1, 45 rapid-submission
  probe iterations with zero duplicate ids. The same CI runs also failed
  the smoke meeting-notes geometry assertion
  (`smoke-project-task-calendar.spec.ts:448`, `inputZoomBottomInset` −8.4 px)
  — reproduced locally 1/5 isolated repeats with the identical value; the
  documented pre-existing layout-timing flake (same assertion/value flaked on
  ND-458 the same day), unrelated to this diff. Post-merge CI run 34751563495
  on 6244f2e is green across all gates (Quality Core, Tenant Isolation, E2E
  Smoke — smoke passed this time —, Container Image); PR #514 is CLEAN.
- Merge-forward of ND-380 (#513): ND-380 shipped v0.68.0 first (this branch
  had claimed the same next version), so the CHANGELOG/journal conflicts were
  resolved by keeping both entries and this branch re-bumped to v0.69.0 with
  its own changelog section; `release:check` passes (0.69.0 over 0.68.0). The
  stale conflicting state had also silently blocked the `pull_request`
  workflow from running on the fix commit until the merge-forward was pushed.
- Reviewer feedback round: the composer's `min-h-[96px]` read as taller than
  the previous one-line comment input, so it was reverted to `min-h-11`
  (44 px, matching the retired `h-11` textarea) — the contenteditable still
  grows with content. Revalidated: lint, focused Vitest (11 passed),
  `NODE_ENV=test` build, and nd-398/nd-383 e2e 4/4 on a verified local server;
  a temporary geometry probe measured 44 px at rest growing to 98 px over four
  lines (probe deleted after the run).
- Second merge-forward (ND-459 #512): ND-459 also shipped v0.69.0 (claimed the
  same next version again), so this branch re-bumped to v0.70.0 with a fresh
  CHANGELOG section above ND-459's; `release:check` passes (0.70.0 over
  0.69.0). Merge-round validation: lint, `rls:check`, Vitest 200 files /
  1527 tests passed (2 skipped; coverage unchanged 93.76 / 84.71 / 95.39 /
  94.06), `NODE_ENV=test` build, and nd-398/nd-383/nd-459 e2e 8/8 on a
  verified local server; CI run 34753580248 on 9f7fe85 green across all
  gates (Quality Core, Tenant Isolation, E2E Smoke, Container Image) and
  PR #514 is CLEAN.
- Third merge-forward (ND-385 #510, ND-458 #511): main shipped ND-385's
  v0.70.0 (claimed concurrently with this branch's v0.70.0) and ND-458's
  v0.71.0 on top, so this branch re-bumped again to v0.72.0, re-sectioning
  its CHANGELOG entry above v0.71.0; `release:check` passes (0.72.0 over
  0.71.0). Merge-round validation: regenerated the Prisma client for main's
  schema changes (ND-458 `archivedAt`, ND-385 attention scope) and confirmed
  `migrate status` reports the shared DB already current; lint, `rls:check`,
  Vitest 205 files / 1641 tests passed (2 skipped; coverage unchanged
  93.76 / 84.71 / 95.39 / 94.06), `NODE_ENV=test` build, and
  nd-398/nd-383/nd-459/nd-458 e2e 10/10 on a verified local server; CI run
  34779319961 on 023b493 green across all gates and PR #514 is CLEAN.

# 2026-09-13 - ND-458: Auto-archive completed epics with manual archive/restore

- Implemented in the dedicated `../nexus_dash_task458` worktree on
  `feature/nd-458-auto-archive-epics`, created from `origin/main` at 9b42fde
  (v0.67.0, ND-383 #504); release target v0.71.0 (see the release
  reconciliation notes below). `origin/main` gained two
  orthogonal dependabot bumps (adapter-pg 7.10.0, radix dialog 1.1.23) during
  the work; neither touches ND-458 lines, so no merge-forward was needed.
- `Epic.archivedAt` (nullable timestamp) with migration
  `20260913120000_nd458_epic_archive`. The task-side grace constants moved to
  `lib/archive-policy.ts` (`ARCHIVE_AFTER_DAYS = 7`) so tasks and epics share
  one policy; `lib/services/project-service.ts` now imports them.
- Completed epics auto-archive after the same 7-day grace, via the same
  request-time sweep pattern as stale Done tasks: `listProjectEpics` runs
  `archiveStaleCompletedEpics` first and hides archived epics unless
  `includeArchived` is requested. Completion mirrors `deriveEpicStatus`
  (an empty epic is never completed): a task counts as completed when Done or
  archived, and the epic's completion moment is the latest linked-task
  `completedAt ?? archivedAt ?? updatedAt`. The sweep is idempotent
  (`archivedAt IS NULL` guard) and scoped through the actor principal where
  clause; an epic that regained an open task reverts to Ready/In progress and
  is not swept.
- Manual archive/restore: `archiveProjectEpic` / `unarchiveProjectEpic`
  services (editor+ requirement, project activity events, 404 on cross-tenant)
  behind thin `POST` / `DELETE /api/projects/{projectId}/epics/{epicId}/archive`
  routes. A shared `serializeProjectEpicResponse` helper now feeds every epic
  transport payload (routes + server section), adding `archivedAt` to the
  contract.
- Epic panel: active vs archived split with a "Show archived (N)" / "Hide
  archived" toggle, an "Archived" badge, Archive/Restore icon buttons gated to
  editors, and a "No active epics." empty state; archived epics keep their
  details/edit/delete affordances. Linking a new open task to an archived epic
  (or reopening a linked task) does not silently unarchive it — status and
  progress stay correct because archived epics still derive from live tasks.
- Agent OpenAPI parity: `includeArchived` query parameter on the epic list,
  Archive/Restore endpoints documented (`task:write`), and `archivedAt` on the
  `ProjectEpicRecord` schema via a new `ProjectEpicArchiveResponse`.
- Tests: epic service sweep/archive/restore/role/scope cases, route transport
  cases, panel component cases (toggle, archive, restore, viewer gating),
  agent contract additions, and the ND-458 Playwright journey (auto-archive
  visible-once-revealed, manual archive/restore round trip, archived epic
  unaffected by a new open task, progress stays 2 of 3).
- Validation: lint, `rls:check`, Vitest 196 files / 1496 tests (2 skipped),
  coverage 93.47 / 84.36 / 95.3 / 93.77 (with `--maxWorkers=1`; the
  `version-policy` temp-repo tests flake at the 5s default timeout under
  parallel coverage load), real-PostgreSQL RLS matrix
  (`test:rls:setup` + `test:rls`), production build, and the full Playwright
  suite: 62 passed, 1 skipped, 1 failed — the failure is
  `smoke-project-task-calendar.spec.ts` "meeting notes preparation, output,
  and search flow", a local flake on code this branch does not touch (the
  meeting-note/zoom-overlay files are unchanged from origin/main, the fixture
  project has no epics, and repeated isolated runs flip between pass and fail
  with sub-4px overshoots at different zoom-geometry assertions — measurement
  nondeterminism, not an ND-458 regression; CI on main is green for the same
  spec). The ND-458 journey, TASK-335 compactness, ND-408 drag, and every
  smoke flow pass individually against the same build.
- Follow-up fixes from the full-suite runs: the added fourth icon button
  squeezed the epic card title to one character per line at 375px and failed
  the TASK-335 mobile-compactness guard (collapsed card measured 474px vs the
  360px ceiling); the card header now stacks below `sm` and the Archive toggle
  sits after Edit so the details-Edit adjacency assertion still holds
  (cf779bd). The archive/restore route file had been left untracked since the
  service commit and is now committed (ccd193d).
- Local e2e quirks: the first ND-458 spec run failed against stale code — an
  orphan `next start` process still held port 3000 and Playwright's
  `reuseExistingServer` reused it, serving the pre-change UI (no archive
  controls; the epic sweep absent while the pre-existing task sweep had run);
  check port 3000 is free before local e2e runs. A later full-suite run
  produced five unrelated-looking failures whose root cause was the manually
  started server missing `NEXUSDASH_TEST_RLS_CONTEXT=enabled` — every
  project-activity write 500'd with Postgres 42501 (create epic, task reorder,
  roadmap/meeting/context-card creates). With the flag set (or the
  Playwright-managed server, which injects it), all specs pass.
- Copilot review on PR #511 raised three findings in
  `lib/services/project-epic-service.ts`, addressed in 44d48ad:
  (1) write-time revalidation — `updateMany` cannot filter on relations
  (Prisma rejects `tasks: { some: ... }` there), so after the
  timestamp-guarded conditional update the sweep now re-reads the epics it
  just archived and rolls back any whose linked tasks no longer resolve to a
  stale completion; the extra read only runs when rows were actually
  archived; (2) the request-time sweep is now explicitly gated on
  `hasRequiredRole(role, "editor")` after the viewer-level list check — epic
  RLS only lets owners/editors write, so a viewer's sweep was a silent
  0-row no-op, and the access requirement now lives in code rather than
  depending on policy row filtering; (3) the duplicated-read finding was
  answered with the cost profile (minimal-column candidate read, one
  in-memory staleness predicate shared with the rollback, extra reads only
  on actual archive) rather than merging the sweep into the response read,
  since merging would mean emulating the write and its rollback in the
  response snapshot. Three new unit tests (rollback after a reopening slips
  in, revalidation-read skipped when nothing archived, viewer skips the
  sweep); epic service suite 14/14.
- Review-round validation (NODE_ENV=test, CI-parity env): lint clean,
  `rls:check`, Vitest 196 files / 1499 tests (2 skipped), coverage
  93.47 / 84.36 / 95.3 / 93.77, production build — all green. E2E is
  unaffected by this round (server service + unit tests only); CI re-runs
  the full suite on the pushed commit.
- Copilot review round 2 on 5801f2c raised one visible and two suppressed
  findings. (1) Restoring a stale auto-archived epic was undone by the next
  sweep — a real loop, because the restore only cleared `archivedAt` and the
  completion moment was still older than the grace period. Fixed with a
  durable restore exemption: new nullable `Epic.autoArchiveExemptAt` column
  (migration `20260913140000_nd458_epic_auto_archive_exemption`); restore
  writes `archivedAt: null, autoArchiveExemptAt: now`, and the sweep's stale
  predicate additionally requires the completion moment to be newer than the
  exemption (`completedAt <= autoArchiveExemptAt` is skipped). The exemption
  expires naturally when the epic completes again (a newer completion moment),
  survives restarts, and is honored by the round-1 rollback revalidation
  because both paths share the predicate. (2) The task detail epic picker
  showed "No epic" for a task linked to an archived epic (display-only — the
  save path already preserved the link). The board section now loads epics
  with `includeArchived` and splits them; the task modal merges the selected
  task's linked archived epic into its picker options marked `Archived · ...`
  (EpicSelect + quick epic submenu), while the create dialog and kanban filter
  bar stay active-only. (3) The CHANGELOG bullet implied "Show archived"
  reveals archived epics everywhere; reworded to scope the toggle to the epic
  panel and note that a task's detail view keeps showing its archived link.
- Round-2 tests: epic service suite 16/16 (two new: exempt epic skipped when
  the completion is not newer than the exemption; restored epic swept once a
  newer completion passes it), section component test for the active/archived
  split, and the ND-458 e2e journey gained the archived-link assertion in the
  quick epic picker plus a second test — restore an auto-archived epic,
  reload, and verify it stays active with `archivedAt: null` and a set
  exemption in the database.
- Round-2 validation (NODE_ENV=test, CI-parity env): lint clean, `rls:check`,
  Vitest 196 files / 1502 tests (2 skipped), coverage 93.47 / 84.36 / 95.3 /
  93.77, production build, real-PostgreSQL RLS matrix (`test:rls:setup` +
  `test:rls`) — all green. Full Playwright suite (port 3417, `CI=1`): 63
  passed, 1 skipped (preview-auth-isolation, expected locally), 1 failed —
  the known local flake in `smoke-project-task-calendar.spec.ts` "meeting
  notes preparation, output, and search" (a -8.4px input-zoom geometry
  overshoot at the same assertion family as round 1; passes isolated on the
  same build). Both ND-458 journeys pass, including the new
  restore-stays-active test.
- Local e2e trap this round: `PORT=3210` collided with a concurrent
  session's `next start` from the sibling `nexus_dash_task398` worktree that
  was already listening on that port; Playwright's `reuseExistingServer`
  silently reused it and the suite ran against the wrong build/server (7
  passed / 57 failed), with the piped `tail` masking the real exit code.
  Fix: verify the chosen port is free (netstat) and set `CI=1` so Playwright
  fails rather than reusing an unknown server.
- Round 3 (user-directed UX uniformization): the epic panel's "Show
  archived (N)" / "Hide archived" toggle is replaced by the Meeting Notes
  pattern — a search bar plus an `Active (N)` / `Archived (N)` view switch.
  The epic list filters client-side over name and description, empty states
  are per view ("No active epics yet." / "No archived epics." / "No matching
  epics."), the header pill reads "N active", and switching views dismisses
  an in-progress inline edit (the meeting-notes panel's analog of clearing
  its selected note).
- The search input and segmented control were extracted from the
  meeting-notes panel into shared `components/ui/list-search-input.tsx`
  (`ListSearchInput`) and `components/ui/segmented-control.tsx`
  (`SegmentedControl<T>`: `role="group"` + `aria-pressed` toggle buttons,
  one grid column per option), and the meeting-notes panel now consumes
  both with equivalent DOM semantics — its existing e2e label queries
  ("Search meeting notes", "Clear meeting notes search", tab labels) pass
  unchanged. Six new unit tests cover the primitives (typing, clear
  visibility, accessible names, selection state).
- Epic-panel tests reworked to the tab flows plus new coverage: search
  filtering (description-only match, no-match copy, clear button) and the
  view switch cancelling an in-progress edit. The ND-458 e2e journey now
  drives the view switch instead of the toggle, gained a search-narrowing
  assertion, and scopes its clicks through `getByLabel("Epic list view")`
  because the epic and meeting-note switches can render identical labels
  (strict-mode collision found on the first run). The first full run also
  caught one genuine spec bug: the restore test asserted the epic's Archive
  button while still on the archived view, where a just-restored epic is no
  longer rendered; it now switches to the active view first. Two local
  flakes in that run (app-shell sidebar `Overview` link missing during
  hydration; the known smoke zoom-geometry overshoot) both pass isolated on
  the same build, and the full-suite re-run was clean.
- Round-3 validation (port 3421, `CI=1`): lint, `rls:check`, Vitest 198
  files / 1510 tests (2 skipped), coverage unchanged at 93.47 / 84.36 /
  95.3 / 93.77, production build, and the full Playwright suite 64 passed /
  1 skipped (preview-auth-isolation, expected locally). No schema change
  this round, so the RLS matrix was not re-run (still green from round 2).
- Release reconciliation: `origin/main` reached v0.68.0 first (ND-380, #513),
  so the merge forward resolves the shared v0.68.0 changelog heading by
  keeping ND-380's entry and moving ND-458 to v0.69.0 with its own section
  (same pattern as ND-178 over ND-408's v0.54.0). Because ND-380 changed
  shared rich-text/mention files, the full validation re-ran on the merged
  tree (port 3423): lint, `rls:check`, Vitest 199 files / 1515 tests
  (2 skipped), coverage unchanged at 93.47 / 84.36 / 95.3 / 93.77,
  production build, the real-Postgres RLS matrix, and the full Playwright
  suite 66 passed / 1 skipped on the first run — both ND-458 and both ND-380
  journeys included.
- Second release reconciliation: `origin/main` then shipped ND-459 (v0.69.0)
  and ND-385 (v0.70.0) before this branch merged, so the next merge forward
  keeps both of those changelog sections and moves ND-458 to v0.71.0 (the
  changelog and journal merges were the only conflicts; ND-459's epic-panel
  changes auto-merged with the archived-epic work). The merged tree re-runs
  the full validation again because ND-459 touches the epic panel and its
  service/serializer, which ND-458 also changed. Merged-tree validation (port
  3423): lint, `rls:check`, Vitest 203 files / 1607 tests (2 skipped),
  coverage unchanged at 93.47 / 84.36 / 95.3 / 93.77, production build
  (after `prisma generate` picked up ND-385's `attention_read` enum), the
  RLS matrix (covers ND-385's scope-grant migration), and the full Playwright
  suite 70 passed / 1 skipped on the first run. One conflict outside the
  usual files: the agent-onboarding OpenAPI test gained assertion blocks from
  both sides and now keeps both.

# 2026-09-13 - ND-385: Agent attention API for mentions and assignments

- Implemented in the dedicated `../nexus_dash_task385` worktree on
  `feature/nd-385-agent-attention-api` from `origin/main` at 9b42fde
  (v0.67.0). Adds `GET /api/projects/{projectId}/agent-attention/mentions`
  and `.../assignments` so an authenticated credential can read its own
  mention events (ND-383 rows) and current assignments (ND-384 columns)
  across tasks and meeting todos.
- New least-privilege scope `attention:read` (DB enum value
  `attention_read`; migration 20260913120000 adds the enum value only — no
  new tables or RLS surface). The credential identity comes from the bearer
  token alone: the endpoints accept no credential parameter and always filter
  by the authenticated credential, and per-request credential re-validation
  keeps revoked/expired credentials at 401.
- Contract: items carry event type, project, artifact, summary, actor,
  occurrence time, current state, and stable dedup keys (`mention:<id>` /
  `assignment:task:<id>` / `assignment:meeting_todo:<id>`). Filters:
  eventType, artifactType, state, since/until; deterministic newest-first
  ordering with opaque base64url cursors embedding the sort direction.
  Mentions page in SQL; assignments apply per-source keyset predicates with
  an ordered overfetch bounded to `limit + 1` per source and merge the two
  bounded pages in memory under the same sort/cursor semantics, with both
  `orderBy` clauses pinning null placement (first in asc, last in desc).
  Pre-provenance rows report null `occurredAt` and sort as oldest.
- Mentions cursor stores the raw row id for the SQL tie-break while items
  expose the prefixed key — kept deliberately separate so same-timestamp
  paging stays correct.
- Tests: `tests/lib/agent-attention.test.ts` (codec, filter parsing, sort and
  cursor predicates), `tests/lib/project-agent-attention-service.test.ts`
  (authorization, tenant scoping, filter casts, pagination, actor
  resolution, legacy rows, failure wrapping), and
  `tests/api/project-agent-attention.route.test.ts` (human 403, auth
  passthrough, invalid filter/cursor 400s, response envelope, credential
  query params ignored).
- Release advanced 0.67.0 -> 0.68.0 (`release:version -- feature`) with the
  `## v0.68.0 - 2026-09-13` CHANGELOG entry; ADR entry recorded in
  `adr/decisions.md`.
- Scope boundary: ND-386 owns contract publication (OpenAPI,
  `AGENT_API_ENDPOINTS`, hosted guide, presets), so this change leaves
  `lib/agent-onboarding.ts` untouched; the new scope auto-surfaces as an
  "Attention Read" checkbox through `AGENT_SCOPE_DEFINITIONS`.
- Opened PR <https://github.com/dorianagaesse/nexus_dash/pull/510>
  (commits dbcf928 scope, 3dc6318 API, c030454 tests, f91c05d release);
  card stays In Progress for the reviewer. E2E not run: no UI, auth,
  calendar, or upload flow is touched, and the credential-scope checkbox
  renders through the existing definitions loop.
- PR review triage (Copilot, all three findings applied): (1) the service
  test fixtures are typed as `AgentProjectAccessContext` / the item actor
  type so strict typechecking stays clean; (2) mention actor provenance now
  infers the agent kind from the credential id OR the preserved label
  snapshot (same rule as `mapTaskAuthorRecord`), so a deleted credential's
  mentions keep a `historical-agent-*` actor instead of collapsing into the
  owner; (3) assignment paging now prunes each source in SQL with keyset
  predicates (raw-id tie-break, nulls pinned) plus `take: limit + 1`, and
  the in-memory pass only merges/slices — no unbounded per-credential
  materialization. Also rejects mention cursors carrying a null timestamp
  as invalid (that endpoint never mints one; ignoring it silently re-served
  page 1). New tests cover the deleted-credential actor, the asc
  legacy-row continuation, predicate/overfetch forwarding, and the
  null-timestamp cursor guard.
- Re-validation after the review fixes: lint, `rls:check`, full vitest
  (1559 passed; one Windows-load flake in `tests/scripts/version-policy.test.ts`
  that passes in isolation), coverage 93.47/84.36/95.3/93.77, build,
  `release:check`, `git diff --check` — all green. RLS DB matrix not re-run:
  no schema, migration, or tenant-ownership change. The new Prisma
  `orderBy` nulls policy and per-source cursor predicates were additionally
  executed against the real local PostgreSQL through a throwaway probe
  (deleted afterwards) to confirm the generated SQL runs clean.
- Merged `origin/main` forward to 1dedc59 before handoff (ND-459 #512
  v0.69.0, ND-380 #513 v0.68.0, dependabot #481/#482); conflicts in
  `package.json`, `package-lock.json`, `CHANGELOG.md`, `journal.md`. Main had
  consumed both v0.68.0 and v0.69.0 while this branch had bumped to v0.68.0,
  so the version collision resolved by rebumping to v0.70.0: lockfile
  regenerated from main's (only the version fields differ), CHANGELOG section
  re-headered v0.70.0 and ordered above v0.69.0.
- Post-merge re-validation with the quality-gates env block inline (local
  Postgres URLs + placeholder secrets — worktrees carry no `.env`, and a bare
  `npm test` fails 16 Prisma-importing suites at collection on a missing
  `DATABASE_URL`): `git diff --check` clean; lint; `rls:check`;
  `release:check` 0.69.0 -> 0.70.0; Vitest 201 files passed / 2 skipped
  (1,575 tests passed / 2 skipped); coverage 93.47/84.36/95.3/93.77;
  production build.

# 2026-09-13 - ND-459: Epic linked tasks show ND- references and open the task on click

- Implemented in the dedicated `../nexus_dash_task459` worktree on
  `feature/nd-459-epic-linked-task-refs` from `origin/main` at 9b42fde
  (v0.67.0), merged forward to a2e5e6c (dependabot #481 radix-dialog and
  #482 prisma-adapter bumps) before handoff; release target v0.68.0.
- Epic linked-task chips now render the shared `formatTaskReference` ND- ID
  beside the title and status, and each chip is a `next/link` to the canonical
  task deep link (`/projects/{projectId}/tasks/{taskId}`), which the project
  route redirects into `?taskId=` so the board opens the task detail exactly
  like its own deep links — archived tasks included via the board's
  fetch-by-id fallback. Chips stay keyboard reachable with the shared
  focus-ring treatment and keep the two-line clamp / compact mobile layout.
- The epic linked-task projection (`epicTaskSelect`, `mapEpicTaskSummary`,
  `EpicTaskSummary`) now carries `referenceNumber`, and the agent API contract
  gained an `EpicLinkedTaskSummary` schema for `ProjectEpicRecord.linkedTasks`
  with the new `referenceNumber` field (raw number; render as `ND-<n>`).
- Validation (post-merge): `git diff --check` clean; `npm run lint`;
  `npm run rls:check`; `npm run release:check` (0.67.0 -> 0.68.0);
  Vitest 196 files passed / 2 skipped, 1,481 tests passed / 2 skipped;
  coverage 93.47 / 84.36 / 95.3 / 93.77; production build; and the full
  Playwright suite against the production build on a verified
  task459-owned server (`PLAYWRIGHT_BASE_URL`, port 3214): 66 passed,
  1 skipped, 0 failed — including the four new
  `nd-459-epic-linked-task-deep-link.spec.ts` journeys (reference + click
  deep link, archived task, keyboard Enter, 375px mobile) plus the
  meeting-notes and roadmap smoke flows.
- Environment note: concurrent agent sessions on this machine share the
  local database and cluster on the same 32xx ports. Playwright's
  `reuseExistingServer` silently latched onto a sibling worktree's
  `next start` (a task398 ND-398 rich-text build listening on 3210 from
  02:48), so this task's post-merge Playwright runs "failed" against the
  wrong app — epic chips rendered from the sibling's stale markup and the
  comment box was ND-398's rich-text editor. Re-running against a locally
  verified server via `PLAYWRIGHT_BASE_URL` was fully green. Earlier intermittent
  single-test failures today (meeting-notes zoom geometry,
  accessible-overlays focus) are consistent with the same shared-port
  server reuse and did not reproduce under the verified run.
- Copilot's initial review (2026-09-13) raised one note in the review body
  (no inline comment was generated, so there is no thread to resolve):
  assert the new `EpicLinkedTaskSummary` contract in
  `tests/lib/agent-onboarding.test.ts` so a later edit cannot drop
  `referenceNumber` or restore the old `RelatedTaskSummary` ref silently.
  Addressed in a follow-up commit: the test now pins
  `ProjectEpicRecord.linkedTasks.items.$ref`, the schema's `required`
  list, the `referenceNumber` type/minimum, and the `status` enum.
  Follow-up validation: `git diff --check` clean, lint, rls:check,
  1,482 tests passing / 2 skipped, coverage 93.47 / 84.36 / 95.3 / 93.77,
  production build, release:check 0.67.0 -> 0.68.0.
- User feedback while reviewing the PR (2026-09-13): chip clicks performed a
  real route navigation (`/tasks/{taskId}` -> redirect -> full-dashboard
  server render), so opening a linked task felt like a reload and took
  ~7-9s. Reworked to open on the board's own client state instead: the chip
  dispatches the new `nexusdash:task-open-request` client event
  (`lib/task-open-client.ts`, same handled/markHandled convention as the
  project-activity events); `KanbanBoard` subscribes and reuses a shared
  `openTaskById` path (in-memory lookup, fetch-by-id fallback for archived
  or unloaded tasks); the chip then updates the shareable deep-link URL with
  `history.replaceState` without any navigation. The `href` stays as the
  fallback for modified clicks (new tab) and no-JS visits, and `prefetch`
  is disabled since plain clicks no longer use it. Unit coverage: new
  `task-open-client` contract tests plus three chip-activation tests
  (handled / fallback / modified click); the ND-459 keyboard and click e2e
  journeys now also prove no document reload via a window marker.
- Merged forward to 09dc717 (ND-380 #513, rich text in context card
  descriptions). #513 had independently bumped `origin/main` to v0.68.0,
  colliding with this branch's own v0.68.0 bump, so `release:check` started
  failing (base 0.68.0 = head 0.68.0). Resolved by rebumping this branch to
  v0.69.0 (package.json, package-lock.json, CHANGELOG section heading;
  release target is now v0.69.0).
- Post-merge validation (canonical local env: local Postgres on 5432,
  placeholder secrets, shell `NODE_ENV` unset). Two env gotchas cost a rerun
  and are worth remembering: the main checkout's shared `.env` exports
  `NODE_ENV=development`, which Vitest keeps (it only defaults to `test` when
  unset) and which flips the RLS-context path on, mass-failing the
  mocked-Prisma tests; and that `.env`'s equal remote Supabase URLs
  (DATABASE_URL === DIRECT_URL) fail the production-only
  pooler/direct split validation during `next build`. With the canonical env:
  `git diff --check` clean; lint; rls:check; Vitest 198 files passed /
  2 skipped, 1,493 tests passed / 2 skipped; coverage
  93.47 / 84.36 / 95.3 / 93.77; production build; `release:check`
  0.68.0 -> 0.69.0; full Playwright suite against the freshly built app on a
  verified task459-owned server (`PLAYWRIGHT_BASE_URL`, port 3219, landing
  page asserted to serve v0.69.0): 68 passed, 1 skipped, 0 failed — including
  the four ND-459 journeys and ND-380's two merged in from #513.

# 2026-09-13 - ND-380: Rich text and mentions in context card descriptions

- Implemented in the dedicated `../nexus_dash_task380` worktree on
  `feature/nd-380-card-description-rich-text` from `origin/main` at 9b42fde.
- Context card descriptions now get the task-description `@` mention flow.
  `ProjectContextPanel` passes the project id into the create/edit modals
  (`RichTextEditor` autocomplete; agent rows keep the disabled treatment)
  and the server collaborator list into the card grid and preview dialog
  (`RichTextContent` mention chips + avatar hover cards); the dashboard page
  passes its already-loaded `listProjectCollaborators` result into the
  section (same pattern as the Kanban section), so no extra collaborator
  query is added per render.
- Legacy plain-text descriptions stay readable and upgrade to HTML only on
  re-save; stored `@username#discriminator` tokens round-trip unchanged.
- Investigation note: the apparent e2e "mention option" flake was
  Playwright `reuseExistingServer` silently reusing other worktrees'
  `next start` servers on shared ports (stale v0.67.0 builds without card
  mentions). The app code was healthy — exploratory probes and a candidate
  layout-effect change in `rich-text-editor.tsx` / `mention-autocomplete.tsx`
  were reverted; the diff is props wiring + tests only. A permanent guard
  now starts the ND-380 spec by asserting the served landing page shows
  this worktree's `package.json` version (skipped for `PLAYWRIGHT_BASE_URL`).
- Validation: lint, `rls:check`, Vitest 197 files / 1483 tests (2 skipped),
  coverage (93.47 / 84.36 / 95.3 / 93.77), production build, ND-380 spec
  20/20 (2 tests × 10 repeats on a verified-free port), full Playwright suite
  64 passed / 1 skipped, `release:check` (0.68.0 over 0.67.0),
  `git diff --check` clean.
- Copilot review: one finding (redundant collaborator query added by the
  context section) — fixed by threading the page-level list into
  `ProjectContextPanelSection`; the meeting-notes section's own
  pre-existing query is untouched. Re-validated after the fix.

# 2026-09-12 - Agent workflow rules: In Progress on pickup, reviewer-owned Done, concise cards and comments

- User-directed workflow change, documented in `agent.md` (full rules) and `CLAUDE.md` (summary): agents move a card to In Progress when they start its task and never move cards to Done — Done is set by the reviewer/PR merger. Completion comments are optional and only for relevant handoff information (decisions, validation evidence, blockers): plain English, short, one topic. Task descriptions must stay concise — plain English covering the intent plus testable acceptance criteria, with no restated context, exhaustive scope inventories, or file-by-file walkthroughs.
- Trigger: user feedback that agent-authored cards are unreadable and that Done-lane ownership at handoff was ambiguous. Board follow-up the same day: ND-446..ND-448 rewritten to the short form; ND-449 created for per-project agent capability settings (first capability: a Done-move toggle, UI + backend).
- `tasks/current.md` retired (user-directed): the active card is the single source of truth for the task brief. The file had grown into a ~1,600-line append-only brief archive that drifted from current rules — this PR's Copilot review flagged its stale "In Progress and then Done on delivery" line. Live references updated in `agent.md`, `CLAUDE.md`, `project.md`, and `README.md`; historical references in journal entries, ADRs, and archived briefs left as records.

# 2026-09-12 - ND-384: Persist agent assignment as actor identity with audit history

- Implemented in the dedicated `../nexus_dash_nd384_wt` worktree on
  `feature/nd-384-agent-assignment-persistence` from `origin/main` at 70ecd08,
  merged forward to 5773235 (ND-179 #498): task assignee actor columns
  (kind/credential/snapshot plus assigned-by provenance), meeting-todo
  assignedBy/assignedAt columns, append-only `TaskAssigneeChange` and
  `ProjectMeetingNoteActionAssigneeChange` tables with ENABLE/FORCE RLS,
  inventory entries, and isolation-matrix scenarios.
- Services and transport accept `assignee: { kind, id } | null` on task
  create/update and meeting-todo assignment; new assignees validate against
  the live actor registry, revoked assignees keep their snapshot and the
  needs-reassignment treatment, and search matches agent labels. Agent
  OpenAPI + hosted guide updated; ND-382 picker agent rows now submit.
- Merge-forward surfaced an ND-179 integration bug:
  `app.resolve_project_actor_responsibilities` wrote `assigneeUserId` without
  the new actor columns, so human offboarding violated
  `Task_assignee_actor_check`, agent-assigned tasks were invisible to the
  inventory, and offboarding appended no history.
  Re-declared the function in migration 20260912130000 with the same signature
  to maintain the actor columns and resolve agent-assigned tasks, and taught
  the offboarding service to count agent assignments and write the same
  provenance + history rows as interactive flows. Also fixed a merge-artifact
  duplicate fixture id in the RLS matrix and a missing assignee-kind seed in
  the ND-179 Playwright fixture that the new constraint exposed.
- Validation: lint, `rls:check`, Vitest 194 files / 1431 tests, coverage
  (93.47 / 84.36 / 95.3 / 93.77), production build, `release:check`
  (0.66.0 over 0.65.0), the real-PostgreSQL isolation matrix
  (`test:rls:setup` + `test:rls`, now covering agent-kind responsibility
  resolution), and the full Playwright suite against the production build on
  port 3100 (61 passed, 1 skipped).
- Local e2e environment: a transient `.env.production.local` provides the
  local database and a `TRUSTED_ORIGINS` value, and sets
  `OUTBOUND_EMAIL_DELIVERY_MODE=disabled` so production-mode local runs mirror
  CI's test-mode email skip for the password-recovery journey.
- Copilot review on PR #505 raised 13 inline findings; 8 were applied and 3
  were declined with thread rationale (see below). Applied: the multipart task
  transport now rejects `assigneeKind` without `assigneeId` (and vice versa),
  an explicit structured `assignee: null` suppresses the legacy
  `assigneeUserId` shorthand on create, meeting-todo provenance maps stored
  actors registry-first so members without ApiCredential read access see live
  agent status, the kanban save path omits the assignee field when the draft
  actor key is unchanged so a revoked assignee is never re-submitted, the
  agent OpenAPI `assignedBy` copy documents unassignment, and the offboarding
  snapshot queries now hold `FOR UPDATE` row locks. Declined: read→write
  concurrency on interactive saves (write + history are atomic in the
  enclosing RLS transaction and last-write-wins matches every existing editor
  flow), and `Cascade` FKs on the history child tables (a hard parent delete
  intentionally drops its own history; actor FKs `SET NULL` with denormalized
  snapshots, matching TaskComment/ProjectActivityEvent precedent). The review
  fixtures also exposed test-only TypeScript regressions the repo's build gate
  does not typecheck; those fixtures were fixed and verified with
  `npx tsc --noEmit` against the recorded main baseline.
- Review-fix validation: lint, `rls:check`, Vitest 195 files / 1439 tests,
  coverage, production build, the real-PostgreSQL isolation matrix plus a
  runtime-role `FOR UPDATE` privilege probe, and the full Playwright suite
  (61 passed, 1 skipped).

# 2026-12-30 - A04 share comment agent mention parsing

- Both comment routes now use the same request parser. They inspect the first 50 entries before discarding malformed or blank IDs, preserving order and duplicates for service validation.
- Added POST and PATCH coverage with repeated IDs, malformed values and valid selections in positions 50 and 51.

# 2026-09-12 - ND-383: Tagged-agent comment mentions with durable events

- Onboarded from the live ND-383 card and implemented on
  `feature/nd-383-agent-mentions-tagged-events`, created from `origin/main` at
  a80a33a (v0.63.0, ND-382 agent pickers) and merged forward to 7612347
  (v0.65.0, including ND-426 #499 and ND-179 #498); release target v0.66.0,
  later moved to v0.67.0 when ND-384 shipped 0.66.0 first.
- Agent mentions use a braced `@{Credential Label}` token. The comment
  composer's `@` picker (agent rows enabled only there) inserts the token and
  submits `agentMentionSelections`; the server re-derives each label through
  the ND-178 project actor registry, requires the exact token in the content,
  and rejects out-of-project, revoked, expired, or drifted selections with 400
  `task-comment-agent-mention-invalid`. Human mentions and rich-text
  description pickers are unchanged.
- New `TaskCommentAgentMention` table (migration + RLS inventory entry) forces
  RLS with member read, same-actor editor/owner insert/delete, immutable rows,
  and no `ApiCredential` subquery; idempotency is
  `@@unique([commentId, agentCredentialId])` with
  `createMany({ skipDuplicates: true })`, and the replace-style sync never
  retracts null-credential historical rows. Comment deletion cascades events.
- Validation (2026-09-12): lint, `rls:check`, `release:check`, and
  `git diff --check` clean; full Vitest 195 files / 1,448 tests passed
  (2 skipped); coverage above thresholds (93.45% statements / 84% branches /
  95.3% functions / 93.75% lines); production build green; real-PostgreSQL
  least-privilege RLS matrix green including the new mention policies; full
  Playwright suite 60 passed / 1 skipped with the single nd-408 drag failure
  under parallel load passing 6/6 on re-run and the ND-383 tagging/revocation
  journey passing on re-run.
- Branch pushed at 8471d12 and reported on PR #504
  (https://github.com/dorianagaesse/nexus_dash/pull/504), release target
  v0.66.0.
- Copilot review on PR #504 raised four findings, all addressed in the
  review-fix commit: the agent-v1 contract now documents
  `agentMentionSelections` with a contract test; credential labels without an
  encodable `@{Label}` token render as inert picker rows with an explicit
  reason instead of inserting nothing; agent-chip parsing is gated behind a
  comment-surface `renderAgentMentions` option so kanban description previews
  stay literal (matching the disabled description pickers); and the RLS
  insert policy pins `taskId` to the comment's own task, with the new matrix
  case verified against the pre-fix policy (the mismatched insert succeeded
  without the clause, failed with 42501 after it).
- Re-validation after the review fixes (2026-09-12): lint, `rls:check`, and
  `git diff --check` clean; full Vitest 195 files / 1,451 tests passed
  (2 skipped); coverage above thresholds; production build green;
  real-PostgreSQL RLS matrix green; full Playwright suite 60 passed /
  1 skipped / 1 flake (meeting-notes smoke `page.reload` failed with
  `net::ERR_ABORTED` once, passed twice standalone; ND-383 journey green).
  Mid-suite the local Docker Desktop engine crashed (environment resource
  pressure, not code); recovery was relaunching Docker Desktop and the
  postgres container before the re-runs.
- Acceptance feedback (user review of PR #504): agent mentions in comments
  must read like human mentions, not a bespoke `@{Label}` treatment. The
  mention hover-card component now exposes one shared `MentionText` chip and
  tooltip for both kinds — humans resolve a display user, agents build an
  identity with the agent avatar and an `Agent` subtitle — and agent tokens
  render brace-free (`@Release bot`) with the same highlight classes, hover
  tooltip, and keyboard focus as humans. The composer mirror keeps the braced
  token's text metrics via invisible brace spans so the caret stays aligned
  with the textarea value; the stored token is unchanged. Re-validated:
  lint, `rls:check`, full Vitest 195 files / 1,452 tests passed (2 skipped),
  coverage above thresholds, build green, ND-383 journey green (now asserting
  the hover tooltip and mirror metrics); full Playwright suite green.
- Merged forward again to 0d6c9d9 (ND-384 #505), which overlapped in five
  files: the schema now carries ND-384's task actor columns plus the ND-383
  mention relations (prisma-format clean, validated), and the changelog, ADR,
  and journal keep both entries. ND-384 shipped v0.66.0, so the branch bumped
  to v0.67.0 (`release:version -- feature`) and moved its release notes to a
  new `## v0.67.0` section.

# 2026-09-12 - ND-179: Complete offboarding surface reconciliation

- Followed up on acceptance feedback that context-card stewardship still
  appeared stale. The server projection already calculated the steward, but
  the dashboard mapping and context-card UI discarded it, so a refresh could
  not make the new assignment visible.
- Carried the current steward through the context-card projection and displayed
  it in both the grid and preview while preserving creator and last-editor
  history. The existing dashboard refresh now reconciles task assignees,
  context-card stewards, meeting-note stewards, and open meeting-todo assignees.
- Extended component coverage and the 375px offboarding journey to assert all
  four surfaces update without a manual page reload. Focused Vitest and
  Playwright runs pass.

# 2026-09-12 - ND-179: Immediate offboarding UI reconciliation

- Followed up on preview acceptance feedback that responsibility changes only
  became visible after a manual page reload. Member removal and agent revocation
  updated the database but, unlike ownership transfer, did not invoke the
  dashboard's existing server-component refresh path.
- Added the missing automatic refresh after both successful access-removal
  flows. Extended the 375px Playwright journey to close Settings and verify the
  task assignee and meeting-note steward display as unassigned without reload.
- Used UI UX Pro Max to preserve immediate success feedback and avoid a second,
  user-driven recovery action. Lint, production build, diff checks, and the
  focused browser journey pass.

# 2026-09-11 - ND-179: Preview offboarding RLS correction

- Investigated the reported collaborator-removal failure in the Vercel preview.
  Runtime logs identified PostgreSQL `42501` on `ProjectMeetingNote`: ordinary
  update RLS requires the current actor to become the last editor, conflicting
  with ND-179's requirement to preserve the departing collaborator's historical
  editor attribution while changing only active stewardship.
- Added `app.resolve_project_actor_responsibilities`, a narrowly granted
  security-definer function that revalidates the project owner and replacement
  membership before changing only active assignment/stewardship fields. Public
  execution is revoked and the runtime role is covered by the RLS matrix.
- Added production-like actor RLS context to local Playwright server runs and
  expanded the PostgreSQL matrix to cover cross-project denial, reassignment of
  tasks/resources/notes/open actions, and preservation of creator/editor data.
- Validation after the correction: focused unit tests (87 passed), lint,
  `rls:check`, RLS role setup, real least-privilege PostgreSQL matrix,
  production build, and the focused ND-179 Playwright journey passed.

# 2026-09-09 - ND-179: Ownership continuity and collaborator offboarding

- Onboarded from the live ND-179 card, tightened its rationale, scope,
  acceptance criteria, and definition of done, moved it to In Progress, and
  implemented in the dedicated `../nexus_dash_task179` worktree on
  `feature/nd-179-ownership-offboarding` from `origin/main` at 6426c1a.
- Added one owner-authorized service for active task assignments, context-card
  and meeting-note stewardship, and open meeting-todo assignments. Member
  removal and agent revocation recompute and resolve that inventory in their
  RLS transaction; only active fields change, never historical provenance.
- Added ownership transfer backed by a locked, narrowly granted
  security-definer PostgreSQL function. Only a current membership can become
  owner; the former owner atomically remains editor or resolves work and leaves.
- Used UI UX Pro Max for confirmation semantics, focus, announced errors,
  loading feedback, touch targets, responsive containment, and stacking.
  Chromium testing found stacked dialogs could strand Cancel; Settings now
  yields to the handoff dialog and returns on cancel or non-transfer completion.
- Validation: lint, RLS inventory, full unit suite (1,400 passed, 2 skipped),
  coverage (93.45% statements / 84% branches / 95.3% functions / 93.75%
  lines), production build, real least-privilege PostgreSQL matrix, and the
  full Chromium suite (59 passed, 1 preview-only skipped). The ND-179 375px
  journey also confirms no overflow, 44px actions, active-field clearing, and
  historical provenance retention. Coverage used a 15s Vitest timeout because
  Windows/Node 24 git-spawning version-policy fixtures exceeded their fixed 5s
  under instrumentation; all tests and thresholds passed unchanged.

# 2026-09-12 - ND-426 final layout feedback, main reconciliation, and Copilot review

- Restored the pre-ND-426 visual structure for the editable Inputs and Outputs
  areas by removing the temporary outer bordered section frames while keeping
  the zoom controls anchored inside each rich-text field at the bottom right.
  Reserved bottom padding prevents note content from sitting beneath the
  controls; browser assertions verify each pill stays within its editor bounds.
- Addressed Copilot's sole review comment in 4e9da2b: replaced
  locale-sensitive `toLocaleLowerCase()` data-attribute tokens with stable
  `toLowerCase()` values and added focused assertions for `inputs`/`outputs`.
  Replied on PR #499 and resolved the review conversation.
- Merged `origin/main` at d64dbb3 in 2f08cc6. The only conflict was this
  journal; both the ND-426 history and mainline epic-guidance entry were kept.
- Reconciled again after ND-382 landed on `origin/main` at a80a33a, preserving
  both task histories and advancing ND-426 to v0.64.0 over main's v0.63.0.
- Final post-merge validation: `git diff --check`, lint, RLS inventory, and
  release policy clean; Vitest 190 files / 1,398 tests passed (2 files / 2
  tests skipped); coverage 93.45% statements, 84% branches, 95.3% functions,
  and 93.75% lines; production build green; full Playwright 59 passed / 1
  skipped.

# 2026-09-10 - ND-426: zoom controls nested inside the meeting-note sections (layout feedback round)

- User feedback on PR #499's implementation: the zoom pills rendered outside
  the text areas for the preparation-dialog Inputs (above the editor toolbar
  box) and for the note-dialog Outputs (above the editor and above the
  read-only box for viewers), while the note-dialog Inputs pill — inside the
  bordered section header — was well positioned. Expected: buttons top right
  inside the text areas.
- Fixed in bc0236d: the prepare-dialog Inputs editor and the note-dialog
  Outputs editor/read body moved into the same bordered `SectionBlock`
  framing (rounded-xl border, header row with the uppercase title and the
  zoom pill action) that the note-dialog Inputs reference already used. The
  old `htmlFor` label rows were absorbed into the section headers and the
  editors now carry explicit `ariaLabel` names (the contentEditable divs
  were never labelable, so no accessible name was lost). No shared-component
  (RichTextEditor/RichTextContent/zoom control) changes were needed, and the
  e2e zoom assertions are placement-agnostic (group role, editor ids, CSS
  font sizes, viewport containment), so they stayed green unchanged.
- Layout verified with a throwaway Playwright geometry probe before removal:
  bounding boxes confirmed the pill is inside the bordered section frame at
  all three surfaces with the same insets as the reference Inputs block
  (prep Inputs right inset 23px, note Outputs editor 21px, viewer Outputs
  16px vs reference 16px), for owner and viewer sessions.
- Validation on the fixed tree (2026-09-10): lint, `rls:check`,
  `release:check`, and `git diff --check` clean; full Vitest 186 files /
  1,389 tests passed (2 skipped); coverage above thresholds (93.45%
  statements / 84% branches / 95.3% functions / 93.75% lines); production
  build green; focused smoke + ND-381 meeting-note e2e 9/9 green; full
  Playwright suite green (58 passed / 1 skipped — the single nd-408 drag
  failure under parallel load passed 6/6 on re-run).
- Branch pushed at bc0236d and reported on PR #499.

# 2026-09-09 - ND-426: zoomable meeting note inputs and outputs implemented

- Onboarded on the ND-426 card (feature label): implemented per the card
  brief on `feature/nd-426-zoomable-meeting-notes` (worktree
  `../nexus_dash_task426`, branched from `origin/main` at 2fbc228). No
  GitHub issue exists; PR #499 carries the ND-426 reference. The board card
  still sat in Backlog at takeover and was moved through In Progress.
- Added `components/meeting-notes/meeting-note-zoom-control.tsx`:
  `MeetingNoteZoomControl` (75-200% in 25% steps, section-specific
  accessible group names, live percentage, boundary-disabled actions,
  44px touch targets), `MEETING_NOTE_ZOOM_*` constants, clamp, and
  `getMeetingNoteZoomTextStyle` (14px base × zoom, line-height 1.7).
- Wired independent `inputNotesZoom`/`outputNotesZoom` presentation state
  into the prepare-dialog Inputs editor and the note-dialog Inputs read
  view + Outputs editor/read view, applying the zoom text style only —
  content and payloads are untouched (presentation-only per the card).
- Component tests `tests/components/meeting-note-zoom-control.test.tsx`
  (labels, boundaries, independent scaling, clamped style contract) plus
  zoom assertions in the smoke e2e spec: font-size changes after
  zoom-in/out and Enter activation, independence of Inputs vs Outputs, and
  bounding-box viewport containment at 375px / landscape / dark themes.
- Reconciled with `origin/main` (6426c1a, v0.62.0) and finalized release
  metadata at v0.63.0 over the v0.62.0 base (dated CHANGELOG entry) in
  be2b0f0; initial validation green (lint, rls:check, build, focused e2e).

# 2026-09-12 - ND-382 retest follow-up: freshly created agents stayed out of task pickers until a reload

- The retest ("mention autocomplete shows the agent, but the task assignee list has no agents") surfaced an interactive gap, not a data defect. Task pickers render from the route's server-rendered actor list (`listAssignableProjectActors` → `projectActors` on the board), while the mention autocomplete fetches `/actors/search` per keystroke. Creating a credential from the project's "Agent access" panel refreshed only the panel's client-fetched list; the server payload (and so the assignee pickers) kept the pre-creation list until a manual reload. The agent's credential never having completed a token exchange is irrelevant to both pickers.
- Live-preview evidence: probing the real preview database directly (project `cmtxj06lf000004kzk8mhqq0s` "test", owner `dorianagaesse`; active credential `test`, `nda_17lZJtcUYXe56U0c`, no expiry) showed the credential present with `app.list_project_actors` installed under `prosecdef`, confirming the deployed search path had the data while the loaded page did not. By-design gates confirmed in code: mention rows stay `aria-disabled` ("mention support coming soon", ND-383) and task-assignee agent rows stay disabled ("Agent task assignment is not available yet", ND-384); revoked/expired credentials stay hidden.
- Fix: `handleCreateAgentCredential` and `handleRevokeAgentCredential` in `components/project-dashboard/project-dashboard-owner-actions.tsx` now call `router.refresh()` after success so the route re-renders its server components (actor list included) without a manual reload. Rotate intentionally skipped (an active credential stays assignable).
- Coverage: `tests/e2e/nd-382-active-agent-pickers.spec.ts` gained the regression flow — create a credential through the Agent access UI, then open the create-task assignee picker with no reload and assert the new agent row renders disabled.
- Copilot review on PR #497: the three initial threads (two about owner-only `ApiCredential` reads under RLS, one about `Cache-Control: no-store` on error responses) had all been addressed by 8e339cd; each thread now has a reply with the fix reference and the conversation is resolved.
- Validation on the fix commit `eb7edb0` (CI-equivalent env on the local Postgres): lint, `rls:check`, full Vitest 189 files / 1,394 tests passed (2 skipped), coverage above thresholds (statements 93.45%, branches 84%, functions 95.3%, lines 93.75%), production build, focused Playwright `nd-382-active-agent-pickers.spec.ts` (1/1, including the new create-credential → assignee-picker regression flow), and `git diff --check` clean.
- Preview alias note: during this retest window the shared alias had again drifted to other branches (`f93d36a`, `feature/nd-426-zoomable-meeting-notes`, then `7cf168e`). Re-ran the ND-382 preview deploy after the fix commit (`gh workflow run deploy-vercel.yml -f action=deploy-preview -f git_ref=feature/nd-382-active-project-agent-pickers`, run 34655417001, green including the stable-alias step); `GET /api/health/ready` on the alias now reports revision `eb7edb0`, and a live agent-token exchange plus `GET /api/projects/cmtxj06lf000004kzk8mhqq0s/actors/search` on the alias returned the active agent (`test`, kind `agent`, `isAssignable: true`) beside the owner.

# 2026-09-11 - ND-382 preview retest: the shared preview auth alias had moved to another branch's build

- The follow-up retest ("couldn't mention an agent or assign a task to one") was not a branch defect: the stable preview auth alias `nexus-dash-dorianagaesse-3732-dorian-agaesses-projects.vercel.app` — the base URL in the gitignored `.tmp/.nd-preview.env` bundle — had been re-pointed after this branch's 2026-09-10 21:53Z `deploy-preview` run by the next `deploy-preview` run for another branch (`feature/nd-426-zoomable-meeting-notes`, run 34541826713, 23:22Z). Live probes at retest time: `/api/health/ready` on the alias reported revision `33c8f95` (that branch's head), and the alias returned the HTML 404 page for `GET /api/projects/{projectId}/actors/search`, because that build predates ND-382 entirely. Every `deploy-preview` run reassigns the single shared alias, so the most recent preview deploy wins.
- Re-ran the ND-382 preview deploy (`gh workflow run deploy-vercel.yml -f action=deploy-preview -f git_ref=feature/nd-382-active-project-agent-pickers`, run 34586620037, green incl. migrations, readiness, and alias steps) to re-point the alias. Live verification on the alias: readiness revision `8e339cd`, agent token exchange 200 for the bundle credential, and `GET /api/projects/{projectId}/actors/search?query=` returning the active agent credential (kind `agent`, label `test`, `isAssignable: true`, no secret material) alongside the owner and editor humans. The same payloads came from the immutable ND-382 deployment `nexus-dash-p6t2sbdyh-...` before the alias flip, so the RLS-safe read holds in the real preview database.
- Expected retest surfaces on the fixed build: mention autocomplete shows the agent row `aria-disabled` with "mention support coming soon" (ND-383 owns persistence), task assignee pickers show it disabled ("Agent task assignment is not available yet", ND-384 owns persistence), and meeting-todo assignee chips keep the agent selectable (existing behavior preserved per AC2 / Out Of Scope).
- Merged `origin/main` forward (now d64dbb3: epic-docs `Recommended order:` convention plus two dependency bumps) — only `journal.md` conflicted (concurrent top-of-file entries; kept both); branch head `42d3d90`, then this docs commit.

# 2026-09-10 - ND-382 preview gap: agents absent from mention and assignee pickers

- Preview validation of the PR #497 head (`feature/nd-382-active-project-agent-pickers`, e79e202) reported no agents in @mention autocomplete or task-assignee pickers. Root cause: `loadProjectActorRegistry`/`searchProjectActors` read `ApiCredential` through a direct Prisma include, while `api_credential_select_policy` (task318) grants SELECT only to the project owner under forced RLS. Every non-owner member session therefore resolved zero credential rows and agents vanished from every ND-382 surface (mention autocomplete, task pickers, meeting todos, context cards). Local suites could not catch it: `withActorRlsContext` skips the identity under `NODE_ENV=test` and the local/e2e DB connection bypasses RLS.
- Fix: the registry now loads through a new `app.list_project_actors(projectId)` SECURITY DEFINER projection function migration (`20260909212500_nd382_project_actor_safe_read`) that returns owner + members + non-secret credential metadata to any current project member, mirroring the established `app.list_project_context_card_actors` pattern (which the context-card service previously used and now delegates to the shared registry). `searchProjectActors` keeps its role/isOwner mapping and reads humans via the same registry; the actor-search route adds `Cache-Control: no-store` to auth/error responses.
- Coverage: the real-PostgreSQL RLS isolation matrix gained assertions that members see zero `ApiCredential` rows directly but see their own project's agents through `app.list_project_actors`, that cross-project and revoked-membership callers see nothing, and that an absent identity sees nothing; the ND-382 e2e spec gained a viewer read assertion; service tests in the meeting-note and meeting-todo suites migrated their registry fixtures from `project.findUnique` to `$queryRaw` rows.
- Validation green on the fix tree: lint; `rls:check`; `release:check`; full Vitest (189 files / 1,394 tests passed, 2 skipped); coverage above thresholds (statements 93.45%, branches 84%, functions 95.3%, lines 93.75%); production build; `git diff --check`; and the real-PostgreSQL RLS setup + isolation matrix against a disposable database with the least-privilege `NOBYPASSRLS` runtime role. Local Playwright was not rerun for this service-layer fix; CI E2E Smoke and Tenant Isolation run on the PR head.

# 2026-09-09 - ND-382: Active project agents in collaboration pickers

- Read the live production ND-382 card through the documented agent API,
  moved it from Backlog to In Progress, and implemented the work in the
  dedicated `../nexus_dash_nd382_wt` worktree on
  `feature/nd-382-active-project-agent-pickers`.
- Added a bounded, project-authorized actor search that maps humans and active
  agent credentials through the canonical ND-178 registry, searches agents by
  credential label, and selects only non-secret credential metadata. Revoked
  and expired credentials are excluded from new choices.
- Wired active agent rows into mention autocomplete and task assignee pickers
  with explicit Agent identity and accessible disabled treatment pending the
  ND-383/ND-384 persistence work. Meeting-todo actor loading now delegates to
  the same registry and retains its existing agent assignment support.
- UI treatment followed the UI UX Pro Max accessibility guidance for listbox
  semantics, recognizable non-color-only agent identity, touch sizing,
  responsive containment, and theme-token styling.
- Local validation is green: lint; RLS inventory; release policy; focused
  ND-382 Vitest (6 files / 12 tests); full Vitest (189 files / 1,393 tests,
  2 skipped); coverage above thresholds (93.45% statements, 84% branches,
  95.3% functions, 93.75% lines); production build; focused Chromium browser
  acceptance at 375px; and the full Playwright suite (59 passed, 1 skipped).
  The coverage run used a 15-second Vitest timeout because three existing
  version-policy subprocess tests exceeded their default 5 seconds only under
  coverage instrumentation.

# 2026-09-10 - Epic descriptions now open with a `Recommended order:` path

- Board: rewrote the descriptions of the five legacy-format epic cards
  (TASK-021, TASK-022, TASK-110, TASK-114, TASK-385) through the agent API.
  Removed the legacy `ID:`/`Title:`/`Status:`/`Dependencies:`/`Section:`
  boilerplate and replaced it with a `Recommended order:` path that lists
  every linked task key explicitly in suggested execution order, followed by
  the original rationale paragraph. Pre-rewrite descriptions are backed up in
  `tmp/nd-epic-order-backup.json` (gitignored) and every update was
  readback-verified through `GET /epics`.
- Convention: `agent.md` gains a "Creating and refining epics" subsection —
  dependency and membership information lives in the epic's linked tasks and
  their Related Tasks relationships, never as description prose; the
  description opens with the `Recommended order:` path plus a short rationale.
  `CLAUDE.md` carries the same rule in its task-management section.
- PR: <https://github.com/dorianagaesse/nexus_dash/pull/500>.

# 2026-09-08 - ND-438 preview acceptance on the merged PR #496 head

- Preview acceptance ran against the PR #496 head deployed to the ND-438
  preview (stable auth alias
  nexus-dash-dorianagaesse-3732-dorian-agaesses-projects.vercel.app,
  `deploy-vercel.yml` `deploy-preview` run 34245624577,
  `git_ref=feature/nd-438-task-by-id-fetch-deep-link`, revision 2ec805d):
  health/readiness ready for the checked-out revision, preview agent token
  exchange, and `GET /api/projects/{projectId}/tasks/{taskId}` returning 200
  with the canonical task payload for every listed task; 404 `Task not found`
  for unknown ids and for a real task id from another project (project
  scoping preserved); create-then-by-id read-back equality; persistence in
  the task list; and the agent OpenAPI documenting the route (summary
  "Read task", responses 200/400/401/403/404/500). Anonymous probing returned
  401 `unauthorized` for the endpoint and 404 for unknown routes.
- The deep-link UI behaviors (open without extra fetch when the target is
  already in the board, fetch-and-open for ids absent from the board, board
  unchanged when the target cannot be fetched) are covered by the local
  Playwright spec `tests/e2e/nd-438-task-deep-link.spec.ts`, which passed
  3/3 against the same revision; the deployed preview does not expose user
  sessions to the agent token, so those flows are validated at the e2e layer
  rather than against the preview.

# 2026-09-08 - ND-438: Task-by-id fetch endpoint and deep-link fetch fallback

- Onboarded: read agent.md/project.md/README.md and the board card ND-438
  (feature label) on `feature/nd-438-task-by-id-fetch-deep-link` in worktree
  `../nexus_dash_nd438_wt`, branched from `origin/main` at 446637f (v0.58.0).
  The root checkout holds a separate agent's ND-407 branch; worktree layout
  keeps sessions isolated. No GitHub issue exists; the PR carries the ND-438
  reference.
- Implemented the shared service read `getProjectKanbanTaskById` in
  `lib/services/project-service.ts` behind the existing route path
  `GET /api/projects/{projectId}/tasks/{taskId}`: authorizes human sessions
  through the same `buildProjectPrincipalWhere` predicate as the task-list
  surface (no role minimum), checks agent `task:read` scope with
  `requireAgentProjectScopes` (cross-project credential -> 404 so task
  existence is never leaked), and never archives or writes. The board-list
  include clause became the exported `projectKanbanTaskInclude` const so the
  by-id read and the list share one typed Prisma include.
- Killed the duplicated wire-shape mappings: extracted the list route's
  inline serializer into `lib/services/project-task-response.ts`
  (`mapProjectKanbanTaskToTaskResponse`), now used by both the task-list GET
  and the new by-id GET, so the two surfaces cannot drift.
- Added GET to the task route with the same session/agent bearer handling,
  timing headers, and error passthrough as the sibling task endpoints; reads
  never write.
- Exposed the read in the agent OpenAPI contract: catalog entry ("Read task",
  `task:read`), `get` operation on
  `/api/projects/{projectId}/tasks/{taskId}`, and a `TaskReadResponse` schema
  referencing the canonical `TaskRecord`, so the hosted agent docs pick it up
  automatically.
- Board deep-link fallback in `components/kanban-board.tsx`: when `?taskId=`
  (or the `/tasks/{taskId}` page redirect) points at an id absent from the
  loaded board, KanbanBoard fetches
  `/api/projects/{projectId}/tasks/{taskId}`, upserts the mapped task through
  the existing `upsertRemoteTask` (columns reconciliation before
  `setSelectedTask` so the modal-sync effect cannot null it), and opens the
  detail modal. Failures keep the board unchanged; open-once semantics and
  the already-loaded fast path are preserved.
- Coverage pivot (documented decision): a jsdom component test mounting the
  full KanbanBoard spins into unbounded allocation (vitest worker OOM at a
  768 MB heap cap) even for a plain mount with no deep link and with every
  leaf child stubbed. Bisection against the committed pre-ND-438 baseline
  reproduced the identical OOM, proving it is a pre-existing full-board
  jsdom limitation, not an ND-438 regression; no existing test mounts the
  full board, which matches the repo convention of covering board behavior
  at the Playwright layer. The component jsdom test was dropped and replaced
  by `tests/e2e/nd-438-task-deep-link.spec.ts`, which exercises the three
  deep-link behaviors in a real browser: already-loaded id opens locally
  with zero by-id fetches; an id absent from the loaded list is fetched by
  id (route interception answers with the canonical payload of a real task)
  and opens; an unresolvable id performs exactly one by-id fetch and leaves
  the board unchanged.
- Coverage added: `getProjectKanbanTaskById` service tests (unauthorized,
  agent 403/404 scope branches, success for session and agent including the
  exact findFirst where/include contract, not-found, no-write assertion) in
  `tests/lib/project-service.test.ts`; route tests in
  `tests/api/task-read.route.test.ts` (auth failure passthrough, missing
  params 400, canonical payload wrapper with reference/attachment mapping,
  agent access-context forwarding, error passthroughs).
- Rebased onto `origin/main` at c676716 after ND-407 (PR #495, v0.59.0) and
  ND-427 (PR #494, v0.60.0) merged: stashed the uncommitted work, reset the
  branch tip, and popped with a three-way merge. All code files merged
  cleanly (ND-407's title-cap and ND-427's mobile-arrow board changes coexist
  with the deep-link effect); only `tasks/current.md` conflicted and was
  resolved by composing the ND-438 brief on top of origin/main's ND-427
  snapshot chain. Release target retargeted from v0.59.0 to v0.61.0 over
  origin/main v0.60.0.
- Version advanced 0.60.0 -> 0.61.0 (`package.json` + `package-lock.json`)
  with a dated `## v0.61.0` CHANGELOG entry; `npm run release:check` passes.
- Validation so far on the merged tree: full Vitest suite 1,379 passed /
  2 skipped (185 files) with the repository's local PostgreSQL env URLs
  exported, eslint clean on every touched file, `release:check` green.
  Coverage, production build, `rls:check`, `git diff --check`, and the
  focused Playwright spec run are pending before PR.

- Full validation completed on the merged tree (2026-09-08): the earlier
  pending items all passed — coverage above thresholds (statements 93.33%,
  branches 83.82%, functions 94.63%, lines 93.63%), production build green,
  `rls:check` and `git diff --check` clean. The focused ND-438 Playwright
  spec initially failed 2/3 on a false positive: the request tracker matched
  every GET under `/api/projects/{id}/tasks/`, which also captured the
  comment fetches (`/tasks/{id}/comments`) fired after the detail dialog
  opens. Narrowed the tracker to paths whose final segment is a bare task id
  (`/\/tasks\/[^/?#]+$/`) — spec 3/3 green, then the full e2e suite passed
  58/58 with 1 skipped.
- PR #496 (https://github.com/dorianagaesse/nexus_dash/pull/496) opened
  ready-for-review from `feature/nd-438-task-by-id-fetch-deep-link` against
  `origin/main` at c676716, referencing ND-438. Copilot review round 1
  flagged one issue: the remote-fetch deep-link path did not clear
  `shouldOpenTaskInEditModeRef` before opening the fetched task, while the
  already-loaded path does — a stale edit-mode request from a prior
  same-task interaction could open the deep-linked task in edit mode.
  Fixed (a8070f5) by clearing the ref before upsert and selection, mirroring
  the already-loaded path; a dedicated regression test was not added because
  the stale-ref sequence needs a client-side search-param navigation that
  preserves the board mount (the app deep-links only through the server-side
  `/tasks/[taskId]` redirect, a full load that resets the ref) and full-board
  jsdom mounts are a documented OOM dead end. Reply posted on the review
  thread. PR #496 was blocked by the repository rulesets because the
  review thread stayed open (`required_review_thread_resolution` on the
  Main protection ruleset); resolving the thread cleared the block and the
  PR merge state is clean on head a8070f5 with all CI checks green — the
  `copilot_code_review` rule is satisfied by round 1 on the reviewed head,
  so no further review round is required.

- Mainline merge (2026-09-08): while ND-438 was in review, ND-424 landed on
  `origin/main` as 37f5cd9 via PR #492 (v0.61.0 — the version ND-438 had
  claimed), making PR #496 CONFLICTING. Merged `origin/main` into the branch
  (no history rewrite): product code auto-merged (`lib/agent-onboarding.ts`
  catalog regions, `lib/services/project-task-service.ts`, agent tests),
  and the overlapping release/doc files were reconciled by hand —
  `tasks/current.md` composed as the ND-438 delivered brief on top of
  origin/main's ND-424 brief and snapshot chain, CHANGELOG renumbered
  ND-438's entry from v0.61.0 to v0.62.0 above ND-424's v0.61.0 entry, and
  package metadata advanced 0.61.0 -> 0.62.0. The board card ND-438 was
  already flipped to Done.

# Development Journal

This file is a concise execution log.
Use it for important implementation milestones, blockers, validation runs, and release evidence.

# 2026-09-08 - ND-424 reconciled with origin/main after ND-427 (PR #494) merged

- Merged `origin/main` at c676716 after ND-427 landed through PR #494
  (v0.60.0). Conflicts were confined to the top-of-file docs and release
  collisions: CHANGELOG, journal, package.json / package-lock.json, and
  `tasks/current.md`. Product code merged cleanly — ND-424's task-update
  `attachmentLinks` append is independent of the ND-178 / ND-376 / ND-381 /
  ND-407 / ND-427 mainline changes.
- `tasks/current.md` keeps the ND-424 brief active, with main's ND-427 brief
  preserved verbatim below as the previous snapshot; journal entries from
  both sides are retained; the CHANGELOG release metadata was retargeted:
  `package.json`/`package-lock.json` advance to v0.61.0 (feature minor over
  main's released v0.60.0) via `release:version -- feature`, with a dated
  `## v0.61.0 - 2026-09-08` entry carrying the ND-424 bullets while the
  v0.60.0 entry and the `## Unreleased` placeholder stay exactly as on
  `origin/main`.
- Preview acceptance ran against the PR #492 head deployed to
  nexus-dash-5aifahhbx-dorian-agaesses-projects.vercel.app
  (`deploy-vercel.yml` `deploy-preview` run 34234352574,
  `git_ref=feature/nd-424-agent-link-attachments`): 14/14 checks passed —
  token exchange, health, OpenAPI documenting
  `TaskUpdateRequest.attachmentLinks`, PATCH append with read-back in the
  same response, persistence in the task list, append-only preservation of
  existing attachments, hostname-derived default names, 400
  `attachment-link-invalid` with nothing written, and creation-time
  `attachmentLinks` unchanged — plus a status-transition spot check via POST
  (the status route is POST-only; unchanged from main).
- Local validation on the reconciled tree (dockerized PostgreSQL on 5432
  with the runbook env): lint, `rls:check`, `release:check` (v0.60.0 →
  v0.61.0), and `git diff --check` clean; 1,374 Vitest tests passed (2
  skipped) across 184 files; coverage 93.33% statements / 83.76% branches /
  95.27% functions / 93.64% lines; production build green. The ND-424
  Copilot thread from the 09-07 round is outdated after this merge; a fresh
  review round runs against the reconciled head.
# 2026-09-07 - ND-424: agents can attach link attachments to existing tasks

- Executed in worktree `../nexus_dash_task424` on
  `feature/nd-424-agent-link-attachments` (forked from `origin/main`,
  version base v0.56.0). Board card ND-424 (feature label, GitHub issue #486
  attached at creation as a link attachment) flipped to In Progress, then
  Done with a Report section on delivery.
- Gap confirmed: creation-time `attachmentLinks` and agent-capable
  attachment removal existed, but adding link attachments to an existing
  task was a kanban-UI capability only (user session). API shape confirmed
  with the user (2026-09-07): `attachmentLinks` on the task-update route
  (`PATCH /api/projects/{projectId}/tasks/{taskId}`) rather than agent
  scopes on the UI composer.
- `updateTaskForProject` now parses an optional `attachmentLinks` array
  through the shared `parseAttachmentLinksJson` parser (name defaults to the
  URL hostname, URLs normalized, 400 `attachment-link-invalid` for malformed
  entries, empty array appends nothing) and appends kind=`link` rows via
  `createTaskAttachmentsFromDraft` inside the existing update transaction;
  existing attachments are preserved, authorization/RLS semantics are
  unchanged (editor role for humans, `task:write` for agents), and removal
  stays on the dedicated attachment DELETE route.
- The agent OpenAPI `TaskUpdateRequest` schema (shared by single and bulk
  updates) documents the field, the hosted agent guide's update example
  gained a links-only PATCH block, and `agent.md` / `CLAUDE.md` guidance no
  longer calls link-add UI-only.
- Route coverage in `tests/api/task-update.route.test.ts`: agent append with
  `task:write` and read-back in the response attachments list, agent denial
  without the scope (403), human append, invalid-URL and non-array 400s, and
  empty-array no-op. Schema assertions added to
  `tests/api/agent-openapi.route.test.ts`.
- Validation on the final tree (2026-09-07, dockerized PostgreSQL on 5432
  with the runbook env): lint, `rls:check`, and `git diff --check` clean;
  version policy passed (v0.57.0 minor over v0.56.0 base with a dated
  `## v0.57.0` CHANGELOG section, added via `release:version -- feature`
  and a manual lockfile re-bump after `npm install` rewrote the lock
  versions); full Vitest 178 files / 1325 passed / 2 skipped; coverage
  93.06/83.13/94.52/93.38; production build green.
- No schema/RLS/UI/auth/upload changes, so the real-PostgreSQL RLS matrix
  and Playwright were not required by the runbook criteria.
- PR #492 opened with "closes #486". Copilot review round: one thread on
  agent.md flagged the guidance calling attachment removal kanban-UI-only —
  stale, since the dedicated attachment DELETE route already serves agents.
  The text now points agents at the DELETE route and scopes the UI-only
  claim to in-place link editing (ND-425); fixed in 2464a84 with a reply on
  the thread, re-review pending on the GitHub UI side.
# 2026-09-08 - ND-427 synchronized with ND-407 mainline

- Merged `origin/main` at 049d346 after ND-407 landed through PR #495. Resolved
  the overlapping release/history files by retaining both task records and
  advancing ND-427 to v0.60.0 over main's v0.59.0. The source merge preserved
  ND-407's 120-character title enforcement and two-line Kanban title clamp
  alongside ND-427's mobile lane arrows.
- Post-merge validation passed: lint, RLS inventory, release policy, and
  `git diff --check`; 1,368 Vitest tests passed with 2 skipped; coverage stayed
  at 93.21% statements, 83.58% branches, 94.59% functions, and 93.52% lines;
  the production build passed; and all 12 focused Chromium tests passed across
  the authenticated-shell, bounded-Kanban, and ND-407 title-cap specs. The
  first browser attempt found the isolated local PostgreSQL container empty;
  applying the repository's 57 migrations restored the test baseline, after
  which the unchanged browser suite passed.

# 2026-09-08 - ND-427 mobile Kanban lane-arrow navigation started

- Read the live Nexus Dash card and moved ND-427 from Backlog to In Progress
  through the project-scoped agent API. Created
  `feature/nd-427-kanban-mobile-list-arrows` from `origin/main` at 446637f
  (ND-381 merged / v0.58.0) and isolated it in `../nexus_dash_nd427_wt` after
  detecting concurrent ND-407 edits in the root checkout.
- Scoped the mobile interaction to previous/next buttons in each visible lane
  header, canonical status-order traversal, disabled sequence boundaries,
  destination-specific accessible names, 44 px targets, reciprocal focus
  continuity, and retained per-lane scroll state. The sticky Kanban status dock
  is removed; the desktop four-column board is unchanged.
- The requested UI UX Pro Max skill was not present in the available Codex
  skill catalog or local skill directories. Applied the repository's UI
  contracts and existing accessibility/responsive guidance as the documented
  fallback.
- Replaced the status dock with lane-header chevrons driven by the canonical
  `TASK_STATUSES` order. All lanes remain mounted, an `aria-live` status names
  the newly visible lane and count, and focus moves to the reciprocal arrow
  after each transition. Updated the shell contract, component coverage, and
  authenticated-shell/bounded-lane browser specs.
- Validation passed against the Dockerized PostgreSQL database on port 5432:
  lint; RLS inventory; version policy (v0.58.0 → v0.59.0); `git diff --check`;
  1,360 Vitest tests with 2 skipped; coverage at 93.21% statements, 83.58%
  branches, 94.59% functions, and 93.52% lines; production build; and all 9
  focused Chromium tests. The first browser attempt reached an unrelated Open
  WebUI service already using port 3000, so the valid run used isolated port
  3107 and exercised this worktree's production build.
- Pushed implementation commit `a665e73` and opened ready-for-review PR #494
  (https://github.com/dorianagaesse/nexus_dash/pull/494). Moved the live
  ND-427 card from In Progress to Done after the PR opened; CI and Copilot
  review monitoring continued from the same branch.

# 2026-09-08 - ND-407: task title 120-char cap and ellipsized condensed surfaces started

- Started on `feature/nd-407-task-title-cap-and-ellipsis` from `origin/main`
  at 446637f (ND-381 merged / v0.58.0). The Nexus Dash board card ND-407
  (feature label, related to ND-387 — the task-authoring quality contract
  doc) is the source of truth; flipped to In Progress via the agent API
  (status transition endpoint). Board credentials live in
  `.config/.nd-access.env` (NEXUSDASH_* contract, same keys as the committed
  `.nd-nexus-dash.example.env` template; the local file name differs from the
  agent.md convention but the keys match).
- User expectation confirmed 2026-09-08: on mobile, long titles must be cut
  off so task titles never wrap to three or more lines in task surfaces;
  condensed surfaces ellipsize at two lines on narrow viewports.
- Brief written to `tasks/current.md` (ND-381 brief preserved verbatim as the
  previous snapshot, per convention). Release target v0.59.0 over main's
  v0.58.0.

# 2026-09-08 - ND-407 delivered: 120-char title cap and ellipsized condensed surfaces

- Implemented on `feature/nd-407-task-title-cap-and-ellipsis` in four
  commits: service/route/API cap with client-side form parity
  (`lib/task-title.ts` constants; `createTaskForProject`/`updateTaskForProject`
  reject >120 characters with `title-too-long` before any DB access, so the
  create/update/bulk routes and agent API all inherit the guard; create
  dialog and inline kanban edit add `maxLength`, an inline validation
  message, and a live counter once the title passes 100 characters),
  two-line clamp on condensed surfaces (kanban card `h3` and epic
  linked-task chips: `line-clamp-2` + `[overflow-wrap:anywhere]`, keeping
  the full title in the DOM), test coverage across service/route/component/
  browser layers, and the v0.59.0 release advance with the agent.md
  task-authoring contract updated (ND-387 follow-through).
- Local e2e validation surfaced two environment findings, not code defects:
  the Docker-proxied Open WebUI on host port 3000 blocks the default
  Playwright `next start`, so the server ran on port 3100 with
  `PLAYWRIGHT_BASE_URL` pointed there (the auth helper keys cookie origin
  off that variable); and `next start` needs `NODE_ENV=test` plus only the
  runbook vars — adding dummy Google OAuth vars trips the production
  `GOOGLE_TOKEN_ENCRYPTION_KEY` runtime guard and 500s every page. The
  ND-407 spec also fixed one strict-mode locator: the dialog carries the
  full legacy title twice (sr-only accessible `h2` + visible `h3`), so the
  modal assertion targets the `h3` directly.
- Full validation passed (2026-09-08): lint, `rls:check` clean; Vitest
  184 files / 1367 tests green (2 skipped); coverage above thresholds
  (statements 93.21%, branches 83.58%, functions 94.59%, lines 93.52%);
  production build green; ND-407 Playwright spec 3/3 green and the
  project-task-calendar smoke suite 6/6 green against local Postgres
  (throwaway Homebrew instance on port 5432; migrations up to date).
- Version advanced to v0.59.0 (2026-09-08 CHANGELOG entry) over origin/main
  v0.58.0; branch pushed as PR #495 (ready for review); Nexus Dash board
  card ND-407 flipped to Done with the PR link in its description.
- Copilot review round handled (PR #495): one finding — the create dialog's
  too-short/too-long client guards returned after `setIsSubmitting(true)`,
  so a trimmed-invalid title (e.g. "a " passes native `minLength` but trims
  to one character) left the dialog stuck disabled on "Creating...". Fixed
  in `3664600`: the form title is read and length-checked before the
  submitting flag is set, and the ND-407 e2e spec now asserts the inline
  error plus a re-enabled Create button for that case; kanban inline edit
  was already safe (guards precede `setIsUpdatingTask`). Reply posted on the
  review thread; follow-up Copilot review requested after the fix push.

# 2026-09-07 - ND-381: rich text for meeting note inputs and outputs delivered

- Implemented on `feature/nd-381-meeting-note-rich-text` (worktree
  `../nexus_dash_nd381_wt`, branched from `origin/main` at 2fbc228 / v0.56.0):
  the meeting-panel Inputs and Outputs edit fields swapped
  `EmojiTextareaField` for the shared `RichTextEditor` (member @mention
  autocomplete included), read-only sections render through
  `RichTextContent` with collaborator-resolved mention hover cards,
  `inputNotes`/`outputNotes` write through `coerceRichTextHtml` so storage
  stays canonical sanitized HTML, legacy plain-text notes render unchanged
  and upgrade on re-save, and search/preview stay plain-text.
- E2E validation (ND-381 spec, Chromium) surfaced three real findings, all
  fixed with regression coverage:
  - Browsers keep text typed before the first Enter as a bare root text
    node, so a stored section could open with unwrapped text
    (`Scope risks:<ul>…`). `coerceRichTextHtml` now wraps root-level bare
    text runs in paragraphs via a DOM container (a `div` rather than a
    `<template>` fragment — jsdom does not implement `innerHTML` on
    `DocumentFragment`, which initially returned `undefined` and blanked
    read-only sections in the jsdom component suite). The meeting-panel save
    payloads coerce editor HTML client-side so canonicality holds on write
    (server-side Node has no DOM for the wrap).
  - The mention e2e initially targeted the signed-in actor, who is excluded
    from mention suggestions by design; the spec now seeds a second project
    member and mentions them (membership role `editor`).
  - The preview helper joined sections with ` • ` while list segments carry
    their own leading bullet, doubling to `par. • • item`; the join now
    drops the separator before bullet-led segments, with regression unit
    coverage for single and multi-item lists.
- Full validation passed (2026-09-07): lint, `rls:check`, `release:check`,
  `git diff --check` clean; Vitest 180 files / 1343 tests green; coverage
  above thresholds (statements 93.21%; `lib/rich-text.ts` 92.52%);
  production build green; the ND-381 e2e spec (rich round trip, member
  mention hover card, legacy search + upgrade) green with the meeting-todos
  and meeting-steward smoke specs.
- Version advanced to v0.57.0 (2026-09-07 CHANGELOG entry) over origin/main
  v0.56.0.
- Branch pushed as PR #493 (ready for review); the Nexus Dash board card
  ND-381 was flipped to Done via the task status endpoint.

# 2026-09-06 - ND-376: reconciled with origin/main after ND-379 (PR #491) merged

- `origin/main` advanced past the fork with ND-379 (PR #491, merged 00:32
  +0200), which took the v0.55.0 minor. Merged `origin/main` into the branch:
  conflicts were confined to the top-of-file docs
  collisions — `journal.md` keeps the ND-376 dated entries above the ND-379
  entry; `tasks/current.md` keeps the ND-376 brief active with the ND-379
  brief preserved verbatim as the previous snapshot (itself preserving the
  ND-421 brief); the CHANGELOG's per-side v0.55.0 sections were deduplicated
  and the release metadata retargeted: `package.json`/`package-lock.json`
  advance to v0.56.0 (feature minor over main's released v0.55.0) with a
  dated v0.56.0 entry carrying the ND-376 bullets, while the v0.55.0 entry
  and the `## Unreleased` placeholder stay exactly as on `origin/main`.
  Product code auto-merged with no overlap (ND-379's rich-text editor
  shortcuts are independent of the meeting-todo assignee picker).
- `release:check` (head v0.56.0 > base v0.55.0), lint, and `git diff
  --check` pass on the reconciled head.

# 2026-09-06 - ND-376: assignee picker feedback round (uniform list, scrolling, app-wide scrollbar)

- User review of the PR #490 picker asked for three changes: one uniform
  option list with no distinction between project members, agents, and
  external participants (no subtitles — the avatar already distinguishes
  kinds); the popover list did not actually scroll; and its scrollbar did
  not match the app-wide slim styling. Reworked
  `components/meeting-todos/meeting-todo-assignee-chip.tsx`: the three
  group memos/headers (Project members / Project agents / External
  participants), per-kind subtitles, and kind tags were dropped for a single
  `options.map` over the actor registry; the nested outer
  `overflow-hidden`/inner `overflow-y-auto` scrollers collapsed into one
  fixed, scrollable popover element; the listbox now carries the same
  seven-token slim scrollbar class array (joined, per-file copy of the
  ND-421 pattern) used by the Kanban lane and task modal scrollers. Row
  height estimate lowered to 48 px for the single-line rows.
- Coverage updated: component suite gained a regression test asserting one
  option per actor plus Unassigned, absence of every former header/subtitle
  string, and that the listbox element is the scroll container with the
  slim scrollbar tokens; existing popover tests now assert the uniform list.
  The e2e spec's option locators were rewritten for the flat list — the
  external participant option is matched by its own name (`/^Dorian$/`) and
  the fixture member by its username tag (`/#\d+/` filter), because
  `mapTaskPersonSummary` prefers `username` over `name` as displayName, so
  the "E2E Smoke User" name never renders in the list.
- Branch was reconciled with `origin/main` first (merge 380ee21 pulling in
  ND-421 #487 / v0.54.1); conflicts were confined to release metadata
  (kept v0.55.0), `journal.md`, and the `tasks/current.md` brief chain
  (rebuilt ND-376 → ND-421 → ND-408 → TASK-342). CHANGELOG v0.55.0 and the
  task brief's Product Decisions/Scope/AC/DoD wording now describe the
  uniform list and scrolling behavior.

# 2026-09-06 - ND-376: external participants as meeting todo assignees implemented

- Implemented on `feature/nd-376-meeting-todo-external-assignees` (worktree
  `../nexus_dash_nd376_wt`, branched from origin/main at 633278e). Design
  aligned with the user via AskUserQuestion: a new `participant` value of the
  shared `MeetingTodoActorKind` enum (additive DB migration
  `20260906120000_nd376_external_participant_assignees`, no new columns, both
  FKs null keeps existing CHECK constraints valid), assignable from the
  meeting-notes panel and the project-wide todos page.
- Identity is name-keyed: the participant reference id is the trimmed
  display name, resolved case/whitespace-insensitively against the external
  participants (`userId: null`) of the *same* meeting note at write time;
  `assigneeDisplayNameSnapshot` preserves the canonical spelling after later
  renames/removal. Notes rewrite participants wholesale on save
  (`deleteMany` + `create`), so no FK is possible — the snapshot pattern is
  reused. Once the name leaves the note the assignee renders inactive with
  the needs-reassignment affordance (member-left semantics).
- Service surface: `buildExternalParticipantMeetingTodoActor` +
  `getMeetingTodoParticipantNameKey` in `lib/meeting-todo-actor.ts`;
  `resolveExternalParticipantMeetingTodoActor` in
  `project-meeting-todo-actor-service.ts`; per-meeting
  `participantOptions` threaded from the todos page serializer and the notes
  panel through the assignee chip (new "Meeting participants" group with
  muted `external` hint mirroring agents; identity rows suffix " (external)").
  Members/agents stay canonical options even when a member attends the
  meeting; the `participant` kind is assignee-only — creators, completers,
  stewards remain human/agent.
- Coverage: lib suites (actor domain, actor-service mapping/resolution,
  note-service assignment + create/update draft validation, todo-service
  options/inactive semantics), component suites (chip group/select, readonly
  external tag), and a new Playwright e2e test in
  `project-meeting-todos.spec.ts` assigning a todo to an external participant
  of the note with persistence read-back.
- Release metadata: `npm run release:version -- feature` advanced
  package.json/package-lock to v0.55.0; CHANGELOG gained a dated v0.55.0
  section (2026-09-06) describing the feature.
- Validation (2026-09-06): full local baseline green against the dockerized
  PostgreSQL (host port 55432) with app env merged from the main checkout's
  `.env` and local DB/placeholder overrides — lint, rls:check, release:check,
  `git diff --check` clean; Vitest 178 files / 1304 tests passed; coverage
  statements 92.93%; production build green; full Playwright suite 47 passed /
  1 skipped, including the new external-assignee spec. Unit tests need the
  exported DATABASE_URL etc. (worktree carries no `.env`); bare `npm test`
  without them fails only on env-import test files.
- Delivered as commit 9cfe48f; PR #490 opened 2026-09-06 referencing ND-376
  with the board card flipped Done on delivery; tag v0.55.0 follows the merge.
- Copilot review round 1 (2026-09-06, one thread): external participant
  options were selected without an explicit `orderBy` in
  `listProjectMeetingTodos`. Fixed in 47644b4 by ordering the participants
  include `[{ position: "asc" }, { createdAt: "asc" }]`, matching the
  canonical note reads in `project-meeting-note-service.ts`; thread replied
  to and auto-resolved, CI green on the fix. Copilot round 2 did not fire
  automatically within ~20 min of the push (Lite effort); PR #490 is
  MERGEABLE with all checks green.

# 2026-09-06 - ND-379: Codex-style `* `/`- ` list shortcuts delivered via PR #491

- Implemented in worktree `../nexus_dash_nd379_wt` on
  `feature/nd-379-rich-text-markdown-shortcuts` (from `origin/main` @ 633278e,
  v0.54.0). Space typed while a line's caret-prefix is exactly `*` or `-`
  converts the whole paragraph into `<ul><li>` in place (empty-editor root
  line included), preserving inline formatting and mentions; prefixes like
  `** `, mid-line markers, and lines inside existing lists/blockquotes/
  headings/code-token blocks stay literal. One undo step restores the typed
  marker; native Enter list continuation/exit is untouched; toolbar
  unchanged. Commits e6387a2 (implementation) and 630c0ca (v0.55.0 bump +
  CHANGELOG `## Unreleased` entry) pushed; PR #491 open.
- Validation on the final tree: lint, rls:check, 1294 unit tests passed / 2
  skipped, coverage 92.93/82.94/93.83/93.25, production build, `git diff
  --check` clean. Focused Playwright spec 2/2 (`nd-379-rich-text-markdown-
  shortcuts.spec.ts`) against a real server: `- ` in the empty editor
  converts + Enter continues the list + save persists `<ul><li>First
  item</li><li>Second item</li></ul>` + reload re-renders; `* ` before an
  existing paragraph converts the whole line and persists.
- Real-browser e2e caught a gap the jsdom component suite missed: after each
  input pass the editor restores the caret anchored on the editor element
  (between text nodes) rather than inside the text node, so the bare-root
  shortcut branch now accepts both caret shapes
  (`caretContainer === editor || caretContainer === editor.firstChild`).
  Component test added for the element-anchored shape; suite at 64.
- Nexus Dash board card ND-379 (feature) moved to Done 2026-09-06 with a
  Report section appended to the description; `tasks/current.md` brief
  updated to Delivered with validation evidence.
- Merged `origin/main` into the branch after the ND-421 merge (PR #487,
  v0.54.1) landed. Conflicts were confined to release metadata
  (package.json/package-lock kept at v0.55.0, the feature minor above
  v0.54.1), the CHANGELOG (v0.55.0 section placed above v0.54.1), and the
  top-of-file brief/journal collisions: ND-379 brief stays active with the
  ND-421 brief preserved verbatim under Previous Task Snapshot, and this
  journal keeps both dated entries. Product code auto-merged with no overlap.

# 2026-09-06 - ND-421 PR #487 reconciled with main and revalidated

- PR #485 merged into main on 2026-09-05 (CLAUDE.md/agent.md Nexus Dash
  task-management guidance). Merged `origin/main` into
  `fix/nd-421-kanban-lane-scrollbar-styling` (0b992fb): the only conflict was
  `journal.md`, where both sides had added top-of-file dated entries — kept
  #485's 2026-09-05 entries above the ND-421 2026-09-04 entry. CLAUDE.md and
  agent.md auto-merged; no product-code conflict.
- The Quality Gates run for the pre-reconciliation docs commit cbf7f03 failed
  exactly one E2E Smoke assertion — home-entry `data-link-count > 780` on the
  animated node field — which the docs-only delta cannot have caused; Quality
  Core and Tenant Isolation were green on that same head. The fresh Quality
  Gates run on the reconciled head passed in full (Quality Core, E2E Smoke,
  Tenant Isolation, Container Image, check-name), confirming the failure as a
  one-off environment flake rather than a code regression.
- PR #488 (ND-397 comment expand/collapse) merged into main on 2026-09-05 as
  v0.53.0, advancing the version line past this branch's fix metadata. Merged
  `origin/main` into the branch again; conflicts were confined to release
  metadata and the task brief:
  - Version retarget: main now carries v0.53.0, so the fix release was
    retargeted from v0.52.1 to v0.53.1 — took main's package.json/
    package-lock.json (0.53.0) and re-ran `npm run release:version -- fix`
    (0.53.0 -> 0.53.1); the CHANGELOG bullet moved from the obsolete
    `v0.52.1 - 2026-09-04` section into a dated `v0.53.1 - 2026-09-06`
    section placed under the standing Unreleased block, matching main's
    v0.53.0 layout.
  - `tasks/current.md` brief collision: resolved with ND-421 active and
    main's ND-397 brief (including its own TASK-381 snapshot) preserved
    verbatim under Previous Task Snapshot. `journal.md` and `CHANGELOG.md`
    auto-merged; no product-code conflict.
  - All product code merged cleanly — the Kanban scrollbar styling and the
    ND-397 comment overflow work touch disjoint surfaces.
- PR #483 (ND-408 unified Kanban search/filters) merged into main on
  2026-09-06 as v0.54.0. Merged `origin/main` a third time — from a separate
  worktree (`../nexus_dash_nd421_wt`) because the root checkout was already
  holding another session's in-flight ND-178 work, which was left untouched.
  Conflicts again confined to release metadata and docs: version retargeted
  v0.53.1 -> v0.54.1 (`release:version -- fix` over main's 0.54.0); the
  CHANGELOG bullet moved to a dated `v0.54.1 - 2026-09-06` section; the
  journal keeps both the ND-408 and ND-421 entries in newest-first order; the
  `tasks/current.md` brief keeps ND-421 active with main's ND-408 brief as
  its previous snapshot. `kanban-columns-grid.tsx` and its component specs
  auto-merged (ND-408's search/filter lane work and the scrollbar tokens are
  disjoint surfaces); no product-code conflicts.

# 2026-09-06 - ND-408: PR #483 reconciled with main and Copilot review triaged

- origin/main advanced past the ND-408 fork point with TASK-381 (PR #459,
  v0.52.0 bounded Kanban lanes), dependabot bumps, and docs merges, leaving
  PR #483 CONFLICTING. Merged main into the branch and resolved conflicts in
  `kanban-columns-grid.tsx` (TASK-381 lane scroller structure kept; ND-408
  archive auto-open, filtered empty copy, and ND-408 data attributes
  re-applied on it), plus journal/task-brief conflicts. Product version
  advanced to v0.53.0 since both sides claimed v0.52.0 and ND-421 targets
  v0.52.1.
- Copilot review thread on PR #483 addressed: the archive `<details>` only
  ever auto-opened while filtering found archived Done matches and was never
  reset on clear. The open state in `kanban-columns-grid.tsx` is now derived
  from user intent plus a filter-driven auto-open that dismisses on request:
  `isArchiveOpen` combines the user's own toggle with
  (filtering && matches && not dismissed), so ending filters automatically
  returns the group to its pre-filter open/closed state without storing a
  snapshot. A guarded `onToggle` distinguishes real user toggles from React's
  own attribute sync. Regression coverage added in the component suite (three
  cases: auto-open on filter, restore on clear, dismiss respected); thread
  replied to and resolved on GitHub. Copilot re-reviewed the reconciled head
  (2026-09-06): no new threads, and CI gates (Quality Core incl. version
  policy, E2E Smoke, Tenant Isolation) are green; PR #483 is MERGEABLE with a
  clean merge state.
- origin/main advanced again with ND-397 (PR #488, v0.53.0 released
  2026-09-05), so main was merged a second time; ND-408 now targets v0.54.0
  with a dated v0.54.0 changelog section holding only the ND-408 entries
  (shared schema/calendar items moved into main's dated v0.53.0 section;
  `release:check` requires the bumped version as a dated heading). ND-397's
  brief and journal entry were preserved; journal re-ordered newest-first.

# 2026-09-05 - ND-408: mobile review iteration (popover alignment + Done button)

- Second review round on the united filter bar (mobile): (1) the popover was
  not aligned with the Filter trigger at narrow widths — empirically the
  button is centered beneath the search row and is narrower than it
  (x45/w285 vs bar x32/w311 at 375px), so a full-width panel could never line
  up; (2) unclear that selecting options was complete without clicking the
  trigger again — user asked for an ok/close button beside the clear action.
- `kanban-filter-bar.tsx`: on viewports < 640px the popover now sizes to the
  trigger's own rect (no 360px desktop minimum), keeping it pixel-aligned
  under the button; the panel footer is now always rendered with an explicit
  **Done** button (default variant, Check icon) that closes the panel and
  restores focus to the trigger, alongside the conditional Clear all filters.
- Component suite extended to 15 tests (Done present with and without active
  filters; closes + restores focus); e2e responsive spec asserts the 375px
  popover matches the trigger box (x and width within 1px) and shows Done.
- Validation: lint clean, targeted component suites 27/27, ND-408 Playwright
  spec 6/6 green against the dockerized PostgreSQL (port 55432). One
  pointer-drag run failed mid-suite (persisted-order poll timeout) but passed
  in isolation and again in the full rerun — flake, not regression; the drag
  code path is untouched by this round.
- Committed 49a9227 and pushed; PR #483 remains open.

# 2026-09-05 - ND-408: popover review iteration + card brief made precise

- Review feedback on the united filter bar: (1) with several labels/epics the
  popover opened "way above" the Filter trigger — the old flip rule estimated
  up to 480px of content and switched to above whenever that did not fit
  below, stretching the panel to the top of the viewport; (2) a single-column
  row list would not scale to tens of labels/epics. User direction: anchor
  below the button, compact layout, plus an in-popover search field and
  expandable groups; inspiration from facet-filter panels (Zalando-style).
- Popover rework in `kanban-filter-bar.tsx`: open-below preference with a
  240px minimum below-space (flip only when genuinely no room, never stretched
  above), height capped at 520px; Labels/Epics now render as wrap chips in the
  card-label visual language (color dot idle, pastel fill + check selected;
  epics use their palette soft/border/accent tones); small search field inside
  the popover filters options live with a clear button; groups above 12 chips
  collapse behind "Show all N labels/epics" / "Show fewer" toggles that are
  bypassed while searching; "No matching options" empty state; option search
  and group expansion reset when the panel closes. Panel is now a flex column
  (fixed header + footer, scrolling middle) so long lists cannot clip the
  Clear all footer.
- Component suite extended to 14 tests (option search + clear, no-matches
  state, Show all/Show fewer with reset on reopen); all ND-408 vitest files
  53/53 green, lint clean, production build green, ND-408 Playwright spec 6/6
  green against the dockerized PostgreSQL (port 55432, runbook overrides).
- Nexus Dash card ND-408 was title-only; rewritten per the task-authoring
  contract in `agent.md` with an HTML rich-text description (Rationale, Scope
  incl. this review iteration, 7 numbered Acceptance Criteria, Definition of
  Done) plus the `feature` label. Note: card descriptions are rich text —
  plain-text angle brackets are parsed as tags and stripped/escaped.


# 2026-09-05 - Nexus Dash task link attachments: agent guidance and edit-gap follow-ups

- The user asked to link follow-up GitHub issue #484 to card ND-421 via the
  Nexus Dash task link feature (link attachments). Verified the current
  surface: agents can attach links only at task creation through
  `attachmentLinks`; PATCH `/tasks/{id}` has no `attachmentLinks`, and the
  kanban Add-link route (`POST /tasks/{id}/attachments`) requires a user
  session and rejects agent bearer credentials — so the link had to be added
  manually in the UI by the user.
- Filed GitHub issue #486 with Nexus Dash ND-424 (feature), "Allow agents to
  attach link attachments to existing tasks," created with the issue attached
  as a link attachment (the canonical pattern); ND-425 (docs), "Audit the
  Nexus Dash agent API for task-edit gaps vs the kanban UI," created related
  to ND-424. Issue #486 cross-links both cards.
- Documented the link-attachment pattern in `agent.md` (task-authoring rules)
  and `CLAUDE.md` (Task Management section) in this PR, including the note
  that retro-adding links to existing cards is UI-only until ND-424 ships.

# 2026-09-05 - CLAUDE.md: surface Nexus Dash task management and sync validation baseline

- Per user request (direct, no board card), applied a docs PR to CLAUDE.md.
  Motivation: CLAUDE.md is autoloaded by Claude Code while agent.md is not,
  yet both must stay current because Codex reads agent.md and not CLAUDE.md —
  so the Nexus Dash task-management guidance now lives in both files as
  compressed stable facts rather than a single volatile copy.
- Added a "Task Management (Nexus Dash)" section (source-of-truth kanban,
  credentials/env pointer, startup task selection, pointer to the ND-387
  task-authoring quality rules in agent.md).
- Synced the Validation Before Handoff baseline with agent.md section 6:
  `rls:check`, docs-only exemption, e2e flows, RLS matrix runbook pointer, and
  `git diff --check` clean.
- Removed the stale project.md pointer "(TASK-124/126/127/131)" from the
  context file map — those priorities now live in the Nexus Dash kanban.
- Prettier-formatted the file map table; validation limited to `prettier
  --check` and `git diff --check` (docs-only change).

# 2026-09-05 - ND-397: Constrain long task comments with expand/collapse

- Onboarded: read agent.md/project.md/README.md/tasks briefs; verified ND-397
  on the Nexus Dash board (feature label, Backlog), the user-assigned task for
  this session. Multi-agent rule applied: created worktree
  `../nexus_dash_task397` from `origin/main` (1daffc0) on
  `feature/nd-397-comment-expand-collapse`; the root checkout's uncommitted
  ND-421 work was left untouched (that agent subsequently committed and pushed
  it from the root checkout).
- Root-caused local quirk: `.config/.nd-nexus-dash.env` is UTF-16LE; decoded
  with iconv before sourcing. Moved board card ND-397 to In Progress via
  `POST /api/projects/{id}/tasks/{id}/status` `{"status":"In Progress"}`.
- Implemented `components/kanban/task-comment-body.tsx` (reusable comment body
  presentation: consistent 7.5rem collapsed cap, measured overflow via
  `lib/comment-body-overflow.ts`, accessible `Show more`/`Show less` toggle
  with `aria-expanded`/`aria-controls`, shown only when the rendered body
  overflows) and wired it into the task detail modal thread in
  `components/kanban/task-detail-modal.tsx`, the only surface rendering full
  comment bodies today.
- Added component coverage (short/no control, long collapsed, expand,
  re-collapse, generic vs authored aria labels), a unit test for the overflow
  measure, and `tests/e2e/nd-397-comment-expand-collapse.spec.ts` for
  real-browser collapsed/expanded behavior with keyboard activation.
- Validation so far on the worktree (local Postgres on 127.0.0.1:5433
  container `nexus_dash_task397-postgres-1`, migrations applied): lint clean;
  full vitest suite 1,225 passed / 2 skipped; coverage and production build
  re-run after the 0.53.0 bump (first coverage/build pass raced the version
  bump and failed on an empty package.json read, transient). Release advanced
  0.52.0 -> 0.53.0 (`release:version -- feature`) with a CHANGELOG Unreleased
  entry. rls:check/release:check pending; focused Playwright run pending.
- Commit `ee3feae` pushed; PR to be opened referencing ND-397.

# 2026-09-04 - ND-421 Kanban lane scrollbar styling follow-up

- Picked up ND-421 from GitHub issue #484 (TASK-381 follow-up): the bounded
  lane task regions and the archived Done scroller introduced by TASK-381
  (PR #459) render the default browser scrollbar instead of the app-wide slim
  scrollbar surface. Board card ND-421 (`cmtnjaipp001u04i8ss5zv3eb`, fix
  label) already carried the Acceptance Criteria/DoD brief and its relation to
  TASK-381 (`cmth7fp9c004504jujdnf4gs0`); moved it to In Progress via the
  agent task-status API.
- Branch `fix/nd-421-kanban-lane-scrollbar-styling` created from
  `origin/main` (TASK-381 merge 14a41af present; the unmerged ND-408 filter
  bar branch predates TASK-381 and was not touched).
- Implemented a `SLIM_SCROLLBAR_CLASSES` token set matching the exact
  scrollbar stack already used by the task detail modal, create-task dialog,
  and related-task field (thin `scrollbar-width`, `w-2` rounded thumb in
  `rgba(148,163,184,0.52)` over a transparent track, light/dark parity) and
  applied it to both TASK-381 scroller kinds in
  `components/kanban/kanban-columns-grid.tsx`, keeping their focusable-region
  (`role`/`tabIndex`/focus ring), `overscroll-y-contain`, and
  `[scrollbar-gutter:stable]` semantics. Component specs now assert every
  styling token on all four lane scrollers and the archived Done scroller.
- Local validation against the dockerized PostgreSQL (host port 55432) with
  local env overrides was green: lint, `rls:check`, 1,218 tests passed / 2
  skipped, coverage 91.52/81.57/92.3/92.01, production build, and the full
  Playwright suite (39 passed / 1 skipped), including both TASK-381
  bounded-lane specs.
- First full e2e attempt failed across 36 tests for an environmental reason:
  Playwright's `reuseExistingServer` picked up a stale `next start` orphan
  from the TASK-381 worktree (`nexus_dash_task381`, started 2026-09-03) still
  listening on port 3000, so the suite ran against the old v0.52.0 worktree
  build. Stopped PID 22536 and reran against the branch build with a fresh
  server; rerun fully green.
- Release metadata advanced patch to v0.52.1 (`package.json` +
  `package-lock.json` via `release:version`) with a dated CHANGELOG `v0.52.1`
  section; `npm run release:check -- --base origin/main` passes.
- PR #487 open in ready-for-review state (closes #484); branch pushed with
  commits 2a06fda (styling + specs), d9ae6bf (release metadata), ef6cb3e
  (dated changelog). Board card ND-421 remains In Progress until merge; the
  docs commit closes out the brief in `tasks/current.md`.
- Copilot review round on PR #487 ("changes recommended") produced two items,
  both applied: changelog/journal dates aligned from 2026-09-05 (local) to the
  commit UTC date 2026-09-04 (6672f00), and `SLIM_SCROLLBAR_CLASSES`
  converted from a long single-line string to a joined token array (d6e6020).
  A reply on the inline thread and a summary PR comment record the responses;
  re-review could not be triggered from the CLI (Copilot code review
  re-request is a UI action) and is pending on the human side. Quality Core
  and Tenant Isolation checks passed on the final head (cbf7f03); the E2E
  Smoke run for that head failed a single count-based home-entry assertion
  (`data-link-count > 780` on the animated node field) that this docs-only
  delta cannot have caused — re-run on the reconciled head, outcome recorded
  below.


# 2026-09-04 - ND-408: validation and delivery (PR #483)

- Local validation ran against a dockerized PostgreSQL (per
  `docs/runbooks/local-validation.md`): fresh `nexus_dash-postgres-1` container
  on POSTGRES_PORT 55432 (5432 was held by a prior-task container, left
  running), DATABASE_URL/DIRECT_URL overridden to 127.0.0.1, placeholder
  secrets, and NODE_ENV=test for the e2e phase (skips the prod-only
  GOOGLE_TOKEN_ENCRYPTION_KEY guard). A throwaway dev key was injected only
  for the production build, matching the TASK-342 precedent recorded here.
  Port 3000 was busy (a `nexus_dash_task381` worktree `next start`), so e2e
  ran with PORT=3100 against the same container.
- Production build green (exit 0); ND-408 Playwright spec 6/6 green; focused
  vitest run 50/50 green with scoped coverage at Statements 95.89%, Branches
  84.92%, Functions 96.61%, Lines 95.85%; `npm run lint`, `npm run rls:check`,
  and `git diff --check` clean.
- Two popover close-semantics fixes surfaced by e2e: closing on focus-outside
  must not steal focus (it broke typing in the search box mid-filter and
  keyboard drag), so the bar now keeps the panel open for focus inside the bar
  and closes quietly (no focus hijack) for outside focus/pointerdown; ESC and
  "Clear all filters" still restore focus to the trigger. Covered by an added
  unit test.
- Full `npm test` (137 failures, `prisma.$transaction is not a function`) and
  full `npm run test:coverage` remain red only because of a pre-existing main
  breakage (reproduced identically on a pristine tree via stash, twice) and
  are disclosed in the PR body; this branch introduces no unit-test failure.
- Delivery: pushed `feature/nd-408-kanban-search-filter` (commits 3e151ad,
  45b812d, d90d21d) and opened PR #483
  (https://github.com/dorianagaesse/nexus_dash/pull/483) superseding both open
  PRs; #469 (TASK-382) and #470 (TASK-384) each received a pointing comment and
  were closed.
- Nexus Dash board card (cmtm2qo5w000704kyykbu2s9i) synced to In Progress via
  the agent API: the PATCH contract exposes no status, so the move used
  POST /api/projects/{projectId}/tasks/reorder with the full target-lane id
  list, matching this repo's reorderProjectTasks semantics (only listed task
  ids are updated; omitted lanes are untouched).

# 2026-09-03 - ND-408: unified Kanban search + label/epic filter bar (unites PRs #469/#470)

- User direction: PR #469 (TASK-382 search + label filters) and PR #470
  (TASK-384 epic filter) both change the same Kanban area from the shared base
  `77686d6`; `main` (tip `e151620`) has not touched Kanban files since. Close
  both as superseded and deliver one united PR with a minimal, self-evident
  UI: a single search row plus one Filter popover grouping Labels and Epics
  (incl. "No epic"). No helper text, no result-count pills (consistent with
  the standing no-explanation-copy preference).
- Created the Nexus Dash card ND-408 via the agent API (title only, auto-ID),
  moved it to In Progress, and cut `feature/nd-408-kanban-search-filter` from
  `origin/main` at `e151620`.
- Ported the search foundation unchanged from PR A tip `5c9fbce` (service,
  route, `useKanbanTaskSearch` hook + their tests). Superseded UI from both
  PRs (toolbar, epic filter, their e2e specs) was replaced by:
  - `kanban-filter-utils.ts`: search-AND-labels-AND-epics semantics with a
    "No epic" sentinel, identity short-circuit, and `applyFilteredTaskDrop`
    mapping visible indices onto full persisted columns (hidden tasks never
    act as drag anchors).
  - `kanban-filter-bar.tsx`: search (clear/loading/error+retry) + Filter
    trigger with active-count badge; hand-rolled portal popover (per
    `epic-select.tsx` pattern) with `aria-pressed` option rows, ESC/outside/
    focusin close, and focus return to the trigger.
  - Board wiring: combined `visibleColumns`/archived filtering, one drag path,
    stale-epic prune, case-insensitive label Map; grid gets `isFiltering`
    empty copy and controlled Archive auto-open.
- Coverage rewrite complete: merged utils semantics matrix + drop mapping,
  filter-bar component suite (10 tests), consolidated
  `tests/e2e/nd-408-kanban-search-filter.spec.ts` (combined filters + foreign
  isolation + archive auto-open, filtered pointer and keyboard drags with
  interleaved hidden tasks, viewer read-only affordances, 375px/landscape/
  dark popover containment).
- Release metadata advanced to v0.52.0 (feature bump from 0.51.0) with a
  CHANGELOG `## Unreleased` entry; `tasks/current.md` carries the ND-408 brief
  with the TASK-342 brief preserved under `## Previous Task Snapshot`.
- Validation and delivery (lint, RLS check, unit/coverage, build, e2e, push,
  PR superseding #469/#470, board sync) remain as the closing steps.
# 2026-09-03 - TASK-381 PR #459: Copilot review triage and accessibility fixes

- Copilot completed a review of PR #459 ("Changes recommended") with three
  threads on the reconciled head; the earlier note about exhausted credits had
  gone stale. Triaged all three:
  - The archived Done scroller was keyboard-focusable (`role="region"`,
    `tabIndex=0`) but lacked the focus-visible ring that TASK-381 gave the lane
    scrollers and the Archive summary. Applied the same
    `focus-visible:ring-2 ring-inset` treatment.
  - Task cards in read-only (viewer) mode were click-only: without the dnd
    drag-handle props there was no role, tab stop, or keyboard activation.
    Added a non-drag fallback (`role="button"`, `tabIndex=0`, Enter/Space
    opens the task) and a visible `focus-visible` ring on the card for both
    editor and viewer focus, without touching drag-and-drop semantics when
    editing is enabled.
  - The version thread referenced the pre-reconciliation description
    (v0.37.2 -> v0.38.0) and the intermediate v0.50.0 -> v0.51.0 bump; the
    description, CHANGELOG top entry, and package version were reconciled to
    v0.52.0 on 2026-09-02, so the thread was closed with rationale and no code
    change.
- Added regression coverage: component tests assert the archive scroller focus
  classes and viewer-card button semantics plus Enter/Space activation, and
  the TASK-381 Playwright spec now checks the archive scroller's computed
  focus ring. CHANGELOG v0.52.0 bullet records the keyboard-operable viewer
  cards and archive focus treatment.

# 2026-12-30 - TB77b Kanban query expectations

- Confirmed both Kanban query tests expected the same fields. Shared one
  literal in the test file and kept each query's authorization and filter
  assertions independent of the production projection.

# 2026-09-02 - TASK-381 PR #459: bounded Kanban lanes reconciled onto current main

- Re-reconciled `feature/task-381-bounded-kanban-lanes` with `origin/main`
  after TASK-342 (PR #451) merged and advanced main to v0.51.0: the earlier
  reconciliation (merge fd4cba3, release commit 6396468, v0.51.0) went stale
  because main moved mid-task and PR #459 flipped back to CONFLICTING.
- Second merge 7293cd6 resolved conflicts without product-code changes
  (`kanban-columns-grid.tsx` and its tests stay byte-identical to the branch's
  previously validated state):
  - CHANGELOG.md: TASK-381 section moved to the top as `v0.52.0 - 2026-09-02`
    (the original entry had been wedged into main's release history at the
    stale v0.38.0 position); TASK-342's section stays under `v0.51.0`. Diff vs
    `origin/main` is exactly the 12 release-metadata lines.
  - package.json / package-lock.json: advanced to v0.52.0 in all three version
    spots (feature branch must minor-bump over main's v0.51.0); dependencies
    identical to main.
  - tasks/current.md: kept the TASK-381 brief (ours). tasks/backlog.md: took
    main's post-migration version. journal.md: took main's version in the
    merge and re-inserts this reconciliation entry on top.
- Validation on the merged tree is green: lint, rls:check, release:check
  (v0.51.0 -> v0.52.0), 1,216 tests passed / 2 skipped, coverage 91.52% stmts /
  81.57% branch / 92.3% funcs / 92.01% lines, and a production build.
- Windows/dev-env notes: vitest requires `node --env-file=.env` with exported
  NODE_ENV=test and CI-style AGENT_TOKEN_SIGNING_SECRET/RESEND_API_KEY
  placeholders; `npx prisma generate` was needed after TASK-342's
  schema-changing merge (stale client failed the build with "'updatedAt' does
  not exist in ResourceSelect"); scripts/validate-supabase-project-ref.mjs
  needed local CRLF->LF normalization; the production build requires localhost
  DATABASE_URL/DIRECT_URL parity and a GOOGLE_TOKEN_ENCRYPTION_KEY placeholder
  when Google OAuth env vars are present.
- Branch pushed; PR #459 re-checked for mergeability. Copilot review remains
  unavailable (credits exhausted) — the user will run the replacement DeepSeek
  review after delivery.

# 2026-09-02 - TASK-342 PR #451: provenance chip restyle, main merge, review closeout

- User feedback on the provenance chips (third iteration): the theme-adaptive
  filled pill still clashed with the pastel card surface. Removed the pill
  entirely (no border, no background, no theme tokens): chips now render as
  plain fixed dark slate text (`text-slate-800`, secondary `text-slate-600`)
  matching the card's own slate text, so they read the same in light and dark
  themes. Avatars (agent credential or human) are unchanged. Committed as
  98dd498; provenance tests (6/6) and eslint green.
- Merged `origin/main` into the branch (main had advanced to v0.50.0 with
  TASK-356/348/327/ND-365 since the branch base). Resolved conflicts:
  - `prisma/schema.prisma`: union of both relation sets (context-card
    creator/lastEditor/steward relations + main's calendar-connection,
    meeting-note steward relations), re-canonicalized with `prisma format`.
  - `package.json`/`package-lock.json`: took main's file and advanced the
    release to v0.51.0 (our branch still carried v0.38.0).
  - `CHANGELOG.md`: moved the context-card provenance entry from the stale
    embedded v0.38.0 section to the top as v0.51.0 - 2026-09-02, following the
    refresh-onto-main convention; noted the final plain-dark-text chip styling.
  - `tasks/current.md`: kept the TASK-342 brief (last-merged task owns the
    tracker). `tasks/backlog.md`: took main's post-migration cleaned version.
  - `journal.md`: union of both sides (top 09-02 refinement entry + tail
    08-09 TASK-342 entry re-inserted into main's journal at their positions).
- Copilot review closeout per agent.md: the single review comment (null
  `color` in the context-cards list API, fixed in 17a9e5c) was replied to and
  the thread is now resolved; Quality Gates re-run on the merged head.

# 2026-09-02 - TASK-342 context card provenance UI refinement (PR #451)

- User takeover of PR #451: the card info render was unreadable and noisy.
  Removed the steward chip, steward picker, and the derived review badge
  (`Needs review (90d)` / `Reviewed X days ago`) from the card grid, preview
  modal, and edit modal; the card UI now shows only `Created` and `Last edit`
  chips with timestamps.
- Fixed dark-mode rendering: context cards keep fixed pastel backgrounds in
  both themes, so the actor chips now use fixed light surfaces
  (`bg-white/70 text-slate-800`) instead of theme tokens that produced dark
  text on dark chips.
- Confirmed agent attribution already works end-to-end: the projection carries
  `kind: "agent"` with the credential label, and the chip renders the agent
  avatar for agent-authored cards — no new actor-identity task needed.
- Deleted `context-card-review-badge.tsx`, `context-card-steward-picker.tsx`,
  and the steward controls test; added `context-card-provenance.test.tsx`
  covering agent/human attribution, timestamps, fallbacks, and the modal/grid
  surfaces. Backend stewardship service, route, and DB contract stay intact.
- Local validation: lint and RLS inventory pass; the full vitest suite passes
  with `validate:local` env injection (1,092 passed, 2 skipped; coverage
  91.37% stmts / 81.33% branches / 92.2% funcs / 91.88% lines). Production
  build (Turbopack) is green with local DB overrides plus the dev
  `GOOGLE_TOKEN_ENCRYPTION_KEY`; `local-validation.mjs` does not inject that
  key, a pre-existing script gap (the check only fires when `GOOGLE_CLIENT_ID`
  is set, so CI is unaffected).
- CI Quality Gates initially caught a locale-dependent assertion in the new
  provenance test (`/·\s*\d/` matched day-first locales like "1 août" but not
  en-US "Aug 1"); fixed to `/·\s*\S/` and re-verified green.
- Worktree gotcha resolved: a CRLF-checked-out `scripts/validate-supabase-project-ref.mjs`
  broke vitest's transform (`SyntaxError: Invalid or unexpected token`);
  normalizing that file to LF fixed it without content change.

# 2026-09-02 - TASK-348 refresh: preview OAuth fix, main merge, copy trim

- User-reported: clicking "Connect Google Calendar" on the Vercel preview
  failed ("Connection failed"). Diagnosis: the Preview environment still
  pins `GOOGLE_REDIRECT_URI=https://nexus-dash-wheat.vercel.app/...` (a stale
  immutable host that now 308-redirects to production `nexus-dash.app`).
  The init route set state cookies on the preview host, Google redirected to
  the stale host, production ran the callback without cookies, and the flow
  died with `calendar-auth-state-invalid`. The runbook forbids pinning
  `GOOGLE_REDIRECT_URI` in Preview but the resolver honored the pin blindly.
- Fix: `resolveGoogleOAuthRedirectUri` now ignores a pinned
  `GOOGLE_REDIRECT_URI` in preview deployments unless its origin matches the
  request origin; preview callbacks derive from the current request and stay
  consistent with the state cookies. Both OAuth routes
  (`app/api/auth/google/route.ts`, `app/api/auth/callback/google/route.ts`)
  always pass the request origin instead of trying pin-first with fallback.
- Config cleanup is a dashboard action: remove `GOOGLE_REDIRECT_URI` from the
  Vercel Preview environment so preview always derives per-request callbacks
  (stable alias `PREVIEW_AUTH_ORIGIN` remains the tester-facing URL per
  TASK-406).
- Merged `origin/main` into `feature/task-348-personal-calendar-shared-schedule-r4`
  (TASK-327 multi-account connections + ND-365 source identity landed since the
  branch was cut). Kept main's multi-source pagination and per-source warnings,
  TASK-348's write-scope role decoupling, and the merged `writable` response
  field; resolved conflicts in the calendar panel, week grid, event modal,
  calendar service, and route tests.
- User feedback: removed the redundant explanatory copy below the "My
  calendar" header and above the "Connect Google Calendar" button; the
  disconnected state now shows only the connect actions. E2E smoke updated
  to assert the connect button directly instead of the removed text.
- PR #452 came back red after the main refresh: Quality Core failed
  `release:check` ("CHANGELOG.md must include a ## v0.49.0 entry") and E2E
  Smoke failed `nd-365-calendar-event-source-identity` (no "Edit calendar
  event" dialog). Root cause of the E2E failure: the spec mocks
  `/api/calendar/events` without the top-level `writable` field that the
  merged panel now requires (it replaces the dropped `canEdit` prop), so the
  panel treated every event as read-only. Added `writable: true` to the mock;
  the real service response already carries the field.
- Triaged all three Copilot review threads: moved the TASK-348 changelog
  notes into a real `## v0.49.0 - 2026-09-02` entry near the top (deleting
  the duplicate v0.38.0 block), removed the skeleton's explanatory paragraph
  under "My calendar", and aligned the TASK-348 brief Status with
  tasks/current.md. Replied on every thread and resolved all three.
- Full CI green on `0fbca15`: Quality Core, Tenant Isolation, E2E Smoke,
  Container Image, check-name.

# 2026-09-01 - ND-366 Vercel Fluid compute decision and remediation program

- Investigated the Vercel Hobby limit warning against live team telemetry and
  the deployed application: 4h 15m Fluid Active CPU and 314.2 GB-hours Fluid
  Provisioned Memory in 30 days, including 2h 3m CPU and 153.6 GB-hours in the
  latest seven days. Production and Preview both contributed materially.
- Root cause: the global notification SSE route and project activity SSE route
  each stay open for 280 seconds, reconnect, and poll PostgreSQL every second
  per tab. The work repeatedly enters Prisma RLS transactions and runs several
  queries even when nothing changes; hidden and duplicate tabs extend both CPU
  and provisioned-memory consumption. The twice-hourly email dispatch and
  ordinary request volume were minor by comparison.
- The user upgraded `dorian-agaesses-projects` to Vercel Pro for immediate
  continuity. Recorded that Pro is a bounded safety net rather than the fix;
  an assumed 20 CPU-hour month plus the observed seven-day memory pace should
  remain within the plan's monthly usage credit in the dominant `iad1` region.
- Created the Nexus Dash epic `Realtime Efficiency and Vercel Cost Control`
  and tasks ND-366 through ND-375. The sequence covers the architecture record,
  spend/environment controls, transport kill switch, adaptive polling,
  multi-tab coordination, observability, secure Supabase Realtime design and
  implementation, legacy SSE retirement/load testing, and a clean seven-day
  hosting/plan review.
- Accepted direction: keep Vercel during remediation; remove one-second
  DB-polled SSE; use visibility-aware, cross-tab-coordinated adaptive polling
  as the safe baseline; target private Supabase Realtime Broadcast for true
  push; do not migrate hosting or move these streams to Lambda merely to mask
  the workload.
- Published ready PR #476. Repository quality, RLS, Playwright, container, and
  branch-name checks passed; Copilot recommended approval with zero comments.
  Marked ND-366 Done after verifying the epic and all ten tasks through the
  live agent API.

# 2026-08-30 - TASK-378 bounded bulk task operations

- Added `POST /api/projects/{projectId}/tasks/bulk` with create, update
  (partial PATCH semantics), and status operations, capped at 50 per request
  via the new client-safe `lib/task-bulk.ts` constant. Operations execute
  sequentially; each delegates to the existing single-item services and
  enforces the same `task:write` scope and role checks, so failures become
  per-operation results and never roll back siblings. Bulk v1 excludes
  delete; update/status are idempotent while create is not.
- Decision: the shared `MAX_BULK_TASK_OPERATIONS` constant lives in
  `lib/task-bulk.ts` (re-exported by `project-task-service`) because
  `agent-onboarding.ts` is imported by client components — importing the
  service pulled prisma/pg into the client bundle and broke the Turbopack
  build with unresolvable `fs`/`dns` builtins. This client/server boundary
  is noted for future contract constants.
- OpenAPI contract: `TaskBulkRequest` (oneOf create/update/status operation
  schemas), `TaskBulkResult`/`TaskBulkResponse`, a new path, an endpoint
  entry with batch-size and partial-failure notes, and an updated
  `AGENT_LIMITATIONS` entry.
- Validation passed: lint, RLS inventory, 1085 unit/API tests (2 skipped),
  coverage at 91.37% statements / 81.33% branches / 92.2% functions / 91.88%
  lines, production build, release policy `0.44.0` to `0.45.0` (retargeted to `main` after TASK-374 merged at 0.44.0).
- This branch is stacked on `feature/task-374-single-task-status` and must
  retarget to `origin/main` after TASK-374 merges.

# 2026-08-30 - TASK-374 single-task status transition

- Added `POST /api/projects/{projectId}/tasks/{taskId}/status` with a
  `{ status, position? }` payload and a new `moveTaskStatusForProject` service
  that appends to the destination column by default, clamps explicit
  positions, shifts destination tasks deterministically (single `updateMany`
  cross-column, ordered per-row shifts same-column), mirrors the reorder
  service's `completedAt` semantics, and unarchives on move.
- No-op detection returns the current task payload without writes when
  status, position, archive state, and completion date are unchanged.
- The activity event uses the existing `moved` action from the shared
  activity vocabulary instead of introducing a new action value.
- Contract updates: `TaskStatusTransitionRequest`/`TaskStatusTransitionResponse`
  schemas, a new OpenAPI path, an `AGENT_API_ENDPOINTS` entry, and revised
  onboarding guidance pointing single-task moves at this route while keeping
  reorder for full-board ordering.
- Validation passed: lint, RLS inventory, 1073 unit/API tests (2 skipped),
  coverage at 91.37% statements / 81.33% branches / 92.2% functions / 91.88%
  lines, production build, release policy `0.43.0` to `0.44.0` (merged `origin/main` at v0.43.0 after TASK-373/375/376/377/379 landed).
- TASK-378 (bulk operations) will branch from this line and reuse
  `moveTaskStatusForProject` for bulk status operations.

# 2026-08-30 - TASK-377 server-side epic and label filters

- `GET /api/projects/{projectId}/tasks` now accepts optional `epicId` and
  `label` query parameters. The service composes them with AND: epicId is an
  exact match (unknown epic yields an empty list) and label matches
  case-insensitively on whole label values via legacy singular-label equals
  plus quoted-JSON containment on `labelsJson`, so substrings like "Bug" in
  "Bugs" never match.
- The response echoes the effective filters in a `filters` object (nulls
  when absent), documented in `TaskListResponse`. Dashboard callers keep the
  unchanged no-filter behavior.
- Route tests now construct `NextRequest` so `nextUrl.searchParams` is
  populated; service tests assert the composed `where` clauses for
  epic-only, label-only, combined, and empty-value cases; contract tests pin
  the query parameters and the `filters` response schema.
- Validation passed: lint, RLS inventory, 1064 unit/API tests (2 skipped),
  coverage at 91.37% statements / 81.33% branches / 92.2% functions / 91.88%
  lines, production build, release policy `0.42.0` to `0.43.0` (retargeted to `main` after TASK-373/375/376/379 merged; merged `origin/main` at v0.42.0).
- Second-review note captured in a code comment at the `labelsJson`
  containment site: quoted-JSON containment can false-positive when a stored
  label contains an escaped quote; revisit with the TASK-331 vocabulary work.

# 2026-08-30 - TASK-376 complete create response contract

- Aligned the runtime mutation payload with the `TaskRecord` schema by adding
  `completedAt` to `UpdatedTaskPayload` and `loadTaskMutationPayload`, so
  both PATCH and create responses now carry every field the contract
  requires (labels arrived with TASK-373 on this base branch).
- `TaskCreateResponse` now documents `required: ["taskId", "task"]` with the
  task referencing `TaskRecord`, and the previously duplicated inline
  `TaskUpdateResponse` task schema is consolidated into a `$ref` to
  `TaskRecord` so the two can no longer drift apart.
- Route tests that pinned the legacy `{ taskId }`-only create responses now
  mock the canonical `{ task }` service shape, and the three full-payload
  task-update assertions pin `completedAt` explicitly. The runtime defensive
  `{ taskId }` fallback branch stays with a clarifying comment.
- Validation passed: lint, RLS inventory, 1058 unit/API tests (2 skipped),
  coverage at 91.37% statements / 81.33% branches / 92.2% functions / 91.88%
  lines, production build, release policy `0.41.0` to `0.42.0` (retargeted to `main` after TASK-373/375/379 merged; merged `origin/main` at v0.41.0).
- Merge notes: retargeted to `main`; the duplicated inline `TaskUpdateResponse`
  schema was already consolidated into a `$ref` on the base branch line, and the
  CHANGELOG `v0.37.2` heading damaged during the 375 merge was restored here.

# 2026-08-30 - TASK-375 true partial PATCH contract

- Removed the incorrect `required: ["title"]` declaration from the
  `TaskUpdateRequest` OpenAPI schema and documented true partial-update
  semantics per field: omitted fields are preserved, `deadlineDate` null or
  empty clears, an empty `labels` array clears all labels, `epicId` and
  `assigneeUserId` null clear, and an empty `relatedTaskIds` array removes
  all relations. The legacy singular `label` input is marked deprecated in
  favor of `labels`.
- The PATCH onboarding notes now lead with the partial-update behavior. No
  runtime changes: the handler already applies presence-based updates,
  pinned by the existing task-update route tests.
- Added contract assertions in `tests/lib/agent-onboarding.test.ts`
  covering the missing required list, deprecation marker, and per-field
  semantics descriptions so schema drift fails fast.
- Validation passed: lint, RLS inventory, 1058 unit/API tests (2 skipped),
  coverage at 91.37% statements / 81.33% branches / 92.2% functions / 91.88%
  lines, production build, release policy `0.40.0` to `0.41.0` (retargeted to `main` after TASK-373 and TASK-379 merged; merged `origin/main` at v0.40.0).
- Second-review fix: `null` is now the sole documented `deadlineDate` clear
  value; the previous "empty string clears" wording was rejected by
  format-validating clients. Runtime leniency is unchanged.

# 2026-08-31 - Backlog migration to Nexus Dash

- Migrated the full `tasks/backlog.md` content into the Nexus Dash project
  "Nexus Dash" (id `cmteshp27000004jic3pr6wy4`) using the agent API with the
  credentials from `.config/.nd-nexus-dash.env`.
- Created 5 epics (TASK-385, TASK-110, TASK-114, TASK-022, TASK-021) and 246
  tasks. Kanban distribution: 72 Backlog, 2 In Progress (TASK-100, TASK-406),
  172 Done; Backlog order mirrors the old Execution Queue sequencing.
- Each task description carries the original backlog entry (ID, title, status
  string, rationale, dependencies); old section groupings became labels
  (including P0/P1/P2 for the collaboration program); Brief/Report files were
  attached as GitHub raw links.
- Dependencies became Nexus Dash task relations. The API replaces a task's
  full relation neighborhood on PATCH, so relations were written as the
  bilateral closure (deps + dependents) in a final order-independent pass.
- Hit and worked around two product limits discovered during the import:
  epic names are `VarChar(80)` (three names were truncated at word
  boundaries), and task relations are bilateral/replace-semantics.
- Verification pass confirmed the board matches the plan: columns, ordering,
  labels, epic membership, descriptions, attachment links, and the full
  relation closure.
- Follow-up refinement: every task now carries a work-type label
  (`feature`, `fix`, `docs`, `refactor`, `chore`) — delivered tasks use the
  prefix of their merged PR branch, the rest were classified by content
  (TASK-372 stays untyped pending clarification). Task descriptions dropped
  the `Dependencies:` (relations carry it) and `Section:` (the kanban lane
  carries it) lines, and epic descriptions were rewritten as plain text
  because the epic panel does not render rich-text markup.
- Cleanup: removed the old backlog-section labels (Active Runtime
  Remediation, Execution Queue, External UX Feedback, Codex Session
  Feedback, Collaboration Refinement, Deferred) as redundant; the board now
  carries only work-type labels plus P0/P1/P2 priority labels.
- Docs: `agent.md` and `project.md` now state that Nexus Dash is the source
  of truth for task management, with credentials in
  `.config/.nd-nexus-dash.env` and a committed contract template at
  `.nd-nexus-dash.example.env` (real secrets stay in the gitignored
  `.config/` directory).
- `tasks/backlog.md` is replaced by this migration notice; Nexus Dash is now
  the source of truth for backlog tracking.

# 2026-08-30 - TASK-379 agent credential presets without delete

- Added `AGENT_CREDENTIAL_PRESETS` to `lib/agent-access.ts`: Read only,
  Read + write (no delete, recommended and default), and Full access. The
  credential form renders one-click preset chips above the scope grid and
  pre-selects the recommended non-destructive preset for new credentials;
  raw checkboxes remain for advanced editing.
- Onboarding updates: the guide's scope-model card explains the presets and
  the prefer-no-delete rule, and the hosted smoke-test example now ends
  with the archived-task note instead of a `DELETE /tasks/{taskId}` call,
  so routine agent missions no longer grant or exercise `task:delete`.
- No backend changes: the write/delete split is already enforced at the
  service layer, and presets produce vocabulary-ordered scopes accepted by
  the existing credential service.
- Component coverage is static-markup based (no testing-library in the
  repo): preset labels, the Recommended badge, and the default three-scope
  pre-selection are asserted; lib tests validate preset definitions.
- Validation: lint, RLS inventory, 1061 unit/API tests (2 skipped),
  coverage at 91.37% statements / 81.33% branches / 92.2% functions /
  91.88% lines, production build, release policy `0.38.1` to `0.39.0` (merged `origin/main` at v0.38.1 with the calendar-fix and backlog-migration entries kept).
- Playwright: full Chromium suite green (34 passed, 1 skipped). Local e2e
  notes for future runs: `npm run db:local:up` + `npm run db:migrate` first
  (the Playwright webServer starts `next start` directly, which skips the
  dev/start migrate step), truncate `AuthRateLimitBucket` when repeated
  runs hit the durable password-reset throttle, set
  `OUTBOUND_EMAIL_DELIVERY_MODE=disabled` to avoid live email attempts, and
  set `NODE_ENV=test` per the local-validation runbook so production-mode
  trusted-origin resolution accepts the localhost requests.

# 2026-08-30 - TASK-407 public privacy policy implementation

- Audited the runtime before drafting disclosures: social identity connections
  are separate from optional Calendar authorization; Calendar requests only
  `https://www.googleapis.com/auth/calendar.events`; event details are fetched
  on demand; and access/refresh tokens are encrypted before persistence.
- Added a public `/privacy` route with canonical production metadata and
  disclosures for account/workspace data, purposes, service providers,
  retention, deletion requests, security, user choices, and contact.
- Added the affirmative Google API Services User Data Policy Limited Use
  statement, the authoritative policy link, and the Google connected-app access
  management link. The policy does not claim an in-product disconnect or
  account-deletion control that NexusDash does not currently provide.
- Linked the policy from the public auth homepage and added unauthenticated,
  Google-disclosure, navigation, and mobile-overflow Playwright coverage.
- Applied the UI/UX design-system guidance using the existing NexusDash visual
  language, visible focus states, reduced-motion-safe transitions, responsive
  reading width, and a desktop-only sticky section index. Visual QA passed at
  390x844 and 1440x1000.
- Local validation passed: lint, RLS inventory, 1,055 unit/API tests with two
  skipped, coverage at 91.37% statements / 81.33% branches / 92.2% functions /
  91.88% lines, production build, and two focused Playwright tests.
- The production build used process-local non-secret placeholders because the
  checkout intentionally contains no usable database or production signing
  secrets; no local, GitHub, Vercel, or Google Cloud secrets were modified.
- Prepared product release `v0.38.0` with a matching changelog entry and opened
  PR #463 at commit `9955e16`.
- Preview workflow run `33278777919` explicitly fetched and checked out
  `feature/task-407-public-privacy-policy`, validated deployment identity and
  readiness, assigned/verified the stable Preview alias, and published immutable
  URL `https://nexus-dash-md7838l2c-dorian-agaesses-projects.vercel.app`.
- Both focused privacy-policy Playwright tests passed against that immutable
  Preview URL. Required PR checks/review and merge remain pending.
- A follow-up Preview for the evidence-only commit passed immutable deployment
  identity/readiness but hit an existing read-after-write race when immediately
  verifying the stable alias. Direct checks seconds later confirmed both URLs
  on revision `0e3e05e`; no product or secret change was needed.
- Final exact-branch workflow run `33279072092` completed cleanly for `0e3e05e`,
  including stable-alias verification, and published immutable URL
  `https://nexus-dash-qv707rgek-dorian-agaesses-projects.vercel.app`; both
  focused Playwright tests passed against it.
- PR #463 passed Quality Core, Playwright E2E, PostgreSQL tenant isolation,
  container-image, branch-name, and release-policy checks. GitHub generated no
  Copilot review or inline feedback during the monitored review window, leaving
  no review threads to triage before the authorized merge.

# 2026-08-25 - TASK-406 stable Preview OAuth alias remediation

# 2026-08-30 - TASK-373 agent task API labels contract

- Started the agent API improvement program (TASK-373..379) from the approved
  plan: stacked PRs for dependent tasks (375/376/377 on 373's branch, 378 on
  374's branch), proceeding without the pending TASK-331 capability vocabulary
  because the write/delete scope split and epic/label models already exist.
- Added the canonical `labels: string[]` field to every agent task read
  response: the GET /tasks list serializer and the shared
  `loadTaskMutationPayload` used by both PATCH and create responses, resolved
  through the existing `getTaskLabelsFromStorage` helper so API output matches
  the Kanban UI's label resolution. Legacy `label`/`labelsJson` stay for
  compatibility and are marked `deprecated` in the OpenAPI `TaskRecord` and
  `TaskUpdateResponse` schemas.
- Covered empty, single, multi-label, and legacy-fallback serialization in the
  task-create route tests, updated the exact-response assertions in
  task-update and agent-project-routes tests, and added OpenAPI contract
  assertions for the labels shape and deprecation markers.
- Environment notes: fresh worktrees need `npm install` plus the documented
  local env placeholders (DATABASE_URL, DIRECT_URL, AGENT_TOKEN_SIGNING_SECRET,
  RESEND_API_KEY, STORAGE_PROVIDER). The worktree checkout produced CRLF line
  endings that broke the `validate-supabase-project-ref` script test in
  vite-node; converted that script to LF (no content diff) and future
  worktrees will set `core.autocrlf false` at creation.
- Validation passed: lint, RLS inventory, 1057 unit/API tests (2 skipped),
  coverage at 91.37% statements / 81.33% branches / 92.2% functions / 91.88%
  lines, production build, release policy `0.39.0` to `0.40.0` (merged `origin/main` at v0.39.0; version re-derived after the 379 merge).

- Reproduced the provider failure from the immutable TASK-326 Preview: GitHub
  rejected its per-deployment callback because the Preview OAuth application is
  registered against the long-lived static test URL.
- Confirmed the static alias had become unsafe only because it still targeted a
  historical Production deployment; removed that stale assignment while the
  remediation was prepared.
- Kept TASK-370's immutable deployment validation as the source of truth and
  added a post-validation step that assigns the static alias only to the exact
  verified Preview deployment, then verifies the alias target and readiness.
- Added exact `PREVIEW_AUTH_ORIGIN` request-origin and startup validation so the
  registered alias works for OAuth without trusting arbitrary Preview aliases.
- Local validation passed: lint, RLS inventory, 1,052 unit/API tests with two
  skipped, coverage at 91.37% statements / 81.33% branches / 92.2% functions /
  91.88% lines, production build, release policy, and workflow YAML parsing.
- Opened PR #448 and deployed commit `8df7e1c` through workflow run
  `32843605455`. The run validated immutable Preview
  `nexus-dash-7ykoau18s-dorian-agaesses-projects.vercel.app`, assigned the
  static test alias, and verified both hosts report Preview revision `8df7e1c`
  with database readiness.
- The initial unauthenticated GitHub probe continued to `/login` before GitHub
  validated the callback. The user's authenticated smoke correctly showed the
  callback remained unassociated: TASK-370 had removed the explicit redirect
  and unintentionally changed GitHub's path from the registered
  `/api/auth/callback/github` route to `/api/auth/oauth/github/callback`.
- Preserved GitHub's registered legacy path when deriving redirects from the
  stable Preview origin. Social Google retains `/api/auth/oauth/google/callback`
  because `/api/auth/callback/google` is the separate Calendar OAuth handler.

# 2026-08-24 - ChatGPT and Codex connector Epic added to backlog

- Integrated the attached ND-MCP plan as non-executable TASK-385 with a
  dedicated Epic brief and twenty focused delivery tasks, TASK-386 through
  TASK-405.
- Preserved the proposed remote Streamable HTTP MCP, OAuth 2.1, shared-service,
  read/write tool, no-delete v1, private-plugin, test/evaluation, preview,
  production, and operations workstreams.
- Verified the cited official OpenAI documentation for stable HTTPS MCP
  endpoints, Streamable HTTP, OAuth 2.1/PKCE metadata requirements, Developer
  mode testing, confirmations, and current plugin surfaces. Kept account,
  workspace, mobile, and Codex availability behind TASK-386 rather than
  assuming universal access.
- Copilot review made project discovery and paginated comment reads explicit,
  added the Epic Definition of Done, and moved the exercised operations runbook
  ahead of production rollout so revocation and rollback are real gates.
- A follow-up review made TASK-386's availability evidence dated and
  reproducible with explicit revalidation triggers, and added runtime
  assumptions plus a branch/preview/runbook-backed validation contract to the
  Epic brief.
- The final safety pass defined relation add/remove preservation, sanitized and
  bounded evaluation evidence, server-enforced confirmation intents for
  sensitive writes, and least-privilege v1 scopes limited to exposed tools.
- Dependency review added a membership-filtered project-discovery capability,
  made scope mapping precede plugin packaging, placed evaluation retention
  policy before artifact collection, and kept connector quotas in TASK-397
  without reactivating the broader deferred TASK-064 baseline.
- Release-safety review made `/mcp` disabled by default and fail closed until
  OAuth enforcement is active, and added `tasks/current.md` to the Epic's
  explicit completion tracking.
- Authorization review made TASK-402 the sole activation gate, defined the
  discovery-to-project-bound grant exchange and multi-project consent model,
  required immediate invalidation of issued access tokens, and added pre-auth
  abuse limits for public OAuth and metadata endpoints.
- Final thread triage made Epic completion conditional on TASK-386-supported
  surfaces, added signed discovery/project token-use claims with cross-project
  replay rejection, and independently gated sensitive write tools until the
  server-enforced confirmation flow is active.
- Docs-only planning change; no connector or runtime behavior was implemented.

# 2026-08-24 - Codex session feedback added to backlog

- Captured thirteen submitted feedback points as fourteen focused follow-ups,
  TASK-371 through TASK-384, under a new `Codex Session Feedback Refinement Program`
  section in `tasks/backlog.md`.
- Added a backlog task for screenshot attachments in task descriptions/comments
  and preserved the submitted `dd` item verbatim with an explicit clarification
  gate.
- Converted the agent-session feedback into focused API tasks covering a
  canonical labels array, single-task status transitions, true partial PATCH,
  complete create responses, server-side epic/label filters, bounded bulk
  operations, non-delete credential presets, and Epic-driven task labels. The
  filters and bulk operations are separate tasks because their API contracts
  and acceptance concerns are independent.
- Added two Kanban refinement tasks: a responsive bounded-height board with
  independently scrollable lanes, and a search/filter surface spanning task
  titles, descriptions, comments, labels, and clickable label chips.
- Added a focused bug task to diagnose and fix stale Epic task counts after
  task creation, linking, unlinking, or reassignment without requiring a no-op
  Epic edit/save; sequenced the broader cross-client realtime work after it.
- Added an independently executable Kanban Epic filter covering one or more
  Epics, unassigned tasks, clear state, result counts, filtered drag-and-drop,
  and future composition with search and label filters.
- Copilot review aligned the partial PATCH and create-response entries with
  behavior that already exists at runtime, replaced an undefined Kanban
  dependency, and kept Kanban search independently executable from lane
  scrolling.
- Docs-only backlog grooming; no runtime behavior changed.

# 2026-08-20 - TASK-370 preview isolation validated

- Removed stale Preview `NEXTAUTH_URL` and OAuth redirect overrides from
  Vercel/GitHub configuration, left Production auth settings unchanged, and
  pinned Preview and Production to their distinct expected Supabase refs.
- Workflow run `32313383142` explicitly checked out
  `fix/task-370-preview-auth-isolation`, validated staging migrations and the
  immutable Vercel Preview identity, reported runtime revision `bf91a06`,
  confirmed database readiness, and published
  `https://nexus-dash-h1s18isxe-dorian-agaesses-projects.vercel.app`.
- The deployed Chromium isolation case passed signup, logout, and subsequent
  signin with a generated staging account while remaining on the immutable
  preview origin. This also exercised the staging database so it remains
  active.
- Local validation passed lint, RLS inventory, 1,048 unit/API tests with 2
  skipped, coverage (91.37% statements, 81.33% branches, 92.20% functions,
  91.88% lines), production build, and focused deployment/auth suites. The
  repository-wide local Playwright command built and passed its five
  DB-independent cases but could not run 27 DB-backed cases because local
  PostgreSQL was unavailable at `127.0.0.1:5432`; the same CI Playwright suite
  passed with its PostgreSQL service.
- Copilot completed its initial review with one actionable test-isolation
  comment. Environment restoration now deletes originally absent variables
  instead of writing the string `undefined`, and the focused seven-test suite
  passes.

# 2026-08-20 - TASK-370 preview auth/database isolation diagnosis

- The reported URL
  `nexus-dash-dorianagaesse-3732-dorian-agaesses-projects.vercel.app` is a
  mutable alias currently attached to a Vercel `production` deployment created
  on 2026-08-09, so testing it exercised production data. The current manual
  workflow runs for `main`, TASK-342, and TASK-356 emitted different immutable
  URLs whose Vercel target is `preview` and whose logs show the requested refs
  were checked out.
- Vercel Preview and Production use distinct Supabase refs (`dikde…` and
  `ixhy…` respectively), but Preview still had `NEXTAUTH_URL` pinned to the
  stale alias. TASK-370 removes that static preview-origin dependency, adds an
  expected-project-ref deployment pin, and makes preview artifact publication
  contingent on target/revision/environment/database-readiness validation.
- Focused regression validation passed: 4 files, 88 tests covering request
  origin selection, environment validation, health metadata, and migration
  project-ref validation.
# 2026-08-16 - TASK-326 review refreshed after TASK-325 merge

- Merged TASK-325 through PR #418, retargeted PR #419 to `main`, and merged the
  current base into `feature/task-326-calendar-ownership` without changing the
  ownership or disconnect contracts.
- Reviewed active-only credential access, fail-closed disconnect ordering,
  provider revocation recovery, lazy token encryption, project summary context,
  and cross-user RLS coverage against the current service architecture.
- Advanced the feature version from `0.37.0` to `0.38.0` because current `main`
  already owns `0.37.0`. Added 44px confirmation controls and recovery copy that
  does not claim local revocation succeeded when the request fails early.
- Local validation passed: 171 focused Calendar/ownership tests, 1,048 full-suite
  tests with two expected skips, coverage at 91.42% statements / 81.33%
  branches, lint, RLS inventory, version policy, and production build.
- The local real-RLS rerun is unavailable because Docker Desktop is not running;
  the required GitHub PostgreSQL RLS job remains the authoritative refreshed
  matrix for this review.

# 2026-08-09 - TASK-348 Phase 1: relabel personal Google Calendar overlay and decouple from project editor role

- TASK-336's multi-user audit named the project Calendar panel as a P1
  collaboration gap. The integration is correctly user-owned (the Google
  token belongs to the signed-in user and events come from their personal
  calendar), but the panel was presented as if it were a shared project
  module: a viewer could not create an event in their own Google Calendar
  while looking at a project, the header just said "Calendar", and editor
  role was gating mutation of the user's private calendar in a way that
  suggested shared ownership.
- Phase 1 of TASK-348 ships the user-visible fix without waiting for the
  shared schedule design. The full shared schedule is captured in the new
  ADR (`adr/task-348-shared-schedule-contract.md`) and stays queued behind
  TASK-337 (project actor identity) and TASK-331 (capability model).
- Renamed the dashboard surface consistently across
  `components/project-calendar-panel.tsx`,
  `components/project-dashboard/calendar-summary-stat-card.tsx`,
  `components/calendar-panel/calendar-event-modal.tsx`, and
  `app/projects/[projectId]/project-calendar-panel-section.tsx` so the
  section header, the skeleton header, the stat card, and the modal all
  say "My calendar" / "personal event" with explanatory copy that names
  the integration as an overlay on the signed-in user's private Google
  Calendar. The "New event" affordance, the in-event-card pencil, and the
  modal submit are now reachable for any signed-in project member whose
  Google credential exposes the calendar write scope.
- Dropped `ProjectCalendarPanel`'s `canEdit` prop and the matching editor
  gating in `app/projects/[projectId]/page.tsx` so the visibility of the
  personal-calendar mutation affordances is no longer projected through the
  project editor role. The user-scoped Google write scope is the only
  authorization to mutate the user's private calendar.
- Downgraded `minimumRole: "editor"` to `minimumRole: "viewer"` in
  `lib/services/calendar-service.ts` for `createCalendarEvent`,
  `updateCalendarEvent`, and `deleteCalendarEvent`. Project access is only
  required so the dashboard can scope the request to a project the caller
  can see; the authorization to mutate the user's private calendar is the
  user's own Google write scope.
- Tests updated: `tests/api/calendar-events.route.test.ts` now has a
  `POST allows a viewer with Google write scope to mutate their personal
calendar` case; `tests/api/calendar-event-id.route.test.ts` has parallel
  `PATCH` and `DELETE` viewer-success cases that also assert the
  `minimumRole: "viewer"` argument to `requireProjectRole`. The
  `tests/e2e/smoke-project-task-calendar.spec.ts` smoke uses the new "My
  calendar" copy and the new disconnect-state copy.
- Logged the decision in `adr/decisions.md` (2026-08-09 entry) and pointed
  to `adr/task-348-shared-schedule-contract.md`, which describes the
  future NexusDash-owned shared schedule (artifact model, task-337 actor
  contract, task-331 capability vocabulary, task-340 history surface,
  optional external-calendar sync). The shared schedule ADR is intentionally
  sequenced behind TASK-337 and TASK-331 so the implementation can reuse
  the shared actor and capability vocabularies instead of inventing
  parallel ones.

# 2026-08-08 - TASK-330 assignee control rebuilt as inline Participants-style chip

- User feedback after the initial accountability ship called the previous
  assignee `<select>` "shit": it forced every todo onto two stacked rows,
  pushed the todo list off the participant card on mobile, and broke visual
  parity with the rest of the meeting UI.
- Replaced `MeetingTodoAssigneeSelect` in
  `components/meeting-todos/meeting-todo-actor-control.tsx` with a new
  `MeetingTodoAssigneeChip` (editable) and `MeetingTodoAssigneeChipReadonly`
  in `components/meeting-todos/meeting-todo-assignee-chip.tsx`. The chip
  reuses the same `UserAvatar`/`AgentAvatar` components and
  rounded-pill geometry as the meeting Participants field
  (`h-7 w-7` avatar, `border-border/70 bg-muted/40`, `text-xs font-semibold`)
  so users see one identity vocabulary across the project surface.
- The chip lives on the same row as the todo content: the `TodoRow` and the
  meeting-detail todo row now wrap completion checkbox, content, and
  assignee in a single `flex flex-wrap items-center gap-x-2 gap-y-2` row,
  removing the bordered `grid-cols-[minmax(0,1fr),minmax(12rem,0.8fr)]`
  divider that previously separated the two halves.
- The popover opens via `createPortal` to `document.body`, lists
  "Unassigned" / "Project members" / "Project agents" with check marks,
  closes on outside pointer-down and Escape, repositions on resize/scroll,
  and exposes `data-meeting-todo-assignee-chip="true"` and
  `data-needs-reassignment="true"` for testing.
- Added `tests/components/meeting-todo-assignee-chip.test.tsx` (5 cases:
  unassigned placeholder, assigned display, inactive reassignment flag,
  popover open + selection, readonly variant). Updated
  `tests/e2e/project-meeting-todos.spec.ts` to drive the chip via
  `[data-meeting-todo-assignee-chip='true']` plus the listbox role, and to
  assert the chip's `boundingBox` vertically overlaps the todo content
  `boundingBox` to lock the same-line layout into the smoke.
- Validation passed: lint, `npm run rls:check`, 1036 unit/API tests with
  2 skipped, coverage 91.37% statements / 81.33% branches / 92.2%
  functions / 91.88% lines, production build, and the focused
  `tests/e2e/project-meeting-todos.spec.ts` plus the related task-329 and
  task-351 browser specs. Playwright screenshots at
  `.tmp/task332-screenshots/` (iphone-14-pro-light/dark and
  desktop-sidebar) confirm the chip sits on the same row as the todo
  content in mobile light/dark and desktop sidebar views.

# 2026-08-08 - External UX feedback refinement program added to backlog

- Reviewed an external UX feedback pass covering 16 points across auth flows,
  sidebar/navigation, account settings, project hub copy, context card
  attachments, realtime refresh, modal patterns, roadmap discoverability, and
  overview density.
- Added a new `### External UX Feedback Refinement Program (External Review)`
  section to `tasks/backlog.md` directly below the execution queue, with 13
  concrete follow-up tasks (TASK-357 through TASK-369) covering verify-email
  status page polish with auto-redirect, sidebar workspace label
  deduplication, real tabs on account settings, Developers surface collapsible
  sections with uniform layout, bug/feedback diagnostics copy clarity, Inbox
  vs Notifications naming unification, /projects copy tightening, modal title
  vs primary button separation, project edit Cancel affordance, context card
  link auto-confirm plus mobile polish, epic live refresh on task and epic
  mutations, task comment vs Save changes button distinction, and roadmap
  first-time discoverability.
- Three feedback items noted as already covered rather than re-tasked:
  meeting-todos panel movement (TASK-353/TASK-332) and collapsible sidebar
  plus overview sub-nav (TASK-110 modular dashboard personalization epic).
- Docs-only change; no code or validation suite run per agent.md guidance.

# 2026-08-08 - Defensive calendar credential fetch (preview 1277004625)

- Preview deployments of `feature/task-330-meeting-todo-assignees` failed every
  `/projects/[id]` render with Next.js error digest `1277004625` (and
  `2548249264` after redeploy). Vercel function logs were the only signal:
  responses returned 200 while the body carried `PrismaClientKnownRequestError`
  `P2021` — `The table public.GoogleCalendarCredential does not exist in the
current database` — from `prisma.googleCalendarCredential.findUnique()` in
  `getProjectSummaryById`.
- Root cause is missing schema in the staging database that backs the preview
  runtime. `MIGRATION_DATABASE_URL` and `DATABASE_URL` are deliberately
  separate secrets, and the migration history (baseline + every TASK-* follow
  up) does create the table; whatever drift produced the absence is not
  reachable from this branch.
- Decoupled the calendar credential lookup from the main stats `Promise.all`
  in `lib/services/project-service.ts` and wrapped it in a small
  `safeFindCalendarCredential` helper that swallows Prisma `P2021` (`Table
Does Not Exist`) and returns `null`, leaving every other Prisma error to
  propagate. `isCalendarConnected` already degraded to `false` on null, so
  project pages render correctly even if the calendar table is missing; other
  calendar flows still require the table and surface a real error.
- Added two unit tests in `tests/lib/project-service.test.ts`: the missing
  table path returns the summary with `isCalendarConnected: false`, and any
  non-`P2021` error still propagates. All 11 tests in that file pass; full
  `npm test` is 936 passing / 1 skipped, with 13 pre-existing integration
  files failing only because the workstation has no `DATABASE_URL`.
# 2026-12-30 - LB12 Google Calendar default disconnect

- Bound provider revocation and local cleanup to the same user's original
  default connection. A later selection or reconnect survives cleanup.
- Reproduced the default switch, missing default and transient database error
  cases. All 36 focused Calendar and account service and route tests passed,
  including corrupt refresh token and reconnect coverage.

# 2026-08-06 - TASK-327 multi-account Calendar connections implemented

- Replaced the singular credential schema with data-preserving, directly user-
  owned Calendar connections, sources, and preferences. Added composite owner
  keys, forced RLS, legacy identity/source/preference adoption, and isolation
  coverage across all three tables.
- Added the provider adapter, Google OpenID identity and CalendarList scopes,
  stable `sub` identities, add/reconnect mismatch handling, discovery sync,
  per-connection disconnect, and preference APIs while retaining the singular
  settings compatibility facade.
- Added bounded four-source live aggregation, 1,000-event pagination limits,
  one transient read retry, deterministic ordering, partial-source warnings,
  source metadata, and origin-locked non-retried mutations.
- Rebuilt Settings as responsive account cards with accessible Calendar
  selection, one writable target, refresh/reconnect/disconnect recovery, 44px
  controls, and focused client state. Updated the project Calendar surface with
  source-aware creation, read-only locking, warning states, and collision-safe
  event keys.
- Validation: Prisma migration applied successfully to PostgreSQL; lint and RLS
  inventory passed; 151 test files / 1,032 tests passed (two expected skips);
  coverage passed at 91.60% statements and 81.21% branches; production build
  passed; the expanded NOBYPASSRLS matrix passed; all 32 existing Playwright
  tests plus the focused TASK-327 responsive/keyboard/theme test passed.
- Pending external acceptance: two authorized Google test accounts are required
  to exercise live OAuth, CalendarList, CRUD, reconnect, and single-account
  disconnect. No account credentials or interactive session were available in
  the workspace.
- Review: addressed and resolved all three initial Copilot threads by scoping
  compatibility targets to the default writable connection, removing N+1 RLS
  transactions, and aligning the client warning contract. Focused regression
  tests and lint passed.
- Final reviewed preview: workflow run `31099193559` explicitly checked out
  `feature/task-327-calendar-connections` at `797534c`, applied the migration,
  and deployed `https://nexus-dash-74qj9r5kj-dorian-agaesses-projects.vercel.app`.
  The external preview Playwright entry walkthrough passed 5/5 Chromium tests.

# 2026-08-06 - TASK-326 Google Calendar ownership hardening completed

- Made Calendar credential reads, refreshes, and target changes active-only,
  added lazy encryption for legacy plaintext values, and made encryption
  mandatory whenever Calendar OAuth is configured outside tests.
- Replaced target reset over `DELETE` with an authenticated-user-only,
  idempotent disconnect that revokes upstream when possible and always removes
  local tokens. Preserved target reset through `PATCH`.
- Added accessible disconnect/recovery UI, configurable pending confirmation
  copy, and repaired project Calendar summary requests by supplying `projectId`.
- Expanded unit/API/component coverage and the real PostgreSQL RLS matrix for
  two-user Calendar credential isolation and forged cross-user operations.
- Validation: lint and RLS inventory passed; 147 test files passed with 1,031
  tests (two expected skips); coverage passed at 91.42% statements and 81.33%
  branches; production build passed; PostgreSQL RLS setup/matrix passed; full
  Playwright passed 32/32 Chromium tests.
- Preview: workflow run `31096210298` explicitly checked out
  `feature/task-326-calendar-ownership` at `e899238`, deployed
  `https://nexus-dash-lvexl0fhe-dorian-agaesses-projects.vercel.app`, and the
  external preview Playwright entry walkthrough passed 5/5 Chromium tests.

# 2026-08-06 - TASK-325 Google Calendar integration audit completed

- Audited Google Calendar OAuth, credential storage and RLS, token lifecycle,
  account settings, project surfaces, event CRUD, tests, and deployment at
  baseline `a632a19`.
- Confirmed the current-user ownership boundary is sound, while identifying
  missing disconnect/revocation enforcement, a broken summary request,
  optional local token encryption, unverified calendar IDs, singular connection
  constraints, private-project UX ambiguity, and provider/RLS test gaps.
- Published the audit and decision-complete TASK-326/TASK-327 briefs. TASK-348
  remains the owner of personal-calendar versus shared-project scheduling.
- Validation: focused Calendar suite passed 9 files / 76 tests; `npm run
rls:check` passed; documentation diff checks passed.

# 2026-08-06 - TASK-330 meeting-todo accountability completed

- Added durable human/agent creator, optional assignee, and completer provenance
  to meeting todos, including display snapshots and visible inactive/revoked
  responsibility states. Existing todos are backfilled from their meeting-note
  creator, while note edits preserve unchanged todo IDs and history.
- Added service-enforced assignment eligibility, agent `task:read`/`task:write`
  meeting endpoints, human/agent completion attribution, project-wide
  responsibility filters, and assignee-targeted overdue reminders that never
  fall back to note creators or agent owners.
- Added accessible assignment controls and identity treatment across meeting
  detail, the project Todos page, and quick views, with responsive light/dark
  browser coverage at mobile and desktop widths.
- Applied migration `20260806120000_task330_meeting_todo_accountability` to the
  configured database and a disposable local PostgreSQL database. The real
  least-privilege RLS matrix passed after provisioning its `NOBYPASSRLS` runtime
  role.
- Addressed the initial Copilot review by preserving inactive assignments during
  unrelated note edits, assigning stable delimiter-safe IDs to deleted actor
  snapshots, and restoring the feature-PR documentation boundary for
  `README.md` and `project.md`.
- Validation passed: ESLint; Prisma format, validation, generation, and migrate
  deploy; RLS inventory and real isolation matrix; 1,029 tests across 147 files
  with two intentional skips; coverage at 91.37% statements, 81.33% branches,
  92.20% functions, and 91.88% lines; production build; and the focused
  Playwright meeting-todo flow in 35.1 seconds.
- Released as feature version `0.37.0`; the branch version-policy check passes
  against `origin/main` (`0.36.0`).

# 2026-08-06 - TASK-330 meeting-todo accountability started

- Created dedicated worktree `nexus_dash_task330` from `origin/main` on
  `feature/task-330-meeting-todo-assignees` and activated the task brief.
- Confirmed TASK-337's universal project-actor foundation is still pending.
  Scoped a narrow reusable meeting-todo actor contract so TASK-330 can deliver
  human/agent assignment and provenance without absorbing unrelated artifact
  ownership work.
- Defined explicit inactive-assignee behavior, URL-backed responsibility views,
  service-enforced assignment eligibility, and reminder delivery only to active
  human assignees rather than implicit creators or agent owners.
- Applied the UI/UX quality guidance for labeled native controls, keyboard and
  focus behavior, semantic status text, responsive layouts, and 44px touch targets. plus overview sub-nav (TASK-110 modular dashboard personalization epic).
- Docs-only change; no code or validation suite run per agent.md guidance.

# 2026-08-06 - Execution backlog reconciled after recent merges

- Audited the execution queue against first-parent Git history and GitHub merge
  state. TASK-335, TASK-341, and TASK-349 through TASK-355 no longer represent
  executable work and were moved to the completed ledger.
- Recorded TASK-355 as reverted because PR #416 restored the seven-day policy
  after PR #414's temporary 24-hour experiment.
- Cleared the merged TASK-354 current-task brief without selecting a new
  implementation task; TASK-100 remains first in the execution queue.
- Renumbered the unrelated, unstarted meeting-stewardship follow-up from the
  duplicate TASK-341 to TASK-356 and updated its dependent queue reference.

# 2026-08-05 - Restore seven-day meeting-todo grace and finish PR #416

- Product direction reversed the temporary TASK-355 24-hour policy and restored
  the established seven-day meeting-todo overdue grace.
- Kept the useful TASK-355 consistency refactor: the dispatcher still derives
  from `MEETING_TODO_OVERDUE_GRACE_DAYS` and uses the same rolling threshold as
  UI consumers. Removed all one-day runtime behavior, copy, metadata, and
  boundary expectations rather than retaining a fallback path.
- Audited PR #416 and confirmed the active navigation count is absent from
  `main`, so closing the PR would remove the feature. Kept PR #416 as the
  delivery path.
- Copilot's only unresolved thread correctly identified unnecessary historical
  meeting-note loading. Filtered the relation to meetings with incomplete
  actions and selected filtered database counts instead of action identifiers.
- Validation passed: 60 focused policy/summary/notification tests, the complete
  suite (1,020 passed, 2 skipped), lint, RLS inventory, production build,
  release policy (`v0.35.2` to `v0.36.0`), and `git diff --check`.

# 2026-08-05 - TASK-355 meeting-todo overdue grace investigation

- User reported that a todo created from a meeting note dated today (or
  yesterday) does not surface as "Overdue" in the project Todos page.
- Investigated `lib/meeting-todo.ts`, the projection in
  `lib/services/project-meeting-todo-service.ts`, and the notification
  dispatcher in `lib/services/project-notification-email-service.ts`. The
  seven-day grace period (`MEETING_TODO_OVERDUE_GRACE_DAYS`,
  `MEETING_TODO_OVERDUE_DAYS`) is applied consistently across every
  consumer and matches the documented policy in `project.md` and the
  TASK-354 brief. There is no data-flow defect.
- Opened GitHub issue #413 to capture the four candidate fixes and the
  decision that a per-todo due date (option 4) and a no-grace rule
  (option 2) are out of scope for this change.
- Product decision (via AskUserQuestion): reduce the grace period from
  seven days to one day everywhere it is applied.
- Implemented across `MEETING_TODO_OVERDUE_GRACE_DAYS`,
  `MEETING_TODO_OVERDUE_DAYS` (now derived from the same shared
  constant), the user-facing reminder copy, the dashboard helper copy,
  and the unit/service/notification-dispatcher tests.
- Copilot review (commit `debdfc4`) flagged a real semantic drift: the
  dispatcher candidate query used calendar-date midnight boundaries
  while the UI uses precise `now - scheduledAt ≥ 24h` math. With a
  seven-day grace the drift was at most seven hours; with a one-day
  grace it could be nearly a full day, meaning a meeting scheduled
  yesterday evening could be picked up by the dispatcher before the UI
  marked it overdue. Switched the dispatcher threshold to a rolling
  cutoff (`note."scheduledAt" <= now - grace*24h`) and aligned the
  reminder body string with the helper copy so the user-visible
  behavior stays consistent.
- Validation: `npm run lint`, `npm run rls:check`, `npm test` (1,007
  tests), `npm run test:coverage` (91.37% statements / 81.33%
  branches / 92.2% functions / 91.88% lines), `npm run build`, and
  `npm run release:check` all green. PR #414 CI (Quality Core, Tenant
  Isolation, E2E Smoke, Container Image) also green.
- Release: bumped to v0.35.1 (patch) and added a `v0.35.1 - 2026-08-05`
  CHANGELOG entry covering the grace change and the dispatcher
  consistency fix.
- Branch: `fix/task-355-meeting-todo-overdue-grace`; PR:
  [#414](https://github.com/dorianagaesse/nexus_dash/pull/414);
  closes [#413](https://github.com/dorianagaesse/nexus_dash/issues/413).

# 2026-08-05 - TASK-353 symmetric trigger animation follow-up

- Corrected the Todos entrance after product feedback showed that the latest
  close animation returned to the floating trigger but opening still appeared
  from the viewport center.
- Added a matching panel-specific entrance keyframe and capture the current
  floating-trigger center before both open and close, so the panel now travels
  between that trigger and its initial or remembered bounded position in both
  directions.
- Prevented the entrance animation from masking later keyboard/drag transforms
  and paused containment until its 220 ms travel completes, avoiding position
  corruption from measuring an in-flight scaled panel.
- Extended the PostgreSQL-backed Chromium regression to prove the early opening
  frame is closer to the trigger than the final panel frame while retaining
  exit direction, resize containment, keyboard movement, and reopen-position
  coverage.

# 2026-08-04 - TASK-353 product-feedback refinement

- Took over the existing TASK-353 work on PR #411 in its dedicated worktree and
  re-read the repository execution, project, runtime, task, backlog, and journal
  context before changing the implementation.
- Confirmed that the first pass used modal Radix behavior: it trapped focus,
  made the page inert, and rendered a dark blurred overlay despite the panel's
  movement support.
- Switched only the desktop Todos surface to modeless dialog behavior, removed
  the overlay and blur, kept outside pointer/focus interactions from dismissing
  it, and retained Escape/explicit close, movement, containment, todo actions,
  source-meeting navigation, and the mobile route.
- Added component and browser regression coverage for modeless semantics and
  using an underlying project text field while the Todos panel remains open.
- Merged current `origin/main` after TASK-335 landed, preserved its `v0.34.0`
  release history, and advanced TASK-353 to `v0.35.0` without replacing the
  existing ready-for-review PR.
- Focused component coverage, full repository lint, RLS inventory, 1003 tests,
  coverage thresholds, the production build, all 32 Playwright scenarios, and
  release checks passed against an isolated PostgreSQL 16 database.
- Generated and visually reviewed final 1280 px light/dark captures under
  `.tmp/task353-modeless-panel/`; the project page remains undimmed and the
  search field, controls, and surrounding context stay visibly available.
- Applied the follow-up interaction feedback by removing the full-width drag
  strip and making the complete panel surface draggable. A movement threshold
  preserves ordinary todo clicks, a post-drag click guard prevents accidental
  completion or navigation, and the compact header control retains the
  keyboard arrow-key alternative.
- Re-ran the focused component suite, lint, RLS and release checks, production
  build, 1003-test unit suite, coverage thresholds, and all 32 Chromium
  scenarios. The browser regression starts its pointer drag on an interactive
  todo title and verifies movement without opening the source meeting.
- Removed the visible explanatory paragraph beneath `Meeting todos` while
  retaining a concise screen-reader-only dialog description. Replaced the
  generic close keyframe with a panel-specific transform that calculates the
  current floating-trigger center before dismissal, eliminating the sideways
  exit motion.
- Stopped resetting the bounded transform on close or reopen. Focused and
  browser regressions now verify that reopening restores the previous panel
  coordinates and that an in-progress close frame is measurably nearer the
  floating `Todos` trigger.

# 2026-08-03 - TASK-353 movable meeting-todos modal

- Started from merged `origin/main` in the dedicated
  `feature/task-353-movable-meeting-todos-modal` worktree, then committed and
  pushed the acceptance criteria and detailed interaction brief before
  implementation.
- Applied UI/UX Pro Max guidance for a dense productivity dashboard: use one
  compact labeled Lucide entry, preserve semantic theme tokens and visible
  focus, provide 44 px controls and a keyboard alternative to dragging, keep
  motion transform-only/reduced-motion-safe, and verify both themes plus
  responsive containment.
- Replaced the expanded/collapsible desktop meeting-todo table with a
  bottom-right `Todos` trigger whose accessible name exposes open and overdue
  counts. TASK-332's route-backed mobile destination remains unchanged.
- Built the aggregate on the shared Radix dialog foundation for named modal
  semantics, focus containment, Escape/outside dismissal, and trigger focus
  restoration. Source navigation closes this modal before opening the meeting
  dialog so focus traps never stack.
- Added a visible drag handle with pointer capture, arrow and Shift+Arrow
  movement, screen-reader instructions/status, project/viewport clamping,
  resize re-containment, and automatic close below the desktop breakpoint.
- Preserved open/overdue/recently-completed presentation, completion/reopen
  mutations, pending state, viewer treatment, and source-meeting context while
  increasing row actions to 44 px targets.
- Added five focused component tests and extended meeting-todo plus dashboard
  browser coverage for trigger/modal semantics, focus restoration, light/dark
  rendering, pointer and keyboard movement, resize containment, mobile absence,
  mutations, viewer access, and source navigation.
- Visually inspected 1280 px light and dark screenshots under
  `.tmp/task353-movable-todos-modal/`; hierarchy, contrast, the move affordance,
  todo status, and underlying project context remained clear.
- Prepared feature release `v0.34.0` with matching package, lockfile, and
  changelog metadata.
- Complete validation passed: lint, RLS inventory, production compilation and
  TypeScript checking, 143 passing Vitest files with 2 skipped, 1000 passing
  tests with 2 skipped, coverage at 91.37% statements / 81.33% branches /
  92.2% functions / 91.88% lines, affected browser regressions, and all 31
  Playwright Chromium scenarios.
- A first bare build correctly failed because a fresh worktree has no secret or
  database environment; the documented local-safe PostgreSQL and placeholder
  values produced the green build. The first complete browser run reached
  30/31 because production-mode password recovery attempted delivery through
  the placeholder Resend key; rerunning with local outbound delivery explicitly
  disabled passed 31/31 without changing application code.
- Published planning commit `5829401` and implementation commit `2d61245`, then
  opened ready-for-review
  [PR #411](https://github.com/dorianagaesse/nexus_dash/pull/411).
- Copilot's initial review produced two actionable comments. Added an equality
  guard that skips no-op position state updates during containment ticks and
  keyed repeated live-region messages so consecutive same-direction arrow
  moves still create an assistive-technology announcement mutation. Post-review
  focused tests, full lint, and production build passed.

# 2026-08-03 - TASK-335 clarified compact disclosure

- Clarified the product intent after review: retain the previous compact epic
  presentation and reduce default information density rather than expanding
  every epic narrative across the dashboard.
- Reapplied UI/UX Pro Max guidance around progressive disclosure, 44 px touch
  targets, keyboard semantics, independent expanded state, mobile content
  priority, and theme parity while preserving the existing design language.
- Restored the one-column mobile and two-column desktop epic-card grid, accent
  strip, title flag, status badge, compact progress block, and linked-task chip
  presentation.
- Added a collapsed-by-default details chevron per epic, then moved it into the
  right-side action cluster beside Edit/Delete after visual review showed the
  full-width disclosure row still consumed unnecessary collapsed-card height.
  The 44 px icon control remains available to viewers, has a descriptive
  accessible name, uses `aria-expanded`/`aria-controls`, reveals the full
  description and bounded linked-task summary, and leaves sibling epics
  collapsed.
- Updated focused component and PostgreSQL-backed browser coverage for hidden
  default details, Enter-key activation, independent cards, 375 px containment,
  desktop grid placement, 44 px controls, dark mode, and horizontal overflow.
- Validation passed with a fresh healthy worktree-local PostgreSQL service and
  all 49 migrations; RLS inventory and tenant isolation; lint; 143 passing
  Vitest files with 2 skipped; 999 passing tests with 2 skipped; coverage at
  91.37% statements / 81.33% branches / 92.2% functions / 91.88% lines; a
  production build using the required local-safe Google encryption key; all 32
  Chromium scenarios; release policy for `v0.34.0`; and `git diff --check`.
- Merged current `origin/main` into the feature branch after TASK-352 and two
  dependency updates landed, preserved both release histories, and advanced
  TASK-335 from the now-occupied `v0.33.0` slot to `v0.34.0`.

# 2026-07-31 - TASK-335 expanded epic presentation

- Started TASK-335 in the dedicated
  `feature/task-335-expanded-epic-presentation` worktree from current
  `origin/main`, formalized the backlog rationale into an explicit task brief,
  and moved the current-task record forward from merged TASK-351.
- Applied UI/UX Pro Max guidance for the established calm productivity UI:
  retain semantic theme tokens and typography, make complete context available
  on mobile, keep controls at least 44 px, use semantic article/progress
  structure, preserve visible focus, and validate 375 px plus dark mode.
- Replaced narrow two-column desktop epic cards with full-width articles. On
  wide screens, narrative/progress and linked work share a readable responsive
  grid; on mobile they retain natural document order.
- Replaced 11 px truncated task chips with wrapping task rows and explicit
  textual statuses. Every linked task is visible by default below the desktop
  breakpoint; dense desktop epics show six initially and expose the rest
  through a named `aria-expanded`/`aria-controls` disclosure.
- Preserved epic CRUD, viewer read-only behavior, project-section collapse
  persistence, task/status/progress data contracts, and live-refresh locking.
- Added focused component tests and a PostgreSQL-backed Playwright fixture with
  two epics and eight linked tasks. Visual review at 375 px light and 1440 px
  dark prompted a mobile header-width correction and a two-column wide-screen
  linked-task grid.
- Validation passed: existing local Docker PostgreSQL with all 49 migrations;
  lint; RLS inventory; release policy for `v0.33.0`; 143 passing Vitest files
  with 2 skipped; 997 passing tests with 2 skipped; coverage at 91.37%
  statements / 81.33% branches / 92.2% functions / 91.88% lines; production
  build; focused responsive browser coverage; and all 31 Chromium scenarios.
- Published implementation commit `5c10cc2` and opened ready-for-review
  [PR #403](https://github.com/dorianagaesse/nexus_dash/pull/403) without
  merging it.
- GitHub checks passed for branch naming, Quality Core, E2E Smoke, tenant
  isolation, and the container image. Copilot's initial review produced one
  actionable accessibility comment: the article name in edit mode used the
  saved epic name rather than the live field value.
- Updated the editing article label to use the trimmed live name with a
  saved-name fallback and added a focused regression. Post-review validation
  passed with 5 component tests, targeted lint, `git diff --check`, and the
  production build.

# 2026-07-31 - TASK-352 related-task picker presentation

- Started from merged TASK-351 on the dedicated
  `feature/task-352-related-task-picker-presentation` worktree and committed the
  current-task acceptance criteria and detailed design brief before
  implementation.
- Applied UI/UX Pro Max guidance for a dense productivity dashboard: maintain a
  44 px row target, preserve combobox/listbox keyboard ownership, keep the full
  title available when ellipsized, use status text in addition to color, and
  validate 375 px containment in light and dark themes.
- Extracted the established Kanban status badge classes into a shared
  presentation map and reused the exact Backlog, In Progress, Blocked, and Done
  palette in both Kanban headers and related-task candidates.
- Redesigned each candidate as a reference/title/status grid. Friendly IDs use
  monospaced tabular text, titles flex and truncate with hover text, and status
  remains visible and participates in the full accessible option name.
- Preserved candidate eligibility, sorting, reference/title/status filtering,
  viewport-aware scrolling, keyboard navigation, bilateral relation behavior,
  and internal task identities.
- Added focused component coverage plus TASK-352 browser coverage for all four
  statuses, exact accessible names, long-title truncation, 44 px rows, mobile
  containment, keyboard selection, and distinct light/dark rendering.
- Visually inspected the generated 375 px light and dark screenshots; IDs,
  ellipsized titles, status labels, modal boundaries, and popover containment
  are clear in both themes.
- Prepared feature release `v0.33.0`.
- Complete validation passed: lint, RLS inventory, release policy, 143 passing
  Vitest files with 2 skipped, 996 passing tests with 2 skipped, coverage at
  91.37% statements / 81.33% branches / 92.2% functions / 91.88% lines,
  production build, focused related-task regressions, and all 31 Chromium
  scenarios.
- Fresh-worktree validation initially lacked database and trusted-origin
  configuration. Final test/build runs used the documented local PostgreSQL URL
  and paired local-only `NEXTAUTH_URL`/`NEXTAUTH_SECRET` placeholders; no
  repository environment file or secret was created.
- Published planning commit `0bffdc8` and implementation commit `8c66ec7`, then
  opened ready-for-review
  [PR #404](https://github.com/dorianagaesse/nexus_dash/pull/404).
- Copilot completed its initial review with one actionable tracking comment;
  aligned TASK-352's backlog status with the current-task `In review` state and
  PR #404.

# 2026-07-30 - TASK-351 user-facing task IDs

- Started from merged TASK-350 on the dedicated
  `feature/task-351-user-facing-task-ids` worktree and replaced the stale
  current-task brief with explicit acceptance criteria and definition of done.
- Applied UI/UX Pro Max guidance for a data-dense Next.js/Shadcn dashboard:
  preserve title hierarchy, use compact monospaced/tabular reference metadata,
  retain 44 px listbox options and keyboard semantics, and verify 375 px
  containment.
- Added immutable globally unique `Task.referenceNumber` values, rendered
  through the shared formatter as `ND-<number>`. PostgreSQL sequence allocation
  backfills existing rows, prevents concurrent-create collisions, never reuses
  deleted values, and grants sequence access to `app_runtime` when that role is
  present.
- Kept CUIDs as the private routing/relation/authorization identity. Added the
  friendly reference to server-rendered task data, list/mutation/activity
  payloads, and the agent OpenAPI schema without accepting it as a mutation
  input.
- Added references to read/edit task-detail headers and related-task options;
  create/edit search now matches complete or partial friendly references while
  internal CUIDs remain absent from the search index.
- Added formatter, route, component, modal, and Playwright regressions. The
  browser flow proves create allocation, detail visibility, create/edit
  reference search, update stability, reload stability, and narrow viewport
  containment; visual inspection confirmed the reference remains subordinate
  to task titles in light mode.
- Complete validation passed: Prisma schema and all 49 migrations, lint, RLS
  inventory, release policy, real PostgreSQL tenant isolation, 143 passing
  Vitest files with 2 skipped, 995 passing tests with 2 skipped, coverage at
  91.37% statements / 81.33% branches / 92.2% functions / 91.88% lines,
  production build, focused browser coverage, and all 30 Chromium scenarios.
- Prepared feature release `v0.32.0`.
- Published implementation commit `a3704dd` and opened ready-for-review
  [PR #402](https://github.com/dorianagaesse/nexus_dash/pull/402).
- Copilot completed its initial review with two actionable comments. Updated
  option accessible names to include the friendly reference and made
  `TaskMutationResponseTask.reference` optional for persisted pre-TASK-351
  activity events while keeping fresh API/OpenAPI responses required.
- Post-review validation passed: lint, 16 focused component/helper tests,
  production build, and the bilateral, TASK-350, and TASK-351 Playwright
  regressions.

# 2026-07-30 - TASK-350 related-task picker completeness

- Mapped GitHub issue #396 to TASK-350 and isolated the work on
  `fix/task-350-related-task-picker` because the root checkout was concurrently
  occupied by issue #395.
- Confirmed both picker callers already construct candidates from every active
  Kanban column and intentionally omit archived tasks. The defect was in the
  shared selector: both default and searched suggestions were sliced to eight,
  while the input had no arrow-key listbox navigation.
- Used a 16-candidate detail fixture with four tasks in each of Backlog,
  In Progress, Blocked, and Done. Before the fix, source counts were 4/4/4/4
  but only eight sorted candidates reached the DOM; after the fix, all 4/4/4/4
  render in one bounded list. The create flow exposes 17 candidates because
  the detail fixture's current task is eligible during creation.
- Removed the result cap and added viewport-aware positioning, contained
  vertical overflow, visible slim scrollbars, overscroll containment, 44 px
  options, combobox/listbox semantics, arrow/Home/End/Enter/Escape behavior,
  active-option scrolling, and distinct empty/no-match states.
- Added component coverage for complete mixed-status results, full-set search,
  final-option keyboard selection, overflow classes, and empty states. Added a
  Playwright regression that also covers current/archived/cross-project/
  unauthorized exclusions, persisted relationship selection, final-row
  scrolling, and the 375 px create flow.
- Added before/after evidence to `docs/reports/` and the TASK-350 brief: the
  original picker exposed only its capped prefix, while the fixed picker
  reaches the final candidate and remains contained in the narrow create
  sheet.
- Focused validation passed: 3 component tests and the dedicated Chromium
  Playwright scenario.
- Complete validation passed with explicit local PostgreSQL URLs: lint, RLS
  inventory, release policy, 140 passing Vitest files with 2 skipped, 981
  passing tests with 2 skipped, coverage at 91.37% statements / 81.33%
  branches / 92.2% functions / 91.88% lines, the standard Turbopack
  production build, and all 28 Chromium scenarios. Production build/E2E used
  build-only Google/agent secret placeholders while retaining the configured
  local email test key.
- Published implementation commit `8472c6d` and visual-evidence commit
  `948109b` on `fix/task-350-related-task-picker`, then opened ready-for-review
  [PR #400](https://github.com/dorianagaesse/nexus_dash/pull/400).

# 2026-07-30 - TASK-332 project-scoped Todos navigation

- Reconciled the feature branch with `origin/main` at `f220331`, resolving the
  current-task and journal overlap while preserving TASK-336's shipped audit,
  backlog, workflow, and runbook changes.
- Replaced the workspace-wide `/todos` experience with
  `/projects/[projectId]/todos` and a strict actor-RLS single-project service.
  Removed the aggregate shell badge query, cross-project selector/grouping, and
  workspace todo service so project isolation is enforced before rendering.
- Added separate Workspace and Project navigation groups. Desktop uses the
  existing sidebar; mobile uses a contained, safe-area-aware horizontal dock
  with visible group labels, Lucide icons, active state, and 44 px targets.
- Preserved URL-backed Open/Completed state, Back/Forward behavior,
  source-meeting deep links, authorized completion/reopening, read-only viewer
  treatment, and the desktop-only floating quick panel.
- Visually reviewed light and dark iPhone 14 Pro captures at 393 x 852. The
  project badge, Todos hierarchy, summary, tabs, rows, and grouped dock remain
  readable; a 375 x 812 check confirmed that only the dock can scroll
  horizontally and the document does not overflow.
- The complete local gate passed against PostgreSQL on isolated port 5433:
  48 applied migrations, RLS inventory, tenant isolation, lint, 139 passing
  Vitest files with 2 skipped, 978 passing tests with 2 skipped, coverage at
  91.37% statements / 81.33% branches / 92.2% functions / 91.88% lines,
  production build, and all 27 Playwright scenarios.

# 2026-07-27 - TASK-332 rebase and preview runtime repair

- Rebased the former PR #390 onto `c1ebb17` and resolved the TASK-329
  participant-model, TASK-333 feedback, and TASK-334 alpha-state overlaps
  while preserving the mobile Todos destination and desktop quick panel.
- Confirmed the preview database was migrated, not missing a migration. The
  TASK-329 migration backfilled structured participant rows and then removed
  `ProjectMeetingNote.participants`, while the stale pre-rebase preview bundle
  still selected that column during project rendering.
- Verified both preview health endpoints, the migration workflow, and the
  TASK-332 workspace summary query against the configured database. A
  signed-in project check reproduced the reported error with digest
  `4087704851`; all temporary diagnostic records were removed afterward.
- Updated the TASK-332 Playwright fixture to use structured participant rows,
  applied all 48 migrations to clean local PostgreSQL, and retained the
  post-rebase product version at `v0.31.0`.
- Full post-rebase validation passed: RLS inventory and PostgreSQL isolation,
  lint, 139 passing Vitest files with 977 passing tests (2 files/tests
  skipped), unchanged coverage at 91.37% statements / 81.33% branches / 92.2%
  functions / 91.88% lines, production build, and all 27 Playwright scenarios.
- Repository rules rejected the required force-push to PR #390's head branch,
  so published the true rebased history on
  `feature/task-332-mobile-todo-navigation-rebased`, opened replacement
  [PR #394](https://github.com/dorianagaesse/nexus_dash/pull/394), and closed
  #390 with a handoff comment.

# 2026-07-27 - TASK-336 multi-user collaboration audit started

- Took ownership of TASK-336 on
  `docs/task-336-multi-user-collaboration-audit`, created from the latest
  `origin/main` after TASK-329 merged.
- Scoped the audit around accountable stewardship, actionable assignment,
  real human/agent attribution, durable history, capabilities, notifications,
  responsibility discovery, handoff, and conflict-safe shared writes.
- Applied the UI/UX Pro Max collaboration-dashboard guidance while keeping the
  audit grounded in NexusDash's existing product language and avoiding a
  cosmetic avatar-only response.

# 2026-07-27 - TASK-336 repository and runtime audit

- Inspected project membership, tasks, meeting notes and todos, context cards,
  epics, roadmap, Calendar, attachments, notifications, agent credentials,
  realtime activity, and concurrency behavior across schema, migrations,
  services, routes, UI, and tests.
- Confirmed that NexusDash is strong at project access/isolation and live
  freshness, but uneven at accountability: tasks expose the clearest assignee
  and provenance model, while other shared artifacts often lack visible
  stewardship, real agent attribution, or durable history.
- Verified that the project Calendar panel is a personal Google Calendar
  overlay presented within a shared-project surface, and that shared update
  routes lack revision preconditions capable of preventing silent stale-write
  overwrites.
- Built the app against isolated local PostgreSQL and passed seven focused
  Chromium Playwright flows covering project, task, context, meeting,
  participant identity, roadmap, and Calendar behavior.

# 2026-07-27 - TASK-336 audit and refinement backlog completed

- Added `docs/audits/task-336-multi-user-collaboration-audit.md` with a
  maturity matrix, repository evidence, target collaboration model, priority
  sequence, cautions, and measurable completion signals.
- Created a sequenced refinement program in `tasks/backlog.md`: TASK-337
  through TASK-348 cover project actors, ownership continuity, conflict-safe
  editing, durable history, meeting stewardship, shared scheduling, knowledge
  stewardship, epic/roadmap accountability, cross-artifact discussion,
  responsibility views, and notification preferences.
- Strengthened TASK-330 around human/agent todo assignment and completion
  accountability, and broadened TASK-331 into a common module-capability model
  so future surfaces do not invent incompatible permission rules.
- Passed lint, RLS inventory, release policy, unique backlog-ID validation,
  Markdown link validation, and diff hygiene.

# 2026-07-27 - TASK-336 PR review and delivery

- Committed and pushed the audit as `ee47f11`, then opened ready-for-review PR
  [#393](https://github.com/dorianagaesse/nexus_dash/pull/393).
- Copilot identified two documentation-durability issues: the task brief
  depended on the rotating `tasks/current.md`, and the audit heading used
  inconsistent title capitalization. Inlined the acceptance criteria and
  Definition of Done in the durable brief and aligned the heading in
  `fe5f525`; both threads were answered and resolved.
- Branch naming, Quality Core, Playwright, PostgreSQL tenant isolation, and
  container-image checks all passed on reviewed commit `fe5f525`.

# 2026-07-26 - TASK-329 meeting participant identity refinement started

- Took ownership of TASK-329 on
  `feature/task-329-meeting-participant-identities`, created from the latest
  `origin/main`.
- Scoped the participant experience around an accessible searchable picker:
  current project collaborators reuse NexusDash avatars, previous project
  guests use initials avatars, and only Tab, Enter, the explicit plus control,
  or suggestion activation commits a participant.
- Made legacy participant preservation, current user identity resolution,
  project-scoped history, keyboard behavior, and responsive light/dark visual
  verification explicit acceptance requirements before implementation.

# 2026-07-26 - TASK-329 implementation and local validation

- Replaced meeting participant string arrays with ordered, optionally
  user-linked participant rows that preserve display-name snapshots, resolve
  live NexusDash avatars, survive user deletion as guest identities, and
  inherit project isolation through dedicated parent-derived RLS.
- Added an accessible participant combobox with collaborator and prior-guest
  search, same-shape guest initials avatars, visible plus action, touch-sized
  controls, and explicit Tab/Enter/suggestion commit behavior. Space, comma,
  and blur no longer commit partial names.
- Transactionally validated the migration against the configured development
  data before deployment; all 5 legacy participant rows retained exact names
  and positions. The migration also applied cleanly to local PostgreSQL.
- Passed lint, RLS inventory, release policy, diff hygiene, 969 unit/API tests
  with 2 skipped, unchanged coverage at 91.37% statements / 81.33% branches /
  92.2% functions / 91.88% lines, the production build, the expanded real
  PostgreSQL RLS matrix, and all 26 Playwright scenarios.
- Captured and visually reviewed the before/after participant modal at 375 px
  and 1440 px in light/dark themes under `.tmp/task329-baseline/screenshots/`
  and `.tmp/task329-final/screenshots/`. The final captures keep suggestions
  inside the viewport and clearly distinguish user avatars from guest initials.

# 2026-07-26 - TASK-329 PR review and delivery

- Committed and pushed the implementation as `750944a`, then opened
  ready-for-review PR
  [#391](https://github.com/dorianagaesse/nexus_dash/pull/391).
- Copilot's initial review identified locale-dependent casing in the client
  identity key and server deduplication key. Updated both to locale-stable
  casing in `aa79a73`, reran 13 focused tests plus lint, answered both review
  threads, and resolved them.
- Branch naming, Quality Core, E2E Smoke, Tenant Isolation, and Container Image
  checks all passed on reviewed commit `aa79a73`.

# 2026-07-25 - TASK-324 compact sidebar theme control restored

- Restored the desktop theme toggle to the right edge of the bottom user-info
  card, matching the earlier production appearance while keeping it outside
  the account menu and available in one click.
- Kept the identity portion as the account-menu trigger and anchored the open
  menu to the full combined user-info card so its width and left edge remain
  aligned after the theme-control move.
- Left the validated user hub, three explicit menu destinations, Settings
  metadata, mobile header controls, and TASK-328 follow-up unchanged.
- Focused component tests (10/10), lint, and the local-safe production build
  passed. The local Docker engine was unavailable, so the first Playwright
  attempt could not reach PostgreSQL; rerunning against the configured
  development database passed both user-hub scenarios.
- Captured and visually inspected light/dark responsive screenshots under
  `.tmp/task324-theme-button-refinement/`; the desktop menu remains aligned to
  the full combined user-info card within one pixel.

# 2026-07-23 - TASK-324 avatar-menu refinement

- Applied follow-up product feedback without changing the validated shared
  Account, Settings, and Notifications hub pages or their route contract.
- Reframed the desktop user identity card as the full account-menu trigger so
  the menu inherits its exact width and left edge; mobile keeps a compact,
  viewport-safe avatar trigger.
- Restored explicit Account, Settings, and Notifications menu actions for
  casual-user discoverability while retaining keyboard traversal, live unread
  state, safe return context, and separated destructive logout.
- Returned theme switching to one-click persistent shell controls in the
  desktop sidebar and mobile header. Moved app version and the GitHub repository
  link into a compact About NexusDash section in Settings.
- Queued TASK-328 for a separate human-readable Settings information-
  architecture and copy refinement after TASK-108 and before TASK-323.
- Validation passed with lint, RLS inventory, 948 unit/API tests (2 skipped),
  coverage at 91.37% statements / 81.33% branches / 92.2% functions / 91.88%
  lines, a local-safe production build, and all 23 Playwright scenarios.
- Captured and visually inspected the refined account hub at 375, 768, 1024,
  and 1440 px in light/dark themes under
  `.tmp/task324-user-hub-refinement/`. Playwright also confirmed the 1440 px
  menu and identity trigger share the same width and left edge within one
  pixel.

# 2026-07-21 - TASK-324 unified user hub navigation

- Applied UI/UX Pro Max guidance for accessible route-backed navigation,
  non-color-only current state, 44 px targets, responsive containment, and a
  restrained flat treatment that stays within the authenticated shell language.
- Added one shared account-layout hub for Account, Settings, and Notifications,
  preserving stable URLs, Back/Forward behavior, live unread badges, nested
  settings routes, notification targets, and safe project/task return context.
- Simplified the avatar menu from three duplicated destinations to identity and
  one `Your account` launcher. Appearance and repository/version diagnostics
  are visually secondary, while logout is separated and destructive; menu
  keyboard support now covers Arrow, Home, End, and Escape with focus restore.
- Added shared loading/error recovery, minimum 44 px controls across touched
  account views, 19 focused component/navigation tests, and Playwright coverage
  for desktop/mobile switching, direct entry, browser history, notification
  deep links, keyboard navigation, and return-to-project continuity.
- Captured and visually inspected light/dark walkthroughs at 375, 768, 1024,
  and 1440 px under `.tmp/task324-user-hub/`; no overflow, clipping, shell
  collision, or ambiguous active location remained.
- Validation passed: lint, RLS inventory, release policy for `v0.27.0`, 947
  unit/API tests with 2 skipped, coverage thresholds (91.37% statements), a
  production build, and all 23 Playwright tests. The first bare production
  build correctly rejected remote development env assumptions; the documented
  local-safe PostgreSQL and placeholder-secret contract produced the green run.
- Opened ready-for-review PR #380. GitHub Quality Core, E2E Smoke, Tenant
  Isolation, Container Image, and branch checks passed. Copilot's initial review
  raised one actionable concern about a non-guaranteed `4.5` Tailwind size;
  replaced it with an explicit 18 px icon size, revalidated, and resolved the
  thread.
- The first post-review E2E rerun exposed a test-order race in notification
  continuity coverage: the task detail dialog correctly remained open and its
  overlay blocked the shell return link. Updated the journey to close task
  details before returning to notifications; the focused flow passed three
  consecutive local runs.

# 2026-12-30 - Retired home background styles (audit A19a)

- Removed the unused gradient, its keyframes and its reduced-motion override. The home page renders the interactive canvas with a separate class.
- Verified that the active canvas rules, including dark mode and reduced motion, remain unchanged.

# 2026-07-16 - TASK-129 login/home page UI polish started

- Created dedicated worktree `nexus_dash_task129` from `origin/main` on
  `feature/task-129-login-home-page-ui-polish`.
- Captured the unchanged login UI with Playwright at 1440 px desktop and the
  sign-up UI at 390 px mobile; the mobile document measured 1,993 px tall,
  confirming TASK-270 finding F5.
- Applied UI/UX Pro Max guidance for a flat, typography-led productivity SaaS
  entry surface with restrained motion, visible labels/focus, semantic color,
  and an auth-first mobile hierarchy.
- Chose a desktop product/auth split and a compact mobile value summary while
  preserving existing auth, provider, verification, recovery, validation, and
  safe return-path behavior.
- Completed the redesign and captured after screenshots at 1,440 px desktop,
  390 px mobile sign-up, and 390 px mobile dark sign-in. The mobile sign-up
  document is now 1,119 px tall with no horizontal overflow.
- Validation passed: lint, RLS inventory, 930 unit tests, coverage (91.37%
  statements), production build, 33 focused auth/home tests, and Playwright
  coverage for desktop sign-in, compact mobile sign-up, tablet containment,
  dark mode, and reduced motion.
- The first build validation correctly rejected development remote database
  URLs under production safeguards; the successful build used the documented
  local/preview validation contract without changing runtime checks.
- CI release policy correctly required the product-changing `feature/*` branch
  to carry a minor version decision. Prepared `v0.25.0` with matching package,
  lockfile, and changelog metadata.
- Incorporated product review feedback by making project-scoped agent access
  the leading capability, replacing generic sample work with task follow-up,
  meeting preparation, and roadmap examples, and returning the auth CTA to the
  shared neutral button treatment.
- Added phone-only progressive disclosure for social/email authentication,
  retained immediate email access from 640 px upward, and added interaction
  coverage for reveal, recovery-context defaults, and the back path.
- Made the desktop product panel theme-aware and added reload persistence
  coverage. Playwright passed all four focused entry tests with Google and
  GitHub controls enabled; refreshed screenshots cover desktop light/dark and
  phone provider/email states under `.tmp/task129-feedback-*.png`.
- Final follow-up validation passed: repository lint, RLS inventory, 932 unit
  tests, coverage thresholds (91.37% statements), production build, and the
  focused four-test Playwright entry suite.
- Replaced the generic `Today's focus` marketing mock with four truthful
  NexusDash layers: project context and files; roadmap, related-task, and epic
  planning; Kanban delivery with dated blocker follow-up and auto-archive; and
  meeting todo extraction into the dedicated panel. Invitations, live
  collaboration, Google Calendar, task ownership, and API agent access remain
  explicit in the surrounding copy.
- Unified the product/auth desktop split on the same semantic background and
  added two slow blue/indigo ambient gradients to the product half. The effect
  uses a transform-only entrance drift, settles instead of looping, and
  inherits the global reduced-motion stop.

# 2026-07-06 - TASK-322 responsive authenticated app shell

- Replaced the root floating authenticated utility cluster with a shared shell
  for project and account routes: sticky labeled desktop navigation, a compact
  mobile utility header, and a four-destination 64 px bottom navigation.
- Added semantic current-location state, skip navigation, visible focus,
  touch-sized controls, reserved mobile safe-area space, and a documented layer
  map for shell, menus, floating panels, toasts, dialogs, and popovers.
- Reused and narrowed safe internal return-path normalization so project/task
  query and hash state survives account detours, notification targets return to
  triage, direct entries use stable fallbacks, and unsafe redirects are rejected.
- Moved repository/version diagnostics into the account utility and bumped the
  product release from v0.24.0 to v0.25.0.
- Validation: lint, RLS inventory, release policy, 937 unit tests, coverage
  thresholds, production build, 15 Playwright tests, plus desktop and 390 px
  dark-mode visual walkthroughs all passed.

# 2026-07-05 - TASK-321 accessible modal and sheet foundation

- Replaced duplicated custom overlay roots with a shared Radix-backed dialog
  and responsive-sheet foundation that centralizes modal semantics, focus
  containment/restoration, Escape and outside-dismiss behavior, body scroll
  isolation, mobile internal scrolling, and reduced motion.
- Migrated task create/detail, project creation/settings, confirmations,
  context create/edit/preview, attachment preview, calendar event, meeting, and
  roadmap overlays. Marked portaled date, emoji, mention, epic, assignee, and
  related-task controls so they remain interactive above modal isolation.
- Browser validation found and fixed two integration regressions: reduced-motion
  sheets retained their initial slide transform, and an optimistic context card
  preview lost its selected ID when the server response replaced the optimistic
  card.
- Validation: lint, RLS inventory, 930 unit tests, coverage thresholds, build,
  and all 11 Playwright tests passed, including focused desktop/390 px overlay
  checks and the task, context, meeting, roadmap, calendar, auth, and attachment
  smoke journeys.

# 2026-07-05 - TASK-270 remediation queue and verification gate

- Added TASK-323 as a dedicated production-readiness UX verification gate after
  the audit's implementation work, covering roles, navigation continuity,
  accessibility, responsive layouts, realistic states, recovery, and usability.
- Prioritized the UI/UX execution queue by dependency and user risk: TASK-321,
  TASK-322, TASK-100, TASK-133, TASK-129, TASK-108, then TASK-323.
- Reconciled completed TASK-320, TASK-119, and TASK-314 out of the pending queue.
- Kept TASK-110 as an optional longer-term personalization epic rather than a
  prerequisite for reaching the production-readiness verification gate.

# 2026-07-04 - TASK-270 navigation addendum

- User-reported journey: Project -> account menu -> Notifications -> Back to
  account -> Back to projects loses the originating project and any open task
  or query state.
- Finding: The account menu, awareness banner, notification center, Account,
  and Settings use hard-coded parent destinations. Native browser Back correctly
  restores the source project, proving that the visible in-product “Back” links
  provide weaker context preservation than browser history and are labeled like
  history while acting as hierarchy jumps.
- Adjacent risk: Opening a notification target correctly deep-links to a project
  or task, but the destination offers only Back to projects, so notification
  triage context is lost in the reverse direction as well.
- Routing: Expanded TASK-322 with safe internal `returnTo` propagation,
  contextual project/task restoration, direct-entry fallbacks, notification
  round trips, and explicit hierarchy-versus-history labeling requirements.
- Evidence: Focused Playwright navigation audit passed 2/2 tests; screenshot
  `docs/reports/task-270-ui-ux-assets/17-notification-context-loss.png` records
  the notification-center dead end.

# 2026-07-03 - TASK-270 product-wide UI/UX assessment completed

- Scope: Reviewed the unauthenticated entry, projects, populated project
  dashboard, task create/detail, owner general/sharing/agent settings,
  notifications, and account settings at 1440 x 1000 and 390 x 844 in light
  and dark themes.
- Method: Used the repository's Playwright production-build flow with existing
  verified-user/project helpers and a migrated local PostgreSQL database.
  Captured 16 evidence screenshots; the final capture walkthrough passed (2/2
  tests).
- Outcome: Rated the current experience 6.2/10, a credible early-production
  SaaS baseline. Visual consistency, desktop composition, feedback, and dark
  mode are strengths. The highest-impact gaps are inconsistent accessible
  overlay behavior, mobile dashboard/Kanban information architecture, weak
  authenticated navigation, small touch/micro-text sizing, and technical entry
  copy.
- Routing: Refined TASK-100, TASK-108, and TASK-129 with concrete audit scope;
  retained TASK-133/TASK-134/TASK-110 as owners for task-modal, help, and
  personalization follow-ups; created TASK-321 for the accessible modal/sheet
  foundation and TASK-322 for the responsive authenticated app shell.
- Report: `docs/reports/task-270-ui-ux-assessment.md` with evidence in
  `docs/reports/task-270-ui-ux-assets/`.
- Delivery: Commit `1dfe373` was pushed and PR #356 opened ready for review.

# 2026-07-02 - Execution backlog reconciled

- Summary: Audited the active execution queue against merged Git history and
  GitHub PR state. TASK-314 (PR #346), TASK-119 (PR #347), and TASK-320
  (PR #354) were all complete, merged, and green, so they were moved from the
  execution queue to the completed ledger.
- Tracking: Cleared the stale current-task brief, marked the TASK-314 and
  TASK-320 briefs complete, and refreshed the project priority snapshot. No new
  execution task was selected during this documentation-only reconciliation.

# 2026-06-26 - TASK-320 project membership live refresh started

- Summary: Created GitHub issue #352 and worktree
  `../nexus_dash_task320` on
  `fix/task-320-project-membership-live-refresh`.
- Root cause: `respondToProjectInvitation(...)` created the membership and
  accepted the invitation but never advanced `Project.updatedAt` or recorded a
  typed project activity event. Existing project dashboards subscribe to that
  activity version through SSE/polling, so open pages had no signal that a new
  member joined.
- Decision: Added a membership-specific activity touch instead of relaxing the
  editor-only typed activity writer. The database function validates the
  authenticated invitee, accepted invitation, and resulting membership before
  updating the project activity marker, so viewer invitations can refresh open
  dashboards without changing content mutation authorization.
- Validation: Focused membership activity tests passed (2 files / 19 tests),
  app metadata tests passed after deriving package fallback expectations from
  `package.json`, `npm run lint`, `npm run rls:check`, release-policy
  validation for `v0.23.1`, local PostgreSQL `npm test` (124 files passed, 2
  skipped; 924 tests passed, 2 skipped), `npm run db:migrate`,
  `npm run test:coverage` (91.37% statements, 81.33% branches, 92.2%
  functions, 91.88% lines), local-safe `npm run build`, and
  `git diff --check` passed. An initial bare `npm test` failed before
  assertions in DB-backed suites because `DATABASE_URL` was not set in the
  shell.
- Review: Copilot flagged that the membership activity function could overwrite
  `Project.updatedAt` with a non-monotonic app-supplied timestamp. Updated the
  function to lock/read the current project version, cap the requested version
  at database time, and advance by one millisecond when the current version is
  already newer. Focused tests, lint, and local `prisma db execute` of the
  patched function passed.

# 2026-06-25 - TASK-314 meeting todo overdue reminders started

- Summary: Removed clean local task worktrees for TASK-316, TASK-318, and
  TASK-319, leaving only the main checkout. Started
  `feature/task-314-meeting-todo-overdue-reminders` from refreshed
  `origin/main` and drafted `tasks/current.md` around TASK-314.
- Grounding: Reviewed `agent.md`, `project.md`, `CLAUDE.md`, `README.md`, the
  TASK-314 brief, current/backlog context, notification email dispatch runbook,
  existing task due-date reminder reconciliation, notification metadata, and the
  meeting-note action model.
- Decision: Keep TASK-314 focused on durable in-app/email reminders through the
  existing notification dispatcher. Treat per-action reminder persistence as the
  primary implementation design question before coding begins.

# 2026-06-25 - TASK-314 meeting todo overdue reminders implemented

- Summary: Added overdue meeting-todo reminder reconciliation to the existing
  protected notification email dispatcher. Incomplete meeting-note actions now
  become eligible seven local calendar days after the meeting date, only for the
  meeting-note creator while they still have project access and verified email.
  The dispatcher creates durable `meeting_todo_overdue_reminder` notifications,
  queues them through the shared project digest path, renders concise digest
  items, exposes a `meetingTodoOverdueRemindersReconciled` summary count, and
  surfaces that count in the scheduler workflow summary.
- Decision: No new reminder-state table was added. The existing
  `Notification` uniqueness key plus pending/dispatching/sent email item
  coverage provides the durable idempotency record for
  `<actionId>:<recipientUserId>:<scheduledDate>`, matching the task due-date
  reminder pattern while keeping the schema unchanged.
- Documentation: Extended the notification email dispatch runbook with
  meeting-todo eligibility, idempotency, and smoke validation guidance.
- Validation: Focused notification tests passed (47 tests). `npm run lint`,
  `npm run rls:check`, `npm run release:check -- --base origin/main --branch
feature/task-314-meeting-todo-overdue-reminders`, full `npm test` with local
  database env (124 files passed, 2 skipped; 922 tests passed, 2 skipped),
  `npm run test:coverage` (91.37% statements, 81.33% branches, 92.2%
  functions, 91.88% lines), `git diff --check`, and `npm run build` with
  local-safe placeholder secrets passed. An initial bare `npm test` failed
  before assertions because `DATABASE_URL` was not set in the shell; rerunning
  with local-safe `DATABASE_URL`/`DIRECT_URL` passed.
- Review/preview follow-up: Copilot flagged stale `tasks/current.md` status and
  brittle `$queryRaw.mock.calls[index]` assertions; updated the task status and
  switched SQL assertions to query-signature lookup. Branch preview workflow run
  `28134979130` deployed
  `https://nexus-dash-q9kwqqxs3-dorian-agaesses-projects.vercel.app` from
  explicit `git_ref=feature/task-314-meeting-todo-overdue-reminders`, with logs
  confirming checkout of commit `c6dae7fe5104f6fcb0ee9dc50802ba878e0a154f`.
  A preview notification-dispatch smoke attempt, run `28135234472`, failed
  safely with `503 notification-email-dispatch-secret-missing` before
  dispatching work; fixed the deploy workflow to pass
  `NOTIFICATION_EMAIL_DISPATCH_SECRET` into preview deployments.

# 2026-06-19 - TASK-319 Prisma tooling advisory remediation

- Summary: Restored clean production and full npm audits without changing the
  Prisma 7.8 line. Updated the Prisma development-tooling Hono override from
  4.12.23 to 4.12.26, retained `@hono/node-server` 1.19.14 because removing it
  restores `GHSA-92pp-h63x-v22m`, and refreshed compatible lockfile transitives
  (`js-yaml` 4.2.0, `undici` 7.28.0, Vite 8.0.16).
- Decision: Rejected an `@prisma/dev` 0.24.14 override because replacing
  Prisma's pinned internal package would update several unrelated local-tooling
  dependencies when a one-package Hono patch is sufficient. The current
  0.24.3 subtree already includes an `@prisma/streams-local` package with a
  declared Node 22 engine, so that declaration was not treated as a new
  0.24.14 constraint. The Hono path remains confined to Prisma CLI tooling; no
  NexusDash runtime source imports Hono or exposes the Prisma development
  server.
- Validation: Clean `npm ci` and postinstall Prisma generation passed.
  `npm run security:audit`, moderate-threshold production audit, and
  `npm run security:audit:full` all reported zero vulnerabilities.
  `npx prisma --version`, `npx prisma generate`, `npx prisma validate`,
  release-policy validation for `v0.19.2`, `git diff --check`, `npm run lint`,
  `npm test` (122 files passed, 2 skipped; 906 tests passed, 2 skipped),
  `npm run test:coverage` (91.37% statements, 81.33% branches, 92.2%
  functions, 91.88% lines), and the preview-style production build passed.
- Local database note: Docker Desktop's Linux engine returned HTTP 500 and
  localhost PostgreSQL ports 5432/5433 were unavailable. The local E2E command
  built successfully, then all nine specs stopped during database setup.
  GitHub Quality Gates run `27850400507` subsequently passed Prisma migration
  deployment, all nine Playwright specs, Quality Core, and the container image
  build.
- Review: Copilot generated one documentation comment about the
  `@prisma/dev` 0.24.14 rejection rationale. Rephrased the decision to separate
  the pre-existing Node engine declaration from the actual concern: expanding
  the override scope and tooling delta beyond the narrow Hono remediation.

# 2026-06-19 - Post-TASK-088 repository and backlog reset

- Merged PR #341 and closed TASK-088 as complete.
- Removed 30 obsolete secondary Git worktrees after matching their branches to
  merged or superseded pull requests. The sole dirty worktree contained only an
  obsolete staged TASK-088 planning brief superseded by PR #341.
- Returned the primary checkout to an up-to-date `main`.
- Reconciled stale backlog states for TASK-317 and TASK-098 after PRs #332 and
  #331 merged.
- Set the next execution queue to TASK-319, TASK-318, TASK-316, TASK-314, and
  TASK-119, balancing bounded security/architecture work with immediate
  user-facing collaboration features.

# 2026-06-19 - TASK-088 architecture audit correction

- Summary: Replaced the draft TASK-088 audit with an evidence-backed review of
  application boundaries, authentication, authorization, tenancy, persistence,
  storage, deployment, scheduling, caching, observability, and CI.
- Decision: Continue normal feature delivery. No broad refactor or project-wide
  pause is justified by the repository evidence.
- Follow-up: Added TASK-318 as a high-priority, bounded guardrail for complete
  RLS model classification and real least-privilege tenant-isolation testing.
  Added TASK-319 after the repository security audit exposed current
  high-severity Hono advisories in Prisma's dev-tooling chain. Existing TASK-063
  and TASK-064 continue to own background-work extraction and general API rate
  limiting.
- Report: `tasks/task-088-architecture-audit.md`
- Brief: `tasks/task-318-rls-coverage-tenant-isolation-guardrail.md`
- Brief: `tasks/task-319-prisma-tooling-dependency-advisory-remediation.md`
- Validation: `git diff --check`, backlog task-ID uniqueness, route/Prisma
  boundary scan, `npm run lint`, `npm test` (122 test files passed, 2 skipped;
  906 tests passed, 2 skipped), `npm run test:coverage` (91.37% statements,
  81.33% branches, 92.2% functions, 91.88% lines), production build, and
  release-policy check passed.
- Security validation: `npm run security:audit` reported the Prisma
  dev-tooling Hono advisory now tracked by TASK-319. The dependency tree marks
  the affected chain dev-optional; no NexusDash runtime import was found.
- E2E note: local Playwright validation could not start because Docker Desktop
  was not running and the PostgreSQL test service was unavailable. The remote
  PR Quality Gates remain responsible for the PostgreSQL-backed E2E run.
- GitHub: PR #341 replaces the diverged Copilot draft PR #334.

# 2026-06-18 - TASK-317 agent access settings remediation

- Summary: Started GitHub issue #312 as TASK-314, then renumbered it to
  TASK-317 after merged PR #331 independently assigned TASK-314 to meeting-todo
  overdue reminders. Project settings now starts the agent-access summary
  request as soon as the modal opens, presents an explicit initial credential
  loading state, and contains long IDs, paths, and env values within the modal.
- Scope: Credential lifecycle, scopes, authorization, and audit semantics are
  unchanged.
- Validation after rebasing onto PR #333 and PR #331: focused agent-access and
  app-metadata tests passed (3 files / 11 tests), `npm run lint` passed, the
  full unit/API suite passed (122 files passed, 2 skipped; 906 tests passed,
  2 skipped), coverage passed at 91.37% statements / 81.33% branches / 92.2%
  functions / 91.88% lines, `npm run build` passed, and
  `npm run release:check -- --base origin/main --branch
fix/task-317-agent-access-settings` passed for `v0.19.1`.
- Local E2E note: `npm run test:e2e` built successfully but all browser specs
  were blocked before app interaction because PostgreSQL was unavailable at
  `127.0.0.1:5432`; Docker Desktop was not running. GitHub E2E subsequently
  passed with its PostgreSQL service.
- Preview validation: Workflow run `27725759573` used the original
  `git_ref=fix/task-314-agent-access-settings`; logs confirmed checkout of that
  branch. The preview URL was
  `https://nexus-dash-7bk6fxnb8-dorian-agaesses-projects.vercel.app`.
- Browser evidence: At a 1280x900 viewport, a fresh settings/Agent access open
  showed `Loading credentials...` within 79.8 ms. The deployed agent-access
  request measured about 2171 ms and had already completed before the tab was
  selected in the prefetch check. A credential with a deliberately long label,
  the long raw-key/quickstart values, and the internally scrollable quickstart
  block left both page and body `scrollWidth` at 1280 px, with no modal/page
  horizontal overflow. Credential create, rotate, and revoke succeeded; the
  revoked state disabled rotation. The disposable validation project and its
  credential were deleted afterward.
- GitHub evidence: PR #332 passed branch-name, Quality Core, E2E Smoke, and
  Container Image checks before rebasing. Copilot's only finding concerned the
  June 18 date relative to GitHub's June 17 UTC timestamp; the date is correct
  in the repository operator's Europe/Paris timezone.

# 2026-06-18 - TASK-315 protected preview agent diagnostics

- Summary: Reconciled GitHub issue #313 with the confirmed reproduction: the
  active credential was valid, while Vercel deployment protection returned an
  HTML `401 Authentication Required` response before NexusDash received the
  direct request.
- Decision: Added a dedicated diagnostic runbook that separates Vercel preview
  access from NexusDash key validation, documents `ApiKey` for raw-key exchange
  versus `Bearer` for returned access tokens, and defines secret-safe response,
  audit, rotation, and revocation evidence.
- Validation: Confirmed the documented command shape against Vercel CLI
  `54.14.2` help, verified runbook links and authentication wording with `rg`,
  passed `git diff --check`, and passed
  `npm run release:check -- --base origin/main --branch
docs/task-315-protected-preview-agent-diagnostics` with no product version
  bump required.
- GitHub evidence: PR #333 passed branch-name, Quality Core, E2E Smoke, and
  Container Image checks. Copilot reviewed all changed files and produced no
  comments or unresolved threads.

# 2026-06-08 - Version history reconciliation

- Summary: Audited merged PR history from TASK-132/#270 (`v0.2.0`) through
  TASK-313/#329 and corrected the current app version to `v0.18.0`.
- Decision: Count non-doc `feature/*` PRs as minor releases, count
  release-impacting `fix/*` PRs as patch releases until the next minor, and
  ignore docs-only/task-tracking/dependency/investigation-report PRs. Commit
  count remains diagnostic metadata and does not influence SemVer.
- Evidence: Added `docs/releases/version-reconciliation-2026-06-08.md` with
  the PR-by-PR release path.

# 2026-06-06 - TASK-313 app version governance implemented

- Summary: Implemented branch-based product version governance. `feature/*`
  PRs now require a minor bump/reset patch, release-impacting `fix/*`,
  `refactor/*`, and `chore/*` PRs require patch bumps, and docs/dependabot/
  task-tracking work can hold steady unless explicitly released. Commit count
  remains diagnostic/build metadata, not part of the visible SemVer product
  version.
- Evidence: Added `npm run release:check`, CI guard wiring in Quality Core,
  release helper branch-type aliases, guard tests, changelog enforcement, and
  bumped the product version from `0.2.0` to `0.3.0` for this feature PR.
- Validation: `npm run release:check -- --base origin/main --branch
feature/task-313-version-governance`, focused Vitest for metadata/version
  guard tests, `npm run release:version -- feature --dry-run`, `npm run lint`,
  CI-shaped `npm test`, CI-shaped `npm run test:coverage`, and full-env
  `npm run build` passed. Local full test initially exposed a stale generated
  Prisma Client missing roadmap enum values; `npx prisma generate` restored the
  expected local generated client before the green run.
- PR: Opened PR #329, fixed Copilot's changelog-enforcement gap for
  non-production-bound version bumps, resolved the review thread, and verified
  GitHub checks passed: branch name, Quality Core, E2E Smoke, and Container
  Image.

# 2026-06-06 - TASK-313 app version governance created

- Summary: Created TASK-313 after reviewing the existing versioning history:
  TASK-087 exposed the running version, TASK-272 defined a release-version
  policy/helper, and TASK-132 made `package.json` the canonical product version
  at `0.2.0`.
- Decision: Treat the current stagnant `v0.2.0` as a release-governance gap.
  The follow-up task should align NexusDash with SemVer-oriented product
  releases, keep commit/build metadata separate from the product version, and
  add automation/guards so production releases cannot silently ship forever
  under the same version.

# 2026-06-06 - TASK-224 agent roadmap access started

- Summary: Started TASK-224 on
  `feature/task-224-agent-roadmap-access`, moved TASK-263 to completed after PR
  #320 merged, and drafted the active task brief.
- Decision: Add dedicated `roadmap:read`, `roadmap:write`, and
  `roadmap:delete` scopes instead of folding roadmap access into task scopes.
  Roadmap routes will use the same `requireApiPrincipal` and
  `AgentProjectAccessContext` pattern as task/context agent APIs, while
  roadmap services remain the authorization boundary.

# 2026-06-06 - TASK-224 agent roadmap access implemented

- Summary: Added dedicated roadmap credential scopes, Prisma enum migration,
  runtime scope mappings, agent-aware roadmap route handlers, service-level
  scope enforcement, hosted onboarding copy, and OpenAPI schemas/paths for
  roadmap phases, events, reorder, move, and delete operations.
- Evidence: Focused Vitest passed 8 files / 40 tests. `npm run lint`, local
  validation env `npm test`, local validation env `npm run test:coverage`, and
  local validation env `npm run build` passed. `npm run db:migrate` applied all
  migrations, including `20260606090000_task224_agent_roadmap_scopes`, against
  a fresh local PostgreSQL on host port 5433.

# 2026-06-06 - TASK-224 PR merged

- Summary: Merged TASK-224 through PR #326 after handling Copilot's five
  test-contract comments about the `forbidden` agent-scope error.
- Evidence: PR #326 merged as
  `3d497c77a790a14e32c9cb20a85349d2e448239e`; follow-up review fix
  `f1f800c41498966acadd55940906acb1b99a2677`; GitHub checks passed:
  `check-name`, `Quality Core (lint, test, coverage, build)`, `E2E Smoke
(Playwright)`, and `Container Image (build + metadata artifact)`.

# 2026-06-04 - TASK-263 realtime notification updates started

- Summary: Drafted the implementation brief for live in-app notification
  updates after inspecting notification services, account menu count rendering,
  awareness banner rendering, notification center list behavior, and the
  existing project activity SSE transport.
- Decision: Reuse the SSE-first realtime pattern for an authenticated
  account-scoped notification snapshot stream. `Notification` remains the
  source of truth; the stream publishes compact unread/version/latest-title
  state and the notification center refetches full rows when that version
  changes. Email digest batching remains separate.

# 2026-06-04 - TASK-263 account notification realtime implemented

- Summary: Implemented account-scoped live notification snapshots with SSE-first
  transport and polling fallback. Account menu badges, account notification
  links, awareness banners, and the notification center now consume live
  snapshots; the notification center refetches full rows when the snapshot
  version changes.
- Evidence: Added `/api/account/notifications/summary` and
  `/api/account/notifications/stream`, `NotificationLiveUpdates`, shared
  notification realtime client state, and service snapshot support. Focused
  notification tests passed 7 files / 41 tests. `npm run lint`, local
  PostgreSQL env `npm test`, local PostgreSQL env `npm run test:coverage`,
  local-safe `npm run build`, and local-safe `npm run test:e2e` passed. The
  first E2E run exposed that `networkidle` waits are incompatible with the new
  persistent account SSE connection; the projects helper now waits for visible
  UI readiness instead.

# 2026-06-04 - TASK-263 PR opened for maintainer review

- Summary: Opened ready PR #320 from
  `feature/task-263-live-notification-updates` and intentionally left it
  unmerged for maintainer review.
- Evidence: PR checks passed: `check-name`, `Quality Core (lint, test,
coverage, build)`, `E2E Smoke (Playwright)`, and `Container Image (build +
metadata artifact)`.

# 2026-06-04 - TASK-263 Copilot review handled

- Summary: Addressed all four Copilot comments by adding no-store headers to
  summary-route error responses, introducing a request-scoped cached server
  helper for initial notification snapshots, reusing that helper across chrome
  and notification-aware pages/layouts, and restoring `Link` navigation in the
  awareness banner.
- Evidence: Focused notification tests passed 7 files / 42 tests. `npm run
lint`, local PostgreSQL env `npm test` (118 files passed, 2 skipped; 880 tests
  passed, 2 skipped), local PostgreSQL env `npm run test:coverage`, and
  local-safe `npm run test:e2e` passed 8/8 Playwright specs.

# 2026-06-04 - TASK-312 hidden project refresh reconciliation

- Summary: Removed the user-facing project refresh prompt/button while keeping
  the internal pending-refresh safety path for edit locks and hidden tabs.
- Evidence: `ProjectLiveRefresh` now renders no UI for pending versions. Focused
  component coverage was updated so locked remote updates stay invisible and
  still auto-refresh once the lock clears. `npm test -- --run
tests/components/project-live-refresh.test.tsx`, `npm run lint`, local
  PostgreSQL env `npm test`, local PostgreSQL env `npm run test:coverage`, and
  local-safe `npm run build` passed. Local-safe `npm run test:e2e` passed 8/8
  specs after adding the expected local auth origin env. TASK-311 was moved to
  completed after PR #318 merged.

# 2026-05-31 - TASK-275 performance investigation completed

- Summary: Completed the app action-latency investigation and scoped TASK-276
  remediation around immediate local feedback, bounded refresh work, and
  before/after preview validation.
- Evidence: Added `docs/reports/task-275-performance-investigation.md`. Local
  Docker Postgres service probe showed core task/comment/context mutations in
  the 15-30 ms range, while full-board reorder took 113.9 ms for a 41-task
  board. Protected preview API probing via `vercel curl` exchanged the new
  credential successfully and measured task create at 2442.1 ms, task update at
  2152.4 ms, task list at 1776-1898 ms, and full-board reorder at 1551.3 ms on a
  warm repeat. Local Playwright timing against `next start` showed task creation
  at 4696.2 ms from submit to visible card, despite direct service creation
  measuring 22.1 ms. Code review found common flows gated by server
  confirmation plus broad `router.refresh()` calls; task creation, comments,
  task edits, context-card mutations, and project Server Actions all rely on
  refresh/navigation for visible completion. After Vercel deployment protection
  was disabled, direct preview API timings remained seconds-level: task create
  p50 2316.9 ms, task update p50 2029.4 ms, task list p50 1603.6 ms, and reorder
  p50 1109.2 ms. The earlier direct 401 was Vercel protection, not the app
  credential.

# 2026-05-31 - TASK-275/TASK-276 performance task split

- Summary: Split app performance work into investigation and implementation so
  remediation can be evidence-led while still targeting durable production-grade
  fixes for several-second action latency.
- Evidence: Promoted TASK-275 to the top of the execution queue as the
  measurement/root-cause investigation, created TASK-276 for implementation,
  updated `tasks/current.md` for TASK-275, and created
  `feature/task-275-performance-investigation` from current `origin/main`.

# 2026-05-31 - Backlog cleanup after TASK-307 merge

- Summary: Refreshed task tracking after the latest merged PRs so the backlog no
  longer lists completed work as active or deferred.
- Evidence: Moved TASK-307 to Completed after PR #309, updated TASK-306 as
  merged via PR #307, moved TASK-118 to Completed after PR #305, reset
  `tasks/current.md` to no active implementation task, and recorded TASK-307
  post-merge preview smoke evidence in its task brief.

# 2026-05-31 - TASK-307 agent comment credential identity

- Created TASK-307 to track dedicated agent credential presentation for task
  comments: display the credential label with ` (agent)` and use one shared
  robot-head-like avatar for all agent-authored comments.
- Added a task brief covering current behavior, scope, acceptance criteria,
  definition of done, and implementation notes around preserving the existing
  owner-principal authorization model while adding comment author metadata.
- Drafted `tasks/current.md` around TASK-307 after investigating the task
  comment service, comments API route, Prisma `TaskComment` model, task detail
  comment rendering, and existing agent-aware notification attribution. The
  selected implementation approach is to keep `authorUserId` as the owner/RLS
  actor while adding durable nullable agent credential id and label snapshot
  metadata to comments.
- Implemented TASK-307 locally by adding nullable `TaskComment` agent credential
  metadata, storing a label snapshot on agent-created comments, returning
  agent-aware comment authors through the comments API, rendering agent comments
  with a shared local robot-head-like avatar, and updating the agent OpenAPI
  schema/notes.
- Focused validation passed: `npx prisma generate`, `npx prisma validate`,
  task comment route tests, task detail comment rendering tests, agent
  onboarding docs tests, and `npm run lint`.
- Full local validation passed for `npm test`, `npm run test:coverage`, and
  `npm run build` with documented local DB env plus placeholder build-only
  secrets. Local `npm run test:e2e` rebuilt successfully but failed before app
  interaction because localhost PostgreSQL ports 5432/5433 were not reachable;
  `npx prisma migrate deploy` against the same env failed with a schema engine
  connection error.
- Superseded docs-branch PR #308 was closed after the implementation was moved
  onto `feature/task-307-agent-comment-identity`; PR #309 merged the feature on
  2026-05-31 after Quality Gates and Copilot review completed.

# 2026-05-31 - TASK-306 task comment mention cursor spacing

- Started TASK-306 from GitHub issue #306 on
  `fix/task-306-mention-cursor-spacing`.
- Read `agent.md`, `project.md`, `README.md`, and the issue body. The task
  requires a matching backlog/current task entry, a focused fix branch, ready PR,
  Copilot follow-up, branch-ref Vercel preview deploy, and Playwright validation
  against the preview URL.
- Initial investigation points to the task comment composer's transparent
  textarea mirror: the visible mention highlight uses chip padding and medium
  font weight while the actual caret is owned by the transparent textarea's
  plain text. That layout mismatch explains why text after a selected mention
  appears offset and the caret cannot visually reach the end.
- Implemented a textarea-mirror-specific mention highlight class that removes
  layout-affecting padding, inline-block display, and font-weight changes while
  preserving mention highlighting. The read-only mention chip styling remains
  unchanged.
- Extended the Playwright smoke task lifecycle flow to select a comment mention,
  type after it, assert the textarea value/caret end position, submit the
  comment, and verify a `task_comment_mention` notification row for the
  mentioned project member.
- Validation passed: `git diff --check`, `npm run lint`, focused mention/comment
  tests, full `npm test` with documented DB env, full `npm run test:coverage`
  with documented DB env, and `npm run build` with documented DB env plus
  placeholder production-only secrets.
- Local E2E bootstrap is blocked because Docker Desktop is unavailable:
  `npm run db:local:up` cannot connect to the `dockerDesktopLinuxEngine` pipe.
- PR #307 E2E initially failed because the smoke test typed immediately after
  clicking the autocomplete result, before the deferred animation-frame caret
  restoration completed. Tightened the component by imperatively syncing the
  textarea value and selection during mention selection, while keeping the
  animation-frame selection pass as a stabilization step.
- The next E2E run showed the stabilization frame could still jump the caret
  after the first characters were typed. Guarded the frame callback so it only
  restores selection when the textarea still contains the untouched replacement
  value.
- The follow-up E2E run passed the caret/value assertion and only failed on a
  strict-mode locator because the same mention appeared in the task description,
  card preview, and submitted comment. Scoped the rendered mention assertion to
  the submitted comment article.
- The next E2E run reached a stale test variable after reopening the task; the
  assertion now checks the comment suffix used by the mention comment flow.
- PR #307 checks are green on head
  `987f1fe26f6e5311346801615b8d76f723063914`: branch-name, Quality Core, E2E
  Smoke, and Container Image all passed.
- Copilot review completed with one actionable stale-variable comment. The
  thread was resolved after the current PR diff and green checks confirmed the
  assertion now uses `taskCommentSuffix`.
- Preview workflow run `26697364465` was dispatched with
  `action=deploy-preview` and
  `git_ref=fix/task-306-mention-cursor-spacing`. Logs show checkout of
  `refs/remotes/origin/fix/task-306-mention-cursor-spacing` and deployed commit
  `987f1fe26f6e5311346801615b8d76f723063914`; artifact URL:
  `https://nexus-dash-as20alnt0-dorian-agaesses-projects.vercel.app`.
- Playwright request validation against that preview passed using
  `tmp/project-access-cred.env`: health, agent token exchange, temporary task
  create, task comment create with `@dorianagaesse`, comment list verification,
  and cleanup verification with no `task306-preview-mention-*` tasks remaining.

## Entry Format

- `Date`
- `Type`: `Execution` | `Planning` | `Validation` | `Governance` | `Blocker`
- `Summary`
- `Evidence`: commands, PR number, preview URL, or impacted files

## Recent Entries (Most Relevant)

### 2026-05-30

- Type: Planning
- Summary: Started TASK-118 realtime collaboration implementation.
- Evidence: Created `feature/task-118-realtime-collaboration` from
  `origin/main`; replaced `tasks/current.md` with a TASK-118 execution brief;
  investigated project dashboard server/client data flow and existing
  `router.refresh()`-only mutation paths in Kanban, context cards, epics, and
  roadmap panels; selected project activity version polling on the current
  Prisma/PostgreSQL stack and recorded the decision in `adr/decisions.md`.

### 2026-05-30

- Type: Execution
- Summary: Implemented TASK-118 project activity polling and dashboard live refresh.
- Evidence: Added the `app.touch_project_activity` migration; introduced
  `lib/services/project-activity-service.ts` and
  `GET /api/projects/[projectId]/activity`; mounted `ProjectLiveRefresh` on the
  project dashboard; added panel-level refresh locks for Kanban, context cards,
  epics, and roadmap; and wired successful task, comment/reaction, attachment,
  context-card, epic, and roadmap mutations to advance project activity.

### 2026-05-30

- Type: Validation
- Summary: TASK-118 local validation passed except for Docker-blocked local E2E.
- Evidence: `npm run lint` passed. `DATABASE_URL=postgresql://nexus:nexus@localhost:5432/nexusdash DIRECT_URL=postgresql://nexus:nexus@localhost:5433/nexusdash npm test` passed (112 files passed, 2 skipped; 843 tests passed, 2 skipped). Same DB env `npm run test:coverage` passed (91.23% statements, 81.2% branches, 93.42% functions, 91.75% lines). Preview-style build env with distinct DB URLs plus `GOOGLE_TOKEN_ENCRYPTION_KEY` and `AGENT_TOKEN_SIGNING_SECRET` passed `npm run build`. `npx prisma validate` passed. `npm run db:local:up` failed because Docker Desktop's `dockerDesktopLinuxEngine` pipe is unavailable, so local Playwright E2E is blocked pending deploy-preview smoke.

### 2026-05-30

- Type: Validation
- Summary: TASK-118 PR #305 remote validation and preview deployment passed.
- Evidence: PR #305 opened at `https://github.com/dorianagaesse/nexus_dash/pull/305` from commit `4cc1167`. Quality Gates run `26689822570` passed Quality Core, Playwright E2E smoke, and container image artifact jobs. Manual deploy workflow `26689831199` deployed preview `https://nexus-dash-3dlunbbgu-dorian-agaesses-projects.vercel.app`. Direct preview smoke from this shell is blocked by Vercel protection because no `VERCEL_AUTOMATION_BYPASS_SECRET` is available locally; unauthenticated `/` and `/api/health/live` return 401.

### 2026-05-30

- Type: Execution
- Summary: Implemented TASK-274 production dependency audit remediation.
- Evidence: Created `chore/task-274-production-audit` from `origin/main`.
  Confirmed `next@16.2.6`, `eslint-config-next@16.2.6`, and `prisma@7.8.0`
  are already the latest npm stable versions. Added targeted npm overrides for
  `next` to use `postcss@8.5.15`, and for Prisma's `@prisma/dev` tree to use
  `@hono/node-server@1.19.14` and `hono@4.12.23`. Regenerated
  `package-lock.json` from the updated manifest so the production audit
  resolves the override tree.

### 2026-05-30

- Type: Validation
- Summary: TASK-274 local validation passed except for an environment-blocked
  local E2E database prerequisite.
- Evidence: `npm audit --omit=dev --audit-level=high` passed with 0
  vulnerabilities; `npm audit --omit=dev --audit-level=moderate` passed with 0
  vulnerabilities; `npm ls next postcss hono @hono/node-server prisma
@prisma/client --depth=2` showed Next using deduped `postcss@8.5.15` and
  Prisma's dev tree using overridden `@hono/node-server@1.19.14` /
  `hono@4.12.23`; `git diff --check` passed; `npm run lint` passed; explicit
  local PostgreSQL env `npm test` passed (109 files passed, 2 skipped; 837
  passed, 2 skipped); explicit local PostgreSQL env `npm run test:coverage`
  passed (91.23% statements, 81.2% branches, 93.42% functions, 91.75% lines);
  placeholder-production-env `npm run build` passed. Initial plain `npm test`
  failed because Vitest does not load `.env` and `DATABASE_URL` was unset.
  `npm run test:e2e` built successfully but Playwright tests could not complete:
  after installing Chromium with `npx playwright install chromium`, all eight
  E2E tests failed during setup because PostgreSQL was unreachable at
  `127.0.0.1:5432`; Docker Desktop was also unavailable
  (`dockerDesktopLinuxEngine` pipe missing), so the local DB prerequisite could
  not be started in this session.

### 2026-05-30

- Type: Validation
- Summary: TASK-274 PR automation passed and Copilot review produced no
  actionable comments.
- Evidence: Opened ready-for-review PR #304
  (`https://github.com/dorianagaesse/nexus_dash/pull/304`) at head
  `836e33e633353a527fa9efae36e5ef1336cdead0`. GitHub Actions passed Check
  Branch Name, Quality Core, E2E Smoke, and Container Image checks; Dependabot
  auto-triage jobs skipped as expected for a non-Dependabot branch. Copilot
  pull request review completed on 2026-05-30 and generated no inline comments
  or unresolved review threads.

### 2026-05-26

- Type: Execution
- Summary: Started TASK-266 from a dedicated worktree and implemented a
  transaction-client query serialization guard for Prisma's pg adapter path.
- Evidence: Created/used `../nexus_dash_task266` on
  `feature/task-266-pg-query-deprecation-cleanup`, rewrote
  `tasks/current.md` for TASK-266 acceptance and preview validation, and updated
  `lib/prisma.ts` to pass Prisma an external `pg.Pool` whose borrowed
  transaction clients serialize `query()` calls before returning to the
  adapter. Added focused coverage in
  `tests/lib/pg-transaction-query-serialization.test.ts`.

### 2026-05-26

- Type: Validation
- Summary: TASK-266 local validation passed for the transaction-client query
  serialization change.
- Evidence: `git diff --check`; focused
  `npm test -- --run tests/lib/pg-transaction-query-serialization.test.ts tests/lib/project-notification-email-service.test.ts tests/api/notification-email-dispatch.route.test.ts`
  (29 tests); `npm run lint`; local PostgreSQL env `npm test` (109 files
  passed, 2 skipped; 836 passed, 2 skipped); local PostgreSQL env
  `npm run test:coverage` (91.23% statements, 81.2% branches, 93.42%
  functions, 91.75% lines); preview-style env `npm run build`.

### 2026-05-26

- Type: Blocker
- Summary: TASK-266 remote automation and full preview smoke are blocked by
  external runtime/dispatch constraints after PR #293 was opened.
- Evidence: PR #293 is open and mergeable at head
  `1d4ca2e79d32db1dd10f8df665400955934d9e4a`, but GitHub reported no PR
  checks and repeated `gh workflow run` / Actions dispatch attempts for
  `quality-gates.yml`, `check-branch-names.yml`, and `deploy-vercel.yml`
  returned HTTP 500 `Failed to run workflow dispatch`. Direct Vercel preview
  deploys from the TASK-266 worktree succeeded, including
  `https://nexus-dash-8u5ltuc43-dorian-agaesses-projects.vercel.app`, but the
  deployment using normal preview env reported `/api/health/ready`
  `database-unreachable`, and the production env pulled from Vercel has empty
  `DATABASE_URL` / `DIRECT_URL` because DB runtime secrets are injected by the
  GitHub deploy workflow rather than stored in Vercel preview env. A protected
  dispatch smoke with outbound delivery disabled therefore cannot be completed
  until GitHub workflow dispatch recovers or the preview runtime receives the
  required DB/dispatch secrets through the expected deploy workflow.

### 2026-05-25

- Type: Execution
- Summary: Started TASK-269 GitHub Actions workflow cleanup.
- Evidence: Created `chore/task-269-workflow-cleanup` from `origin/main`, replaced `tasks/current.md` with the TASK-269 execution contract, audited the seven active workflows, and selected a conservative no-delete cleanup focused on least-privilege permissions plus a durable workflow inventory runbook.

### 2026-05-25

- Type: Execution
- Summary: Fixed Dependency Security workflow shell quoting during TASK-269 audit.
- Evidence: `gh workflow view dependency-security.yml` showed repeated scheduled failures. `gh run view 26391151111 --log-failed` showed Bash expanding JavaScript template literals in inline `node -e` snippets (`High/Critical: No such file or directory`, `${meta.total ?? 0}: bad substitution`). Replaced the snippets with quoted Node heredocs so summaries render and future failures reflect actual audit findings.

### 2026-05-25

- Type: Planning
- Summary: Added TASK-274 for the current Next.js production audit finding.
- Evidence: During TASK-269 validation, `npm audit --omit=dev --audit-level=high` failed on a high-severity `next` advisory. Added TASK-274 so the dependency/security update can be handled in a dedicated PR instead of mixing framework upgrades into workflow cleanup.

### 2026-05-25

- Type: Validation
- Summary: TASK-269 local validation passed with one expected audit follow-up.
- Evidence: Workflow YAML parsed with PyYAML for all seven active workflow files. `git diff --check`, `npm run lint`, local PostgreSQL `npm test` (108 files passed, 2 skipped; 834 passed, 2 skipped), local PostgreSQL `npm run test:coverage` (91.23% statements, 81.2% branches, 93.42% functions, 91.75% lines), and placeholder-env `npm run build` passed. `gh workflow view` succeeded for all seven workflows. `npm audit --omit=dev --audit-level=high` still fails on the current `next` advisory and is tracked as TASK-274.

### 2026-05-25

- Type: Execution
- Summary: Reapplied TASK-273 cost-aware notification email scheduling implementation after rollback.
- Evidence: Created `feature/task-273-cost-aware-scheduler-review` from the post-rollback `origin/main`, selected the documented no-new-cost 30-minute GitHub Actions cadence, added dispatcher scheduler-lag metrics, and updated workflow/runbook/project documentation to describe the new cadence and residual GitHub scheduler limitation.

### 2026-05-25

- Type: Validation
- Summary: TASK-273 reapply validation passed after using the explicit local PostgreSQL env.
- Evidence: Focused notification email tests passed (`npm test -- --run tests/lib/project-notification-email-service.test.ts tests/api/notification-email-dispatch.route.test.ts`, 26 tests). `npm run lint` and `git diff --check` passed. Plain `npm test` and `npm run test:coverage` initially failed because Vitest does not load `.env` and `DATABASE_URL` was unset; Docker Compose local Postgres could not bind because port 5432 was already allocated, but the documented local PostgreSQL URL was reachable and `npm run db:migrate` showed no pending migrations. With explicit `DATABASE_URL`/`DIRECT_URL`, `npm test` passed (108 files passed, 2 skipped; 833 passed, 2 skipped), `npm run test:coverage` passed (91.23% statements, 81.2% branches, 93.42% functions, 91.75% lines), and `npm run build` passed with safe local placeholder runtime secrets.

### 2026-05-25

- Type: Validation
- Summary: TASK-273 implementation is ready for fresh maintainer review.
- Evidence: Reapplied the implementation on `feature/task-273-cost-aware-scheduler-review` after rollback PR #290 merged. A new PR will be opened and left unmerged for maintainer approval.

### 2026-05-25

- Type: Planning
- Summary: Reviewed and refreshed the backlog after the TASK-273 planning merge.
- Evidence: Updated `tasks/backlog.md` with a 2026-05-25 review stamp, clarified that TASK-273's strategy brief merged via PR #280 while implementation remains pending, queued TASK-269 after scheduler work unless deferred, labeled TASK-266/TASK-133 as follow-ups, and corrected stale completed PR statuses for TASK-104 and TASK-127.

### 2026-05-22

- Type: Planning
- Summary: Created TASK-273 for cost-aware notification email scheduling improvements.
- Evidence: Production smoke after TASK-226/TASK-265 confirmed the durable notification email pipeline can reconcile and send, but user discussion identified the current 3-hour GitHub Actions bridge as too coarse and predictably batched compared with common production notification systems. Added `tasks/task-273-cost-aware-notification-email-scheduling.md`, queued TASK-273 in `tasks/backlog.md`, updated `tasks/current.md`, marked TASK-226 complete after PR #279, and recorded a proposed architecture direction in `adr/decisions.md` to keep the app-owned durable email queue while improving scheduler cadence under cost constraints.

### 2026-05-22

- Type: Execution
- Summary: Started TASK-226 production RLS remediation after prod smoke found no due-date reminder candidates.
- Evidence: Created branch `fix/task-226-due-reminder-rls` in `../nexus_dash_task226` from `origin/main`. Root cause analysis found due-date reminder discovery reading RLS-protected task rows without an actor context and reminder email queueing depending on a later global notification scan. Updated `tasks/current.md` and `tasks/backlog.md` for the focused production fix.

### 2026-05-22

- Type: Validation
- Summary: TASK-226 production RLS remediation passed local validation.
- Evidence: Due-date reminder reconciliation now scans verified recipients and runs task discovery under each recipient's RLS context, then creates/reuses the reminder notification and queues its email group immediately. Validation passed: focused `npm test -- --run tests/lib/project-notification-email-service.test.ts` (18 tests); `git diff --check`; `npm run lint`; local PostgreSQL env `npm test` (108 files passed, 832 tests passed, 2 skipped); local PostgreSQL env `npm run test:coverage` (91.23% statements, 81.2% branches, 93.42% functions, 91.75% lines); preview-style env `npm run build`.

### 2026-05-22

- Type: Execution
- Summary: TASK-226 addressed Copilot review feedback on verified-recipient scan scale.
- Evidence: Copilot flagged that due-date reconciliation materialized every verified user before applying the reminder cap. Added paginated recipient scanning with a 100-user batch size, cursor continuation, and early stop once the reminder cap is reached. Follow-up validation passed: focused service tests (19 tests), `git diff --check`, `npm run lint`, local PostgreSQL `npm test` (108 files passed, 833 tests passed, 2 skipped), local PostgreSQL `npm run test:coverage`, and preview-style `npm run build`.

### 2026-05-22

- Type: Validation
- Summary: Resolved PR #277 merge conflicts against current `origin/main`.
- Evidence: Merged `origin/main` at `d5464d8` into
  `feature/task-265-notification-actor-attribution`, preserved TASK-226
  due-date reminder updates, retained TASK-265 actor-attribution evidence, and
  adapted the email digest actor-precedence test to the new reminder
  reconciliation query flow. Validation passed: `git diff --check`, focused
  route/email tests (5 files, 71 tests), `npm run lint`, full `npm test` (108
  files passed, 831 tests passed, 2 skipped), `npm run test:coverage`, and
  `npm run build` with local placeholder runtime env.

### 2026-05-22

- Type: Execution
- Summary: Implemented TASK-265 notification actor attribution and
  self-notification rules.
- Evidence: Added explicit actor metadata to task assignment and comment
  mention notifications, including agent credential id/label and display copy
  such as `<credential> (agent)` for agent-authored activity. Human
  self-assignment and self-mention notifications are suppressed, while
  agent-to-owner notifications remain eligible. Validation passed with
  `git diff --check`, focused route/email tests, `npm run lint`, full
  `npm test`, `npm run test:coverage`, and `npm run build` using the local
  Postgres database and local-only build env.

### 2026-05-22

- Type: Planning
- Summary: Started TASK-265 in a dedicated worktree and cleaned stale execution
  queue entries.
- Evidence: Fetched current `origin/main` at `522daeb`, created
  `../nexus_dash_task265` on
  `feature/task-265-notification-actor-attribution`, moved merged TASK-271
  (PR #275) and TASK-272 (PR #276) from the execution queue to Completed in
  `tasks/backlog.md`, promoted TASK-265 to Active, and redrafted
  `tasks/current.md` with acceptance criteria, definition of done, local
  prerequisites, validation plan, and review workflow.

### 2026-05-22

- Type: Execution
- Summary: TASK-226 started from a dedicated worktree and branch with reminder recipient/idempotency decisions recorded before implementation.
- Evidence: Created `../nexus_dash_task226` on `feature/task-226-task-due-date-email-reminders` from `origin/main`. Rewrote `tasks/current.md` for TASK-226 and marked the backlog entry active. Decisions: due-date reminders target the current assignee, or the task creator when unassigned; recipients must still have project access; `Done`/archived tasks are excluded; source identity is `task_due_date_reminder` plus `<taskId>:<recipientUserId>:<deadlineDate>`; reminder notifications will feed the existing project notification email digest pipeline.

### 2026-05-22

- Type: Validation
- Summary: TASK-226 due-date reminder implementation passed local validation.
- Evidence: Added `task_due_date_reminder` notification mapping, dispatcher reconciliation for tasks exactly three calendar days from `deadlineAt`, shared project digest email rendering for due-date reminder items, notification center labeling, and documentation/runbook updates. Validation passed: `git diff --check`; focused `npm test -- --run tests/lib/task-deadline.test.ts tests/lib/notification-service.test.ts tests/lib/project-notification-email-service.test.ts tests/lib/outbound-email-templates.test.ts tests/api/notification-email-dispatch.route.test.ts` (5 files, 45 tests); `npm run lint`; local PostgreSQL env `npm test` (108 files passed, 827 tests passed, 2 skipped); `npm run test:coverage` (91.23% statements, 81.2% branches, 93.42% functions, 91.75% lines); local placeholder runtime env `npm run build`.

### 2026-05-22

- Type: Execution
- Summary: TASK-226 addressed Copilot review comments on PR #278.
- Evidence: Changed the due-date reminder eligibility query to compare `deadlineAt` to a bound date-only string cast with `CAST(... AS date)`, avoiding timezone-sensitive timestamp comparison. Canonicalized `createTaskDueDateReminderNotification()` so the validated top-level recipient id overrides stale metadata/source input before create/update. Follow-up validation passed: focused notification/email service tests (2 files, 28 tests), `npm run lint`, local placeholder runtime env `npm run build`, and `git diff --check`.

### 2026-05-22

- Type: Execution
- Summary: Started TASK-272 release version cadence and tagging policy.
- Evidence: Added `tasks/task-272-release-version-cadence-and-tagging.md`,
  promoted TASK-272 to active in `tasks/backlog.md`, created
  `docs/runbooks/release-versioning.md`, seeded `CHANGELOG.md`, and added the
  `npm run release:version` helper for dry-run and intentional
  `package.json`/`package-lock.json` product-version bumps.

### 2026-05-21

- Type: Execution
- Summary: Started TASK-271 to suppress repeated notification digest emails for
  already-delivered notifications.
- Evidence: User reported receiving repeated NexusDash notification reminder
  emails for notifications that had already been emailed but remained unread
  in-app. Created `fix/task-271-notification-email-no-repeat`, added
  `tasks/task-271-notification-email-delivery-deduplication.md`, and tightened
  `lib/services/project-notification-email-service.ts` so sent email items
  cover notification IDs permanently while pending/dispatching groups still use
  current fingerprints for pre-delivery refreshes. Added a dispatch-time guard
  so stale pending groups created before the fix are skipped when another sent
  group already covered their notification IDs.

### 2026-05-20

- Type: Execution
- Summary: Fixed notification email scheduler production target drift.
- Evidence: Recent scheduled `Notification Email Dispatch Scheduler` runs were
  calling a Vercel-protected deployment URL from
  `NOTIFICATION_EMAIL_DISPATCH_URL` and failing with Vercel Authentication
  `401` before reaching the app endpoint. Updated the GitHub repository and
  production-environment variable to `https://nexus-dash.app`, then changed the
  workflow so scheduled runs always default to production and only manual
  dispatch can override the target URL.

### 2026-05-20

- Type: Planning
- Summary: Added post-deploy operational and design assessment follow-ups.
- Evidence: Updated `tasks/backlog.md` to move merged TASK-268 and TASK-132 to
  completed, added TASK-269 for GitHub Actions workflow cleanup at the top of
  the execution queue, and added TASK-270 as a product-wide UI/UX design
  assessment that feeds existing refinement tasks instead of duplicating them.
  Added dedicated briefs in
  `tasks/task-269-github-actions-workflow-cleanup.md` and
  `tasks/task-270-app-ui-ux-design-assessment.md`.

### 2026-05-20

- Type: Governance
- Summary: Clarified Supabase runtime/admin connection policy after production
  credential repair.
- Evidence: Production and staging role checks confirmed `app_runtime` exists
  with no superuser/create-role/create-db/RLS-bypass privileges, while
  `postgres` remains admin-capable. The validated runtime shape is
  `app_runtime.<project-ref>` through the transaction pooler on port `6543`.
  Supabase direct-host DNS resolved IPv6-only from local diagnostics, so the
  docs now allow an admin `postgres.<project-ref>` session-pooler fallback for
  `DIRECT_URL` / `MIGRATION_DATABASE_URL` when direct connectivity is
  unavailable, while keeping admin/session-pooler credentials forbidden for
  `DATABASE_URL`.

### 2026-05-19

- Type: Validation
- Summary: TASK-132 PR #270 branch refreshed against current `main` and
  revalidated after PR #271 merged.
- Evidence: Merged `origin/main` into
  `feature/task-132-version-update-system`; resolved tracking-doc conflicts;
  confirmed the preview failure was the Vercel Preview `DATABASE_URL` session
  pooler on port `5432`, not a TASK-132 code regression; reran focused metadata
  tests, lint, full Vitest, coverage, production build, and `git diff --check`.

### 2026-05-19

- Type: Execution
- Summary: TASK-132 implemented production-grade app version metadata.
- Evidence: Bumped `package.json`/`package-lock.json` to `0.2.0`; changed
  `lib/app-metadata.ts` so the visible app label is the clean product version
  while revision/environment remain diagnostic metadata; updated
  `components/app-metadata-pill.tsx`, Vercel deploy metadata injection,
  `.env.example`, README, and the Vercel env runbook. Validation passed with
  focused metadata tests, lint, full Vitest, coverage, production build, and
  `git diff --check`; DB-backed tests used a temporary PostgreSQL 16 instance
  on port `55432` because Docker was not running.

### 2026-05-19

- Type: Validation
- Summary: TASK-132 branch-scoped preview workflow reached metadata resolution
  but was blocked by preview database env configuration.
- Evidence: Workflow run `26104594474` used workflow ref
  `feature/task-132-version-update-system`, checked out
  `origin/feature/task-132-version-update-system` at commit `f197129`
  before later documentation-only tracking updates, and resolved
  `APP_VERSION=0.2.0`, `APP_ENV=preview`, `COMMIT_SHA=f1971290c4909284e2a9f00fccb4dc52b816b892`,
  and `APP_REPOSITORY_URL=https://github.com/dorianagaesse/nexus_dash`. The
  deploy failed during Vercel preview build because the pulled preview
  `DATABASE_URL` still uses the Supabase session-pooler port `5432`; the
  existing runtime guard requires transaction-pooler port `6543`.

### 2026-05-19

- Type: Planning
- Summary: TASK-268 replaced the QStash scheduler path with a GitHub Actions production bridge.
- Evidence: User validated moving on without QStash because Upstash account/token setup was too fragile for the current stage. Added TASK-268, superseded active TASK-228, scheduled `.github/workflows/notification-email-dispatch.yml` every 3 hours, and documented that this bridge preserves durable/idempotent dispatch but no longer promises one-hour notification email delivery.

### 2026-05-16

- Type: Planning
- Summary: TASK-267 drafted dedicated handoff briefs for the next notification/email tasks.
- Evidence: Added `tasks/task-228-qstash-notification-email-scheduler-activation.md`, `tasks/task-265-notification-actor-attribution-and-self-notification-rules.md`, and `tasks/task-226-task-due-date-email-reminders.md`; linked them from `tasks/backlog.md`; kept the change documentation-only so scheduler activation, actor attribution, and due-date reminder implementation remain separate PRs.

### 2026-05-16

- Type: Planning
- Summary: TASK-264 cleaned the notification backlog path after production digest smoke.
- Evidence: Production multi-notification smoke succeeded: two atomic assignment notifications produced one grouped digest email after manual dispatch, and repeat dispatch sent nothing. The same smoke showed QStash/managed scheduling is not live yet, so TASK-228 was promoted as the next scheduler task. Added TASK-265 for agent/human notification attribution and self-notification rules, and TASK-266 for the recurring production `pg@9` client query deprecation warning observed in Vercel logs.

### 2026-05-16

- Type: Planning
- Summary: TASK-263 captured realtime in-app notification updates as a dedicated follow-up related to TASK-118.
- Evidence: PR #262 merged the email-only digest boundary and kept in-app notification surfaces atomic. Added a pending notification-specific realtime task for live notification-center rows, unread counts, and awareness banner updates without navigation/manual refresh, while requiring alignment with the broader TASK-118 realtime collaboration transport decision.

### 2026-05-16

- Type: Execution
- Summary: TASK-260 kept in-app notification awareness atomic while preserving email digests.
- Evidence: Production grouped-notification smoke showed the email digest layer works, but in-app awareness copy could read as a grouped notification (`+N more unread notifications`). Updated the notification awareness banner to show only the latest unread atomic notification and link to the notification center for the full list. Added component coverage proving the banner does not render grouped unread text while existing email-service coverage continues to prove recipient/project email batching.

### 2026-05-15

- Type: Execution
- Summary: TASK-259 added production Supabase project-ref guardrails after runtime DB drift incident.
- Evidence: Opened issue #260 after production authenticated successfully but showed no projects, indicating `DATABASE_URL` had been overwritten to a valid but wrong Supabase database while `DIRECT_URL`/`MIGRATION_DATABASE_URL` were unchanged. Added validation to compare Supabase project refs extracted from shared pooler usernames, direct DB hosts, and `SUPABASE_URL`; updated README and DB/env runbooks with recovery guidance that agents must not rewrite production secrets without explicit operator authorization.

### 2026-05-15

- Type: Validation
- Summary: TASK-259 local validation passed.
- Evidence: `npm ci`; `npm test -- --run tests/lib/env.server.test.ts` passed with 70 tests; `npm run lint` passed; local PostgreSQL `npm run db:migrate` passed with no pending migrations; local DB `NODE_ENV=test npm test` passed (107 files passed, 2 skipped; 809 tests passed, 2 skipped); local DB `NODE_ENV=test npm run test:coverage` passed with 91.23% statements, 81.2% branches, 93.42% functions, and 91.75% lines; production build passed with local PostgreSQL and safe local runtime secrets.

### 2026-05-15

- Type: Execution
- Summary: TASK-258 hardened production database pooling after `EMAXCONNSESSION` incident.
- Evidence: Opened issue #258 after production logs showed `DriverAdapterError: (EMAXCONNSESSION) max clients reached in session mode` on `/account/notifications` and `/`. Masked env inspection found the ignored production runtime `DATABASE_URL` shape used the Supabase pooler on port `5432` (session mode). Runtime validation now rejects Supabase session-pooler `DATABASE_URL` in production, accepts transaction-pooler port `6543`, and normalizes Prisma runtime URLs with Supabase transaction-pooler compatibility flags. GitHub production `DATABASE_URL` and Vercel Production `DATABASE_URL` were updated to the derived transaction-pooler shape without printing secret values.

### 2026-05-15

- Type: Validation
- Summary: TASK-258 local validation passed.
- Evidence: `npm ci`; `npm test -- --run tests/lib/env.server.test.ts` passed with 68 tests; `npm run lint` passed; `npm run db:local:up` could not bind port `5432` because another local PostgreSQL service was already using it; `npm run db:migrate` passed against the existing local `127.0.0.1:5432` database with no pending migrations; local DB `NODE_ENV=test npm test` passed (107 files passed, 2 skipped; 807 tests passed, 2 skipped); local DB `NODE_ENV=test npm run test:coverage` passed (91.23% statements, 81.2% branches, 93.42% functions, 91.75% lines); production-guarded `npm run build` passed with local PostgreSQL and safe local runtime secrets.

### 2026-05-14

- Type: Execution
- Summary: Hardened manual Vercel promote/rollback target handling after a failed promote run.
- Evidence: Run `25861160816` failed because `deployment_id_or_url` contained the same Vercel deployment URL twice, producing a malformed `.apphttps://...` target. The deploy workflow now normalizes the promote/rollback target once, trims accidental whitespace, warns and uses the first URL if two `https://` deployment URLs are pasted together, and uses the normalized value for inspect, promote/rollback, and the job summary.

### 2026-05-14

- Type: Validation
- Summary: Production notification email dispatch endpoint smoke passed with the protected Vercel production secret.
- Evidence: Pulled production Vercel env into ignored `tmp/vercel-production-smoke.env`, confirmed `https://nexus-dash.app/api/health/live` returned 200, and invoked `GET https://nexus-dash.app/api/cron/notification-emails` with `x-notification-email-dispatch-secret`. The endpoint returned 200 with `ok: true`, `groupsClaimed: 0`, `recipientEmailsAttempted: 0`, and `errors: 0`. A first `POST` probe returned 405, confirming QStash must call the documented `GET` method.

### 2026-05-14

- Type: Planning
- Summary: Added TASK-228 for QStash production scheduler activation after PR #254 merged.
- Evidence: PR #254 merged as `e83dfa73b9ede02775bdd3d8a467c4b521fe8f7b`. TASK-227 delivered the durable notification email orchestration and protected endpoint, but QStash itself is not provisioned in code. Because the Vercel plan will not be upgraded and Hobby cron cannot run sub-hour schedules, TASK-228 now tracks activation of an Upstash QStash Schedule or equivalent managed HTTP scheduler, including the 5-minute cadence, protected header, retries/visibility, redaction, and production smoke validation.

### 2026-05-13

- Type: Execution
- Summary: TASK-227 addressed Copilot PR #254 review feedback on migration backfills, retryability, reconciliation scale, dispatch-time verification, and env docs.
- Evidence: Changed the TASK-227 migration to backfill runtime-compatible grouping keys and ISO source fingerprints, merge duplicate pending project digest rows before adding the active grouping-key index, and declare the source fingerprint index in Prisma. Reconciliation now queries uncovered notification candidates directly instead of scanning all verified users or repeatedly consuming the cap on covered notifications. Stale claimed groups are released back to `pending` for retry. Dispatch reloads and rechecks `emailVerified` before sending. `.env.example` now matches the manual diagnostic workflow and preferred dispatch header.

### 2026-05-13

- Type: Validation
- Summary: TASK-227 Copilot follow-up passed focused, migration, lint, full test, coverage, and build validation.
- Evidence: Focused orchestration suite passed after review fixes with 4 files and 83 tests. A fresh temporary local database `nexusdash_task227_migration_check` applied all 35 migrations successfully via `npm run db:migrate`, then was dropped. `npm run lint` passed. Local PostgreSQL `NODE_ENV=test npm test` passed (107 files passed, 2 skipped; 802 tests passed, 2 skipped). Local PostgreSQL `NODE_ENV=test npm run test:coverage` passed (91.23% statements, 81.2% branches, 93.42% functions, 91.75% lines). Production-guarded `npm run build` passed with local PostgreSQL, disabled outbound delivery mode, localhost trusted origins, local agent signing secret, local Google token key, and explicit `NEXTAUTH_URL`/`NEXTAUTH_SECRET`.

### 2026-05-13

- Type: Execution
- Summary: TASK-227 started from the required dedicated worktree and audited TASK-225/PR #246 plus PR #252.
- Evidence: Reused existing worktree `../nexus_dash_task227`, switched it from deleted `docs/task-227-prod-notification-delivery` to `feature/task-227-production-grade-notification-email-orchestration` at `origin/main`, rewrote `tasks/current.md` for TASK-227, inspected PR #246 and PR #252, and checked recent `Notification Email Dispatch` runs. Run `25752062859` failed with empty dispatch URL/secret; run `25826658473` on `fix/task-225-notification-dispatch-workflow` reached Vercel deployment protection and returned 401 HTML; run `25826921991` on `main` still returned 401 through the bearer path.

### 2026-05-13

- Type: Execution
- Summary: TASK-227 replaced scan-time notification email dispatch with durable debounce orchestration.
- Evidence: Added TASK-227 migration `20260513120000_task227_notification_email_orchestration` for grouping keys, first/latest pending timestamps, send-after/max-send timestamps, claim state, attempt counters, and source fingerprints. Reworked `lib/services/project-notification-email-service.ts` so notification creation/refreshed paths enqueue pending recipient/project groups, dispatcher claims due groups with `FOR UPDATE SKIP LOCKED`, batches due groups by recipient, and records sent/skipped/failed outcomes against outbound delivery attempts. Wired ingestion from `lib/services/notification-service.ts`.

### 2026-05-13

- Type: Execution
- Summary: TASK-227 demoted GitHub Actions scheduling and documented the production scheduler decision.
- Evidence: `.github/workflows/notification-email-dispatch.yml` is now manual-only diagnostic tooling using `x-notification-email-dispatch-secret`. README/runbook guidance now states Vercel Cron is the preferred production path on a plan with sub-hour cadence, the current Hobby plan is blocked by daily-only cron, and a managed HTTP scheduler such as Upstash QStash Schedule is the Hobby-compatible production alternative. Preview validation remains manual endpoint invocation because Vercel Cron runs only on production deployments.

### 2026-05-13

- Type: Validation
- Summary: TASK-227 focused orchestration validation passed during implementation.
- Evidence: `npm ci`; `npx prisma validate`; `npm test -- --run tests/lib/project-notification-email-service.test.ts tests/api/notification-email-dispatch.route.test.ts tests/lib/outbound-email-templates.test.ts tests/lib/env.server.test.ts` passed with 4 files and 81 tests. Focused notification producer regression also passed with `npm test -- --run tests/lib/notification-service.test.ts tests/api/task-comments.route.test.ts tests/api/task-update.route.test.ts` (3 files, 41 tests).

### 2026-05-13

- Type: Validation
- Summary: TASK-227 local validation baseline passed.
- Evidence: `npm run lint`; local PostgreSQL `npm run db:migrate` applied `20260513120000_task227_notification_email_orchestration`; local DB `NODE_ENV=test npm test` passed (107 files passed, 2 skipped; 800 tests passed, 2 skipped); local DB `NODE_ENV=test npm run test:coverage` passed (91.23% statements, 81.2% branches, 93.42% functions, 91.75% lines); production-guarded `npm run build` passed with local PostgreSQL, disabled outbound delivery mode, localhost trusted origins, local agent signing secret, local Google token key, and explicit `NEXTAUTH_URL`/`NEXTAUTH_SECRET`. `npm run db:local:up` was blocked by port 5432 already being allocated, so the existing local PostgreSQL service was used.

### 2026-05-13

- Type: Planning
- Summary: Added TASK-227 to clarify the production-grade notification email refactor.
- Evidence: Added `tasks/task-227-production-grade-notification-email-orchestration.md` and queued TASK-227 in `tasks/backlog.md`. The task captures the product goal as grouped project notification email delivery with debounce and a hard maximum delay, separates TASK-226 due-date reminder business logic, directs the next implementation away from GitHub Actions as the primary production scheduler, and updates TASK-225 tracking to reflect that PR #246 has merged.

### 2026-05-08

- Type: Execution
- Summary: TASK-104 follow-up made email-only project invites email-first in the owner UI.
- Evidence: Updated the sharing composer to show `Send invitation` for unmatched email addresses, show an invitation-sent state without exposing the raw link after successful delivery, keep copy-link fallback only for failed/skipped delivery and pending invitations, and reword owner feedback away from link creation. Focused validation passed with `npm test -- tests/components/project-dashboard-owner-sharing-panel.test.tsx tests/components/project-dashboard-owner-access-panel.test.tsx` and `npm run lint`.

### 2026-05-07

- Type: Execution
- Summary: TASK-104 implemented app-managed project invitation email delivery.
- Evidence: Added trusted-origin invite email sending for owner-created invitations, a resend endpoint at `/api/projects/[projectId]/sharing/invitations/[invitationId]/email`, owner UI delivery feedback and resend controls, safe outbound metadata, and copy-link fallback preservation. Updated `lib/services/project-collaboration-service.ts`, sharing API routes, owner sharing/access panels, component/API/service tests, and the outbound email runbook.

### 2026-05-07

- Type: Validation
- Summary: TASK-104 passed local validation and live invitation-email smoke testing.
- Evidence: `npm ci`; `npx prisma generate`; local migration deploy against the existing `127.0.0.1:5432` PostgreSQL service; focused invite-email tests passed (5 files, 23 tests); `npm run lint`; local DB `NODE_ENV=test npm test` passed (105 files passed, 2 skipped; 778 tests passed, 2 skipped); local DB `NODE_ENV=test npm run test:coverage` passed with 91.23% statements, 81.2% branches, 93.42% functions, and 91.75% lines; production-guarded `OUTBOUND_EMAIL_DELIVERY_MODE=disabled npm run build` passed after an initial expected local build guard failure without `RESEND_API_KEY`; `npm run test:e2e` passed all 8 Playwright tests. Manual live smoke created local project `cmovu31nw0000swsz9nhd1q80`, invited `galo.guccy@gmail.com` as an email-only recipient and `dorian.agaesse@gmail.com` as a matched verified local account, and recorded two sent `project_invitation` outbound delivery rows with provider message ids present.

### 2026-05-07

- Type: Governance
- Summary: TASK-104 PR #245 passed required checks and Copilot review follow-up.
- Evidence: PR #245 was opened from `feature/task-104-invite-email-delivery`. Copilot's three actionable threads were addressed in commit `49ea2e4` by validating invite URL origins, separating original inviter metadata from resend actor metadata, and restoring jsdom globals in roadmap component tests. Post-review focused validation passed with `npm test -- tests/lib/project-collaboration-service.test.ts tests/components/project-roadmap-panel.test.tsx`, `npm run lint`, and production-guarded `OUTBOUND_EMAIL_DELIVERY_MODE=disabled npm run build`; GitHub checks passed for `check-name`, `Quality Core`, `E2E Smoke`, and `Container Image`.

### 2026-05-07

- Type: Execution
- Summary: TASK-104 follow-up changed project invitation expiry to 24 hours.
- Evidence: Replaced the previous project invitation TTL constant with a 24-hour policy in `lib/services/project-collaboration-service.ts` and pinned service coverage to assert new invitations are created with `now + 24h`. Focused validation passed with `npm test -- tests/lib/project-collaboration-service.test.ts`.

### 2026-05-07

- Type: Execution
- Summary: TASK-125 implemented the outbound email foundation with durable provider-aware delivery records.
- Evidence: Added `OutboundEmailDelivery` schema/migration, `sendOutboundEmail`, typed auth/project-invitation/smoke template keys, Resend delivery-mode config through `lib/env.server.ts`, provider-safe structured logging, and refactored email verification/password reset sends onto the shared foundation while leaving owner-triggered invite email delivery for TASK-104.

### 2026-05-07

- Type: Validation
- Summary: TASK-125 passed local validation and a live outbound email smoke.
- Evidence: `npm ci`; `npx prisma generate`; local migration deploy against the existing `127.0.0.1:5432` PostgreSQL service; focused `npm test -- --run tests/lib/outbound-email-service.test.ts tests/lib/email-verification-service.test.ts tests/lib/password-reset-service.test.ts tests/lib/env.server.test.ts`; `npm run lint`; local DB `NODE_ENV=test npm test`; local DB `NODE_ENV=test npm run test:coverage`; production-guarded `npm run build`; live smoke with `RUN_OUTBOUND_EMAIL_SMOKE=1`, `OUTBOUND_EMAIL_DELIVERY_MODE=live`, and `OUTBOUND_EMAIL_SMOKE_TO=dorian.agaesse@gmail.com`; `npm run test:e2e` rerun with trusted localhost origins passed all 8 Playwright tests after the first run exposed missing local `TRUSTED_ORIGINS`.

### 2026-05-07

- Type: Validation
- Summary: TASK-125 PR #243 Copilot review feedback was addressed and required checks passed.
- Evidence: Copilot produced three actionable comments; commit `925af2a` sanitized project-invitation email subject/text fields, made failed-delivery record updates non-throwing, and stored omitted delivery metadata as SQL NULL. Revalidated with focused outbound email tests, `npm run lint`, local DB `npm test`, local DB `npm run test:coverage`, and production-guarded `npm run build`. Replied to and resolved all three Copilot threads; PR checks passed after the follow-up: `check-name`, `Quality Core`, `E2E Smoke`, and `Container Image`.

### 2026-05-04

- Type: Governance
- Summary: Tightened the repository agent workflow contract for worktrees, branch prefixes, mandatory PRs, and final push parity.
- Evidence: Updated `agent.md` and `CLAUDE.md` so GitHub issue work maps to `fix/*`, docs-only repository changes still require PRs, task worktree creation points to `npm run worktree:create -- TASK-XXX slug`, and completed local work must be pushed so the remote branch matches the handoff state.

### 2026-05-04

- Type: Validation
- Summary: Agent workflow contract documentation cleanup passed whitespace and lint validation.
- Evidence: `git diff --check`; `npm ci` in the docs worktree to provide ignored local dependencies; `npm run lint`.

### 2026-05-04

- Type: Execution
- Summary: TASK-124 PR #211 follow-up fixed the remaining mention display regressions reported from task comments and edited task descriptions.
- Evidence: Comment composer mention mirrors now hide discriminator text without extending the visible `@name` highlight or leaving a blank tail; task-description view rendering normalizes split text nodes before mention highlighting so earlier mentions remain highlighted after later edits add more mentions. Updated `lib/content-with-mentions.tsx`, `components/kanban/task-detail-modal.tsx`, `components/rich-text-content.tsx`, `tests/components/rich-text-content.test.ts`, `tests/components/rich-text-editor.test.ts`, and `tasks/current.md`.

### 2026-05-04

- Type: Validation
- Summary: TASK-124 remaining mention regression fixes passed focused local validation.
- Evidence: `npx -p node@20.19.0 node node_modules/vitest/vitest.mjs run tests/components/rich-text-content.test.ts tests/components/rich-text-editor.test.ts tests/lib/mention.test.ts tests/components/mention-autocomplete.test.ts`; `npm run lint`; build with Node `20.19.0` and test env values via `npx -p node@20.19.0 node node_modules/next/dist/bin/next build`.

### 2026-05-03

- Type: Execution
- Summary: TASK-124 PR #211 follow-up fixed mention display regressions from task view mode and comment composer mirrors.
- Evidence: Visible mentions now render as highlighted `@name` text without discriminators while retaining discriminator-backed lookup/storage where needed; updated `lib/content-with-mentions.tsx`, `components/kanban/task-detail-modal.tsx`, `components/rich-text-content.tsx`, `tests/components/rich-text-content.test.ts`, and `tasks/current.md`.

### 2026-05-03

- Type: Validation
- Summary: TASK-124 mention display follow-up passed lint, focused mention/rich-text tests, and production build locally.
- Evidence: `npm run lint`; `npm test -- tests/lib/mention.test.ts tests/components/mention-autocomplete.test.ts`; `npx -p node@20.19.0 node node_modules/vitest/vitest.mjs run tests/components/rich-text-content.test.ts tests/lib/mention.test.ts tests/components/mention-autocomplete.test.ts`; build with Node `20.19.0` and test env values via `npx -p node@20.19.0 node node_modules/next/dist/bin/next build`. Default workstation Node `20.17.0` still reproduces the known jsdom worker `ERR_REQUIRE_ESM` startup blocker for component tests.

### 2026-04-29

- Type: Execution
- Summary: TASK-123 Copilot review follow-up tightened notification durability and read-path efficiency before preview deployment.
- Evidence: Addressed six PR #210 review threads by adding typed error handling for notification read-state writes, making notification timestamps deterministic across render environments, tightening the notification RLS update policy to preserve recipient email binding, and changing invitation sync to batch missing-row creation/stale resolution instead of refreshing every active invitation during list/count reads.

### 2026-04-29

- Type: Validation
- Summary: TASK-123 Copilot follow-up passed the repository validation baseline locally.
- Evidence: `DATABASE_URL=... DIRECT_URL=... npm test -- tests/lib/notification-service.test.ts tests/components/notification-center-list.test.ts tests/app/account-notifications-actions.test.ts`; `npm run lint`; `DATABASE_URL=... DIRECT_URL=... npm test`; `DATABASE_URL=... DIRECT_URL=... npm run test:coverage`; `DATABASE_URL=... DIRECT_URL=... AGENT_TOKEN_SIGNING_SECRET=... RESEND_API_KEY=... GOOGLE_TOKEN_ENCRYPTION_KEY=... npm run build`. A first build attempt used a too-short local `AGENT_TOKEN_SIGNING_SECRET` and failed env validation before succeeding with a 32-character test secret.

### 2026-04-29

- Type: Validation
- Summary: TASK-123 preview deployment completed from the active branch ref after Copilot review follow-up.
- Evidence: Ran `gh workflow run deploy-vercel.yml -f action=deploy-preview -f git_ref=feature/task-123-notification-center`; workflow run `25097818406` succeeded and produced preview `https://nexus-dash-lzzh9ro0y-dorian-agaesses-projects.vercel.app`. Log evidence includes `ref: feature/task-123-notification-center`, fetch of `origin/feature/task-123-notification-center`, and checkout command `git checkout --progress --force -B feature/task-123-notification-center refs/remotes/origin/feature/task-123-notification-center`. Direct preview browser automation was not run because the preview is Vercel SSO-protected and no `VERCEL_AUTOMATION_BYPASS_SECRET` was available locally; PR CI E2E Smoke passed on run `25097764300`.

### 2026-04-29

- Type: Execution
- Summary: TASK-123 delivered the durable in-app notification center foundation with project invitations as the first producer.
- Evidence: Added `Notification` schema/migration/RLS, implemented `lib/services/notification-service.ts`, integrated invitation create/replace/revoke/respond lifecycle with notification delivery/resolution, replaced invitation-specific account menu/count behavior with notification unread counts, added `/account/notifications`, replaced the account invitation card with a notification-center entry, and routed quick awareness banners to the notification center.

### 2026-04-29

- Type: Validation
- Summary: TASK-123 passed local lint, focused notification tests, full Vitest, coverage, and production build after restoring stale local dependencies to the repo-required Prisma 7 toolchain.
- Evidence: `npm install`; `DATABASE_URL=... DIRECT_URL=... node node_modules/prisma/build/index.js generate`; `npm run lint`; focused `npm test -- tests/lib/notification-service.test.ts tests/components/notification-center-list.test.ts tests/components/account-menu.test.ts tests/app/account-notifications-actions.test.ts tests/lib/project-collaboration-service.test.ts`; `DATABASE_URL=... DIRECT_URL=... npm test`; `DATABASE_URL=... DIRECT_URL=... npm run test:coverage`; `DATABASE_URL=... DIRECT_URL=... AGENT_TOKEN_SIGNING_SECRET=... RESEND_API_KEY=... GOOGLE_TOKEN_ENCRYPTION_KEY=... npm run build`. Initial `npm test` without `DATABASE_URL` failed at env bootstrap before affected suites executed.

### 2026-04-29

- Type: Blocker
- Summary: TASK-123 local Playwright validation could not complete against the local E2E fixture.
- Evidence: `npm run test:e2e -- --grep "task lifecycle and attachment interaction flow"` first failed because Chromium was missing; after `npx playwright install chromium`, the focused smoke built successfully but failed in `tests/e2e/helpers/auth-helpers.ts` during Prisma seeded-user creation before browser flow execution, matching the local validation fragility tracked by `TASK-131`.

### 2026-04-27

- Type: Execution
- Summary: TASK-130 roadmap follow-up fixed a connector-centering bug by replacing the old fixed-height desktop math with measured event-card centers, and milestone lane markers now inherit a status tone from their child events so lane chrome reflects planned, active, or reached state.
- Evidence: Updated `components/project-roadmap-panel.tsx` and `tasks/current.md`.

### 2026-04-27

- Type: Validation
- Summary: The connector-centering follow-up passed focused lint, a production build, and fresh preview validation on the branch-head roadmap deployment.
- Evidence: `npm run lint -- components/project-roadmap-panel.tsx`; env-overridden `npm run build`; preview deploy plus Playwright smoke against the latest branch-head preview.

### 2026-04-27

- Type: Execution
- Summary: TASK-130 modal follow-up aligned the light-theme event dialog with the darker unified surface treatment, reordered fields into the intended top-down authoring flow, and removed the extra milestone-placement shell so the picker matches the status control pattern.
- Evidence: Updated `components/project-roadmap-panel.tsx` and `tasks/current.md`.

### 2026-04-25

- Type: Execution
- Summary: TASK-130 roadmap polish tightened the event modal by removing the redundant edit-state inner callout, replacing icon-heavy roadmap dropdowns with more compact task-style pickers, clamping dropdown positioning so the status control no longer overflows the dialog, and strengthening milestone lane headers without introducing non-standard modal gradients.
- Evidence: Updated `components/project-roadmap-panel.tsx` and `tasks/current.md`.

### 2026-04-25

- Type: Validation
- Summary: The roadmap modal follow-up passed focused lint, a production build, and protected-preview Playwright validation against the latest branch-head deployment after the selector sizing and milestone-header refinements landed.
- Evidence: `npm run lint -- components/project-roadmap-panel.tsx`; env-overridden `npm run build`; workflow `Deploy Vercel (CD + Rollback)` run to be refreshed for the latest branch head with explicit `git_ref=feature/task-130-roadmap-groups`; preview Playwright smoke `npx playwright test tests/e2e/smoke-project-task-calendar.spec.ts --grep 'roadmap event-first milestone flow'`.

### 2026-04-24

- Type: Execution
- Summary: TASK-130 was refined into an event-first roadmap experience: the dashboard now creates `New event` items directly, treats milestones as structural lanes instead of authored cards, moves roadmap below Kanban, keeps drag handles inside event cards, supports regrouping events into existing milestones or a new trailing milestone lane, and fixes roadmap dialogs so they render as true viewport overlays.
- Evidence: Updated `components/project-roadmap-panel.tsx`, `app/projects/[projectId]/page.tsx`, `tests/components/project-roadmap-panel.test.tsx`, `tests/e2e/smoke-project-task-calendar.spec.ts`, `tasks/current.md`, `README.md`, and `project.md`; commit `186eeac`; PR `#198`.

### 2026-04-24

- Type: Validation
- Summary: The event-first TASK-130 refinement passed lint, a production build with repo-aligned preview-safe env overrides, and protected-preview Playwright validation on the deployed branch preview, including the full critical dashboard smoke suite.
- Evidence: `npm run lint -- components/project-roadmap-panel.tsx app/projects/[projectId]/page.tsx tests/components/project-roadmap-panel.test.tsx tests/e2e/smoke-project-task-calendar.spec.ts`; env-overridden `npm run build` with direct Supabase host plus `GOOGLE_TOKEN_ENCRYPTION_KEY` and `AGENT_TOKEN_SIGNING_SECRET`; workflow `Deploy Vercel (CD + Rollback)` run `24877497847` with explicit `git_ref=feature/task-130-roadmap-groups`; log evidence shows `actions/checkout@v6`, `ref: feature/task-130-roadmap-groups`, and `git checkout --progress --force -B feature/task-130-roadmap-groups`; preview URL `https://nexus-dash-27ddw5ukv-dorian-agaesses-projects.vercel.app`; `.env`-loaded `PLAYWRIGHT_BASE_URL=https://nexus-dash-27ddw5ukv-dorian-agaesses-projects.vercel.app` plus `VERCEL_AUTOMATION_BYPASS_SECRET=...` with `npx playwright test tests/e2e/smoke-project-task-calendar.spec.ts --grep 'roadmap event-first milestone flow'` passed and the full `npx playwright test tests/e2e/smoke-project-task-calendar.spec.ts` suite passed (`5 passed`).

### 2026-04-23

- Type: Execution
- Summary: TASK-130 replaced the flat roadmap milestone strip with a grouped roadmap model built around milestone phases plus child events, preserving existing roadmap data through migration and adding direct dashboard editing with drag-and-drop sequencing for both phases and events.
- Evidence: Replaced `RoadmapMilestone` with `RoadmapPhase` and `RoadmapEvent` in `prisma/schema.prisma` plus migration `prisma/migrations/20260423201000_task130_roadmap_v2/migration.sql`; rewrote roadmap services/routes in `lib/services/project-roadmap-service.ts` and `app/api/projects/[projectId]/roadmap/**`; rebuilt the grouped roadmap UI in `components/project-roadmap-panel.tsx` and `app/projects/[projectId]/project-roadmap-panel-section.tsx`; updated roadmap docs in `README.md`, `project.md`, `tasks/current.md`, and `tasks/backlog.md`; PR `#198`.

### 2026-04-23

- Type: Validation
- Summary: TASK-130 passed local Prisma regeneration, focused roadmap regressions, lint, production build, and protected-preview Playwright validation after adding explicit Vercel preview-bypass header support so the smoke suite could target deployed branch previews directly and after addressing the remaining Copilot review follow-ups.
- Evidence: `npx -y node@22 node_modules\\prisma\\build\\index.js generate`; `npx -y node@22 node_modules\\vitest\\vitest.mjs run tests/api/project-roadmap.route.test.ts tests/components/project-roadmap-panel.test.tsx tests/lib/project-roadmap-service.test.ts`; `npm run lint`; env-loaded `npm run build` with preview-safe overrides for `DIRECT_URL`, `VERCEL_ENV`, `RESEND_API_KEY`, `AGENT_TOKEN_SIGNING_SECRET`, and `GOOGLE_TOKEN_ENCRYPTION_KEY`; workflow `Deploy Vercel (CD + Rollback)` run `24863190808` with `action=deploy-preview` and explicit `git_ref=feature/task-130-roadmap-groups`; log evidence shows `actions/checkout@v6`, `ref: feature/task-130-roadmap-groups`, and `git checkout --progress --force -B feature/task-130-roadmap-groups`; preview URL `https://nexus-dash-kcse5jmrn-dorian-agaesses-projects.vercel.app`; `PLAYWRIGHT_BASE_URL=https://nexus-dash-kcse5jmrn-dorian-agaesses-projects.vercel.app` plus `VERCEL_AUTOMATION_BYPASS_SECRET=...` with `npx -y node@22 node_modules\\playwright\\cli.js test tests/e2e/smoke-project-task-calendar.spec.ts` passed (`5 passed`).

### 2026-04-23

- Type: Execution
- Summary: TASK-106 roadmap follow-up refined the first milestone UI by removing the persistent explanatory hero copy, replacing the long desktop cross-rail with a card-to-card journey treatment, deduplicating deadline display, clamping card descriptions, and adding a dedicated milestone detail view triggered by a `View` action.
- Evidence: Updated `components/project-roadmap-panel.tsx`, added roadmap detail-view regression coverage in `tests/components/project-roadmap-panel.test.tsx`, and recorded the future section-help affordance follow-up in `tasks/backlog.md` as `TASK-134` (originally `TASK-129`, renumbered to resolve a duplicate-ID conflict).

### 2026-04-22

- Type: Execution
- Summary: TASK-107 follow-up refined the epic registry UX to sit between project context and Kanban, removed the extra epic-header subtitle for better section consistency, made `New epic` expand the collapsed section before opening the form, and replaced the full-card light gradient treatment with a more consistent accent-strip/card treatment that stays readable in dark mode.
- Evidence: Updated `app/projects/[projectId]/page.tsx`, `components/project-epic-panel.tsx`, and added focused regression coverage in `tests/components/project-epic-panel.test.tsx`.

### 2026-04-22

- Type: Execution
- Summary: Hardened the new epic server section so an epic-fetch failure no longer crashes the whole project page; the section now logs the server error and degrades to an inline epic-panel warning instead of surfacing a route-level error boundary.
- Evidence: Updated `app/projects/[projectId]/project-epic-panel-section.tsx` to catch/log `listProjectEpics(...)` failures and render `ProjectEpicPanel` with a temporary load error banner.

### 2026-04-22

- Type: Governance
- Summary: Clarified the repository release workflow so coding tasks are not considered handoff-ready without an open PR, and branch-scoped preview validation now explicitly requires passing the branch `git_ref` and confirming from workflow logs that the requested branch ref was checked out.
- Evidence: Updated `agent.md` execution-contract bullets covering mandatory PR creation, branch-ref preview invocation, and workflow-log verification expectations.

### 2026-04-22

- Type: Execution
- Summary: TASK-107 implemented project-scoped epics end to end as dedicated planning entities with CRUD support, nullable task-to-epic links, automatic epic status/progress rollups, a colorful project epic registry section, and epic visibility across task create/edit/detail/Kanban plus agent-facing API documentation.
- Evidence: Added `Epic` plus `Task.epicId` in `prisma/schema.prisma` with migration `prisma/migrations/20260422103000_task107_project_epics/migration.sql`; added `lib/epic.ts` and `lib/services/project-epic-service.ts`; added epic routes in `app/api/projects/[projectId]/epics/route.ts` and `app/api/projects/[projectId]/epics/[epicId]/route.ts`; updated task/project service and API contracts in `lib/services/project-service.ts`, `lib/services/project-task-service.ts`, `app/api/projects/[projectId]/tasks/route.ts`, and `app/api/projects/[projectId]/tasks/[taskId]/route.ts`; added the project epic section and epic task surfaces in `app/projects/[projectId]/project-epic-panel-section.tsx`, `components/project-epic-panel.tsx`, `components/create-task-dialog.tsx`, `components/kanban-board.tsx`, `components/kanban/kanban-columns-grid.tsx`, `components/kanban/task-detail-modal.tsx`, and related onboarding/docs updates in `lib/agent-onboarding.ts`, `components/agent-onboarding/agent-onboarding-guide.tsx`, and `project.md`.

### 2026-04-22

- Type: Validation
- Summary: TASK-107 local validation passed for lint, focused regressions, full Vitest, coverage, Prisma client generation, and production build; the follow-up Copilot review fixes also passed the same baseline after tightening epic form close-state handling and aligning epic name uniqueness with the database layer.
- Evidence: `npm run lint`; `npx -y -p node@20.19.0 node .\\node_modules\\prisma\\build\\index.js generate`; `npx -y -p node@20.19.0 node .\\node_modules\\vitest\\vitest.mjs run tests\\lib\\project-epic-service.test.ts tests\\lib\\epic.test.ts tests\\api\\project-epics.route.test.ts --pool=threads --maxWorkers=1 --no-file-parallelism`; `$env:DATABASE_URL='postgresql://localhost:5432/postgres'; $env:DIRECT_URL='postgresql://localhost:5433/postgres'; npx -y -p node@20.19.0 node .\\node_modules\\vitest\\vitest.mjs run --pool=threads --maxWorkers=1 --no-file-parallelism`; same env with `--coverage`; same env plus `GOOGLE_TOKEN_ENCRYPTION_KEY` and `AGENT_TOKEN_SIGNING_SECRET` with `npx -y -p node@20.19.0 node .\\node_modules\\next\\dist\\bin\\next build`.

### 2026-04-22

- Type: Blocker
- Summary: TASK-107 local Playwright coverage remains blocked in this workstation session before browser interaction because the required PostgreSQL-backed fixture state is unavailable, so authenticated E2E seed user creation fails before the app can boot into the smoke flows.
- Evidence: `$env:DATABASE_URL='postgresql://localhost:5432/postgres'; $env:DIRECT_URL='postgresql://localhost:5433/postgres'; $env:GOOGLE_TOKEN_ENCRYPTION_KEY='0123456789abcdef0123456789abcdef'; $env:AGENT_TOKEN_SIGNING_SECRET='0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'; npx -y -p node@20.19.0 node .\\node_modules\\playwright\\cli.js test` failed in `tests/e2e/password-recovery.spec.ts` and `tests/e2e/helpers/auth-helpers.ts` with `PrismaClientKnownRequestError` during `prisma.user.create(...)` setup.

### 2026-04-21

- Type: Execution
- Summary: TASK-101 implemented first-class task ownership and provenance end to end so tasks now persist creator, updater, and optional assignee metadata and surface avatar-backed attribution across task cards, task detail, create/edit flows, comments, and task-related attachment activity.
- Evidence: Added task ownership fields plus migration `prisma/migrations/20260421131500_task101_task_ownership_and_provenance/migration.sql`; updated `prisma/schema.prisma`, `lib/services/project-task-service.ts`, `lib/services/project-service.ts`, `lib/services/project-task-comment-service.ts`, `lib/services/project-attachment-service.ts`, `app/api/projects/[projectId]/tasks/route.ts`, `app/projects/[projectId]/kanban-board-section.tsx`, `components/kanban-board.tsx`, `components/kanban/task-detail-modal.tsx`, `components/kanban/kanban-columns-grid.tsx`, `components/create-task-dialog.tsx`, `components/kanban-board-types.ts`, `lib/agent-onboarding.ts`, and related API/service tests.

### 2026-04-21

- Type: Validation
- Summary: TASK-101 local validation passed for lint, targeted regressions, full Vitest suite, coverage, and production build after regenerating Prisma client artifacts with a Node `20.19.0` runtime compatible with the current Prisma `7.7` toolchain.
- Evidence: `npm run lint`; `npx vitest run tests/lib/project-attachment-service.test.ts tests/api/task-create.route.test.ts tests/api/task-comments.route.test.ts tests/api/task-update.route.test.ts tests/api/tasks-reorder.route.test.ts tests/api/agent-project-routes.test.ts tests/lib/project-service.test.ts`; `$env:DATABASE_URL='postgresql://localhost:5432/postgres'; $env:DIRECT_URL='postgresql://localhost:5432/postgres'; npx -y -p node@20.19.0 node .\\node_modules\\vitest\\vitest.mjs run`; same env with `--coverage`; `npx -y -p node@20.19.0 node .\\node_modules\\prisma\\build\\index.js generate`; `$env:DATABASE_URL='postgresql://localhost:5432/postgres'; $env:DIRECT_URL='postgresql://localhost:5433/postgres'; $env:GOOGLE_TOKEN_ENCRYPTION_KEY='0123456789abcdef0123456789abcdef'; $env:AGENT_TOKEN_SIGNING_SECRET='0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'; npm run build`.

### 2026-04-21

- Type: Blocker
- Summary: TASK-101 local Playwright validation is blocked before browser interaction because Playwright boots against the shared `.env` database, and that database has not yet had the TASK-101 ownership/provenance migration applied.
- Evidence: `$env:DATABASE_URL='postgresql://localhost:5432/postgres'; $env:DIRECT_URL='postgresql://localhost:5433/postgres'; $env:GOOGLE_TOKEN_ENCRYPTION_KEY='0123456789abcdef0123456789abcdef'; npx -y -p node@20.19.0 node .\\node_modules\\playwright\\cli.js test` failed during seed user creation in `tests/e2e/helpers/auth-helpers.ts` / `tests/e2e/password-recovery.spec.ts` with `PrismaClientKnownRequestError` before UI flow execution; the controlled preview deployment workflow applies migrations and is the safe place to complete browser verification.

### 2026-04-21

- Type: Execution
- Summary: TASK-089 follow-up extended the generated-avatar rollout by lowering pixel density, rendering avatars in task comments, and adding avatars to the project settings contributors list while keeping the same shared avatar primitive and collaborator/comment identity contracts.
- Evidence: Updated `lib/avatar.ts`, `lib/services/project-task-comment-service.ts`, `components/kanban/task-detail-modal.tsx`, `lib/services/project-collaboration-service.ts`, `components/project-dashboard/project-dashboard-owner-access-panel.tsx`, `components/project-dashboard/project-dashboard-owner-actions.shared.ts`, `lib/agent-onboarding.ts`, `tasks/current.md`, and related tests in `tests/api/task-comments.route.test.ts` plus `tests/components/project-dashboard-owner-access-panel.test.tsx`.

### 2026-04-21

- Type: Validation
- Summary: TASK-089 local validation passed for lint, full Vitest suite, coverage, Prisma client regeneration, and production build after running the repo toolchain on Node `20.19.0`, which matches the current Prisma/Next baseline better than the workstation default Node `20.17.0`.
- Evidence: `npm run lint`; `$env:DATABASE_URL='postgresql://user:pass@127.0.0.1:5432/postgres?sslmode=require'; $env:DIRECT_URL='postgresql://user:pass@127.0.0.1:5433/postgres?sslmode=require'; $env:RESEND_API_KEY='test-resend-key'; $env:GOOGLE_TOKEN_ENCRYPTION_KEY='0123456789abcdef0123456789abcdef'; $env:AGENT_TOKEN_SIGNING_SECRET='0123456789abcdef0123456789abcdef'; npx -y -p node@20.19.0 node .\\node_modules\\vitest\\vitest.mjs run`; same env with `--coverage`; same env with `npx -y -p node@20.19.0 node .\\node_modules\\next\\dist\\bin\\next build`; `npx -y -p node@20.19.0 node .\\node_modules\\prisma\\build\\index.js generate`.

### 2026-04-21

- Type: Blocker
- Summary: TASK-089 browser-based Playwright validation remains blocked in this workstation session because the local PostgreSQL fixture service expected by the authenticated app flow is unreachable, so the app cannot boot into a usable browser test target.
- Evidence: `Test-NetConnection -ComputerName 127.0.0.1 -Port 5432` returned `TcpTestSucceeded : False`; `playwright.config.ts` expects a local app server backed by the project database.

### 2026-04-21

- Type: Execution
- Summary: TASK-089 implemented the generated avatar baseline end to end with persisted avatar seeds, deterministic pixel-avatar rendering, account-page regeneration, and first-party rollout across the top-right account affordance plus account/settings identity surfaces.
- Evidence: Added `avatarSeed` to `User` in `prisma/schema.prisma` plus migration `prisma/migrations/20260421103000_task089_generated_avatar_baseline/migration.sql`; added `lib/avatar.ts` and `components/ui/user-avatar.tsx`; updated account identity/profile flows in `lib/services/account-identity-service.ts`, `lib/services/account-profile-service.ts`, and `app/account/actions.ts`; updated UI consumers in `app/account/page.tsx`, `components/account-menu.tsx`, `components/top-right-controls.tsx`, `components/account/account-settings-shell.tsx`, `app/account/settings/page.tsx`, and `app/account/settings/developers/page.tsx`; added avatar coverage in `tests/lib/avatar.test.ts` and refreshed affected account/menu tests.

### 2026-04-19

- Type: Governance
- Summary: TASK-099 shipped to PR `#180`, initial Copilot review completed with two actionable comments, both were applied in follow-up commit `94b534a` and the review threads were replied to and resolved before handoff.
- Evidence: PR `#180`; implementation commit `97bb45c`; follow-up review-response commit `94b534a`; resolved threads on `components/kanban-board.tsx` and `components/kanban/task-detail-modal.tsx`; latest PR checks passed (`check-name`, `Quality Core`, `E2E Smoke`, `Container Image`).

### 2026-04-19

- Type: Validation
- Summary: TASK-099 branch preview deployment completed successfully from the latest reviewed branch head through the manual Vercel workflow.
- Evidence: Workflow `Deploy Vercel (CD + Rollback)` run `24616376957` with `action=deploy-preview` and `git_ref=feature/task-099-task-comments`; preview URL `https://nexus-dash-f73912u3w-dorian-agaesses-projects.vercel.app`.

### 2026-04-19

- Type: Execution
- Summary: TASK-099 implemented project-scoped task comments end to end with append-only persistence, RLS-aware service/API handling, lazy-loaded task threads, lightweight board comment metadata, and aligned agent onboarding/OpenAPI documentation.
- Evidence: Added `TaskComment` in `prisma/schema.prisma` plus migration `prisma/migrations/20260419110000_task099_task_comments/migration.sql`; added `lib/services/project-task-comment-service.ts` and `app/api/projects/[projectId]/tasks/[taskId]/comments/route.ts`; updated task payloads in `lib/services/project-service.ts`, `lib/services/project-task-service.ts`, and `app/api/projects/[projectId]/tasks/route.ts`; wired thread UI in `components/kanban-board.tsx`, `components/kanban/task-detail-modal.tsx`, `components/kanban/kanban-columns-grid.tsx`, and `app/projects/[projectId]/kanban-board-section.tsx`; updated agent docs in `lib/agent-onboarding.ts` and `components/agent-onboarding/agent-onboarding-guide.tsx`; refreshed tracking docs in `tasks/current.md`, `tasks/backlog.md`, and `project.md`.

### 2026-04-19

- Type: Validation
- Summary: TASK-099 local validation passed for lint, full Vitest suite, coverage, production build, schema migration, and focused Playwright smoke after forcing a fresh `next start` instance on an alternate port instead of reusing an unrelated local process on `3000`.
- Evidence: `npm run lint`; `$env:DATABASE_URL='postgresql://user:pass@localhost:5432/postgres'; $env:DIRECT_URL='postgresql://user:pass@localhost:5432/postgres'; $env:VERCEL_ENV='preview'; $env:RESEND_API_KEY='test-resend-key'; $env:GOOGLE_TOKEN_ENCRYPTION_KEY='0123456789abcdef0123456789abcdef'; $env:AGENT_TOKEN_SIGNING_SECRET='0123456789abcdef0123456789abcdef'; npx -y -p node@20.19.0 node .\\node_modules\\vitest\\vitest.mjs run`; same env with `--coverage`; same env with `npx -y -p node@20.19.0 node .\\node_modules\\next\\dist\\bin\\next build`; repo `.env` loaded with `npx -y -p node@20.19.0 node .\\node_modules\\prisma\\build\\index.js migrate deploy`; repo `.env` loaded with `$env:CI='1'; $env:PORT='3001'; npx playwright test tests/e2e/smoke-project-task-calendar.spec.ts`.

### 2026-04-17

- Type: Execution
- Summary: TASK-117 implemented first-class task deadlines end to end with a date-only task contract, urgency-aware board/task UI, deadline-aware task service/API handling, and aligned agent onboarding/OpenAPI docs.
- Evidence: Added `lib/task-deadline.ts` and migration `prisma/migrations/20260417153000_task117_task_deadlines/migration.sql`; updated `prisma/schema.prisma`, `lib/services/project-task-service.ts`, `app/api/projects/[projectId]/tasks/route.ts`, `app/projects/[projectId]/kanban-board-section.tsx`, `components/create-task-dialog.tsx`, `components/kanban-board.tsx`, `components/kanban/kanban-board-header.tsx`, `components/kanban/kanban-columns-grid.tsx`, `components/kanban/task-detail-modal.tsx`, `components/kanban-board-types.ts`, `lib/agent-onboarding.ts`, `tasks/current.md`, and deadline-related tests under `tests/api/**`, `tests/components/**`, and `tests/lib/task-deadline.test.ts`.

### 2026-04-17

- Type: Validation
- Summary: TASK-117 validation passed for lint, targeted deadline regressions, full Vitest suite, coverage, and production build after running the repo toolchain on a Node `20.19.0` runtime compatible with the current Prisma/Next baseline.
- Evidence: `npm run lint`; `$env:DATABASE_URL='postgresql://user:pass@localhost:5432/postgres'; $env:DIRECT_URL='postgresql://user:pass@localhost:5432/postgres'; $env:VERCEL_ENV='preview'; $env:RESEND_API_KEY='test-resend-key'; $env:GOOGLE_TOKEN_ENCRYPTION_KEY='0123456789abcdef0123456789abcdef'; $env:AGENT_TOKEN_SIGNING_SECRET='0123456789abcdef0123456789abcdef'; npx -y -p node@20.19.0 node .\\node_modules\\vitest\\vitest.mjs run`; same env with `--coverage`; same env with `npx -y -p node@20.19.0 node .\\node_modules\\next\\dist\\bin\\next build`; targeted local slice also passed with `npx vitest run tests/lib/task-deadline.test.ts tests/api/task-create.route.test.ts tests/api/task-update.route.test.ts tests/api/agent-project-routes.test.ts tests/api/agent-openapi.route.test.ts tests/components/agent-onboarding-guide.test.ts tests/lib/project-service.test.ts`.

### 2026-04-17

- Type: Blocker
- Summary: TASK-117 local Playwright smoke validation could not run in this workstation session because the required PostgreSQL fixture service is unreachable and Docker Desktop is unavailable, so the app cannot boot for browser-based verification.
- Evidence: `Test-NetConnection -ComputerName 127.0.0.1 -Port 5432` returned `TcpTestSucceeded : False`; `docker ps` failed with missing `dockerDesktopLinuxEngine` pipe while `playwright.config.ts` expects a local `next start` server backed by the app database.

### 2026-04-17

- Type: Execution
- Summary: Fixed the shared calendar datepicker so its popup renders through a body portal instead of inside scrollable modal content, preventing Google Calendar event dialogs from growing inner scrollbars when the picker opens.
- Evidence: Updated `components/calendar-date-time-field.tsx` to portal the picker surface, track trigger position on resize/scroll, and preserve outside-click dismissal across the portaled popup.

### 2026-04-17

- Type: Validation
- Summary: Datepicker overflow follow-up validated with lint, a focused picker regression test, and a production build on the repo's Node `20.19.0` toolchain.
- Evidence: `npm run lint`; `npx -y -p node@20.19.0 node .\\node_modules\\vitest\\vitest.mjs run tests/components/calendar-date-time-field.test.ts`; `$env:DATABASE_URL='postgresql://user:pass@localhost:5432/postgres'; $env:DIRECT_URL='postgresql://user:pass@localhost:5432/postgres'; $env:VERCEL_ENV='preview'; $env:RESEND_API_KEY='test-resend-key'; $env:GOOGLE_TOKEN_ENCRYPTION_KEY='0123456789abcdef0123456789abcdef'; $env:AGENT_TOKEN_SIGNING_SECRET='0123456789abcdef0123456789abcdef'; npx -y -p node@20.19.0 node .\\node_modules\\next\\dist\\bin\\next build`.

### 2026-04-15

- Type: Planning
- Summary: Started `TASK-105` on a dedicated `docs/task-105-convex-assessment` branch, moved it to the top of the execution queue, replaced `tasks/current.md`, and drafted the initial Convex migration assessment plus architecture decision update.
- Evidence: Reviewed `project.md`, `README.md`, `prisma/schema.prisma`, `prisma/migrations/**`, `lib/services/rls-context.ts`, `lib/services/project-access-service.ts`, `lib/services/project-service.ts`, `lib/services/project-task-service.ts`, `lib/services/project-collaboration-service.ts`, `lib/services/project-agent-access-service.ts`, `lib/services/session-service.ts`, `lib/services/calendar-service.ts`, and `lib/auth/api-guard.ts`; consulted official docs at `https://docs.convex.dev/functions`, `https://docs.convex.dev/realtime`, `https://docs.convex.dev/database/schemas`, `https://docs.convex.dev/auth/convex-auth`, `https://docs.convex.dev/scheduling/scheduled-functions`, `https://docs.convex.dev/file-storage`, `https://docs.convex.dev/database/import-export`, `https://docs.convex.dev/database/backup-restore`, `https://supabase.com/docs/guides/auth`, `https://supabase.com/docs/guides/database/postgres/row-level-security`, `https://supabase.com/docs/guides/realtime/postgres-changes`, `https://supabase.com/docs/guides/database/prisma`, and `https://supabase.com/docs/guides/deployment/branching`.

### 2026-04-15

- Type: Validation
- Summary: Opened PR `#176`, let CI complete, waited for Copilot's initial review, and applied the one valid documentation follow-up by aligning the task ADR status with the repository ADR template.
- Evidence: PR `#176`; checks `check-name`, `Quality Core (lint, test, coverage, build)`, `E2E Smoke (Playwright)`, and `Container Image (build + metadata artifact)` passed; Copilot review `pullrequestreview-4116748451` left inline comment `3089308118`, addressed by changing `adr/task-105-convex-migration-assessment.md` to `Status: Accepted`.

### 2026-04-14

- Type: Validation
- Summary: TASK-091 mobile QA passed across the priority small-screen flows on `390x844` and `360x800`, confirming no horizontal overflow on home, projects, workspace, and the task/context modal paths while keeping modal primary actions reachable inside the viewport.
- Evidence: `npm run lint`; Playwright mobile checks against `http://localhost:3000` with screenshots `home-qa-390.png`, `projects-qa-390.png`, `workspace-qa-390.png`, `task-create-modal-390.png`, `task-detail-modal-390.png`, `context-create-modal-390.png`, `context-preview-modal-390.png`, plus matching `360px` captures; metrics and overflow results recorded in `.tmp/task-091-qa-results.json`.

### 2026-04-14

- Type: Execution
- Summary: TASK-091 completed the baseline responsive adaptation pass by reordering home mobile auth prominence, reducing workspace compression, converting shared task/context/confirm flows to mobile bottom-sheet behavior, and replacing the calendar's phone-sized horizontal week grid with a stacked mobile week view.
- Evidence: Updated `app/page.tsx`, `app/projects/page.tsx`, `app/projects/[projectId]/page.tsx`, `app/projects/projects-grid-client.tsx`, `components/create-project-dialog.tsx`, `components/create-task-dialog.tsx`, `components/ui/confirm-dialog.tsx`, `components/context-panel/context-modal-frame.tsx`, `components/context-panel/context-preview-modal.tsx`, `components/context-panel/context-create-modal.tsx`, `components/context-panel/context-edit-modal.tsx`, `components/kanban/task-detail-modal.tsx`, `components/calendar-panel/calendar-event-modal.tsx`, `components/calendar-panel/calendar-week-grid.tsx`, `components/project-context-panel.tsx`, `components/project-calendar-panel.tsx`, `components/kanban/kanban-board-header.tsx`, `components/project-dashboard/project-dashboard-owner-actions.tsx`, and related dashboard spacing/stat files.

### 2026-04-13

- Type: Validation
- Summary: TASK-051 closed the security-baseline verification pass by confirming the merged TASK-050 implementation still matches the original TASK-049 findings, pulling preserved CI evidence from PR `#161`, and recording the current local replay blockers precisely.
- Evidence: `git diff --name-only a1bc590..HEAD -- lib app prisma tests README.md journal.md tasks adr` showed no drift in the security-critical implementation; `gh pr checks 161 --repo dorianagaesse/nexus_dash` confirmed passing `check-name`, `Quality Core`, `E2E Smoke`, and `Container Image`; `gh run list --repo dorianagaesse/nexus_dash --branch fix/task-050-security-remediation --limit 10` confirmed successful branch-scoped `Quality Gates`, `Check Branch Name`, and preview deploy runs; attempted `npx vitest run tests/lib/session-service-storage.test.ts tests/lib/credential-auth-service.test.ts tests/app/forgot-password-actions.test.ts tests/app/verify-email-actions.test.ts tests/lib/project-agent-access-exchange.test.ts tests/lib/project-agent-access-service.test.ts tests/lib/api-guard.test.ts` and `npm install`, both blocked locally because this workstation is on Node `20.17.0` while Prisma 7 in this repo requires Node `^20.19 || ^22.12 || >=24.0`.

### 2026-04-13

- Type: Execution
- Summary: TASK-051 produced the closure report for the TASK-049/TASK-050 security baseline, marked TASK-051 complete, and corrected the README Node prerequisite to match the current Prisma/Next toolchain floor.
- Evidence: Updated `tasks/current.md`, `tasks/task-051-security-verification-and-closure-report.md`, `tasks/backlog.md`, `journal.md`, and `README.md`.

### 2026-04-13

- Type: Validation
- Summary: TASK-120 follow-up validated on PR `#167` with all required checks green, Copilot review comments addressed/resolved, and a manual preview deploy confirmed from branch `fix/task-120-dependabot-repair-followup`.
- Evidence: PR `#167`; commits `9271309` and `5629103`; green runs `24343300501` (`check-name`) and `24343300445` (`Quality Core`, `E2E Smoke`, `Container Image`); resolved review threads `PRRT_kwDORPDIrs56hcqG`, `PRRT_kwDORPDIrs56hcqw`, and `PRRT_kwDORPDIrs56hcrA`; preview deploy run `24343028393` checked out `fix/task-120-dependabot-repair-followup` and published `https://nexus-dash-itlv8pqfw-dorian-agaesses-projects.vercel.app`.

### 2026-04-13

- Type: Execution
- Summary: TASK-120 hardened the Dependabot follow-up flow by reclassifying failed safe-lane PRs out of `dependabot:auto-merge`, broadening the repair scanner to any red Dependabot PR, and moving the Copilot repair context into the repo so the agent can finally write/read its machine-readable result.
- Evidence: Updated `.github/workflows/dependabot-auto-triage.yml`, `.github/workflows/dependabot-repair-agent.yml`, `scripts/dependabot_repair_agent.py`, `README.md`, `tasks/current.md`, and `tasks/backlog.md`; fix addresses live red PR behavior seen on Dependabot PRs `#162`, `#163`, and `#164`.

### 2026-04-10

- Type: Validation
- Summary: Investigated a broken TASK-050 preview and traced `GET /` runtime failures to Prisma's `@prisma/adapter-pg` path interpreting `sslmode=require` as certificate-verifying TLS against the Supabase pooler; fixed the runtime client to add `uselibpqcompat=true` for `sslmode=require`, which matches libpq semantics and restores preview connectivity.
- Evidence: `npx vercel logs https://nexus-dash-87wiabtci-dorian-agaesses-projects.vercel.app --no-follow --since 6h --level error --expand`; `npx vercel curl / --deployment https://nexus-dash-87wiabtci-dorian-agaesses-projects.vercel.app`; one-off `pg` reproduction against preview `DATABASE_URL` showing raw connection failure and success after appending `uselibpqcompat=true`; updated `lib/env.server.ts`, `lib/prisma.ts`, and `tests/lib/env.server.test.ts`; validated with `npm test -- --run tests/lib/env.server.test.ts`, `npm run lint`, and `npm run build`.

### 2026-04-10

- Type: Governance
- Summary: Tightened the TASK-050 execution contract by adding explicit expected output, acceptance criteria, and definition of done, and updated the repo operating guide so future task briefs must include acceptance criteria plus DoD before implementation starts.
- Evidence: Updated `tasks/current.md` and `agent.md`.

### 2026-04-10

- Type: Execution
- Summary: TASK-050 implemented the ranked security remediation slice from `TASK-049` by adding PostgreSQL-backed abuse controls on public auth/token exchange paths, hashing human session tokens at rest, and enforcing request-time credential liveness for agent bearer-token usage.
- Evidence: Updated `lib/services/auth-abuse-control-service.ts`, `lib/services/credential-auth-service.ts`, `app/forgot-password/actions.ts`, `app/verify-email/actions.ts`, `lib/services/session-service.ts`, `lib/services/project-agent-access-service.ts`, `lib/auth/api-guard.ts`, `app/api/auth/agent/token/route.ts`, `prisma/schema.prisma`, and migration `prisma/migrations/20260410110000_task050_security_remediation/migration.sql`.

### 2026-04-10

- Type: Governance
- Summary: TASK-050 security implementation was locked with an explicit architecture record covering DB-backed abuse buckets, one-time legacy session invalidation, and immediate-effect agent credential liveness checks.
- Evidence: Added `adr/task-050-security-remediation-adr.md` and updated `adr/decisions.md`.

### 2026-04-10

- Type: Validation
- Summary: TASK-050 local validation passed for lint, unit tests, coverage, and production build after syncing the Prisma 7 / Next 16 toolchain in this checkout and regenerating the Prisma client on a Node 20.19 runtime.
- Evidence: `npm run lint`; `npm test`; `npm run test:coverage`; `$env:DATABASE_URL='postgresql://user:pass@localhost:5432/postgres'; $env:DIRECT_URL='postgresql://user:pass@127.0.0.1:5433/postgres'; $env:VERCEL_ENV='preview'; $env:RESEND_API_KEY='test-resend-key'; $env:GOOGLE_TOKEN_ENCRYPTION_KEY='0123456789abcdef0123456789abcdef'; $env:AGENT_TOKEN_SIGNING_SECRET='0123456789abcdef0123456789abcdef'; npm run build`; `npx prisma generate`.

### 2026-04-10

- Type: Blocker
- Summary: TASK-050 local Playwright smoke validation remains environment-blocked because the PostgreSQL fixture service expected at `127.0.0.1:5432` is unreachable in this workstation session.
- Evidence: `$env:DATABASE_URL='postgresql://user:pass@127.0.0.1:5432/postgres'; $env:DIRECT_URL='postgresql://user:pass@127.0.0.1:5433/postgres'; $env:VERCEL_ENV='preview'; $env:RESEND_API_KEY='test-resend-key'; $env:GOOGLE_TOKEN_ENCRYPTION_KEY='0123456789abcdef0123456789abcdef'; $env:AGENT_TOKEN_SIGNING_SECRET='0123456789abcdef0123456789abcdef'; npm run test:e2e` built successfully, then all 6 Playwright specs failed with `PrismaClientKnownRequestError: Can't reach database server at 127.0.0.1:5432`.

### 2026-04-09

- Type: Validation
- Summary: The repaired rerun on Dependabot PR `#133` finally created fresh retry PR `#153` and dispatched the required workflows, but GitHub branch protection still showed no required checks on the PR until the same successful results were mirrored into commit statuses for the repair-branch head SHA.
- Evidence: Actions run `24202784221`; superseding PR `#153`; `gh api /commits/0baa776.../check-runs` showed all four required runs associated with PR `#153` while `gh pr checks 153` still returned no checks until matching commit statuses were posted.

### 2026-04-09

- Type: Validation
- Summary: The next live rerun on Dependabot PR `#133` proved the repair lane was finally building branches from current `main`, but GitHub still refused to reopen the previously closed superseding PR `#150`, so TASK-116 needs one more follow-up to create a fresh retry review surface instead of reusing a closed PR.
- Evidence: Actions run `24201632661`; traceback at `create_superseding_pr()` shows `gh pr reopen 150` failed with `GraphQL: Could not open the pull request`; original Dependabot PR `#133` remained open and superseding PR `#150` remained closed.

### 2026-04-09

- Type: Validation
- Summary: A live main-branch rerun of the weekly TASK-116 repair lane on Dependabot PR `#133` finally reached a successful Copilot repair and created superseding PR `#148`, but the replacement PR never became mergeable because `GITHUB_TOKEN`-created PRs do not automatically trigger the repository's required workflows.
- Evidence: Actions run `24189096005`; replacement PR `#148`; run logs show Copilot produced a `fixed` result and then failed late on `gh pr create` policy before repo settings were updated, after which the generated PR still showed no status checks because no workflows had been triggered on its branch.

### 2026-04-09

- Type: Validation
- Summary: The first rerun after `#149` created superseding PR `#150` for Dependabot PR `#133`, but still closed it immediately because the repair branch had been created from the stale Dependabot head rather than current `main`, so the branch itself did not contain the new `workflow_dispatch` workflow definitions and GitHub rejected the explicit check dispatch.
- Evidence: Actions run `24198650964`; closed superseding PR `#150`; workflow comment on `#150` cites `HTTP 422: Workflow does not have 'workflow_dispatch' trigger` while `origin/main` already contains the updated `check-branch-names.yml` and `quality-gates.yml`.

### 2026-04-09

- Type: Validation
- Summary: A live manual dispatch of the weekly TASK-116 repair lane against Dependabot PR `#133` proved the workflow fails safely, but not yet successfully: the Copilot step could not find the prepared prompt file and fell back to the defer/manual-review path instead of producing a superseding PR or machine-readable result.
- Evidence: Actions run `24163757088`; original PR `#133` received a defer comment from `github-actions`; repair job logs show `cat: /home/runner/work/_temp/dependabot-repair/prompt.md: No such file or directory` immediately before the Copilot step exited.

### 2026-04-09

- Type: Execution
- Summary: TASK-116 live follow-up isolated and patched the weekly repair-lane orchestration bugs on branch `fix/task-116-repair-lane-followup`, including stale-script execution after Dependabot checkout, repo-root resolution from a copied orchestrator, targeted force-reruns for already-marked PR heads, finalize support for already-committed repair branches, and bounded replacement-PR bodies after a verbose Copilot summary broke `gh pr create`.
- Evidence: Branch `fix/task-116-repair-lane-followup`; validation runs `24164472211`, `24164505684`, and `24164768702`; updated `.github/workflows/dependabot-repair-agent.yml`, `scripts/dependabot_repair_agent.py`, `tasks/current.md`, and `tasks/task-116-ci-maintenance-and-workflow-hygiene.md`; branch run `24164505684` reached Copilot end to end on PR `#133`, and branch run `24164768702` successfully synthesized and pushed repo-owned repair branch `chore/task-116-repair-pr-133-9d4d38f` before failing late on replacement PR creation.

### 2026-04-08

- Type: Execution
- Summary: TASK-116 moved the bounded Dependabot repair lane from weekly-primary to event-driven-primary so failing/manual-review bot PRs can be triaged as their CI workflows complete, while keeping the scheduled/manual run as a backstop.
- Evidence: Updated `.github/workflows/dependabot-repair-agent.yml` to trigger on completed `Quality Gates`, `E2E Smoke`, and `Container Image` runs for `dependabot/*` pull requests; updated `scripts/dependabot_repair_agent.py` to target the exact triggering PR, no-op on green/safe bot PRs, and retain bounded batch scanning only for scheduled/manual runs.

### 2026-04-09

- Type: Execution
- Summary: TASK-116 replaced the earlier event-driven red-PR repair idea with the final weekly GitHub Copilot CLI repair lane so Dependabot maintenance stays separate from feature CI while still producing repo-owned superseding PRs for repaired updates.
- Evidence: Replaced `.github/workflows/dependabot-repair-agent.yml` with a weekly scanner plus Copilot repair workflow; added repository custom agent profile `.github/agents/dependabot-repair.agent.md`; rewrote `scripts/dependabot_repair_agent.py` to scan red/manual-review Dependabot PRs, prepare Copilot prompts, and deterministically create superseding PRs plus close original Dependabot PRs after successful repair.

### 2026-04-07

- Type: Validation
- Summary: TASK-116 needed a fourth live follow-up after the safe-lane merge job was counting its own skipped bookkeeping checks as incomplete status signals on PR `#137`.
- Evidence: Patched `.github/workflows/dependabot-auto-triage.yml` so the merge gate evaluates only the repository's required checks instead of every entry in `statusCheckRollup`.

### 2026-04-07

- Type: Validation
- Summary: TASK-116 needed a third live follow-up after the safe-lane merge job still exited early on PR `#137` because GitHub's status rollup lag briefly reported pending checks right after `Quality Gates` completed.
- Evidence: Patched `.github/workflows/dependabot-auto-triage.yml` so only `Quality Gates` completion triggers the merge lane and the merge job now retries the PR rollup for a short consistency window before giving up.

### 2026-04-07

- Type: Validation
- Summary: TASK-116 needed a second live follow-up after the safe-lane merge job rejected PR `#137` because the GitHub CLI surfaced the PR author as `app/dependabot` rather than `dependabot[bot]`.
- Evidence: Patched `.github/workflows/dependabot-auto-triage.yml` so the merge guard accepts both Dependabot author identifiers.

### 2026-04-07

- Type: Validation
- Summary: TASK-116 needed a post-merge workflow follow-up after live Dependabot PRs showed the new auto-triage job was failing because `gh pr edit` was running without a checked-out repository context.
- Evidence: Patched `.github/workflows/dependabot-auto-triage.yml` to check out the base repository before labeling and approving Dependabot PRs.

### 2026-04-07

- Type: Execution
- Summary: TASK-116 moved from deferred hygiene into the active execution queue and gained a bounded scheduled Dependabot repair agent that works only on failing/manual-review PRs through repo-owned superseding branches.
- Evidence: Added `.github/workflows/dependabot-repair-agent.yml` and `scripts/dependabot_repair_agent.py`; updated `tasks/backlog.md`, `tasks/current.md`, `tasks/task-116-ci-maintenance-and-workflow-hygiene.md`, and `README.md`.

### 2026-04-07

- Type: Governance
- Summary: TASK-116 narrowed the Dependabot operating model to grouped safe lanes with auto-approval/auto-merge after green CI, while explicitly keeping majors and high-churn packages in manual review.
- Evidence: Updated `.github/dependabot.yml` with grouped safe npm/GitHub Actions lanes; added `.github/workflows/dependabot-auto-triage.yml`; updated `README.md`, `tasks/current.md`, and `tasks/task-116-ci-maintenance-and-workflow-hygiene.md`.

### 2026-04-07

- Type: Planning
- Summary: TASK-116 now explicitly tracks a second automation tier for failing/manual-review Dependabot PRs: a bounded scheduled repair agent that works only through repo-owned superseding branches and final human review.
- Evidence: Expanded `tasks/current.md` and `tasks/task-116-ci-maintenance-and-workflow-hygiene.md` to distinguish the safe auto-merge lane from the future red-PR repair-agent lane.

### 2026-04-06

- Type: Governance
- Summary: TASK-116 closed the last open Dependabot maintenance queue by treating PR `#123` (ESLint 10) as a deliberate defer and codifying that decision so the next scheduled Dependabot run does not reopen the same blocked major update.
- Evidence: Commented `@dependabot ignore this major version` on PR `#123`; updated `.github/dependabot.yml` to ignore only `eslint` semver-major updates; recorded the compatibility rationale in `tasks/current.md` and `tasks/task-116-ci-maintenance-and-workflow-hygiene.md`.

### 2026-04-06

- Type: Validation
- Summary: TASK-116 Next 16 compatibility follow-through for failing Dependabot PR `#121` reached a locally buildable state after upgrading Next.js, migrating linting to the ESLint CLI, and renaming `middleware.ts` to `proxy.ts` to clear the framework deprecation warning.
- Evidence: `npm install next@^16.2.2`; `npm run lint`; `npx vitest run tests/middleware.test.ts`; `$env:DATABASE_URL='postgresql://user:pass@localhost:5432/postgres'; $env:DIRECT_URL='postgresql://user:pass@127.0.0.1:5433/postgres'; $env:VERCEL_ENV='preview'; $env:RESEND_API_KEY='test-resend-key'; $env:GOOGLE_TOKEN_ENCRYPTION_KEY='0123456789abcdef0123456789abcdef'; $env:AGENT_TOKEN_SIGNING_SECRET='0123456789abcdef0123456789abcdef'; npm run build`; `npm test`.

### 2026-04-06

- Type: Execution
- Summary: TASK-116 started the repo-owned replacement for Dependabot PR `#121` by upgrading Next.js to `16.2.2`, replacing the removed `next lint` command with the ESLint CLI, and migrating the API request-id hook from `middleware.ts` to the Next 16 `proxy.ts` convention.
- Evidence: Updated `package.json`, `package-lock.json`, `proxy.ts`, `tests/middleware.test.ts`, `tsconfig.json`, `tasks/current.md`, and `tasks/task-116-ci-maintenance-and-workflow-hygiene.md` on branch `chore/task-116-next-16-compat`.

### 2026-04-05

- Type: Execution
- Summary: TASK-116 updated the branch-name gate so Dependabot maintenance PRs can pass CI without weakening the stricter naming contract used for human task branches.
- Evidence: Updated `.github/workflows/check-branch-names.yml`, `agent.md`, `README.md`, `tasks/current.md`, and `tasks/task-116-ci-maintenance-and-workflow-hygiene.md`.

### 2026-04-06

- Type: Validation
- Summary: TASK-116 React 19 compatibility follow-through for failing Dependabot PR `#120` reached a locally buildable state after upgrading the React runtime/types plus `@hello-pangea/dnd`, with the only remaining local red signal coming from the existing `jsdom@29.0.1` worker startup issue on Node `20.17.0`.
- Evidence: `npm install react@^19.2.4 react-dom@^19.2.4 @types/react@^19 @types/react-dom@^19 @hello-pangea/dnd@^18.0.1`; `npm run lint`; `$env:DATABASE_URL='postgresql://user:pass@localhost:5432/postgres'; $env:DIRECT_URL='postgresql://user:pass@127.0.0.1:5433/postgres'; $env:VERCEL_ENV='preview'; $env:RESEND_API_KEY='test-resend-key'; $env:GOOGLE_TOKEN_ENCRYPTION_KEY='0123456789abcdef0123456789abcdef'; $env:AGENT_TOKEN_SIGNING_SECRET='0123456789abcdef0123456789abcdef'; npm run build`; `npm test`.

### 2026-04-06

- Type: Execution
- Summary: TASK-116 started the repo-owned replacement for Dependabot PR `#120` by upgrading the app to a coherent React 19 stack, moving `@hello-pangea/dnd` onto its React-19-compatible line, and fixing the first surfaced React-19 typing mismatch in the projects grid options menu.
- Evidence: Updated `package.json`, `package-lock.json`, `app/projects/projects-grid-client.tsx`, `tasks/current.md`, and `tasks/task-116-ci-maintenance-and-workflow-hygiene.md` on branch `chore/task-116-react-19-compat`.

### 2026-04-05

- Type: Governance
- Summary: TASK-049 was refreshed after `TASK-061` / PR `#116` was confirmed merged into `main`; the branch base was corrected and the security assessment remained valid without a full rerun.
- Evidence: Fast-forwarded local `main` to merged `origin/main`; refreshed `fix/task-049-security-assessment` onto that baseline; rechecked the report against the merged dependency/workflow updates in `package.json`, `.github/dependabot.yml`, `.github/workflows/dependency-security.yml`, `lib/services/session-service.ts`, and `lib/auth/api-guard.ts`.

### 2026-04-05

- Type: Execution
- Summary: TASK-049 completed an OWASP-focused security assessment and threat model against the implemented NexusDash surface, confirming strong core tenant/auth controls while ranking the main remaining remediation targets for TASK-050.
- Evidence: Added `tasks/task-049-security-assessment-and-threat-model.md`; updated `tasks/current.md`; primary remediation candidates identified were perimeter abuse controls for public auth/token exchange, hashed session tokens at rest, and immediate-effect agent bearer-token revocation semantics.

### 2026-04-04

- Type: Governance
- Summary: TASK-061 PR follow-through completed with Copilot review addressed and resolved, plus a final CI-only Playwright helper stabilization after the follow-up commit exposed a transient project-creation toast dependency.
- Evidence: PR `#116` (`fix/task-061-dependency-security` -> `main`); addressed Copilot feedback in commit `dd5ba2a`; replied to and resolved review threads `PRRT_kwDORPDIrs542mdj` and `PRRT_kwDORPDIrs542mdn`; stabilized `tests/e2e/helpers/project-helpers.ts` in commit `dede8c9`; final green checks on workflow run `23983234193` (`Quality Core`, `E2E Smoke`, `Container Image`) plus branch-name run `23983234190`.

### 2026-04-04

- Type: Blocker
- Summary: TASK-061 local Playwright reruns remained environment-blocked after the dependency upgrade because Prisma could not reach the expected PostgreSQL fixture service on loopback.
- Evidence: `npx playwright install chromium`; `$env:DATABASE_URL='postgresql://user:pass@127.0.0.1:5432/postgres'; $env:DIRECT_URL='postgresql://user:pass@127.0.0.1:5433/postgres'; $env:VERCEL_ENV='preview'; $env:RESEND_API_KEY='test-resend-key'; $env:GOOGLE_TOKEN_ENCRYPTION_KEY='0123456789abcdef0123456789abcdef'; $env:AGENT_TOKEN_SIGNING_SECRET='0123456789abcdef0123456789abcdef'; npm run test:e2e` rebuilt successfully, then failed because Prisma could not reach `127.0.0.1:5432`.

### 2026-04-04

- Type: Validation
- Summary: TASK-061 dependency-security remediation validated cleanly with zero remaining npm audit findings plus green lint, unit, coverage, and production-build checks after the required framework/toolchain upgrades.
- Evidence: `npm audit --json`; `npm run security:audit`; `npm run lint`; `npm test`; `npm run test:coverage`; `$env:DATABASE_URL='postgresql://user:pass@localhost:5432/postgres'; $env:DIRECT_URL='postgresql://user:pass@127.0.0.1:5433/postgres'; $env:VERCEL_ENV='preview'; $env:RESEND_API_KEY='test-resend-key'; $env:GOOGLE_TOKEN_ENCRYPTION_KEY='0123456789abcdef0123456789abcdef'; $env:AGENT_TOKEN_SIGNING_SECRET='0123456789abcdef0123456789abcdef'; npm run build`.

### 2026-04-04

- Type: Execution
- Summary: TASK-061 remediated the repo's actionable dependency vulnerabilities by upgrading patched direct dependencies, pinning high-risk transitives with overrides, adding scheduled dependency-security automation, and carrying the required Next.js 15 compatibility migration through affected routes/pages/tests.
- Evidence: Updated `package.json`, `package-lock.json`, `.github/dependabot.yml`, `.github/workflows/dependency-security.yml`, `README.md`, `vitest.config.mts`, and the Next.js async-request compatibility changes under `app/**`, `app/api/**`, `lib/auth/**`, and `tests/**`.

### 2026-04-04

- Type: Validation
- Summary: TASK-048 local validation passed after auth hardening and regression expansion, including focused auth suites, full lint/test/coverage, and a production build with safe preview env overrides.
- Evidence: `npx vitest run tests/api/auth-verify-email.route.test.ts tests/lib/email-verification-service.test.ts tests/lib/api-guard.test.ts`; `npx vitest run tests/app/home-auth-actions.test.ts tests/app/verify-email-actions.test.ts tests/api/auth-logout.route.test.ts`; `npm run lint`; `npm test`; `npm run test:coverage`; `$env:DATABASE_URL='postgresql://user:pass@localhost:5432/postgres'; $env:DIRECT_URL='postgresql://user:pass@127.0.0.1:5433/postgres'; $env:VERCEL_ENV='preview'; $env:RESEND_API_KEY='test-resend-key'; $env:GOOGLE_TOKEN_ENCRYPTION_KEY='0123456789abcdef0123456789abcdef'; $env:AGENT_TOKEN_SIGNING_SECRET='0123456789abcdef0123456789abcdef'; npm run build`.

### 2026-04-04

- Type: Execution
- Summary: TASK-048 hardened the auth surface by preventing signed-in verification-link account mismatches from consuming tokens, then expanded regression coverage around auth redirect normalization and production-only verification enforcement failure handling.
- Evidence: Updated `app/api/auth/verify-email/route.ts` and `lib/services/email-verification-service.ts`; expanded auth regressions in `tests/api/auth-verify-email.route.test.ts`, `tests/lib/email-verification-service.test.ts`, `tests/lib/api-guard.test.ts`, `tests/app/home-auth-actions.test.ts`, `tests/app/verify-email-actions.test.ts`, and `tests/api/auth-logout.route.test.ts`; updated task tracking in `tasks/current.md` and `tasks/task-048-auth-tests-and-hardening.md`.

### 2026-04-04

- Type: Validation
- Summary: TASK-059 merge-refresh validation passed locally after folding the latest `origin/main` into the agent-access branch and refreshing the generated Prisma client in this checkout.
- Evidence: `npx prisma generate`; `npm run lint`; `npm test`; `$env:DATABASE_URL='postgresql://user:pass@localhost:5432/postgres'; $env:DIRECT_URL='postgresql://user:pass@127.0.0.1:5433/postgres'; $env:VERCEL_ENV='preview'; $env:RESEND_API_KEY='test-resend-key'; $env:GOOGLE_TOKEN_ENCRYPTION_KEY='0123456789abcdef0123456789abcdef'; $env:AGENT_TOKEN_SIGNING_SECRET='0123456789abcdef0123456789abcdef'; npm run build`.

### 2026-04-04

- Type: Governance
- Summary: TASK-059 was rebased in practice through a merge-refresh with the latest `main` after TASK-115 had already been folded into the branch, resolving task-tracking conflicts and restoring a clean branch state for mergeability assessment.
- Evidence: Merged `origin/main` into `feature/task-059-agent-access`; resolved conflicts in `tasks/backlog.md`, `tasks/current.md`, and `journal.md`; retained TASK-059 as the active branch task while recording TASK-115 as completed and included in the rollout envelope.

### 2026-04-01

- Type: Validation
- Summary: TASK-115 local validation passed for lint, unit tests, coverage, and production build after adding the hosted agent docs surface, OpenAPI JSON route, account-level developer onboarding, and project-level quickstart UX.
- Evidence: `npm run lint`; `npm test`; `npm run test:coverage`; `npx vitest run tests/api/agent-openapi.route.test.ts tests/components/agent-onboarding-guide.test.ts`; `$env:DATABASE_URL='postgresql://user:pass@localhost:5432/postgres'; $env:DIRECT_URL='postgresql://user:pass@127.0.0.1:5433/postgres'; $env:VERCEL_ENV='preview'; $env:RESEND_API_KEY='test-resend-key'; $env:GOOGLE_TOKEN_ENCRYPTION_KEY='0123456789abcdef0123456789abcdef'; $env:AGENT_TOKEN_SIGNING_SECRET='0123456789abcdef0123456789abcdef'; npm run build`.

### 2026-04-01

- Type: Execution
- Summary: TASK-115 delivered agent onboarding v1 with a hosted docs page, machine-readable OpenAPI contract, account-level developer entry, and project-level bootstrap guidance layered directly onto the existing agent credential model.
- Evidence: Added onboarding contract helpers in `lib/agent-onboarding.ts`; added docs surfaces in `app/docs/agent/v1/page.tsx`, `app/api/docs/agent/v1/openapi.json/route.ts`, and `components/agent-onboarding/agent-onboarding-guide.tsx`; added account developer entry in `components/account/account-settings-shell.tsx`, `app/account/settings/page.tsx`, and `app/account/settings/developers/page.tsx`; extended project onboarding in `components/project-dashboard/project-dashboard-owner-agent-access-panel.tsx` and `components/project-dashboard/project-dashboard-owner-actions.tsx`; added regression coverage in `tests/api/agent-openapi.route.test.ts` and `tests/components/agent-onboarding-guide.test.ts`; updated task docs in `project.md` and `tasks/task-115-agent-onboarding-v1.md`.

### 2026-03-31

- Type: Validation
- Summary: TASK-059 preview validation passed end to end on the branch-scoped preview after fixing both the missing runtime signing secret path and the token-exchange owner lookup, and the disposable validation data was cleaned up afterward.
- Evidence: `npx vercel curl / --deployment https://nexus-dash-dorianagaesse-3732-dorian-agaesses-projects.vercel.app -- --include`; `npx vercel curl /api/health/live --deployment https://nexus-dash-dorianagaesse-3732-dorian-agaesses-projects.vercel.app -- --include`; preview deploy workflow run `23811221988`; live assertions captured in `docs/runbooks/task-059-agent-access-preview-validation.md`; preview validation covered owner credential create/list/rotate/revoke, token exchange, project read, task create/read/update with delete denial, context create/read/update with delete denial, and audit visibility; corrected the context-card test payload to use a valid color from `lib/context-card-colors.ts` (`#DFF3F9`); removed disposable preview users matching `task059-preview-*@nexusdash.local` after sign-off.

### 2026-03-31

- Type: Governance
- Summary: The repo's task execution contract now requires auth/deploy/integration work to spell out local prerequisites, runtime secrets, and deploy/review assumptions directly in the active task brief before deep implementation.
- Evidence: Updated `agent.md`, `tasks/task-059-agent-access-implementation.md`, `tasks/current.md`, and `docs/runbooks/task-059-agent-access-preview-validation.md`.

### 2026-03-31

- Type: Governance
- Summary: TASK-059 PR review and deploy follow-through completed on the latest feature-branch head: Copilot's three review comments were assessed, addressed, replied to, and resolved; the refreshed PR checks are green; and a branch-scoped preview deployment was created successfully from the final task branch ref.
- Evidence: PR `#112` (`feature/task-059-agent-access` -> `main`); addressed Copilot feedback in commits `fcbd615` and `1939839`; replied to and resolved review threads `PRRT_kwDORPDIrs5394bk`, `PRRT_kwDORPDIrs5394ch`, and `PRRT_kwDORPDIrs5394c7`; green latest-head checks on run `23801288613` (`check-name`, `Quality Core`, `E2E Smoke`, `Container Image`); preview deploy workflow run `23801489971` dispatched with `--ref feature/task-059-agent-access -f action=deploy-preview -f git_ref=feature/task-059-agent-access` and produced preview URL `https://nexus-dash-7cs7imdfe-dorian-agaesses-projects.vercel.app`.

### 2026-03-31

- Type: Governance
- Summary: TASK-059 preview-runtime follow-up fixed the missing agent signing secret path that caused Vercel preview aliases to return `500` on `/`.
- Evidence: Confirmed Vercel Preview was missing `AGENT_TOKEN_SIGNING_SECRET` via `npx vercel env ls preview`; updated `.github/workflows/deploy-vercel.yml` so manual preview deploys pass `RESEND_API_KEY` and `AGENT_TOKEN_SIGNING_SECRET` as deployment runtime env values; clarified the requirement in `docs/runbooks/vercel-env-contract-and-secrets.md` and `README.md`.

### 2026-03-31

- Type: Blocker
- Summary: TASK-059 Playwright end-to-end validation is still blocked in this environment because the local PostgreSQL service required by the test fixtures is unreachable at the configured loopback address.
- Evidence: `$env:DATABASE_URL='postgresql://user:pass@127.0.0.1:5432/postgres'; $env:DIRECT_URL='postgresql://user:pass@127.0.0.1:5433/postgres'; $env:VERCEL_ENV='preview'; $env:RESEND_API_KEY='test-resend-key'; $env:GOOGLE_TOKEN_ENCRYPTION_KEY='0123456789abcdef0123456789abcdef'; $env:AGENT_TOKEN_SIGNING_SECRET='0123456789abcdef0123456789abcdef'; npm run test:e2e` rebuilt successfully, then all 6 Playwright specs failed with `PrismaClientInitializationError: Can't reach database server at 127.0.0.1:5432` from `tests/e2e/password-recovery.spec.ts` and `tests/e2e/helpers/auth-helpers.ts`.

### 2026-03-31

- Type: Validation
- Summary: TASK-059 local validation baseline passed for lint, unit tests, coverage, and production build after adding the agent-token signing configuration and using safe env overrides for deploy-sensitive settings.
- Evidence: `npm run lint`; `npm test`; `npm run test:coverage`; `$env:DATABASE_URL='postgresql://user:pass@localhost:5432/postgres'; $env:DIRECT_URL='postgresql://user:pass@127.0.0.1:5433/postgres'; $env:VERCEL_ENV='preview'; $env:RESEND_API_KEY='test-resend-key'; $env:GOOGLE_TOKEN_ENCRYPTION_KEY='0123456789abcdef0123456789abcdef'; $env:AGENT_TOKEN_SIGNING_SECRET='0123456789abcdef0123456789abcdef'; npm run build`.

### 2026-03-31

- Type: Execution
- Summary: TASK-059 agent access v1 was implemented end-to-end with owner-managed project credentials, short-lived bearer-token exchange, scoped API authorization, audit logging, owner UI controls, workflow/env wiring, and task-aligned regression coverage.
- Evidence: Added agent auth persistence in `prisma/schema.prisma` and `prisma/migrations/20260331153000_task059_agent_access_v1/migration.sql`; added token exchange and project agent-access routes in `app/api/auth/agent/token/route.ts` and `app/api/projects/[projectId]/agent-access/**`; extended bearer-aware guards and scoped service enforcement in `lib/auth/api-guard.ts`, `lib/auth/agent-token-service.ts`, `lib/services/project-agent-access-service.ts`, `lib/services/project-access-service.ts`, `lib/services/project-task-service.ts`, `lib/services/context-card-service.ts`, and `lib/services/project-service.ts`; shipped owner controls in `components/project-dashboard/project-dashboard-owner-actions.tsx` and `components/project-dashboard/project-dashboard-owner-agent-access-panel.tsx`; updated workflow/env/docs coverage in `.github/workflows/quality-gates.yml`, `.github/workflows/deploy-vercel.yml`, `.env.example`, `README.md`, `project.md`, `adr/decisions.md`, `tasks/backlog.md`, and `tasks/current.md`; added regressions in `tests/api/agent-token.route.test.ts`, `tests/api/project-agent-access.route.test.ts`, `tests/api/agent-project-routes.test.ts`, `tests/lib/agent-token-service.test.ts`, `tests/lib/project-access-service.test.ts`, and `tests/components/project-dashboard-owner-agent-access-panel.test.tsx`.

### 2026-03-31

- Type: Validation
- Summary: TASK-113 token widget hardening validated after making the editor-only token shell non-editable and preserving toolbar toggle behavior for a focused token input.
- Evidence: `npm run lint`; `npm test`; `npm run build` with temporary `DIRECT_URL` + `GOOGLE_TOKEN_ENCRYPTION_KEY` overrides; expanded `tests/components/rich-text-editor.test.ts` with atomic-token-shell and focused-toggle coverage.

### 2026-03-31

- Type: Execution
- Summary: TASK-113 follow-up fixed the remaining token re-entry regression by marking the editor-only token shell as non-editable while letting the input remain the sole editable surface inside it.
- Evidence: Updated `components/rich-text-editor.tsx` to set token shells `contenteditable=false`, resolve active structured blocks from the focused token input for toolbar toggle behavior, and keep token re-entry routed to the input caret instead of an editable wrapper.

### 2026-03-31

- Type: Validation
- Summary: TASK-113 token editor rebuild validated after replacing the masked contentEditable token surface with a real single-line input in edit mode.
- Evidence: `npm run lint`; `npm test`; `npm run build` with temporary `DIRECT_URL` + `GOOGLE_TOKEN_ENCRYPTION_KEY` overrides; refreshed `tests/components/rich-text-editor.test.ts` token-caret and recovery coverage against the input-based shell.

### 2026-03-31

- Type: Execution
- Summary: TASK-113 token-block follow-up replaced the editor-only masked token row with an input-backed shell after screenshots confirmed Chromium was still rewriting the contentEditable token row and dropping its action buttons.
- Evidence: Updated `components/rich-text-editor.tsx` so token blocks render as single-line input controls with reveal/copy actions, serialize through the live input value, and re-enter at the input caret instead of a masked code node; refreshed `tests/components/rich-text-editor.test.ts`.

### 2026-03-30

- Type: Validation
- Summary: TASK-113 token re-entry hardening validated after extending the structured-block navigation guard across the browser's delayed input phase.
- Evidence: `npm run lint`; `npm test`; `npm run build` with temporary `DIRECT_URL` + `GOOGLE_TOKEN_ENCRYPTION_KEY` overrides; added token-specific recovery coverage in `tests/components/rich-text-editor.test.ts`.

### 2026-03-30

- Type: Execution
- Summary: TASK-113 follow-up fixed the token-only trailing-block regression by extending the caret-navigation guard across the browser's delayed input phase instead of only the initial keydown.
- Evidence: Updated `components/rich-text-editor.tsx` to keep a short-lived structured-block navigation lock, prevent `beforeinput` while that lock is active, and restore canonical token shells if a transient input mutation still fires; added token-specific regression coverage in `tests/components/rich-text-editor.test.ts`.

### 2026-03-29

- Type: Validation
- Summary: TASK-113 token-block Enter-navigation fix validated after removing the custom undo shortcut experiment and guarding against transient browser DOM edits during caret-only navigation.
- Evidence: `npm run lint`; `npx vitest run tests/components/rich-text-editor.test.ts tests/components/rich-text-content.test.ts tests/lib/rich-text.test.ts`; `npm test`; `npm run build` with temporary `DIRECT_URL` + `GOOGLE_TOKEN_ENCRYPTION_KEY` overrides.

### 2026-03-29

- Type: Execution
- Summary: TASK-113 follow-up removed the unstable custom undo/redo shortcut layer and hardened trailing token-block Enter navigation so Chrome-only transient mutations cannot strip token actions.
- Evidence: Updated `components/rich-text-editor.tsx` to treat Enter-from-below as deferred caret navigation back into the trailing structured block, ignore/reset transient DOM mutations during that navigation, and remove custom `Ctrl+Z` / redo handling; updated `tests/components/rich-text-editor.test.ts` to assert caret movement into block ends with controls preserved.

### 2026-03-28

- Type: Validation
- Summary: TASK-113 rich-text control-layer hardening validated after preserving browser undo/selection state for semantically unchanged editor content.
- Evidence: `npm run lint`; `npm test`; `npm run build` with temporary `DIRECT_URL` + `GOOGLE_TOKEN_ENCRYPTION_KEY` overrides; expanded `tests/components/rich-text-editor.test.ts` with caret-anchor assertions and undo shortcut coverage.

### 2026-03-28

- Type: Execution
- Summary: TASK-113 follow-up fixed the long-running block-exit regression by stopping unnecessary controlled-editor DOM rewrites and adding native undo/redo shortcut handling.
- Evidence: Updated `components/rich-text-editor.tsx` to keep hidden caret anchors in editor-only trailing paragraphs, compare incoming prop updates semantically before resetting `innerHTML`, and support `Ctrl+Z` / `Ctrl+Shift+Z` / `Ctrl+Y`; refreshed `tests/components/rich-text-editor.test.ts` with caret-anchor and shortcut coverage.

### 2026-03-28

- Type: Validation
- Summary: TASK-113 caret-anchor hardening validated after replacing editor-only empty trailing paragraphs with stable hidden cursor anchors below structured blocks.
- Evidence: `npm run lint`; `npm test`; `npm run build` with temporary `DIRECT_URL` + `GOOGLE_TOKEN_ENCRYPTION_KEY` overrides; editor regressions remained green in `tests/components/rich-text-editor.test.ts`.

### 2026-03-28

- Type: Execution
- Summary: TASK-113 follow-up replaced fragile empty `<p><br></p>` editor-only trailing lines with hidden caret anchors to stop real-browser Enter flows from jumping back to the start of earlier code/token blocks.
- Evidence: Updated `components/rich-text-editor.tsx` so editor-only trailing paragraphs use a zero-width caret anchor that is stripped during serialization/build normalization; kept token overflow styling discreet in both `components/rich-text-editor.tsx` and `components/rich-text-content.tsx`.

### 2026-03-28

- Type: Validation
- Summary: TASK-113 block-navigation fix validated after removing navigation-only rich-text resyncs and softening token overflow chrome.
- Evidence: `npm run lint`; `npm test`; `npm run build` with temporary `DIRECT_URL` + `GOOGLE_TOKEN_ENCRYPTION_KEY` overrides; expanded `tests/components/rich-text-editor.test.ts` to cover Enter-from-below behavior for both token and code blocks.

### 2026-03-28

- Type: Execution
- Summary: TASK-113 follow-up fixed the remaining structured-block caret regression by separating caret navigation from content persistence inside the controlled editor.
- Evidence: Updated `components/rich-text-editor.tsx` so Enter exits from token/code and blank trailing paragraphs no longer call `onChange` unless content actually changes; refreshed token overflow styling in `components/rich-text-editor.tsx` and `components/rich-text-content.tsx`; expanded regression coverage in `tests/components/rich-text-editor.test.ts`.

### 2026-03-28

- Type: Validation
- Summary: TASK-113 rich-text editor line-scoping and caret-flow fixes validated after tightening current-line code transforms and post-block cursor placement.
- Evidence: `npm run lint`; `npm test`; `npm run build` with temporary `DIRECT_URL` + `GOOGLE_TOKEN_ENCRYPTION_KEY` overrides; added regression coverage in `tests/components/rich-text-editor.test.ts`.

### 2026-03-28

- Type: Execution
- Summary: TASK-113 follow-up corrected code wrapping and block-exit ergonomics so structured blocks stay contained and line-local in the editor.
- Evidence: Updated `components/rich-text-editor.tsx` to wrap long code lines, scope no-selection `Code` transforms to the current visual line, and place the caret in the writable paragraph below code/token blocks; updated `components/rich-text-content.tsx` to wrap code content in read mode; added component-level regression coverage in `tests/components/rich-text-editor.test.ts`.

### 2026-03-28

- Type: Validation
- Summary: TASK-113 second UX correction pass validated after tightening structured-block toggling, editor overflow handling, and confidential token rendering behavior.
- Evidence: `npm run lint`; `npm test`; `npm run build` with temporary `DIRECT_URL` + `GOOGLE_TOKEN_ENCRYPTION_KEY` overrides.

### 2026-03-28

- Type: Execution
- Summary: TASK-113 second UX correction pass aligned code/token editing with the intended block-toggle interaction model inside the rich-text editor.
- Evidence: Reworked `components/rich-text-editor.tsx` so code/token blocks render with editor-only chrome, copy/reveal actions, toggle-on/off behavior, and Enter/Shift+Enter block flow; refreshed `components/rich-text-content.tsx` to use the same neutral block styling with icon-only controls; updated `lib/rich-text.ts` so new token blocks store value-only markup by default; refreshed renderer and rich-text tests accordingly.

### 2026-03-28

- Type: Validation
- Summary: TASK-113 follow-up rich-content UX pass validated locally after replacing prompt-based code/token insertion with selection-aware formatting and confidential token rendering.
- Evidence: `npm run lint`; `npm test`; `npm run build` with temporary `DIRECT_URL` + `GOOGLE_TOKEN_ENCRYPTION_KEY` overrides.

### 2026-03-28

- Type: Execution
- Summary: TASK-113 follow-up aligned code/token behavior with the intended editor and read-surface UX.
- Evidence: Updated `components/rich-text-editor.tsx` so `Code` and `Token` transform the current line or current selection without browser prompts, refreshed `components/rich-text-content.tsx` with Consolas-styled code surfaces plus hidden-by-default token blocks with reveal/copy actions, and redacted token values from preview summaries in `lib/rich-text.ts` with supporting test updates.

### 2026-03-27

- Type: Validation
- Summary: TASK-113 follow-up validation passed after addressing Copilot review feedback and adding renderer-focused component coverage.
- Evidence: Re-ran `npm run lint`; `npm test`; `npm run test:coverage`; `npm run build` with temporary `DIRECT_URL` + `GOOGLE_TOKEN_ENCRYPTION_KEY` overrides; `npx playwright test` against a production `next start` server using the real `.env` `DATABASE_URL` plus the same minimal overrides.

### 2026-03-27

- Type: Execution
- Summary: TASK-113 follow-up changes addressed Copilot feedback around renderer overhead, clipboard fallbacks, and missing tests.
- Evidence: Updated `components/rich-text-content.tsx` to short-circuit plain content and omit copy controls when clipboard support is unavailable; added renderer coverage in `tests/components/rich-text-content.test.ts`; added `jsdom` dev support in `package.json` / `package-lock.json` so the new component tests run inside Vitest.

### 2026-03-27

- Type: Validation
- Summary: TASK-113 local validation baseline passed, including browser smoke coverage against the real runtime database with minimal safe env overrides for the local production-build contract.
- Evidence: `npm run lint`; `npm test`; `npm run test:coverage`; `npm run build` with temporary `DIRECT_URL` + `GOOGLE_TOKEN_ENCRYPTION_KEY` overrides; `npx playwright test` against a production `next start` server using the real `.env` `DATABASE_URL` plus the same minimal overrides.

### 2026-03-27

- Type: Execution
- Summary: TASK-113 implemented rich-content readability upgrades across task/context authoring, rendering, and Kanban previews.
- Evidence: Extended `lib/rich-text.ts` with lightweight code/token block support plus richer preview summarization, added shared copyable rich-content rendering in `components/rich-text-content.tsx`, updated `components/rich-text-editor.tsx` for code/token authoring, hid emoji field controls until focus in `components/ui/emoji-field.tsx`, and wired the richer renderer/preview flow through task detail plus context card surfaces.

### 2026-03-27

- Type: Validation
- Summary: TASK-112 local validation baseline passed for the attachment-link interaction polish after updating the smoke flow to exercise Enter-to-add with the new add affordance.
- Evidence: `npm run lint`; `npm test`; `npm run test:coverage`; `$env:DIRECT_URL='postgresql://localhost:5432/nexusdash_validation'; $env:GOOGLE_TOKEN_ENCRYPTION_KEY='codex-temporary-google-token-key'; $env:VERCEL_ENV='preview'; npm run build`; `$env:DIRECT_URL='postgresql://localhost:5432/nexusdash_validation'; $env:GOOGLE_TOKEN_ENCRYPTION_KEY='codex-temporary-google-token-key'; $env:VERCEL_ENV='preview'; npm run test:e2e`.

### 2026-03-27

- Type: Execution
- Summary: TASK-112 was implemented across task and context-card attachment flows by replacing the confirm-link icon with an add-oriented action and restoring Enter-to-add behavior in each link composer.
- Evidence: Updated `components/create-task-dialog.tsx`, `components/kanban/task-detail-modal.tsx`, `components/context-panel/context-create-modal.tsx`, and `components/context-panel/context-edit-modal.tsx`; aligned smoke coverage in `tests/e2e/smoke-project-task-calendar.spec.ts`; rotated `tasks/current.md` to TASK-112.

### 2026-03-27

- Type: Planning
- Summary: Closed TASK-103 in backlog tracking, added deferred follow-up ideas provided by the user, and drafted the first implementation brief for TASK-059 around project-scoped agent credentials, short-lived bearer tokens, scope enforcement, and audit-trail concerns.
- Evidence: Updated `tasks/backlog.md` and replaced `tasks/current.md`; refreshed `project.md` and `README.md` so the merged collaboration/email-auth state and next-priority task view match the repository's actual state.

### 2026-03-25

- Type: Execution
- Summary: Refined the TASK-103 owner email-invite composer so exact verified-user email matches no longer duplicate the raw email row, and newly created direct-email invites now stay inline as copy-on-demand links instead of auto-copying the clipboard.
- Evidence: Updated `components/project-dashboard/project-dashboard-owner-actions.tsx` to retain the latest direct-email invite link in local state and clear it safely on query changes/revoke; updated `components/project-dashboard/project-dashboard-owner-sharing-panel.tsx` to suppress duplicate exact-match email cards and render an inline read-only link row with copy action; expanded render coverage in `tests/components/project-dashboard-owner-sharing-panel.test.tsx`; revalidated with `npm run lint`, `npm test`, `npm run test:coverage`, and safe-override `npm run build`.

### 2026-03-24

- Type: Execution
- Summary: Streamlined the TASK-103 owner email-invite UX so typed email invites create and copy the invite link in one step instead of requiring a second action in the pending list.
- Evidence: Updated `components/project-dashboard/project-dashboard-owner-actions.tsx` to copy the newly created invite link from the API response immediately; updated `components/project-dashboard/project-dashboard-owner-sharing-panel.tsx` CTA copy and Enter-key behavior; added render coverage in `tests/components/project-dashboard-owner-sharing-panel.test.tsx`; revalidated with `npm run lint`, `npm test`, `npm run test:coverage`, and safe-override `npm run build`.

### 2026-03-24

- Type: Governance
- Summary: TASK-103 PR review/deploy follow-through completed: Copilot comments were addressed and resolved, PR checks are green, and a branch preview deployment was created successfully.
- Evidence: PR `#104` (`feature/task-103-email-bound-project-invites` -> `main`); addressed Copilot threads by adding RLS-safe invite landing lookup in commit `41122b0`; resolved both review threads; green checks on latest head (`check-name`, `Quality Core`, `E2E Smoke`, `Container Image`); preview deploy workflow run `23466059292` succeeded with preview URL `https://nexus-dash-8mvbmjmgm-dorian-agaesses-projects.vercel.app`.

### 2026-03-24

- Type: Execution
- Summary: TASK-103 project sharing v2 was implemented end-to-end with email-bound invitations, copyable invite-link delivery, and recipient resume flows across sign-in, sign-up, verification, and wrong-account states.
- Evidence: Reworked invitation persistence in `prisma/schema.prisma` and `prisma/migrations/20260324110000_task103_email_bound_project_invites/migration.sql`; rewrote invite lifecycle handling in `lib/services/project-collaboration-service.ts`; added invite landing/actions in `app/invite/project/[invitationId]/page.tsx` and `app/invite/project/[invitationId]/actions.ts`; updated owner sharing UI in `components/project-dashboard/project-dashboard-owner-actions.tsx` and `components/project-dashboard/project-dashboard-owner-sharing-panel.tsx`; threaded auth/verification return paths through `app/page.tsx`, `app/home-auth-actions.ts`, `app/verify-email/**`, and `app/api/auth/verify-email/route.ts`.

### 2026-03-24

- Type: Validation
- Summary: TASK-103 local validation baseline passed for lint, unit tests, coverage, and production build after using safe env overrides for deploy-sensitive configuration.
- Evidence: `npm run lint`; `npm test`; `npm run test:coverage`; `$env:DATABASE_URL='postgresql://user:pass@127.0.0.1:5432/postgres?sslmode=require'; $env:DIRECT_URL='postgresql://user:pass@127.0.0.1:5433/postgres?sslmode=require'; $env:RESEND_API_KEY='test-resend-key'; $env:GOOGLE_TOKEN_ENCRYPTION_KEY='0123456789abcdef0123456789abcdef'; npm run build`.

### 2026-03-24

- Type: Blocker
- Summary: TASK-103 Playwright e2e validation could not complete in this environment because the local PostgreSQL service required by the test fixtures is unreachable.
- Evidence: `$env:DATABASE_URL='postgresql://user:pass@127.0.0.1:5432/postgres?sslmode=require'; $env:DIRECT_URL='postgresql://user:pass@127.0.0.1:5433/postgres?sslmode=require'; $env:RESEND_API_KEY='test-resend-key'; $env:GOOGLE_TOKEN_ENCRYPTION_KEY='0123456789abcdef0123456789abcdef'; npm run test:e2e` built successfully, then all 5 Playwright specs failed with `PrismaClientInitializationError: Can't reach database server at 127.0.0.1:5432` from `tests/e2e/helpers/auth-helpers.ts` and `tests/e2e/password-recovery.spec.ts`.

### 2026-03-23

- Type: Governance
- Summary: TASK-058 post-implementation cleanup removed preview-only debug scaffolding, split the owner settings surface into smaller modules, and recorded follow-up work for task ownership/provenance plus later collaboration-service modularization.
- Evidence: Removed `app/api/debug/invitation-state/route.ts`; split `components/project-dashboard/project-dashboard-owner-actions.tsx` into dedicated general/sharing/shared modules; updated `tasks/backlog.md` with `TASK-101` and `TASK-102`; validated with `npm run lint`, `npm test`, safe-override `npm run build`, and preview deploy `https://nexus-dash-phbquqj8t-dorian-agaesses-projects.vercel.app`.

### 2026-03-20

- Type: Governance
- Summary: Merged `origin/main` after PR `#100` landed, resolved task-tracking doc conflicts, and addressed Copilot feedback on invitation idempotency and invitation-row update integrity.
- Evidence: Updated `lib/services/project-collaboration-service.ts` to make invitation accept/decline race-safe; tightened invitation update policies in `prisma/migrations/20260320110000_task058_project_invitations/migration.sql`; added regression coverage in `tests/lib/project-collaboration-service.test.ts`; revalidated with `npm run lint`, `npm test`, `npm run test:coverage`, and safe-override `npm run build`.

### 2026-03-20

- Type: Execution
- Summary: TASK-058 collaboration v1 was implemented end-to-end across schema, services, API routes, account/project UI, and role-aware project surfaces.
- Evidence: Added `ProjectInvitation` schema + migration in `prisma/schema.prisma` and `prisma/migrations/20260320110000_task058_project_invitations/migration.sql`; added collaboration service/API flow in `lib/services/project-collaboration-service.ts` and `app/api/projects/[projectId]/sharing/**`; added owner-facing sharing/settings UI in `components/project-dashboard/project-dashboard-owner-actions.tsx`; added recipient invitation visibility/actions in `app/account/page.tsx`, `app/account/actions.ts`, `components/account-menu.tsx`, and `components/pending-project-invitations-banner.tsx`; enforced role-aware edit gating in project dashboard panels and calendar access.

### 2026-03-20

- Type: Validation
- Summary: TASK-058 local unit validation passed after integrating sharing routes, invitation actions, and calendar role gating.
- Evidence: `npm test` (pass, 57 files / 402 tests); added targeted coverage in `tests/api/project-sharing.route.test.ts`, `tests/api/project-sharing-search.route.test.ts`, `tests/app/account-actions.test.ts`, and `tests/components/account-menu.test.ts`.

### 2026-03-20

- Type: Validation
- Summary: TASK-058 validation baseline passed for lint, unit tests, coverage, and production build after using safe env overrides to avoid the local `.env` database hardening mismatch.
- Evidence: `npm run lint`; `npm test`; `npm run test:coverage`; `$env:DATABASE_URL='postgresql://user:pass@127.0.0.1:5432/postgres?sslmode=require'; $env:DIRECT_URL='postgresql://user:pass@127.0.0.1:5433/postgres?sslmode=require'; $env:RESEND_API_KEY='test-resend-key'; $env:GOOGLE_TOKEN_ENCRYPTION_KEY='0123456789abcdef0123456789abcdef'; npm run build`.

### 2026-03-20

- Type: Blocker
- Summary: TASK-058 Playwright e2e validation could not complete in this environment because the local PostgreSQL service required by the test fixtures is unreachable.
- Evidence: `$env:DATABASE_URL='postgresql://user:pass@127.0.0.1:5432/postgres?sslmode=require'; $env:DIRECT_URL='postgresql://user:pass@127.0.0.1:5433/postgres?sslmode=require'; ...; npm run test:e2e` built successfully, then all 5 Playwright specs failed with `PrismaClientInitializationError: Can't reach database server at 127.0.0.1:5432` from `tests/e2e/helpers/auth-helpers.ts` and `tests/e2e/password-recovery.spec.ts`.

### 2026-03-19

- Type: Governance
- Summary: Refreshed repository execution guidance and task tracking after verifying completed work in git history, including closure of TASK-096 and rotation of the active task to TASK-058.
- Evidence: Updated `agent.md`, `tasks/backlog.md`, and `tasks/current.md` after confirming `TASK-096` was integrated through commit `b20d4af` / PR `#97`.

### 2026-03-19

- Type: Governance
- Summary: Added a dedicated mobile UI/UX refinement follow-up task and clarified that PR monitoring continues until Copilot produces its initial review outcome, even when no inline comments are generated.
- Evidence: Updated `tasks/backlog.md` with `TASK-100` and tightened the PR monitoring rule in `agent.md` while PR `#100` remained active.

### 2026-03-19

- Type: Governance
- Summary: Clarified the repository review workflow so a Copilot overview review with no comments is explicitly treated as a clean state with no follow-up work required.
- Evidence: Updated `agent.md` on branch `docs/agent-task-tracking-refresh` while PR `#100` was open.

### 2026-03-09

- Type: Execution
- Summary: TASK-085 Phase 2 implemented with FORCE-RLS migration on the protected table set and branch hygiene update for local preview artifacts.
- Evidence: Added `prisma/migrations/20260309113000_task085_rls_phase2_force/migration.sql`; updated `.gitignore` to ignore `/.tmp/`; committed on branch `feature/task-085-force-rls-preview` in commit `ba03299` (`feat(task-085): force row-level security in preview phase`).

### 2026-03-09

- Type: Validation
- Summary: TASK-085 Phase 2 local validation baseline and preview validation matrix passed with FORCE-RLS enabled.
- Evidence: Local checks passed: `npm run lint`; `npm test`; `npm run test:coverage`; `npm run build` with safe overrides for `DATABASE_URL`, `DIRECT_URL`, `RESEND_API_KEY`, and `GOOGLE_TOKEN_ENCRYPTION_KEY`. Preview deploy workflow run `22864249355` succeeded for `feature/task-085-force-rls-preview`, preview URL `https://nexus-dash-q3ao1evui-dorian-agaesses-projects.vercel.app`. Verified `/api/health/ready`, owner project create/access, contributor (`editor`) task create/update success, contributor delete denied (`403`), non-member denied via not-found boundary, and `GoogleCalendarCredential` remained user-scoped under actor-context queries.

### 2026-03-09

- Type: Governance
- Summary: TASK-085 Phase 2 draft PR opened against `main` for review and later rollout coordination.
- Evidence: PR `#90` (`feature/task-085-force-rls-preview` -> `main`), URL: `https://github.com/dorianagaesse/nexus_dash/pull/90`.

### 2026-03-05

- Type: Execution
- Summary: TASK-085 phase 1 implemented end-to-end in code and migration layer.
- Evidence: Added migration `prisma/migrations/20260305173000_task085_rls_phase1_enable_policies/migration.sql`; added actor-context helper `lib/services/rls-context.ts`; refactored protected services (`lib/services/project-service.ts`, `lib/services/project-task-service.ts`, `lib/services/context-card-service.ts`, `lib/services/project-attachment-service.ts`, `lib/services/project-access-service.ts`, `lib/services/google-calendar-credential-service.ts`) to run RLS-protected queries within transaction-scoped actor context.

### 2026-03-05

- Type: Validation
- Summary: TASK-085 phase 1 validation baseline passed locally after refactor.
- Evidence: `npm run lint`; `npm test`; `npm run test:coverage`; `DATABASE_URL=postgresql://user:pass@127.0.0.1:5432/postgres?sslmode=require DIRECT_URL=postgresql://user:pass@127.0.0.1:5433/postgres?sslmode=require RESEND_API_KEY=test-resend-key npm run build`.

### 2026-03-04

- Type: Execution
- Summary: ISSUE-081 implemented 4-digit numeric username discriminator contract across policy, identity services, schema, and UI preview.
- Evidence: Updated `lib/services/account-security-policy.ts` (numeric generator + discriminator validator), sanitized legacy invalid discriminator values in `lib/services/account-profile-service.ts` and `lib/services/account-identity-service.ts`, updated signup suffix preview in `app/home-signup-live-feedback.tsx`, and added migration `prisma/migrations/20260304221000_task092_username_discriminator_numeric4/migration.sql` plus schema update in `prisma/schema.prisma`.

### 2026-03-04

- Type: Validation
- Summary: ISSUE-081 local validation baseline passed for lint/unit/coverage/build; e2e could not complete due missing local PostgreSQL service.
- Evidence: `npm run lint`; `npm test`; `npm run test:coverage`; `npx prisma generate`; `DATABASE_URL=... DIRECT_URL=... RESEND_API_KEY=... GOOGLE_TOKEN_ENCRYPTION_KEY=... npm run build` (pass). Installed Playwright browser via `npx playwright install chromium`; `npm run test:e2e` failed because Prisma could not reach `localhost:5432` in this environment.

### 2026-03-04

- Type: Governance
- Summary: ISSUE-081 PR opened for review and CI checks.
- Evidence: PR `#85` (`fix/username-discriminator-4-digits` -> `main`), URL: `https://github.com/dorianagaesse/nexus_dash/pull/85`.

### 2026-03-04

- Type: Execution
- Summary: Addressed Copilot review feedback for ISSUE-081 with retry exhaustion handling and shared discriminator constants.
- Evidence: Added shared client-safe constants/helper in `lib/username-discriminator.ts`; updated `lib/services/account-security-policy.ts` and `app/home-signup-live-feedback.tsx` to consume shared discriminator config; updated `signUpWithEmailPassword` in `lib/services/credential-auth-service.ts` to return `username-in-use` when collision retry budget is exhausted; aligned e2e helper formatting to left-padding in `tests/e2e/helpers/auth-helpers.ts`.

### 2026-03-04

- Type: Validation
- Summary: Re-ran validation after Copilot-driven refinements.
- Evidence: `npm run lint`; `npm test`; `npm run test:coverage`; `DATABASE_URL=... DIRECT_URL=... RESEND_API_KEY=... GOOGLE_TOKEN_ENCRYPTION_KEY=... npm run build` (all pass).

### 2026-03-04

- Type: Governance
- Summary: Copilot review comments were addressed/resolved; PR checks and preview deployment are green.
- Evidence: PR `#85` review threads replied + resolved (3/3), Quality Gates run `22690182889` passed (`check-name`, `Quality Core`, `E2E Smoke`, `Container Image`), manual deploy workflow run `22690383465` succeeded with preview URL `https://nexus-dash-6hqyah1di-dorian-agaesses-projects.vercel.app`.

### 2026-03-03

- Type: Execution
- Summary: ISSUE-080 fixed mobile username auto-capitalization friction on signup/account username forms.
- Evidence: Updated username inputs in `app/page.tsx` and `app/account/page.tsx` to disable mobile auto-capitalization/autocorrect (`autoCapitalize="none"`, `autoCorrect="off"`, `spellCheck={false}`) and relaxed client-side pattern to `[A-Za-z0-9._]+` so server-side lowercase normalization can remain authoritative.

### 2026-03-03

- Type: Validation
- Summary: ISSUE-080 validation baseline executed successfully after implementation.
- Evidence: `npm run lint`; `npm test`; `npm run test:coverage`; `npm run build` (first run failed due to existing env contract mismatch in local `.env`, then passed with safe overrides for `DATABASE_URL`, `DIRECT_URL`, and `GOOGLE_TOKEN_ENCRYPTION_KEY`).

### 2026-03-03

- Type: Execution
- Summary: ISSUE-079 fixed mobile auth toggle scroll-reset behavior on home sign-in/sign-up mode switches.
- Evidence: Updated `app/home-auth-mode-toggle-link.tsx` to force scroll-preserving query navigation by setting `scroll={false}` on `Link` and `{ scroll: false }` in `router.push(...)`.

### 2026-03-03

- Type: Validation
- Summary: ISSUE-079 validation baseline executed successfully after implementation.
- Evidence: `npm run lint`; `npm test -- --run tests/app/home-auth-mode-toggle-link.test.ts tests/app/home-page.test.ts`; `npm test`; `npm run test:coverage`; `npm run build` (first run failed due to existing local `.env` `DATABASE_URL`/`DIRECT_URL` production hardening mismatch, then passed with temporary safe overrides for `DATABASE_URL`, `DIRECT_URL`, `GOOGLE_TOKEN_ENCRYPTION_KEY`, and `RESEND_API_KEY`).

### 2026-02-27

- Type: Execution
- Summary: TASK-086 implemented account email-change verification and compact account-page layout.
- Evidence: Added email update flow in `lib/services/account-profile-service.ts` (normalize/validate/unique + `emailVerified` reset + verification-token cleanup), wired `updateAccountEmailAction` in `app/account/actions.ts` to issue verification and redirect to `/verify-email`, redesigned `app/account/page.tsx` for denser identity/security sections with a header `Settings` CTA, and added regression tests in `tests/lib/account-profile-service.test.ts` and `tests/app/account-actions.test.ts`.

### 2026-02-27

- Type: Governance
- Summary: TASK-086 PR/checks/preview deployment completed with no Copilot review comments.
- Evidence: PR `#64`, checks green (`check-name`, `Quality Core`, `E2E Smoke`, `Container Image`), manual preview deploy workflow run `22501955778` succeeded, preview URL: `https://nexus-dash-2iv983hoq-dorian-agaesses-projects.vercel.app`.

### 2026-02-26

- Type: Execution
- Summary: TASK-082 delivered authenticated account profile self-service and user-menu identity UX updates.
- Evidence: Added `/account` page + server actions (`app/account/page.tsx`, `app/account/actions.ts`), implemented `lib/services/account-profile-service.ts` (username mutation + password rotation with revocation of other sessions), centralized account policy rules in `lib/services/account-security-policy.ts`, updated account menu copy/actions, and validated with `npm run lint`, `npm test`, `npm run test:coverage`, and `npm run build` (with safe DB env overrides).

### 2026-02-26

- Type: Governance
- Summary: TASK-082 PR opened and preview deployment validated.
- Evidence: PR `#60` (`feature/task-082-account-profile` -> `main`), deploy workflow run `22444607142` succeeded, preview URL: `https://nexus-dash-r4om5vt99-dorian-agaesses-projects.vercel.app`.

### 2026-02-26

- Type: Execution
- Summary: TASK-081 delivered username onboarding, discriminator identity, and signup confirm-password validation.
- Evidence: Updated auth service/actions/homepage signup UX, added Prisma migration `20260226113000_task081_username_identity`, added identity summary service + account-menu display (`username#suffix`), and validated with `npm run lint`, `npm test`, `npm run test:coverage`, and `npm run build` (with safe DB env overrides).

### 2026-02-26

- Type: Blocker
- Summary: Local migration-apply validation could not be completed in this execution environment.
- Evidence: `npm run db:migrate` failed without `DIRECT_URL`, then failed again with local placeholder URLs due no running Postgres; Docker-based fallback could not run because Docker daemon socket was unavailable.

### 2026-02-24

- Type: Execution
- Summary: TASK-047 delivered signed-out home auth entry + credentials onboarding.
- Evidence: Added server actions in `app/home-auth-actions.ts`, password hash/verify services, `User.passwordHash` migration (`20260224223000_task047_email_password_auth`), and validated with `npx prisma generate`, `npm run lint`, `npm test`, `npm run test:coverage`, `npm run build`.

### 2026-02-24

- Type: Governance
- Summary: TASK-047 PR lifecycle completed and follow-up review comments resolved.
- Evidence: PR `#54`, follow-up commit `145da6e`, green checks (`check-name`, `Quality Core`, `E2E Smoke`, `Container Image`), preview deployment: `https://nexus-dash-d65zx5w61-dorian-agaesses-projects.vercel.app`.

### 2026-02-23

- Type: Execution
- Summary: TASK-046 route/API auth protection implemented.
- Evidence: Added guards (`lib/auth/server-guard.ts`, `lib/auth/api-guard.ts`), protected `/projects/**` and `/account/**`, and added regression tests.

### 2026-02-23

- Type: Governance
- Summary: TASK-046 review/checks/preview deployment completed.
- Evidence: PR `#52`, preview deployment: `https://nexus-dash-2ahst74ap-dorian-agaesses-projects.vercel.app`.

### 2026-02-23

- Type: Execution
- Summary: TASK-080 delivered account menu + settings page + logout flow.
- Evidence: Added `/account/settings`, `/api/auth/logout`, account menu actions, and tests for settings/logout paths. PR `#50`, preview: `https://nexus-dash-7s1tprkyi-dorian-agaesses-projects.vercel.app`.

### 2026-02-23

- Type: Execution
- Summary: TASK-076 principal-scoped multi-user boundary implemented across DB, attachments, and calendar.
- Evidence: Added ownership/membership schema, actor-aware services, user-scoped Google credentials, ownership-aware storage keys (`v1/{userId}/{projectId}/...`), PR `#49`, preview: `https://nexus-dash-n5pw6dlxt-dorian-agaesses-projects.vercel.app`.

### 2026-02-20

- Type: Planning
- Summary: Auth/authz architecture locked and sequenced.
- Evidence: Added `adr/task-020-modern-auth-authorization-adr.md`; split boundary transition as TASK-076 before route protection.

### 2026-02-20

- Type: Execution
- Summary: TASK-062 dashboard decomposition completed.
- Evidence: Split large panels into `components/kanban/*`, `components/context-panel/*`, `components/calendar-panel/*`; validated with lint/test/coverage/build.

### 2026-02-18

- Type: Validation
- Summary: TASK-069 Cloudflare R2 smoke validation completed end-to-end.
- Evidence: Added gated smoke test `tests/lib/r2-smoke.test.ts` (`R2_SMOKE=1`), verified upload/download/delete + DB cleanup behavior.

### 2026-02-18

- Type: Planning
- Summary: Auth UX/sessions scope clarified for TASK-020/TASK-045/TASK-047 and later phases.
- Evidence: Updated backlog sequencing and acceptance criteria in `tasks/current.md` at that time.

## Historical Milestones (Condensed)

### 2026-02-11 to 2026-02-12: MVP foundation and UX iterations

- Docker setup stabilized (`APP_PORT` override, Prisma generation in container).
- Project CRUD and Kanban baseline implemented.
- Task detail/edit/rich-text flows added.
- Blocked task note and done-task auto-archive behavior added.
- Context card panel introduced and refined (collapse, colors, compact headers).
- Theme toggle and modal UX quality improvements shipped.

### 2026-02-13 to 2026-02-17: quality, architecture, and deployment baseline

- Attachment system matured (preview/download, then provider abstraction).
- API and UI regression coverage expanded.
- PostgreSQL migration baseline replaced legacy SQLite runtime.
- Layering enforced via service boundaries + lint restrictions.
- Runtime env hardening + runbooks added.
- CI quality gates + E2E + container build checks added.
- Vercel CD/promotion/rollback workflow established.

## Journal Usefulness

Helpful for development: **Yes**, if kept concise.

Most useful entries are:

- execution milestones tied to task IDs
- validation evidence (commands/checks)
- release evidence (PR + preview URL)

Low-value entries to avoid going forward:

- minor UI tweaks without task linkage
- repetitive step-by-step notes that already exist in PR history

### 2026-04-22

- Type: Execution
- Summary: TASK-107 follow-up added quick epic assignment directly from the task options menu and tightened backlog tracking for API-capability audit plus mobile navigation bug-fix scope.
- Evidence: Updated `components/kanban-board.tsx` and `components/kanban/task-detail-modal.tsx` to patch task epic links from the existing dots menu without entering full edit mode; updated `tasks/current.md` acceptance/scope wording; added `TASK-127` in `tasks/backlog.md` and expanded `TASK-100` to explicitly cover mobile navigation bug fixing.

### 2026-04-22

- Type: Validation
- Summary: TASK-107 quick-epic follow-up passed local lint, targeted epic service/API tests, and production build; targeted Playwright remains blocked by local E2E database fixture state before the new UI path executes.
- Evidence: `npm run lint`; `npx -y -p node@20.19.0 node .\\node_modules\\vitest\\vitest.mjs run tests\\api\\project-epics.route.test.ts tests\\lib\\project-epic-service.test.ts`; `npm run build` with local env overrides; `npx playwright test tests/e2e/smoke-project-task-calendar.spec.ts --grep "task lifecycle and attachment interaction flow"` failed in `tests/e2e/helpers/auth-helpers.ts` during seeded-user creation via Prisma before the browser reached the new epic quick-action flow.

### 2026-03-02

- Type: Execution
- Summary: ISSUE-070 targeted remediation implemented as low-risk performance patch set (no broad architecture rewrite).
- Evidence: Added bounded concurrency (`default=3`) and success callback support in `lib/direct-upload-client.ts`; extended uploader tests in `tests/lib/direct-upload-client.test.ts`; removed duplicate create-flow refreshes in `components/create-task-dialog.tsx` and `components/project-context-panel.tsx`.

### 2026-03-28

- Type: Execution
- Summary: TASK-113 rich-text block layout refined to a simpler single-surface design with contained overflow.
- Evidence: Updated `components/rich-text-editor.tsx` and `components/rich-text-content.tsx` so code blocks keep copy in the top-right corner, token actions stay inline at the end of the block, and token overflow scrolls inside the value field without widening the modal.

### 2026-03-28

- Type: Validation
- Summary: TASK-113 follow-up layout refinement validated locally before preview deployment.
- Evidence: `npm run lint`, `npx vitest run tests/components/rich-text-content.test.ts tests/lib/rich-text.test.ts`, `npm test`, and `npm run build` (with temporary local `DIRECT_URL` and `GOOGLE_TOKEN_ENCRYPTION_KEY` overrides) all passed.

### 2026-03-28

- Type: Execution
- Summary: TASK-113 follow-up refined overflow containment, inline token actions, and modal sizing.
- Evidence: Updated `tasks/task-113-rich-content-readability-polish.md` with the follow-up spec; tightened `components/rich-text-editor.tsx`, `components/rich-text-content.tsx`, and `lib/rich-text.ts` so token values remain single-line and scroll internally; widened task/context modal shells in `components/create-task-dialog.tsx`, `components/kanban/task-detail-modal.tsx`, `components/context-panel/context-modal-frame.tsx`, and `components/context-panel/context-preview-modal.tsx`.

### 2026-03-28

- Type: Execution
- Summary: TASK-113 editor continuation flow refined so structured blocks exit cleanly and keep an editable line below.
- Evidence: Updated `tasks/task-113-rich-content-readability-polish.md` with single-key exit expectations; changed `components/rich-text-editor.tsx` to keep/reuse a trailing paragraph after terminal code/token blocks and move caret below blocks on exit; added regression coverage in `tests/components/rich-text-editor.test.ts`.

### 2026-03-28

- Type: Execution
- Summary: TASK-113 editor state sync hardened so block controls do not disappear after continuing below structured blocks.
- Evidence: Updated `components/rich-text-editor.tsx` to serialize editor-only shells back to canonical rich HTML before state updates and to intercept `Enter` on the empty paragraph directly below a block; extended `tests/components/rich-text-editor.test.ts` with serialization coverage.

### 2026-04-15

- Type: Execution
- Summary: Developer onboarding settings page now keeps long code blocks and endpoint metadata contained on narrow mobile viewports instead of widening the card layout.
- Evidence: Updated `components/agent-onboarding/agent-onboarding-guide.tsx` so cards and endpoint rows use `min-w-0`, code blocks stay scrollable inside the card, and long endpoint paths wrap safely; added regression coverage in `tests/components/agent-onboarding-guide.test.ts`.

### 2026-04-15

- Type: Validation
- Summary: Mobile containment follow-up for the developer onboarding surface passed the targeted local validation slice before preview deployment.
- Evidence: `npm run lint` and `npx vitest run tests/components/agent-onboarding-guide.test.ts tests/app/agent-onboarding-pages.test.ts`.

### 2026-04-22

- Type: Execution
- Summary: TASK-128 added assignee quick assignment in the task options menu so ownership can be reassigned without entering full edit mode.
- Evidence: Updated `components/kanban/task-detail-modal.tsx` to add an assignee submenu in the existing task options flyout; updated `components/kanban-board.tsx` to reuse the existing task PATCH boundary for quick assignee mutations with immediate local state refresh; updated `tests/e2e/smoke-project-task-calendar.spec.ts` for assignee quick-action coverage; updated `tasks/current.md` and `tasks/backlog.md` for the new follow-up task brief.

### 2026-04-22

- Type: Validation
- Summary: TASK-128 passed local lint and production build; targeted Playwright remained blocked by the local E2E database fixture state before the new assignee path executed.
- Evidence: `npm run lint`; `npm run build` with local env overrides; `npx playwright test tests/e2e/smoke-project-task-calendar.spec.ts --grep "task lifecycle and attachment interaction flow"` failed in `tests/e2e/helpers/auth-helpers.ts` during seeded-user creation via Prisma before the browser reached the new assignee quick-action flow.

### 2026-04-22

- Type: Execution
- Summary: TASK-128 task options submenus now open intentionally by click so assignee quick assignment is reliable in the task flyout and no longer depends on hover-only behavior.
- Evidence: Updated `components/kanban/task-detail-modal.tsx` to manage submenu open state explicitly for move and assignee actions, added a stable assignee submenu marker for validation, and aligned `tests/e2e/smoke-project-task-calendar.spec.ts` with the click-open interaction.

### 2026-04-22

- Type: Validation
- Summary: TASK-128 submenu interaction follow-up passed local lint and production build before being republished to the PR branch.
- Evidence: `npm run lint`; `npm run build` with local `DATABASE_URL`, `DIRECT_URL`, `GOOGLE_TOKEN_ENCRYPTION_KEY`, and `AGENT_TOKEN_SIGNING_SECRET` overrides.

### 2026-04-22

- Type: Execution
- Summary: TASK-128 quick assignee updates were hardened after CI exposed that the shared task PATCH endpoint expects a full persisted task payload, not a sparse assignee-only body.
- Evidence: Updated `components/kanban-board.tsx` so quick assignee mutations preserve title, labels, description, deadline, and related-task ids while overriding only the assignee field; tightened `tests/e2e/smoke-project-task-calendar.spec.ts` to assert the task header badge switches from unassigned to an assigned identity.

### 2026-04-23

- Type: Execution
- Summary: TASK-106 added a dedicated `Roadmap` dashboard section with standalone project milestones, new project-scoped roadmap persistence/routes, and distinct desktop/mobile timeline presentations.
- Evidence: Added `RoadmapMilestone` schema + migration, implemented `lib/services/project-roadmap-service.ts` plus human-only roadmap API routes, wired `app/projects/[projectId]/project-roadmap-panel-section.tsx` into the project page, and built the visual milestone UI in `components/project-roadmap-panel.tsx`.

### 2026-04-23

- Type: Validation
- Summary: TASK-106 passed local lint, targeted roadmap coverage, full Vitest coverage, and production build after pinning local validation to the repo-compatible Node `20.19.0` runtime and supplying placeholder env values expected by startup/build validation.
- Evidence: `npx -y -p node@20.19.0 node .\\node_modules\\prisma\\build\\index.js generate`; `npx -y -p node@20.19.0 node .\\node_modules\\eslint\\bin\\eslint.js .`; `npx -y -p node@20.19.0 node .\\node_modules\\vitest\\vitest.mjs run tests\\lib\\project-roadmap-service.test.ts tests\\api\\project-roadmap.route.test.ts tests\\components\\project-roadmap-panel.test.tsx`; `DATABASE_URL=... DIRECT_URL=... AGENT_TOKEN_SIGNING_SECRET=... RESEND_API_KEY=... npx -y -p node@20.19.0 node .\\node_modules\\vitest\\vitest.mjs run`; `DATABASE_URL=... DIRECT_URL=... AGENT_TOKEN_SIGNING_SECRET=... RESEND_API_KEY=... GOOGLE_TOKEN_ENCRYPTION_KEY=... npx -y -p node@20.19.0 node .\\node_modules\\next\\dist\\bin\\next build`.

### 2026-04-24

- Type: Execution
- Summary: TASK-130 roadmap follow-up aligned the event-first UX with the approved interaction model and removed the remaining misleading roadmap chrome.
- Evidence: Updated `components/project-roadmap-panel.tsx` so the roadmap header toggles from the full row, roadmap counts reuse the Epics-style pill badges, the trailing new-milestone lane no longer shows persistent explanatory text, event lanes render without the extra outer shell, drag-over uses shadow/lift feedback instead of border expansion, and roadmap event moves persist through the hardened `lib/services/project-roadmap-service.ts` transaction path.

### 2026-04-24

- Type: Validation
- Summary: TASK-130 follow-up passed targeted lint, roadmap service regression coverage, production build, and deployed-preview Playwright validation after tightening the roadmap smoke to use the shipped drag handle geometry reliably.
- Evidence: `npm run lint -- components/project-roadmap-panel.tsx lib/services/project-roadmap-service.ts tests/lib/project-roadmap-service.test.ts tests/e2e/smoke-project-task-calendar.spec.ts`; `npx vitest run tests/lib/project-roadmap-service.test.ts`; `npm run build` with local `DATABASE_URL`, `DIRECT_URL`, `GOOGLE_TOKEN_ENCRYPTION_KEY`, and `AGENT_TOKEN_SIGNING_SECRET` overrides; `PLAYWRIGHT_BASE_URL=https://nexus-dash-2x8b9ruwh-dorian-agaesses-projects.vercel.app VERCEL_AUTOMATION_BYPASS_SECRET=... npx playwright test tests/e2e/smoke-project-task-calendar.spec.ts --grep "roadmap event-first milestone flow"`.

### 2026-04-24

- Type: Governance
- Summary: Backlog updates for TASK-108 (global UI polish), TASK-127 (API audit), and new TASK-129 (login page UI polish) merged to docs/ branch.
- Evidence: Updated `tasks/backlog.md` and `journal.md` on branch `docs/add-backlog-entries`.

### 2026-04-25

- Type: Execution
- Summary: TASK-130 roadmap connector follow-up simplified desktop branch geometry so milestone connectors originate from the centered left lane, branch cleanly toward right-side event stacks, and no longer render hub dots or overlapping elbow artifacts.
- Evidence: Updated `components/project-roadmap-panel.tsx` to recalibrate connector offsets against the current lane layout, replace the old multi-primitive fork with a single centered trunk + clean right-side branch stems, and remove the rendered hub marker.

### 2026-04-25

- Type: Validation
- Summary: TASK-130 connector follow-up passed focused lint and a production build before preview republish.
- Evidence: `npm run lint -- components/project-roadmap-panel.tsx tests/components/project-roadmap-panel.test.tsx`; `npm run build` with local `DATABASE_URL`, `DIRECT_URL`, `GOOGLE_TOKEN_ENCRYPTION_KEY`, and `AGENT_TOKEN_SIGNING_SECRET` overrides. `npx vitest run tests/components/project-roadmap-panel.test.tsx` did not execute because the repo's current Vitest include pattern still only matches `tests/**/*.test.ts`.

### 2026-04-25

- Type: Execution
- Summary: TASK-130 roadmap modal follow-up replaced the old event form selects with richer task-style pickers and refreshed the dialog shell while removing the last connector junction artifact.
- Evidence: Updated `components/project-roadmap-panel.tsx` so event status and milestone placement use portaled roadmap pickers with richer option summaries, the event dialog now uses a more polished full-surface modal shell, and desktop connectors use butt-capped junctions to avoid the remaining visible dot at branch starts.

### 2026-04-25

- Type: Validation
- Summary: TASK-130 roadmap modal follow-up passed focused lint and a production build before preview redeploy.
- Evidence: `npm run lint -- components/project-roadmap-panel.tsx`; `npm run build` with local `DATABASE_URL`, `DIRECT_URL`, `GOOGLE_TOKEN_ENCRYPTION_KEY`, and `AGENT_TOKEN_SIGNING_SECRET` overrides.

### 2026-04-27

- Type: Governance
- Summary: Added TASK-131 to track the local validation environment repair work across container bootstrap, database availability, and required toolchain/version alignment.
- Evidence: Updated `tasks/backlog.md` and `journal.md`; PR title: `TASK-131 add local testing backlog task`.

### 2026-04-30

- Type: Execution
- Summary: TASK-124 mention autocomplete follow-up fixed the missing dropdown in task comments and task descriptions.
- Evidence: Mounted `MentionAutocomplete` in the task comment composer, added rich-text editor mention autocomplete for task descriptions, replaced selection-based textarea positioning with caret geometry, raised the portaled dropdown above the task modal, and changed empty `@` member search to return the initial project member list.

### 2026-04-30

- Type: Validation
- Summary: TASK-124 autocomplete follow-up passed focused mention/editor/comment validation plus production build with local placeholder environment values.
- Evidence: `npm run lint`; `npm test -- --run tests/lib/mention.test.ts`; `npm test -- --run tests/components/rich-text-editor.test.ts`; `npm test -- --run tests/api/task-comments.route.test.ts tests/components/notification-center-list.test.ts tests/lib/mention.test.ts`; `DATABASE_URL=... DIRECT_URL=... npm test`; `DATABASE_URL=... DIRECT_URL=... AGENT_TOKEN_SIGNING_SECRET=... RESEND_API_KEY=... npm run build`. `npx tsc --noEmit` remains blocked by pre-existing test typing drift around Next async route params and older service signatures, while the build TypeScript phase passes.

### 2026-05-02

- Type: Execution
- Summary: TASK-124 PR #211 follow-up fixed mention caret and tooltip regressions across task descriptions and comments while documenting the required PR worktree workflow.
- Evidence: Added the multi-agent dedicated worktree rule to `agent.md`; made rich-text editor mention spans non-editable so selection markers are not deleted during mention re-highlighting; consumed an existing following whitespace when replacing an active mention; aligned the comment composer mention highlight layer with textarea text metrics; added pointer-move hover checks so mention tooltips close when the pointer leaves the mention in any direction.

### 2026-05-02

- Type: Validation
- Summary: TASK-124 follow-up passed focused mention/editor validation, full local test and coverage suites, production build, and task-modal Playwright smoke using the repo-compatible Node 20.19 runtime shim.
- Evidence: Local default Node is `20.17.0`, so validation was run with `npx -y -p node@20.19.0 -p npm@10.8.2 ...`. Passed: `npm test -- --run tests/lib/mention.test.ts`; `npm test -- --run tests/components/rich-text-editor.test.ts`; `npm test -- --run tests/components/rich-text-content.test.ts`; `npm run lint`; `DATABASE_URL=... DIRECT_URL=... npm test`; `DATABASE_URL=... DIRECT_URL=... npm run test:coverage`; `DATABASE_URL=... DIRECT_URL=... AGENT_TOKEN_SIGNING_SECRET=... RESEND_API_KEY=... GOOGLE_TOKEN_ENCRYPTION_KEY=... npm run build`; root `.env`-backed `npx playwright test tests/e2e/smoke-project-task-calendar.spec.ts --grep "task lifecycle"` passed against the built app.

### 2026-05-02

- Type: Execution
- Summary: TASK-124 second PR #211 follow-up aligned task-description edit-mode mention behavior with comments while adding whole-mention fast delete to both surfaces.
- Evidence: Added reusable `removeMentionBeforeCursor` mention deletion logic for textareas; updated the rich-text editor so selected mentions create a real trailing space, caret movement can cross highlighted mention spans in both directions, and Backspace at a mention boundary removes the whole mention plus separator; wired comment input Backspace to the same fast-delete behavior; added regression coverage for mention selection spacing, whole-mention deletion, and Ctrl+Arrow navigation.

### 2026-05-02

- Type: Execution
- Summary: Added cross-platform task worktree automation and clarified the multi-agent task workflow.
- Evidence: Added `create-worktree.mjs` and `npm run worktree:create -- TASK-XXX <slug-or-branch>`; updated `agent.md` to require `1 issue = 1 task` and `1 task = 1 branch = 1 PR = 1 worktree`, with task worktrees created one directory above the root as `../nexus_dash_taskXXX`.

### 2026-05-02

- Type: Validation
- Summary: TASK-124 second follow-up passed focused mention/editor suites, full local validation, the new worktree script smoke, and task-modal Playwright smoke using the repo-compatible Node 20.19 runtime shim.
- Evidence: Passed: `npm test -- --run tests/lib/mention.test.ts`; `npm test -- --run tests/components/rich-text-editor.test.ts`; `npm run lint`; `npm run worktree:create -- TASK-124 comment-mentions` (reported the branch already checked out in the active PR worktree and the expected future `../nexus_dash_task124` path); `DATABASE_URL=... DIRECT_URL=... npm test`; `DATABASE_URL=... DIRECT_URL=... npm run test:coverage`; `DATABASE_URL=... DIRECT_URL=... AGENT_TOKEN_SIGNING_SECRET=... RESEND_API_KEY=... GOOGLE_TOKEN_ENCRYPTION_KEY=... npm run build`; root `.env`-backed `npx playwright test tests/e2e/smoke-project-task-calendar.spec.ts --grep "task lifecycle"`.

### 2026-05-02

- Type: Execution
- Summary: TASK-124 mention spacing follow-up fixed the remaining task-description edit-mode mismatch after Playwright confirmed the selected mention still rendered with a regular trailing space in the live editor.
- Evidence: Root cause was the rich-text editor using a normal space after a non-editable mention span, which contenteditable can render as an invisible/unhelpful end-of-block separator; the comment textarea did not have that DOM boundary problem. The editor now uses an editor-only non-breaking separator after mention spans, normalizes it back to a regular space during serialization, and keeps loaded mention separators visible when descriptions re-enter edit mode.

### 2026-05-02

- Type: Validation
- Summary: TASK-124 mention spacing follow-up passed focused editor/mention tests, lint, full local tests and coverage, production build, and browser smoke with a real task-description mention selection.
- Evidence: Passed with Node `20.19.0` shim: `npm test -- --run tests/components/rich-text-editor.test.ts`; `npm test -- --run tests/lib/mention.test.ts`; `npm run lint`; `DATABASE_URL=... DIRECT_URL=... npm test`; `DATABASE_URL=... DIRECT_URL=... npm run test:coverage`; `DATABASE_URL=... DIRECT_URL=... AGENT_TOKEN_SIGNING_SECRET=... RESEND_API_KEY=... GOOGLE_TOKEN_ENCRYPTION_KEY=... npm run build`; fresh-port root `.env`-backed `PORT=3012 npx playwright test tests/e2e/smoke-project-task-calendar.spec.ts --grep "task lifecycle"` verified mention selection creates a non-breaking separator and allows typing after it.

### 2026-05-03

- Type: Execution
- Summary: TASK-124 Return-key follow-up fixed task-description mention separators that ignored Enter after a selected mention.
- Evidence: Root cause was native `contenteditable` handling at the boundary between a non-editable mention span and the editor-only non-breaking separator; comments use a textarea and do not hit that DOM boundary. Added an explicit paragraph-break path for Enter at a mention separator, including the root-level inline case created by selecting a mention in an empty description.

### 2026-05-03

- Type: Validation
- Summary: TASK-124 Return-key follow-up passed focused mention/editor tests, lint, full local tests and coverage, production build, and browser smoke that presses Enter after selecting a task-description mention.
- Evidence: Passed with Node `20.19.0` shim: `npm test -- --run tests/components/rich-text-editor.test.ts`; `npm test -- --run tests/lib/mention.test.ts`; `npm run lint`; `DATABASE_URL=... DIRECT_URL=... npm test`; `DATABASE_URL=... DIRECT_URL=... npm run test:coverage`; `DATABASE_URL=... DIRECT_URL=... AGENT_TOKEN_SIGNING_SECRET=... RESEND_API_KEY=... GOOGLE_TOKEN_ENCRYPTION_KEY=... npm run build`; fresh-port root `.env`-backed `PORT=3013 npx playwright test tests/e2e/smoke-project-task-calendar.spec.ts --grep "task lifecycle"`.

### 2026-05-03

- Type: Execution
- Summary: TASK-124 separator-boundary follow-up aligned task-description ArrowLeft/Backspace behavior with plain comment text.
- Evidence: Root cause was `getMentionBeforeCaret` treating the caret after the editor-only mention separator as already being at the mention boundary, so the first ArrowLeft/Backspace skipped across the mention span. The rich-text editor now first moves/deletes back to the separator boundary, then crosses/removes the mention on the next action; the textarea mention helper follows the same two-step deletion behavior.

### 2026-05-03

- Type: Validation
- Summary: TASK-124 separator-boundary follow-up passed focused mention/editor tests, lint, full local tests and coverage, production build, and browser smoke.
- Evidence: Passed with Node `20.19.0` shim: `npm test -- --run tests/components/rich-text-editor.test.ts`; `npm test -- --run tests/lib/mention.test.ts`; `npm run lint`; `DATABASE_URL=... DIRECT_URL=... npm test`; `DATABASE_URL=... DIRECT_URL=... npm run test:coverage`; `DATABASE_URL=... DIRECT_URL=... AGENT_TOKEN_SIGNING_SECRET=... RESEND_API_KEY=... GOOGLE_TOKEN_ENCRYPTION_KEY=... npm run build`; fresh-port root `.env`-backed `PORT=3014 npx playwright test tests/e2e/smoke-project-task-calendar.spec.ts --grep "task lifecycle"`.

### 2026-05-03

- Type: Execution
- Summary: TASK-124 PR #211 Copilot review follow-up tightened mention identity resolution, notification metadata checks, and autocomplete layout behavior.
- Evidence: Preserved full `username#discriminator` mention insertion from autocomplete; made discriminator-less notification resolution skip ambiguous shared usernames; extracted mention-member resolution and notification dispatch helpers from comment creation; cached parsed mention results in rich-text highlighting; added an invitation metadata sentinel guard; stabilized mention member search owner timestamps; debounced autocomplete resize layout; documented the username-only extraction helper limitation.

### 2026-05-03

- Type: Validation
- Summary: TASK-124 Copilot review follow-up passed focused mention/comment validation and lint; broader local validation still needs the repo-compatible env/tooling baseline.
- Evidence: Passed: `npx vitest run tests/components/mention-autocomplete.test.ts tests/api/task-comments.route.test.ts tests/lib/mention.test.ts`; `npm run lint`; `npm run build` with local placeholder `DATABASE_URL`, `DIRECT_URL`, `AGENT_TOKEN_SIGNING_SECRET`, `RESEND_API_KEY`, and `GOOGLE_TOKEN_ENCRYPTION_KEY` values. An unqualified `npm test` is blocked locally by missing `DATABASE_URL` imports in existing Prisma-backed suites and the current jsdom `html-encoding-sniffer` / `@exodus/bytes` CommonJS-ESM worker issue.

### 2026-05-03

- Type: Execution
- Summary: TASK-124 mention regression follow-up fixed task-description tooltip dismissal, comment composer caret alignment, and post-edit description mention highlighting.
- Evidence: Rich-text description hover now clears the tooltip when pointer coordinates leave the actual mention span; the comment textarea highlight mirror can preserve full discriminated mention text so the visible text aligns with the transparent textarea caret; `RichTextContent` now enhances mounted content updates synchronously so a saved plain-text description with `@username#tag` is immediately highlighted.

### 2026-05-06

- Type: Investigation
- Summary: TASK-217 started from scratch in dedicated worktree `../nexus_dash_task217` on branch `fix/task-217-mention-notification-open`.
- Evidence: GitHub issue #217 reports mention notification `Open` links landing on 404 pages. The old `../nexus_dash_issue217` worktree and old `fix/issue-217-*` branches were intentionally left untouched. Initial investigation found task comment mention notifications storing `/projects/:projectId/tasks/:taskId`, while the app only has a dashboard route at `/projects/:projectId` and task APIs under `/api/projects/:projectId/tasks/:taskId`.

### 2026-05-06

- Type: Execution
- Summary: TASK-217 fixed mention notification navigation at the generated target and added stale-link compatibility.
- Evidence: Task comment mention notifications now target `/projects/:projectId?taskId=:taskId&commentId=:commentId`; the project dashboard passes `taskId` into the Kanban board and opens the matching task modal once board data is loaded; `/projects/:projectId/tasks/:taskId` now redirects to the dashboard task target for existing notifications that already stored the stale nested route.

### 2026-05-06

- Type: Validation
- Summary: TASK-217 passed focused regression tests, lint, full unit/API tests, coverage, build, migrations, and Playwright smoke validation.
- Evidence: Passed: `npx vitest run tests/api/task-comments.route.test.ts tests/app/project-task-redirect-page.test.ts`; `npm run lint`; placeholder-env `npm test` (93 files passed, 1 skipped; 719 passed, 1 skipped); placeholder-env `npm run test:coverage` (91.23% statements, 81.2% branches, 93.42% functions, 91.75% lines); placeholder-env `npm run build`; Compose Postgres `npm run db:local:up`; `npm run db:migrate` after using the documented local `postgres:postgres` connection; `NODE_ENV=test` `npm run test:e2e` (7 passed). A first plain `npm test` failed because the clean worktree had no `DATABASE_URL`; a first E2E retry without `NODE_ENV=test` failed because local password-reset smoke attempted real Resend delivery with a placeholder key.

### 2026-05-03

- Type: Validation
- Summary: TASK-124 mention regression follow-up passed focused mention/comment/rich-text validation, lint, and production build.
- Evidence: Passed: `npx vitest run tests/lib/mention.test.ts tests/api/task-comments.route.test.ts`; Node 20.19 shim `npm exec -- vitest run tests/components/rich-text-content.test.ts`; `npm run lint`; `npm run build` with local placeholder `DATABASE_URL`, `DIRECT_URL`, `AGENT_TOKEN_SIGNING_SECRET`, `RESEND_API_KEY`, and `GOOGLE_TOKEN_ENCRYPTION_KEY` values.

### 2026-05-03

- Type: Execution
- Summary: TASK-124 read-mode description follow-up fixed the still-reproducible vertical tooltip dismissal gap and added regression coverage for edited plain-text descriptions retaining highlighted discriminator mentions.
- Evidence: Root cause was the read-only rich-text mention hover relying on task-description React mouse transitions, while inline mention boxes could keep stale hover state when the pointer left vertically without a reliable mention-to-container transition. Rich mentions now render as tight inline-block targets, track the active mention element, and clear via a document-level pointermove guard when the pointer is no longer over that exact mention. Added coverage for the screenshot-shaped description text `test @dorian2#6425 dedede\nedit 1`, plus editor serialization coverage proving an existing `@dorian2#6425` mention keeps its raw discriminator while later edits add another mention.

### 2026-05-03

- Type: Investigation
- Summary: TASK-124 has required unusual back-and-forth because the PR grew from comment mention notifications into a cross-surface mention/editor overhaul with 27 commits and broad UI/API/test ownership.
- Evidence: PR #211 currently has 27 commits. The branch touches comment creation and notification resolution, member search, mention parsing, autocomplete layout, comment textarea highlighting, task-description rich-text rendering, a custom contenteditable editor, E2E smoke coverage, and task/worktree docs. The highest-churn area is `components/rich-text-editor.tsx`, where browser-native `contenteditable` behavior around non-editable mention spans, hidden discriminators, separators, Backspace/Arrow/Enter navigation, and serialization produced several follow-up-only edge cases that comments did not hit because comments use a plain textarea.

### 2026-05-03

- Type: Validation
- Summary: TASK-124 read-mode description follow-up passed focused mention/editor suites, lint, full tests, coverage, and production build.
- Evidence: Passed with Node `20.19.0` shim: `npm exec -- vitest run tests/components/rich-text-content.test.ts`; `npm exec -- vitest run tests/components/rich-text-editor.test.ts`; `npm exec -- vitest run tests/lib/mention.test.ts tests/api/task-comments.route.test.ts tests/components/rich-text-content.test.ts tests/components/rich-text-editor.test.ts`; `npm run lint`; `DATABASE_URL=... DIRECT_URL=... AGENT_TOKEN_SIGNING_SECRET=... RESEND_API_KEY=... GOOGLE_TOKEN_ENCRYPTION_KEY=... npm exec -- vitest run`; same env `npm exec -- vitest run --coverage`; same env `npm run build`.

### 2026-05-04

- Type: Execution
- Summary: TASK-124 comment composer caret follow-up removed the hidden-discriminator model mismatch from comment input.
- Evidence: Root cause was the plain textarea storing `@username#discriminator` while the overlay rendered only `@username`; the browser painted the native caret from the longer hidden value, so it appeared offset after visible text. Comment autocomplete now inserts display-only `@username` into the textarea, while selected-member metadata is submitted separately for unambiguous notification resolution.

### 2026-05-04

- Type: Validation
- Summary: TASK-124 comment composer caret follow-up passed focused mention/comment validation, lint, and production build.
- Evidence: Passed with Node `20.19.0` shim: `npx -p node@20.19.0 node node_modules/vitest/vitest.mjs run tests/components/mention-autocomplete.test.ts tests/api/task-comments.route.test.ts tests/components/rich-text-content.test.ts tests/components/rich-text-editor.test.ts tests/lib/mention.test.ts`; `npm run lint`; `DATABASE_URL=... DIRECT_URL=... VERCEL_ENV=preview RESEND_API_KEY=... GOOGLE_TOKEN_ENCRYPTION_KEY=... AGENT_TOKEN_SIGNING_SECRET=... npx -p node@20.19.0 node node_modules/next/dist/bin/next build`.

### 2026-05-04

- Type: Execution
- Summary: TASK-124 view-mode description follow-up made mention parsing resilient to invisible editor format characters.
- Evidence: Root cause was a visually contiguous task-description mention being saved with an invisible contenteditable format/caret character inside the mention token, so view-mode text-node parsing saw raw `@username#discriminator` text but did not match it as one mention. Shared mention parsing now tolerates zero-width format characters around `@`, username, `#`, and discriminator text, while editor serialization strips those characters before persisting.

### 2026-05-04

- Type: Validation
- Summary: TASK-124 view-mode description follow-up passed focused mention/rich-text validation, lint, and production build.
- Evidence: Passed with Node `20.19.0` shim: `npx -p node@20.19.0 node node_modules/vitest/vitest.mjs run tests/lib/mention.test.ts tests/components/rich-text-content.test.ts tests/components/rich-text-editor.test.ts tests/api/task-comments.route.test.ts tests/components/mention-autocomplete.test.ts`; `npm run lint`; `DATABASE_URL=... DIRECT_URL=... VERCEL_ENV=preview RESEND_API_KEY=... GOOGLE_TOKEN_ENCRYPTION_KEY=... AGENT_TOKEN_SIGNING_SECRET=... npx -p node@20.19.0 node node_modules/next/dist/bin/next build`.

### 2026-05-04

- Type: Investigation
- Summary: TASK-131 local validation baseline repair started in dedicated worktree `../nexus_dash_task131` on branch `feature/task-131-local-validation-baseline`.
- Evidence: Root checkout kept untouched despite unrelated TASK-124 local edits. `npm run worktree:create -- TASK-131 local-validation-baseline` created the task worktree from `origin/main`. Local shell reports Node `v20.17.0` and npm `10.8.2`; `npm ci` fails at Prisma preinstall because Prisma requires Node `20.19+`, `22.12+`, or `24+`. Docker is available (`28.4.0`, Compose `v2.39.4-desktop.1`), but `docker compose config` fails because `DATABASE_URL` and `DIRECT_URL` are required shell variables and the compose file does not provide a local Postgres service.

### 2026-05-04

- Type: Execution
- Summary: TASK-131 added a repo-owned local validation baseline with a pinned Node contract, Docker Compose Postgres, local validation scripts, and documentation.
- Evidence: Added `.node-version` (`20.19.0`), package `engines`, `db:local:*` scripts, `validate:local`, `scripts/local-validation.mjs`, a Compose `postgres:16-alpine` service, app-container DB defaults, Dockerfile Node pin, README updates, `.env.example` local DB hints, and `docs/runbooks/local-validation.md`. The supported Node contract is now `20.19+`, `22.13+`, or `24+` because the current dependency tree includes transitive packages that require `22.13+` on the Node 22 lane.

### 2026-05-04

- Type: Validation
- Summary: TASK-131 local validation repair passed install/generate/lint/test/coverage/build checks under a Node `20.19.0` shim; full DB migration and Playwright smoke remain blocked until Docker Desktop is running.
- Evidence: Passed: `docker compose config`; `npx -y -p node@20.19.0 -p npm@10 npm ci`; `npx -y -p node@20.19.0 -p npm@10 npx prisma generate`; placeholder-env `npm run lint`; placeholder-env `npm test` (92 files passed, 1 skipped; 718 passed, 1 skipped); placeholder-env `npm run test:coverage` (91.23% statements, 81.2% branches, 93.42% functions, 91.75% lines); placeholder-env `npm run build`. Expected blockers: plain `npm run validate:local` fails early on global Node `20.17.0`; Node-shimmed `node scripts/local-validation.mjs` reaches `Start local PostgreSQL` and fails because Docker Desktop Linux engine pipe `//./pipe/dockerDesktopLinuxEngine` is unavailable.

### 2026-05-08

- Type: Execution
- Summary: TASK-225 implemented project notification email digests and delayed invitation reminders from a dedicated worktree.
- Evidence: Created worktree `../nexus_dash_task225` on `feature/task-225-project-notification-email-digests` from `origin/main`. Added durable `ProjectNotificationEmail` and `ProjectNotificationEmailItem` tracking tables; added `project_notification_digest` email template support; added a service-layer dispatcher that scans verified users, groups unread/unresolved mention and assignment notifications by recipient/project after a 30-minute quiet window, collapses repetitive task activity, sends via `sendOutboundEmail`, and leaves notification read/resolution state unchanged. Added a 6-hour unresolved/unread project invitation reminder path using the existing project invitation email foundation. Added protected `GET /api/cron/notification-emails` plus `CRON_SECRET`/`NOTIFICATION_EMAIL_DISPATCH_SECRET` env handling.

### 2026-05-08

- Type: Validation
- Summary: TASK-225 local validation passed through focused tests, lint, full unit/API tests, coverage, and production build.
- Evidence: `npm ci`; `npx prisma generate`; `npm run db:local:up`; local PostgreSQL `npm run db:migrate` applied all 34 migrations including `20260508110000_task225_project_notification_email_digests`; focused tests passed with `npm test -- --run tests/lib/project-notification-email-service.test.ts tests/api/notification-email-dispatch.route.test.ts tests/lib/outbound-email-templates.test.ts tests/lib/env.server.test.ts` (4 files, 76 tests); `npm run lint` passed; local DB `NODE_ENV=test npm test` passed (107 files passed, 2 skipped; 795 passed, 2 skipped); local DB `NODE_ENV=test npm run test:coverage` passed (91.23% statements, 81.2% branches, 93.42% functions, 91.75% lines); production-guarded `npm run build` passed with local PostgreSQL, disabled outbound delivery mode, localhost trusted origins, local agent signing secret, and local NextAuth secret. A prior build attempt failed because the local shell set `NEXTAUTH_URL` without `NEXTAUTH_SECRET`; rerunning with both configured passed.

### 2026-05-08

- Type: Execution
- Summary: TASK-225 addressed Copilot PR #246 review comments before preview deployment.
- Evidence: Made failed and stale pending project notification email attempts retryable instead of permanently covering notifications; changed coverage lookup so only sent/skipped/fresh pending attempts suppress future dispatch; removed the fixed first-250 verified-user scan cap; and batched project invitation reminder lookups with one `findMany` call per recipient.

### 2026-05-08

- Type: Validation
- Summary: TASK-225 Copilot follow-up passed focused tests, lint, full unit/API tests, coverage, and production build.
- Evidence: Focused tests passed with `npm test -- --run tests/lib/project-notification-email-service.test.ts tests/api/notification-email-dispatch.route.test.ts tests/lib/outbound-email-templates.test.ts tests/lib/env.server.test.ts` (4 files, 77 tests); `npm run lint` passed; local DB `NODE_ENV=test npm test` passed (107 files passed, 2 skipped; 796 passed, 2 skipped); local DB `NODE_ENV=test npm run test:coverage` passed (91.23% statements, 81.2% branches, 93.42% functions, 91.75% lines); production-guarded `npm run build` passed with local PostgreSQL, disabled outbound delivery mode, localhost trusted origins, local agent signing secret, and local NextAuth secret. Standalone `npx tsc --noEmit` still reports pre-existing test typing issues unrelated to TASK-225, so the repo's established lint/test/coverage/build validation path remains the authoritative gate.

### 2026-05-08

- Type: Execution
- Summary: TASK-225 replaced Vercel Cron wiring with a GitHub Actions scheduler after preview deployment exposed the Vercel Hobby cron limit.
- Evidence: Explicit-ref preview workflow run `25583050495` checked out `feature/task-225-project-notification-email-digests`, generated Prisma, applied migrations, and built the app, then failed during `vercel deploy` with Vercel's Hobby-plan error for the `*/15` cron in `vercel.json`. Removed `vercel.json` and added `.github/workflows/notification-email-dispatch.yml`, which calls the protected dispatch endpoint every 15 minutes using repository variable `NOTIFICATION_EMAIL_DISPATCH_URL` plus repository secret `NOTIFICATION_EMAIL_DISPATCH_SECRET` or `CRON_SECRET`.

### 2026-05-08

- Type: Execution
- Summary: TASK-225 added Prisma generation to `postinstall` so direct Vercel preview deploys are self-sufficient.
- Evidence: Workflow preview deploys run `npx prisma generate` explicitly before `vercel build`, but direct `vercel deploy` remote builds only ran install/build and failed because `@prisma/client` had not been generated. Added `postinstall: prisma generate` to align direct Vercel preview deploys with the workflow build path.

### 2026-05-08

- Type: Execution
- Summary: TASK-225 updated the Docker image build order for the Prisma `postinstall` hook.
- Evidence: The container-image check showed `npm ci` running before `prisma/schema.prisma` was copied into `/app`, so the new `postinstall` hook could not find the Prisma schema. `Dockerfile` now copies `prisma/` and `prisma.config.ts` before `npm ci`, preserving the existing explicit `npx prisma generate` step after the full source copy.

### 2026-05-08

- Type: Validation
- Summary: TASK-225 PR checks and preview deployments passed after scheduler and Docker follow-ups.
- Evidence: PR #246 final head `793a0ea` passed Check Branch Name, Quality Core, E2E Smoke, and Container Image. Explicit-ref workflow preview run `25583379928` checked out `feature/task-225-project-notification-email-digests` and deployed `https://nexus-dash-55krfi0nt-dorian-agaesses-projects.vercel.app`. A separate live-email smoke preview was deployed from the same branch with real Resend delivery mode at `https://nexus-dash-lpkmzden2-dorian-agaesses-projects.vercel.app`.

### 2026-05-08

- Type: Validation
- Summary: TASK-225 real preview email smoke sent a project digest to `dorian.agaesse@gmail.com`.
- Evidence: Agent API smoke against the live-email preview passed through Vercel protection using `vercel curl`, created a persistent TASK-225 smoke task, assigned it to the configured Dorian user, and added a mention comment. After the 30-minute quiet window elapsed, `GET /api/cron/notification-emails` returned `ok: true` with `usersScanned: 1`, `digestsAttempted: 1`, `digestsSent: 1`, `digestsSkipped: 0`, `digestsFailed: 0`, `invitationRemindersAttempted: 0`, and `errors: 0`. Invitation reminder behavior remains covered by local automated tests; no live 6-hour reminder was forced.

### 2026-05-04

- Type: Validation
- Summary: TASK-131 full local validation baseline passed after Node was upgraded to `v24.15.0` and Docker Desktop was running.
- Evidence: `npm run validate:local` passed end to end: Docker Compose Postgres started and became healthy; `npm ci` installed dependencies; Prisma Client generated; `npm run db:migrate` applied or confirmed 31 migrations; `npm run lint` passed; `npm test` passed (92 files passed, 1 skipped; 718 passed, 1 skipped); `npm run test:coverage` passed with 91.23% statements, 81.2% branches, 93.42% functions, 91.75% lines; `npm run build` passed; Playwright Chromium install completed; `npm run test:e2e` passed all 7 Playwright tests.

### 2026-05-04

- Type: Validation
- Summary: TASK-131 Docker Compose app runtime path passed against the local Compose database.
- Evidence: `APP_PORT=3131 docker compose up --build -d app` built the Node `20.19.0` app image, started app + Postgres containers, and `Invoke-WebRequest` checks returned HTTP 200 from `http://127.0.0.1:3131/api/health/live` and `http://127.0.0.1:3131/api/health/ready` with the database check reporting `ok`.

### 2026-05-04

- Type: Validation
- Summary: TASK-131 full local validation baseline passed again after rebasing onto current `origin/main`.
- Evidence: Rebased over `e7f513c` (`fix: show user avatars in project invitation search results`). `npm run validate:local` passed end to end again with Docker Compose Postgres healthy, no pending migrations, lint green, `npm test` green (92 files passed, 1 skipped; 718 passed, 1 skipped), coverage green (91.23% statements, 81.2% branches, 93.42% functions, 91.75% lines), production build green, and all 7 Playwright E2E tests passing.

### 2026-05-04

- Type: Execution
- Summary: TASK-131 addressed Copilot PR #235 review comments on Compose health checks, DB reset scope, and Playwright dependency installation.
- Evidence: Changed the Postgres healthcheck to use container `POSTGRES_USER`/`POSTGRES_DB`; changed `db:local:down` to stop only Postgres; added `scripts/local-db-reset.mjs` so `db:local:reset` removes only the Postgres container/volume and starts a fresh healthy DB; made the validation script install Playwright browser dependencies with `--with-deps` on Linux.

### 2026-05-04

- Type: Validation
- Summary: TASK-131 Copilot follow-up passed DB reset and full local validation from a fresh database volume.
- Evidence: `node scripts/local-db-reset.mjs` removed only `nexus_dash_task131_postgres_data` and started a fresh healthy Postgres service. `npm run validate:local` then passed end to end, including reapplying all 31 migrations, lint, `npm test` (92 files passed, 1 skipped; 718 passed, 1 skipped), coverage (91.23% statements, 81.2% branches, 93.42% functions, 91.75% lines), production build, and all 7 Playwright E2E tests.

### 2026-05-06

- Type: Execution
- Summary: TASK-214 fixed task creation focus-border inconsistency from a fresh worktree and branch.
- Evidence: Created fresh worktree `../nexus_dash_issue214_codex` on `fix/issue-214-task-creation-focus-border` from `origin/main`, leaving the prior TASK-214 worktree/branch untouched. Root cause was the task creation form mixing native input focus paint, border-only rich text focus, ring-based custom selects, and mostly unstyled picker/search inputs inside overflow-constrained modal content. The title field now uses an internal wrapper border instead of native external focus paint, and the task creation fields share the scoped `task-create-focus-*` border treatment so focused borders stay inside the field box in light and dark themes.

### 2026-05-06

- Type: Validation
- Summary: TASK-214 passed local lint, unit/API tests, coverage, production build, and Playwright smoke validation.
- Evidence: Node `v24.15.0`; `npm ci`; `npx prisma generate`; `npm run db:local:up`; `DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/nexusdash?schema=public DIRECT_URL=... npm run db:migrate`; `npm run lint`; same DB env `npm test` (92 files passed, 1 skipped; 718 passed, 1 skipped); same DB env `npm run test:coverage` (91.23% statements, 81.2% branches, 93.42% functions, 91.75% lines); preview-style build env (`VERCEL_ENV=preview`, local `AGENT_TOKEN_SIGNING_SECRET`, `TRUSTED_ORIGINS`, `NEXTAUTH_URL`, `NEXTAUTH_SECRET`) `npm run build`; same env `npm run test:e2e` passed all 7 Playwright tests.

### 2026-05-06

- Type: Execution
- Summary: TASK-214 follow-up generalized the focus-border treatment across task edit and context-card create/edit authoring surfaces.
- Evidence: Replaced the task-create-only CSS hooks with shared opt-in `form-focus-border-*` hooks and reused them for task edit title, labels, description, deadline, epic, assignee, blocked follow-up entry, related-task search, and attachment-link entry. Context-card create/edit title, rich content, and attachment-link entry now use the same border-focused treatment.

### 2026-05-06

- Type: Validation
- Summary: TASK-214 follow-up passed lint, unit/API tests, coverage, production build, and Playwright smoke validation.
- Evidence: `npm run lint`; local DB env `npm test` (92 files passed, 1 skipped; 718 passed, 1 skipped); local DB env `npm run test:coverage` (91.23% statements, 81.2% branches, 93.42% functions, 91.75% lines); preview-style env `npm run build`; preview-style env `npm run test:e2e` passed all 7 Playwright tests.

### 2026-05-06

- Type: Validation
- Summary: TASK-214 branch merged current `origin/main` without force-pushing and passed the full local validation suite again.
- Evidence: Merged over `b60c983` (`TASK-217 Fix mention notification open route (#238)`) because branch rules disallow force-push. Passed `npm run lint`; local DB env `npm test` (93 files passed, 1 skipped; 719 passed, 1 skipped); local DB env `npm run test:coverage` (91.23% statements, 81.2% branches, 93.42% functions, 91.75% lines); preview-style env `npm run build`; preview-style env `npm run test:e2e` passed all 7 Playwright tests.

### 2026-05-06

- Type: Execution
- Summary: TASK-214 edit task modal follow-up restored full-width title input alignment.
- Evidence: Root cause was edit mode rendering the title input in the horizontal modal header beside the close/action area, while Labels renders in the full-width modal body. Edit mode now uses a stacked full-width header layout with the close action positioned independently, so the title input receives the same content width as Labels.

### 2026-05-06

- Type: Validation
- Summary: TASK-214 edit title alignment follow-up passed lint, unit/API tests, coverage, and production build; task lifecycle E2E passed, while the unrelated roadmap drag smoke timed out locally.
- Evidence: `npm run lint`; local DB env `npm test` (93 files passed, 1 skipped; 719 passed, 1 skipped); local DB env `npm run test:coverage` (91.23% statements, 81.2% branches, 93.42% functions, 91.75% lines); preview-style env `npm run build`; preview-style env `npm run test:e2e` passed 6 of 7 tests including `task lifecycle and attachment interaction flow`, then failed in `roadmap event-first milestone flow` waiting for `/roadmap/events/move` after Playwright dropped the roadmap card outside the drop area. Targeted rerun of that roadmap smoke reproduced the same drag/drop timeout; no task modal regression was observed.

### 2026-05-07

- Type: Execution
- Summary: TASK-127 audited current app/API parity and implemented the missing session-user API routes for shipped app workflows that were still server-action-only.
- Evidence: Added `tasks/task-127-api-capability-audit.md` with the parity matrix. Implemented `GET`/`POST /api/projects`; `GET`/`PATCH /api/account/profile`; `POST /api/account/profile/avatar`; `PATCH /api/account/password`; `GET`/`PATCH`/`DELETE /api/account/settings/google-calendar`; `GET`/`PATCH /api/account/notifications`; `POST /api/account/notifications/mark-all-read`; `GET /api/account/invitations`; and `POST /api/account/invitations/:invitationId/respond`. The new account/notification/invitation/settings routes intentionally remain session-user APIs and do not expand the project-scoped agent v1 OpenAPI contract.

### 2026-05-07

- Type: Validation
- Summary: TASK-127 passed focused API tests, lint, full unit/API tests, coverage, production build, and Playwright E2E against the local PostgreSQL baseline.
- Evidence: Focused route tests passed: `npm test -- --run tests/api/projects.route.test.ts tests/api/account-profile.route.test.ts tests/api/account-settings.route.test.ts tests/api/account-notifications.route.test.ts` (23 passed initially; 26 passed after Copilot review fixes). `npm run lint` passed before and after review fixes. With `DATABASE_URL`/`DIRECT_URL=postgresql://postgres:postgres@127.0.0.1:5432/nexusdash?schema=public`, `npm test` passed (97 files passed, 1 skipped; 742 passed, 1 skipped) and `npm run test:coverage` passed (91.23% statements, 81.2% branches, 93.42% functions, 91.75% lines). `npm run build` passed after `npx prisma generate` and local runtime guard env, then passed again after Copilot review fixes. `npm run test:e2e` passed all 8 Playwright tests, including the new `tests/e2e/api-projects.spec.ts` API-backed project create/list parity flow. PR #241 was opened, Copilot's actionable review threads were resolved, and GitHub branch-name/Quality Gates checks were green on the implementation head.

### 2026-05-07

- Type: Execution
- Summary: TASK-127 follow-up fixed notification gaps found during real agent smoke review: agent mentions of the credential owner now notify, and task assignment now emits in-app notifications.
- Evidence: Updated `lib/services/project-task-comment-service.ts` so agent-authored mentions are not treated as human self-mentions; added `task_assignment` notification support in `lib/services/notification-service.ts`; wired create/update assignment notifications and reassignment resolution in `lib/services/project-task-service.ts`; kept the credential owner visible to agent callers in `searchProjectMembersForMention`; added RLS policy migration `prisma/migrations/20260507120000_task_assignment_notification_rls/migration.sql`; added regression coverage in `tests/api/task-comments.route.test.ts`, `tests/api/task-update.route.test.ts`, and `tests/lib/project-collaboration-service.test.ts`. Roadmap remains session-user API because its handlers use `requireAuthenticatedApiUser` and the agent v1 scope model has no roadmap scopes.

### 2026-05-07

- Type: Validation
- Summary: TASK-127 notification follow-up passed focused regression tests, lint, full unit/API tests, build, and local Playwright smoke coverage.
- Evidence: `npm test -- tests/api/task-comments.route.test.ts tests/api/task-update.route.test.ts tests/lib/notification-service.test.ts` passed (41 tests); `npm test -- tests/lib/project-collaboration-service.test.ts tests/api/project-members-search.route.test.ts` passed (10 tests); `npm run lint` passed; local DB env with `NODE_ENV=test` `npm test` passed (97 files passed, 1 skipped; 748 passed, 1 skipped); local PostgreSQL env `npm run build` passed. Local Playwright with migrated DB passed 7 of 8 specs in the first `npm run test:e2e`; the only failure was password-reset email delivery because `NODE_ENV=production` without `VERCEL_ENV=preview` attempted Resend with a placeholder key. Rerunning `npx playwright test tests/e2e/password-recovery.spec.ts` with `VERCEL_ENV=preview` passed both password recovery specs.

### 2026-05-26

- Type: Planning
- Summary: Refreshed backlog state after TASK-269 and TASK-266 were merged, and captured a new deferred performance investigation for app-wide slowness.
- Evidence: Moved TASK-269 to Completed after PR #292 and TASK-266 to Completed after PR #293. Added TASK-275 as a deferred measurement-first performance investigation/report for slow creation, update, and refresh flows, including backend latency, database/query timing, route refresh behavior, hydration/bundle cost, cache invalidation, optimistic UI opportunities, and ranked implementation recommendations. Promoted TASK-270, TASK-118, and TASK-129 from Deferred into the execution queue after TASK-274 and TASK-133.

### 2026-05-31

- Type: Execution
- Summary: TASK-276 implemented the first performance remediation batch for project dashboard mutation flows.
- Evidence: Task creation now returns a board-ready task payload; task create, task update/save, quick assignee/epic updates, comment create, context-card create/update/delete, archive/delete, and kanban movement paths update local state without normal success-path dashboard refreshes. Optimistic task/comment/context-card state now reconciles or rolls back locally, task creation preserves an opened optimistic task when the canonical server payload arrives, kanban reorder skips unchanged rows server-side, and targeted mutation/list routes emit production-safe `Server-Timing` headers.

### 2026-05-31

- Type: Validation
- Summary: TASK-276 local validation passed after the performance remediation batch.
- Evidence: `npm run lint` passed. Local PostgreSQL env `npm test` passed (113 files passed, 2 skipped; 849 passed, 2 skipped). Local PostgreSQL env `npm run test:coverage` passed with 91.32% statements, 81.33% branches, 92.2% functions, and 91.83% lines. Local-safe production build env `npm run build` passed. Patched build Playwright smoke `npx playwright test tests/e2e/smoke-project-task-calendar.spec.ts` passed all 5 critical UI smoke flows on `PORT=3101`.

### 2026-05-31

- Type: Validation
- Summary: TASK-276 branch-ref preview deployment and deployed API smoke passed.
- Evidence: Workflow run `26718308463` deployed preview `https://nexus-dash-7amtvjh4y-dorian-agaesses-projects.vercel.app` from `feature/task-276-performance-remediation` at `5bee1f0`. Agent API smoke passed health, OpenAPI, token exchange, project read, member search, epic create/update/cleanup, task create/list/update/comment/list/cleanup, and context-card create/list/update/cleanup. Preview timing probe showed the app-owned timing header: task create `x-nexusdash-server-timing=task-create;dur=1896.6`, task update `task-update;dur=1774.5`, comment create `task-comment-create;dur=1156.7`, tasks list `tasks-list;dur=1354.3`, reorder no-op `task-reorder;dur=706.1`, context create `context-create;dur=939.5`, context update `context-update;dur=847.1`, and context list `context-list;dur=637.2`. The standard `Server-Timing` header was not exposed by the Vercel response path, so the app-owned header is retained for preview/prod evidence. Preview Playwright browser smoke was attempted but redirected to sign-in because local session seeding did not target the deployed runtime database; it was not counted as a valid pass.

### 2026-06-01

- Type: Execution
- Summary: TASK-308 started from fresh `origin/main` on `feature/task-308-smart-live-refresh` and implemented source-aware live project refresh semantics.
- Evidence: Added a project activity acknowledgement event and mutation response version header, wired high-frequency task/comment/context-card mutation surfaces to acknowledge local writes, and updated `ProjectLiveRefresh` so deferred remote updates auto-apply as soon as edit locks clear while the manual prompt remains available during active editing.

### 2026-06-01

- Type: Validation
- Summary: TASK-308 local validation passed after live-refresh implementation.
- Evidence: `npm test -- --run tests/components/project-live-refresh.test.tsx` passed 5 tests covering idle auto-refresh, locked prompt behavior, local acknowledgement suppression, in-flight local mutation suppression, and automatic pending refresh after lock release. `npm run lint` passed. Local PostgreSQL env `npm test` passed (113 files passed, 2 skipped; 852 passed, 2 skipped). Local PostgreSQL env `npm run test:coverage` passed with 91.32% statements, 81.33% branches, 92.2% functions, and 91.83% lines. Preview-style env `npm run build` passed. Fresh-port local Playwright `npm run test:e2e` on `PORT=3120` passed all 8 E2E tests after the smoke test waited for canonical task creation before server-backed quick edits.

### 2026-06-01

- Type: Validation
- Summary: TASK-308 PR checks and branch-ref preview deployment passed.
- Evidence: PR #315 opened from `feature/task-308-smart-live-refresh` at `9d150a9`. GitHub checks passed: branch-name, Quality Core, E2E Smoke, and Container Image. Preview workflow run `26727186276` used `git_ref=feature/task-308-smart-live-refresh`; logs show checkout fetched and checked out `refs/remotes/origin/feature/task-308-smart-live-refresh`. Preview artifact URL: `https://nexus-dash-q4cso7uob-dorian-agaesses-projects.vercel.app`.

### 2026-06-02

- Type: Execution
- Summary: TASK-308 follow-up tightened remote-collaborator latency after preview feedback.
- Evidence: Replaced the fixed 5-second project activity poll with adaptive activity checks: active visible dashboards now use a 2-second default cadence, focus/visibility changes request an immediate check, and hidden tabs back off to reduce background traffic. Updated TASK-263 wording so live invitation visibility remains tracked as notification freshness rather than dashboard refresh.

### 2026-06-02

- Type: Validation
- Summary: TASK-308 focused live-refresh controller tests passed after adaptive polling changes.
- Evidence: `npm test -- --run tests/components/project-live-refresh.test.tsx` passed 7 tests covering idle auto-refresh, default active polling cadence, focus-triggered activity checks, locked prompt behavior, local acknowledgement suppression, in-flight local mutation suppression, and automatic pending refresh after lock release.

### 2026-06-02

- Type: Validation
- Summary: TASK-308 adaptive polling follow-up passed the local quality baseline.
- Evidence: `npm run lint` passed. Local PostgreSQL env `npm test` passed (113 files passed, 2 skipped; 854 passed, 2 skipped). Local PostgreSQL env `npm run test:coverage` passed with 91.32% statements, 81.33% branches, 92.2% functions, and 91.83% lines. Preview-style env `npm run build` passed after supplying the local-safe Google token encryption placeholder required by the current `.env` OAuth group. Local-safe preview env `npm run test:e2e` with `VERCEL_ENV=preview` passed all 8 Playwright specs; an earlier run without `VERCEL_ENV=preview` failed the password-reset smoke because the placeholder Resend key was treated as live delivery.

### 2026-06-03

- Type: Execution
- Summary: TASK-309 started after TASK-308 / PR #315 merged and chose SSE as the first durable realtime transport.
- Evidence: PR #315 merged as `7ac91ad`. Created `feature/task-309-realtime-event-stream`, added TASK-309 to the execution queue, rewrote `tasks/current.md`, and recorded the architecture decision to prefer authenticated server-sent events for project activity while keeping adaptive polling for unsupported browsers, stream failures, and agent/API clients.

### 2026-06-03

- Type: Execution
- Summary: TASK-309 implemented the project activity SSE foundation.
- Evidence: Added `/api/projects/:projectId/activity/stream` with `text/event-stream` project-activity events carrying the existing `{ projectId, version, serverTime }` contract, heartbeat support, and bounded Vercel function duration. Updated `ProjectLiveRefresh` to prefer `EventSource`, retain local mutation acknowledgement/edit-lock behavior, and fall back to adaptive polling when the stream cannot open.

### 2026-06-03

- Type: Validation
- Summary: TASK-309 focused realtime stream tests passed.
- Evidence: `npm test -- --run tests/components/project-live-refresh.test.tsx tests/api/project-activity-stream.route.test.ts` passed 2 files / 11 tests covering stream selection, stream fallback, existing polling behavior, and SSE route formatting/authorization failure handling.

### 2026-06-03

- Type: Validation
- Summary: TASK-309 local validation baseline passed.
- Evidence: `npm run lint` passed. Local PostgreSQL env `npm test` passed (114 files passed, 2 skipped; 858 passed, 2 skipped). Local PostgreSQL env `npm run test:coverage` passed with 91.32% statements, 81.33% branches, 92.2% functions, and 91.83% lines. Preview-style env `npm run build` passed and included `/api/projects/[projectId]/activity/stream` in the route manifest. Local-safe preview env `npm run test:e2e` with `VERCEL_ENV=preview` passed all 8 Playwright specs.

### 2026-06-03

- Type: Validation
- Summary: TASK-309 Copilot review fix passed focused and broad local validation.
- Evidence: Copilot identified that `sleepWithAbort` removed no abort listener after normal timeout resolution. Fixed the listener cleanup and added `tests/lib/server-sent-events.test.ts`. Focused `npm test -- --run tests/lib/server-sent-events.test.ts tests/components/project-live-refresh.test.tsx tests/api/project-activity-stream.route.test.ts` passed 3 files / 14 tests. `npm run lint` passed. Local PostgreSQL env `npm test` passed (115 files passed, 2 skipped; 861 passed, 2 skipped).

### 2026-06-04

- Type: Investigation
- Summary: TASK-310 started after TASK-309 / PR #316 was merged unexpectedly, with TASK-309 marked complete and a new full-stack performance investigation opened on `docs/task-310-performance-investigation`.
- Evidence: Updated `tasks/backlog.md` and `tasks/current.md` so TASK-310 owns the report deliverable, covers browser interaction, React/route refresh behavior, API/service timing, database/runtime behavior, Vercel/serverless constraints, and realtime propagation, and explicitly requires a follow-up implementation task after the report PR is merged.

### 2026-06-04

- Type: Investigation
- Summary: TASK-310 reproduced the remaining collaboration latency as an observer-side reconciliation problem rather than a local mutation problem.
- Evidence: Local Docker Postgres was healthy and had no pending migrations. `npm run build` passed with preview-safe local env. A local `next start` server on `127.0.0.1:3150` showed seeded API reads in tens of milliseconds (`tasks-list;dur=25.4`, `context-list;dur=7.7`) and actor UI task creation visible in 140 ms (`task-create;dur=86.4`). A remote/API task create while an observer dashboard was open took 72 ms wall-clock (`task-create;dur=63.0`), but the observer saw the task after 4513 ms, isolating the remaining delay to realtime propagation plus full dashboard refresh. An instrumented EventSource probe showed a post-mutation activity event arriving about 836 ms after the mutation marker, consistent with the current 1000 ms stream-side DB poll.

### 2026-06-04

- Type: Planning
- Summary: TASK-310 report PR #317 merged and TASK-311 started as the follow-up implementation task.
- Evidence: PR #317 merged as `d8f2626` after Quality Core, E2E Smoke, Container Image, and branch-name checks passed; Copilot's two stale-status wording comments were addressed in `e3d92e0` and the review threads were resolved. Created `feature/task-311-product-latency-remediation`, moved TASK-310 and the stale TASK-308 queue entry to Completed, and drafted `tasks/current.md` around typed project activity events, targeted dashboard reconciliation, timing marks, and the TASK-310 observer-latency target.

### 2026-06-04

- Type: Execution
- Summary: TASK-311 implemented typed project activity events and targeted dashboard reconciliation.
- Evidence: Added `ProjectActivityEvent` with RLS policies, event recording helpers, and typed stream payloads. Task create/update/delete/reorder, task comment create, and context card create/update/delete now record typed project activity events. `ProjectLiveRefresh` dispatches typed remote events before falling back to full route refresh. The kanban board applies safe task/comment/reorder patches locally, and the project context panel applies safe context-card create/update/delete patches locally.

### 2026-06-04

- Type: Validation
- Summary: TASK-311 local validation and observer-latency probe passed.
- Evidence: `npm run lint` passed. Focused `npm test -- tests/api/project-activity-stream.route.test.ts tests/components/project-live-refresh.test.tsx tests/lib/project-activity-service.test.ts` passed 3 files / 16 tests. Local PostgreSQL env `npm test` passed 115 files with 864 tests passed and 2 skipped. Local-safe production env `npm run build` passed. Local-safe `npm run test:e2e` passed all 8 Playwright specs with `OUTBOUND_EMAIL_DELIVERY_MODE=disabled`; a previous run without that local email mode failed only because the placeholder Resend key produced a provider 401 during the password-reset smoke. A local production-mode two-user probe measured task create API 119 ms, observer visibility 825 ms after API completion and 944 ms after mutation start; observer marks showed `received` then `patched` 3 ms apart with no console errors.

### 2026-06-04

- Type: Execution
- Summary: TASK-311 hardened typed event recording for deployed runtime behavior.
- Evidence: Preview browser smoke initially showed observer updates falling back to route refresh with no `nexusdash:project-activity-remote` events. Added `app.record_project_activity_event(...)` as a SECURITY DEFINER database function so typed event writes and the project activity marker update happen atomically inside the database, then corrected the function return casts for varchar columns. Direct local function call returned a typed event row, and the local production-mode two-user probe passed again with task create API 54 ms, observer visibility 849 ms after API completion and 904 ms after mutation start, plus a typed `task/created` remote event and `received` -> `patched` marks.

### 2026-06-04

- Type: Execution
- Summary: TASK-311 addressed Copilot review feedback on stream cursor safety and fallback activity durability.
- Evidence: Replaced timestamp-only event stream progress with a composite `version`/`createdAt`/`id` cursor, added a monotonic database event function replacement that advances per-project event versions under row lock, consolidated activity domain/action union types, and made event response fallback touch the durable project marker before falling back to an unpersisted timestamp. Validation passed with `npm run lint`, local PostgreSQL env `npm test` (116 files passed, 2 skipped; 866 tests passed, 2 skipped), `npm run test:coverage`, and local-safe `npm run test:e2e` (8/8 specs). Local production probe on `127.0.0.1:3154` measured task create API 66 ms, observer visibility 1345 ms after API completion and 1411 ms after mutation start with a typed `task/created` event and `received` -> `patched` marks.

### 2026-06-04

- Type: Debugging
- Summary: TASK-311 preview validation isolated the deployed fallback path to split database role access for typed activity events.
- Evidence: Branch preview run `26921567621` deployed from `git_ref=feature/task-311-product-latency-remediation` and applied `20260604020500_task311_monotonic_activity_events`, but browser validation on `https://nexus-dash-e5c4j5r6o-dorian-agaesses-projects.vercel.app` still measured task create API 2608 ms, observer visibility 2912 ms after API completion, `received` -> `fallback-refresh-start`, and no typed remote events. Added `20260604023000_task311_project_activity_event_runtime_grants` to grant `SELECT, INSERT` on `ProjectActivityEvent` to the runtime role while preserving RLS as the authorization boundary.

### 2026-06-04

- Type: Execution
- Summary: TASK-311 changed typed event persistence to the Prisma/RLS service path for runtime consistency.
- Evidence: After runtime grants, preview still fell back without typed events, indicating the custom SECURITY DEFINER function path was not the right primary runtime contract. Updated `recordProjectActivityEvent` to touch the project activity marker and create `ProjectActivityEvent` through Prisma inside the existing actor RLS transaction, leaving the database function only as a fallback when the delegate is unavailable. Focused activity stream/service/response tests passed and `npm run lint` passed.

### 2026-06-04

- Type: Validation
- Summary: TASK-311 final branch preview validated typed observer reconciliation on Vercel.
- Evidence: Preview workflow run `26922436935` used `git_ref=feature/task-311-product-latency-remediation`, logs showed checkout of `refs/remotes/origin/feature/task-311-product-latency-remediation`, and deployed `https://nexus-dash-gztb6x1zo-dorian-agaesses-projects.vercel.app`. Browser probe created two preview accounts, created a project, invited/accepted the observer, opened the observer dashboard, and created a task as the actor. The task create API took 2691 ms, but observer visibility was 98 ms after API completion and 2789 ms after mutation start with a typed `task/created` event and `received` -> `patched` marks. This confirms the deployed 4-5s cross-user delay was the fallback refresh path; the remaining latency is now in the mutation/API path.

### 2026-06-08

- Type: Execution
- Summary: TASK-098 delivered a first-class Meeting Notes manager for project dashboards.
- Evidence: Created worktree `nexus_dash_task98` on `feature/task-98-meeting-notes-manager` and opened PR #331. Added `ProjectMeetingNote` and `ProjectMeetingNoteAction` persistence with project-scoped RLS, service-layer CRUD/search, session-user API routes, a dashboard Meeting Notes panel with search/list/detail/editor states, participant/input/output/decision/action fields, project summary counts, activity typing, docs, changelog, and tests. Bumped the product version to `0.19.0`.

### 2026-06-08

- Type: Validation
- Summary: TASK-098 passed local validation, CI, Copilot review handling, and branch-ref preview validation.
- Evidence: Local validation passed with `npm run lint`, local PostgreSQL `npm test` (122 passed, 2 skipped; 905 passed, 2 skipped), `npm run test:coverage` (91.37% statements, 81.33% branches, 92.2% functions, 91.88% lines), preview-env `npm run build`, and local `npm run test:e2e` (9/9). Copilot reviewed PR #331 and generated three actionable comments; commit `5547655` acknowledged meeting-note remote events before reload, switched meeting-note mutations to `fetchProjectActivityMutation`, and renamed the dashboard stat to `Meeting notes`, making the review threads outdated. GitHub checks passed on `5547655731e5e371cc4edcbe79670644d1075e6d` (branch name, Quality Core, E2E Smoke, Container Image). Preview workflow run `27170848710` was dispatched with `git_ref=feature/task-98-meeting-notes-manager`, logs showed checkout of `refs/remotes/origin/feature/task-98-meeting-notes-manager` and `git log -1 --format=%H` = `5547655731e5e371cc4edcbe79670644d1075e6d`, and deployed `https://nexus-dash-3bk1wylcj-dorian-agaesses-projects.vercel.app`. Preview Playwright passed with `PLAYWRIGHT_BASE_URL=https://nexus-dash-3bk1wylcj-dorian-agaesses-projects.vercel.app npx playwright test tests/e2e/smoke-project-task-calendar.spec.ts` (6/6), including the meeting-notes preparation, output, follow-up action, and search flow.

### 2026-06-09

- Type: Execution
- Summary: TASK-098 feedback pass reshaped Meeting Notes around preparation first, note-taking later.
- Evidence: Added meeting-note `labelsJson` and `status` via migration `20260609100000_task098_meeting_note_feedback`, reusing the task label normalization/color model. Replaced inline editing with modal flows: a Prepare meeting modal captures title, shared date picker value, participant chips, labels, and inputs; opening a note later captures outputs, todos, and state. Done notes are shown only in the Archived list, no note is selected by default, clicking the selected note closes it, and the Decisions UI was removed. Added a reusable `TokenInput` for participant/label chips and updated the shared calendar icon to use theme-aware coloring.

### 2026-06-09

- Type: Validation
- Summary: TASK-098 feedback pass passed local validation.
- Evidence: Applied the new migration to local PostgreSQL with `npx prisma migrate deploy`. `npm run lint` passed. Focused meeting-note/API/calendar tests passed (3 files / 16 tests). Full local PostgreSQL `npm test` passed (122 files passed, 2 skipped; 905 passed, 2 skipped). `npm run test:coverage` passed with 91.37% statements, 81.33% branches, 92.2% functions, and 91.88% lines. Preview-style `npm run build` passed. Targeted meeting-note Playwright passed. Full local Playwright `npm run test:e2e` passed 9/9 after setting local production-mode `NEXTAUTH_URL`, `NEXTAUTH_SECRET`, and `TRUSTED_ORIGINS`; an earlier full e2e run without those trusted-origin values failed only in the password-recovery smoke while the meeting-note smoke passed.

### 2026-06-09

- Type: Validation
- Summary: TASK-098 feedback pass passed branch-ref preview deployment and preview Playwright.
- Evidence: Pushed feedback commit `c7ac74164f41077d97ce244b1c76cebeb2b8a97f` to `feature/task-98-meeting-notes-manager`. Preview workflow run `27204436282` was dispatched with `git_ref=feature/task-98-meeting-notes-manager`, logs showed checkout of `refs/remotes/origin/feature/task-98-meeting-notes-manager` and `git log -1 --format=%H` = `c7ac74164f41077d97ce244b1c76cebeb2b8a97f`, and deployed `https://nexus-dash-4ansd69jm-dorian-agaesses-projects.vercel.app`. Preview Playwright passed with `PLAYWRIGHT_BASE_URL=https://nexus-dash-4ansd69jm-dorian-agaesses-projects.vercel.app npx playwright test tests/e2e/smoke-project-task-calendar.spec.ts` (6/6), including the modal meeting preparation, output/todo capture, archive, and search flow.

### 2026-06-10

- Type: Execution
- Summary: TASK-098 incorporated follow-up UX corrections for state selection, label filtering, and overdue todos.
- Evidence: Replaced the native meeting State select with an app-styled popover listbox, added explicit meeting-label filter chips, and added seven-day overdue todo highlighting at the Meeting Notes section and note-card level. Added TASK-314 for durable overdue reminder notifications/email and TASK-316 for a project-side panel aggregating open meeting todos.

### 2026-06-10

- Type: Validation
- Summary: TASK-098 follow-up UX corrections passed local validation.
- Evidence: `npm run lint` passed. Focused meeting-note/API/calendar tests passed (3 files / 16 tests). Full local PostgreSQL `npm test` passed (122 files passed, 2 skipped; 905 passed, 2 skipped). `npm run test:coverage` passed with 91.37% statements, 81.33% branches, 92.2% functions, and 91.88% lines. Targeted meeting-note Playwright passed after scoping the overdue assertion to the Meeting Notes header. Full local Playwright `npm run test:e2e` passed 9/9 with local production-mode `NEXTAUTH_URL`, `NEXTAUTH_SECRET`, and `TRUSTED_ORIGINS`.

### 2026-06-10

- Type: Validation
- Summary: TASK-098 follow-up UX corrections passed branch-ref preview deployment and preview Playwright.
- Evidence: Pushed commit `7bcdae7c2c82b2e3066bde42a0703591094817d6` to `feature/task-98-meeting-notes-manager`. Preview workflow run `27280585844` was dispatched with `git_ref=feature/task-98-meeting-notes-manager`, logs showed checkout of `refs/remotes/origin/feature/task-98-meeting-notes-manager` and `git log -1 --format=%H` = `7bcdae7c2c82b2e3066bde42a0703591094817d6`, and deployed `https://nexus-dash-eb4r57ftj-dorian-agaesses-projects.vercel.app`. Preview Playwright first passed 4/6 and failed twice in the shared project-creation helper before reaching the changed meeting-note UI; rerunning `PLAYWRIGHT_BASE_URL=https://nexus-dash-eb4r57ftj-dorian-agaesses-projects.vercel.app npx playwright test tests/e2e/smoke-project-task-calendar.spec.ts` passed 6/6, including label filtering, overdue todo highlighting, and the app-styled State picker flow.

### 2026-06-18

- Type: Review
- Summary: TASK-098 addressed the refreshed Copilot review's legacy data-preservation finding.
- Evidence: Copilot found that meeting preparation and note-taking updates sent `decisions: ""`, erasing values created before the Decisions UI was removed. Updated the shared payload and preparation save path to retain the stored `decisions` value, and extended the meeting-notes Playwright flow to seed legacy data and verify it survives both update paths. `npm run lint`, the Playwright-triggered `npm run build`, and focused meeting-note API/service tests (2 files / 10 tests) passed. Local PostgreSQL-backed validation was blocked because Docker Desktop's Linux engine returned HTTP 500. Commit `13f2d63ccfee484e3c57bcec18e708fb56edf75d` was deployed by branch-ref preview workflow run `27726221721` with `git_ref=feature/task-98-meeting-notes-manager` to `https://nexus-dash-39lkz815n-dorian-agaesses-projects.vercel.app`; preview Playwright passed all 6 project smoke specs, including preservation of a seeded legacy decision after preparation and note-taking saves.

### 2026-06-19

- Type: Implementation
- Summary: TASK-318 added a complete Prisma RLS inventory, forced policy coverage for previously unclassified project-derived tables, and a least-privilege PostgreSQL tenant-isolation CI lane.
- Evidence: `prisma/rls-inventory.json` classifies all 33 Prisma models with an enforcement owner and rationale. Migration `20260619120000_task318_rls_coverage` enables and forces RLS for `TaskCommentReaction`, `ApiCredential`, `ApiCredentialScopeGrant`, and `AuthAuditEvent`, and replaces pre-authentication credential table reads with an exact-public-ID security-definer function. `npm run rls:check`, focused agent-access/inventory tests, the full 911-test unit suite, lint, version policy, Prisma validation, and the production build passed locally.

### 2026-06-19

- Type: Validation
- Summary: TASK-318 local real-PostgreSQL validation was deferred to the new branch CI lane because the workstation Docker Desktop Linux engine was unavailable.
- Evidence: Docker Desktop returned HTTP 500 for engine API requests, `127.0.0.1:5432` refused connections, and no local PostgreSQL service was installed. The repository now provisions a non-superuser `NOBYPASSRLS` role in the `Tenant Isolation (PostgreSQL RLS)` GitHub Actions job, keeps migration and runtime URLs separate, and runs the cross-project CRUD/role/child-row/credential matrix there.

### 2026-06-19

- Type: Review
- Summary: TASK-318 opened ready-for-review PR #344 and completed CI plus Copilot review without findings.
- Evidence: Commit `4f4b58696fb36f892990595b87054231a3a43712` was pushed to `feature/task-318-rls-coverage-tenant-isolation`. Quality Gates run `27850744706` passed Quality Core, the new PostgreSQL Tenant Isolation job, E2E Smoke, and Container Image. Copilot reviewed 22 of 23 changed files and generated no comments or unresolved review threads.

### 2026-06-21

- Type: Integration
- Summary: TASK-318 resolved its merge conflict against TASK-319 and reconciled post-merge task tracking.
- Evidence: Merged `origin/main` at `401fef055d914002154c478492e23ce17ceb3d7d`, preserved TASK-319's patched Hono `4.12.26` dependency resolution and `v0.19.2` changelog entry, retained TASK-318's `v0.20.0` feature release, moved TASK-319 and TASK-318 to one completed backlog entry each, and advanced TASK-316 to the current queue position. `npm ci`, `npm run security:audit`, `npm run rls:check`, feature version-policy validation, `npm run lint`, the full unit suite (123 files passed, 2 skipped; 909 tests passed, 2 skipped), and `npm run build` passed after resolution.

### 2026-06-21

- Type: Implementation
- Summary: TASK-316 added a project-wide floating Meeting Todos panel and focused todo mutation boundary.
- Evidence: Added a responsive floating table that is visible across the project dashboard, can collapse to a compact control, aggregates open meeting todos overdue-first, includes source meeting dates and labels, keeps completed items available for reopening, and opens the source meeting note directly. Added an atomic action-completion API/service path with editor authorization and activity updates so todo toggles do not replace every action in the meeting note; reopening a todo from an archived meeting returns the note to `actions_in_progress`. Bumped the feature release to `v0.21.0`.

### 2026-06-21

- Type: Validation
- Summary: TASK-316 passed the available non-Docker local validation baseline.
- Evidence: Docker was intentionally not used because the workstation WSL engine is unavailable. `npm run lint`, the full Vitest suite (124 files passed, 2 skipped; 917 tests passed, 2 skipped), `npm run test:coverage` (91.37% statements, 81.33% branches, 92.2% functions, 91.88% lines), `npm run security:audit`, `npm run rls:check`, and a production Next.js build with local-safe placeholder connection/secrets passed. Playwright passed all 9 repository E2E flows against the branch dev server, including the new meeting-todo aggregation, complete, reopen, overdue metadata, and source-meeting navigation workflow.

### 2026-06-21

- Type: Review
- Summary: TASK-316 completed CI and Copilot review handling on PR #345.
- Evidence: Initial commit `9902fe8b90d83a72b6216ab540a7ca8ad6968c8e` opened the ready-for-review PR. Quality Core caught stale `v0.20.0` expectations in the app-metadata fallback tests; commit `088adda11f408cc925039250df8aa6bda62d40c9` aligned them with the `v0.21.0` feature release. Refreshed Quality Core, E2E Smoke, Tenant Isolation, Container Image, and branch-name checks passed. Copilot reviewed 16 of 17 files and generated no comments or unresolved threads.

### 2026-06-21

- Type: Validation
- Summary: TASK-316 passed final branch-ref preview deployment and preview Playwright.
- Evidence: Manual preview workflow run `27918545154` used `git_ref=feature/task-316-meeting-todo-side-panel`; logs showed checkout of `refs/remotes/origin/feature/task-316-meeting-todo-side-panel`, commit `088adda11f408cc925039250df8aa6bda62d40c9`, and app version `0.21.0`. The workflow deployed `https://nexus-dash-4bzwscs5j-dorian-agaesses-projects.vercel.app`, where the targeted meeting-notes Playwright flow passed, including todo aggregation, overdue metadata, complete/reopen, and source-meeting navigation.

### 2026-06-23

- Type: Iteration
- Summary: TASK-316 follow-up changed the todos surface from a meeting-notes-area launcher/drawer into a project-wide floating table.
- Evidence: Removed the Meeting Notes header Todos button, kept the aggregation and atomic mutation boundary, and made the floating Meeting Todos panel visible across the project dashboard with a compact collapsed state. The panel now sits mid-right, uses a smaller card layout, drops table headers, labels, dates, and explanatory copy, and keeps only todo text, source meeting context, overdue/count state, and completion/reopen controls. The panel stays out of the DOM when there are no open or recently completed meeting todos, avoiding empty-state overlap with unrelated dashboard interactions. Updated the Playwright smoke flow to assert the floating region is visible without a launcher, collapses/expands, still completes/reopens todos, and still opens the source meeting note. `npm run lint`, full Vitest with `NODE_ENV=test` (124 files passed, 2 skipped; 917 tests passed, 2 skipped), `npm run test:coverage`, production `npm run build` with local-safe placeholder connection/secrets, and targeted Playwright meeting-notes plus roadmap drag/drop flows against `localhost:3016` passed. Docker remained intentionally unused because the workstation WSL engine is unavailable.

### 2026-06-25

- Type: Implementation
- Summary: TASK-314 added durable meeting-todo overdue reminders to the existing notification dispatcher.
- Evidence: Added `meeting_todo_overdue_reminder` notification metadata, email digest rendering, dispatcher reconciliation, idempotent source IDs, project-access checks, and workflow summary fields. The reminder scan selects incomplete `ProjectMeetingNoteAction` rows whose parent meeting note is at least seven local calendar days old, targets the meeting-note creator while they still own or belong to the project, and reuses the existing `Notification` uniqueness plus email item coverage for durable per-window idempotency. Updated the notification dispatch runbook, workflow summary parsing, `v0.22.0` changelog/version metadata, and focused service/API tests. Initial implementation commit: `c6dae7fe5104f6fcb0ee9dc50802ba878e0a154f`.

### 2026-06-25

- Type: Review
- Summary: TASK-314 opened PR #346 and addressed Copilot review feedback.
- Evidence: PR #346 (`https://github.com/dorianagaesse/nexus_dash/pull/346`) was opened from `feature/task-314-meeting-todo-overdue-reminders`. Copilot flagged stale current-task status and brittle `$queryRaw.mock.calls[index]` assertions. Commit `2dc291ef164f656b624f92b2d916e398f1035764` updated task status, replaced the brittle assertions with query-signature helpers, added the missing preview dispatch summary field coverage, and resolved all Copilot review threads. Commit `39f80f2da44419fa37c3cb7ec9114f673879204b` fixed the manual preview deploy environment so `NOTIFICATION_EMAIL_DISPATCH_SECRET` is injected for protected dispatch validation.

### 2026-06-25

- Type: Validation
- Summary: TASK-314 passed local, CI, and guarded preview dispatcher validation.
- Evidence: Local validation passed with `npm run lint`, `npm run rls:check`, focused notification/API tests, local PostgreSQL `npm test` (124 files passed, 2 skipped; 922 tests passed, 2 skipped), `npm run test:coverage` (91.37% statements, 81.33% branches, 92.2% functions, 91.88% lines), preview-env `npm run build`, and `git diff --check`. PR #346 checks passed on `39f80f2da44419fa37c3cb7ec9114f673879204b` for branch name, Quality Core, E2E Smoke, Tenant Isolation, and Container Image. Preview workflow run `28135528412` checked out `feature/task-314-meeting-todo-overdue-reminders` at `39f80f2da44419fa37c3cb7ec9114f673879204b`, deployed app version `0.22.0` to `https://nexus-dash-hyp9z5w0q-dorian-agaesses-projects.vercel.app`, and showed `NOTIFICATION_EMAIL_DISPATCH_SECRET` available to the deploy. Notification dispatch workflow run `28135630372` against that preview succeeded with `ok: true`, `meetingTodoOverdueRemindersReconciled: 0`, all delivery counts at `0`, and `errors: 0`, proving the protected reminder path can run safely without sending unintended external email.

### 2026-06-25

- Type: Implementation
- Summary: TASK-119 added project dashboard collaborator presence.
- Evidence: Replaced the completed TASK-314 active brief with a TASK-119 brief, branched from `origin/main` as `feature/task-119-project-collaboration-presence-ux`, and implemented a server-rendered `ProjectCollaborationPresence` block in the project header. The block reuses the existing viewer-authorized `listProjectCollaborators(...)` service path, generated `UserAvatar` identities, role labels, screen-reader-only full member context, and compact overflow behavior while leaving owner-only sharing/settings management unchanged. Added optional `UserAvatar` title support and protected long project names on mobile with `overflow-wrap:anywhere`. Added `v0.23.0` release metadata and changelog notes for the user-facing collaboration feature.

### 2026-06-25

- Type: Validation
- Summary: TASK-119 passed local validation and visual dashboard checks.
- Evidence: `npm run lint`, `npm run rls:check`, full local PostgreSQL `npm test` (125 files passed, 2 skipped; 925 tests passed, 2 skipped), `npm run test:coverage` (91.37% statements, 81.33% branches, 92.2% functions, 91.88% lines), production `npm run build` with local-safe placeholder secrets, and `PORT=3001 npm run test:e2e` with outbound email disabled passed. Focused presence/project-service tests passed. Local dev server `http://127.0.0.1:3000` rendered a seeded three-member project dashboard; screenshots `.tmp/task119-presence-desktop.png` and `.tmp/task119-presence-mobile.png` confirmed desktop/mobile containment after the title-wrap fix. The visual probe also observed an existing meeting-notes search-input hydration warning unrelated to the new presence component.

### 2026-06-25

- Type: Review
- Summary: TASK-119 opened PR #347 and fixed the first CI feedback.
- Evidence: PR #347 (`https://github.com/dorianagaesse/nexus_dash/pull/347`) was opened from `feature/task-119-project-collaboration-presence-ux`. Quality Core initially failed because `tests/lib/app-metadata.test.ts` still hard-coded the previous `v0.22.0` fallback after the feature release bump to `v0.23.0`; updated those expectations to derive from `package.json`. Focused app-metadata tests passed (8/8), full local PostgreSQL `npm test` passed again (125 files passed, 2 skipped; 925 tests passed, 2 skipped), and `npm run lint` passed before pushing the follow-up.

### 2026-06-25

- Type: Review
- Summary: TASK-119 addressed Copilot's accessibility and duplicate-query comments.
- Evidence: Copilot flagged duplicate screen-reader announcements in the presence member rows and duplicate `listProjectCollaborators(...)` work between the page header and Kanban section. Marked the visual row list `aria-hidden` while preserving the full screen-reader-only collaborator summary, passed the already-fetched collaborator payload into `KanbanBoardSection`, and removed the second collaborator service call from that section. Focused presence tests passed (3/3), `npm run lint` passed, full local PostgreSQL `npm test` passed (125 files passed, 2 skipped; 925 tests passed, 2 skipped), and production `npm run build` passed with the existing Tailwind module-type warning.

### 2026-06-26

- Type: Iteration
- Summary: TASK-119 simplified the project presence header to avatars-only and fixed cramped dashboard stat cards.
- Evidence: Removed the collaborator presence card chrome, labels, role rows, actor badge, and count text so the project header shows only member avatars. Avatar hover titles now expose each member's `usernameTag` with display-name fallback. Reworked the project dashboard stats from manual 12-column spans to equal responsive columns and made stat labels/values truncate instead of breaking words, fixing the Attachments/Calendar wrapping shown in the screenshot. Focused presence tests, `npm run lint`, local-safe production `npm run build`, `npm run rls:check`, and full local PostgreSQL `npm test` passed. Standalone Playwright verified `http://127.0.0.1:3000/projects/cmqte0tb30003foszy0hvzv58` at 1462x425 and saved `.tmp/task119-followup-desktop.png`.

### 2026-06-26

- Type: Iteration
- Summary: TASK-119 highlighted the project owner inside the avatars-only presence stack.
- Evidence: Added a thicker primary border to the member avatar whose project role is `owner`, while preserving borderless styling for other member avatars and username/display-name hover titles. Focused presence tests passed (4/4), `npm run lint` passed, and local-safe production `npm run build` passed with the existing Tailwind module-type warning.

### 2026-07-12

- Type: Iteration
- Summary: TASK-322 reworked the closed PR #361 app-shell UI after visual review found the first implementation regressed navigation hierarchy.
- Evidence: Checked closed PR #361 (`feature/322-responsive-authenticated-app-shell`) and captured before screenshots under `.tmp/task322-before-pr361/`, showing Account and Settings promoted as bottom-nav peers while the avatar menu remained conceptually separate and Kanban still required status-by-status scrolling. Revised the shell so Projects and Notifications are the only primary workspace destinations, retained Account/Settings/diagnostics/logout in the user avatar menu, kept the normalized `returnTo` navigation contract, and added a mobile Kanban status dock that switches Backlog/Doing/Blocked/Done in context. Captured after screenshots under `.tmp/task322-after-redesign/` and `.tmp/task322-after-kanban-final2/`; the local Next.js dev overlay `nextjs-portal` was identified as the stray bottom-left `N` in screenshots and is not product UI. Validation passed with `npm run lint`, `npm run rls:check`, `npm test -- --run tests/components/authenticated-app-shell.test.tsx tests/components/account-menu.test.ts tests/lib/authenticated-shell-navigation.test.ts`, `PLAYWRIGHT_BASE_URL=http://localhost:3000 npx playwright test authenticated-app-shell.spec.ts --project=chromium`, and `npm run build` with explicit local-safe production validation values.

# 2026-07-16 - TASK-322 responsive shell redesign v3

- Restarted TASK-322 from `origin/main` on
  `feature/322-responsive-shell-redesign-v3` after PR #361 was closed for
  insufficient UI quality.
- Reframed the navigation hierarchy around an adaptive desktop sidebar,
  Projects/Inbox mobile bottom navigation, and the retained user avatar menu
  for personal utilities and diagnostics.
- Kept Kanban navigation contextual: mobile shows one lane at a time with a
  compact Backlog/Doing/Blocked/Done dock above the global navigation.
- Preserved safe contextual return paths, notification triage continuity,
  shared layers, keyboard focus, and 44 px touch targets from the functional
  foundation.
- Validation: lint, RLS inventory, 11 focused unit tests, and all 5 authenticated
  shell Playwright scenarios passed against preview
  `https://nexus-dash-i8gvlmwe0-dorian-agaesses-projects.vercel.app` deployed by
  workflow run `29458290177` with explicit branch `git_ref`.
- Captured desktop, mobile Kanban, and mobile account-menu screenshots under
  `.tmp/task322-final-screenshots/` and opened PR #367.
- Follow-up UI review: fixed the sidebar account menu opening off-screen,
  consolidated Projects/All projects, introduced project-aware Overview and
  owner-only Project settings navigation, retained and strengthened Share in
  the project header, and reduced mobile header weight with compact actions and
  horizontally scrollable metrics. Added focused shell and menu anchoring
  coverage before refreshing the PR preview.
- Follow-up validation: deployment workflow run `29519468456` checked out
  commit `c2ea5669abcc7cd2607b537b11aa6e62ef7f9e22` and published
  `https://nexus-dash-7tj1e2xpq-dorian-agaesses-projects.vercel.app`. All five
  authenticated-shell Playwright scenarios passed against that preview, along
  with lint and 8 focused component tests. Final desktop, open account-menu,
  and 390 px mobile screenshots are stored under
  `.tmp/task322-refinement/`; the visual pass also tightened desktop summary
  typography so Meeting notes and Not connected remain readable at 1440 px.

# 2026-07-16 - TASK-324 user hub navigation queued

- Added TASK-324 as the first item in the UI/UX execution queue after the
  TASK-322 shell redesign exposed remaining disorder in the avatar menu and
  account navigation hierarchy.
- Chose a single shared user hub with route-backed Account, Settings, and
  Notifications tabs. This preserves deep links, browser history, unread state,
  and contextual return paths while still presenting one coherent personal
  space.
- Scoped the retained avatar menu as a concise launcher: identity, one user-hub
  entry, secondary appearance/diagnostics, and a separated logout action.

# 2026-07-17 - TASK-129 marketing copy and directional color refinement

- Reworked the connected-workflow subtitles from terse feature labels into
  outcome-led product copy covering a shared source of truth, user-shaped
  roadmaps, epic progress, blocker follow-up, tidy completed work, and meeting
  decisions that become immediately visible todos.
- Replaced the two product-panel gradient blobs and hard column divider with a
  single full-canvas blue/indigo field that fades from the product side through
  the authentication side. The neutral base remains visually dominant and
  saturated blue stays reserved for key accents, following a 60/30/10 color
  hierarchy.
- Added slow transform-only movement to the field and an explicit reduced-motion
  override. Playwright confirmed live movement in light and dark themes, no
  animation with reduced motion, and a smooth column transition in screenshots
  `.tmp/task129-directional-gradient-light-stable.png` and
  `.tmp/task129-directional-gradient-dark-stable.png`.
- Validation passed with lint, RLS inventory, 941 unit tests, coverage at 91.37%
  statements / 81.33% branches / 92.2% functions / 91.88% lines, a production
  build, and all 20 Playwright scenarios. The database-backed browser suite used
  the configured development database because the optional local PostgreSQL
  service at `127.0.0.1:5432` was not running; outbound email remained disabled.

# 2026-07-26 - TASK-333 bug and feedback reporting started

- Promoted TASK-333 into the active task on
  `feature/task-333-bug-feedback-reporting` with explicit acceptance and
  completion criteria.
- Chose the requested labeled desktop sidebar placement and a persistent
  compact mobile-header action. This keeps the route-only bottom navigation
  semantically coherent while retaining a 44 px mobile target.
- Chose the existing authenticated API-adapter, service, outbound delivery
  record, and Resend path. The fixed owner recipient and reporter identity will
  be server-controlled; diagnostics will be explicit and privacy-bounded.

# 2026-07-30 - PR #397 deployment-promotion review hardening

- Validated both unresolved Copilot comments on
  `.github/workflows/deploy-vercel.yml`: promotion could migrate a different
  revision than the selected Vercel deployment, and the migration-only
  production secret was exposed to every manual operation.
- Added commit metadata to workflow-created deployments and a fail-closed
  promotion guard that verifies both the Vercel project ID and exact checked-out
  commit SHA before production migrations can run.
- Scoped `MIGRATION_DATABASE_URL` to the migration validation/execution steps,
  retained preview migrations, and kept production-staged deploys free of
  migration commands.
- Documented the required promotion `git_ref` and the remaining expand/contract
  requirement because database migration and Vercel alias promotion are not an
  atomic transaction.
- Validation passed: workflow YAML parse, Bash syntax for all 27 `run` steps,
  deployment sequencing/secret-scope assertions, `git diff --check`,
  `npm run lint`, `npm run rls:check`, 969 unit/API tests, coverage at 91.37%
  statements / 81.33% branches / 92.2% functions / 91.88% lines, and the
  production build with documented local database plus build-only preview
  placeholders.
- Reconciled `origin/main` at `66b4b1f`; because the merged collaboration audit
  had already allocated TASK-336 through TASK-348, renumbered this PR's five
  pending follow-ups to TASK-349 through TASK-353 and preserved their dependency
  ordering.

# 2026-07-26 - TASK-333 implementation and local validation

- Added the persistent desktop and mobile entries, responsive report form,
  authenticated API adapter, focused feedback service, escaped email template,
  fixed owner recipient, safe context capture, delivery recovery, and
  per-account throttling.
- Prepared `v0.29.0` and updated current product/task documentation.
- Passed lint, RLS inventory, release policy, diff hygiene, 960 unit tests,
  coverage at 91.37% statements / 81.33% branches / 92.2% functions / 91.88%
  lines, a production build, and all 24 Playwright scenarios.
- Validated light/dark report surfaces at 375 px and 1440 px with screenshots
  under `.tmp/task333/`. Playwright confirmed the 44 px mobile target, no
  horizontal overflow, exact diagnostics opt-out payload, explicit success
  outcome, and desktop placement above the identity card.
- The existing root `.env` still provides identical remote runtime/direct
  database URLs, so successful build/E2E validation used documented local
  database URLs plus build-only preview placeholders rather than weakening
  production runtime checks.
- Committed the reviewable implementation as `4c4e3f7`, pushed
  `feature/task-333-bug-feedback-reporting`, and opened ready-for-review PR
  [#389](https://github.com/dorianagaesse/nexus_dash/pull/389).

# 2026-07-26 - TASK-333 responsive trigger refinement

- Incorporated product feedback by keeping the full desktop label on one line
  with tighter spacing and making the mobile action icon-only.
- Replaced the generic message-plus glyph with one Lucide-based composite: a
  bug nested inside a speech bubble, conveying both bug reporting and general
  feedback while retaining the 44 px mobile target, accessible name, native
  tooltip, keyboard focus, and existing light/dark semantic colors.
- Revalidated lint, RLS inventory, release policy, 961 unit tests, unchanged
  coverage at 91.37% statements / 81.33% branches / 92.2% functions / 91.88%
  lines, the production build, and all 24 Playwright scenarios. Light/dark
  trigger captures at 375 px and 1440 px are stored under
  `.tmp/task333-refinement/`; the browser assertions verify the 44 px square
  mobile target and that the desktop label neither wraps nor overflows.
- Merged the completed TASK-334 product-state indicator from `origin/main`,
  preserved both shell changes and their coverage, and advanced this feature
  release from `v0.28.0` to `v0.29.0` so the merged alpha indicator remains the
  distinct `v0.28.0` release.
- The post-merge lint, RLS inventory, release policy, 961 unit tests, coverage,
  production build, and all 25 Playwright scenarios passed. The final 375 px
  and 1440 px light/dark captures under `.tmp/task333-refinement-merged/`
  confirm that the alpha badge, mobile icon-only report action, theme control,
  account trigger, and single-line desktop report label coexist without
  overflow or overlap.

# 2026-07-26 - TASK-334 alpha product-state indicator started

- Took ownership of TASK-334 on
  `feature/task-334-alpha-product-state-indicator`, created from the latest
  `origin/main`.
- Scoped the disclosure to a reusable, non-interactive `Alpha` label attached
  to both authenticated shell wordmarks, with the product state included in
  each brand link's accessible name.
- Kept the treatment intentionally subtle, token-driven, and responsive so it
  communicates maturity without competing with navigation or compact mobile
  header actions.
- Implemented the reusable badge in both authenticated wordmarks, included the
  alpha state in their accessible names, and prepared release `v0.28.0`.
- Validation passed: lint, RLS inventory, release policy, 948 unit/API tests
  with 2 skipped, coverage at 91.37% statements / 81.33% branches / 92.2%
  functions / 91.88% lines, the local-safe production build, and all 24
  Playwright scenarios.
- Captured and visually reviewed the disclosure in light/dark themes at 375,
  768, 1024, and 1440 px under `.tmp/task334-alpha-indicator/`; the automated
  walkthrough also confirmed one visible badge, no page overflow, and no
  compact-header collision at every breakpoint.
- Committed the reviewable implementation as `3d18212`, pushed
  `feature/task-334-alpha-product-state-indicator`, and opened ready-for-review
  PR #388.
- GitHub branch, Quality Core, E2E Smoke, Tenant Isolation, and Container Image
  checks passed. Copilot's initial review raised one actionable test-harness
  comment; aligned the screenshot env var with the `TASK_334_*` convention and
  made the Playwright test create the optional output directory recursively.
  Focused lint and the eight-combination alpha Playwright walkthrough passed
  after the change.
- Replied to and resolved the Copilot thread in commit `5b81bbe`; the refreshed
  branch, Quality Core, E2E Smoke, Tenant Isolation, and Container Image checks
  all passed on PR #388.

# 2026-07-26 - TASK-332 mobile meeting-todo navigation

- Audited the expanded project todo popup at an iPhone 14 Pro CSS viewport
  (393 x 852): its 352 x 371 px surface covered project context, nested a
  320 px scroll area around 680 px of content, and exposed 28 px controls.
- Selected a stable Todos destination over a floating action button because it
  communicates navigation clearly, avoids another fixed safe-area collision,
  and provides room for planned project and assignee capabilities.
- Added `/todos`, adaptive Projects/Todos/Inbox navigation, actor-RLS-scoped
  workspace aggregation, URL-backed views and project filters, source-meeting
  deep links, access-aware completion, and open/overdue badge context.
- Removed the floating panel from mobile layout and accessibility navigation
  while retaining it as the project-scoped desktop quick panel. A 393 x 852
  Playwright pass found and fixed native select intrinsic-width overflow caused
  by long project names.
- Full local validation passed: RLS inventory, least-privilege role setup and
  PostgreSQL tenant-isolation matrix; lint; 134 passing Vitest files with 956
  passing tests (2 files/tests skipped); coverage at 91.37% statements, 81.33%
  branches, 92.2% functions, and 91.88% lines; production build; and all 24
  Playwright scenarios. Light 393 x 852, dark 375 x 812, and desktop 1280 x
  900 screenshots are stored under `.tmp/`.
- Published implementation commit
  `0c679aaee83e27d24c138f9851844939f228375d` and opened ready-for-review
  [PR #390](https://github.com/dorianagaesse/nexus_dash/pull/390).
- Addressed all three initial Copilot review threads: reverted `project.md`
  because feature PRs do not maintain that snapshot, removed the duplicated
  accessible count label from the Open/Completed switcher, and changed the
  shell badge query to select only meeting status/date plus open-action counts.
  Four focused test files (14 tests), lint, production build, and six focused
  Playwright shell/todo scenarios passed after the review fixes.

# 2026-07-30 - TASK-349 bilateral related-task relationships started

- Took ownership of GitHub issue #395 on
  `fix/395-bilateral-task-relations`, created from the latest `origin/main`,
  and aligned it with the existing TASK-349 backlog entry.
- Reproduced the defect as client reconciliation rather than persistence:
  `replaceTaskRelations` already deletes both pair directions and creates one
  canonical row, and reload/list payloads already select incoming plus outgoing
  relations. Local saves and remote task activity only replaced the mutated
  task, leaving the inverse summary on the other loaded task stale.
- Centralized bilateral server mapping in a duplicate-safe helper and added an
  authoritative client reconciler across active, archived, selected, and live
  remote task state without changing the schema, RLS, authorization, or
  archived-task rules.
- Prepared patch release `v0.31.1` and added focused mapping, API, client, and
  Playwright regression coverage.
- Validation passed: 42 focused Vitest tests; full lint, RLS inventory, and
  release-policy gates; 985 unit/API tests with 2 skipped; coverage at 91.37%
  statements / 81.33% branches / 92.2% functions / 91.88% lines; production
  build; the focused bilateral add/remove/reload Playwright scenario; and the
  complete 28-scenario Playwright suite against local PostgreSQL.
- Committed the reviewable implementation as `5c1b820`, pushed
  `fix/395-bilateral-task-relations`, and opened ready-for-review PR
  [#399](https://github.com/dorianagaesse/nexus_dash/pull/399).

# 2026-07-30 - TASK-350 conflict resolution after TASK-349 merge

- Rebased `fix/task-350-related-task-picker` onto merged PR #399
  (`ad8ba4a`) and preserved both TASK-349's bilateral relationship behavior and
  TASK-350's complete accessible picker.
- Resolved the overlapping changelog/current-task tracking, moved TASK-350 to
  patch release `v0.31.2`, and aligned TASK-349's browser test with the
  picker's intentional `option` role.
- Validation passed: lint, RLS inventory, release policy, 988 unit/API tests
  with 2 skipped, coverage at 91.37% statements / 81.33% branches / 92.2%
  functions / 91.88% lines, production build, both focused related-task
  Playwright scenarios, and the complete 29-scenario Playwright suite.

# 2026-08-05 - TASK-341: Related-task picker scroll does not work

- Picked up GitHub issue [#401](https://github.com/dorianagaesse/nexus_dash/issues/401)
  on the existing `feature/task-335-...` branch shape, started a dedicated
  worktree at `../nexus_dash_task341` from `origin/main` on
  `fix/task-341-related-task-scroll` (renamed from the worktree's
  `feature/...` default because the issue is a regression bug, not a planned
  backlog feature).
- Root cause: the window-level capture-phase scroll listener that re-positions
  the popover was also firing for scroll events bubbling up from the candidate
  list itself, triggering a `setDropdownPosition` re-render that reset the
  list's scroll position before the browser could commit the scroll delta.
- Fix: gated the scroll listener so it only re-positions the popover when the
  scroll event target sits outside `[data-overlay-popover="true"]`. The list
  keeps its `overflow-y-auto` + `overscroll-contain` + thin scrollbar
  styling, and the TASK-352 keyboard navigation now drives the active option
  through the full list.
- Focused component coverage added a new test that dispatches a scroll event
  whose `target` is the listbox and asserts the popover's `top` does not
  change.
- Validation passed: lint, 1000 unit/API tests with 2 skipped, coverage at
  91.37% statements / 81.33% branches / 92.2% functions / 91.88% lines,
  production build. Local PostgreSQL is unavailable in this environment, so
  the full Playwright sweep and `npm run test:rls` are intentionally
  deferred until the next Docker-enabled runtime; the change is UI-only and
  does not touch persistence, RLS, or authorization.
- Initially prepared as `v0.34.1`; after merging the latest `main`, PR #415
  releases this fix as `v0.35.2`.

# 2026-08-05 - TASK-341: Bound related-task popover so wheel/trackpad scrolls the list

- Follow-up on GitHub issue [#401](https://github.com/dorianagaesse/nexus_dash/issues/401):
  the user reported the list still would not scroll with the mouse wheel or
  trackpad (only the elevator drag worked). The previous fix had only removed
  the unnecessary popover re-render on internal scroll events; the popover
  itself was still rendered as a single-level container with no height bound.
- Compared the popover to the other working popovers in the codebase
  (`epic-select`, `assignee-select`, `meeting-participant-picker`,
  `mention-autocomplete`, `emoji-picker-button`) and confirmed they all use a
  two-level structure: outer `overflow-hidden` + `maxHeight` clip box, inner
  `overflow-y-auto` scroll container with its own `maxHeight`.
- Fix: added `overflow-hidden` + `maxHeight: listMaxHeight + 10` to the
  related-task popover so the list is the only scrollable surface and the
  browser delegates wheel events to it instead of failing to find a
  scrollable ancestor on the bare `position: fixed` container. The list keeps
  its existing `overflow-y-auto` + `overscroll-contain` + thin scrollbar
  styling and the TASK-352 keyboard navigation.
- Focused component coverage added a new test that verifies the popover has
  `overflow-hidden` + `maxHeight`, the list has `overflow-y-auto` +
  `overscroll-contain` + `maxHeight`, and a `wheel` event dispatched on a
  candidate bubbles up to the listbox. The pre-existing scroll-guard test
  still passes because the new structure does not change the capture-phase
  scroll listener.
- Validation passed: lint, 1001 unit/API tests with 2 skipped (added the new
  wheel-bounds test), coverage unchanged at 91.37% statements / 81.33%
  branches / 92.2% functions / 91.88% lines, production build.
- This attempt was initially prepared as `v0.34.1`; after merging the latest
  `main`, PR #415 releases the task as `v0.35.2`.

# 2026-08-05 - TASK-341: Rebased onto current main, opened as PR #415

- While this branch was waiting on review, `origin/main` moved ahead with
  TASK-353 (commit `12a475a`, `v0.35.0`). Rebased the three TASK-341 commits
  onto `12a475a` and resolved the tracking-file conflicts by keeping
  `v0.35.0` in `CHANGELOG.md` and initially prepared `v0.35.1` for TASK-341.
  After TASK-355 subsequently claimed `v0.35.1` on `main`, PR #415 moved to
  `v0.35.2` (patch bump from the `fix/*` policy).
- The repository's push rules block force-push to the existing branch, so
  the standard rebase workflow required deleting and recreating
  `fix/task-341-related-task-scroll`. GitHub auto-closed PR #412 when the
  branch was deleted and the API refuses to reopen it ("state cannot be
  changed. The branch was force-pushed or recreated"), which is a known
  GitHub limitation — the equivalent UI action would be a single "Reopen
  pull request" click.
- Per the user's decision, opened the rebased commits on a fresh
  `fix/task-341-related-task-scroll-r2` branch as PR
  [#415](https://github.com/dorianagaesse/nexus_dash/pull/415), and left a
  redirect comment on the auto-closed #412.
- Validation passed on the rebased branch head `40e4bd4`: lint,
  related-task-field test file (6 tests), production build. The Quality
  Gates CI workflow run 31031796580 re-ran on the new branch and all four
  jobs (Quality Core, Tenant Isolation, E2E Smoke, Container Image) plus
  Check Branch Name went green, so PR #415 is MERGEABLE.

# 2026-08-05 - TASK-341: Corrected modal scroll-lock and pointer behavior

- Reproduced the follow-up symptom precisely: dragging the scrollbar changed
  the list, wheel input did not, and moving the pointer near a clipped option
  scrolled the list slightly.
- The earlier re-render and outer-bound theories were incomplete. Radix
  Dialog's `react-remove-scroll` integration permits native scrolling only in
  the dialog content shard. The related-task popover was portaled to
  `document.body`, outside that shard, so the modal canceled wheel and touch
  defaults while direct scrollbar dragging still worked.
- Candidate `onMouseMove` also changed the keyboard-active index, whose effect
  calls `scrollIntoView`. This was the separate cause of pointer-position
  scrolling.
- Fixed modal usage by portaling the popover into the nearest
  `[data-overlay-content="true"]` element with dialog-relative absolute
  coordinates and boundaries. Non-modal usage retains the fixed body portal.
- Removed pointer-driven active-index changes. Pointer hover stays visual via
  CSS, while Arrow keys, Home, and End remain the only interactions that move
  the active option into view.
- Replaced the synthetic wheel-bubbling assertion with component coverage for
  the dialog portal boundary and passive pointer behavior. Strengthened the
  existing Playwright flow to prove real wheel scrolling reaches the final
  candidate without moving the surrounding modal in both create and edit
  flows.
- Merged `origin/main` at `46ad9f3` to retain TASK-355 and resolve PR #415's
  stale-base conflict without rewriting branch history. TASK-355 keeps
  `v0.35.1`; this fix advances to `v0.35.2`.
- Post-merge validation passed: lint, 6 focused component tests, release policy
  (`0.35.1` to `0.35.2`), production build, and the PostgreSQL-backed
  Chromium related-task scenario covering native wheel movement, pointer
  passivity, final-option reachability, and modal containment in edit and
  create flows.

# 2026-08-03 - TASK-354 sidebar todo count

- Added TASK-354 to the backlog and created
  `feature/task-354-sidebar-todo-count` in its dedicated worktree from current
  `origin/main`.
- Kept the shell payload minimal through an actor-RLS-scoped project summary
  that returns only active count and overdue presence, exposed by a thin
  authenticated no-store route.
- Added one project-aware client summary subscription for both responsive
  navigation renders; it reloads on project changes, local mutation completion,
  and relevant remote meeting activity.
- Added exact top-right todo counts with neutral and orange overdue treatments,
  controlled accessible names, tabular figures, and no change to the Inbox
  badge, active-route state, or 44 px navigation targets.
- Routed Todos-page completion through the shared project-activity mutation
  helper, added service/route/hook/shell/browser coverage, and prepared feature
  release `v0.36.0`.
- Validation passed: lint, RLS inventory, release policy, 1006 unit/API tests
  with 2 skipped, coverage at 91.37% statements / 81.33% branches / 92.2%
  functions / 91.88% lines, production build, focused responsive todo browser
  coverage, and all 31 Chromium scenarios.
- The first fresh-worktree full unit run lacked `DATABASE_URL`; the clean rerun
  used the local-validation runbook's documented PostgreSQL placeholder. The
  first full browser run treated the placeholder Resend key as live and failed
  only the password-reset delivery check; disabling outbound delivery locally
  produced a clean full rerun without external email calls.
- Visually reviewed the orange badge in 393 px light/dark mobile navigation and
  the 1280 px desktop sidebar under `.tmp/task354/`, then removed the isolated
  TASK-354 PostgreSQL container and volume created for browser validation.
- Committed the reviewable implementation as `10276ce`, pushed the feature
  branch, and opened ready-for-review
  [PR #410](https://github.com/dorianagaesse/nexus_dash/pull/410).
- Copilot's initial review identified that the shared badge refactor removed
  Inbox's visual `99+` cap. Restored the cap only for notifications, preserved
  the exact sr-only unread count and exact visible Todos count, and added a
  regression assertion. Focused shell tests and lint passed.
- Rebased the three TASK-354 commits onto current `origin/main`, initially
  preserving TASK-355's then-current one-day grace and TASK-341's related-task
  scrolling fix.
  Repository rules correctly rejected rewriting PR #410's protected branch,
  so prepared `feature/task-354-sidebar-todo-count-r2` as its clean replacement.
- Rebase validation passed: no conflict markers, release policy from `v0.35.2`
  to `v0.36.0`, 15 focused service/API/hook/shell tests, lint, and production
  build.
- Pushed the policy-compliant replacement branch and opened draft
  [PR #416](https://github.com/dorianagaesse/nexus_dash/pull/416), superseding
  conflicting PR #410 without rewriting its protected history.

# 2026-08-09 - TASK-342 context knowledge stewardship and attachment provenance

- Started the task on `feature/task-342-context-knowledge-stewardship` cut from
  `origin/main`. Drafted `tasks/task-342-context-knowledge-stewardship.md` plus
  the Acceptance Criteria/Definition of Done in `tasks/current.md`; bumped the
  backlog entry to Now 1.
- Added the `ContextCardActorKind` enum and 13 stewardship/provenance columns
  on `Resource` (creator/lastEditor/steward × user/credential/kind/snapshot,
  plus `updatedAt`). Added `uploadedByKind` and
  `uploadedByDisplayNameSnapshot` to `ResourceAttachment` with a CHECK
  constraint enforcing human-only uploads. Migration
  `20260809120000_task342_context_knowledge_stewardship` backfills existing
  rows from the existing `uploadedByUserId` and resets `Resource.updatedAt`
  to `createdAt`.
- Mirrored the TASK-330 actor pattern via `lib/context-card-actor.ts` and
  `lib/services/context-card-actor-service.ts`. New
  `lib/services/context-card-stewardship-service.ts` exposes the review
  threshold (env-overridable via `CONTEXT_CARD_REVIEW_THRESHOLD_DAYS`,
  defaulting to 90), `projectContextCard`, `assignContextCardSteward`, and
  `recordContextCardCreator`/`recordContextCardEditor` write helpers.
- Updated `lib/services/context-card-service.ts` so create/update persist the
  creator/last editor snapshots and return the full `ContextCardResponse`
  with the projection block. `lib/services/project-attachment-service.ts`
  resolves the uploader display snapshot via a new `resolveUploaderDisplaySnapshot`
  helper for both form and direct-upload paths.
- Added `PATCH /api/projects/:projectId/context-cards/:cardId/stewardship`
  with editor-role eligibility and surface the new `projection` block +
  project-wide `assignableActors` in the list/get responses.
- UI: new `ContextCardActorChip`, `ContextCardReviewBadge`, and searchable
  `ContextCardStewardPicker` (combobox). Wired into the preview header and
  edit modal. Cards now show a review/steward chip strip on the grid surface.
- Validation: `npm run lint`, `npm test` (969 passing — 27 new), `npm run
  rls:check`, and `npm run build` all clean in the worktree.
- PR #428 CI repair: Quality Core stopped at `release:check` because
  `package.json` had advanced to `0.38.0` while the lockfile remained at
  `0.37.0`, and the feature release had no matching changelog entry. Aligned
  both root lockfile versions and documented `v0.38.0` in `CHANGELOG.md`.
- The repaired release gate exposed three stale route-test fixtures: the
  context-card list test did not mock the new stewardship projection/registry,
  and update-route mocks omitted timestamps now serialized in the response.
  Updated those mocks and expectations without changing production behavior.
- Repair validation passed: release policy, lint, RLS inventory, 12 focused
  route tests, the full unit/API suite (1064 passed, 2 skipped), coverage
  (91.37% statements / 81.33% branches / 92.2% functions / 91.88% lines),
  and the production build. No deployment was triggered.
- Replacement PR #446 Copilot review identified stale realtime projections,
  RLS-hidden actor choices, incomplete preview stewardship controls, and agent
  attachment attribution gaps. Added a display-safe SECURITY DEFINER actor
  projection, preserved card edit timestamps during stewardship-only writes,
  and now reject agent-authenticated attachment creation until the attachment
  schema can persist credential identity without misattribution.
- Realtime context-card updates now carry timestamps and complete stewardship
  projections. The grid, preview, and edit surfaces use shared user/agent
  avatars, explicitly call out inactive stewards as needing reassignment, and
  expose labeled 44px keyboard-operable assignment controls with pending/error
  behavior. Added focused component, route, and service regressions.
- Review-fix validation passed: release policy, lint, RLS inventory, Prisma
  validation, production build, 1,080 unit/API/component tests (2 skipped), and
  coverage (91.37% statements / 81.33% branches / 92.2% functions / 91.88%
  lines). The standalone project-ref script test remains a Windows CRLF/shebang
  loader limitation and is covered by the Linux CI run.
# 2026-08-09 - TASK-356 meeting note stewardship and decision provenance

- Drafted the task brief at `tasks/task-356-meeting-note-stewardship.md`
  following TASK-330's pattern, with explicit out-of-scope for TASK-337,
  TASK-339, TASK-340, TASK-346, and TASK-347 to keep the deliverable
  narrow: a single visible steward per note, not a workspace ownership queue.
- Extended `ProjectMeetingNote` with `stewardUserId`, `stewardCredentialId`,
  `stewardKind`, and `stewardDisplayNameSnapshot`. Migration
  `20260809120000_task356_meeting_note_stewardship/migration.sql` adds the
  columns, backfills from `createdByUserId` with a derived display snapshot,
  wires FKs to `User` and `ApiCredential`, enforces a `steward_actor_check`
  (either all four columns null OR exactly one of stewardUserId /
  stewardCredentialId populated with matching stewardKind), and indexes
  `stewardUserId` and `stewardCredentialId`. RLS inventory unchanged because
  the table is already classified as `project-scoped-direct-rls` and inherits
  the same policies.
- `setProjectMeetingNoteSteward` validates the steward through the same
  `resolveAssignableMeetingTodoActorFromRegistry` helper used by todo
  assignees, so removed members and revoked/expired agents surface as
  `Needs reassignment` instead of silently orphaning the note.
- New `/api/projects/:projectId/meeting-notes/:noteId/steward` PATCH endpoint
  accepts `{ steward: { kind, id } | null }`, requires the editor scope,
  records a `meeting-note/updated` activity event with the new steward
  payload, and returns the refreshed note so the UI can mirror state.
- `listProjectMeetingNotes` accepts a `stewardFilter: "all" | "mine" |
  "unassigned"` parameter; the panel wires it to a URL-backed
  `meetingNoteSteward` search param next to the existing label and active /
  archived toggles.
- Meeting detail view now renders a labelled steward block with
  `MeetingTodoAssigneeChip` (editable) or `MeetingTodoAssigneeChipReadonly`
  (viewer), plus created-by / last-edited-by / updated-time provenance.
  Prepare-meeting dialog mirrors the same control so reassignment is
  possible without leaving the editing flow.
- Service test `project-meeting-note-service.test.ts` now exercises steward
  defaults on create, preservation on unrelated updates, valid human
  reassignment, removal invalidation, clearing with `null`, and both the
  `unassigned` and `mine` filter cases (20 / 20 passing).
- Added `tests/api/meeting-note-steward.route.test.ts` covering
  reassignment, clearing, malformed payload rejection, and service error
  surfacing (4 / 4 passing). Existing
  `tests/api/project-meeting-notes.route.test.ts` GET test updated to expect
  the steward filter parameter plus a steward field assertion.
- New `tests/e2e/project-meeting-steward.spec.ts` covers default-to-creator,
  reassignment via the dedicated endpoint, clearing, malformed payload
  rejection, the `unassigned` query filter, and the steward block
  visibility in the meeting detail view.

# 2026-08-10 - TASK-356 stewardship Copilot + CI feedback

- CI Quality Core failed on `release:check` because the feature branch was
  shipping product changes without a version bump. Bumped
  `package.json` / `package-lock.json` to `0.38.0` and added a
  `## v0.38.0 - 2026-08-10` entry to `CHANGELOG.md` mirroring the TASK-330
  release-note shape.
- E2E smoke surfaced two regressions introduced by the steward block:
  - `project-meeting-steward.spec.ts` expected a `<h2>` for the note title,
    but the card title is rendered as a `<p>` inside a clickable button.
    Switched the assertion to `getByRole("button", { name: ... })` and
    verified the "Steward / facilitator" label is visible after opening
    the note dialog.
  - `task-329-participant-identities.spec.ts` counted dialog imgs to guard
    against guest names being rendered as avatars. Steward + createdBy +
    updatedBy all add an `<img>` for the same human (now 4 imgs total:
    1 collaborator + 3 owner avatars). Updated the count to 4 with a
    comment explaining the new identity vocabulary.
- Copilot review produced 5 inline comments, all addressed:
  - The steward service now translates the shared
    `meeting-note-action-assignee-invalid` code into a steward-specific
    `meeting-note-steward-invalid` error so client-side error handling
    doesn't have to special-case the meeting-todo vocabulary.
  - The PATCH route now requires an explicit `steward` field — missing
    returns `400 meeting-note-steward-required` instead of silently
    clearing the steward.
  - Added a new route test for the missing-field case, updated the
    existing service test to expect the steward-specific error code, and
    fixed the `unstewearded` → `unstewarded` test name typo.
  - `mapMeetingNoteError` now covers
    `meeting-note-steward-required` / `-invalid` /
    `meeting-note-steward-update-failed` (and continues to map the shared
    `meeting-note-action-assignee-invalid` for safety) so users see
    targeted steward messages instead of the generic fallback.
- Re-ran the local validation baseline: `npm run lint`, `npm test`
  (1050 passed, 2 skipped), `npm run rls:check`, `npm run test:coverage`
  (91.37% stmts / 81.33% branches), and `npm run build` all pass.

# 2026-08-16 - TASK-356 takeover review

- Reviewed PR #429 against the task brief, all five resolved Copilot threads,
  the service/API/UI implementation, and the latest `origin/main`; merged the
  two intervening safe dependency updates into the feature branch.
- Corrected responsibility-filter data flow. The server component had passed
  the active steward and search filters into `listProjectMeetingNotes`, leaving
  the client with only a subset of notes. That made the `All`, `Stewarded by
  me`, and `Unstewarded` counts depend on the current filter and prevented a
  cleared URL-seeded search from restoring excluded notes. The panel now loads
  the complete authorized note set and applies its URL-backed filter locally.
- Added steward-filter-specific empty-state guidance and included the steward
  filter in the panel's active-filter state.
- Corrected `steward=mine` for agent-authenticated API reads. The filter now
  compares against the calling credential instead of its backing human owner;
  added a focused service regression test.
- Relaxed the steward actor CHECK constraint from exactly one surviving FK to
  at most one, matching the existing TASK-330 historical-actor contract. This
  lets `ON DELETE SET NULL` preserve the kind/display snapshot instead of
  failing when a referenced user or credential is deleted.
- Extended the TASK-356 Playwright scenario with two notes so it verifies
  unfiltered responsibility counts, filtered visibility, and restoration of
  the full list after clearing a URL-seeded search.
- Updated `project.md` and TASK-356 status tracking to reflect the delivered
  steward/provenance behavior.
- Local validation after the fixes: lint passed; RLS inventory passed; focused
  meeting-note service/API tests passed (37/37); full Vitest passed (1051/1051,
  2 skipped); coverage passed at 91.37% statements / 81.33% branches; and the
  production build passed. Local PostgreSQL-backed E2E/RLS could not run
  because Docker Desktop was unavailable and the configured database endpoint
  timed out, so those checks are left to the branch CI PostgreSQL service.

# 2026-08-24 - TASK-356 replacement PR review hardening

- Added non-object/null JSON validation to the steward PATCH route and focused
  route coverage so malformed input returns a stable 400 response.
- Exposed trigger-level sizing on the shared assignee chip, applied 44px
  targets to both steward controls, and surfaced mutation errors inside the
  preparation dialog.
- Added the display-safe `app.list_project_meeting_note_actors` projection so
  viewers and editors see accurate active collaborator/agent status even when
  base RLS policies hide other membership and credential rows.
- Focused route, component, and service validation passed (35 tests), along
  with lint and the RLS inventory check. The real PostgreSQL matrix could not
  run locally because its two required RLS database URLs are unavailable; CI
  remains the authoritative database validation.

## 2026-09-01 - ND-365 Calendar event source identity

- Merged validated TASK-327 [PR #450](https://github.com/dorianagaesse/nexus_dash/pull/450)
  after preserving refresh-token metadata, repairing RLS script formatting,
  updating the destination-control E2E contract, and fixing 375 px overflow.
  Final merge commit: `acbab9f`.
- Created NexusDash task `ND-365` (`cmtikk10n000804ktx0lpdi6l`) and moved it to
  In Progress. The task tracks explicit Calendar event provenance and
  per-calendar visual cues as a follow-up to the multi-account foundation.
- Chose color as a supplemental cue only: event cards retain visible calendar
  text or accessible title context, and the event modal names both calendar and
  connected account. Missing/invalid provider colors receive a deterministic
  fallback from a bounded accessible palette.
- Added a read-only event detail mode so every event can expose its source in
  NexusDash without weakening CalendarSource write enforcement.
- Prepared feature release `v0.48.0`; focused API/utility/auth tests, lint, and
  the release policy check passed before full validation.
- Completed the full validation baseline from the `nexus_dash_task365`
  worktree: lint, RLS inventory, 1149 unit/API tests (2 skipped), coverage at
  91.65% statements / 81.32% branches / 92.3% functions / 92.14% lines, and a
  production build.
- Ran the focused ND-365 Playwright spec (multi-source provenance, read-only
  modal, 375 px mobile, desktop light/dark) plus calendar regression specs
  (smoke calendar flow, TASK-327 multi-account, accessible overlays) — all
  passed. The spec targets visible event cards explicitly because mobile day
  cards and desktop all-day chips coexist in the DOM with CSS breakpoint
  visibility.
- Committed as `7fc5d1e` + `942eaba`, pushed
  `feature/nd-365-calendar-event-source-identity`, and opened ready-for-review
  [PR #475](https://github.com/dorianagaesse/nexus_dash/pull/475). Kanban
  task `ND-365` labeled `feature`, still In Progress pending user validation.
- Deployed the branch preview via `deploy-vercel.yml` (run 33503949716,
  `git_ref=feature/nd-365-calendar-event-source-identity`, log evidence shows
  the checkout of that ref) and validated it with the ND-365 spec plus the
  full smoke suite against
  `https://nexus-dash-1hu5kui5q-dorian-agaesses-projects.vercel.app`.
- Copilot's initial review (4 threads) found a view-mode autofocus issue, a
  missing `noopener` on the Google Calendar link, Enter/Space bubbling from
  inner Edit buttons into the event open handler, and the stale
  `openGoogleEvent` name. Fixed in `a4561ad` + `14624f1` (focus, rel, keydown
  target guard on all three card variants, rename to `openEventDetails`),
  replied on every thread, and resolved all four. Full CI (Quality Core,
  Tenant Isolation, E2E Smoke, Container Image) is green on `14624f1`.

## 2026-09-02 - TASK-356 meeting modal readability follow-up

- Merged current `origin/main` into PR #453's published r4 branch and resolved
  conflicts by retaining TASK-356 stewardship relations alongside the new
  multi-account Calendar schema, adopting the current backlog migration, and
  advancing the feature release from `v0.48.0` to `v0.49.0`.
- Replaced the prominent meeting-detail stewardship metadata card with a
  compact participant/member treatment: the steward avatar now carries an
  amber ring and bottom-right crown, with role-specific accessible naming and
  the existing keyboard-operable assignment popover.
- Removed duplicate rendering when the human steward is also a listed meeting
  participant, kept agent and non-participant stewards visible, and retained
  explicit pending, error, inactive-actor, and read-only states.
- Moved created-by, last-edited-by, and updated-time provenance to a subdued
  footer at the bottom of both meeting-detail and preparation modals.
- Validation passed: lint, RLS inventory, release policy, 47 focused
  stewardship component/API/service tests, all 1,167 runnable tests (2
  skipped), coverage at 91.65% statements / 81.32% branches / 92.3% functions
  / 92.14% lines, and the production build with documented local-only email
  delivery and signing-secret settings.
- Split the shared invalid-assignee error from steward-specific wording, fully
  addressing Copilot's remaining PR #453 review comment before handoff.
- Smoothed the follow-up interaction by removing facilitator dropdowns from
  meeting detail and preparation. Eligible project-member participant chips
  now act as accessible pressed-state toggles; the active chip retains its
  amber border and crowned avatar, and a second click clears stewardship.
- Kept external guests read-only because stewardship does not grant project
  access, while legacy agent or non-participant stewards remain visible and
  clearable in meeting detail.
- Added component coverage for member toggle/clear behavior and guest
  ineligibility, then updated the TASK-356 Playwright flow to exercise the same
  assignment and clearing interaction. Focused tests (12), all 1,168 runnable
  tests (2 skipped), coverage at 91.65% statements / 81.32% branches / 92.3%
  functions / 92.14% lines, and the targeted browser spec pass; lint, the RLS
  inventory, and the production build also pass against the documented local
  PostgreSQL environment.
- Applied the final steward-chip polish: removed the avatar's inner border,
  moved the crown to the top-left of the complete identity chip, removed the
  instructional helper sentence, and added explicit pointer and accessible
  `Steward` / `Make steward` tooltips for editable member participants.
- Deferred external-participant stewardship because external participants are
  currently JSON identity snapshots with no stable project actor ID, while the
  stewardship relation requires a durable human membership or agent
  credential. Tracking this as a separate model/API/UI follow-up avoids
  conflating responsibility with project access.
- Created NexusDash backlog task `ND-396` (`cmtkgcidl000304jjasl8vshc`),
  "External meeting participants as meeting-note stewards," with acceptance
  criteria for durable guest identity, access neutrality, filters, lifecycle,
  realtime behavior, migrations, and UI/test parity; related it to TASK-356
  when the source task was available through the agent API.
- After explicit user approval to merge PR #453, refreshed the branch onto
  `origin/main` at `46688cf`. Application code merged cleanly; reconciled the
  two tracking conflicts by retaining TASK-356 as the active delivery brief
  and preserving TASK-348's release notes as `v0.49.0`.
- Advanced TASK-356 to `v0.50.0` because current `main` had already published
  `v0.49.0`, avoiding two independently merged product changes sharing one
  release identity.
- Post-reconciliation validation passed: release policy, lint, RLS inventory,
  1,177 runnable tests (2 skipped), coverage at 91.52% statements / 81.57%
  branches / 92.3% functions / 92.01% lines, production build, and the focused
  TASK-356 Playwright stewardship flow.

## 2026-09-02 - ND-387 Nexus Dash task-authoring quality contract

- Corrected ND-376 through ND-386 with the canonical `feature` label, added an
  explicit rationale where needed, and removed dependency-list prose while
  preserving the live Related Tasks relationships.
- Created ND-387 with the `docs` label to track the repository guidance change.
- Documented the minimum task-authoring contract in `agent.md`: duplicate
  check, outcome-oriented title, rationale, work-type label, testable acceptance
  criteria, focused scope, Related Tasks dependencies, and API read-back.
# 2026-09-05 - ND-397: Constrain long task comments with expand/collapse

- Onboarded: read agent.md/project.md/README.md/tasks briefs; verified ND-397
  on the Nexus Dash board (feature label, Backlog), the user-assigned task for
  this session. Multi-agent rule applied: created worktree
  `../nexus_dash_task397` from `origin/main` (1daffc0) on
  `feature/nd-397-comment-expand-collapse`; the root checkout's uncommitted
  ND-421 work was left untouched (that agent subsequently committed and pushed
  it from the root checkout).
- Root-caused local quirk: `.config/.nd-nexus-dash.env` is UTF-16LE; decoded
  with iconv before sourcing. Moved board card ND-397 to In Progress via
  `POST /api/projects/{id}/tasks/{id}/status` `{"status":"In Progress"}`.
- Implemented `components/kanban/task-comment-body.tsx` (reusable comment body
  presentation: consistent 7.5rem collapsed cap, measured overflow via
  `lib/comment-body-overflow.ts`, accessible `Show more`/`Show less` toggle
  with `aria-expanded`/`aria-controls`, shown only when the rendered body
  overflows) and wired it into the task detail modal thread in
  `components/kanban/task-detail-modal.tsx`, the only surface rendering full
  comment bodies today.
- Added component coverage (short/no control, long collapsed, expand,
  re-collapse, generic vs authored aria labels), a unit test for the overflow
  measure, and `tests/e2e/nd-397-comment-expand-collapse.spec.ts` for
  real-browser collapsed/expanded behavior with keyboard activation.
- Validation so far on the worktree (local Postgres on 127.0.0.1:5433
  container `nexus_dash_task397-postgres-1`, migrations applied): lint clean;
  full vitest suite 1,225 passed / 2 skipped; coverage and production build
  re-run after the 0.53.0 bump (first coverage/build pass raced the version
  bump and failed on an empty package.json read, transient). Release advanced
  0.52.0 -> 0.53.0 (`release:version -- feature`) with a CHANGELOG Unreleased
  entry. rls:check/release:check pending; focused Playwright run pending.
- Commit `ee3feae` pushed; PR to be opened referencing ND-397.

# 2026-09-06 - TASK-337 (ND-178): First-class project actor identity

- Onboarded: read agent.md/project.md/README.md and the board card ND-178
  (cmth7h25c006504jurvwtrlrk, project cmteshp27000004jic3pr6wy4) on
  `feature/nd-178-project-actor-identity` from `origin/main` (2e1722b,
  v0.53.0). No GitHub issue exists; the PR carries the ND-178 reference.
- Confirmed duplication: `lib/meeting-todo-actor.ts` was byte-identical to
  `lib/context-card-actor.ts` apart from prefixes, and the two actor services
  shared ~95% logic; agent task mutations persisted only the credential
  owner's user id, losing the acting agent.
- Implemented the canonical contract `lib/project-actor.ts` +
  `lib/services/project-actor-service.ts` (kind/status/reference vocabulary,
  registry building with first-wins dedupe, assignable resolution,
  `resolveProjectMutationActor`), then re-based the meeting-todo and
  context-card actor modules onto it as delegating shims preserving export
  surface, per-domain registry loaders (Prisma read vs
  `app.list_project_context_card_actors`), and error codes — consumer files
  stayed zero-diff and all 29 prior actor tests passed unchanged.
- Schema + migration `20260906100000_task337_project_actor_identity`: nullable
  `createdBy/updatedByCredentialId` + `Label` (VarChar 80) on Task with
  indexed `ON DELETE SET NULL` FKs modeled on the TASK-307 comment pattern.
- Attribution: all task mutation write sites (create, reorder, status,
  archive, unarchive, update) resolve the acting credential at write time via
  `resolveTaskAgentAttribution` and snapshot id + trimmed label; a credential
  row missing at write time degrades to human-only attribution (FK guard);
  rename/revocation never rewrites past rows.
- Author records: `lib/task-author.ts` maps task authors to the TASK-307
  human/agent vocabulary; task payload mapping and the agent API GET task
  response now surface `createdBy`/`updatedBy` with `kind`, credential id,
  label, and owner.
- Coverage added: `tests/lib/task-author.test.ts` (7 mapping cases) and
  `tests/lib/project-task-service-attribution.test.ts` (3 service-level
  create scenarios: human null attribution, agent snapshot with trimming,
  missing-credential degradation). Full task/actor route+lib set: 114 passed
  (11 files).
- Local test quirk resolved: `.env` sets NODE_ENV=development which disables
  the rls-context test bypass; correct runner is
  `NODE_ENV=test node --env-file=.env ./node_modules/vitest/vitest.mjs run`.
- Release advanced 0.53.0 -> 0.54.0 (`release:version -- feature`) with the
  `## v0.54.0 - 2026-09-06` CHANGELOG entry; ADR entry recorded in
  `adr/decisions.md`.
- Validation baseline green on the final tree: lint, rls:check,
  release:check, unit tests 1235 passed / 2 skipped, coverage thresholds,
  production build, `git diff --check`, and the real-PostgreSQL RLS matrix
  after applying migration `20260906100000_task337_project_actor_identity`
  to the local container (port 55432). Local build quirk: root `.env`
  targets Supabase with equal DATABASE_URL/DIRECT_URL (rejected by the
  production host rule) and lacks the Google token encryption key, so the
  build was validated against the local Postgres with a transient
  `.env.production.local` that was removed afterward.
- Committed in five logical commits (`872d65c` schema+migration, `bb681d3`
  canonical actor contract, `95c82a4` attribution + author mapping, `417db51`
  coverage, `dadeea4` version+docs) plus `e8b9136` task-brief status; pushed
  and opened PR <https://github.com/dorianagaesse/nexus_dash/pull/489>
  referencing ND-178. Board card ND-178 description updated with the PR
  link; card remains In Progress until merge.
- Copilot review round handled: initial review completed (20/21 files) with
  zero inline comments and a "Needs a closer look" meta verdict driven by
  migration/scope breadth, so there were no threads to triage or resolve;
  CI checks all green (Quality Core, E2E Smoke, Tenant Isolation RLS,
  Container Image). Clean review state; awaiting merge.
- Review follow-up: rebased PR #489 onto `origin/main` at `633278e` (ND-408),
  reconciling the shared v0.54.0 release notes while preserving the current
  ND-408 brief. Fixed the initial Kanban load to map task authors through
  `mapTaskAuthorRecord`, so a page reload retains an agent credential's label,
  avatar, kind, and owner instead of reverting to its human owner. Added the
  initial-load regression test and service tests for agent attribution on
  reorder, status, field update, archive, and unarchive mutations.
- Follow-up validation: lint, RLS inventory, documented full Vitest command
  (1,297 passed / 2 skipped), coverage (92.93% statements, 82.94% branches,
  93.83% functions, 93.25% lines), real PostgreSQL RLS setup/matrix against
  the local port-55432 container, and a production build with local database
  plus transient required runtime placeholders all passed. The plain `npm
  test`/build commands remain unsuitable with this machine's remote `.env`
  because it omits test DB loading and violates the production remote-URL
  split guard; no repository behavior was changed for that local setup.
- Release reconciliation after current `main` advanced to v0.54.1: ND-178 now
  advances the product version to v0.55.0 with its own changelog entry, rather
  than sharing ND-408's v0.54.0 release.
- UI review follow-up: task-detail `Created by` and `Last updated by` cards now
  render agent authors through the same shared `AgentAvatar` robot treatment as
  agent-authored comments instead of generating a human avatar from the agent
  snapshot seed. Regression coverage asserts both attribution cards use the
  dedicated agent avatar; focused task-author/UI tests (11 tests) and lint pass.

## 2026-09-13 - ND-156 Epic task-count reconciliation

- Claimed live Nexus Dash card ND-156 (`TASK-383`) and moved it from Backlog to
  In Progress before coding. Work used the dedicated worktree
  `nexus_dash_task156` on `fix/nd-156-epic-task-count-refresh`.
- Root cause: Kanban task mutations updated local task state and acknowledged
  project activity locally, while the server-derived Epic panel retained its
  initial snapshot. Saving an Epic happened to call `router.refresh()`, which
  masked the missing task-mutation reconciliation.
- Added a targeted, abortable `/api/projects/{projectId}/epics` refresh after
  successful Epic-visible task mutations and a shared snapshot event consumed
  by the Epic panel and Kanban Epic options. Create, link, unlink, reassignment,
  title/status/order, archive, and unarchive changes now reconcile immediately
  without an Epic edit or full dashboard reload.
- Added unit coverage for mutation relevance, component coverage for applying
  the authoritative snapshot, and a Playwright flow covering create,
  reassignment, unlink, relink, and completion progress without reload.
- Release advanced 0.67.0 -> 0.67.1 with a fix changelog entry. Final validation:
  lint, RLS inventory, release policy, 1,481 unit tests (2 skipped), coverage
  thresholds (93.47% statements / 84.36% branches), production build, and the
  ND-156 browser flow passed. The full 64-case browser suite had 62 pass, 1
  environment-gated skip, and one unrelated meeting-note geometry timing miss
  that passed immediately when rerun in isolation.
- Copilot review follow-up fixed all three findings: drag snapshots now use the
  mapped destination task and normalized source/destination positions, the
  latest Epic snapshot is replayed when the panel mounts after Kanban, and a
  superseded request must still own the project slot before it can publish.
  Focused coverage (24 tests), lint, and the ND-156 Playwright flow pass.
- Merge-forward follow-up: merged `origin/main` at `2db1386`, retaining the
  newer Epic archive/deep-link contract and advancing the fix release to
  v0.72.1. Reconciliation now requests archived Epics for the full panel
  snapshot while Kanban options remain active-only. Focused Epic tests (50),
  lint, release policy, and the production build pass after resolution.

## 2026-09-14 - ND-448 Options menu on the open context card

- Claimed live Nexus Dash card ND-448 and moved it from Backlog to In Progress
  before coding. Work used the dedicated worktree `nexus_dash_task448` on
  `feature/task-448-context-card-menu`.
- Extracted the grid's context card options menu into a shared
  `ContextCardOptionsMenu` component and mounted it in the open card preview
  (context-preview-modal), so Edit and Delete are reachable from the preview
  instead of only from the grid. The preview closes before the existing delete
  confirmation opens (same pattern as task deletion from the task detail modal)
  so dialogs never stack; the first Escape closes the menu and keeps the card
  open while the second closes the preview, and double-click-to-edit on the
  title and body keeps working. The shared menu keeps its existing "Edit" and
  "Delete" labels (the AC's Remove maps to the existing delete confirmation).
- Release advanced 0.73.0 -> 0.74.0 with a feature changelog entry.
- Validation: lint, RLS inventory, release policy, and `git diff --check` clean;
  production build passed. Added component coverage for the preview menu (10
  tests in project-context-panel.test.tsx) and a Playwright flow for edit,
  keyboard access, Escape ordering, delete confirmation, double-click editing,
  and viewer visibility. Full suite `npx vitest run --coverage --testTimeout=20000`
  passed (1,661 passed / 2 skipped; 93.77% statements / 84.71% branches); plain
  `npm test` still trips the pre-existing `tests/scripts/version-policy.test.ts`
  git-spawn timeouts under full-suite load on this machine (file passes 6/6
  isolated). Full Playwright suite on an owned production server (port 3448,
  `CI=1`): 74 passed / 1 skipped, with two unrelated known-flake failures --
  `nd-408-kanban-search-filter.spec.ts:285` (pointer drag under a label filter)
  passed isolated on rerun, and `smoke-project-task-calendar.spec.ts:270`
  (meeting-notes zoom geometry, `inputZoomBottomInset` -4.85px) reproduces the
  pre-existing local nondeterminism already recorded on ND-398/ND-458; neither
  spec's component tree is touched by this diff.
- PR #519 opened ready for review. CI green on the first run: Quality Core,
  E2E Smoke, Tenant Isolation RLS, and Container Image all pass. The Copilot
  review could not run -- both the automatic review and a re-requested one
  returned "the user who requested the review has reached their quota limit"
  -- so there were no review threads to triage; the quota state is flagged on
  the PR and the card for the human reviewer.
- Merge-forward follow-up: merged `origin/main` at `8fa91b4`, picking up
  ND-457's release-boundary versioning (PR #518) and ND-447's context-card
  stewardship removal (PR #521). Dropped the 0.73.0 -> 0.74.0 bump and the
  `v0.74.0` changelog section per the new policy -- product branches carry no
  version metadata and join the next release; the preview and grid now render
  the stewardless projection (Creator and Last edit chips only). Applied
  ND-447's migration (`20260914120000_nd447_remove_context_card_stewardship`)
  to the local database and regenerated the Prisma client. Post-merge
  validation: release policy, lint, and `git diff --check` clean; `npm test`
  fully green (1,656 passed / 2 skipped -- the version-policy timeout flake is
  fixed by ND-457); coverage thresholds met; production build passed; full
  Playwright suite on the owned server 75 passed / 1 skipped with only the
  known local meeting-notes zoom geometry flake (`inputZoomBottomInset`
  -4.85px, unrelated component tree).
# 2026-09-13 - ND-144 screenshot attachments in descriptions and comments

- Moved ND-144 to In Progress and created the dedicated
  `feature/task-144-screenshot-attachments` worktree from `origin/main`.
- Reused the task attachment upload/download pipeline for screenshot paste and
  file selection in task descriptions and task comments. Added responsive,
  keyboard-operable inline previews, progress states, accessible 44 px mobile
  controls, image-only validation for comment previews, and attachment-only
  comments.
- Added an optional `TaskAttachment.commentId` relation so comment screenshots
  remain attached to the exact discussion entry. Binding validates task,
  uploader, unassigned state, image MIME type, project role, and agent scope
  before the comment transaction succeeds.
- Updated the agent OpenAPI contract and added service/route/component/browser
  coverage for ownership rejection, screenshot-only comments, previews,
  removal controls, persistence, paste, upload, and mobile layout.
- Rebased the implementation onto ND-398's rich-text comment composer and then
  onto current `main` at `414effa`. Copilot follow-up scopes asynchronous
  uploads to their originating task, preserves screenshot drafts across edit
  mode, removes duplicate preview rows, documents non-empty attachment arrays,
  and permits editor cleanup only for the actor's own unbound uploads through
  matching service and RLS rules. Removed the disallowed `project.md` edits and
  added direct rich-text paste and attachment cleanup coverage.
- Preview investigation confirmed browser-to-R2 `PUT` requests can be rejected
  before reaching storage when an ephemeral Vercel origin is absent from the
  bucket CORS allowlist. Direct uploads now clean their reserved object and
  retry through the authenticated app upload route for files up to 4 MB, while
  retaining the 25 MB direct path when CORS is available.
- Simplified the comment composer by hiding its rich-text toolbar while keeping
  rich-text rendering and keyboard behavior, and moved draft screenshot
  previews into the bordered input shell. Focused component/client coverage
  passes (84 tests), changed-file lint passes, and the production build compiles
  and type-checks before stopping at page-data collection because this worktree
  has no `DATABASE_URL`.
- CI initially rejected the stale feature-branch version bump after `main`
  introduced release-boundary governance. Restored the shared `0.73.0` package
  version and kept ND-144's product notes under `Unreleased`; version assignment
  remains owned by the release-preparation branch.
## 2026-09-14 - ND-464 titled rich-content links

- Claimed live Nexus Dash card ND-464 and created the dedicated
  `nexus_dash_task464` worktree on `feature/nd-464-titled-links` from
  `origin/main`.
- Centralized titled-link rendering in the shared rich-text presentation used
  by task comments, task descriptions, and context-card descriptions. Markdown
  titles become safe external anchors, while legacy anchors that expose their
  complete URL receive a compact host label.
- Added semantic theme styling, visible keyboard focus, safe new-tab
  attributes, overflow-safe wrapping, and focused rendering tests. Validation
  passed: lint, RLS inventory, 1,668 unit tests (2 skipped), coverage thresholds
  (93.77% statements / 84.71% branches), and the production build using the
  documented local database URL plus non-secret build placeholders. A focused
  Chromium flow also passed at a 375 px viewport across task descriptions,
  comments, and context cards, including focus and horizontal-overflow checks.
- Red-PR follow-up: merged current `origin/main` at `b3abd42` to incorporate
  ND-448's accepted context-card preview changes. Post-merge lint and 41 focused
  component tests pass, and the combined ND-448/ND-464 Chromium flows pass (3
  tests) before refreshing the PR checks.
- Reviewer feedback exposed that plain pasted or typed URLs still stayed raw.
  Added shared plain-URL detection and local hostname-derived titles so links
  are compact in the editor itself and in rendered descriptions/comments,
  including legacy saved content. Focused component coverage now exercises
  load, paste, serialization, adjacent punctuation, and subdomain titles.
- Follow-up styling adds a decorative internet icon, explicit accessible blue
  colors for light/dark themes, no underline, and a pointer hover affordance.
  The CSS-only icon stays out of copied text, accessible names, and stored HTML.

# 2026-12-30 - ND-466 measure task controls in one frame

- After assignment, reloading comments can recenter the desktop dialog between separate layout reads. The failing run measured 98 px from the top while the screenshot showed a 25 px inset.
- The desktop and mobile checks now measure the dialog, title, assignee and both controls together. They retain the 96 px corner band, 36 px minimum target, overlap checks and keyboard interactions.

# 2026-09-16 - ND-466 task modal overflow and close controls top-right

- Moved ND-466 to In Progress and created the dedicated
  `fix/nd-466-kanban-task-controls-top-right` worktree from `origin/main`
  (`b3abd42`).
- Restructured the task detail modal header into a two-row column: the
  status/reference badges and the anchored controls (`data-task-modal-controls`)
  share the header's first row, and the title/assignee block or the edit form
  flows below. Removed the previous layout that placed the controls after the
  assignee row on mobile and absolutely positioned them in edit mode, so long
  titles, badges, and assignee content can no longer displace or overlap the
  controls.
- Overflow actions, close behavior, and the aria-labels other specs drive
  ("Task options", "Close task") are unchanged; the shared options-menu
  component and its submenu hooks are untouched.
- New component suite `tests/components/task-detail-modal-controls.test.tsx`
  (3 tests) asserts the document structure: controls live in the header's top
  row, above and independent of the title and assignee blocks, including while
  editing.
- New e2e spec `tests/e2e/nd-466-task-modal-controls-placement.spec.ts`
  (desktop 1440x900, mobile 390x844) asserts real geometry: both controls sit
  inside the modal's top-right corner band, meet the 36px hit-target floor,
  and never intersect the assignee row or the title; keyboard access (Enter on
  the focused trigger opens the menu) and unchanged Edit/close behavior are
  exercised in the same run. Desktop and mobile screenshots were inspected
  before the temporary capture lines were removed.
- Validation: `npm run lint`, `npm run rls:check`, and `git diff --check`
  clean; `npm test` 1,672 passed / 2 skipped (210 files); coverage thresholds
  met (statements 93.77%, branches 84.71%); production build passed; full
  Playwright suite on an owned production server (port 3557): 80 passed /
  1 skipped (the `preview-auth-isolation` skip is environment-gated), 0
  failures.
- E2E notes: the modal's assignee menu renders the username as the display
  name (`mapTaskPersonSummary` prefers `username` over `name`), so the spec
  reads the username from the database after sign-in and matches the option by
  that text. Escape with the options menu open closes the whole dialog (unlike
  ND-448's context preview, where the first Escape closes only the menu), so
  the desktop test exercises the Edit and Cancel path instead.
- PR #525 opened ready for review. CI green: Quality Gates passes all four
  jobs (Quality Core, E2E Smoke, Tenant Isolation RLS, Container Image) on
  both the `pull_request` run and a dispatched run, plus Check Branch Name.
  The Copilot review could not run: the automatic review and a re-requested
  one both returned the same quota-limit message seen on ND-448's PR #519, so
  there were no review threads to triage; the quota state is flagged on the PR
  and the card for the human reviewer.
- Note: the `pull_request`-triggered Quality Gates run did not queue promptly
  after PR creation (ND-464's branch hit the same delay); a manual
  `workflow_dispatch` run was started for immediate CI signal, and the
  `pull_request` run landed green shortly after.

# 2026-09-17 - ND-464 inline-link line-break fix (PR #524 follow-up)

- Fixed the follow-up bug on PR #524: a typed comment like
  "XXX <link> YYY" rendered with paragraph breaks before and after the link.
- Root cause: `wrapRootLevelTextNodes` in `lib/rich-text.ts` flushed bare
  root-level text before any root-level tag, so editor output that keeps text
  and the anchor as bare root nodes (`XXX <a>…</a> YYY`) was rewritten to
  `<p>XXX</p><a>…</a><p>YYY</p>`, manufacturing the breaks.
- The wrapper now tracks block depth and accumulates root-level inline runs
  (text plus inline elements and their nested markup) so surrounding text and
  the link share a single `<p>`; block elements and whitespace-only root nodes
  are unchanged, and the string-based implementation still runs in the Node
  server runtime used by the services.
- Regression coverage: four new unit tests in `tests/lib/rich-text.test.ts`,
  a new component test in `tests/components/rich-text-content.test.ts`, the
  server-runtime test that had codified the split output now asserts the
  single-paragraph shape, the meeting-note budget test expects the canonical
  `<p><strong>…</strong></p>` on write, and a new e2e case types
  "XXX https://mail.google.com YYY" through the kanban comment composer and
  asserts one rendered paragraph plus canonical stored HTML.
- Decision: previously stored split output is not repaired because the split
  emptied the original whitespace; new writes are canonicalized and rendering
  re-coerces, so only fresh content benefits.
- Validation: lint, RLS inventory, `git diff --check` clean; full vitest
  1,692 passed / 2 skipped (210 files) under pinned Node 20.19.5 (the local
  Node 25 default shows 19 pre-existing jsdom localStorage failures in
  untouched suites); coverage thresholds met (statements 93.77%, branches
  84.38%, functions 95.39%, lines 94.07%); production build passed; focused
  Playwright ND-464 plus ND-398 flows (5 tests) green.
- Note: Chrome contentEditable serializes a typed space directly after an
  inline link as a non-breaking space, so the e2e stored-HTML regex tolerates
  any whitespace at that position.

# 2026-09-17 - ND-396 external participants as meeting-note stewards

- Moved ND-396 to In Progress and created the
  `feature/nd-396-guest-meeting-stewards` worktree from `origin/main`.
- Extended TASK-356 stewardship to external meeting participants through the
  ND-376 name-keyed contract: `setProjectMeetingNoteSteward` resolves
  `{ kind: "participant", id }` against the note's stored external
  participants (case/whitespace-insensitive) and snapshots the canonical
  display name. No schema or RLS change was needed because the `participant`
  actor kind and the TASK-356 steward CHECK constraint already permit it.
- Added `getMeetingParticipantActorReference` / `isMeetingParticipantActor`
  bridges so the prepare-dialog picker, note-detail chips, steward filter,
  and Backspace removal handle guests and members through one identity
  vocabulary. The prepare dialog limits guest steward toggles to
  already-saved participants because a freshly typed guest has no durable key
  until the note is saved.
- Guest stewardship stores a snapshot with both foreign keys null, so it
  grants no project membership, read access, notifications, or todo
  assignment. Renaming or removing the participant leaves the steward
  visible as inactive with the member-parity "Needs reassignment" affordance
  instead of silently orphaning it.
- Coverage: service tests (guest assign, canonical name, rejection of
  non-participants, rename/removal lifecycle, filter counts), steward route
  test, picker component tests (member and guest toggles, eligibility gating,
  X and Backspace removal), panel component tests (guest toggle round trip,
  read-only viewer chip, filter counts), and a Playwright guest flow through
  rename and removal.
- Validation: `npm run lint`, `npm run rls:check`, full unit suite
  (207 files / 1687 tests), coverage thresholds met, production build, and
  the Playwright suite (78 passed, 1 skipped). The one failure,
  `password-recovery.spec.ts` "forgot-password request creates reset token",
  is a pre-existing local-environment failure: it reproduces on the `main`
  checkout, where both password-recovery tests fail for the same reason.
  `git diff --check` stays clean.

# 2026-09-18 - ND-137: Projects hub copy refinement

- Claimed live Nexus Dash card ND-137 (external UX feedback task TASK-363,
  `cmth7eriu002q04ju2d13ivrk`) and moved it to In Progress. Built in the
  dedicated `../nexus_dash_task137` worktree on
  `feature/nd-137-projects-page-copy-refinement` from `origin/main` at
  06d15e5 (v0.73.0).
- Validity check before implementation: the feedback still applies. The
  `/projects` hub restated "project" in all five flagged surfaces (badge
  "Project management", headline "Project workspace", CRUD subhead, "Create
  project" CTA, empty state with the noun twice); none of the involved files
  had been touched since TASK-091.
- Keyed the new copy off the card's own example composition (headline
  "Projects" + value-proposition subhead + "Create project" CTA +
  empty-state next step): dropped the redundant "Project management" badge
  (and mirrored the removal in the `loading.tsx` skeleton), headline now
  "Projects", subhead now "Plan, track, and deliver work in one place.",
  and the empty-state description now "Create one to start managing tasks
  and resources." while its title keeps the status-only "No projects yet".
  Each remaining instance of the noun adds new information; the "Create
  project" CTA label stays because the card example sanctions it and the
  modal title/primary-button differentiation belongs to its own task
  (TASK-364 / ND-138).
- The global sidebar tagline "Project workspace" is out of scope here; it
  belongs to the own task covering sidebar workspace label deduplication.
- Validation: `npm run lint`, `npm run rls:check`, `npm test` (208 files /
  1710 tests passed, 2 skipped), `npm run test:coverage` (thresholds met),
  `npm run build`, `git diff --check` clean. Full local Playwright run on a
  verified own production server (port 3429, PID cwd checked): 88 passed /
  1 skipped / 3 failed. All three failures are in specs untouched by this
  branch diff (project-dashboard kanban pointer drag, titled-link focus,
  meeting-note zoom geometry) and match the documented local flake
  families: the nd-464 focus test passed on isolated rerun, and the two
  that reproduced in isolation (nd-408:285 drag order off by one slot;
  smoke:445 zoom-box overshoot of 3.4px/2.4px) ran while several sibling
  worktrees were executing builds and Playwright suites concurrently on
  this machine. CI E2E Smoke is the authoritative gate.
- Visual check: a temporary Playwright capture (removed before commit)
  confirmed the empty-state and populated hub render with the new copy in
  an authenticated browser session.

# 2026-09-18 - ND-132 sidebar workspace label deduplication

- Claimed live Nexus Dash card ND-132 (`cmth7ehf6002b04ju3dx9n7nq`) from the
  External UX feedback refinement epic and built it in the dedicated
  `../nexus_dash_task132` worktree on
  `fix/nd-132-sidebar-workspace-label-dedup`, branched from `origin/main` at
  06d15e5 and merge-forwarded to 64d055c before validation.
- Re-verified the 2026-08-31 external feedback against the current app before
  implementing: the desktop sidebar still showed the "Project workspace"
  brand subtitle together with the "Workspace" nav section label, so the
  reported duplication was still real. Related TASK-322 and TASK-334 are done
  but neither removed it.
- The brand secondary line now surfaces build info instead of repeating the
  navigation label: `AuthenticatedAppShell` passes the app metadata summary
  (`versionLabel`, `environment`, `diagnosticLabel`) to the client shell,
  which renders the clean product version in mono type plus a capitalized
  environment qualifier outside production (`v0.73.0 · Preview`); the full
  "version | environment | build sha" diagnostic label is the hover title.
  The brand row, alpha badge, and the single remaining "Workspace" section
  label are unchanged. No schema, service, or RLS change.
- AC3 review: the only other user-visible "Workspace" label is the
  `/projects` page heading ("Project workspace"), a page title rather than
  navigation chrome, and it no longer duplicates the sidebar after this
  change; it is kept. Privacy-page copy and email templates use "workspace"
  as prose only.
- Coverage: shell component tests assert the version line with the
  preview-qualifier shown, the production qualifier hidden, and the
  diagnostic title, plus the absence of the old subtitle; the existing e2e
  alpha-disclosure test now also asserts the desktop brand line carries a
  version and no shell repeats "Project workspace".
- Validation: `npm run lint`, `npm run rls:check`, full unit suite (208 files
  / 1711 tests passed, 2 skipped), coverage thresholds met (statements
  93.77%, branches 84.38%, functions 95.39%, lines 94.07%), production build,
  `git diff --check` clean, and the full local Playwright suite on an own
  verified server (port 3132, `CI=1`): 91 passed / 1 skipped / 0 failed.
- Flake note: the first full-suite run under machine load hit two
  pre-existing local flakes that touch no files in this diff -
  `nd-408-kanban-search-filter.spec.ts` pointer-drag ordering and the
  `smoke-project-task-calendar.spec.ts` meeting-notes zoom geometry
  (inputZoomBottomInset -8.4px, the known local sub-pixel flake from the
  ND-398/ND-446 record). Both re-passed on the same build (drag 3/3 via
  repeated isolated runs, smoke 2/2), and the clean full-suite rerun above
  confirms it. CI Quality Gates already passes the full suite at the base
  commit.
- Copilot review: subject to the known quota limit, so the PR carries the
  validation evidence for manual review instead of an automated review.
- CI note: the first Quality Gates run on the branch failed the E2E job on
  the pre-existing `authenticated-app-shell.spec.ts` detour test (#4), whose
  first sidebar assertion could not see the desktop navigation for 10s. Root
  cause is a race unrelated to this diff: the test opens
  `/projects/<id>?taskId=...`, and the task dialog auto-opens from a client
  mount effect; while it is open, the Radix dialog foundation marks the app
  shell `aria-hidden="true"` (hideOthers), so role-based locators match
  nothing inside the sidebar. Verified with a temporary diagnostic spec
  (removed afterwards, tree unchanged): `page.goto` resolved at ~729ms, the
  dialog opened at ~1036ms, and with the dialog open the sidebar link was
  absent from the accessibility tree while the CSS locator still found it
  carrying `aria-current="page"`; closing the dialog restored the role
  match. The same test passed on the base commit's CI and in all local
  runs, and a rerun of the failed job (`gh run rerun --failed`) finished
  green across all four jobs.

# 2026-09-18 - ND-135: Feedback diagnostics copy clarity

- Claimed live Nexus Dash card ND-135 (external UX feedback task TASK-361,
  `cmth7enft002k04ju2dnu5pt6`) and moved it to In Progress. Built in the
  dedicated `../nexus_dash_task135` worktree on
  `fix/nd-135-feedback-diagnostics-copy`, branched from `origin/main` at
  dfd5f15 (v0.73.0).
- Validity check before implementation: the feedback still applies. The
  diagnostics help text still read exactly the copy quoted in the card
  ("Browser, screen size, language, and time zone. No page content,
  cookies, or form data.") and the file was untouched since TASK-333. No
  privacy/feedback FAQ entry exists anywhere in the product, so the card's
  AC2 surface was tightened from the non-existent "FAQ entry" to the public
  privacy policy page (added later by TASK-407), the product's only privacy
  reference surface, before implementation started.
- Dialog copy now reads "Adds your browser, screen size, language, and time
  zone to the report. No page content, cookies, form data, or identifiers."
  - the sentence is explicitly bound to the report, which addresses the
  reviewer concern about collection elsewhere, and adds the missing
  "identifiers" exclusion.
- The privacy policy "Information we collect" section gained a feedback
  bullet listing what a report includes (message, account details, page,
  optional diagnostics) plus the same exclusion list: "Diagnostics never
  include page content, cookies, form data, or identifiers."
- Coverage: the dialog component test asserts both new sentences, and a new
  Playwright test in `privacy-policy.spec.ts` locks the privacy bullet and
  its exclusion list.
- Validation: `npm run lint`, `npm run rls:check`, `npm test` (211 files /
  1737 tests passed, 2 skipped), `npm run test:coverage` (thresholds met:
  statements 93.78%, branches 84.46%, functions 95.42%, lines 94.08%),
  `npm run build`, full local Playwright suite on an own verified production
  server (port 3135, listener PID checked against this worktree, `CI=1`):
  96 passed / 0 failed, `git diff --check` clean. No schema, service, or RLS
  change.
- Copilot review: not expected (project owner reports the Copilot quota is
  reached); the PR carries the validation evidence for manual review
  instead.

# 2026-09-18 - ND-484: Task modal footer action redesign

- Claimed Nexus Dash card ND-484 (GitHub issue #532 attached), moved to In
  Progress. Built in `../nexus_dash_task484` on
  `feature/nd-484-task-modal-footer-actions`, branched from `origin/main`
  at a2a5d45.
- One visual language now covers the footer actions in all three flows:
  the dismissals (view-mode Close, edit-mode Cancel, create-dialog Cancel)
  share the `outline` variant -- 1px `--input` border, `--background`
  fill, foreground label, shared radius -- and the primary action (Save
  changes / Create task) stays the only filled, inverted surface in its
  row (`default` variant).
- Deleted the `mobile-inverted` and `mobile-inverted-outline` cva variants
  added as ND-465 review follow-ups; no other call sites existed. The
  task-modal footer is always padded (`px-6 pb-6 pt-4`) under its top
  border, so the full-bleed view-mode Close bar and the desktop borderless
  ghost Cancel are gone.
- Breakpoint/flow treatment (AC3, intentional): mobile sheets stack
  full-width with the dismissal above the primary (`flex-col-reverse` over
  DOM order primary-then-dismissal); desktop rows are inline, auto-width,
  left-aligned `[primary][dismissal]` with the same 8px gap. The view-mode
  Close keeps its full-width dismissal stance at every width -- it is the
  footer's only control and this preserves the ND-465 close-bar affordance
  -- now outlined and padded instead of full-bleed ghost. Edit and create
  footers are structurally identical.
- Behavior unchanged: the five ND-465 semantics tests (draft discard,
  no-persist, focus return, keyboard activation, mobile tap) pass
  unmodified.
- Coverage: the two ND-465 theme tests that encoded the old look
  ("dismissals stay ghost on desktop across themes", "dismissals invert
  with the theme on mobile") were superseded by the new
  `tests/e2e/nd-484-task-modal-footer.spec.ts`: three tests assert the
  shared outlined treatment plus only-filled-primary across view, edit,
  and create in both themes, the settled geometry (desktop inline
  auto-width; mobile full-width stacked), and the hover accent fill that
  stays on the theme's side of the palette. Geometry reads wait for the
  dialog entrance animation via `getAnimations` (mid-flight reads mixed
  scales between boxes: a settled footer next to a 0.967-scaled button);
  hover reads poll the raw fill because idle and hover sit on the same
  luminance side.
- Screenshot verification (AC6): 36 shots via a temporary harness (view,
  edit, create x desktop 1440x900 / mobile 390x844 x light/dark, captured
  before and after the redesign for comparison). All 12 after-shots show
  the settled shared treatment. Harness and shots live in the worktree's
  gitignored `.tmp/`, not committed.
- Local env note for the full suite on a fresh worktree: `.env` needs
  `OUTBOUND_EMAIL_DELIVERY_MODE=disabled` (a local `next start` counts as
  live production, so password-reset attempts real Resend delivery with a
  placeholder key and the service deletes the token when the send fails)
  and `TRUSTED_ORIGINS=http://127.0.0.1:3484` (production origin
  resolution throws without it, so forgot-password short-circuits before
  creating a token). Both are gitignored local config; with them the full
  suite is green.
- Validation on an own verified production server (port 3484, listener
  PID checked against this worktree): `npm run lint`, `npm run
  rls:check`, `npm test` (211 files / 1737 tests passed, 2 skipped),
  `npm run test:coverage` (thresholds met: statements 93.78%, branches
  84.46%, functions 95.42%, lines 94.08%), `npm run build`, full local
  Playwright suite 97 passed / 1 skipped / 0 failed, `git diff --check`
  clean. No schema, service, or RLS change.
- Copilot review: not expected (project owner reports the Copilot quota is
  reached); the PR carries the validation evidence for manual review
  instead.

# 2026-09-18 - ND-486: Privacy policy entry point in account settings

- Claimed ND-486, the follow-up from the ND-135 privacy-copy thread (GitHub
  issue #541): the public policy page (/privacy) was linked only from the
  signed-out homepage footer, so signed-in users had no in-app entry point.
- Placement per the project owner's steer ("live in user Settings"): a muted
  "Privacy policy" link in the shared `AccountSettingsShell` footer, so both
  Settings tabs (Calendar and Developer) render it, instead of only the
  Calendar tab's About card. No copy added beyond the link label.
- Implementation: `components/account/account-settings-shell.tsx` renders an
  `inline-flex min-h-11` muted link to `/privacy` under a `border-t` divider
  after the tab content; styling follows the existing muted outline-link
  convention (`text-muted-foreground` -> `hover:text-foreground
  hover:underline`).
- Coverage: new `tests/components/account-settings-shell.test.tsx` asserts
  exactly one `/privacy` link with the "Privacy policy" label on the Calendar
  tab and its presence on the Developer tab; a new authenticated Playwright
  test in `user-hub-navigation.spec.ts` signs in, opens Settings, clicks the
  link, and asserts the `/privacy` URL and policy heading.
- Validation: `npm run lint`, `npm run rls:check`, `npm test` (212 files /
  1739 tests passed, 2 skipped), `npm run test:coverage` (thresholds met:
  statements 93.78%, branches 84.46%, functions 95.42%, lines 94.08%),
  `npm run build`, full local Playwright suite on an own verified production
  server (port 3146, listener PID checked against this worktree, `CI=1`):
  97 passed / 1 skipped / 0 failed, `git diff --check` clean. No schema,
  service, or RLS change.
- Visual check: dark-theme 768px walkthrough screenshot shows the link at the
  bottom of the settings column, unobtrusive under the About card.
- Copilot review: not expected (quota reached per the project owner); the PR
  carries the validation evidence for manual review.
# 2026-09-18 - ND-134 account Settings Developers collapsible sections

- Claimed live Nexus Dash card ND-134 (`cmth7elgk002h04jucytspvdw`) from the
  External UX feedback refinement epic and built it in the dedicated
  `../nexus_dash_task134` worktree on
  `feature/nd-134-account-settings-developers-sections`, branched from
  `origin/main` at dfd5f15 and merge-forwarded past a2a5d45 (ND-135, PR
  #540) before handoff.
- Unlike ND-133 and ND-153 (closed as outdated the same day), the card
  premise held at HEAD: `/account/settings/developers` still mixed
  full-width cards with side-by-side `xl:grid-cols` pairs and had no
  disclosure pattern, so the task was implemented normally.
- New shared client component `AgentOnboardingSection`: a Card whose header
  toggle button carries `aria-expanded`/`aria-controls` (stable `useId`) and
  an up/down chevron, with the body kept mounted and hidden via the `hidden`
  class when collapsed, matching the page-level epic panel disclosure idiom
  (min-h-11 target, hover surface, focus-visible ring).
- The account surface is now one uniform single-column stack: "Where
  credentials live" is the first section and open by default; every guide
  section is collapsed; the three intro mini-cards are folded into a
  dedicated "How agent access works" section so no disclosure hides an
  empty body. Guide copy and code examples are defined once and rendered by
  two paths: the unchanged flat grid on the public `/docs/agent/v1` page
  (no `collapsible` prop) and the collapsible stack on the settings page.
  Consequence: the Quickstart "Rendered docs"/"OpenAPI JSON" buttons moved
  from the card header into the section body (same buttons, one source).
- Tests: component tests for the disclosure semantics (collapsed default +
  matching aria-controls id + `hidden` class; open default renders no
  `hidden`), a guide test asserting collapsible mode has no `xl:grid-cols`
  and every section starts collapsed, a flat-mode assertion that no
  aria-expanded leaks onto the docs page, and page-test assertions that the
  account surface renders exactly one open first section. New e2e spec
  `nd-134-account-developers-sections.spec.ts` (3 tests, all green in the
  full local run): only the first section open in one column with no
  `xl:grid-cols` present, toggle click reveals/hides the region, and the
  hosted docs surface stays flat.
- Validation: `npm run lint`, `npm run rls:check`, full unit suite (212
  files / 1742 tests passed, 2 skipped), coverage thresholds met
  (statements 93.78%, branches 84.46%, functions 95.42%, lines 94.08%),
  production build (BUILD_ID BCSy-VIfam7B1JmoQ4qZ6), and the full
  Playwright suite on an own verified production server (port 3134, PID
  cwd checked, `NEXUSDASH_TEST_RLS_CONTEXT=enabled`): 97 passed / 1 skipped
  / 1 failed. The single failure is the documented local
  `inputZoomBottomInset` geometry flake in
  `smoke-project-task-calendar.spec.ts:452` (meeting-notes flow) with
  varying overshoots (-8.42px, -4.86px) and 1/3 repeats passing on the
  identical build; the spec shares no files with this diff. No schema,
  service, or RLS change.
- Copilot review: not expected (project owner reports the Copilot quota is
  reached); the PR carries the validation evidence for manual review
  instead.
- Review polish (owner request): the guide's `CodeBlock` was the only scroll
  container on this surface, so it now carries the project's slim scrollbar
  treatment (`SLIM_SCROLLBAR_CLASSES`, copied from
  `meeting-todo-assignee-chip.tsx`; the same string is inlined in
  `task-detail-modal.tsx`): 8px rounded thumb in
  `rgba(148,163,184,0.52)` over a transparent track via the
  `::-webkit-scrollbar` arbitrary variants, plus `scrollbar-width: thin` and
  `scrollbar-color` for the standard path. Verified in a real browser
  (`next start` on port 3134, 375px viewport, real Chromium without
  Playwright's `--hide-scrollbars` default): 8px rendered scrollbar, rounded
  translucent thumb visible on the dark `bg-slate-950` block, layout gutter
  accounted for. Component test now asserts both standard properties are
  present on the `pre`; no markup or copy changed.
- Second merge-forward: `origin/main` advanced to e3281a1 (ND-486, PR #543,
  privacy policy entry in account settings). The only conflict was the
  journal.md append again, resolved the same way (main's file, then this
  entry re-appended); ND-486's component change, page test, and e2e spec
  merged cleanly. Re-validated on the merged tree: `npm run lint`,
  `npm run rls:check`, full unit suite (213 files / 1744 tests passed, 2
  skipped), production build - all green. Merge commit 8011df1.

## 2026-09-19 - ND-484 revision: uniform footer split at every breakpoint

- Product-owner review of the open PR asked for one layout rule instead
  of the breakpoint-specific treatment: the Close control should take the
  whole footer width, and a two-button row should divide the footer in
  two. Confirmed via question that the even split applies on mobile as
  well -- the stacked mobile rows are gone.
- Implementation: the edit row and the create row are now a single
  `flex w-full gap-2` row with both buttons `flex-1` (even halves); the
  view-mode Close is `w-full` unconditionally. The responsive
  `flex-col-reverse sm:flex-row` geometry and the `w-full sm:w-auto`
  breakpoint switches are gone; every width renders `[primary][dismissal]`
  as 50/50 halves separated by the 8px gap.
- Save changes / Create task already rendered the theme-inverted fill
  (dark on light, light on dark) through the `default` variant -- the
  existing spec assertions confirmed it, so no change was needed there.
- Spec: the geometry test now asserts the uniform rule at desktop AND
  mobile via shared helpers -- a lone control spans the footer's content
  width (padding-inset on both sides, 40px tall); a two-button row is one
  row with the dismissal after the primary, the 8px gap, and both halves
  at `(contentWidth - 8) / 2`.
- Screenshot verification: 36 fresh shots (tag `rev2`) across
  view/edit/create x desktop/mobile x light/dark; all show the even split
  (mobile included) and the full-width Close. Same PR branch, revision
  commit on top of the original.
- Validation rerun on the port-3484 production server: `npm run lint`,
  `npm run rls:check`, `npm test` (1737 passed, 2 skipped),
  `npm run test:coverage` (93.78/84.46/95.42/94.08, thresholds met),
  `npm run build`, full Playwright suite 97 passed / 1 skipped / 0
  failed, `git diff --check` clean.
- Env gotcha found while rerunning the unit suite: sourcing the worktree
  `.env` exports the e2e-server-only `TRUSTED_ORIGINS` and
  `OUTBOUND_EMAIL_DELIVERY_MODE` into vitest, which flips origin/email
  paths and fails 8 route tests (auth-google x2, auth-google-callback,
  home-auth-actions x2, project-sharing x2, account-profile) with
  `http://localhost:3000` vs `http://127.0.0.1:3484` mismatches. Unset
  both before `npm test`; they are only needed by the manually started
  production server used for e2e.
- Local run note: after the 2026-09-19 machine/Docker restart the shared
  Postgres container (`nexus_dash_task448-postgres-1`, hosting 5432) was
  stopped; the e2e server also had to be restarted because the previous
  day's `next start` (PID 26884) had survived its TaskStop and held
  port 3484.

## 2026-09-19 - ND-484 revision 3: full-bleed inverse action strip

- Second product-owner review asked to try: Close with the inverse color,
  taking the whole horizontal bottom space of the task modal, no padding
  around it -- touching the edges -- and two-button views split in half.
- Implementation in both dialogs (task detail modal + create task dialog):
  footer padding removed (`p-0`), so the action row touches the dialog
  edges; the view-mode Close drops its variant and becomes the inverse
  (`default`) full-bleed bar (`w-full rounded-none`); the edit/create rows
  are one `flex w-full` row with both actions `flex-1 rounded-none` and no
  gap, the dismissal keeping a 1px leading divider (`border-0 border-l`) as
  its seam. Error banners keep an inner margin (`mx-6 mt-4`). DialogContent
  already clips overflow, so the square strip corners follow the dialog's
  rounded corners.
- Spec rework: geometry helpers now assert the strip rule -- a lone control
  matches the footer box (width, left edge, flush under the 1px top border,
  flush to the bottom edge, 40px tall); a two-button row asserts exact
  halves of the footer width, one shared seam with no gap, flush
  left/right/bottom. `expectFilledPrimary` pins no border + square corners;
  the outlined-dismissal helper asserts the divider-only leading edge
  (borderTopWidth 0px, borderLeftWidth 1px, radius 0px). The view Close
  moved from the outlined to the filled assertion in all three tests.
- Chromium reports the `primary/90` hover fill as `oklab(...)` (color-mix
  output), which the spec's rgb luminance parser could not read. The first
  targeted run caught this (1 failed / 7 passed). `readControlStyles` now
  normalizes every computed color through a 1x1 canvas in the page
  (fillStyle + getImageData -> sRGB rgba string), so luminance checks and
  the raw idle/hover comparisons keep working across serialized color
  spaces.
- Screenshot verification (tag `rev3`): 36 shots across view/edit/create x
  desktop/mobile x light/dark show the inverse Close bar and the exact-half
  split strips touching the dialog edges, desktop and mobile alike; the
  revision is back with the product owner for review.
- Validation rerun on the port-3484 production server: `npm run lint`,
  `npm run rls:check`, `npm test` (1737 passed, 2 skipped;
  `TRUSTED_ORIGINS` / `OUTBOUND_EMAIL_DELIVERY_MODE` unset for vitest),
  `npm run test:coverage` (93.78/84.46/95.42/94.08, thresholds met),
  `npm run build`, full local Playwright suite 97 passed / 1 skipped / 0
  failed, `git diff --check` clean.

# 2026-09-19 - ND-138: Modal title and primary button label differentiation

- Claimed live Nexus Dash card ND-138 (external UX feedback task TASK-364,
  `cmth7eti1002t04juby2lxbk8`) from the "External UX feedback refinement
  program" epic and checked currency first: the flagged anti-pattern (the
  Create Project modal using "Create project" as both its title and primary
  button) is still present in the shipped code, so the task was implemented
  normally rather than closed as outdated.
- Audited every app dialog that renders `DialogTitle` (13 dialog surfaces
  across 15 component files). The roadmap event dialog already followed the
  target grammar ("New event" / "Create event"); edit dialogs ("Edit X" /
  "Save X" / "Save changes"), read-only viewers (object title + "Close"),
  question-titled confirmations (ConfirmDialog, offboarding), and the
  feedback/settings/meeting-note surfaces were already compliant, and
  secondary labels were already uniform ("Cancel" dismisses forms, "Close"
  dismisses viewers).
- Four titles renamed so the title names the object while the primary button
  keeps naming the action:
  - create-project-dialog: "Create project" -> "New project"
  - create-task-dialog: "Create task" -> "New task"
  - calendar-event-modal (create mode): "Create calendar event" ->
    "New calendar event"
  - context-create-modal: "Add context card" -> "New context card"
  Primary button labels are unchanged ("Create project" / "Create task" /
  "Create event" / "Create card") and edit-mode/view-mode titles are
  unchanged.
- Deliberately out of scope: the epics panel "Create epic" heading + button
  duplication is an inline section, not a modal/dialog, so it stays with the
  panel-level refinement work; the meeting prepare dialog titles the flow
  ("Prepare meeting" / "Edit preparation") with a distinct "Save
  preparation" action, so it does not repeat the flagged anti-pattern.
- Tests: `tests/e2e/accessible-overlays.spec.ts` located the create-task
  dialog by accessible name and now expects "New task" (2 assertions).
  Existing "Create task" / "Create project" button-name locators in e2e
  specs are unaffected because the buttons keep their labels. No schema,
  service, or RLS change; no version bump (release-boundary model).
- Validation (worktree `nexus_dash_task138`, branch
  `feature/nd-138-modal-title-button-labels` off `origin/main` 87af654,
  CI-equivalent env on the local Postgres on 5432): `npm run db:migrate` (no
  pending migrations), `npm run lint`, `npm run rls:check`, full unit suite
  (213 files / 1744 tests passed, 2 skipped), coverage thresholds met
  (statements 93.78%, branches 84.46%, functions 95.42%, lines 94.08%),
  production build (BUILD_ID `ChdSM9qIsSc5j03C1KArQ`), and the full
  Playwright suite on an own verified production server (port 3145, PID cwd
  checked, `NEXUSDASH_TEST_RLS_CONTEXT=enabled`,
  `OUTBOUND_EMAIL_DELIVERY_MODE=disabled`, `PLAYWRIGHT_BASE_URL`): 100
  passed / 1 skipped / 0 failed.
- Browser verification of the renamed dialogs on that server (temporary
  Playwright check, removed after the run): the create project, create task,
  and new context card dialogs each expose the object-naming dialog name and
  keep their action button labels. The calendar create modal requires a
  connected writable Google Calendar, which the local run cannot provision,
  so its title change is covered by the code diff, type check, and build
  only.
- Copilot review: not expected (project owner reports the Copilot quota is
  reached); the PR carries the validation evidence for manual review
  instead.

# 2026-09-19 - ND-136 Inbox vs Notifications naming unification

- Validity assessment: kept open and implemented rather than closed as
  outdated. The originally reported avatar-menu mismatch ("Inbox" item vs
  "Notifications" page) was already resolved by TASK-324, but the primary
  workspace navigation (desktop sidebar and mobile bottom bar) still labeled
  the `/account/notifications` destination "Inbox" while the page heading,
  user hub navigation, avatar menu, unread-count accessible names, route,
  and notification emails all read "Notifications".
- Standardized on the canonical label "Notifications": `label` and
  `mobileLabel` in the shell workspace navigation now match every other
  surface. Long label verified to fit the 390px bottom navigation through the
  existing responsive shell scenario (no page-level horizontal overflow,
  44px targets, two-link contract intact).
- Verified no other user-facing surface carries the alternate label. The
  remaining repository matches are the user's email-inbox copy on
  verify-email ("check your inbox", a different semantic, intentionally
  kept), generic prose in the historical multi-user-collaboration audit,
  and unrelated test-fixture return paths.
- Updated shell unit tests, todo-badge test names, the shell e2e selector,
  and `docs/ui/authenticated-app-shell.md` to the canonical label.
- Validation (worktree `../nexus_dash_task136`, isolated local Postgres on
  port 55432, `OUTBOUND_EMAIL_DELIVERY_MODE=disabled`): `npm run lint`,
  `npm run rls:check`, full unit suite (213 files / 1744 tests passed, 2
  skipped), coverage at 93.78% statements / 84.46% branches / 95.42%
  functions / 94.08% lines, production build, and the full Playwright suite
  (100 passed, 1 skipped) including the 390px shell fit check and the
  label-based notification detour flows. No schema, service, or RLS change.
- Copilot review: not expected (project owner reports the Copilot quota is
  reached); the PR carries the validation evidence for manual review
  instead.
- Committed the implementation as `8745c1a`, pushed
  `fix/nd-136-inbox-notifications-naming`, and opened ready-for-review
  [PR #547](https://github.com/dorianagaesse/nexus_dash/pull/547).
- Merge-forward: `origin/main` advanced to 18d2e78 (ND-138, PR #546, modal
  title vs button label separation). The only conflict was this journal
  append, resolved by taking main's file and re-appending this entry;
  ND-138's modal component and e2e spec changes merged cleanly and do not
  overlap this diff. Merge commit `85a9932`. Re-validated on the merged
  tree: `npm run lint`, `npm run rls:check`, full unit suite (213 files /
  1744 tests passed, 2 skipped), production build - all green.

## 2026-09-24 - ND-484 revision 4: revert the strip, invert the Close

- Product review of revision 3 rejected the full-bleed strip ("let's get
  back to previous design that was way better (previous deploy I mean)")
  and asked for one change on top of it: the view Close in the inverse
  color, like Save changes. The strip experiment is out.
- The three touched files were restored to the revision-2 content
  (`git restore --source=73d7d8d -- components/kanban/task-detail-modal.tsx
  components/create-task-dialog.tsx tests/e2e/nd-484-task-modal-footer.spec.ts`),
  then the single Close color change was applied: the view-mode Close
  drops the `outline` variant, so it renders the theme-inverted `default`
  fill as a full-width button inside the padded footer. Two-button rows,
  padding, gaps, radii, and the outlined Cancel are unchanged from
  revision 2.
- Spec: back to the revision-2 geometry helpers (`FOOTER_PADDING` /
  `ROW_GAP` / `BUTTON_RADIUS`), with the view Close moved from the
  outlined to the filled assertions (idle + hover; the `primary/90` shift
  stays on the theme side and the label stays put). The canvas color
  normalization added in revision 3 is kept -- oklab serialization of
  opacity-modifier fills is independent of the layout.
- Screenshot verification (tag `rev4`): 36 shots across view/edit/create x
  desktop/mobile x light/dark; the view Close shows the inverse fill in
  the rounded full-width button and the edit/create rows match revision 2
  exactly.
- Validation on the port-3484 production server: `npm run lint`,
  `npm run rls:check`, `npm test` (1737 passed, 2 skipped),
  `npm run test:coverage` (93.78/84.46/95.42/94.08, thresholds met),
  `npm run build`, full local Playwright suite 97 passed / 1 skipped / 0
  failed, `git diff --check` clean.
- The PR branch had gone stale against `main` (ND-138 / ND-134 / ND-486
  landed). Merged `origin/main` in (merge commit daf69b1): the only
  conflict was `journal.md`, resolved by interleaving main's new entries
  with the ND-484 revision entries in date order; `create-task-dialog.tsx`
  auto-merged, picking up ND-138's dialog title rename to "New task" with
  the ND-484 footer markup intact. Validation re-run on the merge: lint,
  rls:check, unit 1744 passed / 2 skipped, coverage unchanged, build,
  full Playwright suite 101 passed / 1 skipped / 0 failed, `git diff
  --check` clean. (A first unit run immediately after the merge reported
  2 failures with 4 collection errors under heavy machine contention;
  it did not reproduce in two straight reruns.)
- `main` advanced again while the PR sat in review (ND-136, PR #547).
  Merge-forward (merge commit 87d15c9): again only this journal append
  conflicted, resolved the same way (main's and the ND-484 entries
  interleaved in date order); the ND-136 shell-navigation label changes
  auto-merged. Validation re-run on the merged tree: lint, rls:check, unit
  1744 passed / 2 skipped, coverage unchanged (93.78/84.46/95.42/94.08),
  build, `git diff --check` clean. Full Playwright suite: a first run hit
  the known nd-179 offboarding sub-pixel flake (44px target measured
  43.99994); the file passes in isolation and the suite rerun is green at
  101 passed / 1 skipped / 0 failed.

# 2026-09-20 - ND-368: Realtime transport kill switch and Preview polling default
- Claim: ND-368 (epic "Realtime Efficiency and Vercel Cost Control"), implementing
  the 2026-09-01 ADR (adr/decisions.md) that fixes the design: a runtime
  transport kill switch plus Preview defaulting away from persistent DB-polled
  SSE, which is the dominant Vercel Fluid compute cost driver.
- Implementation: `lib/env.server.ts` gains `getRealtimeTransport()` (values
  `stream` | `polling`; unset defaults to `polling` on Vercel Preview and
  `stream` everywhere else; invalid values fail startup through
  `validateServerRuntimeConfig()`) and `isRealtimeStreamEnabled()`. Both SSE
  routes (`/api/account/notifications/stream`,
  `/api/projects/[projectId]/activity/stream`) refuse with a logged 404
  (`{"error":"not_found"}`, `cache-control: no-store`,
  `stream.transportDisabled` info record) before auth or database work when
  the transport resolves to polling. EventSource treats a non-200 response as
  a permanent failure, so stale client bundles fall back to bounded polling.
  The resolved transport is plumbed as `streamEnabled` into
  `AuthenticatedAppShellClient` -> `NotificationLiveUpdates` and the project
  dashboard -> `ProjectLiveRefresh`, so fresh clients never open a stream.
- Docs: `.env.example` documents the optional `REALTIME_TRANSPORT`; the Vercel
  env contract runbook gains a "Realtime Transport" section covering the
  defaults, the 404 kill-switch behavior, preview validation, and the
  production rollback steps (set `REALTIME_TRANSPORT=polling` on Production,
  redeploy or promote, then revert).
- Tests: resolver defaults/override/invalid-value cases in
  `tests/lib/env.server.test.ts`; route refusal tests (status, body, headers,
  no auth or service work, structured log) in both route specs; client gating
  in `tests/components/notification-live-updates.test.tsx`; new mount-point
  wiring tests `tests/components/authenticated-app-shell-transport.test.ts`
  and `tests/app/project-dashboard-live-transport.test.ts`.
- Validation: `npm run lint`, `npm run rls:check`, unit suite (215 files /
  1758 tests passed, 2 skipped), coverage thresholds met (statements 93.78%,
  branches 84.46%, functions 95.42%, lines 94.08%), production build, and the
  full Playwright suite on an owned verified local server (100 passed / 1
  skipped). `git diff --check` clean.
- Preview validation: workflow run 35516773660 (`action=deploy-preview`,
  explicit `git_ref=fix/nd-368-realtime-transport-kill-switch`); the run log
  shows the job fetched and checked out that branch ref. Artifact
  `preview-deployment` URL:
  `https://nexus-dash-g84aeu81f-dorian-agaesses-projects.vercel.app`.
  `/api/health/ready` reports environment `preview`, revision `713a27f`; both
  stream routes return HTTP 404 with `{"error":"not_found"}` and
  `cache-control: no-store`.
- Browser validation (Playwright Chromium against the immutable preview URL
  with a session created directly in the preview database): authenticated
  shell HTTP 200, project dashboard HTTP 200, zero stream-route requests,
  zero `text/event-stream` requests, 6 notification-summary polls and 2
  project-activity polls observed - freshness flows entirely through bounded
  polling on Preview. Temporary user and project rows cleaned up after the
  run.
- Copilot review: not expected (project owner reports the Copilot quota is
  reached); PR #549 carries the validation evidence for manual review.
- Commit: 713a27f.
- Merge-forward: `origin/main` advanced to 18d2e78 (ND-138, PR #546). The only
  conflict was the journal.md append again, resolved the same way (main's file,
  then this entry re-appended); ND-138's modal changes and overlay e2e spec
  merged cleanly. Re-validated on the merged tree: `npm run lint`,
  `npm run rls:check`, unit suite (1758 passed, 2 skipped), production build -
  all green. Merge commit 9a3d451.
- Follow-up preview validation on the merged head: workflow run 35517465328
  redeployed the branch ref (log confirms the `git_ref` checkout) at revision
  61e7547. `/api/health/ready` reports environment `preview`, revision
  `61e7547`; both stream routes return 404; the browser check on
  https://nexus-dash-9u17t7uhd-dorian-agaesses-projects.vercel.app again shows
  zero stream-route and zero `text/event-stream` requests with 6 notification
  and 3 project-activity polls. Temporary rows cleaned up.
- Second merge-forward: `origin/main` advanced to d05e298 (ND-484 task modal
  footer redesign, ND-136 notification label, two dependency bumps). The only
  conflict was the journal.md append again, resolved the same way; the shell
  client and shell test auto-merges were verified to keep both sides intact.
  Local re-validation on the merged tree (lint, rls:check, 1758 tests passed,
  production build) is green. Preview re-validated on the merged head:
  workflow run 36198258398 checked out the branch `git_ref`;
  `/api/health/ready` reports `preview` / `bdae25a` at
  https://nexus-dash-4hd96j4qy-dorian-agaesses-projects.vercel.app; both stream
  routes return 404 and the browser check again shows zero stream-route and
  zero `text/event-stream` requests with 6 notification and 3 activity polls.
  Merge commit bdae25a.

# 2026-10-02 - ND-367: Configure Vercel Pro spend guardrails and environment usage controls
- Claim: ND-367 (epic "Realtime Efficiency and Vercel Cost Control"), the
  settings-plus-runbook companion to ND-368. Work split: the Vercel dashboard
  changes are owner-only (single deploying seat), the repository deliverable
  is the runbook.
- Owner settings applied and CLI-verified: a team-level on-demand budget is
  configured in Vercel Spend Management with notifications at 50/75/100%, and
  the agreed action is notify-only - auto-pause stays off because pausing
  production is a hard outage and remains a human decision. Verified with
  `npx vercel budgets inspect` from the linked main checkout (CLI 62.2.0).
- Owner-confirmed dashboard settings: Spend Management notifications enabled;
  deployment retention policy set so pre-production (Preview) deployments
  expire after one month, applied to existing deployments. Retention is not
  readable through the CLI or API (arbitrary `vercel api` probes are
  rejected), so verification is the owner's confirmation under Team Settings,
  Security & Privacy, Deployment Retention Policy - recorded per the card's
  Definition Of Done.
- Deliverable: new `docs/runbooks/vercel-usage-and-spend-guardrails.md` -
  budget commands and threshold response, usage inspection (`npx vercel usage`
  grouping and breakdowns, per-route logs), credit behavior on Pro, single
  deploying seat, taxes/on-demand exposure pointing at Billing settings as the
  source of truth, Production/Preview operational filtering (including the
  ND-368 `stream.transportDisabled` signature), and Preview retention plus
  stale-tab hygiene. Cross-linked from the realtime transport section of
  `docs/runbooks/vercel-env-contract-and-secrets.md`.
- Billing hygiene: neither the runbook nor this entry records billing amounts,
  account identifiers, or secret values; the Vercel dashboard and CLI remain
  the source of truth for figures.
- Docs-only change: the lint/test/build baseline is not applicable per
  agent.md section 6; `git diff --check` is clean.
- PR: #557 (docs-only, ready for review).
- Copilot review on #557 (one medium finding): the threshold-response ladder
  skipped the documented Production rollback (`REALTIME_TRANSPORT=polling`
  plus redeploy/promote) as the intermediate mitigation before pausing
  production, and the credit section said the budget "caps" on-demand
  exposure although the agreed action is notify-only. Both fixed in the
  runbook on this branch.

## 2026-10-02 - ND-369: Adaptive client polling for live updates

- Claim: ND-369 (epic "Realtime Efficiency and Vercel Cost Control"), following
  the ND-368 kill switch: with Preview on the polling transport, the client
  fallback cadence itself (2s focused / 15s hidden per component) is the
  remaining recurring cost driver, so it is replaced with a bounded adaptive
  cadence.
- Design: new shared pure module `lib/adaptive-live-polling.ts`
  (`MAX_LIVE_POLL_BACKOFF_MS = 60_000`,
  `resolveAdaptivePollDelayMs({ activeIntervalMs, isHidden, consecutiveFailures })`)
  returns `null` while the document is hidden (pausing periodic work entirely -
  the card allows a stop or a 60-120s ceiling), the active interval when
  healthy, and an exponential backoff on consecutive failures (interval x 2^n)
  capped at 60s and never below the active interval.
- Cadences: project activity 10s while visible, notifications 20s while
  visible (both were 2s before); hidden tabs schedule nothing and resume with
  an immediate check on `visibilitychange`; the existing `focus` immediate
  check is unchanged.
- Both components (`components/project-live-refresh.tsx`,
  `components/notification-live-updates.tsx`) swap
  `resolveNextPollIntervalMs` / `BACKGROUND_POLL_INTERVAL_MS` for a shared
  `scheduleNextPoll()` driven by the resolver, count `consecutiveFailures`
  (non-ok responses and thrown network errors; aborts excluded; reset on
  success), and route `visibilitychange` through `handleVisibilityChange`
  (clear when hidden, immediate poll when visible). Edit-lock deferral,
  mutation acknowledgement, and typed remote-event reconciliation are
  untouched; the stream transport path is unaffected (the resolver only drives
  the polling fallback).
- Server side: baseline (polling) mode has no server loop - no `setInterval`
  exists in `app/api` or `lib`; the 1s stream poll constants live only in the
  SSE routes, which return 404 under the polling transport (ND-368), so the
  "no server-side 1s loop in baseline mode" criterion holds structurally.
- Tests: new `tests/lib/adaptive-live-polling.test.ts` (visible / hidden /
  backoff cap / floor cases); both component specs gain a bounded
  visible-default-cadence case, a hidden-pause-and-resume case, and a
  failure-backoff case (23/23 targeted tests pass). Validation: `npm run lint`,
  `npm run rls:check`, full unit suite (1767 passed, 2 skipped), coverage
  thresholds met (93.78/84.46/95.42/94.08), production build,
  `git diff --check` clean.
- E2E: the local run is blocked by the environment - Docker Desktop's engine is
  down (`docker ps` fails with "Docker Desktop is unable to start",
  `com.docker.service` is stopped and needs an elevated start, direct pg
  connections to 127.0.0.1:5432 time out), so the local Postgres is
  unreachable and every spec times out in `beforeEach` signing in. The same
  full suite runs in CI (`e2e-smoke` job runs `npm run test:e2e`); the PR CI
  result is the E2E evidence.
- Preview validation: workflow run 37039131338 (`action=deploy-preview`,
  explicit `git_ref=feature/nd-369-adaptive-client-polling`); artifact
  `preview-deployment` URL
  `https://nexus-dash-e4u63bjlj-dorian-agaesses-projects.vercel.app`.
  `/api/health/ready` reports environment `preview`, revision `451e85d`; both
  stream routes return 404 under the polling transport default.
- Browser telemetry (Playwright Chromium against the immutable preview URL,
  session seeded directly in the preview DB): authenticated shell HTTP 200 and
  project dashboard HTTP 200; 4 project-activity polls in a 45s visible window
  (intervals 10.8 / 11.2 / 11.2s); 2 notification polls (interval 22.7s); zero
  requests during a 25s hidden window (document.hidden and visibilityState
  overridden plus a dispatched `visibilitychange`, exercising the component
  handler); 2 immediate requests within 2.5s of returning visible; zero
  stream-route and zero `text/event-stream` requests. Temporary user and
  project rows cleaned up and verified absent afterwards.
- Commit `451e85d`, PR #558.
- Merge-forward after ND-367 (PR #557) merged as `b5ee135`: only `journal.md`
  conflicted, resolved by taking main's file and re-appending this entry. The
  merged-in runbook stated the old cadence ("every 2 seconds while the tab is
  focused and every 15 seconds once it is hidden"); that sentence now reads the
  adaptive numbers (10s activity / 20s notifications visible, nothing hidden,
  immediate resume, backoff capped at 60s). The merge is docs-only, so the code
  tree and its validation are unchanged.
- Copilot review on #558 (four comments, two findings present in both
  components): (1) a queued immediate check could still fire after the
  in-flight request settled if the tab had gone hidden meanwhile - the settle
  path now evaluates `pollAgainAfterCurrent && !isDocumentHidden()`, so a
  hidden tab schedules nothing while the next visible `visibilitychange`
  still polls immediately; (2) a thrown `response.json()` reset the failure
  counter before the catch incremented it, pinning the backoff at the first
  level instead of escalating - the counter now resets only after the parse
  resolves. Regression tests added for both findings in both component specs
  (27/27 targeted tests pass); the four threads were answered and resolved.
  Fix commit `766c7db`.
- Re-validation on the fix head: `npm run test:coverage` (1771 passed, 2
  skipped; thresholds met at 93.78/84.46/95.42/94.08) and `npm run build` -
  green.
- Final-head preview validation: workflow run 37040070112 (same explicit
  `git_ref`), revision `766c7db` at
  `https://nexus-dash-ccbrkjnvb-dorian-agaesses-projects.vercel.app`. The
  telemetry rerun matches the first pass: 4 project-activity polls in 45s
  (intervals 10.8 / 10.8 / 11.3s), 2 notification polls (interval 21s), zero
  requests in the 25s hidden window, 2 immediate requests within 2.5s of
  returning visible, zero stream-route and zero `text/event-stream` requests.
  Temporary rows cleaned up.

## 2026-10-02 - ND-370: Coordinate live refresh across browser tabs

- Claim: ND-370 (epic "Realtime Efficiency and Vercel Cost Control"), following
  ND-369: with Preview on the polling transport, every open tab still runs its
  own poll loop, so a user with the dashboard open in three tabs pays three
  times. The card asks for at most one active poller per scope, snapshot
  sharing across same-origin tabs, per-project coordination, leader handoff,
  and a safe path for browsers without tab-coordination APIs.
- Design: new `lib/tab-leader-coordinator.ts` - a leader/lease coordinator over
  `BroadcastChannel("nexusdash-tab-leader:" + scope)`. Messages are
  `probe` / `heartbeat` / `resign` / `request-refresh` / `data`; a leader
  heartbeats every 4s and holds a 12s lease, followers wait a 200-600ms jitter
  before claiming a free lease, higher terms win and equal terms are broken by
  tab id (loser steps down). Followers receive snapshots through `data`
  messages instead of fetching; `requestRefresh()` routes focus-driven
  refreshes to the leader. Hidden tabs resign leadership, stop all timers, and
  ignore every message; becoming visible again probes and claims. Browsers
  without `BroadcastChannel` become standalone leaders immediately, so the
  feature fails safe into the pre-ND-370 behavior.
- Scope: the project dashboard coordinates per `project:${projectId}` and the
  notification bell uses the `notifications` scope, so unrelated surfaces never
  contend for one leader. Only the polling-fallback path is coordinated - the
  SSE stream path is untouched (and retired by ND-373/374 in any case).
- Integration: both `components/project-live-refresh.tsx` and
  `components/notification-live-updates.tsx` create the coordinator inside the
  polling-fallback effect; a `isPollingLeader` closure gates
  `scheduleNextPoll()` / `clearScheduledPoll()`, successful polls call
  `coordinator.publish(...)`, `visibilitychange` calls
  `coordinator.setVisible(...)`, and focus-driven immediate polls delegate to
  `coordinator.requestRefresh()` when the tab is a follower. Visible behavior
  change: a lone tab now starts polling after its election jitter (~0.2-0.6s)
  instead of waiting a full interval; in exchange, extra tabs add no polling
  traffic and apply shared snapshots immediately.
- Tests: new `tests/lib/tab-leader-coordinator.test.ts` (10 cases: standalone
  leadership, lone-tab claim timing, two-tab election and data flow, heartbeat
  lease persistence, resign handoff on stop, silence-driven re-election after
  lease expiry, visibility suspend/resume, malformed/foreign/own/stale message
  rejection, same-term tie-break, stop cleanup) with a new deterministic
  `tests/helpers/mock-broadcast-channel.ts` bus. Both component specs gain
  three multi-tab cases each (single coordinated cadence, takeover when the
  leader tab closes, hidden pause and single resumed checker) using mocked
  `Math.random` jitter sequences; the standalone specs pin
  `BroadcastChannel` to `undefined` because the vitest/jsdom environment leaks
  Node's implementation.
- Validation: `npm run lint`, `npm run rls:check`, full unit suite (1787
  passed, 2 skipped - 16 new tests over ND-369's 1771), coverage thresholds
  met (93.78/84.46/95.42/94.08), production build, `git diff --check` clean.
- E2E: the local run is still blocked by the down Docker engine (same
  environment limitation as ND-369); the PR's CI `e2e-smoke` result is the E2E
  evidence.
- Preview validation: workflow run 37066010878 (`action=deploy-preview`,
  explicit `git_ref=feature/nd-370-cross-tab-coordination`); artifact
  `preview-deployment` URL
  `https://nexus-dash-oa0ciwib4-dorian-agaesses-projects.vercel.app`;
  `/api/health/ready` reports environment `preview`, revision `dc3d7d6`.
- Multi-tab browser telemetry (Playwright Chromium, two tabs against the
  immutable preview URL, session seeded directly in the preview DB): both
  dashboards load HTTP 200; in a 45s steady window the leading tab polls
  project activity 4 times (intervals 11.2 / 10.9 / 11.2s) and notifications
  twice while the follower tab polls neither (0 / 0); a task created through
  the API triggers the shared refresh - 0 follower activity polls but 1
  follower router refresh in the following 15s; closing the leader tab hands
  activity polling over (2 polls in 20s, interval 10.8s); the remaining tab
  makes 0 requests during a 25s hidden window and resumes within 2.5s of
  becoming visible; zero stream-route requests from either tab; temporary
  rows cleaned up and verified absent.
- Copilot review on #560 (three findings): (1) both components started the
  coordinator without syncing the current visibility, so a component mounted
  into an already-hidden document could win the lease and keep heartbeating
  while its own scheduler suppressed polls - the start path now calls
  `coordinator.setVisible(!isDocumentHidden())` right after `start()`
  (no-op when visible; silences and clears the claim when hidden);
  (2) `parseTabLeaderMessage` accepted any `typeof term === "number"`, so
  `NaN` slipped past both term comparisons (reaching the tie-break path) and
  `Infinity` could poison `knownTerm` - the boundary check now requires
  `Number.isInteger`. Regression tests: the malformed-message lib case gains
  `NaN` / `Infinity` / `1.5` heartbeats with a higher tab id, and each
  component spec gains a hidden-at-mount case that observes the leader bus and
  asserts no heartbeat is ever posted (mutation-checked: both tests fail with
  the component fix reverted).
- Re-validation on the fix head: `npm run lint`, `npm run rls:check`, full
  unit suite (1789 passed, 2 skipped), coverage thresholds met
  (93.78/84.46/95.42/94.08), production build, `git diff --check` clean.
- Final-head preview validation: workflow run 37068013539 (same explicit
  `git_ref`), revision `1a4b5d6` at
  `https://nexus-dash-i1egdzq8w-dorian-agaesses-projects.vercel.app`. The
  multi-tab telemetry rerun matches the first pass: 4 leader activity polls in
  45s (intervals 11.4 / 10.9 / 11.2s) and 2 notification polls against 0 on
  the follower, the follower applied the shared refresh after a task mutation
  with 0 polls, takeover after the leader tab closed (interval 11.3s),
  0 requests in the 25s hidden window, immediate resume, zero stream-route
  requests, temporary rows cleaned up.
- Owner review follow-up on #560: a tab mounted while already hidden still
  broadcast one `probe` from `start()` before its visibility was synced, and a
  live leader answers a probe with an immediate poll - so the hidden tab made
  the leader spend one extra request. Fixed by making startup visibility
  declarative: the coordinator options gain `initialVisible` and `start()`
  only probes/claims when visible (both components pass
  `initialVisible: !isDocumentHidden()` and drop the post-start `setVisible`
  call). Regression tests: a new lib case asserts that a hidden tab starting
  beside a live leader leaves the leader's `onRefreshRequest` count and the
  bus untouched, and the two hidden-at-mount component tests now assert the
  bus hears nothing at all (previously they only ruled out heartbeats); all
  three fail with the start-time guard reverted.
- Re-validation on this head: `npm run lint`, `npm run rls:check`, full unit
  suite (1790 passed, 2 skipped), coverage thresholds met
  (93.78/84.46/95.42/94.08), production build, `git diff --check` clean.
- Review-fix-head preview validation: workflow run 37081202033 (same explicit
  `git_ref`), revision `b90a3d0` at
  `https://nexus-dash-54q0wbltt-dorian-agaesses-projects.vercel.app`. The
  multi-tab telemetry again matches: 4 leader activity polls in 45s (intervals
  10.8 / 10.8 / 11.3s) and 2 notification polls against 0 on the follower,
  follower applied the shared refresh after a task mutation with 0 polls,
  takeover after the leader closed (interval 10.8s), 0 requests in the 25s
  hidden window, immediate resume, zero stream-route requests, temporary rows
  cleaned up.

# 2026-09-20 - ND-428 save-latency audit

- Moved ND-428 to In Progress and created the dedicated
  `chore/nd-428-save-latency-audit` worktree from `origin/main` after reviewing
  the full save-performance/autosave epic. ND-432 is the only completed epic
  task; its accepted ADR gates network live save on ND-428/ND-429 latency,
  database-load, revision, and coalescing evidence.
- Captured a repeatable production-build baseline with Playwright Chromium,
  RLS-enabled application transactions, local PostgreSQL 16, three warm-ups,
  and 20 measured saves per path. Local p95 results: task create 86.1 ms, task
  edit 62.2 ms, meeting create 73.9 ms, meeting preparation 70.2 ms, meeting
  output with ten new todos 82.2 ms, meeting output with ten existing todos
  149.3 ms, roadmap phase create/edit 34.6/32.8 ms, roadmap event create/edit
  31.5/26.1 ms, and new-milestone-plus-event create 45.5 ms.
- An instrumented RLS service pass counted the mutation and activity SQL work:
  task create/edit 27/28 statements; meeting create/preparation 36/42;
  meeting output with ten new/existing todos 43/62; roadmap phase create/edit
  9/9; roadmap event create/edit 11/10. Temporary measurement instrumentation
  and audit specs were removed after recording the results.
- Root cause: task and meeting saves amplify remote database RTT through
  serialized aggregate reads/writes plus a second RLS transaction for typed
  activity. Meeting-note updates also rewrite unchanged persisted todos and
  load actor data repeatedly. Roadmap mutations are already cheap locally;
  their dominant user-perceived cost is the unconditional broad
  `router.refresh()` after local response reconciliation.
- Added `docs/audits/nd-428-save-latency-audit.md` with per-surface findings,
  local and preview p95 targets, SQL budgets, an ordered ND-429 fix plan, and
  the conclusion that ND-432 network live save remains gated pending revisions
  and coalescing in addition to performance remediation.

# 2026-09-20 - ND-429 save-latency remediation

- Kept task and meeting-note typed activity writes inside the already
  authorized RLS save transaction, removing the second authorization/touch
  transaction while preserving the canonical activity event and response
  version header used by realtime clients.
- Meeting-note updates now compare persisted participants and actions, skip
  unchanged nested writes, reuse the loaded actor registry for the response,
  and resolve the mutation actor only when an action is created or reassigned.
  The 10-persisted-todo path fell from 62 to 28 SQL statements.
- Roadmap phase/event mutations now return `x-nexusdash-project-version` and
  `Server-Timing`; the client acknowledges those responses and keeps its local
  phase projection instead of issuing an unconditional `router.refresh()`.
- Production-build local rerun (PostgreSQL 16, RLS enabled, three warmups plus
  20 samples): p95 task create/edit 50.0/42.8 ms; meeting create/preparation/
  10-persisted-todo edit 50.1/46.8/46.9 ms; roadmap phase create/edit
  31.7/30.8 ms; roadmap event create/edit 25.6/23.7 ms. Task create/edit SQL
  fell from 27/28 to 22/23; roadmap remained within its 9-11 statement budget.
- Validation: lint, RLS inventory, release policy, focused service/API/UI
  tests, full unit and coverage suites, production build, the 10-test task/
  meeting/roadmap browser suite, and the temporary benchmark/query harnesses.
  Temporary instrumentation and fixtures were removed afterward.

# 2026-10-03 - ND-429 preview follow-up

- On the `b1ee8c1` preview, the user still found saves slow. Browser checks on
  the supplied immutable deployment reproduced about 3.5 seconds from meeting
  output save click to success toast, about 3.9 seconds to create a milestone
  and event, and about 1.8 seconds to edit an event. These are browser UI
  observations, not server timing samples. Test content was restored and the
  temporary event was deleted.
- Roadmap event create/edit read the saved event separately before reading its
  containing phase, which already includes the event. Both paths now derive
  the response event from the phase read, eliminating one duplicate database
  query per event save while retaining the same response shape.
- Workflow `37122553332` deployed commit `4c1eb3a` to
  `https://nexus-dash-pojfe861l-dorian-agaesses-projects.vercel.app`; its
  checkout log confirms the full SHA. The PR quality, browser E2E, RLS, and
  container checks passed. On the stable preview alias, an isolated probe
  project was created because the user's original fixture was inaccessible to
  the signed-in account. Twenty consecutive event edits measured from Save
  click to dialog close had p50 1,382 ms and p95 2,306 ms. Four successful
  meeting output edits measured 2,595-2,800 ms; a fifth attempt did not close
  within 15 seconds and succeeded on retry. These UI timings do not isolate
  app server time from network and infrastructure time. The preview function
  deployment is in `iad1`; the preview database region remains unverified.
  The branch-preview latency acceptance targets are still unmet.

## ND-429 final preview remediation

- Existing timing headers separated an old-preview event edit into 805 ms
  server, 268 ms fetch remainder, and 22 ms browser work (1,094 ms UI total).
  A meeting output edit with ten todos was 2,143 / 388 / 24 ms (2,555 ms
  total). The `x-vercel-id` function region was `iad1`, while the Preview
  Supabase runtime pooler hostname identified AWS `eu-west-1`.
- Commit `5eabb12` made branch-preview and staged-production deployment select
  the Vercel Function region from that environment's runtime pooler hostname,
  failing deployment for an unmapped region. The first colocated Preview run
  [37151643429](https://github.com/dorianagaesse/nexus_dash/actions/runs/37151643429)
  used `dub1`; its 20-sample event-edit and meeting-output UI p95 values were
  285 and 358 ms. Its 160 samples across eight surfaces all succeeded.
- Commits `031da7b` and `1f6a78f` removed unused task mutation reads, with
  the latter fixing an omitted call-site argument after a failed intermediate
  build/deploy. A live RLS-enabled SQL count was 20 statements for task create
  and 20 for edit, within the ND-428 budget.
- Workflow [37152881897](https://github.com/dorianagaesse/nexus_dash/actions/runs/37152881897)
  checked out `1f6a78fd0be12c7ca50ba32e171791afadb61ab2` and deployed
  `https://nexus-dash-2c23ucjvf-dorian-agaesses-projects.vercel.app`.
  All 200 post-warmup saves across ten surfaces succeeded, with three warmups
  and 20 measured saves per surface. `x-vercel-id` reported `fra1::dub1`.
  Event edit click-to-close p50/p95 was 197/224 ms; meeting output edit with
  ten todos was 262/288 ms. Every surface met its p95 target. Full timing
  splits and the method are in `docs/reports/nd-429-preview-save-latency.md`.
- Final-head lint, RLS inventory, 1,791 unit/API tests, coverage, and build
  passed. The GitHub Quality Gates workflow was dispatched on the final code
  head for the PostgreSQL RLS matrix and E2E; local Docker was unavailable.

## 2026-10-03 - ND-371: Realtime compute, query volume, and fallback telemetry

- Added an in-process telemetry registry (`lib/observability/realtime-metrics.ts`)
  with seven fixed counters (`activity`/`notifications`.snapshotChecks,
  `activity.changesEmitted`, `activity`/`notifications.pollingFallbacks`,
  `stream.connections`, `stream.refused`), per-route service timing, and a
  database query counter. The snapshot carries environment, revision, and the
  resolved transport, and is aggregate-only - no user IDs, emails, project
  IDs, or payloads; a test locks the exact key set.
- Database volume is measured at the pg driver
  (`lib/observability/pg-query-metrics.ts`), wiring `pool.connect` in
  `lib/prisma.ts` with an idempotent symbol wrapper for both callback and
  promise styles; every driver query call counts once regardless of the
  serialized-transaction path.
- Poll routes record snapshot checks, and count a human poll as a polling
  fallback only while the transport resolves to stream (agent-scoped API
  polling is excluded so it is not misattributed); the fallback counters stay
  0 while polling is the intended transport.
  `recordProjectActivityEventVersion` counts emitted changes on both the
  typed-event and durable-touch success paths. Stream routes count accepted
  connections and refusals at the existing transport kill-switch.
  `GET /api/observability/realtime` (authenticated) serves the snapshot, and
  `startServerTiming` now records service timing under the raw route name
  while the Server-Timing header keeps its sanitized form.
- Runbook (`docs/runbooks/vercel-usage-and-spend-guardrails.md`): seven-day
  targets (below 30 CPU minutes and 40 GB-hours Fluid Provisioned Memory) with
  an 80% investigation threshold (24 CPU-min / 32 GB-h), a Realtime Telemetry
  section with counter semantics and attribution recipes, and
  environment-tagged review guidance.
- Tests: new suites for the registry (including a production-runtime flush
  case asserting environment and transport tagging), pg metering, server
  timing, and the observability route; existing route suites extended for
  poll counters, fallback attribution (human vs agent), stream
  refusal/connection counts, and emitted-change counting.
- Validation on this head: lint, rls:check, full unit suite (1811 passed,
  2 skipped), coverage thresholds met (93.78/84.46/95.42/94.08), production
  build, `git diff --check` clean. Note: exporting `NEXTAUTH_URL=127.0.0.1`
  for the whole chain breaks auth/origin tests that expect the `localhost`
  default - scope it to the build step only.
- Preview validation: workflow run 37083867583, revision `009ead9` at
  `https://nexus-dash-evbicq295-dorian-agaesses-projects.vercel.app`. The
  Playwright/pg harness (19/19) confirms environment `preview`, transport
  `polling`, activity/notification snapshot checks and service timing,
  database query volume, no fallback attribution while polling is intended,
  no stream connections, environment/revision fields, no user identifiers in
  the snapshot, and temporary rows cleaned up.
- Discovery: on Vercel the stream routes deploy as their own serverless
  function, separate from the function serving the poll routes and the
  observability endpoint, so stream counters live in a different instance and
  read as 0 on the snapshot. A refused stream request returned 404 while the
  API function's snapshot stayed at `stream.refused 0`; the stream function's
  own `realtime.metrics` record showed `stream.refused 4` with zero poll
  counters. The runbook now states counters are per serverless function and
  that stream counters are read from the log records; the harness keeps a
  tripwire check for that split.
- Copilot review follow-up on #562 (three findings): (1) the notification
  poll counters and timing moved from `/api/account/notifications` to
  `/api/account/notifications/summary` - the summary route is what the
  fallback poll loop actually fetches, while the list route is a
  reconciliation fetch, so the previous wiring both missed real fallback
  polls and misattributed reconciliation fetches as fallbacks; a regression
  test now asserts the list route records nothing. (2) The observability
  endpoint switched from `requireApiPrincipal` to `requireAuthenticatedApiUser`
  so project-scoped agent tokens can no longer read deployment-wide telemetry;
  it is a human-session operator endpoint. (3) The snapshot and the
  `realtime.metrics` log records now declare `scope: "instance"` so consumers
  know the counters are per serverless instance, not deployment-wide.
- Re-validation on the review-fix head: lint, rls:check, unit suite
  (1812 passed, 2 skipped), coverage thresholds met (93.78/84.46/95.42/94.08),
  production build, `git diff --check` clean.
- Review-fix preview validation: workflow run 37084621102, revision `883ad61`
  at `https://nexus-dash-3c5xvnqr1-dorian-agaesses-projects.vercel.app`;
  harness 20/20 (notification counters attributed to the summary route,
  `scope: instance` present, `stream.refused` still carried by the stream
  function's own `realtime.metrics` record).
- CI-only test failure fixed on the review-fix head: GitHub Actions exports
  `GITHUB_SHA`, so `getAppMetadataSummary()` resolves a revision there and
  the two tests that asserted `revision: null` failed only in CI. The flush
  test now stubs `COMMIT_SHA` and asserts the shortened revision flows into
  the log record; the observability route test stubs all revision sources
  empty for a deterministic `null`. Full suite re-run with `GITHUB_SHA` set
  to simulate CI: 1812 passed, 2 skipped.
- Owner review finding on #562 addressed: the `realtime.metrics` log records
  were overclaimed as durable volume evidence. They are throttled cumulative
  samples (one at the instance's first recorded event, then at most one per
  minute at the next event), so a burst inside the interval undercounts, and
  a sample can be written before its own request's database work is counted.
  Kept the sampling design (a shared export path would add cost against the
  epic's purpose), relabeled the runbook and PR as sampled evidence with the
  undercount caveats, aligned the `maybeFlushRealtimeMetrics` comment,
  narrowed the `database.queryCalls` recipe to instance-wide volume (it
  includes auth and session lookups, so it cannot be attributed to the poll
  endpoints alone), and added a burst-shorter-than-the-interval regression
  test that pins the sampling (single record per interval, cumulative totals
  at the next sample).
- PR: #562.
- Merge-forward (2026-10-03): merged `origin/main` (ND-428 #548, `5ee1b99`)
  after the PR went CONFLICTING. Only `journal.md` conflicted (both sides had
  appended entries); resolved by keeping main's ND-428 entry above the ND-371
  entry. Merge commit `4d5af78`; the merged tree re-validated locally with
  lint, `rls:check`, 1813 unit tests, coverage thresholds, and the production
  build all green, and the PR is MERGEABLE again. Local Playwright could not
  run - Docker Desktop failed to start, leaving the local Postgres container
  unreachable - so e2e coverage for the merge head is delegated to CI.

## ND-429 merge-forward and final review head

- Merged current `origin/main` into PR #550, resolving its `journal.md` conflict
  by retaining both task histories. Merge commit `a8e2686` is mergeable.
- Preview workflow [37153541585](https://github.com/dorianagaesse/nexus_dash/actions/runs/37153541585)
  deployed that exact commit at
  `https://nexus-dash-kuf5x6o43-dorian-agaesses-projects.vercel.app`.
  The final 200 post-warmup saves across ten surfaces all succeeded, and
  `x-vercel-id` stayed `fra1::dub1` beside the `eu-west-1` runtime pooler.
  Event edit UI p50/p95 was 205/241 ms; meeting output with ten existing todos
  was 280/324 ms. All surface p95s met ND-429 targets, including task
  create/edit at 352/417 ms. Full splits and tails are in the preview report.
- Merged-head local lint, RLS inventory, 1,814 unit/API tests, and coverage
  passed. The pre-merge preview also passed all 101 runnable browser E2E tests
  (one intentional skip). Final merged-head GitHub Quality Gates ran the
  PostgreSQL isolation matrix successfully; its core and E2E result are in
  [37153565491](https://github.com/dorianagaesse/nexus_dash/actions/runs/37153565491).

## 2026-10-03 - ND-372: Private Supabase Realtime authorization and channel contracts

- Deliverable (design-only, no runtime code): added
  `adr/task-372-supabase-realtime-authorization.md` with the threat model,
  option analysis, channel/payload/policy/token/client contracts, rollout and
  rollback plan, validation requirements, and the ND-373 implementation
  brief; logged the decision in `adr/decisions.md` and refreshed the stale
  detailed-ADR list in `adr/README.md`.
- Decision: private Supabase Realtime Broadcast published exclusively from
  durable database triggers (`realtime.send()`), two topic families
  (`project:<id>:activity`, `user:<id>:notifications`), SELECT-only RLS on
  `realtime.messages` reusing the owner-OR-membership predicate via `app`
  helpers, an `app.current_user_id()` JWT-claims fallback so one predicate
  serves both the GUC and Realtime evaluation contexts, and <=10-minute
  HS256 user JWTs minted from authenticated human sessions as the revocation
  SLA. Postgres Changes was rejected (publication/privilege widening,
  payload-shape break, per-row authenticated RLS) and client-published
  Broadcast was rejected (forgeable messages). Payload contracts stay
  identical to the SSE payloads, so the existing client handlers, version
  guards, and tab-leader coordinator are reused; adaptive polling remains the
  fallback and `REALTIME_TRANSPORT` extends to `broadcast`.
- Supabase platform facts (private-channel policy caching, DB broadcast
  semantics and partition caveat, no-INSERT-policy denial, quotas, locked
  `realtime` schema) were verified against the official docs on 2026-10-03
  and are cited in the ADR.
- Validation: docs-only change; `git diff --check` clean, no code touched so
  the lint/test/build baseline is not applicable.
- PR: #563.
- Copilot review round on #563: all eight findings were confirmed against
  the code and fixed in the ADR (no declines). The typed-event ordering
  finding was the substantive one: `recordProjectActivityEvent` touches
  `Project.updatedAt` before inserting the event, so an immediate
  `AFTER UPDATE` bare signal would arrive first with the same version and
  the client's version guard would discard the typed event that follows,
  killing the in-place patch. The contract now uses a deferred constraint
  trigger that suppresses the bare signal when the matching event row
  exists, yielding exactly one message per mutation (the typed event) and
  keeping touch-only flows covered. Also fixed: topic validation now checks
  `string_to_array` cardinality (trailing-colon topics were accepted),
  the token contract is pinned to HS256 with startup failure and a 60..600
  TTL clamp (asymmetric keys are explicitly out of scope), the client
  fallback demotes tier by tier (broadcast -> stream -> polling), the
  connection model is restated as per-scope leaders with one multiplexed
  client per tab (at most two sockets per profile), payload compatibility
  is defined on parsed values rather than bytes, and the typo was fixed.
  Ordering/suppression, cardinality, and tier-demotion tests were added to
  the validation requirements.
- Codex review round on #563 (findings delivered as a PR comment): all three
  confirmed against the code and fixed in the ADR. (1) The promised stream
  tier was unreachable under `REALTIME_TRANSPORT=broadcast` because
  `isRealtimeStreamEnabled()` is exactly `transport === "stream"` and both
  stream routes 404 otherwise; ND-373 now widens the helper to
  `transport !== "polling"` and the validation plan covers a Broadcast
  failure reaching a working SSE stream. (2) The claim that a Broadcast
  leader keeps its socket open while hidden contradicted
  `lib/tab-leader-coordinator.ts` (`setVisible(false)` resigns leadership);
  the contract now follows the existing coordinator semantics - hidden tabs
  resign and close their channels (throttled heartbeat timers would make a
  hidden leader's lease racy), and a visible tab re-probes, resubscribes,
  and reconciles. (3) The `accessToken` callback needs a client-side token
  cache (supabase-js invokes it on connect and every ~25 s heartbeat);
  re-mint is now specified as cached-token reuse with a ~60 s margin and
  single-flight deduplication. Component, env, and E2E tests updated
  accordingly.
- Merge-forward (2026-10-03): merged `origin/main` (ND-429 #550, `2bb5499`)
  after the PR went CONFLICTING. Only `journal.md` conflicted (both sides had
  appended entries); resolved by keeping main's ND-429 entry above the ND-372
  entry. Merge commit `5f32ac7`; docs-only branch, so the local code baseline
  is not applicable and the merge head re-validates via CI.

## 2026-10-03 - ND-139: In-card edit and create Cancel controls secondary button affordance

- Addressed external UX feedback on Cancel button affordance across project edit and epic management surfaces.
- Updated Cancel buttons in `app/projects/projects-grid-client.tsx` (project edit form) and `components/project-epic-panel.tsx` (epic create panel and in-card epic edit form) from `variant="ghost"` to `variant="secondary"`, ensuring clear visual affordance and distinct boundary from destructive actions and primary submit buttons.
- Also promoted project edit form "Save changes" submit button to default primary styling for clear visual hierarchy.
- Extracted helper internals from Next.js route handlers (`app/api/account/notifications/stream/route.ts` and `app/api/projects/[projectId]/activity/stream/route.ts`) to `lib/realtime/notification-stream.ts` and `lib/realtime/project-activity-stream.ts` to adhere to Next.js route export restrictions during build TypeScript check. Adjusted `app/account/settings/developers/page.tsx` props type.
- Unit and component tests: added `tests/components/projects-grid-client.test.tsx` (4 tests) and updated `tests/components/project-epic-panel.test.tsx` (20 tests) asserting secondary button classes and interactions.
- Full validation: `git diff --check`, `npm run lint`, `npm run rls:check`, full unit test suite (222 files passed, 1818 tests passed), `npm run test:coverage` (93.78% statements, 84.46% branches, 95.42% functions, 94.08% lines), and Next.js production build (`npx next build --webpack`) all passed. Local Playwright E2E is delegated to GitHub Actions CI quality gates due to local Postgres container requirement.
- Merge-forward (2026-10-03): merged latest `origin/main` (ND-372 #563 `0713511`), resolved conflict in `journal.md`, addressed and resolved Copilot review threads on GitHub.

## 2026-10-03 - ND-142: Task modal comment composer vs form save separation and accessibility audit

- Addressed external UX feedback on task detail modal comments and save flow distinction (ND-142 / TASK-368).
- Audited the view mode vs edit mode architecture established post-ND-484: confirmed comment composer submission (`onSubmitTaskComment`) is strictly isolated to read-only view mode and publishes comments independently without touching the task save form. In edit mode, the comment composer is absent and the modal footer renders the 50/50 "Save changes" and "Cancel" controls.
- Enhanced accessibility semantics in `components/kanban/task-detail-modal.tsx`:
  - Upgraded Comments section heading from a generic `<p>` tag to an `<h3>` with `id="task-comments-heading"`, labeled via `<section aria-labelledby="task-comments-heading">`.
  - Added `role="region"` and `aria-label="Comment composer"` to the comment composer shell.
  - Added `aria-busy` and explicit `aria-label` attributes to the "Add comment" button (`aria-label="Posting comment..."` during submission) and "Save changes" button (`aria-label="Saving changes..."` during update).
- Unit and component tests: added 3 new test cases to `tests/components/task-detail-modal-comments.test.tsx` verifying comment submit vs save separation, edit-mode composer exclusion, and the audited accessibility semantics.
- Full validation: `git diff --check`, `npm run lint`, `npm run rls:check`, full unit test suite (221 files passed, 1816 tests passed), `npm run test:coverage` (93.78% statements, 84.46% branches, 95.42% functions, 94.08% lines), and Next.js production build (`npx next build --webpack`) all passed.
- Merge-forward (2026-10-04): merged `origin/main` (through ND-141 #568 `b3e072c`), resolved route stream and journal merge conflicts. All automated component and regression tests pass cleanly.

## 2026-10-04 - ND-185: Epic create/update attribution

- Epics now durably record who created and last mutated them: `createdBy*`/
  `updatedBy*` user and ApiCredential columns with display-name label
  snapshots on the `Epic` model (the originally applied
  `20261004120000_nd185_epic_leadership` migration, followed by
  `20261004230000_nd185_withdraw_epic_leadership`), mirroring the Task model. The
  create/update/archive service paths resolve the acting actor through
  `resolveProjectMutationActor` and write the user id plus any agent
  credential id/label; pre-existing epics backfill attribution from the
  project owner, and both user columns are NOT NULL with RESTRICT foreign
  keys.
- The epic panel renders "Created by" and "Last edited by" inline rows
  (avatar, display name, local date) at the end of the epic details
  disclosure; the compact face keeps its original layout.
- Scope change before merge: the initially reviewed epic-lead columns and
  reassignment PATCH, and the epic-scoped history endpoint, were withdrawn by
  the product owner as workflow-free metadata (epics are "just a group of
  tasks"); a full epic history stays a future idea. The hydration fix
  (`suppressHydrationWarning` on the provenance date) and the
  disclosure-toggle retry helper in `tests/e2e/helpers/interaction-helpers.ts`
  are retained.
- Tests: epic service attribution coverage (human create, agent-credential
  create, update and archive writes, list mapping), epic panel coverage
  (attribution inside the disclosure, agent label rendering), and
  `tests/e2e/nd-185-epic-attribution.spec.ts` (UI create/edit lifecycle with
  DB assertions and agent snapshot rendering); lead/history tests and the
  `nd-185-epic-leadership` E2E spec removed.
- Validation: `npm run lint`, `npm run rls:check`, full unit suite (226 files:
  224 passed, 2 skipped; 1844 tests passed), `npm run test:coverage` (93.77%
  statements, 84.46% branches, 95.42% functions, 94.07% lines), production
  build, and the five epic-touching Playwright specs (15/15) passed locally
  against the local Postgres, which was realigned to the rescoped migration
  via a checksum-safe delta (lead columns and the composite
  ProjectActivityEvent index removed, credential indexes added).
- CI unblock: E2E Smoke failed twice on
  `tests/e2e/project-meeting-steward.spec.ts` at shifting lines. Root cause
  is a pre-existing app race - the meeting-notes panel runs
  `window.location.reload()` when a mutation echoes back as a remote activity
  event, which closes the note dialog mid-assertion or collides with the
  spec's own `page.reload()` (ERR_ABORTED / maybe frame was detached). Per
  repo convention the race is fixed in the spec, not rerun: dialog-opening
  clicks go through `clickUntilVisible`, facilitator toggles retry through a
  new `toggleFacilitatorUntil` helper that re-opens the dialog when a reload
  closes it, and reloads use a new retrying `reloadUntilLoaded` helper in
  `tests/e2e/helpers/interaction-helpers.ts`. Validated locally: both tests
  three times consecutively (6/6) plus the ND-185 attribution spec (2/2)
  against a local `next start` build.
- Merge-forward (2026-10-04): merged `origin/main` (ND-142 #565, `f064d7b`)
  after the PR went CONFLICTING; only `journal.md` conflicted (both sides
  appended entries), resolved by keeping main's ND-142 entry above this one.
  Main's task-detail-modal changes merged cleanly; CI re-validates the merge
  head.

## 2026-10-05 - ND-185 Preview migration recovery

- The 2026-10-04 20:32 UTC Preview deploy applied the original ND-185
  leadership migration. The branch subsequently replaced that migration with
  an attribution-only migration under a new name. Its first deployment attempt
  failed with P3018 because `Epic.createdByUserId` already existed, and Prisma
  then blocked ND-185 and ND-402 preview attempts with P3009.
- Restored the exact applied migration file and added a later forward migration
  to remove the withdrawn lead/history schema and add the retained credential
  indexes. A temporary Preview-only, record-validated workflow action resolved
  the failed replacement migration in
  [run 37242260280](https://github.com/dorianagaesse/nexus_dash/actions/runs/37242260280);
  it was removed after use. Production was untouched.
- [Preview run 37242365832](https://github.com/dorianagaesse/nexus_dash/actions/runs/37242365832)
  checked out `f90f393`, applied the forward migration, and verified the
  immutable deployment, database readiness, and stable auth alias.
- Validation: fresh local PostgreSQL migration chain, `npm run lint`,
  `npm run rls:check`, `npm test` (1847 passed), `npm run test:coverage`
  (93.77% statements, 84.46% branches), `npm run build`, and the PostgreSQL
  tenant-isolation matrix passed.

## 2026-10-05 - ND-402 branch update after ND-185

- Synced ND-402 with merged ND-185 (`dd52fe9`). The local rebase completed
  without conflicts, but GitHub rejected its rewritten push because this branch
  forbids force pushes. Merged `origin/main` into the existing PR branch instead;
  the merge-forward tree is identical to the rebased tree (`03be8cc`).
- [Preview run 37321953385](https://github.com/dorianagaesse/nexus_dash/actions/runs/37321953385)
  checked out `03be8cc`, found no pending migrations, and verified the
  immutable deployment, runtime database readiness, and stable auth alias.
- Validation on a separate local PostgreSQL database: migration chain, lint,
  RLS inventory and tenant-isolation matrix, 1851 unit tests, coverage, and
  webpack production build passed. The local Turbopack build hit a worktree
  PostCSS symlink path error; CI's standard build passed. Local Playwright
  passed 103 tests with one expected skip, and PR quality, E2E, RLS, and
  container jobs passed.

## 2026-10-06 - ND-374: Retire legacy SSE routes and load-test realtime fallback behavior

- Deleted both SSE route handlers
  (`app/api/projects/[projectId]/activity/stream`,
  `app/api/account/notifications/stream`) and the stream helpers
  (`lib/realtime/server-sent-events.ts`, `project-activity-stream.ts`,
  `notification-stream.ts`); `isRealtimeStreamEnabled()` is gone.
  `REALTIME_TRANSPORT` is now `broadcast | polling`, and the retired `stream`
  value fails startup validation. Client precedence collapses to broadcast ->
  bounded adaptive polling; a visible or online tab retries Broadcast. Metrics
  dropped the stream-only counters; fallback attribution now applies to the
  `broadcast` transport only. The preview verifier proves a token-blocked
  browser degrades to polling with no SSE leg, and quality gates pin
  `REALTIME_TRANSPORT=polling` on the build and e2e jobs because production-like
  builds default to Broadcast and CI provisions no Supabase Realtime config.
- Docs and architecture: task-372 ADR gained an ND-374 amendment superseding
  its stream tier; task-348's schedule ADR notes its "activity SSE bridge"
  references now target Broadcast plus bounded polling; `adr/decisions.md`
  records the 2026-10-06 retirement; both Vercel runbooks and `.env.example`
  describe broadcast|polling only. Known stale surface: `project.md`
  (current-state lines still name the SSE tier) - off-limits in a feature PR
  per CLAUDE.md; flagged in the PR for separate maintenance.
- Load testing: `scripts/load-test-realtime.mjs` (Playwright: 3 member tabs
  plus the owner tab, two API renames, one reload) ran two 60 s scenarios
  against a local production build with an isolated database; both recorded
  20/20 assertions in `docs/reports/nd-374-realtime-load-test.md`:
  - Polling transport: 11 member activity polls against an independent-tab
    volume of 33 (leader-coordinated, bound 14), `activity.snapshotChecks`
    equal to the 19 observed polls, 0 realtime tokens, 0 websockets, 0 SSE
    requests, 0 fallbacks; convergence 3/3 tabs at both renames.
  - Broadcast with provider outage: 8 tokens issued and 0 denied, 18/18
    observed polls attributed as `activity.pollingFallbacks`, same poll
    bounds, convergence 3/3.
- Out-of-scope observations (recorded in the report): the single-tab
  `router.refresh()` RSC fetch is canceled client-side in most single-tab
  diagnostics (headed and headless; the Next 16.2.7 client fetch path passes
  no abort signal, and buffered interception applies the same response) -
  pre-existing ND-373 client behavior, transport-independent, and both
  recorded multi-tab runs converged; a follow-up candidate. One local
  `next start` process spun at 100% CPU during harness iteration; the database
  was idle with no locks, and it did not reproduce on a clean restart.
- CI-shaped test fix: the two transport-wiring tests asserted the unset
  transport default without clearing an ambient `REALTIME_TRANSPORT`, so the
  new quality-core pin would have failed them only in CI. They now stub
  `REALTIME_TRANSPORT=""` in `beforeEach`, the same pattern
  `tests/lib/env.server.test.ts` uses.
- Validation (CI-mirroring env including `REALTIME_TRANSPORT=polling`): lint
  and `rls:check` clean; `npm test` 1877 passed / 2 skipped; coverage 93.77%
  statements, 84.46% branches, 95.42% functions, 94.07% lines; production
  build passed with both stream routes absent from the route manifest;
  Playwright 103 passed / 1 skipped (preview-auth-isolation) on PORT 3930;
  `git diff --check` clean. The RLS matrix is not required for this branch:
  no Prisma model, migration, or runtime-role changes.
- Container Image follow-up: the first CI run failed the Docker build because
  a production-like `next build` defaults to Broadcast while the Dockerfile
  provisions no Supabase config. `e1fb1cb` pinned polling in the Dockerfile,
  the local-validation script, and the manual-baseline runbook; `8c13931`
  tightened `.env.example` and the env-contract runbook. Review round
  2026-10-08 then scoped the Dockerfile pin to the build only: an `ENV` would
  have overridden the production Broadcast default in the image runtime.
- Review round 2026-10-08 (reviewed head `8c13931`, three items): the
  Dockerfile pin is build-scoped; `project.md` and
  `docs/runbooks/github-actions-workflows.md` no longer describe SSE as a
  live transport. Preview deployment evidence for "no legacy SSE
  invocations": head `62f1842e9b734f83951b11db769264231779e5c5` deployed with
  `deploy-vercel.yml` (run 38041190779), revision `62f1842` and
  `environment: preview` verified via `/api/health/ready` on the immutable
  URL; harness 20/20 with zero stream requests across all tabs; both retired
  routes return 404. Recorded in `docs/reports/nd-374-realtime-load-test.md`.
  The Production Vercel Observability check stays the post-flip rollout
  verification item. Operational note: a first dispatch with `git_ref=62f1842`
  (short SHA) failed checkout because actions/checkout fetched it as
  `refs/heads/62f1842`; `git_ref` must be a branch name or full SHA.
- Merge gating: the Production broadcast flip is deferred and owned by the
  reviewer; the acceptance check "Vercel Observability reports no legacy SSE
  invocations" is a post-flip observation on the deployed branch.

## 2026-10-11 - ND-451: Additive agent task relation edits

- Added `addRelatedTaskIds` and `removeRelatedTaskIds` to task PATCH and its
  OpenAPI contract. Canonical pair inserts skip duplicates, and removals target
  only the named pairs within the authorized project; unrelated edges are never
  rewritten. Existing `relatedTaskIds` replace-mode behavior is unchanged.
- Reject mixed modes, overlapping add/remove IDs, malformed arrays, blank IDs,
  and self-relations before mutation. Additions reuse existing project/archive
  validation; removals need no target lookup and can remove archived edges.
- Updated the workflow runbook with retry and two-endpoint read-back guidance.
  Route tests cover authorization, validation and scoped pair writes. A real
  agent-token Playwright scenario verifies concurrent disjoint additions,
  reverse-endpoint retries, archived-edge retention/removal, invalid-addition
  atomicity, metadata preservation, and both endpoints after every operation.
- Validation: lint, RLS inventory, production build and `git diff --check`
  passed; unit/API tests and coverage each passed 1936 tests with 2 skipped.
  Coverage: 93.77% statements, 84.46% branches, 95.42% functions, 94.07% lines.
  PostgreSQL matrix passed in a separate database with the Realtime stub
  installed before migrations. The first test invocation omitted required
  process environment values; the configured rerun passed.
- The targeted relation E2E passed three times. Broader smoke: 6 passed, one
  meeting-note zoom-boundary assertion failed twice at line 494 in unchanged
  UI/test code. A clean-main check at 13a4951 passed; a final branch run after
  the heavier parallel checks finished passed both the relation and meeting
  scenarios (2/2). Timing sensitivity is suspected; no UI or smoke-test edits.
- Delivery: PR #593, implementation commit 36f2f45. Initial CI Quality Core and
  Tenant Isolation passed; hosted E2E was still running at handoff. Copilot
  could not review because its quota was exhausted; manual review is needed.

## 2026-10-11 - ND-565: Conditional content revision foundation

- Split the shared server foundation from ND-433/ND-434 into ND-565 and started
  `feature/nd-565-content-revisions` from current main in a separate worktree.
- Added additive entity revisions and ETag-based checks inside authorized
  actor transactions for task, meeting-note, and context-card edits. Stale
  requests return the current authorized content without mutation side effects.
- Meeting and context edits preserve omitted fields. Database invoker triggers
  track legacy and offboarding writes, task relations, and meeting participants
  and todos; metadata-only task activity keeps the content revision stable.
- Preview exposed Vercel re-evaluating standard If-Match against the advanced
  response ETag, changing an accepted write into a platform 412. Private cache
  headers, a separate response validator, and request-proxy forwarding did not
  prevent it. The final transport uses X-Content-If-Match with the same strong
  entity ETag and rejects standard If-Match with 400 before mutation. Amended
  the ND-432 contract; Live and agent v2/sunset gates remain separate.
- Validation completed 2026-10-12: lint, RLS inventory, 1,990 unit/API tests
  (2 skipped), coverage, and production build passed. Coverage: 93.58%
  statements, 84.07% branches, 95.42% functions, 93.98% lines. The real
  PostgreSQL isolation matrix passed in a separate database. Full local browser
  baseline: 109 passed, 2 skipped; final transport/aggregate regression and the
  newly merged ND-451 relation scenario also passed separately.
- [Preview run 38250393051](https://github.com/dorianagaesse/nexus_dash/actions/runs/38250393051)
  checked out `feature/nd-565-content-revisions` at
  `0b724b9ae8bb8a7aff3ce81426839f4a7b404698`; checkout logs and readiness
  metadata confirmed the revision and Preview environment. The immutable URL
  was <https://nexus-dash-8apzb9fz5-dorian-agaesses-projects.vercel.app>.
  Protected-deployment HTTP probes passed concurrent task 200/412 responses,
  stale rejection without activity, weak/header-transport rejection, preserved
  meeting participants/todos, todo invalidation, and conditional context edits.
  Temporary fixture projects, sessions and users were removed.
- Delivery: [PR #595](https://github.com/dorianagaesse/nexus_dash/pull/595),
  validated implementation `0b724b9`. Copilot could not review because its quota
  was exhausted; manual review is needed before merge. The card stays In
  Progress for the reviewer.

## 2026-10-19 - ND-581: Shareable task modal URLs

- Created ND-581 and GitHub issue #610 after checking the live board for
  overlapping work; related it to ND-582. Started from current origin/main in
  a separate worktree because the user's checkout contains other changes.
- Task opening, editing, related-task navigation, and closing now update the
  existing taskId URL contract. Browser Back/Forward follow modal selection;
  stale task fetches cannot overwrite a newer selection. Copy link reports
  clipboard success or failure and keeps the existing access boundary.
- Found and fixed loss of project/task destinations during sign-in and email
  verification. Proxy-derived internal destinations replace caller headers.
- Added browser regression coverage for copying, reload, URL preservation,
  history, related tasks, clipboard failure, responsive layouts, and signing
  in from a shared link; recorded the navigation contract in adr/decisions.md.
- Pending tasks do not expose temporary IDs. Copy link becomes available after
  creation, and the URL follows the permanent task identity.
- Validation completed 2026-10-20: lint, RLS inventory, 2,039 unit/API tests
  (2 skipped), coverage, and production build passed. Coverage: 93.71%
  statements, 84.98% branches, 95.42% functions, 94.11% lines. The final local
  browser suite passed 114 tests with 2 skips, including pending-task sharing.
  Vitest used one thread worker on Windows; local builds used polling.
- [CI run 39343359329](https://github.com/dorianagaesse/nexus_dash/actions/runs/39343359329)
  passed Quality Core, Tenant Isolation, E2E Smoke, and Container Image for
  validated implementation `9d2e088`. Desktop and mobile screenshots passed
  visual inspection. Updated existing reload and account-return expectations
  to match URL-driven modal selection.
- Delivery: [PR #613](https://github.com/dorianagaesse/nexus_dash/pull/613),
  closing issue #610. Copilot review was requested but no review result was
  available at handoff; human review remains pending. The card stays In Progress.

## 2026-10-19 - ND-582: Task references in Kanban lists

- Created ND-582 and GitHub issue #611 after searching the live board; related
  it to ND-581. Used a dedicated branch and worktree from current origin/main.
- Active Kanban cards and archived Done rows now show their canonical ND
  reference. Cards reserve both title lines; tasks without a reference omit
  it. The same presentation applies to search results and mobile lanes.
- Added a browser regression using multiple results mentioning the same ND
  reference, covering every lane, archived rows, mobile layout, and opening.
- Final validation completed 2026-10-20: lint, RLS inventory, 2,032 unit/API
  tests (2 skipped), coverage, and production build passed. Coverage: 93.71%
  statements, 84.98% branches, 95.42% functions, 94.11% lines. The final full
  local browser suite passed 113 tests with 2 skips. Vitest used bounded
  thread workers on Windows; local builds used polling.
- Desktop and mobile visual checks passed. Archived rows reserve a separate
  title row so narrow lanes keep the title readable. Updated the pointer-drag
  regression to keep its drop point inside the viewport after taller cards;
  both pointer and keyboard reorder checks passed.
- [CI run 39413374240](https://github.com/dorianagaesse/nexus_dash/actions/runs/39413374240)
  passed Quality Core and PostgreSQL Tenant Isolation for `caec2c7`; its E2E
  job was still running when this handoff entry was written.
- Delivery: [PR #612](https://github.com/dorianagaesse/nexus_dash/pull/612),
  closing issue #611, related to ND-581 / PR #613. Copilot review was requested
  but no review result was available at handoff; human review remains pending.
  The card stays In Progress for the reviewer.

## 2026-10-20 - ND-581: Resolve PR #613 merge conflicts

- Merged current origin/main (`188e6ab`) into the task branch. Both conflicts
  were documentation additions: retained the shareable-link and visible-ID
  README entries and both task histories. No implementation conflict required
  a code edit. Reviewed the combined documentation and ran git diff --check.

## 2026-10-20 - ND-581: Post-merge mobile recovery regression

- CI run 39486283330 passed Quality Core and tenant isolation but timed out in
  the mobile comment-recovery test added on main. Its quota-error scenario
  clicked the background task card after reload, although the task URL had
  already reopened the modal. Updated it to assert the reopened modal before
  continuing; retained the restored-draft, discard, and quota-error assertions.

## 2026-10-24 ? ND-539 Codex takeover

- Continued Gemini PR #617 and preserved its unfinished todo visibility work. Updated the board criteria to reflect the user correction: todos are project-visible while private meeting content remains creator-only.
- Moved the visibility lock immediately left of the dialog close button, removed the extra field, and retained explicit save behavior.
- Restored project todo discovery, My Work, assigned-agent feeds, reminders, completion/reassignment and offboarding across private meetings; redacted private note titles/content in shared responses. Added an additive RLS migration and coverage for shared todo writes without private content edits.
- PostgreSQL isolation matrix passed against a fresh local database with the realtime stub installed before migrations. Coverage passed: 2,119 tests, 93.64% statements, 95.01% lines. Build and RLS inventory passed; final browser and unit checks continue below.

### ND-539 final verification

- Integrated current `origin/main` through merge commit `37a0c40` after the repository rejected history rewriting; preserved both execution logs. The initial preview failed its newly required Node 24 health contract on the older branch. Replacement workflow [40035776622](https://github.com/dorianagaesse/nexus_dash/actions/runs/40035776622) succeeded and its checkout log confirms `37a0c403a6afed8dbbf336e085bc1725d9445440`. Preview: https://nexus-dash-4dacgpkr4-dorian-agaesses-projects.vercel.app.
- Local lint, RLS inventory, 2,119 unit/API/component tests, coverage (93.64% statements / 95.01% lines), build, and PostgreSQL matrix passed. The broad local browser run passed 119 checks (two intentional skips); final-implementation GitHub quality, E2E and RLS jobs passed in [40035762869](https://github.com/dorianagaesse/nexus_dash/actions/runs/40035762869). The two-account test covers private todo discovery, completion, redacted responses, and the desktop/mobile lock placement.
- Inspected desktop/mobile captures and ran the Impeccable detector with no findings. The optional standalone `tsc --noEmit` includes legacy tests with route-param and read-only `NODE_ENV` typing errors; the configured production build type-check passes. Copilot review was requested, but no review response had returned at handoff preparation.


## 2026-10-30 ? ND-449 project agent capabilities

- Added a project-persisted, default-off Done-move capability in owner Agent access settings. The owner session API updates it; agent bearer access cannot administer it.
- Enforced live policy before task writes in single status moves (including bulk operations) and board reorder, while preserving human moves and ordering within Done.
- Worktree: `../nexus_dash_nd449`, branch `feature/nd-449-agent-capabilities`, based on `97b0a99`. Root checkout edits were left untouched.
- Initial validation: lint, RLS inventory, production build, 2,197 unit/API tests, and the PostgreSQL isolation matrix passed. Full coverage and Playwright validation are in progress. The disposable RLS database uses the Realtime stub installed before migrations.

- Final local validation: coverage passed with 2,202 tests (2 skipped), 95.25% lines and 85.58% branches. The full Playwright run passed 123 tests and skipped 2; its sole failure was ND-451's fixture assuming agent Done moves were always allowed. That fixture now opts in through the owner API, and both ND-449 and ND-451 pass together on rerun. Desktop and 390px screenshots were inspected with the one-time key hidden; the UI detector reported no findings.
- Standalone `tsc --noEmit` also surfaced repository test-fixture typing errors (including non-Promise route params); the required production build's application typecheck passed.
- Delivery: PR #636 (`https://github.com/dorianagaesse/nexus_dash/pull/636`). GitHub Quality Core and tenant isolation passed on the implementation commit. Copilot review was requested; no review outcome was returned at this point. The task remains In Progress for the reviewer/merger.


## 2026-10-30 - ND-449 Gemini review follow-up

- Addressed both non-blocking nits from the LGTM review on PR #636: moved `agentCanMoveTasksToDone` below the other Project scalar fields and expanded the capability-administration test formatting.
- Validation passed: lint, RLS inventory, all 2,202 unit/API tests (2 skipped), coverage, production build, and the PostgreSQL isolation matrix. Coverage remains 95.25% lines and 85.58% branches. Field ordering and test formatting do not change UI or auth flows; the implementation's full Playwright run remains green at `63e3d6f`.


## 2026-10-30 - ND-611 build/runtime configuration split

- Runtime configuration validation skips only Next.js production build phase; runtime module loading still validates and fails clearly. Added phase-transition regression coverage.
- Removed obsolete polling pins from Quality Core, Docker, and all three Vercel build commands. Kept local/E2E polling for servers that run without Supabase Realtime credentials. Updated environment documentation.
- Validation: lint, RLS inventory, 89 environment tests, and production build passed. Build used only a placeholder DATABASE_URL with DIRECT_URL, signing/email/Supabase secrets, and transport override absent. The built server returned HTTP 500 on first render and logged the missing DIRECT_URL error. Full unit/API suite passed (2,203 tests; two skipped), and coverage passed all thresholds (95.25% lines, 85.58% branches). CI tenant isolation passed.

## 2026-11-02 - Restore the Modular Monolith human review sequence

- Reverted the unapproved merges for ND-542 (#641), ND-543 (#644), ND-544 (#642), ND-545 (#645), ND-546 (#646), ND-547 (#647), and ND-190 (#643). The staged revert was verified byte-for-byte against the ND-541 source tree before adding this recovery record. ND-541 and earlier work remain intact.
- Restore each task in a separate replacement PR, in the epic's recommended order: ND-542, ND-543, ND-544, ND-545, ND-546, ND-547, ND-190. Merged GitHub PRs cannot be reopened; retain their history and link the replacements.
- The user arranges external review, we address that review on the active PR, and the user merges. Leave this recovery PR and every replacement unmerged; keep later replacements as drafts until their turn. Earlier agent review and CI results are historical evidence, not user approval.
- Reopen the seven board cards and verify the epic is no longer Completed. Revalidate the replacement heads and record their actual checks in the PRs.


- Continued Gemini's uncommitted fix for the P1 review on PR #641. Trusted
  create/update commands now use module-private WeakSet identity; update
  adapters retain commands in a WeakMap instead of a JSON-spoofable property.
  Raw request markers have no authority and pass through normal validation.
- Added contract, PATCH persistence, and bulk-operation regressions for forged
  markers, malformed internal relation shapes, unsafe links/descriptions, and
  serialized commands.
- Integrated current main, retaining the ND-542, ND-645, and ND-541 journal
  entries when concurrent documentation additions conflicted. Documented the
  server-only trust invariant in the ND-541 ADR. Fixed TypeScript identity
  lookups to accept objects without casting unvalidated input to commands.
- Local validation passed on Node 24.22.1: lint, RLS inventory, all 2,232 tests
  (two expected skips), coverage (95.14% lines, 88.11% branches), production
  build, and all 12 targeted Playwright checks across task lifecycle, relations,
  agent assignment, titled links, and screenshot uploads. Browser checks used
  a separate local database. Initial unit attempts used browser-only environment
  overrides; corrected those before the successful full run. One local coverage
  attempt hit the existing panel-position test flake (436px versus 420px);
  the full retry with two workers passed without changing that test.
- GitHub Quality Core and PostgreSQL isolation passed on `957356fc` in run
  [41364774754](https://github.com/dorianagaesse/nexus_dash/actions/runs/41364774754).
  Copilot review was requested; no review response had arrived at this point.


## 2026-10-30 - ND-610 live task attachments

- Isolated work in `../nexus_dash_nd610` on `fix/nd-610-live-task-attachments` from `b6351a2`; root roadmap edits remain untouched.
- Task attachment create (link, form file, direct upload) and delete now emit typed task activity deltas. The board merges only attachments, preserving the open modal, pending content edits, and focus.
- Added service event assertions, component reconciliation coverage (including duplicate delivery and project isolation), and a two-browser-context regression for links, text files, and images. Focused checks passed (14 tests); full baseline and preview validation follow below.

- Initial baseline passed lint, RLS inventory, 2,206 tests, coverage (95.32% lines / 85.58% branches), and build. Preview workflow 41069206326 verified checkout 8968b527, but its browser check exposed that polling snapshots carry only a version. Added version-only snapshot notification and a cancellable attachment-only read for the open task; broad dashboard refresh remains deferred during editing. Added regression coverage for polling, duplicate versions, and modal-close cancellation.

- Final validation passed: lint, RLS inventory, 2,207 unit/API/component tests (2 skipped), coverage (95.32% lines / 85.58% branches), production build, and 125 Playwright checks (2 intentional skips). GitHub Quality Core, E2E, and tenant-isolation jobs also passed on implementation commit `fb3e3c9883bd5d883072e340186e08d06b793132`.
- Preview workflow [41070693099](https://github.com/dorianagaesse/nexus_dash/actions/runs/41070693099) succeeded and its checkout log confirms `fb3e3c9883bd5d883072e340186e08d06b793132`. Two-browser-context Playwright verification passed against https://nexus-dash-naesrtmet-dorian-agaesses-projects.vercel.app: link, text-file, and image additions/deletions preserve both an unsaved title and the focused link draft. Final cleanup only formats the added code/tests and records this evidence.
- Delivery: [PR #638](https://github.com/dorianagaesse/nexus_dash/pull/638). Copilot review was requested but no review outcome returned during validation. The task remains In Progress for review/merge; root roadmap edits remain untouched.


## 2026-11-02 - ND-610 review reconciliation race

- Addressed PR #638's P2 review: in-flight attachment reads now detect intervening local task mutations, remote deltas, and full task representations. Stale responses trigger a fresh read rather than overwriting newer attachments, even if the newer activity version is already acknowledged.
- Added six deferred-response regressions for local, remote-delta, and full-representation additions/deletions. All six fail against the prior implementation and pass with the fix; drafts, focus, and attachments missed by the first snapshot are preserved. Modal-close cancellation remains covered.
- Integrated current main in `27dcbb18`; only the journal conflicted, and both histories were retained. The PR is mergeable. Local lint, RLS inventory, all 2,283 unit/API/component tests (3 skipped), coverage (95.47% lines / 88.64% branches), and production build passed on the combined branch. GitHub Quality Core and PostgreSQL isolation also passed.
- Preview workflow [41470710497](https://github.com/dorianagaesse/nexus_dash/actions/runs/41470710497) succeeded; its checkout log confirms `27dcbb182e0208d80b4c6d3dab44a8a7be48a921`. The two-session Playwright attachment check passed against https://nexus-dash-gpgnjefq2-dorian-agaesses-projects.vercel.app, preserving the title draft and focused link input through link/file/image additions and deletions. An initial abbreviated-ref dispatch failed at checkout; the full-SHA dispatch succeeded.
- Replied to and resolved the review thread with the fix and regression evidence. Full local Playwright passed: 126 checks, 2 intentional skips. [Quality Gates 41470565758](https://github.com/dorianagaesse/nexus_dash/actions/runs/41470565758) passed Quality Core, PostgreSQL isolation, E2E, and container image validation on `27dcbb18`. The UI detector returned no findings. The task remains In Progress for review/merge.


## 2026-11-02 - ND-610 Copilot review follow-up

- Addressed all three Copilot findings on PR #638: invalidate attachment reads in
  the shared full-task apply path; replay activity received during local saves,
  with safe snapshot reconciliation for versions already acknowledged by a local
  response; persist comment upload draft intent so polling cannot publish it as
  a loose task attachment. Both form and direct uploads support the draft flag.
- Added local PATCH/live-save race cases, overlapping-save/deferred activity
  cases, draft upload/download/binding checks, and cross-session draft isolation.
  The additive migration defaults legacy files to ordinary task attachments.
- Integrated `198e7d62` from main before implementation, retaining both journal
  histories. Main restored the modular monolith work for sequential human review;
  the fixes follow those current repository boundaries.
- Focused regressions pass. The real PostgreSQL isolation matrix passed on a
  fresh `nd610_copilot_rls` database with the Realtime stub installed before
  migrations. The initial run against the older local database failed its
  existing Realtime join assertion because that fixture lacked its policies.
- Preserved comment-file recovery after excluding drafts from shared reads:
  recovery records retain display metadata locally, and restoration rebuilds
  the authorized download path instead of trusting a stored URL. Added a reload
  regression for an unpublished comment file and legacy-record compatibility.
- Final local validation on `2d57b24b` passed lint, RLS inventory, 2,241
  unit/API/component tests (2 intentional skips), coverage (95.32% lines /
  85.58% branches), production build, and 11 affected Playwright flows covering
  uploads, comments, recovery, task lifecycle, and cross-session synchronization.
- Preview workflow [41480460304](https://github.com/dorianagaesse/nexus_dash/actions/runs/41480460304)
  succeeded with Broadcast explicitly enabled; checkout's `git log -1` confirms
  `2d57b24bda99431e505fabefcdb6a3ec65a678b4`. All three deployed Playwright cases
  passed against https://nexus-dash-adnxcpaif-dorian-agaesses-projects.vercel.app,
  including unpublished-file isolation/binding and mobile comment-file recovery.
  An earlier preview hit Supabase's transient `MissingPartition` join error;
  both subsequent private Broadcast verification runs passed.
- All three Copilot threads were replied to and resolved. GitHub Quality Core
  and PostgreSQL isolation passed in [41480466042](https://github.com/dorianagaesse/nexus_dash/actions/runs/41480466042);
  the broader CI browser run was still in progress when recording these notes.
  The task remains In Progress for review/merge.

## 2026-11-02 - ND-542 external-review follow-up

- Reconciled the restored Task contract implementation with the cleanup merge and current main, preserving ND-610 remote-attachment changes. The merged source is independently constructed from current main plus the isolated ND-542 patch.
- Addressed Copilot findings for schema acceptance typing, pure Task-person imports, and malformed Meeting Notes create JSON. Restored and extended the compiler regression for create/update/bulk inference and raw non-narrowing; five malformed JSON root cases prove rejection before service calls. The regressions failed on the old implementation. No reliance on a later task for these fixes.
- Validation and review evidence belong to PR #649. Leave the PR unmerged for external review and the user to merge; later epic PRs remain draft.

## 2026-11-02 - ND-543 review and current-main reconciliation

- Reconciled PR #651 with current main after ND-542's user merge. Reapplied only the isolated Kanban extraction to main, removing unrelated reversals from the review diff and retaining the merged schema typing/compiler tests, pure Task-person import, and Meeting Notes JSON guard.
- Preserved ND-610 attachment synchronization. Source checks prove identical public component parameters, rendered JSX, and attachment reconciliation; 77 focused component checks pass, covering keyboard settlement, filtered hidden-card persistence, attachment draft/focus handling, comments, task search, board rendering, and live refresh.
- The PR now contains ND-543 only against main. Full validation and review replies are recorded on #651; leave it unmerged for external review and the user to merge. Later epic PRs remain parked.

## 2026-11-03 - ND-544 review and current-main reconciliation

- Reconciled #652 against current main after ND-543's user merge. Reapplied only the Task application-service extraction, retaining the merged schema typing/compiler tests, pure Task-person validator, Meeting Notes JSON guard, and Kanban hooks.
- Kept ND-610's unpublished comment-attachment exclusion in the extracted mutation projection. Compared all 40 canonical declarations with current main: no missing or changed declarations. Public facade exports remain identical; authorization, actor-scoped clients, revision locks, retries, mutation/notification/history ordering, and responses stay in their existing use cases.
- Passed 177 focused contract/service/API/attachment checks. Full validation and review evidence are recorded on #652. Leave the PR unmerged for external review and the user to merge; later epic PRs remain parked.

# 2026-11-03 - ND-649 agent context-card uploads

- Created ND-649 and GitHub issue #656 after tracing the unconditional upload
  rejection to TASK-342's temporary attribution workaround.
- Added credential provenance and snapshot fallback; replaced the human-only
  uploader constraint and restored agent direct uploads and card-creation links.
  Storage ownership, project authorization, scopes and file checks are retained.
- Validation passed: lint, RLS inventory, 254 unit/API/component files (2,285
  tests; two skipped), coverage thresholds (94.16% statements, 88.11% branches),
  production build, PostgreSQL isolation matrix, and all seven targeted e2es
  (new agent upload lifecycle plus the critical UI smoke flows).
- Preview workflow 41657525171 deploys explicit branch
  fix/nd-649-agent-context-uploads; deployment verification and automated PR
  review are pending before handoff.

- Preview workflow 41657525171 succeeded. Checkout logs show branch
  fix/nd-649-agent-context-uploads at 42323813cfe55531127a80e95396f692a9034e73
  (the implementation commit; later changes are documentation/test cleanup).
  Immutable preview: https://nexus-dash-qit8stkjk-dorian-agaesses-projects.vercel.app.
- Playwright passed the real R2 signed PUT, finalization, byte-for-byte download,
  and active/revoked/deleted attribution flow on that preview. The direct DB
  hostname was unreachable locally; validation used the documented admin session
  pooler fallback. The test now cleans up storage via the deployed cleanup API
  and removes its temporary user/project, and passed again locally and remotely.
- Opened PR #657. CI Quality Core and tenant isolation passed; broader E2E and
  the requested Copilot review were still pending when evidence was recorded.


## 2026-11-03 - ND-545 DeepSeek review and current-main reconciliation

- Reconciled #653 with main at 7f49c65d using an ordinary merge commit and the isolated ND-545 patch. Preserved ND-542 contracts/compiler checks, ND-543 Kanban hooks, ND-544 use cases, ND-610 attachment publication rules, and ND-649 context uploads; the review diff contains only Task data-access work.
- Restored `isCommentDraft: false` in both shared projections. A source-level comparison confirms the board and both conditional mutation projections exactly match main. The real PostgreSQL harness checks published-versus-draft attachment visibility through board reads and mutation responses before measuring performance.
- Addressed the remaining review notes: consistent database-client-first archive helper, shared TaskStatus target input (stored source statuses remain strings, matching Prisma and preserving existing behavior), query indentation, and upward-move/source-compaction regression coverage. Lint, RLS inventory, 38 focused tests, and the least-privilege PostgreSQL matrix passed.
- Compared main and the reconciled tree sequentially on the same local database with 24 tasks, three warmups and ten samples. SQL calls remained board/update/reorder = 16/20/31. Median milliseconds before -> after: 21.0 -> 21.9, 29.3 -> 30.0, 59.8 -> 58.1; p95: 41.6 -> 52.9, 70.2 -> 54.9, 108.4 -> 109.3. Earlier samples varied with concurrent local load; identical projections/query counts and unchanged lane statement order show no added database work. These small shared-host samples are diagnostic evidence, not a production latency guarantee.
- Full validation and review replies are recorded on #653. Leave it unmerged for the user's review and merge; later epic tasks remain parked.


## 2026-11-04 - ND-546 DeepSeek review and current-main reconciliation

- Reconciled #654 with main at 9e31da66 after the user's ND-545 merge. Reapplied only the scoped lint rules, pilot review, service guidance, and ADR; preserved all runtime code and main's complete create/update/bulk compiler fixtures. Replaced stale stack and pre-cleanup approval claims with the current implementation baseline and user-owned review gate.
- Fixed nested Node imports with `node:**` and included exact bare Node built-ins so alternate import spellings cannot bypass the intended pure-helper boundary. Added real-ESLint regression checks for forbidden imports and allowed facades, server components, DTO types, pure helpers, and caller-scoped clients.
- Rechecked the static runtime import graph from Task/project facades, Task contracts, and Kanban: 132 local modules, no cycles involving the reviewed Task seams. Pilot guidance records current ND-545 measurement evidence and the existing unpublished-attachment exclusion. Meeting Notes contract work remains the bounded next application after user review and merge.
- Required validation and the detailed review response are recorded on #654. Leave the PR unmerged for the user; later tasks remain parked. Retarget/reconcile #655 when ND-546 is user-merged; #650 remains parked until its turn.


# 2026-11-05 - ND-656: descriptive agent credential labels

- Added owner-managed descriptive metadata with shared validation (five labels,
  40 characters each), creation/edit/removal controls, credential-list badges
  and task-comment badges. A dedicated metadata endpoint leaves credential
  names, keys and scope grants independent.
- Added an additive migration for credential metadata and comment snapshots.
  Comment reads and edits retain posting-time attribution after credential
  rename, relabel, revocation or deletion; older comments keep empty arrays.
  Documented this behavior in README, the agent contract and ADR decisions.
- Initial validation on Node 24.22.1: lint, RLS inventory, 2,338 unit/API/component
  tests (three skipped), coverage thresholds (94.16% statements, 88.11% branches),
  production build and the PostgreSQL tenant-isolation matrix passed. Local
  PostgreSQL 16 validation used its own database on port 5656, with the Realtime
  stub installed before migrations and the database timezone set to UTC.
- Rebased onto ND-655 branch `0fc376a` and placed the label badges and editor
  in its extracted credential list. The PR is stacked on that branch while
  ND-655 is under review.
- Integrated validation passed: lint, RLS inventory, 2,338 unit/API/component
  tests (three skipped), unchanged coverage thresholds, production build and
  the PostgreSQL tenant-isolation matrix. Five local Chromium checks passed
  across ND-655, ND-656 and active-agent pickers, including creation/edit/removal,
  375px geometry with maximum-length labels, historical comment reloads, real
  owner/editor sessions, bearer-only denial and cross-project rejection.
- Preview [run 42039347200](https://github.com/dorianagaesse/nexus_dash/actions/runs/42039347200)
  passed and applied the additive migration. Checkout logs verify
  `feature/nd-656-agent-descriptive-labels` at
  `dc706aa87a4838cffaa3e708260a00658c57367e`; readiness confirms Preview,
  revision `dc706aa`, and database health on the
  [immutable deployment](https://nexus-dash-56bpp4yy9-dorian-agaesses-projects.vercel.app).
  All four ND-655/ND-656 Chromium checks passed against that deployment.
  Preview fixtures used the matching project's admin session pooler, following
  the existing TLS compatibility contract, and cleaned up their own records.
- [PR #661](https://github.com/dorianagaesse/nexus_dash/pull/661) is open against
  ND-655's branch for the user's agent review. The final follow-up changes only
  test protection-header forwarding and this evidence; deployed runtime code
  is unchanged. The task remains In Progress for the reviewer or merger.

- Review follow-up: merged ND-655 through `800c835` (including its `f261a29`
  credential-management changes), resolved the list imports, and integrated
  label failures into the separate action-error model. Failed label saves keep
  the draft and no longer offer a credential-loading retry.
- Added named badge groups for assistive technology, name-or-label search with
  the existing combined filters, and a limit of five distinct labels after
  case-insensitive de-duplication. Aligned the comment POST documentation and
  documented the intentional authentication-audit boundary in the ADR.
- Revalidation passed: production type-check/build, lint, RLS inventory,
  2,341 unit/API/component tests (three skipped), coverage gates (94.16%
  statements, 88.11% branches), PostgreSQL tenant-isolation matrix, and all five
  targeted local Chromium checks. Regressions include label-save failure and
  recovery, accessible badge groups, model-label search and duplicate limits.
- Refreshed preview [run 42046467857](https://github.com/dorianagaesse/nexus_dash/actions/runs/42046467857)
  passed. Logs verify checkout of the task branch at
  `8b5c2a404375bce9a26c1b8d6339ff8df3bd2d65`; immutable readiness confirms
  Preview, that revision, and database health on the
  [review-fix deployment](https://nexus-dash-dm7hrf2r4-dorian-agaesses-projects.vercel.app).
  All four ND-655/ND-656 Chromium checks passed there, including the updated
  error recovery, label search, accessibility and distinct-label validation.
## 2026-11-05 - ND-654: Per-credential Done-move permission

- Replaced the project-wide Done-move toggle with the independently persisted
  `ApiCredential.canMoveTasksToDone` flag and an owner-session-only PATCH on each
  credential. Sharing > Agent access exposes the permission on each credential;
  changes affect existing bearer tokens immediately.
- Single-task, bulk-status, and board-reorder transitions use the calling
  credential's live permission while retaining task-write, project access,
  expiry, and revocation checks. Denied transitions retain
  `agent-done-move-disabled` and make no task changes.
- Migration removes the old Project column and defaults all existing and new
  credentials to false, including projects with the old toggle enabled. Owners
  must explicitly re-enable selected credentials. Documented this policy in
  README, hosted agent guidance, and the architecture decision log.
- Validation on Node 24.22.1 with local PostgreSQL 16: lint, RLS inventory,
  PostgreSQL role setup/isolation matrix (including actual migration/default
  regression), unit/API tests (2,315 passed, 3 skipped), coverage thresholds
  (95.33% lines, 88.11% branches), production build, version policy, and diff
  checks passed. Focused browser tests passed (2/2).
- Full `npm run test:e2e`: 125 passed, 2 skipped, 1 failed. The unrelated
  ND-433 recovery test expects `Meeting title is required.` after outside-click
  dismissal (`tests/e2e/nd-433-long-form-recovery.spec.ts:75`). Reproduced the
  same assertion failure on untouched `origin/main` at
  `697eab2613d2885c03d5efd85e0bbf5c2340cba2` in a separate worktree, database,
  and server with `CI=true NODE_ENV=test npx playwright test
  tests/e2e/nd-433-long-form-recovery.spec.ts --grep 'task drafts recover'`.
  ND-654 and critical smoke tests passed in the full run.

### 2026-11-05 - ND-654 review: inherited credentials and capability audit

- Fixed the real ownership-transfer failure: credential UPDATE authorization now
  follows the current project owner, while a trigger keeps the original creator
  and project immutable and validates changes to revoker attribution. Historical
  revoker values can remain attached to inherited credentials.
- Added a real PostgreSQL runtime-role regression for both transfer choices
  (previous owner stays/leaves), grant/removal, unrelated and foreign credentials,
  immutable attribution, and denied former-owner administration/request usage.
- Capability updates now commit with a `credential_capabilities_updated` audit
  event containing the human actor, credential, boolean value, and request
  metadata. The owner panel refreshes the audit feed after saving.
- Verified the HTTP path with a production build served using the non-superuser,
  NOBYPASSRLS runtime role and separate admin-only test fixtures: all three
  ND-654 browser tests passed, including transfers in both modes and audit data.
  Lint, RLS inventory, PostgreSQL setup/isolation matrix, 2,315 unit/API tests
  (3 skipped), coverage thresholds (95.33% lines / 88.11% branches), and build
  passed. Normalized the affected Prisma model's formatting.

## 2026-11-05 - User-selected agent credentials

- Updated AGENTS.md and the agent workflow runbook to require explicitly asking
  the user which credential to use before Nexus Dash API access, removing client
  mappings and fixed credential filenames. Missing credentials stop API work;
  runtime token exchange and secret-handling rules remain in place.
- Documentation validation: `git diff --check` and link/reference review passed.

### 2026-11-05 - ND-654: reconcile PR #658 with main

- Merged `origin/main` at `852480e` into the task branch. Resolved the appended
  journal entries by retaining both ND-654 execution history and the user-selected
  credential documentation entry. Retained main's AGENTS.md and workflow updates.
- This merge changes documentation only relative to the previously validated task
  commit `4617dce`; application code and migrations are unchanged. Validation:
  `git diff --check`, reference review, and release version policy passed. The prior
  Quality Gates run `42047520646` passed all jobs on `4617dce`.

### 2026-11-06 - ND-658: portable identities and runtime access

- Created an isolated worktree from `origin/main` (`83eda9c2`) because the root
  checkout contained unrelated roadmap changes. Picked up ND-658 using the
  Codex identity explicitly supplied in the session instructions.
- Preserved stable actor IDs and added separate device authorization,
  authentication credentials and concurrent sessions, live scope/capability
  intersection, independent revocation, owner management and audited context.
- Added the OS-vault launcher, single-use pairing and per-child loopback proxy.
  Verified a Windows DPAPI round trip without printing the proof; removed the
  test vault entry. macOS/Linux vault adapters require platform validation.
- Added the additive migration and PostgreSQL runtime isolation matrix. A fresh
  dedicated local database passed all migrations and the complete NOBYPASSRLS
  matrix, including exact-proof bootstrap and immutable binding checks.
- Unit/API suite passed (2,370 tests); subsequent coverage run passed (2,372
  tests, 95.33% lines and 88.11% branches in the repository's configured scope).
  Lint, RLS inventory and production build passed. The ND-658 desktop/mobile
  browser scenario passed and screenshots were inspected; the full 132-test
  browser suite is running before final handoff.
- Ownership transfer invalidates old device grants. New owners can authorize
  devices for the same identity without changing original attribution.
- Added the portable identity runbook, hosted onboarding/OpenAPI contract and
  focused ADR. No preview or deployment requested or performed.

### 2026-11-06 - ND-658: completed local validation

- Final unit/API and coverage runs: 2,372 passed, three intentionally skipped;
  configured coverage remained 95.33% lines and 88.11% branches.
- Full production-build/Playwright run passed: 130 tests, two intentionally
  skipped (large-board baseline and preview-only auth isolation). Both ND-658
  scenarios passed, including reauthorization after ownership transfer.
- Added a refresh control, instance-bound setup command and visibility of all
  active sessions plus seven days of recent sessions. Rebuilt and reran both
  ND-658 browser scenarios successfully, including no-session-token rejection,
  raw-key rotation denial, and retained assignments/mentions after deactivation.
- Inspected desktop/mobile captures; the design detector reported no findings.
  PR #669 is open. GitHub Quality Core and PostgreSQL Tenant Isolation passed on
  the initial PR revision; final-head checks and requested Copilot review are
  tracked on the PR. No deployment was triggered.

## 2026-11-07 - ND-547 reconcile PR #655 with main

- Merged current main without rewriting branch history. Reapplied only ND-547 after the earlier review rollback caused Git to discard its implementation during the automatic merge. Preserved main's later Meeting Notes tests and all other task work.
- Local lint, RLS inventory, release policy, diff checks, production build, and all six focused Meeting Notes browser checks passed. Full unit/API, coverage, and remote check results are recorded on PR #655 before handoff.


## 2026-11-07 - ND-190 review and current-main reconciliation

- Reconciled #650 with main at 410063b3 after the user's ND-547 merge. Explicitly reapplied only the collaboration extraction, focused tests, browser lifecycle, and ownership docs so the rollback merge base cannot silently discard ND-190. Preserved main's later Task/Meeting Notes contracts, credential permissions, dependency updates, release policy, and existing ADR/journal history.
- Addressed the review's P1 integration finding. An independent TypeScript source comparison confirms all 60 original declarations remain identical after formatting/export normalization and all 25 public exports are preserved. Authorization, actor-scoped transactions, race/revocation handling, notification and post-commit email behavior, and responsibility-aware offboarding retain their existing code and ordering.
- The public collaboration entry point remains a facade over owner invitations, membership/offboarding, recipient responses, shared policy/data/types, and email delivery. The architecture decision is proposed for user review rather than carrying forward the old approval claim.
- Required validation, the invitation/membership browser lifecycle, real PostgreSQL isolation, and the detailed review response are recorded on #650. Leave the PR unmerged and the card In Progress for the user's review and merge.

### 2026-11-08 - ND-658: address device-grant review

- Reproduced PR #669's P2 finding with component tests: reducing identity scopes
  and Done permission left hidden stale grants in the next pairing request.
  A second regression exposed an enabled pairing button when refreshed identity
  permissions no longer included any selected device scope.
- Derive displayed and submitted device grants from the current identity,
  preserve narrower device choices, and disable/guard empty-scope submissions.
  Both tests failed before the fix and passed afterward. Updated the runbook.
- Merged `origin/main` at `ac7b2fa3` into the existing PR branch, preserving both
  sides of the journal conflict and all current-main collaboration/Meeting Notes
  changes. The PostgreSQL isolation matrix passed after reconciliation.
- Final baseline and CI results are recorded on PR #669. No deployment or merge
  to main was performed; the card remains In Progress for reviewer handoff.

## 2026-11-08 - ND-663: complete Task data ownership

- Started from `origin/main` at `ac7b2fa3` in an isolated worktree, preserving the
  user's dirty root checkout. Read the live Task brief, moved it to In Progress,
  and verified the Codex credential attribution on the pickup comment.
- Moved Task command/lifecycle reads, scalar writes, history/follow-ups, search
  documents and the legacy dashboard aggregate behind explicit-client data
  operations. Kept authorization, policy, revision locks/retries, transaction
  boundaries and activity/notification/storage ordering in application services.
- Added scoped persistence/import guardrails, including the project-count
  exception, and regressions for client ownership, lock/write ordering, conflict
  hydration, foreign-project rejection and failed-child activity suppression.
  Extended the real-PostgreSQL harness to check draft visibility in search and
  the legacy dashboard as well as board/mutation responses.
- Architecture guidance inventories remaining cross-domain operations and
  encryption integration points. The decision is proposed for user review;
  broader migration and encryption implementation are outside this task.
- Detailed validation and performance evidence: `docs/architecture/task-data-boundary-validation.md`.
  No Copilot review was requested or awaited, per the user's instruction.

### ND-663 delivery validation

- Full local validation passed: lint, RLS inventory, unit/API/component tests,
  coverage (2,399 tests; 95.47% lines and 88.64% branches), production builds,
  129 Chromium tests with two gated checks skipped, and the PostgreSQL isolation
  matrix. Final boundary/client/lane tests passed 46 cases; rebuilt relation and
  revision browser checks passed all four cases. Release policy, whitespace and
  architecture references passed.
- Preserved explicit empty diagnostic project scopes during final review and
  added a regression. Increased only the ESLint configuration startup allowance
  after a resource-contention timeout; the isolated full coverage rerun passed.
- SQL driver counts stayed at 16/20/31 for board/update/reorder. The validation
  report records repeat timings and shared-host tail variability.
- PR: https://github.com/dorianagaesse/nexus_dash/pull/672. Application commit
  `a00f47f3a01320fc095e676ddefd4c7a735482ff` passed GitHub Quality Core, E2E Smoke,
  Tenant Isolation and Container Image in run `42427881143`; one unchanged meeting-dialog browser
  assertion passed on retry of that same commit. Copilot review was skipped as
  requested. The user reviews and merges; the board card remains In Progress.


### ND-663 requested visual verification (2026-11-08)

- Exercised the PR build locally in Chromium: 16 targeted interaction regressions
  and one additional Task lifecycle walkthrough passed. Inspected desktop/mobile
  screenshots covering persisted details, attachment/relation scrolling, archive,
  restore and deletion. No uncaught browser errors or application fixes.
- Recorded scope, harness corrections, artifact locations and local-only limits
  in `docs/architecture/task-data-boundary-validation.md`.

# 2026-11-08 - Dependabot queue cleanup and automation audit

- Reviewed all three open Dependabot PRs. Merged #666 (Next lint config patch,
  `4c6fa0d9`) and #667 (Playwright patch, `0b43fd98`) after inspecting their
  diffs and complete green CI. Closed #668 because its standalone Vitest 5
  upgrade conflicts with the retained Vitest 4 coverage provider at install.
- Reproduced the repair agent's invalid Copilot credential with authentication
  health-check run 42466641623 (HTTP 401), matching scheduled run 41420208219.
  Restoring the repository secret remains an owner action; no secret changed.
- Added tenant isolation to both automation check lists and a regression for
  isolation-only failures/recovery. Grouped future Vitest toolchain updates
  while retaining manual review. Corrected stale credential-failure guidance.
- Evidence and per-PR decisions: docs/runbooks/dependabot-audit-2026-11-08.md.
  Work is isolated from the root checkout's existing local changes.


### 2026-11-08 - ND-663 current-main reconciliation

- Merged main at `4448df01` into PR #672 without rewriting review history.
  The only conflict was appended journal content; retained both ND-663 evidence
  and main's Dependabot audit. Application files merged automatically.
- Whitespace, reference and release-policy checks passed. GitHub Quality Gates
  validates the combined branch after push; no additional Copilot review requested.

## 2026-11-08 - ND-130 granular project capabilities

- Started from origin/main `9d61fb52` in an isolated worktree, preserving the root checkout's unrelated roadmap edits.
- Added shared module/action capabilities, owner-managed invitation/member restrictions, explicit meeting/epic agent scopes, additive migrations, and service/RLS enforcement. Existing roles and credentials retain their access through migration.
- Restricted dashboard projections, module controls, attachment access and child records. Shared broadcasts carry invalidation metadata only; authorized HTTP reads supply content.
- Fresh PostgreSQL migrations and the expanded least-privilege isolation matrix passed. Lint, RLS inventory, build, and the initial full unit/coverage runs passed (2,403 tests plus 3 skipped; statements 94.35%, branches 88.72%). Follow-up cross-module response hardening has 40 focused regressions passing; CI exposed and prompted correction of one legacy authorization mock.
- Full Playwright run: 132 passed, 2 skipped, and 2 outdated test assumptions corrected (contributor-name locator and explicit meeting scope). All 3 targeted browser reruns passed, including the expanded ND-130 scenario for invitation propagation, owner controls, direct API denial, linked-module redaction, and assignment without access. Desktop and 390px mobile screenshots were inspected.
- Opened [PR #680](https://github.com/dorianagaesse/nexus_dash/pull/680). [Preview run 42487574736](https://github.com/dorianagaesse/nexus_dash/actions/runs/42487574736) succeeded for the explicit feature branch; logs verified application revision `1538d49` and database readiness. [Immutable preview](https://nexus-dash-r3fc8idav-dorian-agaesses-projects.vercel.app); later changes are test fixtures and handoff documentation only.
- Copilot review is disabled; the user explicitly requested opening the PR without waiting for it.

## 2026-11-08 - ND-130 preview invitation acceptance follow-up

- Investigated the reported Notifications acceptance failure. The shared Preview auth alias served ND-191 revision `62e94a9`, while ND-130's immutable deployment served `1538d49`. ND-191 does not copy invitation capabilities, and the shared database correctly denies that broader membership insert.
- Added runtime-role PostgreSQL acceptance regressions for legacy, empty, and custom grants, including rejection when an older application omits custom grants. The matrix passed. Changed ND-130's browser scenario to accept through the Notifications button; the full scenario and production build passed.
- [Preview run 42525680805](https://github.com/dorianagaesse/nexus_dash/actions/runs/42525680805) redeployed the explicit ND-130 branch. Workflow logs and a fresh stable-alias readiness request confirmed revision `9603574` and a healthy database. [Immutable preview](https://nexus-dash-o8179fk7r-dorian-agaesses-projects.vercel.app). Existing pending invitations can be retried after refreshing onto this deployment.
- Documented the shared-alias mismatch and same-revision requirement for two-account tests. Application authorization and database safeguards remain unchanged.


## 2026-11-08 - ND-130 permission editing and meeting-note follow-up

- Reproduced the full-access preview credential's meeting-note failure: create,
  detail, update and delete routes used a human-only guard although their
  services already accepted scoped agents. Switched those routes to agent
  principals; private notes remain human creator-only and agents create team notes.
- Replaced long permission cards/lists with module rows for people and a compact
  Read/Edit/Delete matrix for agents. Hid reserved shared-schedule controls.
- Added owner-managed scope editing on existing credentials, with explicit Save
  and Cancel. Scope replacement and audit are transactional; the API key stays
  unchanged and removed scopes immediately invalidate older broader tokens.
- Added end-to-end coverage for meeting CRUD, read-only denials, private-note
  protection, owner-only scope editing, cancel/save, unchanged keys and existing
  token behavior. Extended the real PostgreSQL RLS matrix for scope replacement
  and non-owner/cross-project denials. Updated hosted agent API documentation.

## 2026-11-08 - ND-191 revision: one list and private personal capture

- Dorian rejected the initial separate shared checklist. Revised the same PR
  to one Todo list: existing meeting actions plus creator-private personal
  items, one Open/Completed control and existing responsibility filters.
  Capture and personal rows explain Only you; meeting rows explicitly say
  Project members. Existing meeting-note privacy/assignment behavior remains.
- Added a forward-only privacy migration. Service reads/counts/writes bind
  both project and creator; RLS also rejects other members, project owners,
  agents and revoked creators. No personal data enters shared activity events.
  Own deletion uses task:write, coordinated with ND-130 PR #680. Actual ND-130
  migrations pass legacy, denied, read-only, write and meeting-only grant cases.
- Removed the separate checklist component and its redundant controls. Kept
  recovery for failed capture, stale saves, remotely removed items and hidden
  edits. Navigation counts include only the caller's own personal items.
- Initial browser checks needed test fixes: scope the alert locator away from
  Next's route announcer, match the existing lower-case accessible tab names,
  and await navigation before reloading. No product behavior was changed to
  satisfy those assertions. The corrected personal flows and existing meeting
  flows pass. The first visual pass found a cramped mobile meeting title;
  moved its assignee below the text on phones and confirmed the batched
  desktop/mobile/light/dark/landscape captures. No horizontal overflow at
  enlarged text. The manual design detector returned no findings.
- PostgreSQL isolation matrix and 47 focused tests pass. The first broad unit
  invocation omitted DATABASE_URL; reran with the documented local environment:
  2,433 tests pass, 3 skipped. Required coverage/full browser gates and the
  independent finish review are recorded in the final PR handoff.
- Coverage passes: 95.56% lines and 89.08% branches. Fresh Impeccable review
  accepted the single-list structure, explicit privacy and responsive layout,
  and requested one loading-label encoding correction. Fixed the label to
  Adding... and added a pending/duplicate-submission regression test. Final
  reviewer verdict and complete browser/CI results are linked from PR #682.
- The broad browser run exposed a superseded mobile assertion requiring
  assignee/text vertical overlap. Updated it to require readable full-width
  text above the chip. A separate unchanged floating-panel test missed a
  pre-hydration click; applied the existing suite's bounded open/retry pattern.
  Both assertions retain their functional checks. Final rerun evidence is
  recorded on the PR and card.

### 2026-11-08 — ND-815 custom 404 page

- Created and read back ND-815, checked for overlapping board work, and moved
  it to In Progress using the configured Codex identity. Started from current
  origin/main in an isolated worktree to preserve unrelated roadmap edits.
- Added the root App Router not-found page with NexusDash branding, existing
  theme tokens and buttons, and Projects/Home recovery links. Existing route
  authentication and API responses remain unchanged.
- Added browser coverage for unknown URLs, missing projects, signed-in/out
  recovery, keyboard navigation, noindex, and 320px/1440px light/dark layouts.
  All six focused browser checks pass. Inspected all four theme/viewport
  screenshots; controls remain visible and the page has no horizontal overflow.
- Adjusted the missing-project test to allow the framework's duplicate noindex
  tags during streaming. Unmatched URLs return HTTP 404; streamed project
  boundaries retain the existing Next.js status behavior.
- Validation: production build, lint, RLS inventory, release policy, and
  whitespace checks pass. Unit tests: 2,434 passed, 3 skipped. Coverage passes
  with 95.56% lines and 89.08% branches. Local validation uses an isolated
  PostgreSQL database on port 55815; initial runs were restarted with explicit
  database environment values and four Vitest workers.
- Full npm run test:e2e passes: 141 passed, 2 skipped, including all six
  new 404 checks. Desktop/mobile and light/dark screenshot review passed.
- Copilot review monitoring is omitted at the user's explicit request.

### 2026-11-08 - ND-658: reconcile the merged agent-access work

- Merged main at `e1dc3a3d` into PR #669, retaining the ND-655 searchable
  credential directory/dialogs, ND-656 current public author metadata, ND-657
  key-generation checks, ND-663 Task data boundary and ND-191 private todos.
  Combined ADR/journal history and both PostgreSQL test matrices.
- Portable identities now use ND-656's shared descriptive labels, validation
  and editor. Removed the redundant role-label column from the unreleased
  ND-658 migration; validated all migrations on a fresh local database.
- Kept legacy key-generation enforcement while independently authorized runtime
  sessions survive legacy key rotation. Added regression coverage for this
  boundary and for runtime-authored comments following current identity labels.
- Retained the device-grant review fix. Adapted legacy browser flows to the
  merged credential dialogs under the legacy disclosure. Focused tests and
  the complete PostgreSQL isolation matrix passed; final baseline/CI results
  are recorded on PR #669.
- Added and read back an explicit short test procedure on ND-658, with detailed
  setup in the portable-identities runbook. No deployment or merge to main.
- The integrated browser run exposed a closed legacy directory after returning
  from revocation and an ambiguous label assertion across the two lists. Lifted
  disclosure state above the offboarding dialog and scoped the legacy assertion
  to its directory. The existing lifecycle scenarios cover both regressions.


### ND-130 integration handoff

- The scoped-meeting and permission-editor follow-up passed 2,409 unit tests,
  coverage, lint, build, the real PostgreSQL isolation matrix, and 64 live checks
  using the two supplied Preview credentials. Full access includes meeting CRUD
  and Done transitions; read-only mutations returned 403. Temporary records were
  removed. Preview run 42529527257 verified revision 65769da and both URL targets.
- Integrated current main after ND-191 personal todos and ND-657 token rotation
  landed. Resolved token-guard conflicts by retaining both current key-generation
  binding and live scope-subset checks; preserved both branches' execution notes.


## 2026-11-09 - ND-130 review follow-up

- Confirmed the P1 notification-copy disclosure: task authorization did not gate
  recipient notifications, stored copies, or delayed email. Added recipient
  capability gates for task/meeting notifications, all inbox/banner queries,
  email enqueue and dispatch, plus restrictive database policies and filtered
  Realtime snapshots. A dedicated access cursor refreshes open clients when
  grants or ownership change without changing queued notification fingerprints.
- Resolved current-main conflicts while preserving agent descriptive labels,
  task module guards and editable agent scopes. Added producer, inbox/banner,
  queued-email and real PostgreSQL policy regressions for restricted recipients.

Validation for the ND-130 review fix: 2,507 unit tests pass (3 intentional skips),
coverage thresholds, lint, RLS inventory and production build pass. The real
PostgreSQL matrix verifies recipient-grant insert/read enforcement and filtered
Realtime snapshots. Four focused browser scenarios pass, including live inbox
revocation, editable agent permissions and both descriptive-label scenarios.

The full CI browser run exposed two stale fixtures: the forward-scope test used
meeting/epic scopes that ND-130 now supports, and the shell navigation notification
omitted project metadata. Switched to synthetic unknown enum values and supplied
the notification project/task IDs. All eight affected browser scenarios pass locally;
the original run passed the other 143 scenarios, including notification revocation.

## 2026-11-09 - ND-822: Docker identity investigation

- Reviewed ND-658 at ec050eb7 against the user's goal of persistent actors across
  disposable Docker workers and laptops; legacy credentials remain supported.
- Ran real Linux-container boundary probes on Windows Docker Desktop using the
  exact helper source and synthetic upstream/proofs. Confirmed missing Linux
  vault, absent implicit environment forwarding, isolated loopback, rejected host
  alias and premature session end when wrapping detached Docker. Positive host
  proxy control passed; all probe containers and proxy were cleaned up.
- Proposed an operator-controlled broker and explicit worker lifecycle. Recorded
  legacy/runtime coexistence, rotation independence, shared-anchor revocation and
  the runtime-only-to-key conversion limit. Created related ND-823/824/825 follow-ups
  after checking for overlap. Physical second-device/native vault evidence remains
  open; no merge/deployment or live container authentication was performed.
- Documentation validation: diff whitespace and relative/pinned source references
  checked. Synthetic probes do not replace the full implementation/RLS/E2E matrix.
- Review follow-up: recorded the mutable `node:24-bookworm` tag (the 2026-11-12
  review re-run reproduced the probes on a newer image) and added an
  `ND822_NODE_IMAGE` digest-pinning option; scoped the source-based UI review to
  ec050eb7 and noted later UI-only validation at ab1ad499. Docs-only.

### 2026-11-09 — ND-815 recovery action follow-up

- Removed Go home at the user's request because it redirects signed-in users
  to Projects. The 404 page now has one Go to projects recovery link.
- Updated the board brief, README, and existing browser assertions for the
  single action, including keyboard recovery and both session states.
- Integrated current main and resolved the journal-only conflict by retaining
  both histories. Copilot review monitoring remains omitted as requested.
- Validation passes: lint, RLS inventory, production build, 2,507 unit tests
  (3 skipped), coverage (95.56% lines, 89.12% branches), and all six focused
  404 browser checks. Reviewed desktop/mobile screenshots in both themes.

## 2026-11-11 - ND-837 open task thread reconciliation

- Reproduced the acknowledgement race independently: a local reaction can
  acknowledge a project version covering a remote comment before its activity
  arrives. With no deferred event, the old code never reconciled the thread and
  then discarded that remote event as already acknowledged. Open surfaces now
  catch up once after the last acknowledged local mutation finishes.
- Reproduced an open-thread gap: task edit mode skipped comment reads even when
  project activity changed. Version-only reconciliation also left board comment
  counts unchanged, and late reaction reads could replace a newer task's state.
- Kept targeted comment reads active during task editing, reconciled counts,
  retained newer comment edits, and guarded reaction reads and mutations across
  task switches and concurrent responses. Failed reads retain the visible thread.
- Added regressions for task drafts/focus/selection, stale reaction responses,
  and two independent human browser sessions plus agent comment/reaction writes.
  Existing project activity supplies Broadcast and polling catch-up; no separate
  thread polling loop was introduced.
- Avoided no-op count updates and guarded queued selection synchronization so
  closing or switching a task wins over an older reconciliation. All 34 focused
  board/keyboard/reconciliation tests pass after these safeguards.
- Validation passes on Node 24.22.1 with isolated local PostgreSQL: lint, RLS
  inventory, 2,526 unit/API tests (3 skipped), coverage thresholds (95.56% lines,
  89.12% branches), production build, and eight browser scenarios covering live
  comments, recovery, deep links, bilateral relations and attachment sync.
- CI run 43027243548 passed core checks and tenant isolation. Its first browser
  attempt passed 155 cases but timed out reopening a related task; that scenario
  passed locally and on retry. The retry exposed a timestamp-username collision
  between this regression's two test accounts. Free the first generated username
  before creating the second account; retain the shared helper unchanged.
- PR #696 is the review surface. Preview dispatch still requires an authenticated
  GitHub Actions setup: the connector has no dispatch tool and the cached HTTPS
  credential returned 401. No Preview checkout/runtime claim is made. Copilot
  review monitoring was omitted at the user's request.

### 2026-11-15 - ND-822 current-scope review correction

Qualified the investigation as historical evidence at `ec050eb7` and added a
prominent dated supersession note for the canonical 2026-11-13 ND-658 brief.
Ordinary client/VS Code access is required; MCP remains optional. Distinguished
later native/CLI evidence at `aaf364a3` from outstanding physical-laptop and
actual IDE conversation checks; README no longer calls this the current limits.
Documentation diff/whitespace and local/pinned link references checked.

## 2026-11-10 - ND-823 disposable Docker identity broker
Implemented host-vault authorization, a TLS transport with per-worker capabilities,
Docker execution reconciliation and persisted stale-session cleanup. Missing or
rejected bindings fail closed. Legacy credentials and server permissions remain
unchanged. Built from main plus ND-658 PR #669, including its latest UI polish.

Five broker lifecycle unit tests and a real Docker Desktop/Linux-engine scenario
passed against a fresh local PostgreSQL database: actor continuity, independent
sessions, stop/restart/recreation, renewal, grant reduction, owner revocation,
wrong-project rejection and worker mount/secret checks. Production build passed.
Native Linux host vault validation remains separate from Windows Docker evidence.
Full repository gate results will be recorded before handoff.

Linux CI exposed a host UID mismatch when capability-free container root read
the private transport file. POSIX workers now use the broker UID/GID; private
file modes and dropped capabilities are preserved. Native Linux Docker checks
run before the full smoke suite, and test assertions avoid echoing pairing codes.

### 2026-11-12 - ND-823 review follow-up

- Addressed the PR #691 review. Transient session-start failures now retry the
  observed execution with the same 30-second to five-minute backoff as stale
  cleanup; terminal 401/403/404 rejection remains latched until the container
  restarts, and broker recovery still requires an explicit execution change.
- Startup now validates config before taking `broker.lock`, and lock cleanup
  runs in `finally`, so config errors, a corrupt journal or a failed close no
  longer leave a lock that reads as a crash or suppress the startup message.
- E2E now exercises server-side wrong-identity rejection, removes macOS keychain
  entries, and keeps the temp directory and image build inside cleanup; the
  quality-gates smoke step builds independently of the prior Docker-validation
  step.


### 2026-11-15 - ND-823 current-base review integration

Merged ND-658 `aaf364a3` into PR #691, preserving the independent CLI broker,
status and shared renewal contract alongside Docker lifecycle reconciliation.
The shared client matches the newer base, which already latches terminal
401/403/404 renewal rejection. Retained the Docker regression for that latch,
transient-start backoff, startup cleanup and server-side binding checks.
Required baseline, ordinary-client and real Docker checks are rerun on the
combined branch; exact results and workflow evidence are recorded in PR #691.
Physical second-laptop and actual VS Code evidence remain ND-658 gaps.

### 2026-11-18 - ND-823: integrate merged ND-658

- Applied the ND-823 changes to current main, retaining the final ND-658 runtime and authorization fixes.

### 2026-11-09 - ND-658: Windows validation and current-main integration

- Reconciled PR #669 with main at `2e12457`, preserving ND-130 module permissions, notification isolation, runtime session audit context and both PostgreSQL matrices. Runtime usage checks receive the effective live scopes; legacy token scope removal still invalidates the token. Extended the guard regression assertion and corrected the compatibility documentation.
- Native Windows DPAPI validation exposed an inherited PowerShell 7 module path that prevented Windows PowerShell from loading its security module. Reset only the child module path; the encrypted write/read roundtrip now passes. Added a Windows vault regression with isolated temporary storage.
- Validation and manual-test environment evidence are recorded on PR #669. The user owns the Done transition; physical second-device and native macOS/Linux checks remain separate from local automation.

- Browser integration exposed a legacy permission test that did not expand the new disclosure, plus an identity-list 500 when a shared database contains newer scope enums. Updated the existing browser scenario and filtered runtime identity grant reads before Prisma enum deserialization; the compatibility browser test now asserts the identity endpoint as well as the legacy directory.

### 2026-11-09 - ND-658: identity panel visual cleanup

- Applied Impeccable's polish workflow to the existing identity manager: clearer identity/device/session hierarchy, readable permission labels, larger controls, keyboard focus, and wrapping for technical IDs and long names. Session controls include their client and device in accessible names. Paired-device wording describes completed pairing separately from session state.
- Kept legacy API credentials visible behind their existing disclosure with a short explanation. No changes to authentication, grants, persistence, or API operations. Docker integration and functional setup/permission changes remain in ND-823/824/825.
- Desktop and 390px mobile review passed without horizontal overflow; both edited components passed the Impeccable detector. Existing device-grant unit checks, lint, RLS inventory and production build passed. Full baseline results and final production-render evidence are recorded on PR #669.

### 2026-11-13 - ND-658: normal-start CLI/broker completion

- Read the current live handoff, attached v2 specification, existing PR reviews and Docker/runtime runbooks. Created an isolated worktree from current #669 and merged current main without replacing the existing branch history.
- Added an independent native broker and explicit session open/status/request/close commands, sharing the launcher/Docker runtime core. Local transport authentication stays in the OS vault; output and cleanup journals contain non-secret references. Effective status comes from current server grants. Idle leases, explicit close and crash cleanup never reconstruct or automatically reopen conversations.
- Preserved legacy credentials, current client-specific setup rules and the controlled launcher. Added native Linux/macOS workflow checks, separate-process Windows integration and optional actual installed-client smoke. The disposable app uses a NOBYPASSRLS role while fixtures/migrations use a separate admin URL.
- Initial lint, inventory, 2,576 unit/API tests, coverage (95.56% lines / 89.12% branches), production build and PostgreSQL matrix passed. The first native long run passed real five-minute renewal and exposed an empty terminal-rejection body in its test reader; runtime rejections now return a safe JSON error and the reader accepts empty responses. Final exact-head evidence is recorded in the PR.
- Physical second-laptop and actual IDE conversation evidence are separate outstanding checks; the owner is available the following day. Installed Claude Code currently uses MiniMax-M3 rather than the brief's documented DeepSeek. Do not report either mismatch as a completed DeepSeek or physical-device test. ND-825 conflicts against current ND-824 in its identity panel and journal; downstream reconciliation must preserve both cards' work.
- Native Linux Secret Service with a NOBYPASSRLS app, full CLI task flow and real five-minute renewal, plus native macOS Keychain roundtrips, passed in run `43337494125` on `897cd1b1`. Four actual ordinary client executions then passed locally (two Codex/Oscar, Claude/Oscar and Claude/Nova), including read/search/create/update/comment and Oscar/Nova Done success/denial with server-side actor/status assertions. This caught and fixed Git Bash/MSYS rewriting full API path arguments; project-relative paths now work without weakening project restrictions. The optional harness also closes redirected stdin so Codex exec starts its supplied prompt. See `docs/reports/nd-658-normal-start-validation.md` for evidence boundaries and remaining checks.
- Final runtime revision `b7c8fa77` passed native Linux/macOS run `43339086376`, local 2,576 unit/API tests, coverage and the PostgreSQL matrix. A separate ND-823 integration worktree passed 31 focused checks and the real Windows Docker Desktop lifecycle scenario against the new restricted-role app. No dependent PR was merged or overwritten.
- Hosted onboarding inspection found a pre-existing unshrinkable scope-badge row and a key-only introduction. A narrow Impeccable adaptation corrected both; desktop/mobile confirmation (1440px/390px), detector and 23 onboarding checks passed. Next dev's unrelated generated AGENTS block was removed after stopping the review server.
- The extra entire-app restricted-role browser run exposed existing meeting-note child-revision RLS failures during ND-179 offboarding. A minimal two-user SQL reproduction returned 42501; affected migration/policy/service files are identical to main. Searched the board, created and read back ND-857 with source links and criteria. This expanded run is not reported as green; standard baseline and dedicated ND-658 restricted-role checks remain separate evidence.

## 2026-12-30 - D1 CLI pairing cleanup on parent deletion

- Reproduced PostgreSQL error `23514` when deleting an approved device, its
  approver or its project, including after pairing expiry and delivery.
- Added a forward migration to delete linked requests with either parent.
  Unapproved requests remain independent. Kept the decision check and all
  three immutable proof digests.
- The PostgreSQL isolation matrix passed after migration, including all 15
  deletion cases under the NOBYPASSRLS role.

## 2026-11-09 - ND-824 pairing completion
Built against ND-658 PR #669. Added accurate authorization states/counts, bounded pending refresh, consumed/expired code hiding, copy feedback and bound launch guidance. Component regressions cover completion and expiry; browser regression includes keyboard focus and desktop/mobile captures.

### 2026-11-12 - ND-824 review follow-up
Addressed the PR #692 review. Polling errors clear once status checks recover; launch guidance and "Ready to launch" are withheld for inactive or expired identities, where runtime start rejects launches. The guidance is now a named region, identity buttons include paired/pending counts in their accessible names, and the singular device count reads correctly. E2E captures use the test output directory and check 390px overflow while guidance is visible.

Validation passed locally against PostgreSQL 16: 2,544 unit/API tests (3 skipped), coverage thresholds, lint, RLS inventory, production build, and the two ND-658 portable-identity Playwright scenarios.


### 2026-11-15 - ND-824 current-base review integration

Merged ND-658 `aaf364a3` into PR #692 and retained its independent session CLI,
native validation boundaries and controlled launcher instructions together with
pairing completion guidance. Poll recovery, inactive-identity suppression,
named guidance, accessible device counts and guidance captures remain intact.
Required gates and integrated pairing/native flows are rerun on this branch;
exact results and workflow evidence are recorded in PR #692. This does not
clear ND-658's physical-laptop or actual VS Code acceptance evidence.

### 2026-11-18 - ND-824: integrate merged ND-658

- Reconciled pairing guidance with current main. Identity selection remains disabled during pairing mutations.

## 2026-11-16 — ND-860: Screenshots in meeting inputs and outputs

- Created ND-860 after checking the live board for overlap; verified the selected
  credential's `macbook` attribution and moved the task to In Progress.
- Added paste/file upload, thumbnails, full-size preview/download, section-specific
  save/removal, and silent recovery of uploaded screenshot drafts. Reused the
  shared rich-text editor, image grid, preview modal, and storage providers.
- Added uploader-private drafts, atomic note binding, conditional-write revisions,
  post-commit file cleanup, composite tenant foreign keys, and forced RLS with
  meeting capabilities and explicit private-note visibility. Shared todo mutation
  responses explicitly redact screenshot metadata as well as private note text.
- Local validation uses Node 24.22.3, isolated PostgreSQL 16 on port 55460 (UTC),
  local storage, and polling. Lint, RLS inventory, version policy, 2,551 unit/API
  tests (3 skipped), coverage, production build, and focused desktop/mobile
  screenshot browser journeys pass. The full PostgreSQL isolation matrix passes.
- Full browser validation reproduced an existing meeting-dismissal timing failure
  on unchanged main (6af9feb9). Used the existing `activateUntilVisible` helper
  for that test's outside click; both recovery scenarios then passed. The full
  suite had 167 passes and 2 skips, with only that now-repaired failure. Final
  branch build plus the five screenshot/recovery scenarios pass, including
  network failure/retry, recovery after reload, access revocation, and stale
  writes. Coverage is 95.63% lines and 89.06% branches; the new service has
  95.71% line coverage. Fresh-database migration and the complete RLS matrix pass.
- PR #702 is open and ready for review. Copilot review monitoring was omitted
  at the user's request; CI is tracked by GitHub Actions. The reviewer or merger
  owns the move to Done.

### 2026-11-18 - ND-658: two-laptop validation and broker setup

- Verified actual Codex VS Code, Mac Codex CLI and Claude Code with MiniMax-M3 against the same disposable restricted-role instance at aaf364a3. Recorded concurrency, renewal, selective revocation, live grant reduction and deactivation evidence in the ND-658 validation report.
- Added broker startup on explicit session open and rejected invalid leases before any runtime session creation. Reconciled main, retaining the meeting screenshot and agent runtime RLS matrices.

- The Mac confirmed that the deactivated Oscar session could neither report status nor read a task. Nova retained its write access and Oscar?s task, comments, assignment and mention stayed linked. The two-laptop manual round is complete.
- Addressed the final review by revoking portable authorization during ownership transfer, allowing authenticated cleanup after a scope reduction, keeping pairing results tied to the selected identity, and handling interrupted proxy responses before reporting a status. Added round-trip ownership and transport regression checks.

### 2026-11-18 - ND-822: reconcile with merged ND-658

- Preserved both journal histories and updated the historical report to link to the completed native and two-laptop evidence for ND-658. The synthetic Docker observations still apply to the pinned investigation revision.

Built against ND-658 PR #669. Added accurate authorization states/counts, bounded pending refresh, consumed/expired code hiding, copy feedback and bound launch guidance. Component regressions cover completion and expiry; browser regression includes keyboard focus and desktop/mobile captures. Validation results will be recorded before handoff.

## 2026-11-10 - ND-825 access management
Reused module permission fields and presets, separated reserved capabilities,
explained Task Write/Done coupling, and prioritized active sessions over history.
Added uniquely named session actions, nearby operation feedback and device
revocation confirmation. Integrated the latest ND-658 UI polish and ND-824
pairing flow. Focused component coverage passed; full gate/browser evidence
will be recorded before handoff.

ND-825 handoff evidence: five focused component tests and the three affected
portable-identity/session browser scenarios passed. Desktop and 390px mobile
captures confirmed readable module fields, session actions and revocation
consequences; keyboard activation and no horizontal overflow passed. Production
build passed. Full CI and review evidence are maintained in PR #693, stacked on
PR #692; no merge or deployment was performed.

### 2026-11-15 - ND-825 review fixes and pairing integration

Integrated revised ND-824 and current ND-658 without dropping poll recovery,
inactive-identity checks, named guidance or accessible device counts. Updated
the ND-825 browser locator for those counts. Permission forms share exact preset
matching; custom grants remain visible as Custom. Constrained device grants hide
empty module/reserved sections. Inactive identities no longer suggest launching;
revocation is announced and focuses confirmation, with cancel returning focus.
History is qualified as recent, reflecting the seven-day creation window.
Component regressions cover presets, constrained grants, inactive identities,
session failure and focus. Integrated desktop/mobile pairing/access browser
checks and required gates are rerun; exact evidence is recorded in PR #693.

### 2026-11-18 - ND-825: integrate the updated pairing flow

- Reconciled permission and session management with the updated pairing flow, preserving the final ND-658 runtime and authorization behavior.

## 2026-12-30 - Standalone CLI help safety (audit O09)

- Fixed `--help` and `-h` for card attachment commands, note action updates and actor searches. Help now returns before requests or file writes, even with complete arguments.
- Reproduced 14 failing cases with mocked I/O and added regression tests for help placement, literal option values and the `--` separator.

## 2026-11-27 - ND-950: Reuse an existing agent identity with browser-approved CLI pairing

- Claimed ND-950 (`cmwy96qnb000807laptepkgay`), moved it to In Progress, and built on `feature/nd-950-browser-cli-pairing` in a dedicated `../nexus_dash_nd950` worktree branched from `origin/main` (`e44e2304`).
- Added `AgentCliPairingRequest` (`20261127020000_nd950_browser_cli_pairing`), `lib/services/agent-cli-pairing-service.ts`, `POST /api/auth/agent/cli` (`begin`/`poll` with auth abuse controls), `GET/POST /api/auth/agent/cli/approve` (human-session-only with same-origin CSRF checks), and the Operate-mode browser approval surface at `/cli/authorize` (`app/cli/authorize/page.tsx`, `components/agent-cli-authorize-card.tsx`, and `proxy.ts` `returnTo` preservation).
- Pairing stores zero plaintext secrets or codes in PostgreSQL: `nd login` generates its 256-bit installation proof locally and sends only a SHA-256 digest; owner approval executes under `withActorRlsContext` and a `FOR SHARE` project-owner lock, creating a standard 90-day `AgentRuntimeDevice` and `AgentRuntimeCredential` bound to the selected existing project identity (`ApiCredential`) within its live permission and Done ceilings, and recording `cli_installation_approved` in `AuthAuditEvent`.
- Added the zero-dependency standalone `@nexusdash/nd-cli` package (`packages/nd-cli/`, binary `nd`) and deterministic tarball endpoint `GET /api/cli/nd.tgz` (`lib/cli/nd-cli-bundle.ts`) so operators on a new machine can install `nd` (`npm install -g <origin>/api/cli/nd.tgz`) outside any NexusDash checkout. Task commands (`nd tasks search`, `nd tasks list`, `nd task show`, `nd task comment`, `nd task comments`, `nd task status`, `nd task create`, `nd task update`) resolve `ND-XXX` references, cache and renew short-lived bearers inside the OS credential vault (Windows DPAPI, macOS Keychain, Linux Secret Service) on the same 12-hour runtime session, fail closed without fallback on revocation/expiry, and emit an actionable `nd login` reconnect message while keeping model prompts free of pairing codes, broker steps, credentials, and session IDs.
- Recorded the identity selection granularity decision in `adr/nd-950-browser-cli-pairing.md` and `adr/decisions.md`: selection is per CLI profile (`ND_PROFILE`, default `default`, or `--profile NAME`) with no mutable global switch and an actor-mismatch guard on `nd login` unless `--replace` is passed explicitly, preventing one profile change from altering another concurrent execution's actor. Updated `AGENTS.md`, `docs/runbooks/portable-agent-identities.md` (including the two-laptop verification checklist), `docs/runbooks/github-actions-workflows.md`, `README.md`, `project.md`, `AgentIdentitiesPanel`, `AgentOnboardingGuide`, and `.github/workflows/agent-native-vault.yml`.
- Validation on disposable PostgreSQL 16 (`127.0.0.1:55495`): `npm run release:check`, `npm run rls:check`, `npm run lint`, full unit/API/component/script suite (`283` files / `2,631` tests passed, `4` skipped) with coverage gates (`94.36%` statements, `89.06%` branches, `97.23%` functions, `95.63%` lines), full fresh migration + `NOBYPASSRLS` PostgreSQL isolation matrix (`npm run test:rls`), Impeccable UI detector (`[]`), warning-free `npm run build`, and Playwright E2E under the restricted `NOBYPASSRLS` role (`nd-950-browser-cli-pairing.spec.ts`, `nd-658-normal-start.spec.ts`, `nd-658-portable-agent-identities.spec.ts`, `nd-825-identity-access.spec.ts`, `agent-onboarding-docs.spec.ts`, and `smoke-project-task-calendar.spec.ts` — `12/12` passed). Physical second-laptop sign-off with live coding clients remains an operator check per the runbook.

### 2026-12-09 - ND-950: add live API/bundle parity and stale-CLI version guards

- Wired `tests/scripts/nd-cli-api-coverage.test.ts` directly against live `buildAgentOpenApiDocument()` (separating first-class `nd` commands from the `nd api` escape hatch) so adding any project-scoped Agent API v1 operation automatically fails CI until a first-class CLI command covers it.
- Exported `CLI_PACKAGE_FILES` from `lib/cli/nd-cli-bundle.ts` and added a filesystem + tar-archive completeness test in `tests/scripts/nd-cli.test.ts` asserting 1-to-1 parity with every file under `packages/nd-cli/`.
- Added single-source server CLI version signaling (`lib/cli/nd-cli-version.ts`, `x-nexusdash-cli-version` response header in `proxy.ts` for `/api/**` and `GET /api/cli/nd.tgz`), `nd --version`, and a deduplicated non-blocking `stderr` update notice in `packages/nd-cli/src/version.mjs` + `runtime.mjs` + `cli.mjs` whenever the server advertises a newer CLI release.

## 2026-12-09 - ND-1014: Global NexusDash agent skill for the standalone nd CLI

- Claimed ND-1014 (`cmxg5v9dz001q08jydzqmxzhw`), moved it to In Progress, and stacked `feature/nd-1014-global-nd-skill` on `feature/nd-950-browser-cli-pairing` in a dedicated `../nexus_dash_nd1014` worktree so CLI + Skill + cross-identity can be verified together before merging.
- Authored the compact single-source global `nexusdash` skill at `packages/nd-cli/skill/SKILL.md` (bundled in `@nexusdash/nd-cli` `v0.2.0` and served at `GET /api/cli/skill` with `x-nexusdash-cli-version`) teaching progressive `nd --help` discovery, `nd status` / `ND_PROFILE` / `--profile` identity verification, search-before-create discipline, permission/Done boundaries, and `nd login` recovery with zero upfront MCP schema overhead.
- Added `nd skill install|status|uninstall|show|path` (`packages/nd-cli/src/commands/skill.mjs`) installing `~/.agents/skills/nexusdash/SKILL.md` and syncing detected `~/.gemini/skills`, `~/.claude/skills`, and `~/.codex/skills` directories (or `--all` / `--target` / `--dir`) without touching sibling skills.
- Promoted standalone `nd` CLI & global agent skill above legacy device pairing in `components/project-dashboard/agent-identities-panel.tsx` and `components/agent-onboarding/agent-onboarding-guide.tsx`, updated `packages/nd-cli/README.md` and `docs/runbooks/portable-agent-identities.md`, and added unit, route, bundle, and component regression tests (`tests/scripts/nd-cli-skill.test.ts`, `tests/api/agent-cli.route.test.ts`, `tests/components/agent-identities-panel.test.tsx`).

## 2026-12-27 - ND-1225: Refine Agent Access UI to strict minimum centered on nd CLI & Skill

- Claimed ND-1225 (`cmy52ubnr000207l8xqgjf53g`), moved it to In Progress, and worked in dedicated worktree `../nexus_dash_nd1225` (`feature/nd-1225-refine-agent-access-ui`).
- Distilled `components/project-dashboard/agent-identities-panel.tsx` and `components/project-dashboard/agent-device-access.tsx` into a calm Operate-mode hierarchy: identity list with semantic `Active` status pills, compact permissions summary, a primary copy-ready `Connect standalone nd CLI & agent skill` section (with clipboard copy feedback + `/api/cli/skill` link), device authorizations with collapsed `Permissions & device details`, single-line `Active sessions (0)` empty state, and visually quiet collapsed secondary/legacy disclosures (`Authorize a device`, `Recent activity`, and `Legacy API credentials`).

## 2026-12-30 - Board search invalidation

- Removed the full-board JSON revision built on every task change. Active
  searches now compare immutable task snapshots by ID and searchable fields.
  The combined task list remains available to navigation and related tasks.
- Rejected an initial query gate that delayed the first keystroke by 88 ms
  at 10,000 tasks. With the new comparison, `node scripts/benchmark-board-search.mjs`
  measured a 10,000-task idle edit at 99.96 to 4.32 ms and search activation
  at 0.07 to 0.11 ms on Node 24.15 (production React hook in jsdom, medians
  of ten alternating trials against e93218f5). Card rendering and network
  time are excluded. All 20 focused filter and search tests passed.

## 2026-12-27 - ND-1224: Orchestrator-delegated short-lived worker identities via `nd delegate`

- Claimed ND-1224 (`cmy52u9xg000608l2o5i8bg1r`), moved it to In Progress, and built in dedicated worktree `../nexus_dash_nd1224` (`feature/nd-1224-orchestrator-delegation`).
- Added `canDelegateIdentities` (default `false`, owner-only) and `delegatedByCredentialId` self-relation on `ApiCredential` (`20261227010000_nd1224_orchestrator_delegation`), with live parent liveness/scope/Done ceiling enforcement and cascade session termination on parent deactivation in `lib/services/agent-runtime-service.ts`.
- Added `POST /api/projects/{projectId}/agent-identities/delegate` (`app/api/projects/[projectId]/agent-identities/delegate/route.ts`), OpenAPI spec entry in `lib/agent-onboarding.ts`, owner UI toggle + delegated badge in `components/project-dashboard/agent-identities-panel.tsx`, and `nd delegate --name WORKER --as PROFILE` in `@nexusdash/nd-cli` `v0.3.0` (`packages/nd-cli/src/commands/delegate.mjs`, `packages/nd-cli/skill/SKILL.md`).

## 2026-12-30 - Local fleet replay harness

- Added synthetic tool-failure cases, offline controls and a subscription-only
  Codex runner with a reserved split, quota checks and resumable measurements.
- Ran repeated GPT-6.3 Astra trials against the original instructions and
  candidate guidance in an isolated worktree. Only the offline controls run
  in CI. The [guide](evals/fleet/README.md) explains the scoring limitations.
- Made the short guidance from the six-case follow-up the default replay
  stage. Explicit stage names preserve the original comparison.

## 2026-12-30 - Calendar week grid rendering

- Shared one local clock formatter per render and reused event labels and
  day headings across both responsive layouts. All 11 targeted tests passed.
- Run `node scripts/benchmark-calendar.mjs` with dependencies installed and
  base e93218f5 available. Production React static rendering on Node 24.15
  (fr-FR, Europe/Paris) took 46.01 to 2.96 ms for 28 timed events and
  255.14 to 11.22 ms for 500, using medians of ten alternating trials after
  warmup and checking identical HTML. Under variable host load an earlier
  pilot measured 49.99 to 3.30 ms and 463.56 to 52.07 ms respectively.
  These timings exclude browser layout, network and calendar synchronization.
