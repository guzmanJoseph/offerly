# Offerly Connect

Local implementation on feature/offerly-2. All release switches are off. No migrations have been applied to a hosted project.

## Run locally

1. With the project dependencies installed and Node 26, run `npm test`, `npm run test:dom`, `npm run test:autofill`, `npm run lint`, `npm run build` and `VITE_OFFERLY_CONNECT=true npm run build`. The isolated Connect tests use `node --test tests/offerly-connect.test.ts tests/offerly-connect.dom.cjs`. They inject synthetic Apollo, model, Supabase and DOM implementations. No keys are required.
2. With a **fresh disposable local PostgreSQL 15+ cluster** and no existing roles named anon, authenticated or service_role, run `createdb offerly_connect_test` and `psql -X -d offerly_connect_test -f tests/connect-smoke.sql`. This provisions a minimal schema and roles, exercises the migration, permissions, reservations, queue, saving and reminders, then rolls back the sample data. Discard that cluster afterward. Never run this fixture against Supabase.
3. For interactive testing use a separate local Supabase stack with a schema-only baseline for applications, contacts and autofill_profiles and verified owner policies. The repository lacks those base definitions. Apply the pending 202612210001 journey, 202612210002 outreach and 202612210005 Connect migrations in order. Billing and referrals are independent. Verify contacts supports role, relationship_type, last_contacted, email, linkedin_url, notes and the existing status values. Check both users cannot read or change each other's rows. Verify private résumé storage separately.
4. Put server settings in a private file outside the repository. Use `supabase functions serve offerly-connect --env-file /path/to/private.env`. Supabase provides SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY. Keep the latter server-only. The function verifies user tokens through Auth or accepts only the dedicated worker secret. Gateway JWT verification is off for this function to support the worker.
5. Export VITE_SUPABASE_URL=http://127.0.0.1:54321 and VITE_SUPABASE_ANON_KEY with your local public key. Run `VITE_OFFERLY_CONNECT=true npm run dev`. For Chrome run `node scripts/connect-local.mjs` in the same environment. Load the printed directory unpacked in a fresh Chrome profile. Use local synthetic password accounts. Do not use store credentials, OAuth or production URLs. The staging script rewrites the backend in a temporary copy and enables connectEnabled there. Source extension and store identity remain unchanged.
6. Create two synthetic accounts. Add a recruiter with the same employer in Networking, save a verified professional background, opt into discovery, save a synthetic job, then mark it Applied. Saved alone should do nothing. Open details or Networking to process it. Check an unrelated user sees no match. Test compose links without sending. Confirm simulated outreach, check the five-weekday default (weekends excluded, holidays counted), then record a response. The reminder should clear. Interviews are recorded manually. Check light and dark mode, small screens and account switching.

## Server switches

| Setting | Meaning |
|---|---|
| ENABLE_OFFERLY_CONNECT=true | Enables the Edge Function. Use this alone for owned contacts and manual drafts. |
| CONNECT_WORKER_SECRET | Unique random secret of at least 32 characters, shared only with the scheduler. |
| CONNECT_DOMAINS | JSON mapping of verified lowercase normalized employer names to primary domains, for example {"example":"example.org"}. No ATS hostname fallback. Conflicts skip Apollo. |
| CONNECT_APOLLO_ENABLED=true, CONNECT_COMMERCIAL_RIGHTS=confirmed, APOLLO_API_KEY | Require all three plus positive limits. Obtain written rights for search, enrichment, storing matches, display, AI processing and CRM use before enabling. Use an appropriately scoped server key. |
| CONNECT_GLOBAL_CREDITS, CONNECT_USER_CREDITS, CONNECT_SEARCH_LIMIT | Monthly account-wide credit budget, per-user reveal budget and per-user search attempts. Missing or invalid limits disable external calls. |
| CONNECT_CACHE_ENABLED=true | Only with explicit reuse rights. Reuse a recent result for the same owner, employer, current domain and person within 24 hours of original discovery. |
| ENABLE_NETWORK_DRAFTS=true, OPENAI_API_KEY, OPENAI_MODEL, CONNECT_DRAFT_LIMIT | Enable structured drafts with the existing model client. Set a supported model and a positive global monthly request limit. Plan generation quotas also apply. |

