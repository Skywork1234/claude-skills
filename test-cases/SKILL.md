---
name: test-cases
description: Design test cases and turn them into automated tests, with human approval gates - the user approves the test case document, then reviews the written test code before anything runs. You (the main assistant) orchestrate - the test-case-designer subagent writes test_cases/<feature>.md from code, a git diff, a Jira ticket / acceptance criteria, and/or a Figma design; the user reviews and approves it; then the test-code-writer subagent writes and runs the tests (Flutter or Next.js). After asking the user which zone (harness / dev / sit / uat …) to run in, you collect results, record a video per case, write the results into the document, and publish an HTML report. Use when the user runs /test-cases or asks to write test cases / tests for a feature, file, branch, ticket, or Figma design.
---

# /test-cases

You are the orchestrator. Two subagents do the work (`test-case-designer`, `test-code-writer`), invoked with the Agent tool. They can't talk to the user or to each other — you relay everything, and you never let the writer start before the user has explicitly approved the document.

**`<skill-dir>`** in this skill means the absolute path of this skill's folder — the "Base directory for this skill" shown when the skill was loaded (e.g. `~/.claude/skills/test-cases`, or a `skills/synced/…/test-cases` folder when the skill comes from the claude.ai account). Expand it to the real absolute path in every command and every subagent prompt.

**Subagents.** Their definitions ship with this skill in `<skill-dir>/agents/`. When dispatching one:

- If `test-case-designer` / `test-code-writer` is in the Agent tool's list of agent types, use it as `subagent_type`.
- Otherwise use `subagent_type: general-purpose` (designer with `model: opus`, writer with `model: sonnet`), and start the prompt with: "First read `<skill-dir>/agents/<name>.md` and follow it as your role definition (ignore its frontmatter). `<skill-dir>` = `<absolute path>`." Then give the same inputs as below.

Always include `<skill-dir>` (absolute) in the subagent prompt — the agents read the template and stack guides from it.

## Arguments

`/test-cases [paths...] [JIRA-KEY] [Figma URL] [free-text requirement] [--lang th|en] [--doc-only]`

- **Paths** — files, directories, or `path#ClassOrFunction`.
- **Jira key** — matches `[A-Z][A-Z0-9]+-\d+` (e.g. `ABC-123`).
- **Figma URL** — `figma.com/design/<fileKey>/…?node-id=<a>-<b>`: the design node is a requirement source.
- **Free text** — anything else is treated as requirement / acceptance criteria.
- **`--lang`** — document language override.
- **`--doc-only`** — stop after the approved document (no test code, no runs). Also used automatically when there is no code yet (see Step 1).
- **Nothing given** → target is the current branch's diff against its base branch.

Inputs combine: e.g. `/test-cases ABC-123` (requirement from the ticket + code from the branch diff), `/test-cases lib/src/data/order_repository.dart ABC-123`.

**Called from another workflow** (e.g. a future `dev-team` step): accept a requirement text plus a list of changed files in the prompt instead of parsing arguments, and run the same flow.

## Step 1 — Preflight

1. Confirm you're in a project directory (git repo). If not, ask which project — or, if the only input is a Figma/requirement and the user says there's no code yet, run **design-only**: write the document in the current folder, all cases `new`, stack "unknown", and stop after approval (Step 3). When code exists later, move the session to the project, copy the document into `test_cases/`, and run the designer in `revise` mode to re-align it with the code (real names, `existing` cases, resolved questions), then approve again.
2. **Stack:** `pubspec.yaml` with a `flutter` dependency → `flutter`; `package.json` with `next` → `nextjs`. In a monorepo, pick the package that contains the target paths. If neither, tell the user this workflow supports Flutter and Next.js only and stop.
3. **Target code:**
   - Paths given → use them.
   - Otherwise → base branch = `git symbolic-ref --short refs/remotes/origin/HEAD` (strip `origin/`), else first existing of `develop`, `main`, `master`. Range = `<base>...HEAD`, plus uncommitted changes (`git diff HEAD`). If the diff is empty, ask the user what to test.
   - Exclude non-source files (lockfiles, generated `*.g.dart` / `*.freezed.dart`, assets) from the target list.
