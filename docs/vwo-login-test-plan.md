# Test Plan: VWO App Login

| Field | Value |
|-------|-------|
| **Version** | 1.0 |
| **Author** | MAK |
| **Date** | 2026-08-16 |
| **Environment** | Production (`app.vwo.com`) |
| **Browser** | Chromium (only project defined in `playwright.config.ts`) |

---

## 1. Introduction

This test plan describes the testing approach for the **VWO App Login** feature at `https://app.vwo.com/#/login`. It outlines the scope, test strategy, resources, schedule, and deliverables for the testing effort.

All selectors and error strings below were captured live from the rendered page on 2026-08-16 (see §12 for the raw DOM inventory), not assumed.

**Application characteristics observed:**

- AngularJS 1.x SPA, hash routing (`#/login`, `#/forgot-password`).
- All login variants (sign-in, forgot-password, set-password, SSO) are **pre-rendered in the DOM at once** and toggled via `form-block--hidden`. Locators must therefore be scoped per form and asserted on *visibility*, not presence.
- Login submits `POST https://app.vwo.com/login`; failure returns **HTTP 401**.
- `#login-username` and `#login-password` are **not** `required`. Empty submit is not blocked client-side — it round-trips to the server and returns the same 401 banner.
- `data-qa` attributes exist but are **randomized obfuscated strings** (`sibequkica`, `hocewoqisi`, …). They are not stable identifiers — **do not use them**. Use the stable `id` / `name` attributes instead.
- Page runs VWO's own A/B testing script (`dev.visualwebsiteoptimizer.com`), so login-page UI copy/layout may be variant-dependent. Assertions must target IDs and behaviour, not marketing copy.

## 2. Objectives

- Verify the login flow authenticates valid credentials and rejects invalid ones.
- Verify the generic-error contract (no user enumeration via differing messages).
- Verify navigation to and from the auxiliary flows: Forgot Password, SSO, Google, Passkey.
- Verify UI affordances: password visibility toggle, "Remember me", field state.
- Identify defects before release; validate UI elements and navigation.

## 3. Scope

### In Scope

- Email + password sign-in via `#js-login-form` (valid, invalid, empty, malformed, boundary inputs).
- Server error banner `#js-notification-box` content and visibility lifecycle.
- HTTP contract of `POST /login` (401 on failure, redirect off `#/login` on success).
- Client-side field behaviour: `type="email"` native validity, password masking, visibility toggle, Remember-me checkbox `#checkbox-remember`.
- Navigation into Forgot Password (`#/forgot-password`) and back via `« Back`.
- Presence and enabled-state of alternate sign-in entry points: `#js-google-signin-btn`, "Sign in using SSO", "Sign in with Passkey".
- SSO email-capture form `#sso-email` → `#js-sso-login-btn` up to the identity-provider handoff.
- Session persistence after successful login (reload keeps user authenticated).
- Accessibility basics of the login form: label association, keyboard tab order, Enter-key submit.

### Out of Scope

- Third-party identity providers themselves — Google OAuth consent screen, customer SSO/SAML IdP pages, WebAuthn/passkey OS prompts. Testing stops at the handoff/redirect.
- Actual delivery and contents of password-reset email; the set-password form (`#js-password-reset-form`) reached only via an emailed token.
- Account signup / free-trial funnel (`vwo.com/free-trial`), marketing links, privacy/terms pages.
- Post-login application functionality (dashboards, campaigns) — covered by separate plans.
- Load, stress, and penetration testing. Brute-force/rate-limit behaviour is **explicitly excluded** — repeated failed logins against production risk IP blocking (the error copy references IP and location).
- Cross-browser / mobile: only `chromium` is configured in `playwright.config.ts`.
- VWO's own A/B experiment variants — not deterministic, cannot be pinned per run.

## 4. Test Strategy

### Test Approach

