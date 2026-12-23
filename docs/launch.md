# Offerly launch checklist

Local branch `feature/offerly-2` · December 21, 2026 · Release blocked

Existing changes were present on entry. No deploy, extension packaging, store publication, paid request, production write, application submission or outbound message was performed. Preserve the current working tree. The existing extension zip predates these changes.

## Inventory and evidence

- [x] React and Vite use BrowserRouter and a protected Layout keyed by the Supabase user. Password authentication, verification, reset and optional Google sign-in remain available. The Gmail flow requests additional consent. Vercel configuration has a SPA rewrite and no scheduled job declaration. Check externally scheduled calls to scan-gmail independently.
- [x] Dashboard, cohort and styles live in `src/pages/Dashboard.jsx`, `src/dashboard/cohort.js` and `src/styles/pipeline.css`. One ID per cohort, Saved and Draft excluded, extra statuses retained. Reads use 500-row pages. Moves wait for server success and compare the prior stage. History is optional. It begins with observed records and cannot reconstruct older missing steps. A source filter appears when the records expose distinct source labels. A Gmail update label indicates update provenance only.
- [x] Tested 178 + 5 + 1 + 3 + 66 = 253, zero totals, repeated steps, missing history, filtering, extra stages, failed and successful moves. History paths before instrumentation, API caps below 500, simultaneous edits across pagination, large-board performance and between-step gaps need more testing.
- [x] Networking uses `src/offerly-extension/recruiters.js`, `src/lib/connect.js`, `src/networking/Discovery.jsx` and `src/applications/ApplicationContext.jsx`. Local exact company matches use role, early careers, location and contact history. Results are candidates only. No provider credentials or paid reveals. Search links open only on user action. The side panel checks contacts on Applied. Detail and Networking recalculate on open.
- [x] Draft suggestions support edit, count, regenerate, insert and guarded undo. The AI agent returns saved facts matching draft text. Relatives stay manual. Posting detection first reads JobPosting structured data. Optional extraction requires a user click. Manual job save remains available.
- [x] Gmail content was previously passed to OpenAI in scan-gmail and import-gmail-history. Both now use server-local rules. New ambiguous updates require review. History recognizes only narrow explicit receipt wording. A sync flag defaults off on both client and server. Existing records can still be reviewed and disconnected.
- [x] Updated Home, Privacy, navigation, favicon and MV3 icons. Home reuses the existing extension screenshot and tutorial. The screenshot still has older branding. Verify captions and replace it with a new sanitized product capture.
- [ ] Secure web-session handoff, full cache invalidation across concurrent panels, durable offline replay, duplicate prevention across CSV, Gmail and extension, genuine reapplication handling, multi-job switching in one tab and automatic resumption across redirects.
- [ ] Durable discovery queue, job-post recruiter extraction, subsidiaries and staffing agency resolution, provider interface, licensing, suppression, retention, quotas and cost limits. Leave Apollo disconnected until written product rights and API access are confirmed.
- [ ] Verify linked outreach and terminal-state handling. Legacy contact follow-up dates are independent of the new per-job reminders. Finish reminder snooze, complete timelines, requisition-aware message variants and stronger duplicate warnings.
- [ ] Paste selected update, Gmail deletion and undo, full OAuth separation and token storage audit. Gmail still initiates Supabase OAuth. Verify correct account binding and revoke tokens with Google before enabling public sync. Existing connection tokens must never enter the browser via a table read.
- [ ] Cover-letter version history and export, career coach, privacy-safe analytics, two-user isolation, complete account export and deletion. Settings references a missing delete-account function. Audit export pagination and private résumé paths. No public launch or paid features until these pass.

## Capability matrix

| Platform | Tested locally | Limits |
| --- | --- | --- |
| Workday myworkdayjobs | Synthetic job URL, login, OTP, file field, contact inputs, country select, eligibility, question, review and confirmation | Only recognized wd-number hosts and retained requisition URLs. No real résumé upload or live application |
| Greenhouse boards and job-boards | Synthetic form, canonical ID, confirmation, edited suggestion, undo and AI failure | Custom domains and detached confirmations require manual tracking |
| Ashby jobs | Posting identity unit test | No browser or multi-step validation |
| Lever and myworkdaysite | Existing page heuristics only | Manual confirmation |
| Other HTTPS forms | Synthetic simple form, preserve edits, required controls, exact select, undo and no clicks | Manual tracking. Frame injection and portals unverified |

