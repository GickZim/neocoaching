-- ============================================================================
-- Early-bird pricing for events
-- Run once in the Supabase SQL editor (safe to re-run).
--
-- Price order: base price → early-bird discount (everyone) → client discount
-- or referral-code discount (calculated on the early-bird price).
-- ============================================================================

alter table public.events
  add column if not exists early_bird_percent integer not null default 0
    check (early_bird_percent between 0 and 100),
  add column if not exists early_bird_ends date,        -- last day of the offer (null = until you switch it off)
  add column if not exists early_bird_label text;       -- e.g. "Early bird", "Launch offer"
