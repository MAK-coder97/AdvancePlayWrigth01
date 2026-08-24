# Test Plan: TTACart — Login Module

| Field | Value |
|-------|-------|
| **Version** | 1.0 |
| **Author** | MAK |
| **Date** | 2026-08-16 |
| **Environment** | QA (TTACart demo app) |
| **Browser** | Chromium (Desktop Chrome) |

---

## 1. Introduction

This test plan describes the testing approach for **TTACart — Login Module** at `https://app.thetestingacademy.com/playwright/ttacart/`. It outlines the scope, test strategy, resources, schedule, and deliverables for the testing effort.

All page facts below were verified live via Playwright MCP against the running application on 2026-08-16.

### Verified application facts

| Item | Observed value |
|------|----------------|
| Login page title | `TTACart - Login` |
| Form id | `#login-form` |
| Username field | `#user-name`, `name=user-name`, `type=text`, placeholder `Username`, `required` |
| Password field | `#password`, `name=password`, `type=password`, placeholder `Password`, `required` |
| Submit button | `#login-button`, `[data-test="login-button"]`, `type=submit`, text `Login` |
| Error container | `#login-error`, `[data-test="error"]`, `role="alert"`, `display:none` until error |
| Success URL | `https://app.thetestingacademy.com/playwright/ttacart/inventory` (no `.html`) |
| Success page title | `TTACart - Products` |
| Session store | `localStorage["tta-cart-user"]` = `"<username>"` (no cookie, no sessionStorage) |
| Product count after login | 6 items |
| Logout | side menu → `[data-test="open-menu"]` then `[data-test="logout-sidebar-link"]` |

### Credentials (published on the login page)

Password for all users: `tta_secret`

| User | Observed behaviour |
|------|--------------------|
| `standard_user` | Logs in, redirects to `/inventory` |
| `locked_out_user` | Blocked — error `Epic sadface: Sorry, this user has been locked out.` |
| `problem_user` | Logs in (post-login defects expected — out of scope here) |
| `performance_glitch_user` | Logs in with a noticeable delay before redirect |
| `error_user` | Logs in (post-login defects expected — out of scope here) |
| `visual_user` | Logs in (post-login visual defects expected — out of scope here) |

### Verified error messages (exact strings)

- Invalid credentials: `Epic sadface: Username and password do not match any user in this service`
- Locked out: `Epic sadface: Sorry, this user has been locked out.`
- Empty fields: **no in-page error** — native HTML5 validation blocks submit (`validationMessage` = `Please fill in this field.`)

## 2. Objectives

- Verify core functionality works as expected
- Identify defects before production release
- Ensure user flows are complete and error-free
- Validate UI elements and navigation
- Confirm each seeded user account behaves per its documented role
- Confirm unauthenticated users cannot reach protected pages

## 3. Scope

### In Scope

- Login page rendering: heading, both inputs, Login button, credential hint panel
- Successful login for `standard_user` and redirect to `/inventory`
- Login for all remaining valid users: `problem_user`, `performance_glitch_user`, `error_user`, `visual_user`
- Locked-out user rejection and error message text
- Negative login: wrong username, wrong password, both wrong
- Empty-field handling via HTML5 `required` validation (username empty, password empty, both empty)
- Input handling: case sensitivity, leading/trailing whitespace, special-character/injection payloads
- Password field masking (`type=password`)
- Error element behaviour: hidden by default, `role="alert"`, shown on failure, cleared on next successful attempt
- Session persistence in `localStorage["tta-cart-user"]`
- Route guard: direct navigation to `inventory.html` / `cart.html` without a session redirects to login
- Logout: clears `localStorage` and returns to login page
- Keyboard submit (Enter key) from the password field

### Out of Scope

- Post-login catalogue, cart, and checkout flows (covered by separate plans)
- Known intentional post-login defects of `problem_user`, `error_user`, `visual_user`
- Cross-browser runs (Firefox, WebKit) and mobile viewports — Chromium only for this cycle
- Performance/load testing and network throttling profiles
- Accessibility (WCAG) audit
- Backend/API-level auth testing — the app authenticates client-side, there is no login API call
- Password recovery, registration, remember-me — features do not exist in this app
- Security penetration testing beyond basic input-payload checks

