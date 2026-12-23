# Offerly Inbox

Use a separate receiving subdomain. Keep existing mail routing on the parent domain intact. The example uses inbox.offerlyjob.com. For staging change INBOX_URL and INBOX_DOMAIN in workers/inbox/wrangler.toml and use the corresponding Supabase project.

1. Skip this step on an existing inbox installation. For a fresh install apply only supabase/migrations/202612220002_forwarding.sql in the target Supabase SQL editor and record the migration in your release history.
2. Create a random 32-byte secret in a password manager. Set INBOX_SECRET in Supabase Edge Function secrets and in the Cloudflare Worker using the same value. Keep it out of Vite, logs and source control. Deploy from the project root with `supabase functions deploy inbox --no-verify-jwt`. The handler checks the shared secret itself.
3. In workers/inbox run `npm ci`, `npx wrangler login`, `npx wrangler deploy`, then `npx wrangler secret put INBOX_SECRET`.
4. Enable the receiving subdomain in Cloudflare Email Routing. In Settings turn on **Subaddressing**. This changes plus matching across the zone, so review existing plus addresses first. In Routing rules create one rule for `jobs@inbox.offerlyjob.com` with **Send to a Worker → offerly-inbox**. Leave the parent catch-all alone. Keep previous literal rules for existing filters. New addresses use `jobs+<32 hex digits>@inbox.offerlyjob.com`. Cloudflare preserves the tag in message.to and the Worker passes only the token to Supabase. Unknown or disabled tokens have no alias. See [Cloudflare routing](https://developers.cloudflare.com/email-service/configuration/email-routing-addresses/).
5. The frontend defaults to inbox.offerlyjob.com. Set VITE_INBOX_DOMAIN to override it for staging. Open /inbox. The old /gmail-import path redirects there. Keep ENABLE_GMAIL_SYNC disabled in GitHub Actions. Previously authorized background access must be revoked separately.
6. In an isolated environment use synthetic mail to check ownership across two accounts, disabled addresses, duplicates, Gmail confirmation codes and status review. Forwarded content is untrusted. The confirmation code is displayed as text and no verification link is opened automatically.

The Worker rejects messages above 5 MB. Supabase receives up to 8,000 body characters and retains a 600-character preview, subject, suggestion, delivery timestamp and message fingerprint until removal. Deleting a message also removes its duplicate marker. No sender authentication is inferred from forwarding. Add abuse controls before opening registration broadly.

## Forwarding review rollout

Keep the shared routing rule active. Deploy the reviewed AI handler with `supabase functions deploy offerly-ai-agent` using the existing server-side OpenAI key and generation quota. No new schema is required for review. Rebuild the frontend with VITE_INBOX_DOMAIN set. Each user must verify their own address and save a Gmail filter. The setup guide cannot verify Gmail settings directly. Keep global forwarding disabled.

Visible inbox tabs check for new mail every 15 seconds. The dashboard checks the inbox count and latest application change every 20 seconds. Focus triggers a refresh. Matching requires both company and role and leaves ambiguous results for manual review. Only an explicit AI request sends the stored subject and preview to the model and reserves one generation. Confirmations are excluded. The AI suggestion is temporary. Only the user's final confirmation applies a change.

Before public release verify two separate accounts in staging, including Gmail verification, filter scope, stale updates and disabled aliases. Keep unrelated test mail out of the forwarding filter.
