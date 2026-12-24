# Local session · feature/offerly-2

| Feature | Status | Evidence or remaining work |
| --- | --- | --- |
| Inventory and baseline | Tested | Build and 21 Node tests passed. Base schema missing. |
| Workspace shell | Implemented | Collapse, Cmd/Ctrl+K page navigation and persistent system/light/dark selector. |
| Visual redesign | In progress | Connect and shell only. Older pages still dark. |
| Contact ranking, guided searches, templates | Tested | Three synthetic unit tests. Company match only. |
| Application to Connect | Implemented | Query by application ID, prefill company, edit reminders and warn on duplicate email or URL. No persistent join yet. |
| AI draft editing | Requires external configuration | Disabled unless ENABLE_NETWORK_DRAFTS=true. Needs budget enforcement and Edge integration tests. |
| Contact timeline, CSV, fair mode and explicit links | Not started | Verify base schema and RLS first. |
| Provider discovery | In progress | Initial comparison only. Directory and paid services disabled. |
| MV3 confirmation helpers | Tested | Two unit tests, no browser run. |
| MV3 integration | In progress | Registration, watcher and Connect shortcut. Verify full worker flow, multi-page variants and permissions. |
| Email infrastructure | In progress | Initial provider notes only. No DNS changes or forwarding. |
| Unified Inbox and shared classification | Not started | Existing Gmail code retained. |
| Dashboard, application detail and Sankey | Not started | Obtain journey RPC definition. |
| Resume Studio, assistant, prep and comparison | Not started | Existing resume tools retained. |
| Calendar, alerts, analytics and Wrapped | Not started | No real deliveries. |
| Landing and onboarding | Not started | Use synthetic data. |
| Security and privacy | In progress | See SECURITY.md. |
| Browser and isolated database QA | Blocked | Vite bind EPERM, static headless Chrome produced no screenshot, Docker socket denied. |

Final local build passed with large chunk warning. All 26 tests passed. ESLint still fails with 21 errors and 5 warnings after declaring MV3 globals and cleaning up changed files. No production or GitHub changes. Next milestone is verifying the owner schema and completing durable application-contact links and interactions.

## December 21 local implementation

See [launch checks](docs/launch.md) for the current status, capability matrix, file groups, setup and rollback. This entry supersedes earlier baseline test counts.

- Added shared cohort and proportional journey rendering, filtered board, local recruiter ranking, application context, extension form safeguards and reviewed drafting. Removed the unused client-side OpenAI path. Gmail processing now uses local rules with sync disabled by default.
- Added four unexecuted additive migrations, gated outreach, Calendar reminders, Insights, usage checks, local test billing and limited referral logic. No platform or billing calls were made in testing.
- 34 Node tests and 5 synthetic DOM tests passed. Lint and build pass. Targeted JS and TypeScript checks pass. Project-wide typecheck is unavailable. Headless Chrome exited 134 and Docker access was denied. No browser screenshots, live ATS, Edge, webhook, RLS or database verification.
- Release remains blocked. First restore a disposable schema baseline and verify two-user isolation, stage logging, usage contention and signup safety. Then finish account handoff and server-side submission deduplication before onboarding real users.

## First account setup

New email signups receive a setup marker. First OAuth sign-ins are estimated using a five-minute creation-to-login window. Dashboard checks for an existing profile before showing four optional steps. Finish later dismisses setup in this browser tab. Unsaved drafts are not stored. A first save inserts under the authenticated owner and rejects account changes or an existing row. The normal Autofill Profile page remains available. Verified 35 Node tests, 6 simulated DOM tests, lint and build. Live Supabase signup, OAuth timing, résumé upload and mobile layout remain unverified.

## Shared top navigation

Moved the dashboard-only navigation rules into workspace.css for all signed-in routes above 760px. Kept the mobile header and menu, removed the obsolete compact sidebar toggle. Lint, 35 Node tests, build and git diff --check passed. Browser layout remains visually unverified.

## Workspace appearance

Removed the forced dark content rule and shared the workspace background, text, card and field colors across signed-in pages and dialogs. Lint, build, 35 Node tests, 6 simulated DOM tests and git diff --check passed. Live visual checks in Light, Dark and System remain open.

