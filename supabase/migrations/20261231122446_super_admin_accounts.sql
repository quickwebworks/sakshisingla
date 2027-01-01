-- Only the server's service role can query the directory, ledger, and activity feed.
begin;

create schema account_admin;
revoke all on schema account_admin from public, anon, authenticated;
grant usage on schema account_admin to service_role, authenticated;

-- Expose a narrow projection inside the private schema. The service role does
-- not need a grant on auth.users or any of its credential columns.
create view account_admin.identities with (security_barrier = true) as
select id, email, phone, created_at, confirmed_at, last_sign_in_at,
       coalesce(banned_until <= now(), true) as active,
       coalesce(raw_user_meta_data->>'full_name', raw_user_meta_data->>'name') as display_name
from auth.users
where deleted_at is null and not coalesce(is_anonymous, false);

create table account_admin.access_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  event text not null check (event in ('Signed in', 'Account deactivated', 'Account reactivated')),
  occurred_at timestamptz not null
);
alter table account_admin.access_events enable row level security;
create index access_events_user_time on account_admin.access_events(user_id, occurred_at desc);
revoke all on account_admin.identities, account_admin.access_events from public, anon, authenticated;
grant select on account_admin.identities, account_admin.access_events to service_role;

-- GoTrue writes last_sign_in_at and banned_until. Recording transitions in the
-- same transaction keeps the history accurate on retries or provider failures.
create function account_admin.record_access_event()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.last_sign_in_at is not null and (tg_op = 'INSERT' or new.last_sign_in_at is distinct from old.last_sign_in_at) then
    insert into account_admin.access_events(user_id, event, occurred_at)
      values (new.id, 'Signed in', new.last_sign_in_at);
  end if;
  if tg_op = 'UPDATE' and coalesce(new.banned_until > now(), false) <> coalesce(old.banned_until > now(), false) then
    insert into account_admin.access_events(user_id, event, occurred_at)
      values (new.id, case when new.banned_until > now() then 'Account deactivated'
                            else 'Account reactivated' end, now());
  end if;
  return new;
end;
$$;
revoke all on function account_admin.record_access_event() from public, anon, authenticated;
create trigger record_registered_account_access
after insert or update of last_sign_in_at, banned_until on auth.users
for each row execute function account_admin.record_access_event();

-- For accounts registered before this release, Auth provides the last known sign-in.
insert into account_admin.access_events(user_id, event, occurred_at)
select id, 'Signed in', last_sign_in_at from account_admin.identities where last_sign_in_at is not null;

create view public.admin_registered_users with (security_invoker = true) as
select u.id, u.email, coalesce(nullif(p.full_name, ''), u.display_name, '') as full_name,
       coalesce(nullif(p.phone, ''), u.phone) as phone, coalesce(p.role, 'client') as role,
       u.created_at, u.confirmed_at, u.last_sign_in_at, u.active,
       concat_ws(' ', u.email, p.full_name, u.display_name, p.phone, u.phone) as search_text
from account_admin.identities u left join public.profiles p on p.id = u.id;

create index payments_account_created_at on public.payments ((metadata->>'user_id'), created_at desc);

create view public.admin_payment_ledger with (security_invoker = true) as
select p.id, u.id as account_id, coalesce(u.email, p.metadata->>'customer_email', c.email) as email,
       p.plan, p.amount_paise, p.currency, p.status, p.razorpay_order_id, p.razorpay_payment_id,
       p.created_at, p.verified_at,
       concat_ws(' ', u.email, p.metadata->>'customer_email', c.email, p.plan,
                 p.razorpay_order_id, p.razorpay_payment_id) as search_text
from public.payments p
left join account_admin.identities u on u.id::text = p.metadata->>'user_id'
left join public.clients c on c.id = p.client_id;

-- Each timestamp is the time of the named event. The payment ledger separately
-- shows the current status, even for older records without a status timestamp.
create view public.admin_user_activity with (security_invoker = true) as
select id as account_id, 'registration:' || id as event_key, created_at as occurred_at,
       'Registered'::text as event, null::text as detail from account_admin.identities
union all
select user_id, 'access:' || id, occurred_at, event, null from account_admin.access_events
union all
select account_id, 'order:' || id, created_at, 'Order created', plan from public.admin_payment_ledger
where account_id is not null
union all
select account_id, 'payment:' || id, verified_at, 'Payment verified', plan from public.admin_payment_ledger
where account_id is not null and verified_at is not null
union all
select client_id, 'food:' || id, created_at, 'Meal logged', meal from public.food_entries
union all
select client_id, 'checkin:' || id, created_at, 'Check-in recorded', checkin_date::text from public.daily_checkins
union all
select client_id, 'measurement:' || id, created_at, 'Measurement recorded', measurement_date::text from public.measurements
union all
select client_id, 'visit:' || id, starts_at, 'Scheduled appointment time', null from public.appointments
where starts_at <= now()
union all
select client_id, 'plan:' || id, created_at, 'Diet plan created', 'Week ' || week_number from public.diet_plans
union all
select client_id, 'recommendation:' || id, created_at, 'Recommendation added', null from public.recommendations;

grant select on public.profiles, public.payments, public.clients, public.food_entries,
  public.daily_checkins, public.measurements, public.appointments, public.diet_plans, public.recommendations
  to service_role;
revoke all on public.admin_registered_users, public.admin_payment_ledger, public.admin_user_activity
  from public, anon, authenticated;
grant select on public.admin_registered_users, public.admin_payment_ledger, public.admin_user_activity
  to service_role;

-- Native bans prevent sign-in. Also consult the current database state for
-- already issued access tokens, including requests made directly to the Data API.
create function account_admin.current_account_enabled()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from auth.users where id = (select auth.uid())
    and deleted_at is null and (banned_until is null or banned_until <= now()));
$$;
revoke all on function account_admin.current_account_enabled() from public, anon;
grant execute on function account_admin.current_account_enabled() to authenticated;

create function public.account_access_enabled()
returns boolean language sql stable security invoker set search_path = '' as $$
  select account_admin.current_account_enabled();
$$;
revoke all on function public.account_access_enabled() from public, anon;
grant execute on function public.account_access_enabled() to authenticated;

do $$
declare table_name text;
begin
  foreach table_name in array array['profiles', 'client_profiles', 'dietitian_clients', 'programs',
    'client_programs', 'weekly_goals', 'diet_plans', 'meal_plan_items', 'recommendations',
    'daily_checkins', 'measurements', 'audit_logs', 'food_entries', 'appointments']
  loop
    execute format('create policy require_active_account on public.%I as restrictive for all to authenticated
      using ((select account_admin.current_account_enabled()))
      with check ((select account_admin.current_account_enabled()))', table_name);
  end loop;
end;
$$;

commit;
