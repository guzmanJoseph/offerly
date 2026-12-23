# Offerly launch roadmap

Local branch feature/offerly-2. Preserve the working tree and store ID fphkldkkmkhefaknadkfekeappojnoji. No deployments or external actions.

## 0 · Repository audit

- [x] Inventoried tracked and untracked paths. React 19 and Vite SPA, protected routes keyed by account, shared top navigation. Vercel rewrites routes. Supabase Auth provides password, reset and Google. The existing first-run check uses signup metadata or a five-minute timestamp heuristic.
- [x] Profiles and résumé preferences use user_id. The parser reads PDF, DOCX and TXT locally. The web editor and extension share autofill_profiles.profile_data. MV3 popup and worker both refresh sessions. profileAutofill is the active controller. formEngine handles files, questionDrafts handles written questions. Several older drivers overlap. Do not remove without regression testing. The extension zip is stale.
- [x] Edge functions handle job extraction, structured AI requests, Google Calendar, review-first Gmail sync and test billing. GitHub Actions schedules Gmail every 12 hours. Its anonymous bearer was incompatible with cron authorization and the response was logged.
- [x] Confirmation checks use tab, owner, URL identity and visible text before a conditional Saved update. Local contact ranking uses employer, role and career signals. Dashboard uses a shared cohort and optional recorded stage events.
- [x] Six existing migrations cover Gmail, stage history, quotas, outreach, billing and referrals. Local pattern scan found no matching private key signatures. Public contact addresses and console calls need review. See launch.md for earlier history scan and rollback.
- [ ] Obtain schema-only baseline and verify RLS for applications, contacts, profiles, events, Gmail tokens, private résumé paths and delete-account. Missing base definitions prevent certification. Test with two isolated users.

## Delivery gates

- [ ] 1. Eight-step setup, reviewed import, automatic progress, existing account safety.
- [ ] 2. Shared identity and job-specific profile selection with explicit résumé choice.
- [ ] 3. Confirmed extension authorization, refresh, account changes, expiration and logout.
- [ ] 4. Workday and generic adapters. See launch.md for synthetic coverage. No compatibility claims for Lever, SmartRecruiters, iCIMS, Taleo, SuccessFactors, Oracle, Jobvite, BambooHR, LinkedIn or Indeed.
- [ ] 5. Verified AI drafts, limits, editing and reusable answer library.
- [ ] 6. Cross-source deduplication, metadata and durable retry under concurrency.
- [ ] 7. Local matching, licensed provider gates, posting attribution and reminders.
- [ ] 8. Dashboard history, detail and extension synchronization.
- [ ] 9. Evidence-based coaching and versioned cover letters.
- [ ] 10. Isolated Gmail consent, token revocation, deletion and Google verification.
- [ ] 11. Test-only Stripe, signed replay, referral and quota races. No live billing.

## Local implementation checkpoint · 2026-12-21

The open gates above require end-to-end verification. This section supersedes older status notes.

- [x] Eight steps in src/pages/Setup.jsx, FirstRun.jsx and src/styles/setup.css. App.jsx supports /setup and existing users can reopen setup from AutofillProfile.jsx. Reviewed PDF, DOCX and TXT import paths use src/lib/autofillParser.js and setup.js. Only TXT extraction has direct fixture evidence in this pass. Draft changes are separate from confirmed fields in the same profile row. Newer outside edits win by section when resuming. Concurrent writes check owner and updated_at in autofillStorage.js.
- [x] src/components/CareerProfiles.jsx, src/styles/autofill-profile.css and extension careers.js and careerPanel.js share identity, prioritize posting titles, explain suggestions and keep file selection independent. Profile IDs and explicit résumé selections persist per account, posting and tab in session storage. Multiple profiles are available without a billing gate.
- [x] src/pages/ExtensionConsent.jsx and extension manifest.json, link.js, popup.js, background.js, popup and sidepanel HTML/CSS, draftControls.js and eslint.config.js support gated OAuth, website logout notification and serialized refresh. Password fallback stays available. Verify logout across separate browser windows and simultaneous website accounts before release.
- [x] Extension controls.js, profileAutofill.js, submission.js and questionDrafts.js handle delayed linked menus, ambiguous choices, opt-in tracking, recruiter lookup preferences and draft revisions. Existing accounts without confirmed preferences must opt in at /setup. Manual saving stays available. No guarantee that an inserted answer or résumé was submitted.
- [x] supabase/functions/offerly-ai-agent/index.ts accepts an owned profile selection and writing preferences. extract-job/index.ts also honors OPENAI_MODEL. .github/workflows/gmail-sync.yml requires a repository variable ENABLE_GMAIL_SYNC=true and secrets SUPABASE_URL, SUPABASE_ANON_KEY and GMAIL_CRON_SECRET. Keep disabled pending gateway tests and consent review.
- [x] tests/setup.test.js, link.test.js, session.test.js, submission.test.js, extension.dom.cjs and onboarding.dom.cjs include synthetic regressions. 44 Node and 7 simulated browser tests passed. Lint, web build, extension script syntax, targeted helper type check and syntax transpilation for 16 Edge modules passed. No full Deno check. Bundle size and parser browser externalization warnings remain.
- [ ] Verify two-minute completion, keyboard focus, zoom, mobile, dark/system theme, actual PDF and DOCX accuracy, invalid imports, storage deletion and stale editor conflicts using synthetic accounts. Review sensitive data retention, broad HTTPS host access, debugger permission and legacy injected drivers before packaging. Never ship the existing zip.
- [ ] Verify account linking, cancellation, replay rejection, token expiry, revocation and simultaneous users in an isolated browser and backend. Exercise full Workday history, dates, radios, multi-select, conditional navigation, attachments and undo before advancing. Keep unsupported controls manual.

