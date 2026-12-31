# Local Validation Runbook

This runbook is the repo-owned path for running the full NexusDash local
validation baseline from a clean checkout.

## Toolchain

Use Node.js `24.x`; `24.22.1` or newer carries the October 2026 security\nfixes. The pinned local baseline is recorded in `.node-version` as `24.22.1`\nand CI/deploy use the latest 24.x.

PowerShell options:

```pwsh
# Direct Node LTS install/update through winget.
winget install --id OpenJS.NodeJS.LTS --source winget

# Or, if Node LTS is already installed through winget:
winget upgrade --id OpenJS.NodeJS.LTS --source winget

node -v
npm -v
```

If you prefer a version manager, install one first, then use the repo pin:

```pwsh
winget install --id Schniz.fnm --source winget
fnm install 24.22.1
fnm use 24.22.1
node -v
```

## Local Database

Yes: a Docker container running PostgreSQL is the intended local validation
database. The Compose `postgres` service uses the same database shape as CI:

```text
postgres:16-alpine
postgres/postgres
nexusdash
```

Host-side validation commands use:

```text
postgresql://postgres:postgres@127.0.0.1:5432/nexusdash?schema=public
```

The app container uses Compose networking and connects to:

```text
postgresql://postgres:postgres@postgres:5432/nexusdash?schema=public
```

If you need to point the Compose app container somewhere else, use
`APP_DATABASE_URL` and `APP_DIRECT_URL`. Plain `DATABASE_URL` and `DIRECT_URL`
are reserved for host-side Node/npm validation commands.

## One-Command Baseline

After Node is upgraded:

```pwsh
npm run validate:local
```

That command starts local Postgres, installs dependencies, generates Prisma,
applies migrations, runs lint, unit/API tests, coverage, production build,
installs Chromium for Playwright, and runs the Playwright smoke suite. On Linux
it installs Playwright's required system dependencies as well.

## Manual Baseline

Use this when you want to stop between steps:

```pwsh
$env:DATABASE_URL = "postgresql://postgres:postgres@127.0.0.1:5432/nexusdash?schema=public"
$env:DIRECT_URL = $env:DATABASE_URL
$env:AGENT_TOKEN_SIGNING_SECRET = "local-placeholder-agent-token-signing-secret-0123456789"
$env:RESEND_API_KEY = "local-placeholder-resend-key"
$env:STORAGE_PROVIDER = "local"
# Production-mode builds default to Broadcast and require Supabase Realtime
# config; pin polling for local validation, as CI does.
$env:REALTIME_TRANSPORT = "polling"

npm run db:local:up
npm ci
npx prisma generate
npm run test:rls:realtime-stub
npm run db:migrate
npm run rls:check
npm run lint
npm test
npm run test:coverage
npm run build
npx playwright install chromium
$env:NODE_ENV = "test"
npm run test:e2e
Remove-Item Env:\NODE_ENV
```

If another app uses port 3000, set `PORT` to an unused port before running
`npm run test:e2e`. The local Playwright server and authentication fixtures use
that port. Leave `PLAYWRIGHT_BASE_URL` unset for these locally managed runs;
use it when testing an already deployed preview.

Run the real PostgreSQL tenant-isolation matrix after migrations:

```pwsh
$env:RLS_TEST_ADMIN_DATABASE_URL = "postgresql://postgres:postgres@127.0.0.1:5432/nexusdash"
$env:RLS_TEST_RUNTIME_DATABASE_URL = "postgresql://nexusdash_rls_test:nexusdash_rls_test@127.0.0.1:5432/nexusdash"
npm run test:rls:setup
npm run test:rls
```

The migration/admin URL and runtime URL must remain separate. See
[`rls-tenant-isolation.md`](./rls-tenant-isolation.md).

For the native identity CLI integration, set `PLAYWRIGHT_APP_DATABASE_URL` to
the NOBYPASSRLS runtime URL after setup. Playwright fixtures keep `DATABASE_URL`
as the disposable admin URL, while its app server uses the restricted role.
With an unlocked OS vault, run
`npx playwright test tests/e2e/nd-658-normal-start.spec.ts` (`ND_NATIVE_VAULT_TEST=1`
on Linux/macOS). `ND_LONG_RUNTIME_TEST=1` includes actual five-minute bearer
expiry and renewal. Optional `ND_ACTUAL_CLIENT_TEST=1` also invokes installed
clients using explicit `ND_CODEX_EXECUTABLE`/`ND_CLAUDE_EXECUTABLE` paths and
their existing provider authentication; it uses no ND launcher variables.
Record the actual provider and transcripts separately from synthetic client
labels. The `Native Agent Identity` workflow supplies reproducible headless
Linux vault setup and a separate native macOS Keychain check.

### Agent credential test reports

Playwright includes assertion messages in HTML reports even on success.
Use `expectAgentResponseOk` with an operation label for issuance and delegation
requests. Compare sensitive values before calling `expect` so failures only
show a boolean or status code. Keep one-time URLs out of navigation titles.

Call `protectAgentReports()` from `tests/e2e/helpers/agent-reporting.ts` in
specs that handle credentials. It disables automatic traces, screenshots,
videos and failure page snapshots for those specs. Keep manual screenshots
masked and attach only selected non-secret fields.

Connection errors can include authorization, cookie and preview bypass headers.
The helper redacts them before Playwright writes `error-context.md`. Keep
`redact-request-headers.ts` first in the reporter list so even caught errors
are scrubbed from HTML steps. A CLI `--reporter` override replaces that list.
The PW_TEST_REPORTER environment variable appends another reporter.
Protected specs stop before issuing credentials if an artifact reporter
runs without the redactor. For console output alone, `--reporter=list`,
`line`, `dot` and `null` are supported. Tracing must stay off in protected
specs. These protections do not filter arbitrary console output or manual
attachments. Use `putSignedUpload` for direct storage uploads to keep signed
URLs out of step titles and avoid forwarding app-only headers.

Run `npm test -- tests/scripts/agent-reporting.test.ts` to check the list
output, decoded HTML report and failure attachments against synthetic
headers during a local connection reset and retry.

## App + Database Through Docker Compose

To run the full app and local Postgres through Docker Compose:

```pwsh
docker compose up --build
```

Open `http://localhost:3000`.

## Cleanup

Stop only the local PostgreSQL service without deleting database data:

```pwsh
npm run db:local:down
```

Reset only the local PostgreSQL container and database volume, then start a
fresh PostgreSQL service:

```pwsh
npm run db:local:reset
```

`db:local:reset` intentionally leaves the app `node_modules` and `storage_data`
Compose volumes alone.

If port `5432` is already occupied, choose another host port:

```pwsh
$env:POSTGRES_PORT = "55432"
$env:LOCAL_DATABASE_URL = "postgresql://postgres:postgres@127.0.0.1:55432/nexusdash?schema=public"
npm run validate:local
```