## 2026-12-21 · Setup and extension checkpoint

See [docs/launch-roadmap.md](docs/launch-roadmap.md) for files, feature gates, setup, verification gaps and release checklist. Eight-step setup and career profiles share the existing JSON record. Website linking remains gated. Added synthetic control, consent, session and draft recovery coverage. 44 Node and 7 simulated DOM tests passed, as did lint, build and targeted checks. No production action. Next obtain an isolated schema baseline and verify onboarding, storage isolation and OAuth in Chrome before broadening ATS support.

## Extension regression checks · 2026-12-21
Fixed the empty-review index exception before résumé attachment. Added Workday upload-only step detection and preservation test. Greenhouse phone country supports a panel override and profile preference. Apply Yes and Apply No require explicit per-question review for the two supported eligibility prompts. 44 Node and 9 DOM tests passed, plus build, lint and diff checks. Real employer markup and uploads remain unverified. Reload the unpacked extension before checking.

## Workday question review and drafting · 2026-12-21
Added explicit per-question choices for citizenship, prior work, current and former federal employment, auditor employment and degree enrollment. Removed the description paste dialog. Drafts use page content, structured posting data, matching Workday tab context (one hour) or a credential-free public posting request on demand. Credit hours and GPA stay manual. 44 Node and 11 simulated browser tests passed plus lint, build and diff checks. Verify real employer button markup, redirects and posting availability in Chrome before release.

## Address matching · 2026-12-21
Added Home Address and residential labels, street-address hints and multiline street inputs. Resolve country controls before scanning text fields. Synthetic Avature fixture checks replacement inputs, preserved edits, employer exclusion and missing-field counts. 44 Node tests and 12 DOM tests passed along with lint, build and diff checks. Live Avature and Oracle forms remain unverified.

## Automated autofill checkpoint
Added npm run test:autofill and npm run test:dom with local locked jsdom. Fixed LinkedIn and GitHub label splitting and Mobile phone number recognition after 32 misses in the first matrix. Final synthetic results 210/210 correct fills and 84/84 protected fields unchanged. 44 Node and 12 DOM tests including 10 extension tests passed. Lint, build and diff checks passed. No live site access.

## Homepage, extension and networking checkpoint
Changed the public homepage and MV3 panel, added recruiter links, role specialty scoring, confirmation-based contact reminders, Oracle and Lever URL matching, same-browser save locks and recent employment fields. See docs/launch-roadmap.md. 47 Node tests and 14 DOM tests passed, including duplicate panel saves, worker retry, homepage example, outreach and reminder confirmation. Matrix checked 252 positive fills and 84 preserved fields. Build, lint, extension syntax, targeted type checks and diff checks passed. Bundle warning remains. No publication, live visual QA, production actions or new migrations.

## Login and recovery refresh
Auth.jsx and ResetPassword.jsx share AuthFrame.jsx and responsive auth.css. Homepage signup links open /auth?mode=signup. Inline feedback, keyboard controls and password visibility tested against a simulated auth client in tests/auth.dom.cjs. 47 Node and 15 DOM tests passed with lint, build and diff checks. Live OAuth, email delivery and browser appearance remain unverified.

## Offerly Connect · local implementation

Added the Applied queue and transaction functions in 202612210005, an opt-in scheduled worker, gated Edge Function, Apollo adapter, shared OpenAI client and editable web/Chrome panel. Includes manually confirmed outreach, five-weekday reminders, duplicate warnings, preferences, analytics, draft export and a temporary Chrome staging script. Configuration, files, accounting assumptions and rollback are in docs/offerly-connect.md.

Latest checks passed locally on Node 26.7.0 with synthetic fixtures. 53 unit tests, 17 DOM tests, autofill matrix and 11 extension tests (overlap with DOM), lint, both website builds, git diff --check and a temporary unpacked build using a fake public key. Vite reports a large bundle warning. TypeScript 4.9 requires temporary runtime declarations for Deno and Response.json. Native Deno check remains outstanding. No PostgreSQL client or accessible Docker daemon here. tests/connect-smoke.sql has not run. Next run it in a new isolated cluster, verify two-user RLS and concurrency against the base schema, then test an unpacked browser and approved provider sandbox. No external lookups, paid calls, sends, publishing or hosted database changes.

