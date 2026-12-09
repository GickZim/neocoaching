/**
 * Transformation scoring — pure functions, no database.
 *
 * Fair across body sizes and goals:
 *  - Measured as % of body weight, not kg (5 kg means more on 60 kg than 120 kg).
 *  - Each goal has its own healthy target over the challenge length:
 *      lose: 0.75% of body weight per week (max 10%)
 *      gain: 0.35% per week (max 5%) — lean gain is slower than fat loss
 *  - Points can only grow at a healthy pace: progress beyond the pace allowed
 *    so far earns nothing extra, so crash diets / dirty bulks don't pay.
 *  - Recomp weight barely moves, so it's scored by the coach (override).
 *  - A coach override always wins (verified final result).
 */

import type { TransformationGoal, TransformationInfo } from "./types";
import { daysBetween } from "./utils";

export const WEEKLY_RATE: Record<"lose" | "gain", number> = { lose: 0.75, gain: 0.35 };
export const MAX_TARGET: Record<"lose" | "gain", number> = { lose: 10, gain: 5 };
/** Early grace so the first weeks (water weight / glycogen) aren't over-capped. */
const PACE_GRACE = 0.15;

export type WeighIn = { date: string; weight: number };

export function healthyTargetPct(goal: "lose" | "gain", totalDays: number): number {
  const weeks = totalDays / 7;
  return Math.min(MAX_TARGET[goal], WEEKLY_RATE[goal] * weeks);
}

type Input = {
  goal: TransformationGoal | null;
  startWeight: number | null; // from join form; falls back to first weigh-in
  weighIns: WeighIn[]; // any order; only those inside the event are used
  startDate: string;
  endDate: string;
  maxPoints: number;
  overridePoints: number | null;
};

function pointsAt(
  goal: "lose" | "gain",
  start: number,
  w: WeighIn,
  startDate: string,
  totalDays: number,
  maxPoints: number,
) {
  const target = healthyTargetPct(goal, totalDays);
  const changePct = ((w.weight - start) / start) * 100;
  const progress = goal === "lose" ? -changePct : changePct;
  const elapsed = Math.min(1, (daysBetween(startDate, w.date) + 1) / totalDays);
  const allowed = target * Math.min(1, elapsed + PACE_GRACE);
  const counted = Math.max(0, Math.min(progress, allowed));
  return {
    points: Math.round((maxPoints * counted) / target),
    progressPct: Math.round(Math.max(0, Math.min(1, progress / target)) * 100),
    cappedByPace: progress > allowed,
  };
}

export function computeTransformation(input: Input): TransformationInfo {
  const { goal, startDate, endDate, maxPoints, overridePoints } = input;
  const totalDays = daysBetween(startDate, endDate) + 1;

  const inWindow = input.weighIns
    .filter((w) => w.date >= startDate && w.date <= endDate && w.weight > 0)
    .sort((a, b) => a.date.localeCompare(b.date));

  const start = input.startWeight ?? inWindow[0]?.weight ?? null;
  // If the baseline came from the first check-in, that check-in isn't progress.
  const progressWeighIns = input.startWeight ? inWindow : inWindow.slice(1);
  const last = progressWeighIns[progressWeighIns.length - 1] ?? null;
  const prev = progressWeighIns[progressWeighIns.length - 2] ?? null;

  const base: TransformationInfo = {
    goal,
    points: 0,
    lastDelta: 0,
    progressPct: null,
    weighIns: inWindow.length,
    lastWeighIn: inWindow[inWindow.length - 1]?.date ?? null,
    verified: false,
    cappedByPace: false,
    needsSetup: !goal || start === null,
    startWeight: start,
    currentWeight: last?.weight ?? start,
    changeKg: last && start ? Math.round((last.weight - start) * 10) / 10 : null,
  };

  if (overridePoints !== null && overridePoints !== undefined) {
    return { ...base, points: overridePoints, verified: true, needsSetup: false };
  }

  if (!goal || goal === "recomp" || start === null || !last) return base;

  const now = pointsAt(goal, start, last, startDate, totalDays, maxPoints);
  const before = prev ? pointsAt(goal, start, prev, startDate, totalDays, maxPoints).points : 0;

  return {
    ...base,
    points: now.points,
    lastDelta: now.points - before,
    progressPct: now.progressPct,
    cappedByPace: now.cappedByPace,
  };
}

/** Strip the private kg numbers before showing an entry to other participants. */
export function publicTransformation(t: TransformationInfo): TransformationInfo {
  return { ...t, startWeight: undefined, currentWeight: undefined, changeKg: undefined };
}

export const GOAL_LABEL: Record<TransformationGoal, string> = {
  lose: "Lose fat",
  gain: "Build muscle",
  recomp: "Recomp",
};

/** Validates goal + weight sent from a form (join / set-goal / coach edit). */
export function parseGoalInput(
  goal: unknown,
  weight: unknown,
): { goal: TransformationGoal; startWeight: number } | { error: string } {
  if (goal !== "lose" && goal !== "gain" && goal !== "recomp") {
    return { error: "Please choose your goal." };
  }
  const w = Number(weight);
  if (!Number.isFinite(w) || w < 25 || w > 350) {
    return { error: "Please enter your current weight in kg (25–350)." };
  }
  return { goal, startWeight: Math.round(w * 10) / 10 };
}