- **Automation Tool:** Playwright with `@playwright/test` (v1.62.1)
- **Test Type:** End-to-end functional testing
- **Browser:** Chromium
- **Environment:** Production (`app.vwo.com`)
- **Pattern:** Page Object Model — `src/pages/VwoLoginPage.ts` extending existing `BasePage`
- **Credentials:** read from `.env` (`USERNAME`, `PASSWORD`) via `dotenv`; never hardcoded, never logged. Base URL resolved through the existing `resolveBaseURL()` / `TTA_ENV` mechanism.

### Locator Strategy

| Element | Locator | Note |
|---------|---------|------|
| Login form | `#js-login-form` | Assert `toBeVisible()` — siblings share DOM |
| Email | `#login-username` | `type=email`, `name=username` |
| Password | `#login-password` | `type=password`, `name=password` |
| Remember me | `#checkbox-remember` | |
| Sign in | `#js-login-btn` | `type=submit`, text "Sign in" |
| Error banner | `#js-notification-box` | container |
| Error text | `#js-notification-box-msg` | assert text here |
| Forgot Password link | `getByRole('button', { name: 'Forgot Password?' })` | button, not anchor |
| Google sign-in | `#js-google-signin-btn` | |
| SSO email | `#sso-email` | in hidden SSO form until opened |
| SSO submit | `#js-sso-login-btn` | |
| Forgot-password email | `#forgot-password-username` | `aria-label="Email address"` |

**Banned:** `data-qa` attributes (randomized per build), Atomic-CSS class names (`W(100%)`, `Mb(24px)`), and `ng-*` state classes.

### Test Levels

- **Smoke Testing** (critical paths): valid login, invalid login rejection, page loads.
- **Functional Testing** (all features): navigation between forms, remember-me, toggle, session persistence.
- **Negative Testing** (invalid inputs, error handling): empty fields, malformed email, wrong password, whitespace, long input, special characters.

### Test Data

| Data | Source |
|------|--------|
| Valid credentials | `.env` → `USERNAME` / `PASSWORD` |
| Invalid credentials | `@faker-js/faker` generated email + fixed wrong password |
| Malformed emails | Static fixture list in `src/testdata/` |

## 5. Test Environment

| Component | Details |
|-----------|---------|
| Application URL | `https://app.vwo.com/#/login` |
| Browser | Chromium |
| OS | Cross-platform (Node.js) |
| Framework | Playwright v1.62.1 |
| Reporter | HTML + JSON (custom reporter at `src/utils/CustomReporter.ts`) |

## 6. Entry Criteria

- `app.vwo.com` is reachable and returns HTTP 200.
- A valid, non-expired VWO test account exists and is populated in `.env` / CI secrets.
- The test account is not locked, and its IP/location is not blocked (error copy indicates IP and location are auth factors).
- `npx playwright install --with-deps` has run; `npm run typecheck` passes.
- Test cases reviewed and approved.

## 7. Exit Criteria

- All planned test cases executed.
- All critical/high priority defects resolved.
- Test report generated and reviewed.
- No open blockers.
- Zero flaky tests across 3 consecutive full runs (SPA + A/B script makes flake likely; must be proven stable).

## 8. Test Cases Summary

### Smoke (P0)

| ID | Title | Steps | Expected |
|----|-------|-------|----------|
| VWO-LOGIN-001 | Login page loads | Navigate to `/#/login` | HTTP 200; title contains "Login"; `#js-login-form` visible; `#login-username`, `#login-password`, `#js-login-btn` visible and enabled |
| VWO-LOGIN-002 | Valid credentials sign in | Fill `USERNAME`/`PASSWORD`, click `#js-login-btn` | `POST /login` returns 2xx/3xx; URL no longer `#/login`; `#js-login-form` hidden; authenticated shell rendered |
| VWO-LOGIN-003 | Invalid credentials rejected | Fill random email + wrong password, submit | `POST /login` returns **401**; `#js-notification-box` visible; `#js-notification-box-msg` = "Your email, password, IP address or location did not match"; URL stays `#/login` |

### Functional (P1)

