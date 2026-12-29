alter table public."Bookings" add column referral_code text check(referral_code is null or referral_code ~ '^[a-f0-9]{32}$');
grant insert(referral_code) on public."Bookings" to anon;
create index bookings_referral_code_idx on public."Bookings"(referral_code,created_at) where referral_code is not null;
create table public.referral_links(
 code text primary key default replace(gen_random_uuid()::text,'-','') check (code ~ '^[a-f0-9]{32}$'),
 label text not null check(length(btrim(label)) between 1 and 80),
 created_at timestamptz not null default statement_timestamp(),
 archived_at timestamptz check(archived_at is null or archived_at>=created_at)
);
alter table public.referral_links enable row level security;
revoke all on public.referral_links from public,anon,authenticated;
grant select on public.referral_links to authenticated;
grant insert(label),update(archived_at) on public.referral_links to authenticated;
create policy "Owner reads referral links" on public.referral_links for select to authenticated using ((select public.is_rooted_booking_admin()));
create policy "Owner creates referral links" on public.referral_links for insert to authenticated with check ((select public.is_rooted_booking_admin()) and archived_at is null);
create policy "Owner archives active referral links" on public.referral_links for update to authenticated using ((select public.is_rooted_booking_admin()) and archived_at is null) with check ((select public.is_rooted_booking_admin()) and archived_at is not null);
create function public.rf_referral_report(p_page integer default 0) returns table(code text,label text,created_at timestamptz,archived_at timestamptz,requests bigint,approved bigint,completed bigint)
language plpgsql stable security invoker set search_path='' as $$
begin
 if not coalesce(public.is_rooted_booking_admin(),false) then raise exception 'Administrator required' using errcode='42501';end if;
 if p_page is null or p_page<0 or p_page>10000 then raise exception 'Invalid page';end if;
 return query
 select r.code,r.label,r.created_at,r.archived_at,count(b.id),count(b.id) filter(where b.status='approved'),count(b.id) filter(where b.status='approved' and b.session_completed_at is not null)
 from (select l.* from public.referral_links l order by l.created_at desc,l.code limit 25 offset p_page*25) r
 left join public."Bookings" b on b.referral_code=r.code and b.created_at>=r.created_at and (r.archived_at is null or b.created_at<r.archived_at)
 group by r.code,r.label,r.created_at,r.archived_at order by r.created_at desc,r.code;
end $$;
revoke all on function public.rf_referral_report(integer) from public,anon,authenticated;
grant execute on function public.rf_referral_report(integer) to authenticated;
create function public.rf_archive_referral_link(p_code text) returns boolean language plpgsql security invoker set search_path='' as $$
declare changed integer;
begin
 if not coalesce(public.is_rooted_booking_admin(),false) then raise exception 'Administrator required' using errcode='42501';end if;
 update public.referral_links set archived_at=statement_timestamp() where code=p_code and archived_at is null;
 get diagnostics changed=row_count;return changed=1;
end $$;
revoke all on function public.rf_archive_referral_link(text) from public,anon,authenticated;
grant execute on function public.rf_archive_referral_link(text) to authenticated;