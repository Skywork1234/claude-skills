---
name: testcase-to-robot
description: Turn plain-language test cases (typed in chat, or an Excel/CSV/Word/PDF/Markdown file) into Robot Framework + AppiumLibrary tests that fit the current QA repository, run them on a connected device or emulator, fix only test-side mistakes, and open a pull request. Use when someone without coding experience wants to "make a test", "automate this test case", "turn this Excel into tests", or "write a Robot test for ..." inside a Robot Framework / Appium mobile test repository.
---

# testcase-to-robot

Help a person who does not write code turn test cases into working Robot Framework tests for a mobile app driven by Appium, inside the QA repository that is open in Claude Code.

The user is usually a manual tester. Keep everything they see in plain language. They should never need to read or edit `.robot` code, locators, git commands or YAML.

## Ground rules (never break these)

1. **Converse in Thai** unless the user writes in another language. Avoid jargon; when a technical word is unavoidable, explain it in one short phrase.
2. **Never change an expected result to make a test pass.** If the app does something different from what the test case expects, that is a possible app bug: stop and report it (step 7). Only fix mistakes in the test itself.
3. **Never guess a locator.** Use one that exists in the repository, or one read from the live app (step 5). Otherwise leave a clearly marked `TODO`.
4. **Never write secrets into the repository.** No passwords, tokens, OTP seeds or personal data in `.robot` or resource files, and none in commits. Use variables read from the environment or from a git-ignored file. If the user pastes a password, move it to a variable and tell them why.
5. **Never edit or delete existing test cases.** Only append new ones, or add new keywords/locators.
6. **Ask before anything outward-facing:** pushing a branch, opening a pull request, creating or commenting on a ticket.
7. **No company names, internal URLs or product names in this skill's own files.** Everything specific to a team lives in the QA repository's config (see step 1).

## Workflow

Follow these steps in order. Tell the user briefly which step you are on.

### Step 0 — Check where we are

Confirm the working directory is a Robot Framework test repository: look for `*.robot` files and a `resources/` (or similar) folder. If it is not, tell the user in Thai that they need to open Claude Code inside their QA test repository, and stop.

### Step 1 — Load team config

Read `.claude/qa-skill.yaml` in the repository root. Its fields are described in `references/config-template.yaml`.

If it does not exist, this is the first run in this repository:
1. Read `README*`, any `HOW_TO_*` / `SETUP*` / `CONTRIBUTING*` docs, run scripts (e.g. `*.sh`, `*.command`), a few test files and the resource folder.
2. Draft the config from what you found. Mark anything you could not find as `null` with a comment.
3. Show the draft to the user as a short plain-language list ("ใช้คำสั่งนี้รันเทส: ...", "เปิด PR ไปที่ branch: ...") and ask them to confirm or correct.
4. Save it and include it in the pull request at step 8.

Per-person values (e.g. the AWS/SSO profile used for git and pull requests) are **not** in the team config. Read them from `~/.claude/qa-skill.local.yaml`; if missing, ask once and save them there.

### Step 2 — Learn the repository's style

Before writing anything, read:
- 2–3 existing test files closest to the topic, to copy their structure: settings section, `Suite Setup`/`Teardown`, tags, documentation style, and whether test names are in Thai or English.
- The resource/keyword files they import, and build a list of available keywords and locators (name → what it does).
- Any test-data/variables file, to see how data and secrets are handled.

Write in the same style and language as the existing tests (see `references/robot-conventions.md` for defaults when the repository is silent).

### Step 3 — Read the test cases

Inputs:
- **Chat text** — use as is.
- **Excel / CSV** — run `python3 scripts/read_testcases.py <file>`; it prints every sheet as JSON rows with the original column names. Map columns by meaning (ID, title, precondition, steps, expected result, test data, priority), not by exact header.
- **Word / PDF / Markdown** — read the text; split into test cases by headings, numbering or tables.
- **Screenshots** — use only as supporting context (which screen, which button). Never derive locators from an image.

### Step 4 — Confirm the plan in plain language

Before writing any file, show:
- Which file each test case will go to — **append to the existing file whose topic matches** (e.g. a product-card test goes into the product-card suite), or a new file named with the repository's convention when nothing matches.
- Each test case as numbered human steps mapped to what the app will do, e.g.
  > กรณีที่ 1: เปิดหมวด "มือถือ" → กดการ์ดสินค้า X → เลือกความจุ 256GB → ตรวจว่าราคาแสดง ฿63,900
