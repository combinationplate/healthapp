-- 2026-11-23: where a signup came from, when the link carried campaign tags
-- (for example the cold email pilot: utm_source=cold, utm_campaign=bh-pilot-nc).
--
-- Safe to re-run. Until this runs, the tags are still kept on the auth user
-- (auth.users.raw_user_meta_data) and shown in the "New signup" alert email;
-- the profile update in app/(app)/app/page.tsx simply does nothing.

alter table profiles add column if not exists utm_source text;
alter table profiles add column if not exists utm_medium text;
alter table profiles add column if not exists utm_campaign text;

-- Handy check after the pilot starts:
--   select utm_campaign, role, count(*) from profiles
--   where utm_source = 'cold' group by 1, 2 order by 1, 2;