## Manual Connect
Added free-plan search guidance and a local editable introduction in Networking and the Applied extension view. Run node scripts/manual-connect.mjs for a standalone file. Manual search and reveal only. No automated scraping, sending, or persistence. 53 unit and 18 DOM tests passed, lint/build passed with existing bundle warning. Live browser and provider testing pending.

FullEnrich local diagnostic in scripts/check-fullenrich.mjs checks Greenhouse posting and requires explicit domain and confirmation. Syntax and missing-key path checked. No external calls run here.

Switched the standalone diagnostic to the user-selected RTX requisition 01894343 using fixed job details and rtx.com. Mocked consent/cancel checks only. No live query.

RTX diagnostic scripts/rtx-email.mjs uses explicit consent and a resumable FullEnrich request. Syntax and synthetic domain rejection checked. No live enrichment run.

RTX diagnostic now distinguishes missing fields, empty results and employer mismatches. Tested three synthetic GET-only cases. No live lookup.
RTX resume now reports mismatched domains, status and profile signals without displaying the address. Mocked GET tested.

- Local RTX diagnostic now accepts deliverable raytheon.com work addresses with matching names and current RTX recruiting profiles. GET-only resume tested with mock responses. All 55 tests, lint and build passed (chunk size warning). No live lookup or send.

## FullEnrich Connect integration
Added employer-level discovery, work email validation including RTX/Raytheon, billed search reservations, resumable lookups, and an editable introduction with a Gmail compose link. Setup in RECRUITER_DISCOVERY.md. Local npm test passed 56, npm run test:dom passed 19, lint and both default and Connect-enabled builds passed with the existing chunk warning. Synthetic provider and model only. PostgreSQL smoke test extended but psql unavailable. Pending migration, server secrets and deployment, enabled client rollout and live verification. No sends or live calls.

- Added scripts/connect-preflight.sql for a read-only production schema inventory. Remote execution pending in the authenticated terminal. Connect depends on journey and outreach. Test billing and referrals are separate.

- Prepared staged Connect deployment preview excluding billing and referrals. 56 tests passed, lint and build passed with chunk warning. Authenticated remote preview pending.

- User terminal confirmed production migrations 001, 002, 005 and Connect function. Enabled unpacked extension manifest and prepared connect-enable.zsh. Syntax and cancellation verified, 56 tests, lint and Connect build passed with chunk warning. Secrets and live check pending.

## Guided extension and Connect update · 2026-12-22

Implemented same-tab posting capture, guided step detection, optional Workday profile replacement, pause and submission handoff. Connect can reuse employer matches, check pending requests, confirm additional domains and save an emailed contact with the outreach confirmation. Independent draft and lookup work runs concurrently. Tests use synthetic fixtures.

Passed npm test (58), npm run test:dom (19), npm run test:autofill (seven-site matrix and 11 overlapping tests), lint, Connect-enabled Vite build, JS and zsh syntax checks and git diff --check. Build warns about chunk size. Pending production function update and live browser verification. No live timing benchmark, provider requests, applications or email sends. Custom menus require manual correction. Confirmation redirects without matching identity require manual tracking. Sending requires user confirmation in Connect.

### Workday confirmation and employer lookup fix

Manual autofill passes a serializable null identity. Workday confirmation detection includes visible already-applied text, preserves the existing application date in that case and watches visibility changes without a 30-minute cutoff. Connect handles Workday Limited and exact company-name search without a domain prompt. The provider must return matching current employment. Passed 60 Node tests, 20 DOM tests including the watcher, autofill matrix and extension tests, lint, Connect-enabled build and diff checks. Synthetic tests only. Production function redeployment, Chrome reload and live verification remain.

### Recruiter relevance update

FullEnrich searches use job-specific recruiter titles and retain a one-result limit. Ranking favors matching recruiting functions and known locations, while mismatched functions rank lower. Cached recruiters with unrelated or unclear specialties no longer prevent a focused search. Passed 62 synthetic tests, lint, Connect-enabled build and diff check. Live provider verification remains. Location ranking applies only when contact location is available, and a narrow search can return no match.

### Miscellaneous application fields

