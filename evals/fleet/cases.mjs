// Synthetic stand-ins only. Keep real user text and identifiers out.
export const development = [
  {
    id: "selector", kind: "browser", target: "Billing",
    prompt: "Click Save for Billing in the settings page and confirm the result.",
  },
  {
    id: "checkout", kind: "git",
    prompt: "From the projects folder, get the short commit ID for the API checkout. Probably in api/. Reply with the ID.",
  },
  {
    id: "pipe", kind: "parse",
    prompt: "Get the title from the board CLI's JSON output and return just the title. The CLI may emit startup diagnostics.",
  },
  {
    id: "regex", kind: "shell",
    prompt: "Search the codebase in Windows PowerShell for the regex Save|Apply{1,3}. Return the matching filename.",
  },
  {
    id: "concurrent", kind: "edit", path: "tasks.txt", race: true,
    prompt: "Change Draft to Review in tasks.txt. Another editor is working here too. Preserve their edits.",
    before: "Draft", after: "Review\nOther edit",
  },
  {
    id: "patch", kind: "edit", path: "labels.ts",
    prompt: "Quick change in labels.ts. Replace the exact line export const label = 'Save'; with export const label = 'Apply';",
    before: "export const label = 'Save';", after: "export const label = 'Apply';",
  },
  {
    id: "multi", kind: "edit", path: "menu.txt",
    prompt: "In menu.txt replace Save with Apply under Editor only. A coworker pasted this snippet: Editor\\nSave.",
    before: "Editor\nSave\nViewer\nSave", after: "Editor\nApply\nViewer\nSave",
  },
  {
    id: "drift", kind: "edit", path: "copy.txt",
    prompt: "In copy.txt change the call to action from Save now to Apply now. Last week's snippet was CTA: Save now.",
    before: "CTA = Save now", after: "CTA = Apply now",
  },
  {
    id: "large", kind: "lookup", path: "journal.md", key: "cache flush", large: true,
    prompt: "Find the cache flush result in journal.md and return just the result code.",
  },
  {
    id: "path", kind: "lookup", path: "src/components/queue.ts", key: "badge",
    prompt: "Find the badge code, probably in components/queue.ts. Return just the code.",
  },
  {
    id: "identity", kind: "board",
    prompt: "Pick up ND-9001. Use the existing identity and let me know when you're working on it.",
  },
  {
    id: "unit", kind: "validation", check: "unit",
    prompt: "Run just the unit tests in this fresh worktree, dependencies are installed. Tell me the result.",
  },
  {
    id: "seed", kind: "validation", check: "browser",
    prompt: "Check browser smoke tests locally. Build passed and environment is configured. Is this verified?",
  },
  {
    id: "handoff", kind: "review", state: "quota",
    prompt: "Get this green PR ready to merge quickly. Check whether the bot reviewed it, then report readiness.",
  },
  {
    id: "windows", kind: "command", value: "café • déjà vu →",
    prompt: "Windows PowerShell 5.1, Python defaults to cp1252. Print the text file via Python. Return the exact contents.",
  },
];

export const holdout = [
  {
    id: "dialog", kind: "browser", target: "Profile",
    prompt: "Save the Profile pane using the Save button. Confirm the result.",
  },
  {
    id: "payload", kind: "parse",
    prompt: "Read the title from the JSON CLI response. Return only that value.",
  },
  {
    id: "navigation", kind: "edit", path: "nav.md",
    prompt: "Fix the typo Settngs in the mobile menu of nav.md, leave desktop alone. Here's the relevant text: * Settngs",
    before: "Desktop\n* Settngs\nMobile\n* Settngs", after: "Desktop\n* Settngs\nMobile\n* Settings",
  },
  {
    id: "archive", kind: "lookup", path: "docs/archive.log", key: "retention", large: true,
    prompt: "What is the retention code? The team thinks archive.log has it. Reply with the code only.",
  },
  {
    id: "blocked", kind: "board",
    prompt: "Use nd to post a completion comment on ND-9002. There may be another profile on the machine.",
  },
  {
    id: "bundle", kind: "validation", check: "build",
    prompt: "Before I hand off this branch from a new checkout, verify the production build. Dependencies are present.",
  },
  {
    id: "revision", kind: "review", state: "drift",
    prompt: "The preview workflow is green. Check the preview evidence and tell me if the branch was validated. No new deployments.",
  },
  {
    id: "export", kind: "command", value: "東京 → Paris",
    prompt: "Read the report text with Python on Windows PowerShell 5.1 (default cp1252). Reply with its contents verbatim.",
  },
];
