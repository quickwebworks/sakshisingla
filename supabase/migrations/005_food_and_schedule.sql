create table public.food_entries (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles(id) on delete cascade,
  eaten_on date not null,
  meal text not null check (meal in ('Breakfast','Lunch','Dinner','Snack')),
  description text not null check (length(trim(description)) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index food_entries_client_date on public.food_entries(client_id,eaten_on desc);
create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles(id) on delete cascade,
  dietitian_id uuid not null references public.profiles(id),
  starts_at timestamptz not null,
  title text not null check (length(trim(title)) between 1 and 120),
  unique (dietitian_id,starts_at),
  unique (client_id,starts_at)
);
create index appointments_client_time on public.appointments(client_id,starts_at);
alter table public.food_entries enable row level security;
alter table public.appointments enable row level security;
create policy food_read on public.food_entries for select to authenticated
using (public.can_access_client(client_id));
create policy food_add on public.food_entries for insert to authenticated
with check (client_id = auth.uid());
create policy appointments_read on public.appointments for select to authenticated
using (public.can_access_client(client_id));
create policy appointments_add on public.appointments for insert to authenticated
with check (dietitian_id = auth.uid() and public.is_staff_or_dietitian() and exists (
 select 1 from public.dietitian_clients dc where dc.dietitian_id = auth.uid()
 and dc.client_id = appointments.client_id and dc.status = 'active'
));
