alter table public."Bookings"
 add column marketing_requested boolean not null default false,
 add column marketing_requested_at timestamptz,
 add column marketing_consent_version text,
 add column session_completed_at timestamptz,
 add constraint booking_marketing_request_consistent check (
  (not marketing_requested and marketing_requested_at is null and marketing_consent_version is null)
  or (marketing_requested and marketing_requested_at is not null and marketing_consent_version='email-updates-2026-12-29')
 );
grant insert(marketing_requested) on public."Bookings" to anon;
create function public.rf_record_booking_preferences() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if tg_op='INSERT' then
   new.marketing_requested_at := case when new.marketing_requested then now() else null end;
   new.marketing_consent_version := case when new.marketing_requested then 'email-updates-2026-12-29' else null end;
   new.session_completed_at := null;
 else
   if new.marketing_requested is distinct from old.marketing_requested or
      new.marketing_requested_at is distinct from old.marketing_requested_at or
      new.marketing_consent_version is distinct from old.marketing_consent_version then
     raise exception 'Original booking marketing request is immutable';
   end if;
   if new.session_completed_at is distinct from old.session_completed_at and new.session_completed_at is not null then
     if lower(btrim(coalesce(new.status,''))) <> 'approved' or new.date is null or new.date > (now() at time zone 'America/New_York')::date then
       raise exception 'Only approved sessions on or before today can be marked completed';
     end if;
     new.session_completed_at := now();
   end if;
 end if;
 return new;
end; $$;
create trigger rf_booking_preferences_insert before insert on public."Bookings" for each row execute function public.rf_record_booking_preferences();
create trigger rf_booking_preferences_update before update of marketing_requested,marketing_requested_at,marketing_consent_version,session_completed_at on public."Bookings" for each row execute function public.rf_record_booking_preferences();
revoke execute on function public.rf_record_booking_preferences() from public,anon,authenticated;
alter table public.customer_contact_records
 add column marketing_permission text not null default 'not_verified' check(marketing_permission in ('not_verified','verified','blocked')),
 add column marketing_permission_at timestamptz;
grant insert(marketing_permission),update(marketing_permission) on public.customer_contact_records to authenticated;
create function public.rf_record_marketing_permission() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if tg_op='INSERT' then
   new.marketing_permission_at := case when new.marketing_permission='not_verified' then null else now() end;
 elsif new.marketing_permission is distinct from old.marketing_permission then
   new.marketing_permission_at := now();
 else
   new.marketing_permission_at := old.marketing_permission_at;
 end if;
 return new;
end; $$;
create trigger rf_marketing_permission_insert before insert on public.customer_contact_records for each row execute function public.rf_record_marketing_permission();
create trigger rf_marketing_permission_update before update of marketing_permission on public.customer_contact_records for each row execute function public.rf_record_marketing_permission();
revoke execute on function public.rf_record_marketing_permission() from public,anon,authenticated;
notify pgrst,'reload schema';