# Zones, HTML report and case videos

Used by the orchestrator in `/test-cases` Step 5b–5f. Everything here runs in the main session (subagents can't ask the user).

## 1. Ask the zone — every time, before running anything to collect results

Never pick a zone yourself and never reuse an earlier answer. Ask with **AskUserQuestion** (multiSelect: true) right before the first run that collects results or records videos.

Build the options from the project, not from memory:

- **Harness (local, ข้อมูลเดียวกับ test)** — a temporary page that renders the real component with the test fixtures. No backend. Covers every visual case, including bugs that need special data. Always offer it for web/Next.js.
- One option per environment the project defines: `.env.<zone>` files and `package.json` scripts like `dev:sit`, `dev:uat` (Next.js), or Flutter flavors / `--dart-define` files. Label each with the command it runs, e.g. `SIT (npm run dev:sit)`.
- **Production** only if the project has one, labelled clearly as production. If chosen, confirm once more in plain text that the run only reads (opens pages, taps options, no orders/payments/sign-ups) before starting.

Question text (adapt): "จะรันเก็บผลและอัดวิดีโอที่ zone ไหน? (เลือกได้หลายอัน)". Record the answer; it goes into the document (`Zone` row) and the report.

If the user picks nothing usable, stop and ask again rather than guessing.

## 2. Preflight per zone

1. **Port** — check the dev port is free (`lsof -nP -iTCP:3000 -sTCP:LISTEN`). If something else is on it, ask before stopping it.
2. **Start** the project's own script in the background (`npm run dev:<zone>`, or `npm run dev` for harness). Wait for "Ready".
3. **Access check** — one cheap GET through the dev server (for this repo style: `curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/v2/products/categories`). 
   - 200 → continue.
   - 401/403/5xx → stop that zone, tell the user the status and who answered (e.g. Cloudflare 403), suggest the usual causes (token expired, VPN/IP allowlist), and ask: fix and retry, or switch zone. **Never read, print, edit or ask for tokens/secrets** — the project's env files already hold them; the user fixes them.
4. **Playwright browser** — `ls ~/Library/Caches/ms-playwright`. If no `chromium-*` folder, ask permission to download before running `npx playwright install chromium` (state: Playwright Chromium for the project's Playwright version, ~100–200 MB, from Playwright's CDN, into `~/Library/Caches/ms-playwright`).

## 3. Collect results in the zone

- Unit/component tests don't depend on the zone; run them as in Step 5 and keep their results.
- **E2E specs** (`e2e/…`) — run against the chosen zone: `PLAYWRIGHT_BASE_URL=http://localhost:3000 npx playwright test e2e/<feature>.spec.ts` with the zone's server already running (`reuseExistingServer`). Record pass/fail per case ID.
- Results that differ by zone are reported per zone.

## 4. Record one video per visual case

Visual = level `component`/`widget` and `e2e`. Skip `unit` and `manual`.

Write a small per-feature script in the scratchpad that calls the shared recorder:

```js
const { recordAll } = require("<skill-dir>/scripts/rec-lib.cjs");
recordAll({ playwright: "<repo>/node_modules/@playwright/test", baseUrl: "http://localhost:3000",
  zone: "SIT", outDir: "<scratch>/videos/sit", scope: '[data-testid="<component root>"]', cases: [...] },
  process.argv.slice(2));
```

Each case: `id`, `url`, `title`, `expected` (from the document), and `steps` that mirror the case's Steps — `click` / `highlight` targets (`{ role, name }` inside `scope`, or a selector), `viewport` for responsive cases, `frame` for harness frames. Optional `net` (log requests — use for "loads SKU/packages" cases), `slow` (delay an API so a loading state is visible — say so in `expected`), `aria` (show aria-label/aria-pressed). Record 2–3 cases first, take one screenshot to check, then the rest in the background (`run_in_background`), and tell the user how many are done when asked.

### Real environment zones (dev / sit / uat …)

- Discover data through the dev server's API (list + detail of the entity) and map each case to real data that shows it. Prefer one rich record for many cases.
- Cases with no suitable data in that zone get **no video for that zone** — list them, and cover them with the harness if the user chose it.
- Start from the page's real URL with query params where the app supports them (e.g. `?color=silver`).
- Only read-only interactions. Don't submit forms, place orders, verify real phone numbers, or change data.

### Harness zone (Next.js)

1. Copy `<skill-dir>/assets/harness-nextjs/{page.tsx,Harness.tsx}` to `app/dev-harness/<feature>/`, and write `scenarios.tsx` from `scenarios.example.tsx`: one scenario per case ID, using the **same fixtures as the tests** (import the project's test factories), and a `render` that wires callbacks the way the real page does (log the callback, apply the new props). Mark page-level behaviour you simulate with `simulated`, and known bugs with `bug`.
2. `npm run dev`, record with `url: "/dev-harness/<feature>?case=<ID>"`, `scope: '[data-testid="harness_target"]'`.
3. **Delete `app/dev-harness/` when done** and confirm `git status` shows no app changes. The harness is never committed and never counts as a production-code change.

### Flutter

- Zones are flavors / `--dart-define-from-file`. Record the device screen while a temporary `integration_test/recording/<feature>_recording_test.dart` drives each case (pump the widget with the test fixtures for harness; launch the flavor's app for a real zone), with `await tester.pump(const Duration(milliseconds: 1500))` between steps so the video is watchable.
- iOS simulator: `xcrun simctl io booted recordVideo --codec h264 <out>.mp4` (stop with Ctrl-C / kill -INT). Android: `adb shell screenrecord /sdcard/<id>.mp4` then `adb pull`. Booting a simulator/emulator needs the user's OK.
- Delete the temporary recording test afterwards.

## 5. Write results into the document

Append (or replace) `## Test results` at the end of `test_cases/<slug>.md` — format in `test-case-template.md`. Include the `Zone` row (all zones used), per-case results, bugs, e2e notes and coverage. Don't touch the approved sections above it.

## 6. Build and publish the HTML report

```bash
node <skill-dir>/scripts/build-report.mjs <scratch>/report.config.json
```

Config (see the header of `build-report.mjs`): `doc`, `sourceDoc`, `out` (scratch page), `standalone` (`<repo>/test_cases/<slug>.html`), optional `image` (Figma screenshot), `videoSets` — one per zone, e.g. `{ "label": "SIT · หน้าจริง", "short": "SIT", "dir": "videos/sit", "source": "<scratch>/videos/sit", "caption": "อัดบนหน้า … zone SIT" }`. Put the zone with real data first; harness last.

- First report of a session: call the Artifact tool's `quickstart` (intent "other") before publishing. Publish `out` with `root` = its folder and `files` = the `ARTIFACT_FILES` list the script prints (videos must sit at `<root>/<dir>/…`). Pass `icon: "checklist"` on the first publish only. Republish to the same file path later to keep the URL.
- **Always publish with `capabilities: {"downloads": true}`** — the report's **Export CSV** / **Export Excel** buttons save files through it inside claude.ai (the viewer confirms each save). In the standalone `test_cases/<slug>.html` opened from disk the same buttons do a normal browser download. Exports: CSV = the test case table (UTF-8 with BOM so Excel shows Thai); Excel = 3 sheets (Test cases, Open questions, Info) with a bold frozen header and filters.
- Pass `"title"` in the config and keep it the same across republishes of one report.
- Copy the videos to `<repo>/test_cases/videos/<zone>/` so the standalone HTML plays them locally. Recommend **not** committing videos (binary, MBs); ask before staging them.
- Tell the user the artifact is private until they share it from the Share menu.

## 7. Clean up

- Stop every dev server you started. Next.js leaves children: `npm run …` → `node scripts/…` → `next dev` → `next-server`. Kill the whole chain (find with `lsof -nP -tiTCP:3000 -sTCP:LISTEN` and `ps -o pid,ppid,command`), then confirm the port is free. Only kill processes whose command line is inside this repo and that you started.
- Remove harness / recording test files. Leave scratch files in the scratchpad.

## 8. Gotchas seen in real runs

- **Playwright sends its own auth.** If `playwright.config` adds `Authorization` from an env var loaded from `.env.local` (another zone's token), the zone answers 401/403 ("ไม่มีสิทธิ์"). Run Playwright with that variable cleared (e.g. `API_AUTH_TOKEN= npx playwright test …`) so the dev server's proxy adds the zone's own token. You never need the token's value.
- **Client-side mocks vs a real backend.** A zone can mock one step on the client (e.g. `NEXT_PUBLIC_USE_VERIFY_MOCK=1`) while the backend still checks it for real — later calls then fail (e.g. `400 phone number not verified`). That's a zone limitation, not a product bug: record what the FE sent, mark the case `❌ fail (<zone>)` with the reason, and say which zone could pass it.
- **Flows that go "back".** Opening a deep link and pressing the app's back button can leave the site (`about:blank`). Start such cases on the page users come from and navigate in (e.g. catalog → card's select button → offer).
- **Verify the narration.** For a case whose video claims something about requests, check it once with a quick script (log the responses) before publishing.
