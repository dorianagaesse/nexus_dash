# NexusDash repository instructions

Use this file for rules that apply throughout the repository. Read other
documentation when the task calls for it:

| Need | Source |
| --- | --- |
| Product and architecture orientation | `project.md` |
| Setup, environment, scripts, and runtime | `README.md` |
| Board tasks, branches, PRs, and preview handoff | `docs/runbooks/agent-workflow.md` |
| Local validation | `docs/runbooks/local-validation.md` |
| Deployment workflows | `docs/runbooks/github-actions-workflows.md` |
| Historical decisions | `adr/decisions.md` and focused ADRs in `adr/` |
| Past execution details | Search `journal.md` for the relevant task or date |

`journal.md` is a reference, not a startup read.

## Work and delivery

- Keep a scoped request or delegated step within its stated boundaries. Ask
  for operator help only when the requested work depends on it. If board
  access is unavailable, continue any independent, authorized local work.
- Verify the checkout and discover uncertain paths before opening files
  (`git rev-parse --show-toplevel`, `git ls-files` or `rg --files`). Read
  the current target before editing, refresh it after concurrent changes
  and match enough context to identify a single location.
- The Nexus Dash project at <https://nexus-dash.app> owns task status,
  sequencing, relationships, and task briefs. For work tied to a board card,
  read its description and acceptance criteria before implementation. Search
  the board before creating a duplicate card. A direct user request for a
  small, cardless change can proceed from that request.
- Keep each change on a dedicated branch and PR. Start from current
  `origin/main`; use a separate worktree when the checkout is dirty or agents
  are working concurrently. Use the matching `feature/`, `fix/`, `docs/`,
  `refactor/`, or `chore/` prefix. For cardless work, use a descriptive slug.
- For a board task, move the card to In Progress and leave a pickup comment
  when work starts. Leave a completion comment when the job is done. Make both
  comments as short as possible, in plain English; state the next step or
  handoff evidence, one topic per comment, without repeating the card. The
  reviewer or PR merger moves the card to Done.
- Prefer reactions to existing task comments for acknowledgments, agreement,
  thanks, or confirmation whenever they convey the full message. Reserve text
  for new information and required pickup/completion evidence; see the
  comments and reactions guidance in `docs/runbooks/agent-workflow.md`.
- Push the branch and open a reviewable PR for repository changes unless the
  user explicitly asks otherwise. Handle applicable review feedback and
  report the delivered commit SHA. See the agent workflow runbook for status,
  review, and handoff details.
- Leave the PR ready for the owner. Merge or enable automatic merging only
  on explicit instruction. A request for quick readiness leaves that decision
  with the owner. Report an unavailable review separately from a clean review.

## Code boundaries

- Follow established patterns; prefer reusable, focused code and separated
  responsibilities over duplication.
- Keep `@/lib/prisma` access in `lib/services/**`. API routes and server
  actions parse input, call services, and map the response or redirect.
- Enforce project authorization in services.
- Read server environment values through `lib/env.server.ts`. Never commit
  credentials or tokens.

## Nexus Dash agent identity

- When the standalone `nd` CLI is installed and connected for this profile
  (`nd status` succeeds under `ND_PROFILE` or `default`), use `nd` task commands
  (`nd tasks search`, `nd task show`, `nd task comment`, `nd task status`) directly
  without asking for pairing codes, broker setup, credentials, or session IDs.
  Selection granularity is per CLI profile (`ND_PROFILE` or `--profile NAME`) with
  no global mutable switch. If `nd` reports expired or revoked authorization, stop
  Nexus Dash API work and ask the operator to run `nd login` in their terminal;
  never fall back to `.config/` keys or another profile. See
  `docs/runbooks/portable-agent-identities.md`.
- For an explicitly selected normal-start broker identity, open a session through
  `node /absolute/nexus_dash/scripts/nd-agent.mjs session open` with the owner's
  exact origin/project/identity IDs and your execution description. Retain its
  non-secret session reference in this conversation and pass `--session ID`
  to every `session status|request|close` invocation. Verify status before
  writes. Each concurrent conversation opens its own session; no cwd, terminal,
  profile or global current-identity selection identifies a conversation.
  See `docs/runbooks/portable-agent-identities.md` for broker setup and recovery.
- When launched with `ND_AGENT_URL` and `ND_AGENT_CAPABILITY`, use the bound
  session through `node scripts/nd-agent.mjs request`. The launcher has already
  selected the identity; do not inspect the OS vault or select another key.
  Missing, expired, or rejected bindings fail closed without credential fallback.
  See `docs/runbooks/portable-agent-identities.md`. The rules below apply to
  legacy workflows when no runtime workflow was explicitly selected.

- Preserve the legacy credential mapping for the coding client:
  - Codex: `.config/.nd-codex.env`
  - Claude Code running DeepSeek: `.config/.nd-deepseek.env`
  - Gemini CLI: `.config/.nd-gemini.env`
- This project's documented Claude Code identity is DeepSeek. If its actual
  provider differs, configure a separate identity before legacy Nexus Dash
  access; do not use the DeepSeek key for another provider.
- If the client is unclear, its file is missing/empty, or its key is not
  configured, stop legacy API work and report the setup needed. Never use
  `.config/.nd-nexus-dash.env` or another client's credential as a fallback.
- A missing, closed, expired or rejected runtime binding stops that workflow.
  Never inspect the vault, switch sessions, load a legacy key or reauthorize
  automatically to recover access. Only the trusted helpers handle credentials.
- Exchange the selected API key for a short-lived bearer token at runtime.
  Never print, commit, or put either token in task content. The setup and
  verification procedure is in `docs/runbooks/agent-workflow.md`.

## Validation and documentation

- For code changes, run `npm run lint`, `npm run rls:check`, `npm test`,
  `npm run test:coverage`, and `npm run build` before handoff. Run
  `npm run test:e2e` for changed UI, auth, calendar, or upload flows. For
  Prisma, RLS, tenant ownership, or runtime database role changes, also run
  the PostgreSQL matrix in `docs/runbooks/rls-tenant-isolation.md`.
  Documentation-only changes need `git diff --check` and link/reference review.
- When preview validation is required, deploy the active branch ref and verify
  that the workflow checked out that ref. Record the workflow run and result.
  Follow `docs/runbooks/github-actions-workflows.md`.
- Update the affected documentation in the same PR. Log meaningful execution
  events in `journal.md`; record architecture decisions in `adr/decisions.md`
  or a focused ADR. Keep `project.md` architectural rather than a copy of the
  live task queue.