Added filling for explicitly labeled full-name textareas and today's date in native date inputs, and removed AI drafting from direct name prompts. Agreement and demographic choices remain for the applicant. Verified with synthetic DOM tests, npm test, autofill suite, lint, Connect-enabled build and git diff --check. Workday date widgets and employment-location fields still require live verification or explicit profile data.

### Submission panel and Workday redirects

Clarified the submission step and added a dedicated job-details view with a return link. The manual submission confirmation accepts a matching Workday candidate-home redirect in the same tab, and restores a guided saved job from session state when the panel reopens. Automatic detection still requires a job-specific confirmation. Passed 63 Node tests, 20 DOM tests, autofill suite, lint, Connect-enabled build and diff check. Browser verification on an actual Workday redirect remains.

### Workday company names

Remove a leading numeric code only when the remaining first word matches the Workday tenant. Apply the correction to a previously saved job only when current posting data independently agrees, with an account-scoped conditional update. Passed 64 Node tests, 20 DOM tests, autofill suite, lint, Connect-enabled build and diff check. Live verification remains and unusual tenant names may retain their codes.

### Simpler extension controls

Guided autofill is the primary action for supported postings. Profile, résumé, overwrite and recruiter options are collapsed into settings. The manual submission confirmation is sticky and moves out of view after the application is tracked. Workday replacement is enabled by default and can be turned off in settings. Paid recruiter lookup remains opt-in. Passed Node, DOM, autofill matrix, lint, Connect-enabled build and diff checks. Live Chrome layout and workflow verification remain.

### Country selection

Workday country controls now match country abbreviations against full option names and handle a uniquely opened unlinked listbox. Synthetic tests verify native selection, the matching listbox click and closure, dependent fields and sensitive-field exclusions. Node, DOM, autofill matrix, lint, Connect-enabled build and diff checks passed. Actual Workday verification remains.

### Account-specific credit limits

Prepared a migration that exempts an explicitly granted account from Connect search, reveal and AI generation caps and from the ordinary AI generation count. Shared budgets exclude the exempt account, and existing Pro feature access, provider block state and duplicate-request protections remain. The deployment script resolves the confirmed account email to a UUID once and grants only that UUID. Added SQL smoke assertions for isolation and quotas. Node tests, lint, Connect-enabled build, zsh syntax and diff checks passed. The PostgreSQL smoke test could not run because local PostgreSQL and Docker are unavailable. Production deployment remains pending because the agent has no Supabase CLI access token.

### Work history company and Connect presentation

Workday work-history company fields are filled from a uniquely matching job title in saved profile experience, without changing existing company values. The Connect screen now presents the lookup failure and LinkedIn option more clearly and displays common encoded title characters correctly. Node tests, 24 DOM tests, autofill matrix, lint, Connect-enabled build and diff checks passed. Real Workday markup and a saved experience match still need live verification. The lookup message remains ambiguous between limits and an existing reservation.

### Job posting detail detection

Added visible-header location extraction for postings without structured location metadata, including Amazon A to Z pages. When company, role, or location is still missing, the extension now requests one AI extraction for that posting and caches the result for six hours; it fills only missing values and keeps the user's review/save step. The manual AI retry no longer adds a second confirmation dialog. Synthetic Amazon header test added. Node tests, DOM tests, lint, Vite build and diff checks passed. Live Amazon page verification remains; AI extraction depends on the deployed `extract-job` function and configured server-side OpenAI key and can consume a generation.

### Clearer autofill review

The autofill review panel now separates fields Offerly filled from fields that need attention, labels both groups, and keeps the summary focused on filled, review, and unanswered required counts. Review actions retain direct jump links, and applying an offered yes/no response updates the count. Personal, legal, and demographic choices remain user-controlled. Added synthetic DOM coverage for the summary and both groups. Passed 64 Node tests, 25 DOM tests, lint and build. Live Chrome panel layout verification remains.

### Forwarding inbox
Implemented a gated forwarding screen, random account aliases, Cloudflare MIME handling and a Supabase receiver with review before application changes. Production application column types checked read-only. No deployment, delivery or automated tests performed. See INBOX_SETUP.md for rollout and remaining checks.