## Local setup and rollback

Run npm ci with the project Node version, then npm test, npm run lint and npm run build. For DOM tests use NODE_PATH pointing at a separate test node_modules with jsdom 16.7.0 and run node --test tests/*.dom.cjs. See [launch.md](launch.md) for migration order, rollback and feature flags. Browser startup, port binding and Docker access were blocked here.

Use only isolated VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.local. Run npm run dev -- --open and sign in with a synthetic account. Test /setup, leave after changes, reopen, complete, then visit /autofill-profile. Verify a second user cannot read the first user's profile or private files. The extension has embedded service endpoints. Use fixtures until a separate staging build points every endpoint to an isolated project.

No new SQL is needed for setup or career profiles. Confirm autofill_profiles has unique user_id, JSON profile_data, updated_at and owner-only SELECT, INSERT and UPDATE. To roll back serve the prior UI and leave extra JSON keys intact. Preserve backups and test legacy editors for unknown key retention. AI generation requires the journey migration and Edge-only OPENAI_API_KEY and OPENAI_MODEL. Test the selected model with structured output and reservation limits.

For [Supabase OAuth](https://supabase.com/docs/guides/auth/oauth-server/oauth-flows) register a public PKCE S256 client, authorization page /extension/consent and exact [Chrome Identity](https://developer.chrome.com/docs/extensions/reference/api/identity) callback https://fphkldkkmkhefaknadkfekeappojnoji.chromiumapp.org/offerly. Set the same public ID in VITE_EXTENSION_CLIENT_ID and link.js clientId. No client secret. The release origin guard accepts only https://offerlyjob.com. Use separate registered test values in an isolated build. To disable, leave both IDs empty and revoke grants at the provider. Do not change the store identity.

## Cost assumptions

At 3,000 uncached input and 500 output tokens per call, the [GPT-4.1 mini reference rates](https://developers.openai.com/api/docs/models/gpt-4.1-mini) imply $0.002 per call or $0.01 for five and $0.20 for 100. The model is listed as deprecated. Select and price a supported model before enabling AI. Extra requests, retries, hosting, storage, email and licensed contacts are excluded. Keep external providers and billing disabled until approved.

## Repeatable local autofill checks

- [x] Run npm ci then npm run test:autofill. This replaces the external NODE_PATH setup. npm run test:dom covers all simulated browser tests including the extension. npm test covers the separate Node suite.
- [x] tests/autofill-matrix.cjs executes the real panel listener against seven synthetic URL and label variants with both linked and ARIA labels. coverage/autofill.json records counts and failed field names. A mismatch exits nonzero. The matrix covers shared contact and education fields only. Counts repeat across variants and do not measure live platform accuracy. tests/extension.dom.cjs separately exercises menus, uploads, draft review and rerenders.
- [ ] Add browser-level tests with realistic isolated fixtures for Oracle education validation, repeated work history and conditional controls. Upgrade the cached jsdom 16.7.0 dev dependency when registry access is available. Never load untrusted pages into this harness.

## Homepage, tracking and networking checkpoint

- [x] Public route / uses Home.jsx and home.css with a fictional interactive example. Signed-in users still land on the dashboard. Extension sidepanel.html, sidepanel.css and sidepanel.js share the design direction with saved System, Light and Dark appearance options. Check narrow widths, zoom and contrast in Chrome before release.
- [x] profileAutofill.js handles explicit latest employer and title fields when a unique record can be determined, plus plain skills inputs. Full repeated history, interactive skills pickers and Oracle education validation remain open.
- [x] submission.js, popup.js and background.js normalize supported Oracle and Lever URLs, serialize saves within the extension origin and verify confirmations against a saved posting. Tracking requires opt-in and a recognized saved job. A matching confirmation page can resume the watcher. No global deduplication across devices or imports. Add database-backed idempotency after the schema audit.
- [x] recruiters.js ranks local contacts by role specialty and seniority. The extension displays matches when an applied record is open and recruiter discovery is enabled. A contact link opens Discovery.jsx with a specific job and contact. After explicit confirmation the Networking contact reminder defaults to five weekdays unless a reminder already exists. Role-specific reminders still require the outreach migration and VITE_OUTREACH. For optional AI editing enable VITE_NETWORK_DRAFTS and ENABLE_NETWORK_DRAFTS only after testing quotas and Edge configuration. Never send automatically.
- [ ] Verify packaged extension, actual browser layout, cross-tab locking and Supabase writes with isolated users. No licensed provider or persistent background discovery queue. The unpacked extension links to the live website, so use isolated endpoints for integration QA.

## Offerly Connect

- [x] Local queue, gated Apollo search and enrichment, ranking, shared OpenAI drafts, Networking reminders, analytics and website/extension panel. See [setup and rollback](offerly-connect.md).
- [x] Synthetic provider and DOM regression tests. Local-only unpacked build helper.
- [ ] Run disposable SQL smoke test, Deno checks, real two-account RLS and concurrent quota tests, unpacked Chrome QA and scheduler dry run.
- [ ] Confirm commercial display, caching, retention and export terms, provider payloads and actual credit costs. Keep external lookups disabled until authorized.

## Discover
Local route, shared catalog, private preferences, alerts and tracking added. Release gated on approved sources, staging QA, quota review and authorization. See PROJECT_HANDOFF.md.
