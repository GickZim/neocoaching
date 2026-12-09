-- ════════════════════════════════════════════════════════════════════════════
-- NeoCoaching — Transformation scoring for events
-- Run once in Supabase → SQL Editor → New query → Run. Safe to re-run.
-- Requires 20261208_events.sql to have been run first.
-- ════════════════════════════════════════════════════════════════════════════

-- Per-event switch + how many points a full transformation is worth.
alter table public.events
  add column if not exists transformation_enabled    boolean not null default false,
  add column if not exists transformation_max_points integer not null default 500
    check (transformation_max_points between 0 and 5000);

-- Per-participant goal + starting weight + optional coach-verified override.
alter table public.event_participants
  add column if not exists goal text
    check (goal is null or goal in ('lose', 'gain', 'recomp')),
  add column if not exists start_weight numeric(5,1)
    check (start_weight is null or start_weight between 25 and 350),
  add column if not exists transformation_override_points integer
    check (transformation_override_points is null or transformation_override_points >= 0),
  add column if not exists transformation_note text;
