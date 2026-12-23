-- Run in the Supabase SQL editor. Counts only, no personal data.
-- Weekly signup cohorts, with current activation and subscription status.
with cohort as (
  select id, date_trunc('week',created_at at time zone 'UTC')::date as week_start,
         email_confirmed_at is not null as confirmed,
         last_sign_in_at >= now() - interval '7 days' as recent_signin
  from auth.users
), outcomes as (
  select week_start,confirmed,recent_signin,
    exists(select 1 from public.applications a where a.user_id=c.id) as tracked,
    exists(select 1 from public.connect_meter m where m.user_id=c.id and m.kind='reveal' and m.state='delivered') as contact_found,
    exists(select 1 from public.offerly_entitlements e where e.user_id=c.id and e.pro_until>now()) as pro
  from cohort c
)
select week_start, count(*) as signups, count(*) filter(where confirmed) as confirmed,
 count(*) filter(where tracked) as tracking_jobs,
 round(100.0*count(*) filter(where tracked)/count(*),1) as activation_pct,
 count(*) filter(where contact_found) as recruiter_users,
 count(*) filter(where recent_signin) as signed_in_past_week,
 count(*) filter(where pro) as current_pro
from outcomes group by week_start order by week_start desc;
