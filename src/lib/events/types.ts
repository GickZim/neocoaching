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
export type TransformationGoal = "lose" | "gain" | "recomp";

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
  early_bird_percent: number; // 0 = no early-bird offer
  early_bird_ends: string | null; // YYYY-MM-DD, last day of the offer
  early_bird_label: string | null;
  currency: string;
  payment_instructions: string | null;
  prizes: string | null;
  status: EventStatus;
  featured: boolean;
  transformation_enabled: boolean;
  transformation_max_points: number;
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
  goal: TransformationGoal | null;
  start_weight: number | null;
  transformation_override_points: number | null;
  transformation_note: string | null;
  partner_id: string | null;
  referral_code: string | null;
  referral_discount_percent: number | null;
  list_price: number | null;
};

export type PartnerKind = "ambassador" | "creator";

export type PartnerDeliverable = { id: string; label: string; done: boolean };

export type EventPartner = {
  id: string;
  name: string;
  kind: PartnerKind;
  code: string;
  discount_percent: number;
  free_entry: boolean;
  user_id: string | null;
  event_id: string | null; // null = all events
  contact: string | null;
  deliverables: PartnerDeliverable[];
  notes: string | null;
  active: boolean;
  created_at: string;
};

export type PartnerStats = {
  signups: number; // everyone who joined with the code (not withdrawn/rejected)
  paid: number; // active (confirmed) participants
  revenue: number; // money confirmed from referred participants
  discountGiven: number; // total discount handed out on confirmed participants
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
  | "podium_bronze"
  | "progress_maker"
  | "goal_crusher"
  | "consistency_king"
  | "best_transformation";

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

/** Weight-based progress toward the participant's goal. */
export type TransformationInfo = {
  goal: TransformationGoal | null;
  points: number; // transformation points counted on the leaderboard
  lastDelta: number; // points gained from the most recent weigh-in
  progressPct: number | null; // % of the healthy goal reached (0-100), null = n/a
  weighIns: number;
  lastWeighIn: string | null; // YYYY-MM-DD
  verified: boolean; // coach set the final points manually
  cappedByPace: boolean; // progressing faster than the healthy pace
  needsSetup: boolean; // no goal / no starting weight yet
  // Private — only sent to the participant themselves and the coach.
  startWeight?: number | null;
  currentWeight?: number | null;
  changeKg?: number | null;
};

export type LeaderboardEntry = {
  userId: string;
  name: string;
  initials: string;
  rank: number;
  points: number; // total = consistency + transformation
  consistencyPoints: number;
  transformation: TransformationInfo | null; // null when the event has it off
  workouts: number;
  currentStreak: number;
  trainedToday: boolean;
  badges: BadgeCode[];
  partnerKind: PartnerKind | null; // ambassador / creator pin
  isMe: boolean;
};

export type LeaderboardResponse = {
  success: true;
  event: NeoEvent;
  phase: EventPhase;
  dayNumber: number;
  totalDays: number;
  me:
    | (ParticipantStats & {
        rank: number;
        displayMode: DisplayMode;
        consistencyPoints: number;
        transformation: TransformationInfo | null;
      })
    | null;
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
  top3: { name: string; initials: string; points: number; partnerKind: PartnerKind | null }[];
};
