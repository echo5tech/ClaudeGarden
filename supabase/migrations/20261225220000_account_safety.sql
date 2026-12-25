-- Account safety fixes:
--   • delete_own_account() no longer deletes storage rows in SQL
--   • taken-down posts cannot be restored, edited or deleted by their author
--   • the assistant's daily limit is counted where its user cannot reset it
--   • every account gets a profile at sign-up (and existing ones are backfilled)
--   • private gardens are visible to their owner only

-- ── Account deletion ─────────────────────────────────────────────────────────
-- Supabase Storage rejects direct SQL deletes ("Direct deletion from storage
-- tables is not allowed"), which made the previous version fail every time.
-- Clients remove their files through the Storage API first (deleteAccount() in
-- @garden/shared), then call this. Grants are unchanged by `create or replace`.

create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;

  -- Cascades through profiles into every owned table.
  delete from auth.users where id = uid;
end;
$$;

-- ── Takedowns ────────────────────────────────────────────────────────────────
-- posts_write_own was FOR ALL, so its USING clause also granted SELECT and
-- UPDATE on hidden rows, letting an author clear hidden_at. Split it per
-- operation, and limit the columns clients may write.

drop policy "posts_write_own" on posts;

create policy "posts_insert_own" on posts
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "posts_update_own" on posts
  for update to authenticated
  using (user_id = (select auth.uid()) and hidden_at is null)
  with check (user_id = (select auth.uid()));

create policy "posts_delete_own" on posts
  for delete to authenticated
  using (user_id = (select auth.uid()) and hidden_at is null);

-- hidden_at and created_at stay server-side. A new client-writable column must
-- be added to these lists explicitly.
revoke insert, update on posts from authenticated, anon;
grant insert (user_id, garden_id, image_url, body) on posts to authenticated;
grant update (garden_id, image_url, body) on posts to authenticated;

-- ── Assistant daily limit ────────────────────────────────────────────────────
-- The function counted chat_messages, which users can delete.

create table botanist_usage (
  user_id uuid not null references profiles(user_id) on delete cascade,
  day     date not null default current_date,
  used    integer not null default 0,
  primary key (user_id, day)
);

-- No policies and no client grants: only the function below touches it.
alter table botanist_usage enable row level security;
revoke all on botanist_usage from anon, authenticated;

-- Counts one message for the caller; false once today's (UTC) limit is spent.
create function public.use_botanist_message(daily_limit integer default 50)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  n   integer;
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;

  insert into public.botanist_usage as u (user_id, day, used)
  values (uid, current_date, 1)
  on conflict (user_id, day) do update set used = u.used + 1
  returning u.used into n;

  return n <= daily_limit;
end;
$$;

revoke execute on function public.use_botanist_message(integer) from public, anon;
grant execute on function public.use_botanist_message(integer) to authenticated;

-- ── A profile for every account ──────────────────────────────────────────────
-- Profiles were created by the web callback or the phone's sign-up screen, so
-- an account that skipped either had none and could not save a garden.

create function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (user_id, display_name)
  values (
    new.id,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
      nullif(split_part(new.email, '@', 1), ''),
      'Gardener'
    )
  )
  on conflict (user_id) do nothing;
  return new;
end;
$$;

revoke execute on function public.create_profile_for_new_user()
  from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.create_profile_for_new_user();

insert into public.profiles (user_id, display_name)
select
  id,
  coalesce(
    nullif(trim(raw_user_meta_data ->> 'display_name'), ''),
    nullif(split_part(email, '@', 1), ''),
    'Gardener'
  )
from auth.users
on conflict (user_id) do nothing;

-- ── Private gardens ──────────────────────────────────────────────────────────
-- The new-garden form promises "only you can see it", but followers could, and
-- nobody approves a follow. Private now means the owner only.
-- TO LET FOLLOWERS BACK IN: add a new migration that recreates
-- "gardens_select_visible" with the follows clause from 20260705130000. Beds
-- and plants follow the garden, so nothing else needs to change.

drop policy "gardens_select_visible" on gardens;
create policy "gardens_select_visible" on gardens
  for select to authenticated
  using (user_id = (select auth.uid()) or visibility = 'public');

-- gardens and beds RLS apply inside these subqueries.
drop policy "beds_select_via_garden" on beds;
create policy "beds_select_via_garden" on beds
  for select to authenticated
  using (exists (select 1 from gardens g where g.id = beds.garden_id));

drop policy "bed_plants_select_via_garden" on bed_plants;
create policy "bed_plants_select_via_garden" on bed_plants
  for select to authenticated
  using (exists (select 1 from beds b where b.id = bed_plants.bed_id));
