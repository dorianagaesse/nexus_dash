# GitHub Actions Workflows Runbook

This runbook is the operating inventory for the active NexusDash GitHub Actions
workflows. TASK-269 audited the workflow set and kept all seven workflows
because each owns a distinct operational lane.

The optional deploy-preview inputs `preview_connector` and `preview_connector_user` pin the private MCP trial to one staging user, the checked-out workflow SHA and the stable preview origin. The default is off. Follow the [connector preflight and rollback procedure](hosted-connector.md) before enabling reads, proposals or ChatGPT direct actions. Production ignores both inputs.

## Inventory

| Workflow | File | Purpose | Triggers | Permissions | Secrets / env | Artifacts / outputs |
| --- | --- | --- | --- | --- | --- | --- |
| Check Branch Name | `.github/workflows/check-branch-names.yml` | Enforce branch naming for human and Dependabot PRs. | `pull_request`, `workflow_dispatch` | none | none | check result only |
| Quality Gates | `.github/workflows/quality-gates.yml` | Run RLS inventory validation, lint, unit/API tests, coverage, build, a least-privilege PostgreSQL tenant-isolation matrix, Playwright smoke, and container-image build. | `pull_request`, `push` to `main`, `workflow_dispatch` | `contents: read` | local CI placeholders for DB/email/agent signing; separate admin/runtime PostgreSQL URLs in the isolation job | Playwright report on failure; container image metadata |
| Deploy Vercel (CD + Rollback) | `.github/workflows/deploy-vercel.yml` | Create staged production deployments after green `main`, and run manual preview deploy, staged deploy, promote, or rollback. | successful `Quality Gates` workflow on `main`, `workflow_dispatch` | `contents: read` | Vercel project/token secrets, database/migration URLs, production runtime secrets, OAuth/R2/email/agent secrets as needed | preview/staged deployment URL artifacts and job summaries |
| Notification Email Dispatch Scheduler | `.github/workflows/notification-email-dispatch.yml` | Call the protected notification email dispatcher on the active no-new-cost production cadence. | schedule every 30 minutes, `workflow_dispatch` | none | `NOTIFICATION_EMAIL_DISPATCH_SECRET` or legacy `CRON_SECRET` | dispatcher response and parsed summary in job summary |
| Dependency Security | `.github/workflows/dependency-security.yml` | Run the scheduled/manual npm audit baseline, fail closed on scanner errors, and alert on failures. | weekly schedule, `workflow_dispatch` | `contents: read`; alert jobs also use `issues: write` | none | production/full npm audit JSON plus status/stderr diagnostics; alert issue create/update/close |
| Dependabot Auto Triage | `.github/workflows/dependabot-auto-triage.yml` | Label and approve safe Dependabot lanes, then merge safe green Dependabot PRs. | `pull_request_target` for Dependabot, `workflow_run` after required PR checks | per-job `contents`, `issues`, and `pull-requests` write where needed | `GITHUB_TOKEN` | labels/reviews/merge state; no artifact |
| Dependabot Repair Agent | `.github/workflows/dependabot-repair-agent.yml` | Scan red Dependabot PRs and use Copilot CLI to open repo-owned repair PRs when possible. | weekly schedule, `workflow_dispatch` | per-job read for scan; write for repair PR creation/status updates | `COPILOT_ACTIONS_TOKEN` to activate Copilot CLI; `GITHUB_TOKEN` | PR comments/branches; failed authentication or invalid repair results fail the run |

The Tenant Isolation job creates a minimal `realtime` schema/role/function stub
before Prisma migrations. This makes the guarded Supabase Broadcast policies
and triggers testable on the job's plain PostgreSQL instance.

## Audit Decision

All seven workflows remain necessary:

- Branch policy stays separate from expensive CI so invalid PR branch names fail
  quickly and clearly.
- Quality Gates owns product validation and container-build proof.
- Deploy Vercel owns deploy, promote, and rollback because those actions need
  production/preview environments and Vercel secrets.
- Notification Email Dispatch remains separate from deploy because it is an
  operational scheduler, not a release step.
- Dependency Security remains separate from Dependabot automation because it is
  a repository-wide audit baseline with artifacts.
- Dependabot Auto Triage remains deterministic and bounded to known safe lanes.
- Dependabot Repair Agent remains separate because it uses Copilot credentials
  and may create superseding repo-owned PRs, but does not merge them.

No workflow was deleted in TASK-269. The cleanup tightened token permissions for
workflows that do not need repository access and documented each workflow's
contract so future cleanup can compare against an explicit baseline.

TASK-269 also fixed the Dependency Security workflow's inline JavaScript shell
quoting. Recent scheduled failures were partly caused by Bash expanding
JavaScript template literals before Node could run them; the workflow now uses
quoted heredocs so future failures represent the audit result itself.

## Operator Paths

