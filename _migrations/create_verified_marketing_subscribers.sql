create table public.marketing_subscribers (
  email text primary key check (email=lower(btrim(email)) and length(email) between 5 and 254),
  first_name text not null default '' check(length(first_name)<=80),
  preferences text[] not null check(cardinality(preferences) between 1 and 4 and preferences <@ array['seasonal','national','cultural','studio']::text[]),
  status text not null default 'pending' check(status in ('pending','verified','unsubscribed')),
  consent_version text not null default '2026-12-subscription-v1',
  requested_at timestamptz not null default now(),
  verified_at timestamptz,
  unsubscribed_at timestamptz,
  confirm_digest text unique check(confirm_digest is null or confirm_digest ~ '^[a-f0-9]{64}$'),
  confirm_expires timestamptz,
  unsubscribe_digest text unique not null check(unsubscribe_digest ~ '^[a-f0-9]{64}$'),
  check(status <> 'verified' or verified_at is not null),
  check(status <> 'unsubscribed' or unsubscribed_at is not null)
);
alter table public.marketing_subscribers enable row level security;
revoke all on public.marketing_subscribers from public, anon, authenticated;
grant select(email,first_name,preferences,status,consent_version,requested_at,verified_at,unsubscribed_at) on public.marketing_subscribers to authenticated;
grant select,insert,update,delete on public.marketing_subscribers to service_role;
create policy "Administrator reads subscriber summary" on public.marketing_subscribers for select to authenticated using ((select public.is_rooted_booking_admin()));
create table public.marketing_verification_attempts (day_utc date primary key, attempts integer not null check(attempts between 1 and 10));
alter table public.marketing_verification_attempts enable row level security;
revoke all on public.marketing_verification_attempts from public,anon,authenticated;
grant select,insert,update,delete on public.marketing_verification_attempts to service_role;
-- Service-only reservation: serializes daily and per-address throttles before any email delivery.
create function public.rf_reserve_subscription(p_email text,p_first_name text,p_preferences text[],p_confirm_digest text,p_unsubscribe_digest text)
returns text language plpgsql security invoker set search_path='' as $$
declare
  s public.marketing_subscribers%rowtype;
  today_utc date := (statement_timestamp() at time zone 'UTC')::date;
  n integer;
begin
  if p_email is null or p_first_name is null or p_preferences is null or p_confirm_digest is null or p_unsubscribe_digest is null or length(p_email) not between 5 and 254 or p_email<>lower(btrim(p_email)) or p_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' or length(p_first_name)>80 or cardinality(p_preferences) not between 1 and 4 or not(p_preferences <@ array['seasonal','national','cultural','studio']::text[]) then return 'invalid'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('rooted_marketing_verification_requests'));
  select * into s from public.marketing_subscribers where email=p_email;
  if found and (s.status='verified' or s.requested_at>statement_timestamp()-interval '24 hours') then return 'already'; end if;
  select attempts into n from public.marketing_verification_attempts where day_utc=today_utc;
  if coalesce(n,0)>=10 then return 'limit'; end if;
  insert into public.marketing_verification_attempts(day_utc,attempts) values(today_utc,1) on conflict(day_utc) do update set attempts=public.marketing_verification_attempts.attempts+1;
  insert into public.marketing_subscribers(email,first_name,preferences,status,requested_at,verified_at,unsubscribed_at,confirm_digest,confirm_expires,unsubscribe_digest)
  values(p_email,p_first_name,p_preferences,'pending',statement_timestamp(),null,null,p_confirm_digest,statement_timestamp()+interval '24 hours',p_unsubscribe_digest)
  on conflict(email) do update set first_name=excluded.first_name,preferences=excluded.preferences,status='pending',requested_at=excluded.requested_at,verified_at=null,unsubscribed_at=null,confirm_digest=excluded.confirm_digest,confirm_expires=excluded.confirm_expires,unsubscribe_digest=excluded.unsubscribe_digest;
  return 'reserved';
end $$;
revoke all on function public.rf_reserve_subscription(text,text,text[],text,text) from public,anon,authenticated;
grant execute on function public.rf_reserve_subscription(text,text,text[],text,text) to service_role;
-- Confirmation and unsubscribe actions require possession of high-entropy tokens.
create function public.rf_confirm_subscription(p_digest text) returns boolean language plpgsql security invoker set search_path='' as $$
declare n integer;
begin
  update public.marketing_subscribers set status='verified', verified_at=statement_timestamp(),confirm_digest=null,confirm_expires=null
  where confirm_digest=p_digest and confirm_expires>statement_timestamp() and status='pending';
  get diagnostics n=row_count;
  return n=1;
end $$;
revoke all on function public.rf_confirm_subscription(text) from public,anon,authenticated;
grant execute on function public.rf_confirm_subscription(text) to service_role;
create function public.rf_unsubscribe_marketing(p_digest text) returns boolean language plpgsql security invoker set search_path='' as $$
declare removed_email text;
begin
  update public.marketing_subscribers set status='unsubscribed',unsubscribed_at=coalesce(unsubscribed_at,statement_timestamp()),confirm_digest=null,confirm_expires=null
  where unsubscribe_digest=p_digest returning email into removed_email;
  if removed_email is null then return false;end if;
  -- All future campaign senders must enforce this standalone opt-out alongside existing contact suppression.
  return true;
end $$;
revoke all on function public.rf_unsubscribe_marketing(text) from public,anon,authenticated;
grant execute on function public.rf_unsubscribe_marketing(text) to service_role;