| ID | Title | Steps | Expected |
|----|-------|-------|----------|
| VWO-LOGIN-004 | Password field masked | Inspect `#login-password` | `type="password"`; typed value not rendered as plain text |
| VWO-LOGIN-005 | Password visibility toggle | Type password, click eye toggle inside login form | `type` flips `password` → `text`, value legible; clicking again reverts |
| VWO-LOGIN-006 | Remember-me toggles | Click `#checkbox-remember` | `checked` flips true/false; default state is unchecked |
| VWO-LOGIN-007 | Enter key submits | Focus `#login-password`, press `Enter` | Same `POST /login` fires as clicking `#js-login-btn` |
| VWO-LOGIN-008 | Navigate to Forgot Password | Click "Forgot Password?" | URL becomes `#/forgot-password`; `#forgot-password-username` visible; login form hidden |
| VWO-LOGIN-009 | Back from Forgot Password | From forgot view click `« Back` | URL returns to `#/login`; `#js-login-form` visible again |
| VWO-LOGIN-010 | Google sign-in entry point | Inspect `#js-google-signin-btn` | Visible, enabled, labelled "Sign in with Google"; click opens Google auth origin (assert navigation target only, then stop) |
| VWO-LOGIN-011 | SSO entry point | Click "Sign in using SSO" | `#sso-email` visible; `#js-sso-login-btn` present; submitting a non-SSO email keeps user on VWO with an error |
| VWO-LOGIN-012 | Passkey entry point | Inspect "Sign in with Passkey" | Visible and enabled (no WebAuthn interaction attempted) |
| VWO-LOGIN-013 | Session persists after reload | After VWO-LOGIN-002, reload page | User remains authenticated; not redirected to `#/login` |
| VWO-LOGIN-014 | Tab order | Tab from email | Focus moves email → password → (toggle) → sign-in in visual order; all reachable by keyboard |

### Negative (P1/P2)

| ID | Title | Input | Expected |
|----|-------|-------|----------|
| VWO-LOGIN-015 | Empty both fields | `""` / `""` | **Observed:** no client-side block (fields are not `required`); request fires, 401 returned, generic banner shown. Test asserts the observed contract and flags the missing client-side guard as a usability defect (see §9 Risk R5) |
| VWO-LOGIN-016 | Empty password only | valid email / `""` | 401 + generic banner |
| VWO-LOGIN-017 | Empty email only | `""` / valid password | 401 + generic banner |
| VWO-LOGIN-018 | Malformed email | `not-an-email` | Native constraint invalid (`validationMessage` = "Please include an '@' …") **but form still submits** → 401 + generic banner. Assert both facts |
| VWO-LOGIN-019 | Valid email, wrong password | `USERNAME` / `WrongPass123!` | 401 + **identical** generic banner as VWO-LOGIN-003 — no user enumeration |
| VWO-LOGIN-020 | Unregistered email | faker email / any password | 401 + identical generic banner |
| VWO-LOGIN-021 | Leading/trailing whitespace in email | `"  user@x.com  "` | Documented behaviour: either trimmed and authenticated, or 401. Assert whichever, and pin it as a regression baseline |
| VWO-LOGIN-022 | Case sensitivity of email | `USER@X.COM` vs `user@x.com` | Email treated case-insensitively → same outcome as VWO-LOGIN-002 |
| VWO-LOGIN-023 | Overlong input | 500-char email and password | No crash, no unhandled error; graceful 4xx + banner |
| VWO-LOGIN-024 | Special / unicode characters | `<script>`, `' OR 1=1--`, emoji | Input rendered as literal text, no script execution, no 5xx; generic banner |
| VWO-LOGIN-025 | Error banner clears on retry | Trigger 401, then correct the credentials and submit | Banner is dismissed/replaced; stale error does not persist over a successful login |

**Total: 25 cases** — 3 smoke (P0), 11 functional (P1), 11 negative (P1/P2).

## 9. Risk Assessment

