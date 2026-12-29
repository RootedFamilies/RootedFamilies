create function public.rf_growth_backup_snapshot() returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare records jsonb; counts jsonb; k text; amount integer; result jsonb;
begin
 if not coalesce(public.is_rooted_booking_admin(),false) then raise exception 'Administrator required' using errcode='42501';end if;
 select jsonb_build_object(
 'subscribers',(select coalesce(jsonb_agg(to_jsonb(r) order by r.email),'[]'::jsonb) from (select email,first_name,preferences,status,consent_version,requested_at,verified_at,unsubscribed_at from public.marketing_subscribers order by email limit 5001) r),
 'campaign_plans',(select coalesce(jsonb_agg(to_jsonb(r) order by r.campaign_key),'[]'::jsonb) from (select campaign_key,holiday_name,occasion_date,planned_date,kind,subject,body,state,date_confirmed,created_at,audience_preference from public.holiday_campaign_plans order by campaign_key limit 5001) r),
 'referral_links',(select coalesce(jsonb_agg(to_jsonb(r) order by r.code),'[]'::jsonb) from (select code,label,created_at,archived_at from public.referral_links order by code limit 5001) r),
 'session_feedback',(select coalesce(jsonb_agg(to_jsonb(r) order by r.booking_id),'[]'::jsonb) from (select booking_id::text as booking_id,rating,comment,submitted_at from public.customer_session_feedback order by booking_id limit 5001) r),
 'contact_permissions',(select coalesce(jsonb_agg(to_jsonb(r) order by r.contact_email),'[]'::jsonb) from (select contact_email,marketing_permission,marketing_permission_at from public.customer_contact_records order by contact_email limit 5001) r),
 'booking_growth',(select coalesce(jsonb_agg(to_jsonb(r) order by r.id),'[]'::jsonb) from (select id::text as id,referral_source,referral_code,marketing_requested,marketing_requested_at,marketing_consent_version,session_completed_at from public."Bookings" order by id limit 5001) r)
 ) into records;
 counts:='{}'::jsonb;
 for k in select jsonb_object_keys(records) loop
  amount:=jsonb_array_length(records->k);
  if amount>5000 then raise exception 'Growth snapshot exceeds the safe export row limit. Contact your administrator for a complete database export.';end if;
  counts:=counts||jsonb_build_object(k,amount);
 end loop;
 result:=jsonb_build_object('format','rooted-families-growth-backup','schema_version',1,'generated_at',statement_timestamp(),'counts',counts,'data',records,'restore_mode','manual-review-only','live_sending_enabled',false);
 if octet_length(result::text)>8*1024*1024 then raise exception 'Growth snapshot exceeds the safe export size limit. Contact your administrator for a complete database export.';end if;
 return result;
end $$;
revoke all on function public.rf_growth_backup_snapshot() from public,anon,authenticated;
grant execute on function public.rf_growth_backup_snapshot() to authenticated;