ProfileAutofill drives basic text fields and native State/Country selects. FormEngine handles résumé attachment. Existing dropdownDriver, smartAnswers, aiAgent, formSync, calendarDriver and universalControls are not a verified end-to-end adapter. QuestionDrafts injects the written answer UI. Required radio choices, voluntary demographics, legal and eligibility decisions stay manual. Verify ARIA, portal, virtualized, dependent, repeated and multi-select fields in an isolated Chrome profile. Audit debugger, tabs and broad HTTPS access before submission. The manifest retains the original store identity and version. Do not install this build against real accounts for QA. Replace the embedded Supabase endpoint and publishable key with local fixture settings in a temporary test copy.

## Verification

Run from the repository root with Node 26 and the existing dependency lock. DOM and targeted type checks used a locally available jsdom 16.7.0 and TypeScript 4.9.5 outside the project. These are optional test tools, not installed application dependencies. Set QA_MODULES to a directory containing both packages.

```sh
npm test
npm run lint
npm run build
VITE_STAGE_HISTORY=true VITE_OUTREACH=true VITE_TEST_BILLING=true VITE_REFERRALS=true npm run build
NODE_PATH="$QA_MODULES" node --test tests/*.dom.cjs
node "$QA_MODULES/typescript/bin/tsc" --allowJs --checkJs --noEmit --skipLibCheck --target es2022 --module esnext --moduleResolution node src/dashboard/cohort.js src/lib/connect.js src/offerly-extension/recruiters.js supabase/functions/test-billing/state.ts
git diff --check
```

- [x] Node tests, simulated DOM tests with synthetic fixtures, targeted helper type checking, lint and web build. Browser compatibility warnings from resume-parser-ats and a large bundle warning remain.
- [ ] No npm typecheck script. Deno unavailable. Run deno check on each changed Edge Function with its imports available. The targeted TypeScript run excludes Edge handlers and React.
- [ ] Headless Chrome exited 134 before rendering a simple data URL. Capture light and dark dashboard screenshots at 1440 and 390 CSS pixels, keyboard navigation, reduced transparency, drag/drop and a 360-pixel side panel after real Chrome is available. jsdom does not verify layout or MV3.
- [ ] Local Supabase status failed on Docker socket permissions. Base applications, contacts, auth policies, storage and journey RPC definitions are absent from repository migrations. Obtain a schema-only baseline without customer records. Restore it into a disposable local instance with no remote credentials before applying additive migrations. Check application and contact IDs, user_id UUID ownership, status types, RLS and deletion cascades. Never run a linked push or reset for this check.

## Local setup and rollback

