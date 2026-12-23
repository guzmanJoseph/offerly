# Aliases remain disabled
No production records are required. Do not change root MX. The following is a design review for an isolated test domain only. No receiver, webhook or forwarding queue is installed.

* [Cloudflare](https://developers.cloudflare.com/email-routing/) offers routing and Workers. Check DNS delegation and recipient verification constraints first.
* [Resend](https://resend.com/docs/dashboard/receiving/introduction) offers received events and attachment retrieval. A relay would need independent outbound delivery tracking.
* [Postmark](https://postmarkapp.com/developer/user-guide/inbound) parses inbound messages to webhook payloads. Assess attachment limits and bounce handling.
* [Mailgun](https://documentation.mailgun.com/docs/mailgun/user-manual/receive-forward-store/receive-http) supports HTTP routes. Validate provider authentication and raw MIME preservation.
* [SES receiving](https://docs.aws.amazon.com/ses/latest/dg/receiving-email-mx-record.html) is the provisional test choice for receipt rules, private object storage and queue workers. Requires AWS configuration beyond Vercel and Supabase. Compare [usage costs](https://aws.amazon.com/ses/pricing/) including storage and message size before selection.

For a future us-east-1 trial, isolate apply.offerlyjob.com. Proposed MX priority 10 inbound-smtp.us-east-1.amazonaws.com. Identity verification and Easy DKIM values must come from the actual SES identity. No identity exists in this work. SPF, custom MAIL FROM and DMARC depend on the outbound identity. Document and verify these before activation. No DNS changes authorized.

Design for a private provider queue with verified destinations, immutable alias ownership, idempotent receipt IDs, spam and loop checks, limited retries, bounce tracking and dead letters. Forward before any analysis. Preserve attachments, strip tracking resources in previews and exclude recovery mail from analysis. A relay with original Reply-To may expose the user's destination when replying. Test headers, delivery, retention, abuse limits and deletion before offering aliases. Free tiers, retention, size limits and sender alignment remain unverified.
