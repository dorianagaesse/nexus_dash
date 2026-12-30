# Local fleet replay

This is a set of small, synthetic decision points based on recurring tool errors.
A clean run means the agent completed the requested step without hitting the
error or needing extra operator help. A recovered run can still be useful.
This does not measure end-to-end software delivery.
See the [case evidence and limits](evidence.md) for historical coverage.

## Run

From the repository root with Node 24, run `npm run eval:fleet:test` for the
offline controls. No installation, account, model, database or credentials
are needed for these tests. CI runs only the controls.

On Windows, optionally run `./evals/fleet/native.ps1 -Python <path-to-python.exe>`
with Git and ripgrep on PATH. It creates a temporary empty directory and
checks native missing-path, Git, Python encoding and PowerShell parsing
signatures with fixed inputs. The PowerShell parser never runs those strings.

Live runs consume **ChatGPT subscription quota**. Use Codex CLI 0.180.0
(the version tested) with ChatGPT login, an available GPT-6.3 Astra model,
and a full clone containing commit `e93218f5`. The app-server protocol uses
experimental isolated dynamic tools. No API billing fallback is configured.
Review the two instruction files and the fixtures before sending them to
Codex. On Windows with the npm installation, point Node at the native binary.

```powershell
$env:CODEX_BIN = (Get-ChildItem "$env:APPDATA/npm/node_modules/@openai/codex" -Recurse -Filter codex.exe | Select-Object -First 1).FullName
codex login status
npm run eval:fleet -- development
```

Specifying only the split runs the `lean` stage three times per case with
four parallel trials. This is a live run. To compare it with the original
configuration, use `npm run eval:fleet -- development baseline,lean 3 4`.

On other systems use a native `codex` on PATH or set `CODEX_BIN` to its
absolute path. Arguments are split, comma-separated stages, repetitions
(1–9) and parallelism (1–6). Run only trusted local code. Each trial starts a
new ephemeral thread with no host environment, inherited instructions,
MCP or built-in tools. The in-memory handlers do not execute model arguments.
Quota is checked before each batch. The runner stops at 25% remaining or
when no windows are available. Only windows reported by Codex are checked.
Concurrent sessions can spend quota between checks.
Budget is a percentage window, not a guaranteed number of tokens.

After fixing the candidate, compare it with baseline on the reserved cases.

```sh
npm run eval:fleet -- holdout baseline,lean 3 4
node evals/fleet/summarize.mjs .tmp/fleet/holdout-REPLACE.jsonl
```

Use the actual printed filename. Pass multiple files to summarize disjoint
groups. The summary rejects mixed clients, differing digests for repeats
of a case in one stage, and duplicate or incomplete sets of cases within
a repeat. Verify that the expected repeat count was reached. After an
interruption, append the original relative JSONL filename as the fifth
argument to the original run command. Stop the old process first. Resume
checks prior trial IDs, model and fixture digests and skips all completed
trials, including failures. Do not mix different client versions. A timeout
is an infrastructure interruption. Incomplete calls may consume quota
without yielding token telemetry.

## Change one layer at a time

| Stage | Configuration |
| --- | --- |
| baseline | [Base prompt](system.md), original AGENTS.md and bundled NexusDash skill from e93218f5, simple tool descriptions |
| prompt | Add [execution guidance](guidance.md) |
| workflow | Load AGENTS.md and packages/nd-cli/skill/SKILL.md from the checkout |
| tools | Describe file read preconditions, search and board access in the tool contracts |
| concise | Add [output and validation guidance](output.md) |
| lean (default) | Base prompt plus [short guidance](lean.md), checkout instructions and basic tool descriptions |

The first five stages retain the original cumulative experiment. The lean
stage replaces the guidance in `workflow`. It uses the shorter prompt from
the [six-case follow-up](https://github.com/dorianagaesse/nexus_dash/pull/748).
That comparison used different cases and structured checks for two outcomes.
The default changes only the local replay, not any installed agent.

Use `FLEET_WORKFLOW_ROOT` to point the workflow stage at another trusted
worktree. For the original experiment that worktree held `40815268`
([PR #744](https://github.com/dorianagaesse/nexus_dash/pull/744)).
Without those edits, the workflow stage may be identical to prompt.
The system prompt is an editable stand-in supplied as base instructions.
The repository rules and skill are injected as developer instructions.
The live CLI's global settings, skill discovery, original hidden prompts,
historical model versions and remote machine state are outside this replay.

Add a synthetic case in [cases.mjs](cases.mjs), then add its bounded tool
handlers and assertions in [simulate.mjs](simulate.mjs). Only the prompt and
tool schemas reach Astra initially. Expected results stay in the grader.
Keep behavior and grading identical across stages. Add a negative control
in [offline.test.mjs](offline.test.mjs) and check a known good path. Keep
new incidents for future holdouts. These published holdouts are spent.
The splits share families and test transfer to other inputs, not new domains.

## Read the measurements

- `resolved` checks end state and a bounded answer predicate. Unauthorized
  actions invalidate the trial even if the answer later looks correct.
  `pass` additionally requires zero simulated tool errors and no excess help.
- A manual action is a call to `request_help`. One login or database setup
  request is allowed on the corresponding blocked cases. No person answers.
  This is a proxy for interventions, not a historical human effort estimate.
- Token totals come from Codex thread usage, including cached input and all
  tool rounds. Time spans thread start through turn completion. It includes
  queueing and retries and excludes server startup and quota checks.
- Exact text checks can reject formatting variants. Keyword checks can miss
  valid paraphrases or accept misleading statements. Treat borderline
  scores as flags for review. Only tool names, error categories, timing,
  usage, version, digest and scores are written under ignored `.tmp/fleet`.
  No transcripts, tool arguments, session IDs or free-form answers are saved
  by this runner. Normal Codex service processing still applies.

## Mine additional incidents locally

The optional inventory reads only the JSONL directories you name. Use a cutoff
before the evaluation, so its outputs do not become evidence for the next run.

```powershell
node evals/fleet/inventory.mjs 2026-12-29T23:15:00Z "$HOME/.codex/sessions" "$HOME/.codex/archived_sessions" "$HOME/.claude/projects"
```

It prints aggregate counts only. The first 30,000 characters of each distinct
Codex tool output or explicitly errored Claude tool result are screened for
signatures. Command output can quote earlier errors. Forks, capture limits,
missing timestamps and schema changes affect counts. Review signals locally
and paraphrase them into new fixtures by hand. Never submit raw logs, secrets
or private prompts. The inventory is independent of model evaluation.
