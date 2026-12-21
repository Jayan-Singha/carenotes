-- Checks who can see and change what. Run after supabase-mock.sql and supabase/setup.sql.
-- Any failed check raises an error, so psql (with ON_ERROR_STOP) exits non-zero.
\set ON_ERROR_STOP on

insert into auth.users (id, email, raw_user_meta_data) values
 ('00000000-0000-0000-0000-00000000000a', 'anita@example.com', '{"name":"Anita"}'),
 ('00000000-0000-0000-0000-00000000000b', 'priya@example.com', '{"name":"Priya"}'),
 ('00000000-0000-0000-0000-00000000000c', 'stranger@example.com', '{"name":"Stranger"}'),
 ('00000000-0000-0000-0000-00000000000d', 'fay@example.com', '{"name":"Fay"}');

create or replace function pg_temp.as_user(u text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', u, false); end $$;
create or replace function pg_temp.check(ok boolean, what text) returns void language plpgsql as $$
begin if not coalesce(ok, false) then raise exception 'FAILED: %', what; end if; raise notice 'ok: %', what; end $$;

set role authenticated;

-- Anita makes a team and becomes its manager.
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
insert into public.teams (id, name) values ('11111111-1111-1111-1111-111111111111', 'CCDAS');
select pg_temp.check((select role from public.members where user_id = auth.uid()) = 'manager', 'team creator is manager');
select pg_temp.check((select name from public.members where user_id = auth.uid()) = 'Anita', 'manager name comes from sign-up');

-- Anita invites Priya as a carer, and adds the care plan.
insert into public.invites (team_id, email, name, role) values ('11111111-1111-1111-1111-111111111111', 'priya@example.com', 'Priya', 'carer');
insert into public.records (team_id, id, kind, client, data) values ('11111111-1111-1111-1111-111111111111', 'p1', 'plan', 'sam', '{"title":"Seizure plan"}');

-- A stranger sees nothing and can't join or write.
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select pg_temp.check((select count(*) from public.records) = 0, 'stranger sees no records');
select pg_temp.check((select count(*) from public.teams) = 0, 'stranger sees no teams');
select pg_temp.check((select count(*) from public.invites) = 0, 'stranger sees no invites');
select pg_temp.check(public.accept_invites() = 0, 'stranger has no invite to accept');
do $$ begin
  insert into public.records (team_id, id, kind) values ('11111111-1111-1111-1111-111111111111', 'x', 'note');
  raise exception 'FAILED: stranger wrote a record';
exception when insufficient_privilege then raise notice 'ok: stranger cannot write'; end $$;

-- Priya signs in and accepts her invite.
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select pg_temp.check((select count(*) from public.records) = 0, 'carer sees nothing before accepting');
select pg_temp.check(public.accept_invites() = 1, 'carer accepts one invite');
select pg_temp.check((select role from public.members where user_id = auth.uid()) = 'carer', 'carer joined as carer');
select pg_temp.check((select count(*) from public.records) = 1, 'carer now sees the team''s records');
select pg_temp.check((select count(*) from public.invites) = 0, 'carer cannot see invites');

-- Carers add notes and edit their own, but not the care plan and not other people's notes.
insert into public.records (team_id, id, kind, client, day, data) values ('11111111-1111-1111-1111-111111111111', 'n1', 'note', 'sam', '2026-12-04', '{"text":"Good shift"}');
update public.records set data = '{"text":"Good shift, swam 10 m"}' where id = 'n1';
select pg_temp.check((select data->>'text' from public.records where id = 'n1') = 'Good shift, swam 10 m', 'carer edits own note');
update public.records set data = '{"title":"changed"}' where id = 'p1';
select pg_temp.check((select data->>'title' from public.records where id = 'p1') = 'Seizure plan', 'carer cannot change the care plan');
do $$ begin
  insert into public.records (team_id, id, kind) values ('11111111-1111-1111-1111-111111111111', 'p2', 'plan');
  raise exception 'FAILED: carer added to the care plan';
exception when insufficient_privilege then raise notice 'ok: carer cannot add to the care plan'; end $$;
do $$ begin
  delete from public.records where id = 'n1';
  raise exception 'FAILED: carer deleted a record';
exception when insufficient_privilege then raise notice 'ok: nobody can delete a record'; end $$;
do $$ begin
  insert into public.invites (team_id, email, name, role) values ('11111111-1111-1111-1111-111111111111', 'x@example.com', 'X', 'manager');
  raise exception 'FAILED: carer sent an invite';
exception when insufficient_privilege then raise notice 'ok: carer cannot invite'; end $$;

-- Who made a record can't be faked.
insert into public.records (team_id, id, kind, created_by) values ('11111111-1111-1111-1111-111111111111', 'n2', 'note', '00000000-0000-0000-0000-00000000000a');
select pg_temp.check((select created_by from public.records where id = 'n2') = auth.uid(), 'created_by is always the real author');

-- Anita (manager) can edit the carer's note; the old version is kept.
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
update public.records set data = data || '{"thanks":true}' where id = 'n1';
select pg_temp.check((select (data->>'thanks')::boolean from public.records where id = 'n1'), 'manager edits any note');
select pg_temp.check((select count(*) from public.record_history where id = 'n1') = 2, 'every change keeps the old version');
select pg_temp.check((select created_by from public.records where id = 'n1') = '00000000-0000-0000-0000-00000000000b', 'author stays the carer after a manager edit');

-- Sync reads changes since a time.
select pg_temp.check((select count(*) from public.records where updated_at > now() - interval '1 minute') = 3, 'records changed since last sync are found');

-- Incidents: family and managers have the same powers. Both see a carer's incident straight away; either can mark it handled.
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
insert into public.invites (team_id, email, name, role) values ('11111111-1111-1111-1111-111111111111', 'fay@example.com', 'Fay', 'family');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
select pg_temp.check(public.accept_invites() = 1, 'family member accepts an invite');
select pg_temp.check(public.my_role('11111111-1111-1111-1111-111111111111') = 'family', 'family member joined as family');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
insert into public.records (team_id, id, kind, client, day, data) values ('11111111-1111-1111-1111-111111111111', 'i1', 'incident', 'sam', '2026-12-21', '{"kind":"Fall","status":"Open","by":"Priya"}');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select pg_temp.check((select count(*) from public.records where id = 'i1') = 1, 'manager sees the carer''s incident');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
select pg_temp.check((select count(*) from public.records where id = 'i1') = 1, 'family sees the same incident');
update public.records set data = data || '{"status":"Closed","closedBy":"Fay"}' where id = 'i1';
select pg_temp.check((select data->>'status' from public.records where id = 'i1') = 'Closed', 'family can mark an incident handled');
select pg_temp.check((select count(*) from public.record_history where id = 'i1') = 1, 'the open version of the incident is kept');

-- Lock-screen alerts: people manage only their own phones, and nobody can read the signing key.
select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
select public.save_push('https://push.example.test/fay-phone', 'B' || repeat('x', 86), repeat('a', 22), 'https://carenotes.example.test/');
select pg_temp.check((select count(*) from public.push_subs) = 1, 'family member turns on alerts for their phone');
select pg_temp.check((select user_id from public.push_subs) = auth.uid(), 'the phone is saved as theirs');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select public.save_push('https://push.example.test/anita-phone', 'B' || repeat('y', 86), repeat('b', 22), 'https://carenotes.example.test/');
select pg_temp.check((select count(*) from public.push_subs) = 1, 'manager sees only their own phone, not the family''s');
delete from public.push_subs where endpoint = 'https://push.example.test/fay-phone';
select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
select pg_temp.check((select count(*) from public.push_subs) = 1, 'nobody can remove someone else''s phone');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select public.save_push('https://push.example.test/fay-phone', 'B' || repeat('z', 86), repeat('c', 22), 'https://carenotes.example.test/');
select pg_temp.check((select count(*) from public.push_subs where endpoint = 'https://push.example.test/fay-phone') = 1, 'a new person on the same phone takes it over');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
select pg_temp.check((select count(*) from public.push_subs) = 0, 'the old person no longer gets alerts on that phone');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
delete from public.push_subs where endpoint = 'https://push.example.test/fay-phone';
select pg_temp.check((select count(*) from public.push_subs) = 0, 'people can turn off alerts for their own phone');
do $$ begin
  perform public.save_push('http://not-secure.example.test/x', 'B' || repeat('x', 86), repeat('a', 22), 'https://carenotes.example.test/');
  raise exception 'FAILED: a non-https phone address was saved';
exception when check_violation then raise notice 'ok: only secure phone addresses are saved'; end $$;
do $$ begin
  insert into public.push_subs (endpoint, user_id, p256dh, auth, app_url) values ('https://push.example.test/sneaky', '00000000-0000-0000-0000-00000000000a', 'B' || repeat('x', 86), repeat('a', 22), 'https://carenotes.example.test/');
  raise exception 'FAILED: someone added a phone for another person';
exception when insufficient_privilege then raise notice 'ok: phones can only be added for yourself'; end $$;
do $$ begin
  perform * from public.push_keys;
  raise exception 'FAILED: someone read the signing key';
exception when insufficient_privilege then raise notice 'ok: nobody can read the alert signing key'; end $$;
do $$ begin
  perform * from public.alerts_sent;
  raise exception 'FAILED: someone read the alert log';
exception when insufficient_privilege then raise notice 'ok: the alert log is server only'; end $$;
reset role;
set role anon;
do $$ begin
  perform public.save_push('https://push.example.test/anon', 'B' || repeat('x', 86), repeat('a', 22), 'https://carenotes.example.test/');
  raise exception 'FAILED: someone who is not signed in saved a phone';
exception when insufficient_privilege then raise notice 'ok: you must be signed in to turn on alerts'; end $$;

reset role;
\echo All database checks passed.
