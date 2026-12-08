-- ════════════════════════════════════════════════════════════════════════════
-- NeoCoaching — Events & Challenges
-- Run this whole file once in Supabase → SQL Editor → New query → Run.
-- Safe to re-run: every statement is idempotent.
-- ════════════════════════════════════════════════════════════════════════════

-- ─── 1. Allow a new "participant" role (non-client challenge members) ───────
-- If your profiles.role column has a CHECK constraint, widen it.
-- If you have no constraint, this block does nothing.
do $$
declare
  c record;
begin
  for c in
    select con.conname
    from pg_constraint con
    join pg_class rel on rel.oid = con.conrelid
    where rel.relname = 'profiles'
      and con.contype = 'c'
      and pg_get_constraintdef(con.oid) ilike '%role%'
  loop
    execute format('alter table public.profiles drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.profiles
  drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check
  check (role in ('coach', 'client', 'participant'));

-- ─── 2. Helper: is the current user the coach? ───────────────────────────────
-- SECURITY DEFINER so it can read profiles without tripping RLS recursion.
create or replace function public.is_coach()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'coach'
  );
$$;

-- ─── 3. events ───────────────────────────────────────────────────────────────
create table if not exists public.events (
  id                      uuid primary key default gen_random_uuid(),
  slug                    text not null unique,
  title                   text not null,
  type                    text not null default 'challenge'
                            check (type in ('challenge', 'run_club', 'bootcamp', 'workshop')),
  tagline                 text,
  description             text,
  cover_image_url         text,
  start_date              date not null,
  end_date                date not null,
  location                text,                 -- run clubs / in-person events
  capacity                integer check (capacity is null or capacity > 0),
  price_non_client        numeric(10,2) not null default 0 check (price_non_client >= 0),
  client_discount_percent integer not null default 100
                            check (client_discount_percent between 0 and 100),
  currency                text not null default 'USD',
  payment_instructions    text,                 -- e.g. EcoCash number / bank details
  prizes                  text,
  status                  text not null default 'draft'
                            check (status in ('draft', 'published', 'cancelled')),
  featured                boolean not null default false,  -- shows in homepage popup
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  constraint events_dates_valid check (end_date >= start_date)
);

create index if not exists events_status_start_idx on public.events (status, start_date);

-- ─── 4. event_participants ───────────────────────────────────────────────────
create table if not exists public.event_participants (
  id                 uuid primary key default gen_random_uuid(),
  event_id           uuid not null references public.events(id) on delete cascade,
  user_id            uuid not null references public.profiles(id) on delete cascade,
  status             text not null default 'pending_payment'
                       check (status in ('pending_payment', 'payment_submitted', 'active', 'rejected', 'withdrawn')),
  is_client_at_join  boolean not null default false,
  amount_due         numeric(10,2) not null default 0,
  payment_reference  text,
  display_mode       text not null default 'full'
                       check (display_mode in ('full', 'initials')),
  joined_at          timestamptz not null default now(),
  approved_at        timestamptz,
  unique (event_id, user_id)
);

create index if not exists event_participants_event_idx on public.event_participants (event_id, status);
create index if not exists event_participants_user_idx  on public.event_participants (user_id);

-- ─── 5. updated_at trigger ───────────────────────────────────────────────────
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists events_touch_updated_at on public.events;
create trigger events_touch_updated_at
  before update on public.events
  for each row execute function public.touch_updated_at();

-- ─── 6. Row Level Security ───────────────────────────────────────────────────
alter table public.events             enable row level security;
alter table public.event_participants enable row level security;

-- events: everyone (even logged-out visitors) can read PUBLISHED events.
drop policy if exists "events_public_read"  on public.events;
create policy "events_public_read" on public.events
  for select using (status = 'published' or public.is_coach());

-- events: only the coach can create / edit / delete.
drop policy if exists "events_coach_write" on public.events;
create policy "events_coach_write" on public.events
  for all using (public.is_coach()) with check (public.is_coach());

-- participants: you can see your own rows; the coach sees everything.
-- NOTE: there is deliberately NO insert/update policy for normal users.
-- Joining, paying and preference changes go through API routes that use the
-- service-role key, so prices and statuses can never be set from the browser.
drop policy if exists "participants_read_own" on public.event_participants;
create policy "participants_read_own" on public.event_participants
  for select using (user_id = auth.uid() or public.is_coach());

drop policy if exists "participants_coach_write" on public.event_participants;
create policy "participants_coach_write" on public.event_participants
  for all using (public.is_coach()) with check (public.is_coach());
