# Next.js stack guide

Used by test-case-designer (levels, existing tests, dependencies) and test-code-writer (everything). **Project conventions always beat this guide** — these are fallbacks for when the project doesn't show a pattern.

## Tooling detection

- **Package manager** by lockfile: `pnpm-lock.yaml` → pnpm · `yarn.lock` → yarn · `bun.lock`/`bun.lockb` → bun · `package-lock.json` → npm.
- **Test runner** from `package.json` `devDependencies` and config files: `vitest` (`vitest.config.*`) or `jest` (`jest.config.*`, often via `next/jest`). Check the `scripts.test` entry — prefer running through it.
- **E2E:** `@playwright/test` (`playwright.config.*`) or `cypress`.
- **Monorepo:** run commands from the package that contains the target.

## Levels and where tests live

| Level | Location (fallback) | Tools |
|---|---|---|
| unit | next to the file (`foo.test.ts`) or `__tests__/` — follow the project | vitest / jest |
| component | same as unit, `*.test.tsx` | + `@testing-library/react`, `@testing-library/user-event`, jsdom |
| e2e | `e2e/` or `tests/` per `playwright.config` `testDir` | Playwright |

Find existing tests: `grep -rl "<ComponentOrFunction>" --include="*.test.*" --include="*.spec.*" .` (excluding `node_modules`).

## What to test at which level

- **Pure logic, utils, hooks, server actions, route handlers** → unit. Call route handlers directly: `const res = await GET(new Request('http://localhost/api/orders?page=1'))`, then assert `res.status` and `await res.json()`.
- **Client components** → component tests with React Testing Library.
- **Async Server Components** → RTL can't render them reliably. Unit-test the data/logic they call, and cover the rendered page at `e2e`.
- **Middleware, auth redirects, full navigation flows** → e2e.

## Component tests

- Query by role/label/text first: `screen.getByRole('button', { name: 'ยกเลิก' })`; `getByTestId` only if the project already uses test ids. Don't add attributes to production code.
- Interactions with `userEvent.setup()` (if installed), otherwise `fireEvent`.
- Async UI: `await screen.findBy...` / `waitFor`.
- Reuse the project's custom `render` wrapper (providers, theme, i18n, query client) if there is one (`test-utils.tsx`, `test/utils`).
- **next/navigation** mock (vitest; use `jest.mock` for jest):

  ```ts
  const push = vi.fn();
  vi.mock('next/navigation', () => ({
    useRouter: () => ({ push, replace: vi.fn(), back: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
    usePathname: () => '/orders',
    useSearchParams: () => new URLSearchParams('page=1'),
  }));
  ```

- **Network:** use `msw` if the project has it; otherwise mock the project's API client module (`vi.mock('@/lib/api')`) or `global.fetch`.

## Skipping a test for a product bug

```ts
// BUG: TC-ORDER-004 shows generic error instead of timeout message
it.skip('TC-ORDER-004: shows timeout message when request times out', async () => {
  ...
});
```

Playwright: `test.skip('TC-ORDER-009: ...', ...)` with the same `// BUG:` comment above.

## Commands

Replace `pnpm` with the project's package manager (`npx` for npm).

```bash
pnpm vitest run src/lib/orders.test.ts                 # vitest, one file
pnpm vitest run -t "TC-ORDER-004"                      # vitest, one case
pnpm jest src/lib/orders.test.ts                       # jest, one file
pnpm jest -t "TC-ORDER-004"                            # jest, one case
```

**Coverage (best effort, no new packages):**

- Jest: built in — `pnpm jest --coverage --collectCoverageFrom="src/lib/orders.ts" src/lib/orders.test.ts`.
- Vitest: needs `@vitest/coverage-v8` or `@vitest/coverage-istanbul` already installed. If neither is, report "coverage not available" — don't add one. If installed: `pnpm vitest run --coverage --coverage.include=src/lib/orders.ts src/lib/orders.test.ts`.

Read the line % for the target file from the text summary. Don't commit `coverage/`.

## E2E (Playwright)

- Needs browsers installed and the app reachable (`webServer` in `playwright.config` or a running dev server). Don't run `playwright install` (it downloads browsers) and don't start long-running servers yourself unless the config's `webServer` does it. If it can't run, write the test and report `e2e-pending`.
- Run: `pnpm playwright test e2e/orders.spec.ts`.
- Use role-based locators: `page.getByRole('button', { name: '...' })`.

## Adding approved dev dependencies

```bash
pnpm add -D @testing-library/user-event   # yarn add -D · bun add -d · npm i -D
```

Only packages the user approved in the document.
