create table public.holiday_campaign_plans (
  campaign_key text primary key check (length(campaign_key) between 3 and 100 and campaign_key ~ '^[a-z0-9-]+$'),
  holiday_name text not null check (length(btrim(holiday_name)) between 1 and 160),
  occasion_date date not null,
  planned_date date not null,
  kind text not null check (kind in ('celebration','recognition')),
  subject text not null check (length(btrim(subject)) between 1 and 200),
  body text not null check (length(btrim(body)) between 1 and 4000),
  state text not null default 'draft' check (state in ('draft','planned','paused')),
  date_confirmed boolean not null default false,
  created_at timestamptz not null default now(),
  check (planned_date between occasion_date - 60 and occasion_date),
  check (kind <> 'recognition' or planned_date = occasion_date),
  check (state <> 'planned' or date_confirmed)
);
alter table public.holiday_campaign_plans enable row level security;
revoke all on table public.holiday_campaign_plans from public, anon, authenticated;
grant select, insert, update on table public.holiday_campaign_plans to authenticated;
create policy "Administrator reads holiday campaign plans" on public.holiday_campaign_plans for select to authenticated using ((select public.is_rooted_booking_admin()));
create policy "Administrator inserts holiday campaign plans" on public.holiday_campaign_plans for insert to authenticated with check ((select public.is_rooted_booking_admin()));
create policy "Administrator updates holiday campaign plans" on public.holiday_campaign_plans for update to authenticated using ((select public.is_rooted_booking_admin())) with check ((select public.is_rooted_booking_admin()));
