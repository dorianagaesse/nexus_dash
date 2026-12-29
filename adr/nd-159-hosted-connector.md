# ND-159 · Hosted NexusDash integration

Decision for the private pilot, 2026-12-29. The transport is stateless JSON responses over Streamable HTTP. ChatGPT and Codex connect to the same Next.js deployment. Retain the paired nd CLI and its skill for terminal agents. The CLI uses REST and the OS vault. The server calls ND services directly. Both share reference and summary functions from the distributable CLI package. No remote shell or CLI pairing is involved.

## Identity and trust

The client discovers OAuth metadata at the public issuer. Pin issuer-aware ChatGPT and Codex client IDs and exact callbacks with variable loopback port for Codex. Do not fetch arbitrary client documents. ND identifies the human through its existing session and displays the requested project and scopes. A public client ID alone cannot authenticate software. PKCE S256 binds the exchange to the initiator. Echo state and issuer. Codes last two minutes, access tokens five minutes, optional rotating refresh families at most 30 days. Only opaque digests are stored. No audience, subject or project comes from tool arguments. Disconnect removes one family, including its access token and pending intents. Reconnect for a different project. Never substitute an owner or a human grant for an agent identity.

A grant fixes the human, client, resource, selected project and original scope ceiling. Resolve current membership and module permissions per request. Use human actor RLS for project data. Pre-authentication grant lookup and quota buckets are service-enforced. Proposal content has forced RLS. The normal task services continue to own notification, attribution and status behavior. Only an explicit human unit of work may share their transaction, with actor and private-note mode fixed. Review reloads current state, serializes per grant, locks the task, checks the fingerprint and consumes the proposal in the same transaction as the mutation. Client tool annotations cannot authorize any change.

## Scope and rollout

Compact projections avoid putting whole boards in model context. Private notes, personal tasks, attachment URLs, raw files, calendars, agent administration, delete, bulk and archive are excluded. Write tools stage proposals, which can be applied only by a human browser action. Treat returned project content as untrusted. Release first to synthetic preview projects, then verified clients read-only, then separately approved writes. Measure latency, error rates, access refusals, approval outcomes and tokens per successful workflow. Disable writes or the whole endpoint and revoke grants on disclosure or duplicate effects. See the [operator guide](../docs/runbooks/hosted-connector.md).

The optional Cloudflare experiment runs fixed programs over synthetic fixtures outside the application. Its SDK is experimental. Keep generated code, Worker credentials and unrestricted API access out of ND. Require independent security review and a measured end-to-end benefit over compact MCP before considering a runtime integration.

