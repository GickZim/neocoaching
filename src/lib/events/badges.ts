import type { BadgeCode } from "./types";

export type BadgeDef = {
  code: BadgeCode;
  emoji: string;
  name: string;
  description: string;
};

/** Order = display order in the badge grid. */
export const BADGES: BadgeDef[] = [
  { code: "first_rep", emoji: "🔥", name: "First Rep", description: "Log your first workout of the challenge" },
  { code: "on_fire", emoji: "⚡", name: "On Fire", description: "Hit a 3-day streak" },
  { code: "unstoppable", emoji: "🚀", name: "Unstoppable", description: "Hit a 7-day streak" },
  { code: "beast_week", emoji: "💯", name: "Beast Week", description: "5+ workouts inside any 7-day stretch" },
  { code: "checkin_champ", emoji: "📋", name: "Check-in Champ", description: "Never miss a weekly check-in" },
  { code: "hydration_hero", emoji: "💧", name: "Hydration Hero", description: "Drink 2L+ on 7 different days" },
  { code: "comeback_kid", emoji: "🔄", name: "Comeback Kid", description: "Get back to training after 3+ days off" },
  { code: "progress_maker", emoji: "📈", name: "Progress Maker", description: "Reach 50% of your healthy transformation goal" },
  { code: "goal_crusher", emoji: "🎯", name: "Goal Crusher", description: "Reach 100% of your healthy transformation goal" },
  { code: "finisher", emoji: "🏁", name: "Finisher", description: "Finish with 60%+ workout adherence" },
  { code: "consistency_king", emoji: "👑", name: "Consistency King", description: "Most consistency points at the end" },
  { code: "best_transformation", emoji: "💪", name: "Best Transformation", description: "Most transformation points at the end" },
  { code: "podium_gold", emoji: "🥇", name: "Champion", description: "Finish #1 on the leaderboard" },
  { code: "podium_silver", emoji: "🥈", name: "Runner-up", description: "Finish #2 on the leaderboard" },
  { code: "podium_bronze", emoji: "🥉", name: "Third Place", description: "Finish #3 on the leaderboard" },
];

export const BADGE_MAP: Record<BadgeCode, BadgeDef> = Object.fromEntries(
  BADGES.map((b) => [b.code, b]),
) as Record<BadgeCode, BadgeDef>;

/** Points rules. Shown on the public event page so people know how to win. */
export const POINT_RULES = {
  workout: 10,
  meal: 5,
  hydration: 3, // water_intake >= 2L
  checkin: 15,
  streakBonus: 5, // workout day while on a 3+ day streak
  dailyCap: 40,
} as const;
