/**
 * Pure scoring logic — no database calls, easy to test.
 *
 * Fitness philosophy: we rank CONSISTENCY, never body weight. Points come from
 * showing up (workouts, nutrition, hydration, check-ins) and are capped per
 * day so nobody can farm points by logging four workouts in one day.
 */

import { POINT_RULES } from "./badges";
import type { BadgeCode, DayStatus, ParticipantStats } from "./types";
import { addDays, daysBetween } from "./utils";

export type DayActivity = {
  workout: boolean;
  meal: boolean;
  water: number;
  checkin: boolean;
};

export function emptyDay(): DayActivity {
  return { workout: false, meal: false, water: 0, checkin: false };
}

export function computeStats(
  activity: Map<string, DayActivity>,
  startDate: string,
  endDate: string,
  today: string,
): ParticipantStats {
  const totalDays = daysBetween(startDate, endDate) + 1;
  const lastCounted = today < endDate ? today : endDate;
  const daysElapsed = today < startDate ? 0 : daysBetween(startDate, lastCounted) + 1;

  let points = 0;
  let workouts = 0;
  let mealDays = 0;
  let checkins = 0;
  let hydrationDays = 0;
  let streak = 0;
  let bestStreak = 0;
  let streakBeforeToday = 0;
  let gap = 0;
  let comeback = false;
  let beastWeek = false;
  const workoutFlags: boolean[] = [];
  const calendar: ParticipantStats["calendar"] = [];

  for (let i = 0; i < totalDays; i++) {
    const date = addDays(startDate, i);

    if (date > lastCounted || today < startDate) {
      calendar.push({ date, status: "future", points: 0 });
      continue;
    }

    const a = activity.get(date) ?? emptyDay();
    const isActive = a.workout || a.meal;

    if (date === today) streakBeforeToday = streak;

    if (isActive) {
      if (a.workout && gap >= 3 && workouts > 0) comeback = true;
      streak += 1;
      gap = 0;
    } else {
      streak = 0;
      gap += 1;
    }
    bestStreak = Math.max(bestStreak, streak);

    let dayPoints = 0;
    if (a.workout) {
      workouts += 1;
      dayPoints += POINT_RULES.workout;
      if (streak >= 3) dayPoints += POINT_RULES.streakBonus;
    }
    if (a.meal) {
      mealDays += 1;
      dayPoints += POINT_RULES.meal;
    }
    if (a.water >= 2) {
      hydrationDays += 1;
      dayPoints += POINT_RULES.hydration;
    }
    if (a.checkin) {
      checkins += 1;
      dayPoints += POINT_RULES.checkin;
    }
    dayPoints = Math.min(dayPoints, POINT_RULES.dailyCap);
    points += dayPoints;

    workoutFlags.push(a.workout);
    const last7 = workoutFlags.slice(-7).filter(Boolean).length;
    if (last7 >= 5) beastWeek = true;

    let status: DayStatus;
    if (a.workout) status = "done";
    else if (isActive || a.checkin) status = "active";
    else if (date === today) status = "today";
    else status = "missed";
    calendar.push({ date, status, points: dayPoints });
  }

  // Today isn't over yet — an empty today shouldn't wipe the visible streak.
  const todayActivity = activity.get(today);
  const todayInRange = today >= startDate && today <= endDate;
  const currentStreak =
    todayInRange && !(todayActivity?.workout || todayActivity?.meal)
      ? streakBeforeToday
      : streak;

  const ended = today > endDate;
  const adherence = daysElapsed > 0 ? Math.round((workouts / daysElapsed) * 100) : 0;
  const expectedCheckins = Math.floor(daysElapsed / 7);

  const badges: BadgeCode[] = [];
  if (workouts >= 1) badges.push("first_rep");
  if (bestStreak >= 3) badges.push("on_fire");
  if (bestStreak >= 7) badges.push("unstoppable");
  if (beastWeek) badges.push("beast_week");
  if (expectedCheckins >= 1 && checkins >= expectedCheckins) badges.push("checkin_champ");
  if (hydrationDays >= 7) badges.push("hydration_hero");
  if (comeback) badges.push("comeback_kid");
  if (ended && adherence >= 60) badges.push("finisher");

  return {
    points,
    workouts,
    mealDays,
    checkins,
    hydrationDays,
    currentStreak,
    bestStreak,
    daysElapsed,
    totalDays,
    adherence,
    trainedToday: Boolean(todayInRange && todayActivity?.workout),
    badges,
    calendar,
  };
}

/** Ranking: points ↓, then workouts ↓, then whoever joined first. */
export function rankEntries<T extends { points: number; workouts: number; joinedAt: string }>(
  entries: T[],
): (T & { rank: number })[] {
  return [...entries]
    .sort(
      (a, b) =>
        b.points - a.points ||
        b.workouts - a.workouts ||
        a.joinedAt.localeCompare(b.joinedAt),
    )
    .map((e, i) => ({ ...e, rank: i + 1 }));
}