`Native Agent Identity` (`agent-native-vault.yml`) supplements Quality Gates
for portable-agent runtime changes. It runs native macOS Keychain roundtrips
(both the repository broker vault and the standalone `nd` CLI vault) and native
Linux Secret Service pairing, standalone `nd` browser-approved CLI installation,
and broker commands against disposable PostgreSQL with a NOBYPASSRLS application
role. Each CLI invocation is a fresh process; the long test lets a five-minute
bearer expire before automatic renewal. It uploads `native-identity-evidence`
and can be dispatched against an explicit branch with
`gh workflow run agent-native-vault.yml --ref BRANCH`. It does not simulate a
physical laptop or assert that named client labels are actual IDE conversations.
Record those checks separately.

### PR Validation

1. Open a non-draft PR from an allowed branch prefix.
2. Confirm `Check Branch Name` passes.
3. Confirm `Quality Core`, `Tenant Isolation`, `E2E Smoke`, and
   `Container Image` pass.
4. Review any uploaded Playwright report if E2E fails.

### Preview Deploy

Run `.github/workflows/deploy-vercel.yml` manually:

- `action=deploy-preview`
- `git_ref=<branch-or-sha>`
- Optional `preview_realtime_transport=broadcast|polling` overrides the
  transport only for this deployment. Use it for Broadcast validation without
  changing the shared Vercel Preview environment or other branches. The
  retired `stream` value is rejected.

The `preview-deployment` artifact contains both the immutable deployment URL
and the stable Preview auth URL. It is uploaded only after the workflow verifies
that the immutable URL belongs to the configured Vercel project, targets
Preview, contains the requested revision, reports `APP_ENV=preview`, and can
reach its database. The workflow then assigns `PREVIEW_AUTH_ORIGIN` to that
exact deployment and verifies the alias target and readiness. Use the immutable
URL as deployment evidence and the stable URL for interactive OAuth smoke.
With `preview_realtime_transport=broadcast`, the workflow sets a deployment-only
60-second Realtime token lifetime and creates temporary owner, member, and
non-member sessions in Preview. It checks private channel joins, public-channel
refusal, denied client publishing, and database-owned activity and notification
delivery. A browser check covers two signed-in sessions, token renewal, and
Broadcast to polling degradation while project changes continue to
arrive. It also rejects a signed-out token request, then removes the fixtures.

### ND-654 credential permission rollout

ND-654 moved completion permission to `ApiCredential.canMoveTasksToDone` and
removed `Project.agentCanMoveTasksToDone`. Older immutable Previews still query
the removed column and return 500 from the owner agent-access endpoint, even
when `/api/health/ready` reports healthy. Rebase dependent branches onto ND-654,
regenerate Prisma, and deploy the updated ref. Validate the signed-in owner’s
credential list and per-credential permission controls against the new immutable
URL; replace obsolete Preview links in the PR and board handoff. The shared
Preview schema stays at its forward migration state.

### Shared Preview scope-enum compatibility

ND-130 adds meeting, epic and schedule values to `ApiCredentialScope` and
backfills grants on existing credentials. Older immutable deployments cannot
deserialize those values through a generated Prisma client that predates them;
credential listing can return `P2023` even when readiness and token exchange
work. Credential-management relation reads filter to the scopes supported by
their build before Prisma deserialization, matching token exchange. This read
filter leaves all stored grants intact during label edits, rotation and revoke.

After permission migrations, validate the signed-in owner's credential list and
lifecycle actions as well as readiness. The scope-compatibility browser test
adds newer database enum values without regenerating its older Prisma client.

### ND-185 Preview Migration Recovery

The 2026-10-04 ND-185 Preview run applied
`20261004120000_nd185_epic_leadership`. A later branch revision replaced that
file with `20261004120000_nd185_epic_attribution`; the replacement failed on an
existing `Epic.createdByUserId` column and left a failed Prisma record that
blocks every branch using the shared Preview database.

