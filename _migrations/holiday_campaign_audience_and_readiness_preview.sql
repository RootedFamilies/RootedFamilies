alter table public.holiday_campaign_plans add column audience_preference text check(audience_preference in ('seasonal','national','cultural','studio'));
create or replace function public.rf_preview_holiday_campaign(p_campaign_key text) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare
  campaign public.holiday_campaign_plans%rowtype;
  eastern_today date := (statement_timestamp() at time zone 'America/New_York')::date;
  matching_count integer := 0;
  suppressed_count integer := 0;
  verified_count integer := 0;
  eligible_count integer := 0;
  timing text;
begin
  if not coalesce(public.is_rooted_booking_admin(),false) then raise exception 'Administrator required' using errcode='42501';end if;
  select * into campaign from public.holiday_campaign_plans where campaign_key=p_campaign_key;
  if not found then raise exception 'Saved campaign not found';end if;
  select count(*) into verified_count from public.marketing_subscribers s where s.status='verified' and s.verified_at is not null;
  select count(*),count(*) filter(where exists(select 1 from public.customer_contact_records c where c.contact_email=s.email and c.marketing_permission='blocked'))
  into matching_count,suppressed_count
  from public.marketing_subscribers s
  where s.status='verified' and s.verified_at is not null and campaign.audience_preference=any(s.preferences);
  eligible_count:=matching_count-suppressed_count;
  timing:=case
    when campaign.state='paused' then 'paused'
    when campaign.state<>'planned' then 'draft'
    when not campaign.date_confirmed then 'unconfirmed'
    when campaign.audience_preference is null then 'audience_missing'
    when campaign.planned_date>campaign.occasion_date or campaign.planned_date<campaign.occasion_date-60 or (campaign.kind='recognition' and campaign.planned_date<>campaign.occasion_date) then 'outside_window'
    when eastern_today<campaign.planned_date then 'not_due'
    when eastern_today>campaign.planned_date then 'expired'
    else 'due_today' end;
  return jsonb_build_object('today_eastern',eastern_today,'planned_date',campaign.planned_date,'occasion_date',campaign.occasion_date,'audience_preference',campaign.audience_preference,'verified_count',verified_count,'matching_count',matching_count,'suppressed_count',suppressed_count,'eligible_count',eligible_count,'timing',timing,'provider_contact_limit',1000,'within_local_contact_limit',verified_count<=1000,'live_sending_enabled',false);
end $$;
revoke all on function public.rf_preview_holiday_campaign(text) from public,anon,authenticated;
grant execute on function public.rf_preview_holiday_campaign(text) to authenticated;