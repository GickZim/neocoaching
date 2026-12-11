-- ============================================================================
-- Referral partners (ambassadors & creators) + discount codes
-- Run once in the Supabase SQL editor (safe to re-run).
--
-- • A "partner" is an ambassador or creator with their own code.
-- • Anyone who types the code when joining an event gets the partner's
--   discount (default: ambassador 15%, creator 10%).
-- • Codes work for ALL events by default, or can be locked to one event.
-- • Every participant row remembers which partner/code they used, so the
--   coach can see who brought in whom.
-- ============================================================================

create table if not exists public.event_partners (
  id                uuid primary key default gen_random_uuid(),
  name              text not null,
  kind              text not null default 'ambassador'
                      check (kind in ('ambassador', 'creator')),
  code              text not null unique
                      check (code ~ '^[A-Z0-9-]{3,24}$'),
  discount_percent  integer not null default 15
                      check (discount_percent between 1 and 100),
  -- Ambassadors join challenges free. Only works once the partner's own
  -- account is linked (user_id), so nobody can claim it by typing an email.
  free_entry        boolean not null default false,
  user_id           uuid references public.profiles(id) on delete set null,
  -- null = valid for every event, including future ones
  event_id          uuid references public.events(id) on delete cascade,
  contact           text,                                  -- WhatsApp / social handle
  deliverables      jsonb not null default '[]'::jsonb,    -- [{id,label,done}]
  notes             text,
  active            boolean not null default true,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index if not exists event_partners_user_idx on public.event_partners (user_id);

drop trigger if exists event_partners_touch_updated_at on public.event_partners;
create trigger event_partners_touch_updated_at
  before update on public.event_partners
  for each row execute function public.touch_updated_at();

-- Only the coach can see or change partners. Public code checks go through an
-- API route that uses the service-role key, so the list of codes is never
-- readable from the browser.
alter table public.event_partners enable row level security;

drop policy if exists "partners_coach_all" on public.event_partners;
create policy "partners_coach_all" on public.event_partners
  for all using (public.is_coach()) with check (public.is_coach());

-- Which partner/code each participant used, and what the discount was.
alter table public.event_participants
  add column if not exists partner_id                uuid references public.event_partners(id) on delete set null,
  add column if not exists referral_code             text,
  add column if not exists referral_discount_percent integer,
  add column if not exists list_price                numeric(10,2);

create index if not exists event_participants_partner_idx on public.event_participants (partner_id);
