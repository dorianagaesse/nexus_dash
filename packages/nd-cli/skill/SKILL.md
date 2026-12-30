---
name: nexusdash
description: Work on NexusDash tasks, epics, roadmap, context cards, meeting notes, and agent attention using the standalone `nd` CLI. Use whenever the user mentions NexusDash, an `ND-###` task reference, board status/comments, epics, roadmap milestones, or project agent identities.
---

# NexusDash (`nd` CLI)

Use the standalone `nd` CLI for all NexusDash reads and writes. Never read `.config/.nd-*.env`, never ask for raw API keys, pairing codes, or session IDs, and never print or paste credentials into task content.

## 1. Confirm identity and profile before writing

- For board work, run `nd status` (or `nd status --profile <name>`) separately. Check its result before issuing a task command. Verify the project, identity, and granted scopes before writing. Local work that needs no board access can proceed independently.
- Respect isolated profiles: each invocation resolves `ND_PROFILE` (default `default`) or `--profile <name>`. Never alter another execution's actor; use `--profile <name>` or `ND_PROFILE=<name>` for concurrent identities.

## 2. Discover commands progressively

- Do not guess flags or craft raw `curl` calls. Run `nd --help` for command groups and `nd <command> --help` for exact flags.
- Prefer typed commands first:
  - Tasks & comments: `nd tasks search|list|reorder|bulk`, `nd task show|create|update|status|delete|archive|unarchive|comment|comments`
  - Project structure: `nd project show`, `nd actors search`, `nd epics|epic`, `nd roadmap`, `nd notes|note`, `nd cards|card`, `nd attachment`, `nd attention`
  - Orchestrator delegation: `nd delegate --name WORKER --as PROFILE --scopes s1,s2 [--ttl 8h]` (strict subset of scopes; only when owner-enabled)
  - Escape hatch (uncovered endpoints only): `nd api <GET|POST|PATCH|DELETE> <path> [--body JSON | --body-file FILE]`
- Pass `--json` when parsing command output programmatically.

## 3. Core board rules

- **Search before creating:** Run `nd tasks search "<query>"` or `nd epics list` before creating a card or epic so you do not create duplicates.
- **Claim & update status:** Move claimed work to `"In Progress"` (`nd task status ND-123 "In Progress"`). Never move a card to `"Done"` unless the user/reviewer explicitly authorizes it and the active identity has Done permission.
- **Short single-topic comments:** Write brief plain-English comments stating pickup intent, blockers, or handoff evidence (PR link + commit SHA). One topic per comment.
- **Stay within granted permissions:** If a write returns permission denied, stop and report the missing scope instead of working around it.

## 4. Essential daily commands

```sh
nd status
nd tasks search "<query>"
nd task show ND-123 --comments
nd task comment ND-123 "Short update"
nd task status ND-123 "In Progress"
```

## 5. Missing, expired, or revoked access

- If `nd` is not installed, ask the operator to install and pair it once outside any repository:
  ```sh
  npm install -g https://nexus-dash.app/api/cli/nd.tgz
  nd login
  nd skill install
  ```
- If `nd` reports a disconnected profile or expired or revoked authorization, stop board operations. Ask the operator once to run the `nd login` command printed by `nd` in their terminal. Wait for reconnection before retrying. Never fall back to another profile or a legacy `.env` file.