The customer UI uses VITE_OFFERLY_CONNECT=true and the unpacked extension uses connectEnabled. Never put secret keys in either build. Search uses the employer domain and recruiting titles, then checks employer name and available domain. The job title, department and description take priority over profile preferences. A posting without recognizable metadata can use the saved company, role and location. Results can be empty. Masked identities stay masked until confirmed. Enrichment requests neither personal addresses nor phone data. Only same-domain work emails are displayed with the returned verification status. Saved user contacts are labeled separately.

Discovery follows the assistant preference until the user changes Networking settings. Automatic reveal and AI drafting require separate opt-ins. The first ranked match can receive an email and a LinkedIn draft in one request. Only selected professional fields from the reviewed résumé/profile, the posting, recipient first name and role go to the model. Review output for accuracy. No send API exists. Opening a composer shares its contents with the selected provider. Contact counts are unique. Response rate uses contacted application/contact threads. Interview counts show sequence, not causation.

## Queue and costs

An Applied insert or status update queues an owner/application pair. No backfill runs on migration. Opening an eligible application can also start work. For background processing set the GitHub Actions variable ENABLE_OFFERLY_CONNECT=true and secrets SUPABASE_URL and CONNECT_WORKER_SECRET only after staging approval. The workflow attempts five jobs per scheduled run every five minutes. Scheduler delays are possible. A local invocation processes one task.

```sh
curl -fsS http://127.0.0.1:54321/functions/v1/offerly-connect \
  -H "Authorization: Bearer $CONNECT_WORKER_SECRET" \
  -H 'Content-Type: application/json' -d '{}'
```

Inspect connect_jobs for pending, expired working or failed jobs. Workers lease for three minutes and attempt up to three times. Reopen timed-out jobs to retry. Search reservations deduplicate by application and reveals by provider person per user per UTC month. A failed attempt can prevent retry for the remainder of that period. Never remove an uncertain reservation to force a retry.

Local synthetic tests cost $0 in provider usage. The accounting assumption is zero credits for [People Search](https://docs.apollo.io/reference/people-api-search) and up to one for [People Enrichment](https://docs.apollo.io/reference/people-enrichment) without waterfall or phones. Verify those assumptions against the actual license before enabling. At 100 unique first reveals and no extras, budget up to 100 credits plus up to 100 model requests if all users opt in. USD depends on the contract and model token rates. Free includes 10 distinct confirmed contacts lifetime subject to the shared monthly provider budget. Pro reserves a separate per-subscriber budget of 100 searches and 100 reveal attempts per UTC month (up to 125 FullEnrich credits). Set provider-side spend controls too. Other consumers and subscription renewal dates can change actual balances.

connect_meter distinguishes reserved, actual and unknown credits. Reconcile missing usage with the provider console. HTTP 402, 403 or 429 marks a reservation blocked and suspends new external lookups globally. After reviewing access, balance and usage, a server administrator may change only the affected blocked rows to reconciled with verified actuals or unknown with null actuals. Unknowns retain their full reservation. No automated billing.

## Release and rollback

- Verify base schema, RPC grants, two-user isolation, parallel reservations, scheduler authentication, provider terms and budget. Test each ATS with synthetic fixtures. Validate email-status payloads and masked names with an approved sandbox. Review data retention and implement any required expiry before activation. Cache reuse limits do not delete stored results. Deleting a job removes linked matches, drafts and history. Saved contacts persist independently. Owner exports include drafts, events and preferences. Check pagination for accounts above the PostgREST row limit.
- To disable processing, turn off the scheduler variable, server flags and both clients. Revoke or rotate provider and worker secrets. In an approved rollback use `alter table public.applications disable trigger offerly_connect_enqueue;` to stop queue writes. Keep deletion cleanup for contacts and handle pending application deletions before re-enabling. Preserve tables, contacts, counters and the optional posting column. Restore the prior clients and function together. Test rollback on a disposable copy first.