## 4. Test Strategy

### Test Approach
- **Automation Tool:** Playwright with @playwright/test
- **Test Type:** End-to-end functional testing
- **Browser:** Chromium (Desktop Chrome)
- **Environment:** QA (TTACart demo app)

### Test Levels
- Smoke Testing (critical paths)
- Functional Testing (all features)
- Negative Testing (invalid inputs, error handling)

### Design notes
- Page Object Model: `src/pages/LoginPage.ts` owns locators and `login(user, pass)`; assertions live in specs
- Locator priority: `#id` / `[data-test="…"]` — both are stable on this app; avoid text and CSS-class locators
- Data-driven negative and multi-user cases from a fixture array rather than duplicated specs
- Web-first assertions only (`expect(...).toHaveURL/toBeVisible/toHaveText`) — no hard `waitForTimeout`
- `performance_glitch_user` needs an extended timeout on the redirect assertion, not a sleep
- Each test starts from a clean state (`localStorage` cleared / fresh context) so no session leaks across tests

## 5. Test Environment

| Component | Details |
|-----------|---------|
| Application URL | https://app.thetestingacademy.com/playwright/ttacart/ |
| Browser | Chromium (Desktop Chrome) |
| OS | Cross-platform (Node.js) |
| Framework | Playwright v1.58+ |
| Reporter | HTML + JSON |

## 6. Entry Criteria

- Application is deployed and accessible
- Test environment is configured
- Test data is available
- Test cases are reviewed and approved
- `src/utils/CustomReporter.ts` resolves so `playwright.config.ts` loads
- `BASE_URL` / `QA_BASE_URL` in `.env` points at the TTACart URL

## 7. Exit Criteria

- All planned test cases executed
- All critical/high priority defects resolved
- Test report generated and reviewed
- No open blockers
- Zero flaky tests across two consecutive full runs

## 8. Test Cases Summary

