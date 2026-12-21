-- CareNotes cloud database (Supabase, Sydney region).
-- Paste this whole file into Supabase > SQL Editor > New query, then press Run.
-- Safe to run again: it only creates what is missing.
--
-- Who can see what:
--   * Everything belongs to a team (for example "CCDAS").
--   * Only people who are members of a team can read or write its records.
--   * People join a team only by invite (named people only), with the invite's code. The person who creates a team is its manager.
--   * Managers and family have the same powers (Jayan, 1 Dec 2026): invite people, edit the care plan, close incidents.
--   * Carers add records and edit their own. Nobody can hard-delete a record (NDIS keeps notes for 7 years);
--     "deleted" is a flag, and every change keeps the old version in record_history.

create extension if not exists pgcrypto;

-- ---------- tables ----------
create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.members (
  team_id uuid not null references public.teams(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  role text not null check (role in ('manager', 'family', 'carer')),
  joined_at timestamptz not null default now(),
  primary key (team_id, user_id)
);

create table if not exists public.invites (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  email text not null check (email = lower(email) and email like '%@%'),
  name text not null check (char_length(name) between 1 and 60),
  role text not null check (role in ('manager', 'family', 'carer')),
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  used_at timestamptz
);
-- One waiting invite per email in a team. Someone who was removed can be invited again.
alter table public.invites drop constraint if exists invites_team_id_email_key;
create unique index if not exists invites_waiting_email on public.invites (team_id, email) where used_at is null;

-- Each invite has a code that the inviter sends with the app link. An invite only works with its code, so
-- someone who only knows an invited email address can't sign up with it and join (emails aren't confirmed yet).
create or replace function public.new_invite_code() returns text
language sql volatile set search_path = '' as $$
  select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + get_byte(b, i) % 31, 1), '' order by i)
  from (select uuid_send(gen_random_uuid()) as b) r, unnest(array[0, 1, 2, 3, 4, 5, 10, 11]) as i
$$;
alter table public.invites add column if not exists code text not null default public.new_invite_code();

-- One row per note, quick log, incident, care plan entry or shift report. The app's own fields live in data.
create table if not exists public.records (
  team_id uuid not null references public.teams(id) on delete cascade,
  id text not null check (char_length(id) between 1 and 64),
  kind text not null check (kind in ('log', 'note', 'incident', 'plan', 'report', 'setup')),
  client text,
  day date,
  data jsonb not null default '{}'::jsonb,
  deleted boolean not null default false,
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_by uuid default auth.uid() references auth.users(id),
  updated_at timestamptz not null default now(),
  primary key (team_id, id)
);
create index if not exists records_sync on public.records (team_id, updated_at);
create index if not exists records_trends on public.records (team_id, client, kind, day);

create table if not exists public.record_history (
  team_id uuid not null,
  id text not null,
  kind text not null,
  data jsonb not null,
  deleted boolean not null,
  changed_by uuid,
  changed_at timestamptz not null
);
create index if not exists record_history_by_record on public.record_history (team_id, id, changed_at);

