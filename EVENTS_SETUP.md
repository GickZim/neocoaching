# Events & Challenges — Setup Guide

## 1. Run the database migration (once)
Supabase → **SQL Editor** → New query → paste all of
`supabase/migrations/20261208_events.sql` → **Run**.

This creates `events` + `event_participants`, an `is_coach()` helper, RLS policies,
and adds a new profile role: **participant** (non-clients who join a challenge).

> If the run fails on `profiles_role_check`, you have a profile with a role other
> than coach / client. Run `select distinct role from profiles;` and add that role
> to the `check (role in (...))` line, then run it again.

## 2. Copy the files into your project

### CREATE these new files/folders
```
supabase/migrations/20261208_events.sql

src/lib/supabase-server.ts
src/lib/events/types.ts
src/lib/events/utils.ts
src/lib/events/badges.ts
src/lib/events/scoring.ts
src/lib/events/leaderboard.ts

src/components/events/EventCard.tsx
src/components/events/ChallengeWidgets.tsx
src/components/events/JoinEventPanel.tsx
src/components/events/EventLiveStats.tsx
src/components/events/EventAnnouncement.tsx
src/components/events/EventForm.tsx

src/sections/events/events-section.tsx

src/app/events/page.tsx                         → /events
src/app/events/[slug]/page.tsx                  → /events/21-day-shred

src/app/dashboard/events/page.tsx               → portal: My Events
src/app/dashboard/events/[slug]/page.tsx        → portal: My Challenge dashboard

src/app/coach/events/page.tsx                   → coach: events list
src/app/coach/events/new/page.tsx               → coach: create event
src/app/coach/events/[id]/page.tsx              → coach: participants / leaderboard / edit

src/app/api/events/signup/route.ts
src/app/api/events/[slug]/join/route.ts
src/app/api/events/[slug]/payment/route.ts
src/app/api/events/[slug]/leaderboard/route.ts
src/app/api/events/[slug]/public-stats/route.ts
src/app/api/events/[slug]/preferences/route.ts
src/app/api/coach/events/participants/route.ts
```
`new/` and `[id]/` are **separate sibling folders** inside `coach/events/`,
the same as your existing `coach/workouts/new` and `coach/workouts/[id]`.

### REPLACE these existing files
```
src/app/page.tsx                    (adds Events section + slide-in popup)
src/components/layout/navbar.tsx    (adds "Events" link)
src/app/dashboard/layout.tsx        (Events nav item + participant role support)
src/app/coach/layout.tsx            (Events nav item)
```

## 3. Env vars
Nothing new. It uses your existing `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`,
and `NEXT_PUBLIC_SUPABASE_*`.

## 4. Before your first event
1. In `src/components/events/EventForm.tsx`, change `DEFAULT_PAYMENT` to your real EcoCash/bank details
   (you can also edit them per event in the form).
2. Coach Portal → **Events** → **New Event**. Fill it in, set Status = **Published**,
   and tick **Feature in homepage popup**.
3. Test it end-to-end in an incognito window as a non-client, then log in as a client.

## How it works
| Who | Price | Flow |
|---|---|---|
| Active client | `price × (1 − discount%)` (100% = free) | Join → instantly active |
| Non-client | full price | Quick account → reserve → pay (EcoCash) → submit reference → you click **Confirm paid** |

**Points** (from Daily Tracker, completed workout sessions, and check-ins, counted within the event dates):
workout +10 · meal plan +5 · 2L+ water +3 · check-in +15 · streak bonus +5 (3+ days) · max 40/day.
Ranking: points, then workouts, then who joined first. Body stats are never shown to other participants.

**Badges** are computed live (nothing to maintain): First Rep, On Fire, Unstoppable, Beast Week,
Check-in Champ, Hydration Hero, Comeback Kid, Finisher, and the 🥇🥈🥉 podium after the event ends.

**Participants** (non-clients) see a cut-down portal (Events, Daily Tracker, Check-ins, Profile) plus an
"Apply for Coaching" offer on their challenge page. That's your conversion funnel.
They do NOT show up in your Clients list, broadcasts or check-in reminders (those filter `role = client`).

---

# Update: Transformation scoring (Dec 9)

## 1. Run the second migration (once)
Supabase → SQL Editor → New query → paste all of
`supabase/migrations/20261209_event_transformation.sql` → **Run**.

## 2. Turn it on per event
Coach Portal → Events → open the event → **Edit** → tick **Transformation scoring** → set
**Max transformation points** (500 is a good default for 90 days) → Save.
Leave it OFF for short challenges (21 days): weight change that fast is mostly water.

## How it scores
- People pick a goal (**Lose fat / Build muscle / Recomp**) + current weight when they join.
  Anyone already in the event sees a "Set your goal" card on their challenge dashboard.
- Every check-in weight inside the event dates updates their points straight away.
- Scored as **% of a healthy goal** for the event length, not raw kg:
  lose fat = 0.75% of body weight per week (max 10%), build muscle = 0.35% per week (max 5%).
  Example, 90 days: lose ≈ 9.6% of body weight, gain ≈ 4.5%.
- Points can only grow at a healthy pace. Faster than that earns nothing extra (a crash diet doesn't pay).
- **Recomp** isn't auto-scored (the scale barely moves). Set their points yourself in the
  **Transformation** tab after reviewing check-ins / photos.
- In the Transformation tab you can also fix a goal or start weight, and type **final points** to
  verify anyone's result. Clear the box to go back to automatic.

## Who sees what
| | Participant (self) | Other participants | Coach |
|---|---|---|---|
| Transformation points & % of goal | ✅ | ✅ | ✅ |
| "+40 pts from last check-in" | ✅ | ✅ (Progress Updates) | ✅ |
| Actual kg (start / latest / change) | ✅ | ❌ never | ✅ |

## Final awards (when the event ends)
👑 Consistency King (most consistency points) · 💪 Best Transformation (most transformation points) ·
🥇🥈🥉 Overall podium (consistency + transformation).
New badges: 📈 Progress Maker (50% of goal), 🎯 Goal Crusher (100% of goal).
