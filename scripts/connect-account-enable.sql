-- Bind the exception to the existing confirmed account by UUID.
do $$
declare account_id uuid;
begin
  select id into strict account_id from auth.users
  where lower(email)='jguzmannn05@gmail.com' and email_confirmed_at is not null;
  insert into public.connect_unlimited_accounts(user_id) values(account_id)
  on conflict(user_id) do nothing;
end $$;

select count(*) as matching_accounts
from public.connect_unlimited_accounts e
join auth.users u on u.id=e.user_id
where lower(u.email)='jguzmannn05@gmail.com';