| Risk | Impact | Mitigation |
|------|--------|-----------|
| R1 — Testing against **production** with real credentials | High | Never commit credentials; use CI secrets. Restrict to one dedicated low-privilege test account. No destructive actions post-login |
| R2 — Repeated failed logins trip IP/location lockout (error copy names IP and location as factors) | High | Cap negative cases; run them serially, not in parallel; exclude brute-force/rate-limit testing entirely (§3) |
| R3 — `data-qa` attributes are randomized per build | High | Locator strategy bans them; use stable `id`/`name` only (§4) |
| R4 — All login variants share one DOM; presence ≠ visibility | Medium | Every assertion uses `toBeVisible()` and scopes to the parent form block |
| R5 — Missing client-side required-field validation | Medium | Covered by VWO-LOGIN-015/016/017; raise as a product defect rather than adapting the tests to hide it |
| R6 — VWO's own A/B experiments alter login-page copy/layout between runs | Medium | Assert on IDs and behaviour, never marketing copy. If flake persists, block `visualwebsiteoptimizer.com` via `page.route()` |
| R7 — AngularJS SPA renders asynchronously; DOM present before interactive | Medium | Use web-first assertions and auto-waiting; no fixed `waitForTimeout`; no retries locally |
| R8 — Application downtime | High | Entry criteria gate on reachability; skip suite with a clear message rather than reporting false failures |
| R9 — Alternate sign-in paths depend on third parties | Medium | Assert only up to the handoff; never automate Google/IdP/WebAuthn UI |

## 10. Schedule

| Phase | Duration |
|-------|----------|
| Test Planning | 1 day |
| Test Case Design | 1 day |
| Page Object + fixture implementation | 1 day |
| Test Execution | 1 day |
| Defect Reporting | Ongoing |
| Test Closure | 1 day |

## 11. Deliverables

- [x] Test Plan (this document)
- [ ] Test Cases Document
- [ ] `src/pages/VwoLoginPage.ts` (Page Object)
- [ ] `src/tests/vwo-login.spec.ts` (25 automated cases)
- [ ] Test Execution Report (HTML)
- [ ] Defect Reports (Jira tickets)
- [ ] Test Summary Report

## 12. Appendix — Captured DOM Inventory

Captured live from `https://app.vwo.com/#/login`, 2026-08-16, Chromium 1.62.1.

**Page:** HTTP 200 · title `Login - Wingify` · AngularJS SPA · hash routing

**Inputs (all forms, pre-rendered):**

| id | name | type | placeholder |
|----|------|------|-------------|
| `login-username` | username | email | Enter email ID |
| `login-password` | password | password | Enter password |
| `checkbox-remember` | — | checkbox | — |
| `js-login-confirm-email` | username | email | Enter email ID |
| `js-login-new-password` | newPassword | password | Enter new password |
| `js-login-confirm-password` | confirmPassword | password | Confirm new password |
| `forgot-password-username` | username | email | Enter email ID |
| `sso-email` | username | email | Enter email ID |

**Forms:** `#js-login-form` (visible) · `#js-password-reset-form` (`form-block--hidden`) · plus forgot-password and SSO blocks

**Buttons:** `#js-login-btn` "Sign in" (submit) · `#js-google-signin-btn` "Sign in with Google" · "Sign in using SSO" · "Sign in with Passkey" · "Forgot Password?" · "« Back" · "Reset Password" (submit) · "Set Password" (submit) · `#js-sso-login-btn` (submit) · "Get Support" · "Show logged in users"

**Observed behaviour:**

| Action | Result |
|--------|--------|
| Empty submit | `POST /login` → **401**; `#js-notification-box-msg` = "Your email, password, IP address or location did not match" |
| Malformed email (`not-an-email`) | `checkValidity()` = `false`, `validationMessage` = "Please include an '@' in the email address. 'not-an-email' is missing an '@'." — **form submits anyway** → 401, same banner |
| Unregistered email + wrong password | `POST /login` → 401, same banner; URL stays `#/login` |
| Click "Forgot Password?" | URL → `https://app.vwo.com/#/forgot-password`; `#forgot-password-username` visible |

`#login-username.required` = `false` · `#login-password.required` = `false`