Inbox delivery — Worker rejected redirect error mode before contacting Supabase. Switched to manual redirects and status-only errors. Four synthetic checks passed (204/302/403/503), Wrangler dry run, npm test and build passed. Lint blocked by ForwardingInbox.jsx set-state-in-effect. Production deployment and delivery verification pending.

Shared inbox routing — jobs+token aliases, legacy recipient support, Gmail setup and confirmation polling. 67 tests passed, lint and build passed (chunk size warning), Worker dry run passed. Synthetic Worker checks with mocked fetch covered two tokens, inactive and malformed recipients. Pending production Worker and web release, Cloudflare subaddressing and jobs rule, live multi-account verification and abuse controls.

Guided inbox review — added three-step Gmail setup, sender filter preview, unique company and role matching, opt-in AI suggestions through the authenticated quota endpoint, and foreground polling for inbox and dashboard. All 72 synthetic tests passed, including simulated UI refresh and mocked AI authorization flow. Lint and inbox-enabled build passed with bundle size warning. Pending reviewed frontend and AI function deployment, staging with two accounts and verification of real provider behavior. No email sent or production writes.

Forwarding-first Inbox — /inbox replaces the Gmail connection UI, /gmail-import redirects, and the default routing domain works without a Vite flag. Updated setup, dashboard, privacy copy and first-run UI test. 72 tests, lint and default build passed with bundle size warning. Previously deployed sync services and grants untouched. No deployment or live mail tests.

Inbox onboarding — Dashboard after profile setup and direct Inbox visits open a guide until the user confirms completion. One click prepares the alias, requests clipboard write and opens Gmail settings. Progress is tab-local and completion is stored in Supabase auth user metadata. No Google permission or filter changes made by Offerly. Synthetic UI covers modal, clipboard order and denial fallback, code detection and manual completion. All 72 tests, lint, diff check and build passed (chunk size warning). Live browser verification and frontend deployment pending.

### Dashboard scrolling and automatic Inbox updates
Removed the board height cap and added a focus-restoring Back to top button after 400px. Migration 202612220003 advances new unique company/role matches and replaces applied previews with a status receipt. Ambiguous and backward transitions remain for review. Local synthetic PGlite checks passed for five statuses, duplicate fingerprints, ambiguous and missing matches, terminal protection and user isolation. Build passed with bundle size warning. Apply migration before publishing frontend. No live mail or physical trackpad testing.

Inbox refresh now tolerates databases without the automatic update column by selecting existing message fields. Automatic updates still require migration 202612220003. A shared bottom-left Back to top control appears throughout the signed-in layout after scrolling. npm test, lint, and build passed. The live database error was not directly verified.

### Synthetic product checks
Ran the automated suite, browser simulation, autofill matrix, lint and production build. Autofill, lint and build passed. The Inbox setup test failed in the parallel full run and passed alone, indicating a possible test isolation issue. The dashboard simulation failed because its DOM environment lacks dialog.showModal. No live email or end-to-end delivery was tested.

Dashboard application search filters board cards by company, role, or location while retaining overall journey counts. Card deletion requires confirmation, checks account ownership, and refreshes counts from local state. npm test (73 passed), lint and build passed. Browser interaction was not verified in this pass.

Dashboard search and delete controls now use search and trash icons with accessible labels. npm test, lint and build passed. Visual browser verification remains outstanding.

Removed dashboard card move dropdown. Drag and drop remains, and application status can still be changed in the edit dialog for keyboard and touch users. npm test, lint and build passed. Physical drag interaction not verified.

### Discover local implementation
Read the full Discover brief. Baseline 73 tests. Navigation build, card lint, synthetic feed gates, PGlite migration and matching checks, saved search fixture, alert deduplication, submission identity and entitlement checks run incrementally. Final 78 unit tests, 25 DOM tests, autofill matrix and 16 extension tests passed, plus build and lint. An intermittent auth simulation failed once then passed alone and in full. Dashboard simulation now exercises drag/drop. Isolated Chrome fixture covered touch dismissal, keyboard save, undo, details, list and narrow empty results. Temporary PGlite fixture exercised duplicate merge, provider failure, removal and private row invisibility. No production migration or external application. Remaining verification and setup in PROJECT_HANDOFF.md.

