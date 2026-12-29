# NexusDash Project Overview

This file is an orientation map. Check the implementation and `README.md` for
current behavior and runtime details; the Nexus Dash board owns active work.

## 1. Vision

NexusDash is a personal/team execution workspace that keeps project planning, delivery tracking, contextual notes, file attachments, and calendar execution in one place.

## 2. Product Areas

- Email/password sign-up and sign-in from `/`.
- Email verification and password recovery lifecycle for credentials accounts.
- DB-backed session authentication with protected app routes (`/projects/**`, `/account/**`).
- Multi-project workspace with project CRUD.
- Project sharing v2 with owner-managed invites, role-based membership, email-bound invitation flows, and resumable invite acceptance.
- Owner-managed module restrictions for invitations and memberships, with shared human/agent capability names, service checks, and restrictive PostgreSQL policies.
- Project dashboard with core panels:
  - Project Todos combines shared meeting actions and creator-private personal
    todos, with one completion queue and responsibility filters.
  - Context cards (create/edit/delete + attachments)
  - Meeting notes with searchable project-scoped history, creator-controlled
    private/team visibility, section-specific screenshot attachments with paste,
    upload, and preview, task-style labels, label filters, structured
    participants, preparation inputs, meeting outputs, todo tracking, overdue
    highlights, state, and archived done notes
  - Roadmap event-first milestone lanes with grouped child events, drag-and-drop regrouping, and target-date planning
  - Kanban board (`Backlog`, `In Progress`, `Blocked`, `Done`) with reorder, deadline/comment visibility, task epic links, and task detail modal
  - Project epics registry with dedicated epic CRUD, automatic status/progress, and linked-task rollups
  - Google Calendar panel (read/create/update/delete events when connected)
  - Broadcast-backed live project refresh with typed activity events for task,
    task-comment, and context-card mutations; dashboards apply safe remote
    updates directly, keep bounded adaptive polling and broad refresh as
    fallbacks, and acknowledge local mutations to avoid self-refresh prompts
- Notification center:
  - durable per-user in-app inbox at `/account/notifications`
  - unread/read state and resolved lifecycle
  - project invitation delivery, accept/decline actions, and notification-aware account menu counts
  - account-scoped live notification snapshots over private Broadcast channels
    with polling fallback so unread counts, awareness banners, and
    notification-center rows update without navigation
  - foundation for future mention and activity producers
  - DB-backed notification email orchestration for project activity digests,
    invitation reminders, and three-day task due-date reminders, with
    recipient/project grouping, debounce timing, and outbound delivery records
- Task comments:
  - project-scoped, append-only task discussion threads
  - chronological author-attributed comment history in the task detail modal
  - lazy-loaded thread reads with lightweight board-level comment counts
  - agent-authored comments keep project credential attribution by displaying
    the current name and descriptive labels from a retained public author
    identity, plus a shared agent avatar; updates apply to old comments too
- Project-scoped agent access:
  - persistent identities with per-identity scopes and Done capability, separately
    authorized devices, standalone browser-approved `nd` CLI installations (`packages/nd-cli`
    and `/cli/authorize`), OS-vault-backed independent CLI/broker or launcher access,
    and concurrent sessions with live revocation checks
  - owner-managed API credentials in project settings, with an independently
    controlled move-to-Done permission on each credential (off by default)
  - one-time raw API key reveal with rotate/revoke lifecycle
  - short-lived bearer token exchange for supported project/roadmap/task/context APIs
  - audit trail for credential lifecycle and request use
  - hosted agent onboarding at `/docs/agent/v1` with account-level developer entry and OpenAPI JSON contract
- Attachment system for tasks and context cards:
  - Link + file attachments (PDF, images, audio, video, text, CSV, JSON, ZIP, and Office documents)
  - Inline preview for images, PDFs, audio, and video; download links for other allowed types
  - Local storage provider and Cloudflare R2 provider
  - Provider-aware upload flows (form upload + direct upload pipeline)
- Per-user Google Calendar credential ownership and per-user calendar target setting (`/account/settings`).
- Operational baseline:
  - Health probes (`/api/health/live`, `/api/health/ready`)
  - Request ID propagation (`x-request-id`)
  - Structured server logging

The optional [hosted MCP connector](adr/nd-159-hosted-connector.md) is a human OAuth surface. One grant selects a project. Reads use bounded service projections, and a separate signed-in ND approval commits proposed changes. Local CLI identities remain independent.