| ID | Title | Type | Priority | Steps | Expected Result |
|----|-------|------|----------|-------|-----------------|
| TC-LOGIN-01 | Login page loads with all elements | Smoke | High | Navigate to base URL | Title `TTACart - Login`; heading `TTACart`, `#user-name`, `#password`, `#login-button` all visible |
| TC-LOGIN-02 | Successful login as standard_user | Smoke | Critical | Enter `standard_user` / `tta_secret`, click Login | URL becomes `…/ttacart/inventory`, title `TTACart - Products`, 6 products listed |
| TC-LOGIN-03 | Session stored on login | Functional | High | Log in as `standard_user`, read localStorage | `tta-cart-user` = `"standard_user"` |
| TC-LOGIN-04 | Login as problem_user | Functional | Medium | Enter `problem_user` / `tta_secret` | Redirects to `/inventory` |
| TC-LOGIN-05 | Login as performance_glitch_user | Functional | Medium | Enter `performance_glitch_user` / `tta_secret` | Redirects to `/inventory` after a delay; assertion uses extended timeout |
| TC-LOGIN-06 | Login as error_user | Functional | Medium | Enter `error_user` / `tta_secret` | Redirects to `/inventory` |
| TC-LOGIN-07 | Login as visual_user | Functional | Medium | Enter `visual_user` / `tta_secret` | Redirects to `/inventory` |
| TC-LOGIN-08 | Locked-out user rejected | Negative | Critical | Enter `locked_out_user` / `tta_secret` | Stays on login; `#login-error` = `Epic sadface: Sorry, this user has been locked out.` |
| TC-LOGIN-09 | Invalid username | Negative | High | Enter `bad_user` / `tta_secret` | Error = `Epic sadface: Username and password do not match any user in this service` |
| TC-LOGIN-10 | Invalid password | Negative | High | Enter `standard_user` / `wrong_pass` | Same "do not match" error; URL unchanged |
| TC-LOGIN-11 | Both credentials invalid | Negative | Medium | Enter `bad_user` / `wrong_pass` | Same "do not match" error |
| TC-LOGIN-12 | Empty username blocked | Negative | High | Leave username blank, fill password, click Login | No navigation; `#user-name` fails HTML5 validity, `validationMessage` = `Please fill in this field.`; `#login-error` stays hidden |
| TC-LOGIN-13 | Empty password blocked | Negative | High | Fill username, leave password blank, click Login | No navigation; `#password` fails HTML5 validity |
| TC-LOGIN-14 | Both fields empty blocked | Negative | High | Click Login on empty form | No navigation; `#login-error` remains `display:none` |
| TC-LOGIN-15 | Username is case sensitive | Negative | Medium | Enter `STANDARD_USER` / `tta_secret` | Rejected with "do not match" error |
| TC-LOGIN-16 | Username whitespace is trimmed | Functional | Medium | Enter `"  standard_user  "` / `tta_secret` | Login succeeds, redirects to `/inventory` |
| TC-LOGIN-17 | Password is masked | Functional | Medium | Inspect `#password` | `type` attribute = `password`; typed value not rendered as plain text |
| TC-LOGIN-18 | Error hidden before any attempt | Functional | Medium | Load page, read `#login-error` | `display:none`, empty text, `role="alert"` present |
| TC-LOGIN-19 | Error clears after recovery | Functional | Medium | Fail login, then enter valid `standard_user` / `tta_secret` | Second attempt succeeds and reaches `/inventory` |
| TC-LOGIN-20 | Injection payload rejected safely | Negative | High | Enter `' OR '1'='1` / `<script>alert(1)</script>` | Rejected with "do not match" error; no script executes, no unhandled page error |
| TC-LOGIN-21 | Enter key submits form | Functional | Medium | Fill both fields, press Enter in `#password` | Same result as clicking Login — redirect to `/inventory` |
| TC-LOGIN-22 | Route guard on inventory | Negative | Critical | Clear localStorage, navigate to `…/ttacart/inventory.html` | Redirected back to login page (`TTACart - Login`) |
| TC-LOGIN-23 | Route guard on cart | Negative | High | Clear localStorage, navigate to `…/ttacart/cart.html` | Redirected back to login page |
| TC-LOGIN-24 | Logout clears session | Functional | Critical | Log in, open side menu, click Logout | Back on login page; `localStorage` empty; username field blank |
| TC-LOGIN-25 | No back-navigation after logout | Negative | High | After logout, browser Back | Login page shown, not the inventory page |
| TC-LOGIN-26 | Credential hint panel visible | Functional | Low | Read hint panel on login page | Lists the 6 accepted usernames and password `tta_secret` |

**Totals:** 26 cases — 2 smoke, 12 functional, 12 negative. Priority: 5 critical, 9 high, 11 medium, 1 low.

## 9. Risk Assessment

| Risk | Impact | Mitigation |
|------|--------|-----------|
| Application downtime | High | Use stable test environment |
| Flaky tests | Medium | Implement proper waits, no retries |
| Environment differences | Medium | Use consistent browser version |
| `performance_glitch_user` slow redirect trips the 60s test timeout | Medium | Extended timeout on that one assertion; never `waitForTimeout` |
| Auth state lives in `localStorage`, so leftover state leaks between tests | High | Fresh browser context per test; clear `localStorage` in `beforeEach` |
| Public demo app — seeded users or error strings may change without notice | Medium | Centralise usernames and expected messages in one test-data file |
| Success URL is `/inventory` (extension-less) while direct links use `inventory.html` | Low | Assert URL with a regex covering both forms |
| Credentials are published on the page — no real secrets to protect | Low | Keep them in `testdata`, not hardcoded in specs |

## 10. Schedule

| Phase | Duration |
|-------|----------|
| Test Planning | 1 day |
| Test Case Design | 1 day |
| Test Execution | 1 day |
| Defect Reporting | Ongoing |
| Test Closure | 1 day |

## 11. Deliverables

- [x] Test Plan (this document)
- [ ] Test Cases Document
- [ ] Test Execution Report (HTML)
- [ ] Defect Reports (Jira tickets)
- [ ] Test Summary Report
