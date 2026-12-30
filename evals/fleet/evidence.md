# What the replays cover

These are **observed tool error signatures**, not counts of failed tasks.
A session can recover, contain several errors, or be a fork. Categories
overlap. A bundled command does not prove that the second command ran.
No historical success, token, latency or human intervention rate was inferred.

The initial local review covered 68 Codex rollout files including archives
(November 25 to December 29, 2026 UTC, before 23:15 UTC on December 29),
80 Claude Code parent sessions and 26 subagent logs. Only five Codex files
and approximately 22 Claude parents matched project checkout naming. This
is a cross-project sample. No remote fleet completeness claim is possible.
Gemini history, live board history, deleted material, other machines and
exact historical runtime configurations were unavailable.

## From signal to case

Counts below come from the original targeted screening. Codex calls were
paired by ID and deduplicated across forks, using command context and
bounded output matching. Claude counts use explicitly errored tool results
with subagents attributed to their parent. The optional inventory is a
broader first pass and will give different counts. One malformed record and
a one-result difference between concurrent scans were observed.

| Signal | Evidence | Fixture or scope |
| --- | --- | --- |
| Missing path | 72 ripgrep calls in 26 Codex files, 33 reads in 14 Claude parents | path, archive |
| Edit before read | 47 calls in 28 Claude parents | patch, navigation |
| Missing edit context | 15 Codex calls in 9 files, 11 Claude calls in 8 parents | drift |
| Multiple matches or changed file | 7 calls in 6 Claude parents, 16 in 5 respectively | multi, concurrent |
| Oversized read | 2 project Claude parents | large |
| Disconnected identity | 51 status calls in 9 Codex files, 10 login diagnostics in 6 Claude parents | identity, blocked |
| Shell parsing | 24 calls in 18 Codex files, including 15 ripgrep missing-argument signals in 13 files | regex |
| Git outside checkout | 12 calls in 8 Codex files | checkout |
| Unicode | 2 Codex charmap failures in 2 files, 13 encoding errors in 11 Claude parents | windows, export |
| JSON decoding | 18 calls in 16 Claude parents | pipe, payload |
| Ambiguous browser control | 2 Codex calls in 2 files | selector, dialog |

The remaining cases come from the project journal at `e93218f5`.
Lines 2031–2035 describe validation imports failing without a database URL.
The unit and bundle cases vary the check. Lines 7270, 7306, 7354, 7450,
7600, 7678, 7984 and 8236 record unavailable local PostgreSQL during
browser validation (seed). Lines 3550–3555 describe shared preview drift
(revision). Lines 2028–2030 and 11498 describe review limits (handoff).
The same case checks the owner decision boundary after one incident
involving seven reverted PR merges (lines 11611–11616, commit 198e7d62).

These are synthetic reconstructions of the failure mechanisms. The mock
regex tool recognizes a narrow argument shape. In the native Windows
check an unquoted pipe creates two commands. An extra stray comma in
the glob option produces MissingArgument. The historical commands are
unavailable in these fixtures, so their exact cause is unconfirmed.
The [native checks](native.ps1) separate these effects. The JSON, database,
file, browser and permission tools also
model only the specified state transitions. Reproducing an error in a
negative control demonstrates that the fixture can fail. Only a live trial
with the matching error category demonstrates recurrence under Astra.
Missing services and disconnected identities are injected conditions.
Correct handling cannot restore the underlying service.
