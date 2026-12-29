create table public.customer_session_feedback(
 booking_id bigint primary key references public."Bookings"(id) on delete cascade,
 rating smallint not null check(rating between 1 and 5),
 comment text not null default '' check(length(comment)<=1000),
 submitted_at timestamptz not null default statement_timestamp()
);
alter table public.customer_session_feedback enable row level security;
revoke all on public.customer_session_feedback from public,anon,authenticated;
grant select on public.customer_session_feedback to authenticated;
grant select,insert on public.customer_session_feedback to service_role;
create policy "Owner reads private session feedback" on public.customer_session_feedback for select to authenticated using ((select public.is_rooted_booking_admin()));
create index customer_session_feedback_submitted_idx on public.customer_session_feedback(submitted_at desc);
create function public.rf_submit_customer_feedback(p_session_id uuid,p_customer_id uuid,p_email text,p_booking_id bigint,p_rating integer,p_comment text) returns text
language plpgsql security invoker set search_path='' as $$
declare n integer;
begin
 if p_rating is null or p_rating not between 1 and 5 or p_booking_id is null or p_booking_id<=0 or p_comment is null or length(p_comment)>1000 then return 'invalid';end if;
 insert into public.customer_session_feedback(booking_id,rating,comment)
 select b.id,p_rating,btrim(p_comment)
 from public."Bookings" b
 join public.customer_booking_links l on l.booking_id=b.id
 join public.customer_portal_sessions s on s.customer_id=l.customer_id
 where b.id=p_booking_id and l.customer_id=p_customer_id and s.session_id=p_session_id and s.expires_at>statement_timestamp()
 and s.verified_email=p_email and lower(btrim(l.linked_email))=p_email and lower(btrim(b.email))=p_email
 and lower(btrim(coalesce(b.status,'')))='approved' and b.session_completed_at is not null and b.date<=(statement_timestamp() at time zone 'America/New_York')::date
 on conflict(booking_id) do nothing;
 get diagnostics n=row_count;
 return case when n=1 then 'saved' else 'unavailable' end;
end $$;
revoke all on function public.rf_submit_customer_feedback(uuid,uuid,text,bigint,integer,text) from public,anon,authenticated;
grant execute on function public.rf_submit_customer_feedback(uuid,uuid,text,bigint,integer,text) to service_role;