-- Account safety: deletion, takedowns, the assistant's daily limit, automatic
-- profiles, and private gardens. Runs via `supabase test db` (pg_prove).

begin;

create extension if not exists pgtap with schema extensions;

select plan(24);

-- ── Seed (as postgres; bypasses RLS) ─────────────────────────────────────────

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'ana@test.dev', '{"display_name": "Ana"}'),
  ('00000000-0000-0000-0000-0000000000a2', 'ben@test.dev', '{}'),
  ('00000000-0000-0000-0000-0000000000a3', null, '{"display_name": "   "}');

select is(
  (select display_name from public.profiles
   where user_id = '00000000-0000-0000-0000-0000000000a1'),
  'Ana',
  'sign-up creates a profile with the chosen display name');

select is(
  (select display_name from public.profiles
   where user_id = '00000000-0000-0000-0000-0000000000a2'),
  'ben',
  'sign-up without a display name falls back to the mailbox name');

select is(
  (select display_name from public.profiles
   where user_id = '00000000-0000-0000-0000-0000000000a3'),
  'Gardener',
  'sign-up with neither still creates a profile');

insert into public.gardens (id, user_id, name, visibility) values
  ('10000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a1', 'Ana private', 'private'),
  ('10000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000000a1', 'Ana public', 'public');
insert into public.beds (id, garden_id, width_inches, height_inches) values
  ('40000000-0000-0000-0000-0000000000a1', '10000000-0000-0000-0000-0000000000a1', 96, 48),
  ('40000000-0000-0000-0000-0000000000a2', '10000000-0000-0000-0000-0000000000a2', 96, 48);
insert into public.plants (id, common_name, scientific_name) values
  ('50000000-0000-0000-0000-0000000000a1', 'Test Bean', 'Phaseolus testus');
insert into public.bed_plants (bed_id, plant_id, x_inches, y_inches, planted_date) values
  ('40000000-0000-0000-0000-0000000000a1', '50000000-0000-0000-0000-0000000000a1', 10, 10, current_date),
  ('40000000-0000-0000-0000-0000000000a2', '50000000-0000-0000-0000-0000000000a1', 10, 10, current_date);
insert into public.follows (follower_id, followee_id) values
  ('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000000a1');
insert into public.posts (id, user_id, body, hidden_at) values
  ('20000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a1', 'still up', null),
  ('20000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000000a1', 'taken down', now());

-- ── Private gardens: a follower sees the public one only ─────────────────────

set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000a2","role":"authenticated"}', true);

select results_eq(
  $$select name from public.gardens where user_id = '00000000-0000-0000-0000-0000000000a1'$$,
  $$values ('Ana public'::text)$$,
  'a follower does not see a private garden');

select is(
  (select count(*)::int from public.beds where garden_id::text like '10000000-0000-0000-0000-0000000000a%'),
  1,
  'beds in a private garden stay private');

select is(
  (select count(*)::int from public.bed_plants where bed_id::text like '40000000-0000-0000-0000-0000000000a%'),
  1,
  'plants in a private garden stay private');

-- ── Takedowns: the author can neither see, restore, edit nor delete it ───────

select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);

select is(
  (select count(*)::int from public.gardens),
  2,
  'the owner still sees both gardens');

select results_eq(
  $$select body from public.posts where user_id = '00000000-0000-0000-0000-0000000000a1'$$,
  $$values ('still up'::text)$$,
  'a taken-down post is hidden from its author');

select throws_ok(
  $$update public.posts set hidden_at = null where id = '20000000-0000-0000-0000-0000000000a2'$$,
  '42501',
  null,
  'an author cannot write the takedown flag');

select lives_ok(
  $$update public.posts set body = 'edited' where user_id = '00000000-0000-0000-0000-0000000000a1'$$,
  'an author can still edit posts that are up');

select lives_ok(
  $$delete from public.posts where id = '20000000-0000-0000-0000-0000000000a2'$$,
  'deleting a taken-down post does nothing');

select lives_ok(
  $$insert into public.posts (user_id, body) values ('00000000-0000-0000-0000-0000000000a1', 'new post')$$,
  'an author can still publish');

select throws_ok(
  $$insert into public.posts (user_id, body) values ('00000000-0000-0000-0000-0000000000a2', 'forged')$$,
  '42501',
  null,
  'nobody can publish as someone else');

reset role;
select is(
  (select body from public.posts where id = '20000000-0000-0000-0000-0000000000a2'),
  'taken down',
  'the taken-down post is kept, unedited, as evidence');

-- ── Assistant limit: cannot be reset by its user ─────────────────────────────

set local role authenticated;

select is(
  (select bool_and(public.use_botanist_message()) from generate_series(1, 50)),
  true,
  'the first 50 messages of the day are allowed');

select is(public.use_botanist_message(), false, 'message 51 is refused');

delete from public.chat_sessions;
select is(
  public.use_botanist_message(),
  false,
  'deleting the chat history does not reset the limit');

select throws_ok(
  $$delete from public.botanist_usage$$,
  '42501',
  null,
  'clients cannot touch the usage counter');

select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000a2","role":"authenticated"}', true);
select is(public.use_botanist_message(), true, 'each account has its own limit');

set local role anon;
select throws_ok(
  $$select public.use_botanist_message()$$,
  '42501',
  null,
  'signed-out callers cannot use the counter');
select throws_ok(
  $$select public.delete_own_account()$$,
  '42501',
  null,
  'signed-out callers cannot delete accounts');

-- ── Account deletion ─────────────────────────────────────────────────────────

set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);

select lives_ok(
  $$select public.delete_own_account()$$,
  'a gardener can delete their own account');

reset role;
select is(
  (select count(*)::int from auth.users where id = '00000000-0000-0000-0000-0000000000a1')
    + (select count(*)::int from public.profiles where user_id = '00000000-0000-0000-0000-0000000000a1')
    + (select count(*)::int from public.gardens where user_id = '00000000-0000-0000-0000-0000000000a1')
    + (select count(*)::int from public.posts where user_id = '00000000-0000-0000-0000-0000000000a1'),
  0,
  'deletion removes the login, profile, gardens and posts');

select is(
  (select count(*)::int from auth.users where id = '00000000-0000-0000-0000-0000000000a2'),
  1,
  'deletion leaves other accounts alone');

select * from finish();

rollback;
