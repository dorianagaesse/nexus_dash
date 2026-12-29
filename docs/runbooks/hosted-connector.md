# Hosted NexusDash connector

Private pilot only. The operator owns the Vercel deployment, project database and private package. The project owner controls access. Use [the ADR](../../adr/nd-159-hosted-connector.md) for identity and service boundaries. The application requires no OpenAI key or separate OAuth client secret. The paired nd CLI continues to work independently.

## Preflight and activation

- Use the [local validation environment](local-validation.md) and a disposable database. Run migrations with the migration role, then the [runtime matrix](rls-tenant-isolation.md), including the Realtime stub before migrations. Run the application with the restricted runtime role.
- No mode enables itself. Missing or invalid settings keep POST /mcp and metadata routes closed. For local testing, use ND_MCP_ORIGIN=http://127.0.0.1:3000 and ND_MCP_MODE=read. Use the same host for browser cookies and callbacks. For full E2E set ND_MCP_MODE=write and run npm run test:e2e -- tests/e2e/nd-158-connector.spec.ts. The test intercepts the external callback locally. Never run this fixture against a live database.
- On Vercel require an exact HTTPS ND_MCP_ORIGIN, ND_MCP_ENV matching VERCEL_ENV, ND_MCP_REVISION matching the checked-out COMMIT_SHA and ND_MCP_PILOT_USER matching a single ND user ID. Preview additionally requires PREVIEW_AUTH_ORIGIN to match. The deployment workflow owns these values on preview. No preview credential may be shared with production.
- Run the [preview workflow](github-actions-workflows.md) with the explicit branch and default disabled mode. Verify the run SHA, readiness, migration target, preview alias and disabled MCP response. Check the user and test project belong only to staging. Never share a Vercel bypass token with a plugin. Stop if remote HTTPS or callbacks are unavailable.
- Only after that verification, dispatch from the same revision with preview_connector=read and the synthetic preview user. Run the metadata and refusal checks below. Confirm real model and account support before relying on any host. Rehearse renewal, revoked bearer denial, hidden modules and foreign project isolation. Only then repeat with write. Rehearse rollback and return the preview to off after trials. The private release does not depend on the Cloudflare trial.
- Production requires separate security review, approved migration, pilot user and user-authorized deployment. Keep the approved origin, client callback list and audience isolated. Start read-only. Add task proposals only after verifying review, cancel, expiry, retry, attribution, live refresh and revocation. No production activation is implied by merging the source.

## Installation

The [private package](../../plugins/nexusdash/README.md) defaults to production URLs and read access. Generate a distinct folder for each target with the following command and zip the **contents** of the output folder. Do not mix host URLs. Each build requires a clean output folder. Optional --meetings and --writes request extra scopes only when supported. Review names, scopes and endpoints before installation.

```sh
node scripts/package-connector.mjs preview https://YOUR-STABLE-PREVIEW-ORIGIN
```

In [ChatGPT Plugins](https://chatgpt.com/plugins), choose **+ → Add custom MCP server**, use the HTTPS origin followed by /mcp and OAuth, then create the private plugin. Sign in to ND, choose a project and grant the smallest useful subset. Check extended access for rotating refresh tokens. A local package or direct connection can be used where supported. Refresh tool metadata and reconnect after changing scopes. Check [OpenAI's connection guide](https://developers.openai.com/plugins/deploy/connect-chatgpt) for account policy and the [packaging guide](https://developers.openai.com/plugins/build/plugins) for host changes.

For [Codex](https://learn.chatgpt.com/docs/extend/mcp?surface=cli), use the same endpoint. For clients without issuer-bound CIMD support, use the pre-registered public ID nd-codex with the IPv4 loopback callback. Never put a bearer token into config. Example for an enabled read pilot in config.toml follows.

```toml
[mcp_servers.nexusdash]
url = "https://YOUR-STABLE-PREVIEW-ORIGIN/mcp"
scopes = ["project:read", "task:read", "epic:read", "offline_access"]
```

Run codex mcp login nexusdash, then codex mcp list. Test in a new conversation. In ND, open /connect to review and disconnect. To switch projects disconnect first and reconnect. Run codex mcp logout nexusdash to clear local access and codex mcp remove nexusdash to remove configuration. No ND process or repository checkout is required.

## Verify and diagnose

1. Run node scripts/check-connector.mjs HTTPS_ORIGIN read. Check the discovered issuer, authorization, token and revocation URLs, PKCE S256, scopes and unauthenticated 401 challenge. The expected issuer has no trailing slash. Check the [documented issuer-bound callbacks](https://developers.openai.com/plugins/build/auth) when diagnosing client registration. ND accepts only the pinned public clients and does not provide dynamic registration.
2. Run MCP Inspector using Streamable HTTP. Use a disposable authorized connection. Test initialize, tools/list, project_summary and search_tasks before task detail. Check forbidden tools remain absent on a restricted grant. A 404 usually means disabled or mismatched configuration. A 401 means reconnect. A 429 means wait for the next window. Do not log requests, OAuth query strings, cookies, PKCE values or task text.
3. Exercise the [client matrix](../reports/nd-158-connector.md). Verify counts and task links against ND. A user must explicitly apply a proposal on the trusted ND origin. The proposal expires in ten minutes. Retry an identical request with the same key. Changed or expired input requires a new review. Inspect change_status before retrying uncertain results.
4. Inspect connector.request for endpoint, status and elapsed time and connector.call for actor, project, grant ID and tool outcome. Grant IDs alone cannot authorize calls. Review repeated 401/403/429s, latency and unusual approval rates. During the pilot investigate over 5% service errors in five minutes or p95 above five seconds. Stop immediately for any unauthorized result, duplicate write or failure of revocation.
5. Turn off writes by redeploying read mode. To shut down, disconnect grants, deploy off, remove the private package and check older immutable preview deployments too. A new deployment alone cannot invalidate existing grants on old deployments. For emergencies, an authorized database operator can revoke a selected grant by deleting its McpGrant row. Cascade removes pending intents. When needed revoke all grants for the affected resource before restoring a prior release. Use the existing deployment rollback procedure, keep additive tables and verify REST and CLI continuity.
6. No static connector client secrets require rotation. For compromised access, revoke the grant, terminate compromised ND sessions and require fresh consent. Rotate platform credentials through existing incident procedures. Tokens expire independently. Consumed proposals erase their bodies. Expired grants and stale quota buckets are collected on subsequent traffic. Purge expired grants at pilot teardown. Keep only sanitized aggregate trial evidence, versions and workflow IDs. Delete local raw test traces at the end of the run and restrict diagnostic log retention to seven days.
