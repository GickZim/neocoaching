export type EventType = "challenge" | "run_club" | "bootcamp" | "workshop";
export type EventStatus = "draft" | "published" | "cancelled";
export type EventPhase = "upcoming" | "live" | "ended";

export type ParticipantStatus =
  | "pending_payment"
  | "payment_submitted"
  | "active"
  | "rejected"
  | "withdrawn";

export type DisplayMode = "full" | "initials";

export type NeoEvent = {
  id: string;
  slug: string;
  title: string;
  type: EventType;
  tagline: string | null;
  description: string | null;
  cover_image_url: string | null;
  start_date: string; // YYYY-MM-DD
  end_date: string; // YYYY-MM-DD
  location: string | null;
  capacity: number | null;
  price_non_client: number;
  client_discount_percent: number;
  currency: string;
  payment_instructions: string | null;
  prizes: string | null;
  status: EventStatus;
  featured: boolean;
  created_at: string;
  updated_at: string;
};

export type EventParticipant = {
  id: string;
  event_id: string;
  user_id: string;
  status: ParticipantStatus;
  is_client_at_join: boolean;
  amount_due: number;
  payment_reference: string | null;
  display_mode: DisplayMode;
  joined_at: string;
  approved_at: string | null;
};

export type BadgeCode =
  | "first_rep"
  | "on_fire"
  | "unstoppable"
  | "beast_week"
  | "checkin_champ"
  | "hydration_hero"
  | "comeback_kid"
  | "finisher"
  | "podium_gold"
  | "podium_silver"
  | "podium_bronze";

export type DayStatus = "done" | "active" | "missed" | "today" | "future";

export type ParticipantStats = {
  points: number;
  workouts: number;
  mealDays: number;
  checkins: number;
  hydrationDays: number;
  currentStreak: number;
  bestStreak: number;
  daysElapsed: number;
  totalDays: number;
  adherence: number; // 0-100, workouts / days elapsed
  trainedToday: boolean;
  badges: BadgeCode[];
  calendar: { date: string; status: DayStatus; points: number }[];
};

export type LeaderboardEntry = {
  userId: string;
  name: string;
  initials: string;
  rank: number;
  points: number;
  workouts: number;
  currentStreak: number;
  trainedToday: boolean;
  badges: BadgeCode[];
  isMe: boolean;
};

export type LeaderboardResponse = {
  success: true;
  event: NeoEvent;
  phase: EventPhase;
  dayNumber: number;
  totalDays: number;
  me: (ParticipantStats & { rank: number; displayMode: DisplayMode }) | null;
  leaderboard: LeaderboardEntry[];
  participantCount: number;
  trainedTodayCount: number;
  viewerRole: string | null;
};

export type PublicStatsResponse = {
  success: true;
  participantCount: number;
  trainedTodayCount: number;
  spotsLeft: number | null;
  top3: { name: string; initials: string; points: number }[];
};