## 3. Architecture and Stack

- Framework: Next.js 16 App Router + TypeScript strict
- UI: Tailwind CSS + Shadcn UI + Lucide + `@hello-pangea/dnd`
- Data: Prisma 7 + PostgreSQL
- Auth model (current):
  - Credentials onboarding + DB sessions for humans
  - Project-scoped agent API credentials exchanged into short-lived signed bearer tokens
  - Google OAuth used for Calendar integration (user-scoped credentials)
- Storage: `StorageProvider` abstraction (`local` or `r2`)
- Testing: Vitest + Playwright
- Runtime/deploy: Docker, GitHub Actions, Vercel CLI staged production deploy/promotion/rollback
- Realtime transport: private Supabase Broadcast channels backed by database
  triggers when enabled, with bounded adaptive polling fallback.
  `adr/task-372-supabase-realtime-authorization.md` defines the channel and
  authorization contracts.
- Notification email scheduling: GitHub Actions currently invokes the protected
  dispatcher every 30 minutes as an early-production bridge while Vercel remains
  on Hobby and no managed scheduler is in use. This keeps grouped email
  delivery active with app-owned idempotency, while still depending on GitHub
  scheduled workflow reliability rather than a hard real-time worker.

## 4. Data Model Snapshot

Current schema includes:

- Auth/session: `User`, `Account`, `Session`, `VerificationToken`
- Authorization boundaries: `Project.ownerId`, `ProjectMembership` (`owner|editor|viewer`)
- Agent auth: `ApiCredential`, `ApiCredentialScopeGrant`, `AuthAuditEvent`
- Domain: `Project`, `ProjectActivityEvent`, `RoadmapPhase`, `RoadmapEvent`,
  `Epic`, `Task`, `Resource` (context cards), `ProjectMeetingNote`,
  `ProjectMeetingNoteAction`, `TaskBlockedFollowUp`. Meeting notes store
  task-style `labelsJson`, creator-controlled `visibility` (`private` by
  default, or `team`), and a simple state (`prepared`,
  `actions_in_progress`, `done`) so done notes can be shown in an archived
  list; open todos are considered overdue seven days after the meeting date for
  project-page highlighting.
- Collaboration on tasks: `TaskComment` with optional agent credential
  attribution metadata for agent-authored comments
- Attachments: `TaskAttachment`, `ResourceAttachment`, and `MeetingNoteScreenshot` with `uploadedByUserId`
- Calendar: `GoogleCalendarCredential` (one row per user)
- Notification email orchestration: `ProjectNotificationEmail` and
  `ProjectNotificationEmailItem`

Source of truth: [`prisma/schema.prisma`](./prisma/schema.prisma)

## 5. Delivery and Operations Baseline

- `npm run dev` and `npm run start` run `prisma migrate deploy` before app startup.
- Runtime config is validated at server startup via `validateServerRuntimeConfig()`.
- Supabase-backed Vercel Preview and Production runtimes are pinned to an
  environment-scoped expected project ref. Preview accepts its immutable
  deployment origin plus one explicit stable OAuth alias; arbitrary aliases
  fail closed.
- CI quality gates:
  - `Quality Core`
  - `E2E Smoke`
  - `Container Image`
- GitHub Actions workflow inventory is tracked in
  `docs/runbooks/github-actions-workflows.md`.
- CD workflow supports:
  - staged production deploy
  - manual preview deploy
    - verifies immutable Preview target, revision/environment metadata, and
      database readiness before assigning and verifying the stable OAuth alias
      and publishing both URLs
  - promote
  - rollback

## 6. Source-of-Truth Docs

- Product/runtime overview: `README.md`
- Shared agent rules: `AGENTS.md`
- Detailed agent workflow: `docs/runbooks/agent-workflow.md`
- Task queue, status, and sequencing: the Nexus Dash project kanban — the
  active task's card is also its brief (client-specific agent credentials
  follow `AGENTS.md`; template in `.nd-nexus-dash.example.env`)
- Migration record: `tasks/backlog.md`
- Execution log: `journal.md`
- Architecture decisions: `adr/decisions.md` + task-specific ADRs in `adr/`
  (including `adr/nd-541-tasks-kanban-domain-boundary.md` for modular-monolith
  domain boundaries and service/persistence seams)