1. Use local Supabase values for VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY. Apply existing Gmail migrations to the baseline. In an isolated database apply the following SQL files in order with psql -v ON_ERROR_STOP=1 -f and a verified localhost connection.
2. `202612210001_offerly_journey.sql` adds owner-read stage history, plans, usage and entitlements. Set VITE_STAGE_HISTORY=true after verification. AI agent and extract-job now depend on offerly_reserve_generation and fail closed without it. Keep OPENAI_API_KEY server-only and unset during mock tests. ENABLE_NETWORK_DRAFTS defaults off. Reservations count attempted model requests, including failures and option matches. The monthly UTC defaults are 5 and 100, with 3 and 20 inactive reveal allowances. Test 20 concurrent reservations for one fresh free user and expect exactly five successes. Verify that a second user has an independent allowance and cannot read the first user's records.
3. `202612210002_offerly_outreach.sql` supports VITE_OUTREACH=true. Test cross-user application and contact IDs, duplicate links, confirmed outreach, replies, reminder rescheduling, rejection, withdrawal, archive and deletion. Check Calendar and Insights against the same fixtures.
4. `202612210003_offerly_test_billing.sql` is local only. Keep ENABLE_TEST_BILLING and VITE_TEST_BILLING off except in an isolated test. Use a Stripe sandbox, a monthly USD 9 test price, configured customer portal, STRIPE_TEST_PRICE, STRIPE_TEST_SECRET starting with sk_test_, STRIPE_TEST_WEBHOOK and BILLING_TEST_ORIGIN=http://localhost:5173. Keep secrets outside Git. Start the local function with `supabase functions serve test-billing --no-verify-jwt --env-file /private/tmp/offerly-test.env` only for this handler. The handler validates browser sessions and signed webhook bodies separately. Run `stripe listen --forward-to http://127.0.0.1:54321/functions/v1/test-billing` in test mode and supply its signing secret. Verify checkout, portal, bad signatures, replay, reverse delivery, cancellation, failed payments and renewal for the same mapped test customer. Current unit tests cover snapshot calculations and bounded retries only. No live-mode support. See [Stripe webhooks](https://docs.stripe.com/webhooks), [Checkout](https://docs.stripe.com/api/checkout/sessions/create) and [portal sessions](https://docs.stripe.com/api/customer_portal/sessions/create).
5. `202612210004_offerly_referrals.sql` installs triggers on auth.users and stage events. This migration activates database logic independently of the UI flag. Keep it out of shared environments. Enable VITE_REFERRALS=true locally. Test fresh verified password registrations with an invitation, self-referral, replay, parallel Applied saves, invitee deletion, four-reward cap and paid entitlement overlap. Distinct verified addresses cannot establish distinct humans. Extra fraud review is outstanding.
6. Gmail stays off until Google approval, read-only scope review, token protection, tested revocation and data deletion. Only then enable ENABLE_GMAIL_SYNC and VITE_ENABLE_GMAIL_SYNC together. Check that disabled calls return 503 before reading mail and that disconnected users cannot be scanned. Review external cron jobs and any legacy deployed functions separately.
7. Roll back locally by disabling flags, restoring the previous compatible app and function versions, and restoring the disposable schema snapshot. For a data-preserving rollback remove triggers offerly_attribute on auth.users, offerly_reward on offerly_stage_events, offerly_stop_application and offerly_stage_change on applications and offerly_stop_contact on contacts. Revoke execute on the new RPCs and keep the restricted tables for reconciliation. Never reset the shared working tree or discard existing uncommitted work.

## Release review

A local history pattern scan across available refs found no matching common private-key, OpenAI, AWS access ID, GitHub token or service-role JWT signatures. No tracked .env or private-key filenames were found. Removed a browser helper referencing VITE_OPENAI_API_KEY. Inspect historical deployment configuration and built assets privately. If that variable was ever populated, revoke the key, replace it only in server secrets, rebuild and audit prior usage. Run a comprehensive redacted scanner on the full authorized remote mirror before release.

Confirm commercial hosting before monetization. [Vercel terms, section 4](https://vercel.com/legal/terms) restrict Hobby to personal or noncommercial use. Account tier, model costs, licensing, Google verification and Chrome Web Store disclosures remain unverified. Review the updated Privacy page against actual deployed behavior and explain page access, draft context, résumé attachment, local contact matching, confirmation detection and all permissions in the store disclosure.

### Hosted Stripe Checkout

Use the new billing function for hosted checkout. Leave VITE_TEST_BILLING disabled.
Apply 202612230002_lookup_balance.sql and 202612230003_checkout.sql after the existing migrations.
Deploy offerly-connect with its existing auth settings and deploy billing with
`supabase functions deploy billing --no-verify-jwt`. The handler checks the Stripe
signature on webhook requests and the user's Supabase token for browser actions.

Use a private server env file outside the repository. Set BILLING_MODE=sandbox,
BILLING_ORIGIN=http://localhost:5173, STRIPE_SECRET_KEY (sk_test_), STRIPE_PRICE_ID
(recurring monthly USD price), and STRIPE_WEBHOOK_SECRET (whsec_ for this destination).
Configure the Stripe customer portal and a webhook at
https://cezdzqaayzlalspukapl.supabase.co/functions/v1/billing for checkout.session.completed,
invoice.paid, invoice.payment_failed, customer.subscription.created,
customer.subscription.updated and customer.subscription.deleted.
Upload with `supabase secrets set --env-file ~/.config/offerly/stripe.env` after checking the target.
Use Settings → Plans to test checkout and cancellation. Check sandbox_until in
offerly_sandbox_customers. Sandbox transactions never grant live access.
For launch, switch all three credentials together with BILLING_MODE=live and
the exact HTTPS app origin. Confirm pricing and provider budgets first.

After 202612230004_free_contacts.sql, free accounts get 10 distinct recruiter contacts total. Pending reveals hold a credit until resolved. Pro uses
100 separate attempts each UTC calendar month. Unused free attempts remain after
downgrade. Cached results and polling cost no additional attempts. Provider
spend and search limits still apply independently. Rebuild and reload the extension.
