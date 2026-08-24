# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm test                                  # run all Playwright tests
npm run typecheck                         # tsc --noEmit
npx playwright test path/to/file.spec.ts  # single file
npx playwright test -g "has title"        # single test by title
npx playwright test --headed --debug      # interactive debug
npx playwright show-report                # open last HTML report
npx playwright install --with-deps        # install browsers (first run / CI)
```

`TTA_ENV=stg npx playwright test` switches target environment (see below).

## Current state: scaffold, not yet runnable

`playwright.config.ts` registers a reporter at `./src/utils/CustomReporter.ts` that **does not exist**. Any `playwright test` invocation fails at config load with `Cannot find module './src/utils/CustomReporter.ts'`. Creating that file (a class implementing Playwright's `Reporter` interface, default-exported) is the prerequisite for running anything.

Most of `src/` is empty `.gitkeep` placeholders — `api/`, `config/`, `fixtures/`, `pages/`, `testdata/`, `utils/`, plus `docs/` and `rules/`. Only `src/tests/example.spec.ts` (stock Playwright demo hitting playwright.dev) has content. The dependency list signals the intended shape: Page Object Model (`pages/`), custom fixtures (`fixtures/`), API layer (`api/`) with `ajv` schema validation and `jsonpath-plus`, data-driven tests from `xlsx`/`csv-parse`/`@faker-js/faker` (`testdata/`), `winston` logging and Allure reporting (`utils/`).

## Environment resolution

`resolveBaseURL()` in `playwright.config.ts` picks `baseURL` at config load:

1. `BASE_URL` wins outright if set.
2. Otherwise `TTA_ENV` (default `qa`) selects a per-env var with a hardcoded fallback URL: `api` → `API_BASE_URL`, `dev`/`local` → `DEV_BASE_URL`, `stg`/`stage`/`staging` → `STG_BASE_URL`, `prod`/`production` → `PROD_BASE_URL`, `qa` → `QA_BASE_URL`.

`.env` is loaded via `dotenv` and is gitignored — there is no committed template. Vars it currently supplies: `TTA_ENV`, `BASE_URL`, `QA_BASE_URL`, `STG_BASE_URL`, `PROD_BASE_URL`, `DEV_BASE_URL`, `API_BASE_URL`, `LOG_LEVEL`, `TEST_ENV`, `TEST_AUTHOR`, `USERNAME`, `PASSWORD`. New env vars must be added to `.env` locally and to CI secrets separately.

## Conventions

- **Path aliases** are declared in `tsconfig.json` and must be used for cross-directory imports: `@api/*`, `@config/*`, `@fixtures/*`, `@pages/*`, `@testdata/*`, `@utils/*`.
- **CommonJS** (`"type": "commonjs"`, `module: node16`) with `strict: true`. Note `typescript` is on the v7 line.
- `testDir` is `./src/tests`; only a `chromium` project is defined. Timeouts: 60s per test, 10s per assertion. Retries only under `CI`.
- `trace`, `video`, and failure screenshots are all on by default, so local runs produce large `test-results/` output (gitignored).
- CI (`.github/workflows/playwright.yml`) runs on push/PR to `main`/`master` and uploads `playwright-report/`.