-- ---------- helpers (run as owner so policies don't loop) ----------
create or replace function public.my_role(t uuid) returns text
language sql stable security definer set search_path = public as $$
  select role from public.members where team_id = t and user_id = auth.uid()
$$;

create or replace function public.is_member(t uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members where team_id = t and user_id = auth.uid())
$$;

create or replace function public.my_team_ids() returns setof text
language sql stable security definer set search_path = public as $$
  select team_id::text from public.members where user_id = auth.uid()
$$;

create or replace function public.is_admin(t uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.my_role(t) in ('manager', 'family'), false)
$$;

-- The person who makes a team becomes its manager.
create or replace function public.add_creator_as_manager() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.members (team_id, user_id, name, role)
  values (new.id, new.created_by,
          coalesce((select nullif(raw_user_meta_data->>'name', '') from auth.users where id = new.created_by), 'Manager'),
          'manager');
  return new;
end $$;
drop trigger if exists teams_creator on public.teams;
create trigger teams_creator after insert on public.teams for each row execute function public.add_creator_as_manager();

-- After signing in, the app calls this with the invite code to join the team that invited this email address.
-- Both must match. The code can be typed with or without spaces and dashes, in any case.
drop function if exists public.accept_invites();
create or replace function public.accept_invites(p_code text default null) returns integer
language plpgsql security definer set search_path = public as $$
declare
  my_email text := lower((select email from auth.users where id = auth.uid()));
  want text := upper(regexp_replace(left(coalesce(p_code, ''), 64), '[^A-Za-z0-9]', '', 'g'));
  n integer := 0;
  inv record;
begin
  if auth.uid() is null or my_email is null or want = '' then return 0; end if;
  for inv in select * from public.invites where email = my_email and used_at is null and code = want loop
    insert into public.members (team_id, user_id, name, role)
    values (inv.team_id, auth.uid(), inv.name, inv.role)
    on conflict (team_id, user_id) do nothing;
    update public.invites set used_at = now() where id = inv.id;
    n := n + 1;
  end loop;
  return n;
end $$;

-- Stamp who changed a record and when; keep the old version; stop anyone rewriting who made it.
create or replace function public.records_stamp() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' then
    insert into public.record_history (team_id, id, kind, data, deleted, changed_by, changed_at)
    values (old.team_id, old.id, old.kind, old.data, old.deleted, old.updated_by, old.updated_at);
    new.created_by := old.created_by;
    new.created_at := old.created_at;
    new.kind := old.kind;
  else
    new.created_by := auth.uid();
    new.created_at := now();
  end if;
  new.updated_by := auth.uid();
  new.updated_at := clock_timestamp();
  return new;
end $$;
drop trigger if exists records_stamp on public.records;
create trigger records_stamp before insert or update on public.records for each row execute function public.records_stamp();

-- ---------- row level security ----------
alter table public.teams enable row level security;
alter table public.members enable row level security;
alter table public.invites enable row level security;
alter table public.records enable row level security;
alter table public.record_history enable row level security;

drop policy if exists teams_read on public.teams;
create policy teams_read on public.teams for select to authenticated using (public.is_member(id) or created_by = auth.uid());
drop policy if exists teams_create on public.teams;
create policy teams_create on public.teams for insert to authenticated with check (created_by = auth.uid());
drop policy if exists teams_rename on public.teams;
create policy teams_rename on public.teams for update to authenticated using (public.is_admin(id)) with check (public.is_admin(id));

drop policy if exists members_read on public.members;
create policy members_read on public.members for select to authenticated using (public.is_member(team_id));
drop policy if exists members_change on public.members;
create policy members_change on public.members for update to authenticated using (public.is_admin(team_id)) with check (public.is_admin(team_id));
drop policy if exists members_remove on public.members;
create policy members_remove on public.members for delete to authenticated using (public.is_admin(team_id) and user_id <> auth.uid());

drop policy if exists invites_read on public.invites;
create policy invites_read on public.invites for select to authenticated using (public.is_admin(team_id));
drop policy if exists invites_create on public.invites;
create policy invites_create on public.invites for insert to authenticated with check (public.is_admin(team_id) and created_by = auth.uid());
drop policy if exists invites_cancel on public.invites;
create policy invites_cancel on public.invites for delete to authenticated using (public.is_admin(team_id) and used_at is null);

drop policy if exists records_read on public.records;
create policy records_read on public.records for select to authenticated using (public.is_member(team_id));
drop policy if exists records_add on public.records;
create policy records_add on public.records for insert to authenticated
  with check (public.is_member(team_id) and (kind not in ('plan', 'setup') or public.is_admin(team_id)));
drop policy if exists records_edit on public.records;
create policy records_edit on public.records for update to authenticated
  using (public.is_admin(team_id) or (public.is_member(team_id) and created_by = auth.uid() and kind not in ('plan', 'setup')))
  with check (public.is_member(team_id));
-- No delete policy: records can't be removed, only flagged deleted.

drop policy if exists history_read on public.record_history;
create policy history_read on public.record_history for select to authenticated using (public.is_admin(team_id));

grant usage on schema public to authenticated;
grant select, insert, update on public.teams to authenticated;
grant select, update, delete on public.members to authenticated;
grant select, insert, delete on public.invites to authenticated;
grant select, insert, update on public.records to authenticated;
grant select on public.record_history to authenticated;
revoke all on function public.accept_invites(text) from public, anon;
grant execute on function public.accept_invites(text) to authenticated;
revoke all on all tables in schema public from anon;

-- ---------- live updates (incidents show on every phone at once) ----------
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'records') then
    alter publication supabase_realtime add table public.records;
  end if;