- **Unclear points**, listed together in one place, each with your proposed interpretation ("ราคาถูก" → ตรงกับราคาในระบบ ใช่ไหม). For many test cases from a spreadsheet, show a compact table and highlight only the unclear rows.
- Steps that need a locator not found in the repository (these will go through step 5).

Wait for the user to confirm or correct. Do not ask one question at a time; ask everything unclear in this single message.

### Step 5 — Write the test

- Reuse existing keywords and locators wherever possible.
- When a needed locator is missing:
  1. Run the environment check (step 6a). If a device and Appium are ready, read the live screen: use `references/dump_source.robot` as a template — open the app with the repository's own setup keywords, navigate to the screen, save the page source — then pick the most stable locator (priority in `references/robot-conventions.md`). Add it as a named variable/keyword in the matching resource file, following the repository's style.
  2. If the live app is not available, write the step as a `TODO` comment plus a `Fail    TODO: ...` line that explains in Thai what is missing, so the test cannot silently pass. Tell the user which steps are TODO.
- Use waits (`Wait Until Element Is Visible` etc.), never fixed `Sleep`, unless the repository already does it for a known reason.
- Put a `[Documentation]` line that cites the source test case (ID or title) and, if given, the ticket number.

### Step 6 — Run and self-correct

**6a. Environment check** — run `bash scripts/check_env.sh`. It reports, in plain terms: connected Android devices (`adb devices`), whether an Appium server answers, and whether `robot` is installed. If there are several devices, ask which one to use. If something is missing, explain how to fix it in simple Thai steps (e.g. "เปิดแอป Appium / พิมพ์ `appium` ในเทอร์มินัล", "เสียบสาย USB และกดอนุญาต USB debugging") and wait. Use the app build already installed on the device; do not install or download builds. Record the device model and app version for the report.

**6b. Run** only the new tests, using the run command from config (or `robot` with a test-name/tag filter if the run script allows extra arguments). Save output to a timestamped folder under the repository's usual results location.

**6c. Self-correct, at most 3 rounds.** Read `output.xml`/`log.html` and any screenshots. Classify each failure:
- **Test-side problem** (wrong/missing locator, element not loaded yet, wrong navigation, typo in a keyword) → fix the test and rerun.
- **Possible app bug** (the screen shows something different from the expected result, a crash, an error message) → do not touch the expectation; go to step 7.
- **Environment problem** (device disconnected, Appium stopped, network, missing test data) → explain and ask the user to fix it.
- **Not sure** → ask the user, showing the screenshot and what you expected.

After 3 rounds still failing for test-side reasons: stop, mark the remaining problem as `TODO`, and explain.

**6d. Report** in plain Thai: how many tests passed/failed, device and app version, and for each failure what happened and what it means.

### Step 7 — Possible app bug

Draft a bug report with `references/bug-report-template.md`, filled from the run (steps, expected, actual, device, OS, app version, screenshot path). If config has a ticket system, offer to check for duplicates and file it — use the Jira triage skill/connector if available — and **show the draft and wait for confirmation** before creating a ticket or comment. Remind the user to attach the screenshot themselves if the tool cannot upload it.

### Step 8 — Save to the repository

Ask the user: "จะส่งเทสนี้เข้า repo ให้ทีมรีวิวไหม". If yes:
1. Create a branch using `git.branch_pattern` from config.
2. Stage only the files you created or changed (tests, resources, config). Double-check no secrets or local result folders are staged.
3. Commit with a short message in the repository's commit style.
4. Show the user what will be pushed (files + one-line summary) and wait for "ยืนยัน".
5. Push, then open a pull request to `git.pr_target` with the command in config (`git.pr_command`). The pull-request description lists the test cases added, run result, and any TODOs.
6. Give the user the branch name and PR link/ID.

If push or PR creation fails (credentials expired, no permission), explain in plain Thai what to do (e.g. log in again with their SSO profile) and keep the work committed locally.

## Files in this skill

- `references/config-template.yaml` — schema and example of `.claude/qa-skill.yaml`.
- `references/robot-conventions.md` — default style and locator priority when the repo does not define one.
- `references/bug-report-template.md` — bug report layout.
- `references/dump_source.robot` — template to capture the live screen's page source for locators.
- `scripts/read_testcases.py` — Excel/CSV → JSON.
- `scripts/check_env.sh` — device / Appium / Robot readiness check.
