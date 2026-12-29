alter table public."Bookings" add column referral_source text,
 add constraint bookings_referral_source_allowed check (referral_source is null or referral_source in ('instagram','facebook','google','friend_family','returning_customer','website','other'));
grant insert(referral_source) on public."Bookings" to anon;
comment on column public."Bookings".referral_source is 'Optional self-reported booking discovery channel; null means not provided. Not consent to marketing.';
notify pgrst, 'reload schema';