end $$;

-- ---------- voice notes and ID videos (private file storage) ----------
-- Files go in the "media" bucket under <team id>/<file name>. Only that team's members can read or add them.
do $$ begin
  if exists (select 1 from information_schema.schemata where schema_name = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit)
    values ('media', 'media', false, 26214400)
    on conflict (id) do nothing;

    drop policy if exists media_read on storage.objects;
    create policy media_read on storage.objects for select to authenticated
      using (bucket_id = 'media' and (storage.foldername(name))[1] in (select public.my_team_ids()));
    drop policy if exists media_add on storage.objects;
    create policy media_add on storage.objects for insert to authenticated
      with check (bucket_id = 'media' and (storage.foldername(name))[1] in (select public.my_team_ids()));
  end if;
end $$;

-- ---------- lock-screen alerts (web push) ----------
-- Family and managers can ask for an alert on their phone when a carer reports an incident,
-- even when CareNotes is closed. The alert function (supabase/functions/alert) sends them.
-- The lock screen only says "New incident": no names or details.

-- Phones that asked for alerts. People see and remove only their own; save_push() adds one.
create table if not exists public.push_subs (
  endpoint text primary key check (endpoint like 'https://%' and char_length(endpoint) <= 1000),
  user_id uuid not null references auth.users(id) on delete cascade,
  p256dh text not null check (char_length(p256dh) between 80 and 100),
  auth text not null check (char_length(auth) between 16 and 32),
  app_url text not null check (app_url ~ '^https?://' and char_length(app_url) <= 300),
  created_at timestamptz not null default now()
);
create index if not exists push_subs_by_user on public.push_subs (user_id);

-- The cloud's own key for signing alerts. The alert function makes it the first time it runs.
-- No policies, so nobody can read it through the app; only the alert function (server key) can.
create table if not exists public.push_keys (
  id integer primary key default 1 check (id = 1),
  public_key text not null,
  private_jwk jsonb not null,
  created_at timestamptz not null default now()
);

-- Incidents whose alert has gone out, so each alert goes out only once. Server only, like push_keys.
create table if not exists public.alerts_sent (
  team_id uuid not null references public.teams(id) on delete cascade,
  record_id text not null,
  phones integer not null default 0,
  sent_at timestamptz not null default now(),
  primary key (team_id, record_id)
);

-- "Alert me on this phone." If someone else used this phone before, it stops alerting them.
create or replace function public.save_push(p_endpoint text, p_p256dh text, p_auth text, p_app_url text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  delete from public.push_subs where endpoint = p_endpoint;
  insert into public.push_subs (endpoint, user_id, p256dh, auth, app_url)
  values (p_endpoint, auth.uid(), p_p256dh, p_auth, p_app_url);
end $$;

alter table public.push_subs enable row level security;
alter table public.push_keys enable row level security;
alter table public.alerts_sent enable row level security;
drop policy if exists push_subs_mine on public.push_subs;
create policy push_subs_mine on public.push_subs for select to authenticated using (user_id = auth.uid());
drop policy if exists push_subs_remove on public.push_subs;
create policy push_subs_remove on public.push_subs for delete to authenticated using (user_id = auth.uid());

revoke all on public.push_subs, public.push_keys, public.alerts_sent from anon, authenticated;
grant select, delete on public.push_subs to authenticated;
revoke all on function public.save_push(text, text, text, text) from public, anon;
grant execute on function public.save_push(text, text, text, text) to authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant select, insert, update, delete on public.push_subs, public.push_keys, public.alerts_sent to service_role;
  end if;
end $$;
