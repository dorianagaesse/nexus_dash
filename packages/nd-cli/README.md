# `@nexusdash/nd-cli` (`nd`)

Standalone NexusDash CLI for reusing an existing project agent identity across machines with browser-approved pairing and zero prompt ceremony.

## Install outside the repository checkout

```sh
npm install -g https://nexus-dash.app/api/cli/nd.tgz
```

For another NexusDash deployment origin (such as local development or preview):

```sh
npm install -g http://localhost:3000/api/cli/nd.tgz
```

## Pair with an existing agent identity

```sh
nd login
```

`nd login` opens `/cli/authorize` in your browser with an eight-character confirmation code. Sign in as the project owner, choose the project and existing agent identity (for example **Oscar**), review or narrow the installation permissions, and approve. The 90-day installation grant and cached runtime bearers are stored in the OS credential vault (Windows DPAPI, macOS Keychain, or Linux Secret Service), outside any repository checkout.

## Install the global agent skill (ND-1014)

Install the bundled compact `nexusdash` skill once so coding clients (Antigravity, Codex, Claude Code, Gemini CLI) discover `nd` automatically from any repository without needing CLI commands in your prompts:

```sh
nd skill install
nd skill status
```

`nd skill install` writes `~/.agents/skills/nexusdash/SKILL.md` and syncs into any detected `~/.gemini/skills`, `~/.claude/skills`, or `~/.codex/skills` directories (pass `--all`, `--target <name>`, or `--dir <path>` to customize; `nd skill uninstall` removes it cleanly). The same skill is also served at `GET /api/cli/skill`.

## Work from a normally started coding client

Open Codex, Claude Code, Gemini CLI, or any terminal-capable coding client normally and give it the task. No pairing codes, broker setup commands, credentials, or session IDs are needed in the conversation:

```sh
nd tasks search "ND-950"
nd task show ND-950 --comments
nd task comment ND-950 "Investigated root cause; opening PR next."
nd task status ND-950 "In Progress"
```

## Command reference

Use `--help` or `-h` before or after a command's arguments to see its usage without running it. For example, `nd card attachment delete card1 file1 --help` leaves the attachment in place. Use `--` to pass the remaining arguments literally, as in `nd actors search -- --help`.

Every command accepts `--profile NAME` and `--json` where output is meaningful.

| Area | Commands |
| --- | --- |
| Tasks | `nd tasks search`, `nd tasks list`, `nd task show/create/update/status/delete/archive/unarchive`, `nd tasks reorder`, `nd tasks bulk` |
| Comments | `nd task comment`, `nd task comments`, `nd task comment edit/delete/reactions/react/unreact` |
| Attachments | `nd attachment add/upload-url/finalize/cleanup/delete/download` |
| Project | `nd project show`, `nd actors search` |
| Epics | `nd epics list`, `nd epic show/create/update/delete/archive/unarchive` |
| Roadmap | `nd roadmap show`, `nd roadmap phase create/update/delete/reorder`, `nd roadmap event create/update/delete/reorder/move` |
| Meeting notes | `nd notes list/show/create/update/delete`, `nd note action update` |
| Context cards | `nd cards list`, `nd card show/create/update/delete`, `nd card attachment upload-url/finalize/cleanup/delete/download` |
| Attention | `nd attention mentions`, `nd attention assignments` |
| Delegation | `nd delegate --name WORKER --as PROFILE --scopes s1,s2 [--ttl 8h] [--label LABEL] [--allow-done]` |
| Raw API | `nd api <METHOD> <path> [--body JSON \| --body-file FILE]` |

First-class commands cover all 59 documented project-scoped operations in the agent API v1 OpenAPI document (plus task comment deletion, which the API supports but the document does not yet list). `nd api` forwards any other method and path under the project scope, so no endpoint is out of reach. Run `nd --version` to check the installed version (`nd` also warns once on `stderr` when the server advertises a newer CLI release via `x-nexusdash-cli-version`).

## Identity selection granularity

Each CLI execution selects its identity by **profile** (`ND_PROFILE`, defaulting to `default`, or `--profile <name>` on individual commands):

```sh
nd login --profile oscar
nd login --profile nova

ND_PROFILE=oscar codex
ND_PROFILE=nova claude
```

`nd` intentionally has no mutable global `use`/`switch` command. Reconnecting or adding one profile never alters the actor of another concurrent execution.