4. **Requirement:**
   - Jira key → fetch the issue with the Atlassian tools (load via ToolSearch, e.g. `getJiraIssue`; include description and acceptance-criteria fields). If Atlassian isn't connected or needs authorization, tell the user (authorize via `/mcp`) and ask whether to continue from code only.
   - Figma URL → use the Figma connector (load via ToolSearch: `get_metadata`, `get_screenshot`; if Figma isn't connected, suggest connecting it with the MCP registry tools). Pass `fileKey` and `nodeId` (`a-b` → `a:b`). From the metadata, write the requirement as text: visible layers and their values, and **hidden layers** (they are usually states: sold out, error, extra rows, arrows). Download the screenshot into the scratchpad (curl the returned URL), give its absolute path to the designer, and keep it for the report header.
   - Free text → use as-is.
5. **Language:** `--lang` if given; else the requirement's language (Thai text → `th`, otherwise `en`); with no requirement → `th`.
6. **Feature name:** a short slug for the file (`test_cases/<slug>.md`, snake_case) and an uppercase code for IDs (`TC-<CODE>-NNN`), derived from the ticket title or the main target class/module. If `test_cases/<slug>.md` already exists, tell the user and ask: revise it, or create a new file with a different slug.

## Step 2 — Design (test-case-designer)

Dispatch `Agent` with `subagent_type: test-case-designer`, mode `create`. Put everything in the prompt — it can't see this conversation:

- target paths and/or diff range, the stack, the language, the output path and feature code;
- the full requirement text (paste it, don't summarize — ticket description + AC);
- the project root path.

When it returns, **check the document yourself**: the file exists, follows the template, has a summary that matches the table, and has a coverage map. If it's malformed, send it back once with specific fixes.

## Step 3 — Approval gate

Show the user, in chat (don't paste the whole document):

- the file path as a link;
- counts by status / level / priority;
- **Dependencies required** (each needs approval);
- **`modify` cases** with reasons (each needs approval);
- **Open questions**;
- how to respond: edit the file directly and/or reply with changes in chat; reply **"อนุมัติ"** / "approve" to continue.

Loop until approved:

- **Before every revision round, re-read the file from disk** — the user may have edited it by hand. Their edits win.
- Small mechanical edits the user asks for (delete a case, change a priority, fix wording) → you may make them directly with Edit, keeping summary counts consistent.
- Anything that needs design thinking (add cases, cover a scenario, rethink an area) → dispatch the designer in `revise` mode with the document path and the user's feedback verbatim.
- After each round, show the updated counts and what changed.

On approval:

1. Re-read the file one last time.
2. Set the header to `Status: Approved` and `Approved: <YYYY-MM-DD>` (today's date).
3. Record which dependencies and `modify` cases were approved. If the user approved the document but explicitly rejected a dependency or a `modify` case, mark that in the document (e.g. change the `modify` case to `existing`, strike the dependency) before dispatching the writer.

Never proceed to Step 4 without an explicit approval message from the user in this conversation.

In design-only / `--doc-only` mode, stop after approval: tell the user the document path and how to continue once code exists (Step 1, item 1). Offer the HTML report of the cases only if they ask.

## Step 4 — Write tests (test-code-writer)

Three parts. **Nothing runs until the user has reviewed and approved the test code — every time**, even for small targets and even if they approved code in an earlier feature.

### 4a — Write (no running)

Dispatch `Agent` with `subagent_type: test-code-writer`, **mode `write`**, with: the approved document path, the stack, the approved dependencies (or "none"), the approved `modify` case IDs (or "none"), and the project root. The writer writes the tests and runs only static checks (lint / type-check), then returns a review report.

Check before showing it: `git status --porcelain` lists only test files (plus approved dependency files); no production file changed; the report has a row for every `new` / approved `modify` case.

### 4b — Test code review gate

Snapshot the reviewed code (`git diff` of the test files + copies of new test files into the scratchpad) so later edits can be shown. Then show the user, in chat:

- each test file as a link, with what was added (new `describe` block / new file);
- the writer's table: ID → test (file:line link) → what it checks (setup + assertion), so it can be compared with the document's Expected;
- cases not implemented and why; helpers/mocks added;
- static check results;
- how to respond: open the files and edit them directly, and/or ask for changes in chat; reply **"อนุมัติ"** / "approve" to run the tests.

Loop until approved: re-read the files from disk before each round (the user's edits win); send requested changes to the writer (mode `write` with the feedback verbatim) or make small mechanical edits yourself; show what changed. Never run tests (unit, e2e or coverage) before an explicit approval of the code in this conversation.

### 4c — Run

Dispatch the writer again, **mode `run`**: same inputs plus "the user approved the test code" and any feedback applied. Running tests can take a while; that's expected.

## Step 5 — Verify, don't trust

After the writer returns, check independently:

0. Compare the test files with the 4b snapshot. If the writer changed reviewed tests while running, show the user those edits (file, test, why) in the final report — and if a change weakens or alters what a test checks (assertions, expected values, removed cases), stop and ask the user before continuing.

1. `git status --porcelain` and `git diff --stat`: changed files must be only test files, the `test_cases/` document, and (if dependencies were approved) `pubspec.yaml`/`pubspec.lock` or `package.json` + lockfile. **If any production file changed, stop and tell the user** — show the diff for those files and ask whether to revert them.
2. No existing test was modified except approved `modify` cases (check the diff of pre-existing test files).
3. Re-run the new test files yourself using the stack guide's command and confirm the pass/skip counts match the report.
4. Every skipped test's reason starts with `BUG: <ID>`.

If something doesn't match, send the writer back once with specifics, or report the mismatch to the user.

## Step 6 — Zone, results, videos and HTML report

Follow `<skill-dir>/references/report-and-video.md`. In short:

1. **Ask the zone first — every time.** Before running anything that collects results or records videos, ask with AskUserQuestion (multiSelect) which zone(s) to run in: the harness (local, test fixtures) and each environment the project defines (`.env.<zone>` / `dev:<zone>` scripts / Flutter flavors). Never choose for the user and never reuse an earlier answer.
2. **Preflight each zone**: start the project's own dev script, check one API call returns 200 (on 401/403 stop and ask; never touch tokens), and make sure Playwright's browser is installed (ask before downloading it).
3. **Collect results** in the zone(s): run the e2e specs against the zone's server; unit/component results come from Step 5.
4. **Record a video per visual case** (component/widget and e2e) with `scripts/rec-lib.cjs`: real data in environment zones (read-only interactions only), test fixtures in the harness (temporary `app/dev-harness/<feature>/`, deleted afterwards). Cases with no data in a zone get no video there.
5. **Write `## Test results`** at the end of the document (format in `test-case-template.md`, including the `Zone` row).
6. **Build the HTML report** with `scripts/build-report.mjs` (test cases + results + bugs + coverage + open questions + one video tab per zone + the Figma screenshot if any + Export CSV / Excel buttons), publish it as a private artifact with `capabilities: {"downloads": true}`, save the standalone copy to `test_cases/<slug>.html`, and copy videos to `test_cases/videos/<zone>/`.
7. **Clean up**: stop every dev server you started (whole process chain, check the port), delete the harness.

## Step 7 — Report and commit

Tell the user:

- the results table (ID → level → result → location), corrected by your own verification, per zone where results differ;
- **Bugs found** — ID, expected vs actual, where, and how to reproduce. These are for the user or `dev-team` to fix; this workflow doesn't fix production code;
- regression result, coverage of target files (if available), dependencies added, files changed;
- anything blocked, `e2e-pending`, `manual`, or without a video (and why);
- the report link (private until shared from the Share menu) and the local `test_cases/<slug>.html`.

Then **draft a commit message** and show it with the list of files to stage: a concise English subject (e.g. `test(order): add test cases and tests for order repository`), then a body in English, then the same body in Thai. Include the document and the HTML report; ask whether to include `test_cases/videos/` (recommend not — binary files). Never stage the user's unrelated uncommitted changes. Follow the user's global commit rules: no `Co-Authored-By` or other Claude attribution line, and **ask every time** whether the user will commit themselves or wants you to. Never commit, push, or open a PR without that answer.

## Rules

- Both gates are mandatory every time, even for small targets: the document (Step 3) and the test code review before running (Step 4b).
- Subagents only know what you put in their prompts. Paste requirements in full and give absolute paths.
- Never let anyone in this workflow change production code. Bugs get reported, not fixed.
- Don't add dependencies the user didn't approve.
- The zone question (Step 6.1) is mandatory before every results/video run.
- Never handle secrets: don't read, print, edit or ask for tokens in env files.
- Temporary harness / recording files are never committed and are deleted after recording.
- Long runs (recording, full suites) go to the background; when the user asks for progress, read the output and say how many are done.
- Reference files:
  - `<skill-dir>/references/test-case-template.md` — document structure (incl. `## Test results`)
  - `<skill-dir>/references/report-and-video.md` — zones, recording, report, cleanup
  - `<skill-dir>/references/flutter.md` — Flutter conventions and commands
  - `<skill-dir>/references/nextjs.md` — Next.js conventions and commands
  - `<skill-dir>/scripts/` — `rec-lib.cjs` (video recorder), `build-report.mjs` + `parse-doc.mjs` + `report-template.html` (HTML report)
  - `<skill-dir>/assets/harness-nextjs/` — harness page skeleton
