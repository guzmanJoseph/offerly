# FullEnrich in Offerly Connect

For a development Supabase project apply the pending migrations in order, including 202612210005_offerly_connect.sql, and deploy the offerly-connect function. This branch edits the pending migration. An existing database with the earlier Connect schema needs an incremental upgrade before enabling the new code.

Set server secrets FULLENRICH_API_KEY and OPENAI_API_KEY in Supabase. Keep both out of the extension and Vite. Example function settings for a limited test follow. Set CONNECT_COMMERCIAL_RIGHTS to confirmed only after checking the intended provider use is authorized.

```dotenv
ENABLE_OFFERLY_CONNECT=true
CONNECT_FULLENRICH_ENABLED=true
CONNECT_GLOBAL_CREDITS=10
CONNECT_USER_CREDITS=3
CONNECT_SEARCH_LIMIT=3
CONNECT_DOMAINS={"rtx":"rtx.com"}
ENABLE_NETWORK_DRAFTS=true
CONNECT_DRAFT_LIMIT=5
```

FullEnrich takes precedence over Apollo. Add verified lowercase company names and domains to CONNECT_DOMAINS. A conflicting posting domain disables external lookup. The job title and description guide drafting. Recruiter matches are employer-level suggestions.

Build the dashboard with VITE_OFFERLY_CONNECT=true. For an unpacked development extension follow EXTENSION_SETUP.md and add "version_name": "1.0.3-connect" to its manifest, then reload. Default builds keep the manual workflow.

Open an Applied job. Click Find recruiter & draft email. Review and edit the introduction, then click Gmail to open the composer. If processing takes longer, Check lookup result resumes the stored request. Automatic discovery, reveal and drafting are separate saved preferences. Search and reveal reserve estimated credits of 0.25 and 1 respectively. The meter conservatively counts completed attempts even when no usable match comes back. Reconcile with the provider for actual billing.

# Earlier manual discovery notes

# Discovery
Connect matches normalized company names, excluding archived contacts. Prior interactions and connected or referred status each add four ranking points, recruiter wording adds two and shared long role words add one. These are sorting rules only. Company data comes from the user. No assignment to a vacancy is verified. Search links open only on user action. No directory or external enrichment runs.

Provider review, 2026-12-17

* [Hunter](https://hunter.io/pricing) lists 50 free monthly credits and a Starter tier at $34/month billed annually. Domain-driven contact discovery would need a verified domain, server adapter and attribution.
* [People Data Labs](https://www.peopledatalabs.com/pricing) lists up to 100 free monthly credits and paid plans from $98/month. Person search would need role matching, field restrictions and deduplication.

No evidence here establishes accuracy, usable email coverage or rights to redistribute to job seekers. Require written commercial authorization, source URL, verification date, opt-out handling and measured precision before enabling either. Keep voluntary listings off pending moderation.

## Guided extension update

For the already migrated Offerly production project with the FullEnrich lookup columns installed, run `zsh scripts/connect-update.zsh` and review the prompt. It redeploys only offerly-connect and sets two server flags. It leaves existing provider keys, mappings, budgets and database migrations alone. Set both flags to false to return to mapped employers without cross-application cache reuse.

- CONNECT_DYNAMIC_DOMAINS enables matching an employer website from posting metadata or using exact company name search when no mapping exists. The provider must return a matching current employer and a valid domain. Users never need to supply a domain. This broadens provider access to signed-in users across employers. A domain match cannot verify assignment to a specific role.
- CONNECT_CACHE_ENABLED allows reuse of a recent deliverable match for the same account and employer for 24 hours from verification. Existing Networking contacts may also satisfy discovery. A new draft can still consume AI quota.

Reload the unpacked extension, refresh the listing and keep the panel open in the same tab. Review job details, choose overwrite or paid lookup if desired, then start guided autofill. Check each step and submit yourself. If a redirect loses the job identity, use Mark as Applied on the saved posting. After sending, confirm outreach in Connect to save the contact and reminder. Opening a composer alone records no outreach.