Keep the already-applied leadership migration unchanged in source control. The
later `20261004230000_nd185_withdraw_epic_leadership` migration moves the schema
to attribution-only. The failed attribution record was marked rolled back by
[recovery run 37242260280](https://github.com/dorianagaesse/nexus_dash/actions/runs/37242260280)
after validating the Preview project and exact migration records. The temporary
recovery workflow action was removed after use. A normal
[Preview deploy run 37242365832](https://github.com/dorianagaesse/nexus_dash/actions/runs/37242365832)
then applied the forward migration, verified runtime readiness, and assigned
the stable Preview auth alias. Production was untouched.

Older branch code that creates epics without attribution values is incompatible
with this shared Preview schema. Rebase those branches after ND-185 merges or
use an isolated Preview database before testing epic creation.

Preview and staged production deploys derive their Vercel Function region from
the runtime Supabase transaction-pooler hostname. An unmapped database region
stops deployment. On a dynamic response, the second code in `x-vercel-id`
identifies the function region; compare it with the database's AWS region.

### Staged Production Deploy

Automatic path:

1. Merge to `main`.
2. Wait for `Quality Gates` on `main`.
3. `Deploy Vercel (CD + Rollback)` creates a staged production deployment.
4. Promote the staged URL manually with `action=promote` and
   `git_ref=<staged-commit-sha>` from the staged deployment summary.

Manual path:

- `action=deploy-production-staged`
- optional `git_ref=<branch-or-sha>`

Production-staged deploys record the checked-out commit SHA in Vercel
deployment metadata and do not run Prisma migrations. Promotion fails closed
unless the deployment belongs to the configured Vercel project and its recorded
SHA exactly matches the checked-out `git_ref`. Before migrations, the promotion
smoke-tests the staged deployment's root route; any non-success response, such
as missing Broadcast configuration, aborts the promotion. Only then does the
workflow expose the migration-only GitHub secret, apply production migrations,
and promote the staged deployment.

This sequencing limits the migration-to-alias window but does not make
destructive schema changes atomic with Vercel promotion. Production migrations
must remain backward-compatible with the currently live release; use
expand/contract migrations when removing or renaming data that live code still
reads.

The same rule applies more broadly to the shared Preview database. Preview
deploys apply pending migrations and validate the resulting runtime schema, but
never reset or roll the database back to a selected branch. Feature migrations
must keep other testable branches compatible; destructive cleanup belongs in a
later contract migration after dependent branches have advanced.

Rollback path:

- `action=rollback`
- `deployment_id_or_url=<known-good-deployment>`

### Notification Email Dispatch

Scheduled production dispatch runs every 30 minutes. Manual dispatch can target
production or an allowed NexusDash preview URL via `target_url`. The workflow
summary shows the dispatcher response and parsed send/reconciliation metrics.

### Dependency Maintenance

- `Dependency Security` runs every Monday at 07:00 UTC and can be run manually.
- Dependabot opens grouped dependency PRs from `.github/dependabot.yml`.
  `vitest-toolchain` groups Vitest and its `@vitest/*` companions across major,
  minor, and patch updates to keep their exact peer dependencies aligned. This
  group remains in the manual-review lane.
- `Dependabot Auto Triage` labels safe lanes and merges only safe Dependabot
  PRs after required checks pass, including `Tenant Isolation (PostgreSQL RLS)`.
  The repair scanner and mirrored replacement-PR statuses include that same gate.
- `Dependabot Repair Agent` runs every Monday at 09:15 UTC. It needs
  `COPILOT_ACTIONS_TOKEN`; a missing or invalid secret fails authentication
  before repair execution. A green scan with no repair jobs does not prove
  Copilot authentication works. Validate it explicitly with:

  ```bash
  gh workflow run dependabot-repair-agent.yml -f healthcheck_only=true
  ```

  Replace an expired/revoked token in the repository Actions secret, then rerun
  this health check before retrying repairs. Never put a token in PR comments
  or workflow logs. See the [2026-11-08 audit](./dependabot-audit-2026-11-08.md)
  for the last observed failure and PR decisions.

#### Dependency Security failure handling

- `scripts/check-npm-audit.mjs` validates each audit JSON before reporting.
  Both modes require non-negative integer counts for `info`, `low`, `moderate`,
  `high`, `critical` and `total` under `metadata.vulnerabilities`. When supplied,
  `--npm-exit` must be `0` or `1`. Missing or malformed reports, npm error
  payloads and invalid exit codes produce a `scanner-error` status and exit
  with code 2. Findings are unknown until a valid report is available.
  High or critical production findings exit
  with code 1. Full-tree findings are reported in the job summary but remain
  informational.
- A failed run opens or updates the GitHub issue titled
  `Dependency Security scan failing`. The issue body records the failure type
  (`findings`, `scanner-error`, or `infrastructure-error`) and the run link.
- The next green run comments on and closes that issue automatically.
- The audit job always uploads the JSON, status, and stderr diagnostics so a
  scanner error can be triaged without re-running the workflow.
- Historical note: the scheduled runs from 2026-07-27 through 2026-10-19
  failed on real high/critical production findings, not scanner errors.
  ND-616 patched the production tree; ND-618 added fail-closed handling and
  the alert issue lifecycle.

## Change Rules

- Keep new workflows single-purpose and add them to this inventory in the same
  PR.
- Add an explicit `permissions` block. Use `permissions: {}` for workflows that
  do not need repository token access.
- Keep deployment-affecting changes aligned with
  `docs/runbooks/vercel-env-contract-and-secrets.md`.
- Keep notification scheduler changes aligned with
  `docs/runbooks/notification-email-dispatch.md`.
- Do not send production secrets to arbitrary manual-dispatch targets.

### Docker identity broker validation
The E2E job enables ND-823's disposable Docker test on its Linux runner. It
starts a disposable Secret Service session with libsecret-tools/gnome-keyring,
pairs into the native Linux vault, and uses local PostgreSQL. Only an isolated
worker transport directory enters each container. No repository secrets are
needed. Windows uses the same test with DPAPI: set `ND_DOCKER_VALIDATION=1`
and run `npm run test:e2e -- tests/e2e/nd-823-docker-broker.spec.ts` with Docker
Desktop Linux containers and OpenSSL. The test cleans up its containers, image,
transport files and its own vault entry.