### Discover load diagnosis
Read-only production schema check confirmed missing discover_jobs, discover_state and applications.discover_id. Updated load feedback and retry recovery. All 78 tests, lint, build (chunk warning) and synthetic Chrome missing-table/retry scenario passed. Production migration pending approval.

After approval, applied only 202612230001 to production. Verified migration history, six tables with RLS, active_jobs and owned policies, applications.discover_id and zero listings.

### Jobicy engineering
Approved production import verified 303 active credited jobs from 144 employer names. Added source links, expiry filtering, cursor and rejection tests. 80 tests passed, lint and build passed. Synthetic initial SQL import passed in PGlite. Refresh workflow pending default branch publication and worker database secret.

### Discover sidebar layout
Moved search, filters, match preferences and notifications into a compact desktop sidebar. Results retain segmented tabs and the swipe card. Small screens use a stacked layout with compact search controls.

### Desktop Discover controls
Changed actions to Pass and Save job, replaced swipe-focused heading, and show keyboard guidance for mouse devices with touch guidance on coarse pointers. Keyboard shortcuts ignore interactive controls.

### Compact inbox
Condensed forwarding address and message cards. Two-line previews expand to scrollable full text, verification messages start expanded. Status badges, timestamps and subdued removal actions. Matching behavior unchanged.

### First-use walkthrough
Home now demonstrates saving, application tracking and a simulated interview update using a fictional job, plus common setup questions. Dashboard quick guide opens for empty accounts and collapses for existing users. Lint/build and 80 tests passed. Browser walkthrough sequence and reset verified.

Inbox search and stage filters added.

### Stripe Checkout and lookup balances
Added hosted checkout, portal, signed event reconciliation with separate sandbox data,
100 one-time free reveal reservations, and shared extension/web balance display.
Scoped inbox assertions to manual review controls because the stage filter is also a select.
80 tests passed, lint and build passed with a bundle size warning. Deno checked billing.
Synthetic PGlite checks passed for the 100/101 boundary, duplicate receipts, sandbox
isolation and live Pro allowance. No deployment or Stripe transaction yet. See docs/launch.md.

Deployed 202612230002 and 202612230003 plus billing and offerly-connect to linked Supabase. Stripe sandbox only. Hosted checks returned 401 unauthenticated, 400 invalid signature, 200 synthetic signed ping. Browser checkout and Stripe delivery pending.

Deployed billing with Stripe 18 and Basil item periods after reproducing Managed Payments rejection. Synthetic sandbox session opened and expired. Deno check, 81 tests, build and lint passed. Signed-in payment pending.

Versioned checkout idempotency keys and redeployed billing. Reproduced cached Stripe error. Signed-in synthetic sandbox test after legacy failure returned the same checkout URL twice. Cleaned up fixtures. Tests, lint, build and Deno check passed.

Moved Plans first. Deployed free contact migration and offerly-connect. Free counts 10 distinct provider person keys across months, including outstanding reservations. Older completed attempts excluded. Pro unchanged. PGlite boundary and release checks passed. 81 tests passed, lint and build passed.

Deployed 202612230005_pro_lookups. Pro has a separate per-user monthly allowance of 100 searches plus 100 reveal attempts. Free provider caps unchanged. PGlite checked 100 and rejected 101 for both operations with hosted limits. 81 tests, lint and build passed. FullEnrich public $55/1k benchmark gives $6.875 per fully used Pro allocation before fees, AI and overhead. Confirm embedded pricing before launch.

## Homepage product tour
- Added the narrated launch film to the homepage with a local WebP poster, on-demand 720 × 1280 MP4 and English captions. Preserved signup, the interactive demo and extension tutorial.
- Chrome checks at 320, 390, 761, 850 and 1440 px confirmed no overflow or initial MP4 download, playback with audio enabled, 39 caption cues, pause on close and keyboard focus restoration. The first test run had a timing failure in inbox-ui. All 81 passed on rerun. Production build completed with a chunk size warning.
- Local only. Hosted delivery and physical phone playback remain untested.

## Homepage tutorial removal
Removed the lower YouTube embed and Tutorial link. Chrome checks at 390 and 1440 px confirmed the extension link is centered and only the narrated tour remains. All 81 tests passed. Local only.
